import {
  Base,
  BattleLogEntry,
  DistrictPolicy,
  Facility,
  FieldStructure,
  FloatingFX,
  FormulaTrace,
  GameDate,
  GameState,
  HexPos,
  Person,
  ScenarioDefinition,
  Unit,
} from '../schema/entities.js';
import {
  APTITUDE_ORDER,
  FacilityType,
  FieldStructureType,
  HookId,
  HookPresetId,
  Season,
  ShipId,
  StratagemId,
  TACTIC_SPECS,
  TacticId,
  TechId,
  TerrainId,
  WEAPON_SPECS,
  WeaponId,
  WindDirection,
} from '../schema/enums.js';
import { HookPresetConfig, PKHookRegistry } from '../hooks/registry.js';
import { evaluateCalendarEvents } from '../subsystems/events.js';
import { createRngState, nextInt, rollPercent } from '../rng.js';
import {
  areForcesHostile,
  computeReachableHexes,
  getDirectionIndex,
  getHexesInRange,
  getNeighborInDirection,
  getNeighbors,
  getTile,
  hexDistance,
  isFlammableTerrain,
  resolveChainFireTiles,
  toIndex,
  unitHasSkill,
} from '../map/hexGrid.js';
import { affinityDistance, computeFormationStats, getDerivedUnitStats } from '../formulas/unitStats.js';
import {
  computeCaptureChance,
  computeCombatDamage,
  computeCounterDamage,
  computeSiegeBaseDamage,
  evaluateCritTrigger,
  getAssistAttackChance,
} from '../formulas/combat.js';
import { evaluateStratagem, STRATAGEM_SPECS } from '../formulas/stratagem.js';
import {
  computeAnnualHarvestFood,
  computeMonthlyGoldIncome,
  computeTurnApRecovery,
  computeUnitFoodConsumption,
  FACILITY_SPECS,
  FIELD_STRUCTURE_SPECS,
  TECH_TREE,
} from '../formulas/economy.js';

export interface CommandResult {
  ok: boolean;
  message: string;
  state: GameState;
  trace?: FormulaTrace;
}

export function formatDateLabel(date: GameDate): string {
  const xunLabel = date.xun === 1 ? 'ต้น' : date.xun === 2 ? 'กลาง' : 'ปลาย';
  const seasonLabel: Record<Season, string> = {
    spring: 'ใบไม้ผลิ',
    summer: 'ฤดูร้อน',
    autumn: 'ใบไม้ร่วง',
    winter: 'ฤดูหนาว',
  };
  return `ค.ศ. ${date.year} เดือน ${date.month} (${xunLabel}) · ${seasonLabel[date.season]}`;
}

export function getSeasonForMonth(month: number): Season {
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'autumn';
  return 'winter';
}

function cloneState(state: GameState): GameState {
  // Fast immutable clone: tight-loop copy for 40,000-tile 200x200 maps (~8-10x faster than structuredClone!)
  const tiles = state.map.tiles;
  const clonedTiles = new Array(tiles.length);
  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[i];
    clonedTiles[i] = {
      x: t.x,
      y: t.y,
      terrain: t.terrain,
      elevation: t.elevation,
      areaId: t.areaId,
      baseId: t.baseId,
      facilityId: t.facilityId,
      structureId: t.structureId,
      unitId: t.unitId,
      fireTurns: t.fireTurns,
    };
  }
  const { map: _oldMap, ...rest } = state;
  const clonedRest = structuredClone(rest);
  return {
    ...clonedRest,
    map: {
      width: state.map.width,
      height: state.map.height,
      tiles: clonedTiles,
    },
  };
}

function pushLog(
  state: GameState,
  kind: BattleLogEntry['kind'],
  text: string,
  trace?: FormulaTrace
): void {
  const id = `log_${state.nextId++}`;
  if (trace) {
    trace.id = `trace_${state.nextId++}`;
    state.traces.unshift(trace);
    if (state.traces.length > 80) state.traces.length = 80;
  }
  state.logs.unshift({
    id,
    turn: state.turn,
    dateLabel: formatDateLabel(state.date),
    kind,
    text,
    traceId: trace?.id,
  });
  if (state.logs.length > 120) state.logs.length = 120;
}

function pushFX(
  state: GameState,
  pos: HexPos,
  text: string,
  color: string,
  kind: FloatingFX['kind']
): void {
  state.recentFX.push({
    id: `fx_${state.nextId++}`,
    pos: { ...pos },
    text,
    color,
    kind,
  });
  if (state.recentFX.length > 30) state.recentFX.shift();
}

export function createGameFromScenario(
  scenario: ScenarioDefinition,
  preset: HookPresetId = 'san11pk_vanilla'
): GameState {
  const map = scenario.buildMap();
  const forces: Record<number, GameState['forces'][number]> = {};
  const bases: Record<number, Base> = {};
  const facilities: Record<number, Facility> = {};
  const structures: Record<number, FieldStructure> = {};
  const persons: Record<number, Person> = {};
  const units: Record<number, Unit> = {};

  for (const f of scenario.forces) forces[f.id] = structuredClone(f);
  for (const b of scenario.bases) {
    bases[b.id] = structuredClone(b);
    const tile = getTile(map, b.pos.x, b.pos.y);
    if (tile) {
      tile.baseId = b.id;
      tile.terrain = TerrainId.BaseTile;
      tile.areaId = b.id;
    }
    for (const slot of b.devSlots) {
      const sTile = getTile(map, slot.x, slot.y);
      if (sTile && sTile.baseId === -1) {
        sTile.terrain = TerrainId.DevSlot;
        sTile.areaId = b.id;
      }
    }
  }
  for (const p of scenario.persons) persons[p.id] = structuredClone(p);

  let nextId = 5000;
  for (const fac of scenario.initialFacilities ?? []) {
    facilities[fac.id] = structuredClone(fac);
    const tile = getTile(map, fac.pos.x, fac.pos.y);
    if (tile) tile.facilityId = fac.id;
    const base = bases[fac.baseId];
    if (base && !base.facilityIds.includes(fac.id)) base.facilityIds.push(fac.id);
    nextId = Math.max(nextId, fac.id + 1);
  }
  for (const s of scenario.initialStructures ?? []) {
    structures[s.id] = structuredClone(s);
    const tile = getTile(map, s.pos.x, s.pos.y);
    if (tile) tile.structureId = s.id;
    nextId = Math.max(nextId, s.id + 1);
  }
  for (const u of scenario.initialUnits ?? []) {
    const unit: Unit = {
      ...structuredClone(u),
      status: 'normal',
      statusTurns: 0,
      hasMoved: false,
      actionDone: false,
    };
    units[unit.id] = unit;
    const tile = getTile(map, unit.pos.x, unit.pos.y);
    if (tile) tile.unitId = unit.id;
    for (const pid of unit.officerIds) {
      if (persons[pid]) {
        persons[pid].status = 'deployed';
        persons[pid].unitId = unit.id;
        persons[pid].baseId = null;
      }
    }
    nextId = Math.max(nextId, unit.id + 1);
  }

  const date: GameDate = {
    year: scenario.year,
    month: scenario.month,
    xun: 1,
    season: getSeasonForMonth(scenario.month),
    windDir: 0, // East wind!
  };

  const state: GameState = {
    scenarioId: scenario.id,
    scenarioTitle: scenario.title,
    hookPreset: preset,
    customHookOverrides: {},
    difficulty: 'normal',
    turn: 1,
    date,
    activeForceId: scenario.forces[0].id,
    forceOrder: scenario.forces.map((f) => f.id),
    rng: createRngState(scenario.seed),
    map,
    forces,
    bases,
    facilities,
    structures,
    persons,
    units,
    diplomacy: structuredClone(scenario.diplomacy),
    activeDuel: null,
    activeDebate: null,
    pendingEvent: null,
    triggeredEventIds: [],
    commandHistory: [],
    logs: [],
    traces: [],
    recentFX: [],
    nextId,
    winnerForceId: null,
  };

  pushLog(
    state,
    'system',
    `เปิดฉาก ${scenario.title} (${formatDateLabel(date)}) · Preset: ${preset}`
  );
  return state;
}

export function setHookPreset(state: GameState, preset: HookPresetId): CommandResult {
  const next = cloneState(state);
  next.hookPreset = preset;
  pushLog(next, 'system', `สลับ PKHookRegistry Preset เป็น [${preset}]`);
  return { ok: true, message: `Preset switched to ${preset}`, state: next };
}

export interface DispatchUnitInput {
  baseId: number;
  officerIds: number[];
  weaponId: WeaponId;
  shipId: ShipId;
  troops: number;
  food: number;
  gold?: number;
  spawnPos?: HexPos;
}

/**
 * Dispatch a 1..3 Officer Unit from a Base (City/Gate/Port).
 */
export function dispatchUnit(state: GameState, input: DispatchUnitInput): CommandResult {
  const next = cloneState(state);
  const base = next.bases[input.baseId];
  if (!base) return { ok: false, message: 'ไม่พบฐานที่มั่น', state };
  const force = next.forces[base.forceId];
  if (!force || force.id !== next.activeForceId) {
    return { ok: false, message: 'ไม่ใช่เทิร์นของฝ่ายนี้', state };
  }
  if (force.ap < 20) return { ok: false, message: 'AP ไม่พอ (ต้องใช้ 20 AP)', state };

  if (input.officerIds.length < 1 || input.officerIds.length > 3) {
    return { ok: false, message: 'เลือกขุนพลได้ 1–3 นาย', state };
  }

  const officers: Person[] = [];
  for (const pid of input.officerIds) {
    const p = next.persons[pid];
    if (!p || p.baseId !== base.id || p.status !== 'active' || p.actionDone) {
      return { ok: false, message: `ขุนพล ${p?.name ?? pid} ไม่พร้อมออกศึก`, state };
    }
    officers.push(p);
  }

  const reg = new PKHookRegistry(next.hookPreset, next.customHookOverrides);
  const derived = computeFormationStats(officers, input.weaponId, force.researchedTechs, reg, {
    turn: next.turn,
  });

  const troops = Math.min(input.troops, derived.maxTroops, base.troops);
  if (troops < 500) return { ok: false, message: 'ทหารในฐานไม่พอ (ขั้นต่ำ 500 นาย)', state };

  // Weapon availability check (Sword & Transport need 0 stock)
  const needsWeaponStock =
    input.weaponId !== WeaponId.Sword && input.weaponId !== WeaponId.Transport;
  const isSiege =
    input.weaponId === WeaponId.Ram ||
    input.weaponId === WeaponId.Tower ||
    input.weaponId === WeaponId.Catapult ||
    input.weaponId === WeaponId.Juggernaut;
  const requiredStock = isSiege ? 1 : troops;
  if (needsWeaponStock && (base.weapons[input.weaponId] ?? 0) < requiredStock) {
    return { ok: false, message: `ยุทโธปกรณ์ ${WEAPON_SPECS[input.weaponId].nameTh} ไม่พอ`, state };
  }

  const food = Math.min(input.food, base.food);
  if (food < 200) return { ok: false, message: 'เสบียงไม่พอออกทัพ (ขั้นต่ำ 200)', state };
  const gold = Math.min(input.gold ?? 0, base.gold);

  // Pick spawn hex adjacent to base (land cities only spawn onto passable land, ports can spawn onto water!)
  const candidates = getNeighbors(next.map, base.pos).filter((pos) => {
    const t = getTile(next.map, pos.x, pos.y);
    if (!t || t.terrain === TerrainId.Cliff || t.unitId !== -1 || t.baseId !== -1) return false;
    const isWater = t.terrain === TerrainId.River || t.terrain === TerrainId.Sea;
    if (isWater && base.type !== 'port') return false;
    return true;
  });
  let spawn = input.spawnPos;
  if (
    !spawn ||
    !candidates.some((c) => c.x === spawn!.x && c.y === spawn!.y)
  ) {
    spawn = candidates[0];
  }
  if (!spawn) return { ok: false, message: 'ไม่มีช่องว่างรอบฐานให้เคลื่อนทัพออก', state };

  // Sort officers so highest rankCommandCap is Leader
  const sortedIds = [...officers]
    .sort((a, b) => b.rankCommandCap - a.rankCommandCap)
    .map((o) => o.id) as Unit['officerIds'];

  const unitId = next.nextId++;
  const unit: Unit = {
    id: unitId,
    forceId: force.id,
    officerIds: sortedIds,
    weaponId: input.weaponId,
    shipId: input.shipId,
    pos: { ...spawn },
    troops,
    maxTroops: derived.maxTroops,
    will: Math.min(force.researchedTechs.includes('train_1') ? 120 : 100, base.will),
    food,
    gold,
    originBaseId: base.id,
    status: 'normal',
    statusTurns: 0,
    hasMoved: false,
    actionDone: false,
  };

  next.units[unitId] = unit;
  const spawnTile = getTile(next.map, spawn.x, spawn.y)!;
  spawnTile.unitId = unitId;

  // Deduct resources
  force.ap -= 20;
  base.troops -= troops;
  base.food -= food;
  base.gold -= gold;
  if (needsWeaponStock) base.weapons[input.weaponId] -= requiredStock;

  for (const pid of sortedIds) {
    const p = next.persons[pid];
    p.status = 'deployed';
    p.baseId = null;
    p.unitId = unitId;
    p.actionDone = true;
  }

  const names = sortedIds.map((id) => next.persons[id].name).join(' / ');
  pushLog(
    next,
    'logistics',
    `${force.shortName} เคลื่อนทัพ [${names}] (${WEAPON_SPECS[input.weaponId].nameTh} ${troops.toLocaleString()} นาย, เสบียง ${food.toLocaleString()}) ออกจาก ${base.name}`,
    derived.trace
  );
  pushFX(next, spawn, `ออกศึก ${troops}`, force.color, 'heal');

  return { ok: true, message: 'เคลื่อนทัพสำเร็จ', state: next, trace: derived.trace };
}

/**
 * Move a unit along ZOC-aware reachable tiles (or enter friendly base to garrison/resupply!).
 */
export function moveUnit(state: GameState, unitId: number, targetPos: HexPos): CommandResult {
  const next = cloneState(state);
  const unit = next.units[unitId];
  if (!unit) return { ok: false, message: 'ไม่พบกองทัพ', state };
  if (unit.forceId !== next.activeForceId) return { ok: false, message: 'ไม่ใช่เทิร์นฝ่ายนี้', state };
  if (unit.hasMoved || unit.actionDone) return { ok: false, message: 'ทัพนี้เดินแล้วในเทิร์นนี้', state };
  if (unit.status !== 'normal') return { ok: false, message: 'ทัพติดสถานะผิดปกติ ไม่สามารถเดินได้', state };

  const reg = new PKHookRegistry(next.hookPreset, next.customHookOverrides);
  const derived = getDerivedUnitStats(next, unit, reg);
  const { reachable } = computeReachableHexes(next, unit, derived.move);
  const targetIdx = toIndex(next.map, targetPos.x, targetPos.y);
  if (!reachable.has(targetIdx)) {
    return { ok: false, message: 'ไม่สามารถเดินไปยังช่องเป้าหมายได้ (ไกลเกินไปหรือติด ZOC)', state };
  }

  // Clear old tile
  const oldTile = getTile(next.map, unit.pos.x, unit.pos.y)!;
  oldTile.unitId = -1;

  const targetTile = next.map.tiles[targetIdx];

  // Entering friendly base => re-garrison & deliver troops/food/gold!
  // Entering neutral/empty base (forceId === 0) => instant RTK11 bloodless capture & garrison!
  if (
    targetTile.baseId !== -1 &&
    (next.bases[targetTile.baseId]?.forceId === unit.forceId ||
      next.bases[targetTile.baseId]?.forceId === 0)
  ) {
    const base = next.bases[targetTile.baseId];
    const wasNeutral = base.forceId === 0;
    if (wasNeutral) {
      base.forceId = unit.forceId;
      base.districtId = unit.forceId;
      base.hp = Math.max(base.hp, Math.floor(base.maxHp * 0.65));
      base.order = Math.max(base.order, 75);
      const atkForce = next.forces[unit.forceId];
      if (atkForce) atkForce.tp += 120;
    }
    base.troops += unit.troops;
    base.food += unit.food;
    base.gold += unit.gold;
    if (unit.weaponId !== WeaponId.Sword && unit.weaponId !== WeaponId.Transport) {
      const isSiege =
        unit.weaponId === WeaponId.Ram ||
        unit.weaponId === WeaponId.Tower ||
        unit.weaponId === WeaponId.Catapult ||
        unit.weaponId === WeaponId.Juggernaut;
      base.weapons[unit.weaponId] = (base.weapons[unit.weaponId] ?? 0) + (isSiege ? 1 : unit.troops);
    }
    for (const pid of unit.officerIds) {
      const p = next.persons[pid];
      if (p) {
        p.status = 'active';
        p.baseId = base.id;
        p.unitId = null;
        p.actionDone = true;
      }
    }
    const leaderName = next.persons[unit.officerIds[0]]?.name ?? 'ทัพ';
    delete next.units[unit.id];
    if (wasNeutral) {
      const forceName = next.forces[unit.forceId]?.shortName ?? 'ทัพ';
      pushLog(
        next,
        'combat',
        `🚩 ${forceName} (${leaderName}) เคลื่อนทัพเข้ายึดเมืองว่าง ${base.name} สำเร็จ! (+120 TP, ประจำการ ${unit.troops.toLocaleString()} นาย)`
      );
      pushFX(next, base.pos, `ยึด ${base.name}!`, '#facc15', 'capture');
      checkVictory(next);
      return { ok: true, message: `ยึดเมืองว่าง ${base.name} สำเร็จ!`, state: next };
    }
    pushLog(
      next,
      'logistics',
      `ทัพ ${leaderName} เข้าประจำการที่ ${base.name} (ส่งมอบทหาร ${unit.troops.toLocaleString()}, เสบียง ${unit.food.toLocaleString()})`
    );
    pushFX(next, base.pos, `เข้าเมือง +${unit.troops}`, '#4ade80', 'heal');
    return { ok: true, message: `เข้าสู่ฐาน ${base.name}`, state: next };
  }

  unit.pos = { ...targetPos };
  unit.hasMoved = true;
  targetTile.unitId = unit.id;

  return { ok: true, message: 'เคลื่อนทัพสำเร็จ', state: next };
}

export function getAvailableTactics(state: GameState, unit: Unit): TacticId[] {
  const spec = WEAPON_SPECS[unit.weaponId];
  const derived = getDerivedUnitStats(state, unit);
  const avail: TacticId[] = [];
  for (const tid of spec.tactics) {
    const tSpec = TACTIC_SPECS[tid];
    if (unit.will < tSpec.willCost) continue;
    if (
      tSpec.requiredAptitude &&
      APTITUDE_ORDER[derived.unitAptitude] < APTITUDE_ORDER[tSpec.requiredAptitude]
    ) {
      continue;
    }
    avail.push(tid);
  }
  return avail;
}

function handleUnitDestruction(
  state: GameState,
  attacker: Unit,
  victim: Unit,
  reg: PKHookRegistry
): void {
  const victimTile = getTile(state.map, victim.pos.x, victim.pos.y);
  if (victimTile) victimTile.unitId = -1;

  const atkForce = state.forces[attacker.forceId];
  if (atkForce) atkForce.tp += 80; // Tech points for destroying unit!

  const atkStats = getDerivedUnitStats(state, attacker, reg);
  if (atkStats.skills.includes('uplift')) {
    const cap = atkForce?.researchedTechs.includes('train_1') ? 120 : 100;
    attacker.will = Math.min(cap, attacker.will + 10);
  }

  // Capture probability check (FUNC_211)
  const capEval = computeCaptureChance(state, attacker, victim, reg);
  const atkBase = Object.values(state.bases).find((b) => b.forceId === attacker.forceId);
  const victimFallbackBase = Object.values(state.bases).find((b) => b.forceId === victim.forceId);

  for (const pid of victim.officerIds) {
    const p = state.persons[pid];
    if (!p) continue;
    p.unitId = null;
    if (atkBase && rollPercent(state.rng, capEval.chance)) {
      p.status = 'captive';
      p.baseId = atkBase.id;
      pushLog(
        state,
        'combat',
        `จับกุมขุนพล ${p.name} ได้สำเร็จ! คุมตัวไปที่ ${atkBase.name}`,
        capEval.trace
      );
      pushFX(state, victim.pos, `จับกุม ${p.name}!`, '#facc15', 'capture');
    } else if (victimFallbackBase) {
      p.status = 'active';
      p.baseId = victimFallbackBase.id;
      p.actionDone = true;
    } else {
      p.status = 'free';
      p.forceId = null;
      p.baseId = null;
    }
  }

  delete state.units[victim.id];
}

function applyChainFireAt(
  state: GameState,
  origin: HexPos,
  damageMult: number,
  reg: PKHookRegistry
): void {
  const cfg = reg.getConfig();
  const { ignitedIndices, detonatedStructureIds } = resolveChainFireTiles(state, origin);

  for (const sId of detonatedStructureIds) {
    const s = state.structures[sId];
    if (s) {
      const tile = getTile(state.map, s.pos.x, s.pos.y);
      if (tile) tile.structureId = -1;
      delete state.structures[sId];
    }
  }

  if (detonatedStructureIds.length > 0) {
    pushLog(
      state,
      'stratagem',
      `ปฏิกิริยาลูกโซ่กับดักไฟ! ระเบิดต่อเนื่อง ${detonatedStructureIds.length} จุด ลุกลาม ${ignitedIndices.length} ช่อง!`
    );
  }

  for (const idx of ignitedIndices) {
    const tile = state.map.tiles[idx];
    tile.fireTurns = Math.max(tile.fireTurns, 2);
    if (tile.unitId !== -1) {
      const u = state.units[tile.unitId];
      if (u) {
        const uStats = getDerivedUnitStats(state, u, reg);
        if (uStats.skills.includes('fireGod')) continue; // FireGod immune to fire
        const rattanMult = uStats.skills.includes('rattanArmor') ? 2.0 : 1.0;
        const dmg = Math.floor(cfg.baseFireDamage * damageMult * rattanMult);
        u.troops = Math.max(100, u.troops - dmg);
        pushFX(state, tile, `🔥 -${dmg}`, '#f97316', 'fire');
      }
    }
  }
}

/**
 * Execute Combat Attack or Tactic against a Hex containing an Enemy Unit or Enemy Base.
 */
export function executeAttack(
  state: GameState,
  attackerId: number,
  targetPos: HexPos,
  tacticId: TacticId
): CommandResult {
  const next = cloneState(state);
  const attacker = next.units[attackerId];
  if (!attacker) return { ok: false, message: 'ไม่พบทัพโจมตี', state };
  if (attacker.forceId !== next.activeForceId) return { ok: false, message: 'ไม่ใช่เทิร์นฝ่ายนี้', state };
  if (attacker.actionDone || attacker.status !== 'normal') {
    return { ok: false, message: 'ทัพนี้ไม่สามารถโจมตีได้', state };
  }

  const tactic = TACTIC_SPECS[tacticId];
  if (attacker.will < tactic.willCost) {
    return { ok: false, message: `กำลังใจ (Will) ไม่พอ (ต้องการ ${tactic.willCost})`, state };
  }

  const dist = hexDistance(attacker.pos, targetPos);
  if (dist < tactic.minRange || dist > tactic.maxRange) {
    return { ok: false, message: 'เป้าหมายอยู่นอกระยะโจมตี', state };
  }

  const targetTile = getTile(next.map, targetPos.x, targetPos.y);
  if (!targetTile) return { ok: false, message: 'พิกัดไม่ถูกต้อง', state };

  const reg = new PKHookRegistry(next.hookPreset, next.customHookOverrides);
  const atkForce = next.forces[attacker.forceId];
  attacker.will = Math.max(0, attacker.will - tactic.willCost);
  attacker.actionDone = true;
  attacker.hasMoved = true;

  // Case 1: Attacking an Enemy Base (or capturing an Empty/Neutral Base forceId === 0)
  if (targetTile.baseId !== -1) {
    const targetBase = next.bases[targetTile.baseId];
    if (!targetBase) return { ok: false, message: 'ไม่พบฐานเป้าหมาย', state };
    if (targetBase.forceId === 0) {
      targetBase.forceId = attacker.forceId;
      targetBase.districtId = attacker.forceId;
      targetBase.hp = Math.max(targetBase.hp, Math.floor(targetBase.maxHp * 0.65));
      const garrison = Math.min(1500, Math.max(500, Math.floor(attacker.troops * 0.25)));
      if (attacker.troops > garrison + 500) {
        attacker.troops -= garrison;
        targetBase.troops += garrison;
      } else {
        targetBase.troops = Math.max(targetBase.troops, 1000);
      }
      if (atkForce) atkForce.tp += 120;
      pushLog(
        next,
        'combat',
        `🚩 ${atkForce?.shortName ?? 'ทัพ'} เข้าครอบครองเมืองว่าง ${targetBase.name} สำเร็จ! (+120 TP)`
      );
      pushFX(next, targetBase.pos, `ยึด ${targetBase.name}!`, '#facc15', 'capture');
      checkVictory(next);
      return { ok: true, message: `ยึดเมืองว่าง ${targetBase.name} สำเร็จ`, state: next };
    }
    if (!areForcesHostile(next, attacker.forceId, targetBase.forceId)) {
      return { ok: false, message: 'ไม่สามารถโจมตีฐานฝ่ายตนเอง/พันธมิตร', state };
    }
    const isCrit = rollPercent(next.rng, 18);
    const res = computeSiegeBaseDamage(next, attacker, targetBase, tacticId, isCrit, reg);

    targetBase.hp = Math.max(0, targetBase.hp - res.baseHpDamage);
    targetBase.troops = Math.max(0, targetBase.troops - res.troopDamage);
    if (atkForce) atkForce.tp += 30;

    pushFX(
      next,
      targetBase.pos,
      `-${res.baseHpDamage} HP`,
      isCrit ? '#facc15' : '#ef4444',
      isCrit ? 'crit' : 'damage'
    );

    // Base counter-volley against melee attacker
    if (!tactic.isRanged && targetBase.troops > 0) {
      const counterLoss = Math.min(attacker.troops - 50, Math.floor(150 + targetBase.troops * 0.02));
      if (counterLoss > 0) {
        attacker.troops -= counterLoss;
        pushFX(next, attacker.pos, `โต้กลับ -${counterLoss}`, '#fb923c', 'damage');
      }
    }

    const leaderName = next.persons[attacker.officerIds[0]]?.name ?? 'ทัพ';
    pushLog(
      next,
      'combat',
      `${leaderName} ใช้ [${tactic.nameTh}] ตี ${targetBase.name} (HP -${res.baseHpDamage}, ทหารป้องกัน -${res.troopDamage})`,
      res.trace
    );

    // Capture Base if HP === 0 or Troops === 0!
    if (targetBase.hp <= 0 || targetBase.troops <= 0) {
      const oldForceId = targetBase.forceId;
      targetBase.forceId = attacker.forceId;
      targetBase.hp = Math.floor(targetBase.maxHp * 0.45);
      targetBase.troops = Math.max(1500, Math.floor(attacker.troops * 0.3));
      targetBase.order = Math.max(50, targetBase.order - 20);
      if (atkForce) atkForce.tp += 250;

      // Relocate defending officers in that base to another friendly base or make captive
      const fallback = Object.values(next.bases).find(
        (b) => b.forceId === oldForceId && b.id !== targetBase.id
      );
      for (const p of Object.values(next.persons)) {
        if (p.baseId === targetBase.id && p.forceId === oldForceId && p.status === 'active') {
          if (fallback) {
            p.baseId = fallback.id;
          } else {
            p.status = 'captive';
          }
        }
      }

      pushLog(next, 'combat', `🚩 ${atkForce.name} ตีแตกและยึด ${targetBase.name} สำเร็จ! (+250 TP)`);
      pushFX(next, targetBase.pos, `ยึด ${targetBase.name}!`, '#facc15', 'capture');
      checkVictory(next);
    }

    return { ok: true, message: 'โจมตีฐานสำเร็จ', state: next, trace: res.trace };
  }

  // Case 2: Attacking an Enemy Unit
  if (targetTile.unitId === -1) {
    // Allow Fire Arrow / Catapult to ignite empty fire traps!
    if (tactic.ignitesTile) {
      applyChainFireAt(next, targetPos, 1.0, reg);
      return { ok: true, message: 'ยิงจุดเพลิงสำเร็จ', state: next };
    }
    return { ok: false, message: 'ไม่มีเป้าหมายในช่องนี้', state };
  }

  const defender = next.units[targetTile.unitId];
  if (!defender || !areForcesHostile(next, attacker.forceId, defender.forceId)) {
    return { ok: false, message: 'เป้าหมายไม่ใช่ศัตรู', state };
  }

  const atkStats = getDerivedUnitStats(next, attacker, reg);
  const defStats = getDerivedUnitStats(next, defender, reg);
  const critEval = evaluateCritTrigger(atkStats, defStats, attacker.weaponId, tacticId);
  const isCrit = critEval.guaranteedCrit || rollPercent(next.rng, critEval.critChance);

  const primaryRes = computeCombatDamage(next, attacker, defender, tacticId, isCrit, reg);
  defender.troops = Math.max(0, defender.troops - primaryRes.troopDamage);
  defender.will = Math.max(0, defender.will - primaryRes.willLossTarget);
  if (atkForce) atkForce.tp += tactic.willCost > 0 ? 35 : 15;

  const leaderName = next.persons[attacker.officerIds[0]]?.name ?? 'ทัพ';
  const defName = next.persons[defender.officerIds[0]]?.name ?? 'ศัตรู';

  pushFX(
    next,
    defender.pos,
    `${isCrit ? 'CRIT ' : ''}-${primaryRes.troopDamage}`,
    isCrit ? '#facc15' : '#ef4444',
    isCrit ? 'crit' : 'damage'
  );
  pushLog(
    next,
    'combat',
    `${leaderName} ใช้ [${tactic.nameTh}] ใส่ ${defName} เสียหาย ${primaryRes.troopDamage.toLocaleString()} นาย${isCrit ? ` (${critEval.reason}!)` : ''}`,
    primaryRes.trace
  );

  // Special Tactic Effects: Confuse, Ignite/Chain-Fire, Push-back, AoE Splash
  if (defender.troops > 0 && tactic.causesConfuse) {
    const confChance = isCrit ? 85 : 45;
    if (rollPercent(next.rng, confChance)) {
      defender.status = 'confused';
      defender.statusTurns = isCrit ? 2 : 1;
      pushFX(next, defender.pos, 'สับสน!', '#c084fc', 'stratagem');
    }
  }

  if (tactic.ignitesTile) {
    const fireMult = atkStats.skills.includes('fireGod') ? 2.0 : 1.0;
    applyChainFireAt(next, defender.pos, fireMult, reg);
  }

  if (defender.troops > 0 && tactic.pushesTarget) {
    const dir = getDirectionIndex(attacker.pos, defender.pos);
    let curPos = defender.pos;
    for (let step = 0; step < tactic.pushesTarget; step++) {
      const pushTo = getNeighborInDirection(next.map, curPos, dir);
      if (!pushTo) break;
      const pTile = getTile(next.map, pushTo.x, pushTo.y);
      if (
        !pTile ||
        pTile.terrain === TerrainId.Cliff ||
        pTile.terrain === TerrainId.River ||
        pTile.terrain === TerrainId.Sea ||
        pTile.unitId !== -1 ||
        pTile.baseId !== -1
      ) {
        break;
      }
      const prevTile = getTile(next.map, curPos.x, curPos.y)!;
      prevTile.unitId = -1;
      pTile.unitId = defender.id;
      defender.pos = pushTo;
      curPos = pushTo;
    }
  }

  // AoE Splash for Halberd Sweep/Whirlwind, Bow Rain, Catapult
  if (tactic.isAoE) {
    const splashCenter =
      tacticId === 'halberd_sweep' || tacticId === 'halberd_whirl' ? attacker.pos : targetPos;
    const splashHexes = getNeighbors(next.map, splashCenter);
    for (const sh of splashHexes) {
      const st = getTile(next.map, sh.x, sh.y);
      if (!st || st.unitId === -1 || st.unitId === defender.id) continue;
      const other = next.units[st.unitId];
      if (!other || !areForcesHostile(next, attacker.forceId, other.forceId)) continue;
      const splashDmg = Math.floor(primaryRes.troopDamage * 0.65);
      other.troops = Math.max(0, other.troops - splashDmg);
      pushFX(next, other.pos, `AoE -${splashDmg}`, '#fb7185', 'damage');
      if (other.troops <= 0) handleUnitDestruction(next, attacker, other, reg);
    }
  }

  // Assist Attack (Sworn Brothers / Spouses / Assist skill!)
  if (defender.troops > 0) {
    const adjAllies = getNeighbors(next.map, defender.pos)
      .map((p) => getTile(next.map, p.x, p.y)?.unitId ?? -1)
      .map((id) => next.units[id])
      .filter((u): u is Unit => Boolean(u && u.id !== attacker.id && u.forceId === attacker.forceId));

    for (const ally of adjAllies) {
      const assistChance = getAssistAttackChance(next, attacker, ally, defender);
      if (assistChance > 0 && rollPercent(next.rng, assistChance)) {
        const assistRes = computeCombatDamage(next, ally, defender, 'normal_melee', false, reg);
        const assistDmg = Math.floor(assistRes.troopDamage * 0.55);
        defender.troops = Math.max(0, defender.troops - assistDmg);
        const allyName = next.persons[ally.officerIds[0]]?.name ?? 'พันธมิตร';
        pushFX(next, defender.pos, `ประสาน -${assistDmg}`, '#38bdf8', 'crit');
        pushLog(next, 'combat', `⚔️ โจมตีประสาน! ${allyName} ช่วยกระหน่ำซ้ำ -${assistDmg.toLocaleString()} นาย`);
        break;
      }
    }
  }

  // Counter-attack if melee and defender survived
  if (defender.troops <= 0) {
    handleUnitDestruction(next, attacker, defender, reg);
  } else if (!tactic.isRanged && hexDistance(attacker.pos, defender.pos) === 1) {
    const counterDmg = computeCounterDamage(next, defender, attacker, reg);
    if (counterDmg > 0) {
      attacker.troops = Math.max(0, attacker.troops - counterDmg);
      pushFX(next, attacker.pos, `โต้ -${counterDmg}`, '#fb923c', 'damage');
      if (attacker.troops <= 0) {
        handleUnitDestruction(next, defender, attacker, reg);
      }
    }
  }

  checkVictory(next);
  return { ok: true, message: 'โจมตีสำเร็จ', state: next, trace: primaryRes.trace };
}

/**
 * Execute San11 Stratagem (Fire, Confuse, Misinform, Ambush, Rally, Extinguish).
 */
export function executeStratagem(
  state: GameState,
  casterId: number,
  targetPos: HexPos,
  stratagemId: StratagemId
): CommandResult {
  const next = cloneState(state);
  const caster = next.units[casterId];
  if (!caster || caster.forceId !== next.activeForceId) {
    return { ok: false, message: 'ไม่สามารถใช้อุบายได้', state };
  }
  if (caster.actionDone || caster.status !== 'normal') {
    return { ok: false, message: 'ทัพนี้ดำเนินการแล้ว', state };
  }

  const spec = STRATAGEM_SPECS[stratagemId];
  if (hexDistance(caster.pos, targetPos) > spec.range) {
    return { ok: false, message: 'เป้าหมายอยู่นอกระยะอุบาย', state };
  }

  const tile = getTile(next.map, targetPos.x, targetPos.y);
  if (!tile) return { ok: false, message: 'พิกัดไม่ถูกต้อง', state };
  const targetUnit = tile.unitId !== -1 ? next.units[tile.unitId] : null;

  const reg = new PKHookRegistry(next.hookPreset, next.customHookOverrides);
  const evalRes = evaluateStratagem(next, caster, targetUnit, stratagemId, reg);
  if (caster.will < evalRes.willCost) {
    return { ok: false, message: `กำลังใจไม่พอ (ต้องการ ${evalRes.willCost})`, state };
  }

  caster.will -= evalRes.willCost;
  caster.actionDone = true;
  caster.hasMoved = true;

  const casterName = next.persons[caster.officerIds[0]]?.name ?? 'ทัพ';
  const force = next.forces[caster.forceId];

  if (stratagemId === 'rally') {
    const ally = targetUnit && targetUnit.forceId === caster.forceId ? targetUnit : caster;
    const cap = force?.researchedTechs.includes('train_1') ? 120 : 100;
    ally.will = Math.min(cap, ally.will + 25);
    ally.status = 'normal';
    ally.statusTurns = 0;
    pushFX(next, ally.pos, 'ปลุกใจ +25 Will', '#4ade80', 'heal');
    pushLog(next, 'stratagem', `${casterName} ใช้ [ปลุกใจ] ฟื้นกำลังใจ +25 และล้างสถานะสับสน`, evalRes.trace);
    return { ok: true, message: 'ปลุกใจสำเร็จ', state: next, trace: evalRes.trace };
  }

  if (stratagemId === 'extinguish') {
    tile.fireTurns = 0;
    for (const n of getNeighbors(next.map, targetPos)) {
      const nt = getTile(next.map, n.x, n.y);
      if (nt) nt.fireTurns = 0;
    }
    pushFX(next, targetPos, 'ดับไฟแล้ว', '#38bdf8', 'heal');
    pushLog(next, 'stratagem', `${casterName} ดับเพลิงรอบพื้นที่สำเร็จ`, evalRes.trace);
    return { ok: true, message: 'ดับไฟสำเร็จ', state: next, trace: evalRes.trace };
  }

  const succeeded = rollPercent(next.rng, evalRes.successChance);
  const isCrit = succeeded && rollPercent(next.rng, evalRes.critChance);

  if (!succeeded) {
    // Check Counter-Plot reflection (Sima Yi!)
    if (evalRes.canReflect && targetUnit) {
      caster.status = 'confused';
      caster.statusTurns = 1;
      const targetName = next.persons[targetUnit.officerIds[0]]?.name ?? 'ศัตรู';
      pushFX(next, caster.pos, 'โดนสะท้อนกล!', '#f43f5e', 'stratagem');
      pushLog(
        next,
        'stratagem',
        `⚡ ${targetName} ใช้สกิล [สะท้อนกล] ตีกลับอุบายใส่ ${casterName} จนสับสน!`,
        evalRes.trace
      );
      return { ok: true, message: 'อุบายถูกสะท้อนกลับ!', state: next, trace: evalRes.trace };
    }

    pushFX(next, targetPos, 'อุบายล้มเหลว', '#94a3b8', 'stratagem');
    pushLog(
      next,
      'stratagem',
      `${casterName} ใช้ [${spec.nameTh}] ไม่สำเร็จ (โอกาส ${evalRes.successChance}%)`,
      evalRes.trace
    );
    return { ok: true, message: 'อุบายล้มเหลว', state: next, trace: evalRes.trace };
  }

  if (force) force.tp += isCrit ? 40 : 25;

  const applyEffectToTarget = (u: Unit | null, pos: HexPos) => {
    if (stratagemId === 'fire') {
      applyChainFireAt(next, pos, (isCrit ? 1.35 : 1.0) * evalRes.fireDamageMultiplier, reg);
    } else if (u && (stratagemId === 'confuse' || stratagemId === 'misinform')) {
      u.status = 'confused';
      u.statusTurns = isCrit ? 2 : 1;
      u.will = Math.max(0, u.will - (isCrit ? 15 : 8));
      pushFX(next, u.pos, `${isCrit ? 'CRIT ' : ''}สับสน ${u.statusTurns} เทิร์น!`, '#c084fc', 'stratagem');
    } else if (u && stratagemId === 'ambush') {
      const dmg = Math.floor((isCrit ? 900 : 600) * (1 + (getDerivedUnitStats(next, caster).unitInt - 60) / 100));
      u.troops = Math.max(0, u.troops - dmg);
      u.status = 'confused';
      u.statusTurns = 1;
      pushFX(next, u.pos, `ซุ่มโจมตี -${dmg}`, '#a855f7', 'stratagem');
      if (u.troops <= 0) handleUnitDestruction(next, caster, u, reg);
    }
  };

  applyEffectToTarget(targetUnit, targetPos);
  pushLog(
    next,
    'stratagem',
    `✨ ${casterName} ใช้ [${spec.nameTh}] สำเร็จ${isCrit ? ' (CRIT!)' : ''} (โอกาส ${evalRes.successChance}%)`,
    evalRes.trace
  );

  // Chain Plot (Pang Tong): ricochets to an adjacent enemy unit!
  if (evalRes.canChain && targetUnit) {
    const chainTarget = getNeighbors(next.map, targetPos)
      .map((p) => getTile(next.map, p.x, p.y)?.unitId ?? -1)
      .map((id) => next.units[id])
      .find((u) => u && u.id !== targetUnit.id && areForcesHostile(next, caster.forceId, u.forceId));

    if (chainTarget) {
      applyEffectToTarget(chainTarget, chainTarget.pos);
      const cn = next.persons[chainTarget.officerIds[0]]?.name ?? 'ศัตรู';
      pushLog(next, 'stratagem', `🔗 สกิล [กลลูกโซ่] ชิ่งอุบายใส่ ${cn} ต่อเนื่อง!`);
    }
  }

  return { ok: true, message: 'ใช้อุบายสำเร็จ', state: next, trace: evalRes.trace };
}

/**
 * Build a Battlefield Structure (Camp, Fort, Watchtower, Drum, Music, FireTrap, FireBall, FlameOrb).
 */
export function buildFieldStructure(
  state: GameState,
  unitId: number,
  pos: HexPos,
  type: FieldStructureType
): CommandResult {
  const next = cloneState(state);
  const unit = next.units[unitId];
  if (!unit || unit.forceId !== next.activeForceId || unit.actionDone) {
    return { ok: false, message: 'ทัพไม่พร้อมก่อสร้าง', state };
  }
  if (hexDistance(unit.pos, pos) !== 1) {
    return { ok: false, message: 'ต้องก่อสร้างในช่องประชิด (ระยะ 1 ช่อง)', state };
  }
  const tile = getTile(next.map, pos.x, pos.y);
  if (
    !tile ||
    tile.unitId !== -1 ||
    tile.baseId !== -1 ||
    tile.structureId !== -1 ||
    tile.terrain === TerrainId.Cliff ||
    tile.terrain === TerrainId.River ||
    tile.terrain === TerrainId.Sea
  ) {
    return { ok: false, message: 'ไม่สามารถสร้างบนช่องนี้ได้', state };
  }

  const spec = FIELD_STRUCTURE_SPECS[type];
  const base = next.bases[unit.originBaseId] ?? Object.values(next.bases).find((b) => b.forceId === unit.forceId);
  const payFromUnit = unit.gold >= spec.goldCost;
  if (!payFromUnit && (!base || base.gold < spec.goldCost)) {
    return { ok: false, message: `ทองไม่พอ (ต้องการ ${spec.goldCost})`, state };
  }
  if (payFromUnit) unit.gold -= spec.goldCost;
  else base!.gold -= spec.goldCost;

  const sId = next.nextId++;
  next.structures[sId] = {
    id: sId,
    type,
    forceId: unit.forceId,
    pos: { ...pos },
    hp: spec.maxHp,
    maxHp: spec.maxHp,
  };
  tile.structureId = sId;
  unit.actionDone = true;
  unit.hasMoved = true;

  const force = next.forces[unit.forceId];
  if (force) force.tp += 20;

  pushFX(next, pos, `สร้าง ${spec.nameTh}`, '#38bdf8', 'heal');
  pushLog(next, 'domestic', `สร้าง [${spec.nameTh}] ในสนามรบ (-${spec.goldCost} ทอง)`);
  return { ok: true, message: `สร้าง ${spec.nameTh} สำเร็จ`, state: next };
}

/**
 * Build a City Facility on one of the base's `devSlots`.
 */
export function buildCityFacility(
  state: GameState,
  baseId: number,
  slotPos: HexPos,
  facilityType: FacilityType
): CommandResult {
  const next = cloneState(state);
  const base = next.bases[baseId];
  if (!base || base.forceId !== next.activeForceId) {
    return { ok: false, message: 'ไม่สามารถสร้างในฐานนี้ได้', state };
  }
  const force = next.forces[base.forceId];
  const spec = FACILITY_SPECS[facilityType];
  if (force.ap < spec.apCost) return { ok: false, message: `AP ไม่พอ (ต้องการ ${spec.apCost})`, state };
  if (base.gold < spec.goldCost) return { ok: false, message: `ทองไม่พอ (ต้องการ ${spec.goldCost})`, state };

  const tile = getTile(next.map, slotPos.x, slotPos.y);
  if (!tile || tile.areaId !== base.id || tile.terrain !== TerrainId.DevSlot || tile.facilityId !== -1) {
    return { ok: false, message: 'ช่องพัฒนาไม่ว่างหรือไม่ใช่ของเมืองนี้', state };
  }

  force.ap -= spec.apCost;
  base.gold -= spec.goldCost;
  force.tp += 25;

  const facId = next.nextId++;
  next.facilities[facId] = {
    id: facId,
    type: facilityType,
    pos: { ...slotPos },
    baseId: base.id,
    hp: spec.maxHp,
    maxHp: spec.maxHp,
    isComplete: true,
  };
  tile.facilityId = facId;
  base.facilityIds.push(facId);

  pushFX(next, slotPos, `+${spec.nameTh}`, '#fbbf24', 'heal');
  pushLog(next, 'domestic', `${base.name} สร้าง [${spec.nameTh}] (-${spec.goldCost} ทอง, -${spec.apCost} AP)`);
  return { ok: true, message: `สร้าง ${spec.nameTh} สำเร็จ`, state: next };
}

export type DomesticCommand = 'recruit' | 'drill' | 'patrol' | 'forge' | 'breed' | 'workshop';

export function executeDomesticAction(
  state: GameState,
  baseId: number,
  action: DomesticCommand,
  officerId: number
): CommandResult {
  const next = cloneState(state);
  const base = next.bases[baseId];
  const officer = next.persons[officerId];
  if (!base || !officer || base.forceId !== next.activeForceId) {
    return { ok: false, message: 'ไม่สามารถสั่งการได้', state };
  }
  if (officer.baseId !== base.id || officer.status !== 'active' || officer.actionDone) {
    return { ok: false, message: 'ขุนพลไม่พร้อมปฏิบัติงาน', state };
  }

  const force = next.forces[base.forceId];
  if (force.ap < 20) return { ok: false, message: 'AP ไม่พอ (ต้องการ 20 AP)', state };

  const baseFacilities = base.facilityIds.map((id) => next.facilities[id]).filter(Boolean);

  switch (action) {
    case 'recruit': {
      const barracks = baseFacilities.filter((f) => f.type === 'barracks');
      if (barracks.length === 0) return { ok: false, message: 'ต้องมีค่ายเกณฑ์ทหาร (Barracks) ก่อน', state };
      if (base.gold < 300) return { ok: false, message: 'ทองไม่พอ (ต้องการ 300)', state };
      const fameMult = officer.skillId === 'fame' ? 1.5 : 1.0;
      const gained = Math.floor((1200 + officer.stats.cha * 18 + barracks.length * 450) * fameMult);
      base.gold -= 300;
      base.troops += gained;
      base.order = Math.max(0, base.order - 8);
      base.will = Math.max(40, base.will - 6);
      pushLog(next, 'domestic', `${officer.name} เกณฑ์ทหารที่ ${base.name} +${gained.toLocaleString()} นาย (ความสงบ -8)`);
      break;
    }
    case 'drill': {
      const cap = force.researchedTechs.includes('train_1') ? 120 : 100;
      const gain = Math.floor(10 + officer.stats.lead / 10);
      base.will = Math.min(cap, base.will + gain);
      pushLog(next, 'domestic', `${officer.name} ฝึกทหารที่ ${base.name} กำลังใจ +${gain} (รวม ${base.will})`);
      break;
    }
    case 'patrol': {
      if (base.gold < 100) return { ok: false, message: 'ทองไม่พอ (ต้องการ 100)', state };
      const gain = Math.floor(8 + officer.stats.cha / 10);
      base.gold -= 100;
      base.order = Math.min(100, base.order + gain);
      pushLog(next, 'domestic', `${officer.name} ตรวจตราราษฎรที่ ${base.name} ความสงบ +${gain} (${base.order}/100)`);
      break;
    }
    case 'forge': {
      const forges = baseFacilities.filter((f) => f.type === 'forge');
      if (forges.length === 0) return { ok: false, message: 'ต้องมีโรงตีเหล็ก (Blacksmith) ก่อน', state };
      if (base.gold < 350) return { ok: false, message: 'ทองไม่พอ (ต้องการ 350)', state };
      const craftMult = officer.skillId === 'craft' ? 2.0 : 1.0;
      const amount = Math.floor((1800 + officer.stats.pol * 20) * craftMult);
      base.gold -= 350;
      base.weapons[WeaponId.Spear] += amount;
      base.weapons[WeaponId.Halberd] += Math.floor(amount * 0.8);
      base.weapons[WeaponId.Bow] += Math.floor(amount * 0.8);
      pushLog(next, 'domestic', `${officer.name} ตีอาวุธที่ ${base.name} (+หอก ${amount}, +ง้าว/ธนู ${Math.floor(amount * 0.8)})`);
      break;
    }
    case 'breed': {
      const stables = baseFacilities.filter((f) => f.type === 'stable');
      if (stables.length === 0) return { ok: false, message: 'ต้องมีคอกม้าศึก (Stable) ก่อน', state };
      if (base.gold < 400) return { ok: false, message: 'ทองไม่พอ (ต้องการ 400)', state };
      const breedMult = officer.skillId === 'breed' ? 2.0 : 1.0;
      const amount = Math.floor((2000 + officer.stats.pol * 22) * breedMult);
      base.gold -= 400;
      base.weapons[WeaponId.Cavalry] += amount;
      pushLog(next, 'domestic', `${officer.name} เพาะพันธุ์ม้าศึกที่ ${base.name} +${amount.toLocaleString()} ตัว`);
      break;
    }
    case 'workshop': {
      const workshops = baseFacilities.filter((f) => f.type === 'workshop');
      if (workshops.length === 0) return { ok: false, message: 'ต้องมีโรงเครื่องตีเมือง (Workshop) ก่อน', state };
      if (base.gold < 600) return { ok: false, message: 'ทองไม่พอ (ต้องการ 600)', state };
      base.gold -= 600;
      base.weapons[WeaponId.Ram] += 1;
      base.weapons[WeaponId.Catapult] += 1;
      pushLog(next, 'domestic', `${officer.name} สร้างรถกระทุ้ง +1 และเครื่องยิงหิน +1 ที่ ${base.name}`);
      break;
    }
  }

  force.ap -= 20;
  force.tp += 15;
  officer.actionDone = true;
  return { ok: true, message: 'ดำเนินการบริหารเมืองสำเร็จ', state: next };
}

/**
 * San11 Rice Merchant Exchange (Buy/Sell Food at base's fluctuating rate 1:3..1:7).
 */
export function tradeRice(
  state: GameState,
  baseId: number,
  mode: 'buy_food' | 'sell_food',
  goldOrFoodAmount: number
): CommandResult {
  const next = cloneState(state);
  const base = next.bases[baseId];
  if (!base || base.forceId !== next.activeForceId) {
    return { ok: false, message: 'ไม่สามารถแลกเปลี่ยนได้', state };
  }
  const force = next.forces[base.forceId];
  if (force.ap < 10) return { ok: false, message: 'AP ไม่พอ (ต้องการ 10 AP)', state };

  if (mode === 'buy_food') {
    const goldSpend = Math.min(goldOrFoodAmount, base.gold);
    if (goldSpend < 100) return { ok: false, message: 'ทองไม่พอซื้อเสบียง', state };
    const foodGained = goldSpend * base.riceRate;
    base.gold -= goldSpend;
    base.food += foodGained;
    force.ap -= 10;
    pushLog(next, 'economy', `${base.name} ซื้อเสบียง +${foodGained.toLocaleString()} ด้วย ${goldSpend} ทอง (อัตรา 1:${base.riceRate})`);
  } else {
    const foodSpend = Math.min(goldOrFoodAmount, base.food);
    if (foodSpend < base.riceRate * 100) return { ok: false, message: 'เสบียงไม่พอขาย', state };
    const goldGained = Math.floor(foodSpend / base.riceRate);
    base.food -= foodSpend;
    base.gold += goldGained;
    force.ap -= 10;
    pushLog(next, 'economy', `${base.name} ขายเสบียง ${foodSpend.toLocaleString()} ได้ +${goldGained} ทอง (อัตรา 1:${base.riceRate})`);
  }

  return { ok: true, message: 'แลกเปลี่ยนกับพ่อค้าสำเร็จ', state: next };
}

export function researchTech(state: GameState, forceId: number, techId: TechId): CommandResult {
  const next = cloneState(state);
  const force = next.forces[forceId];
  if (!force || force.id !== next.activeForceId) return { ok: false, message: 'ไม่ใช่เทิร์นฝ่ายนี้', state };
  if (force.researchedTechs.includes(techId)) return { ok: false, message: 'วิจัยเทคโนโลยีนี้แล้ว', state };

  const spec = TECH_TREE.find((t) => t.id === techId);
  if (!spec) return { ok: false, message: 'ไม่พบเทคโนโลยี', state };
  if (spec.prerequisite && !force.researchedTechs.includes(spec.prerequisite)) {
    return { ok: false, message: 'ต้องวิจัยขั้นก่อนหน้าให้สำเร็จก่อน', state };
  }

  const capital = Object.values(next.bases).find((b) => b.forceId === force.id);
  if (!capital || capital.gold < spec.goldCost) {
    return { ok: false, message: `ทองในคลังไม่พอ (ต้องการ ${spec.goldCost})`, state };
  }
  if (force.tp < spec.tpCost) return { ok: false, message: `Tech Points (TP) ไม่พอ (ต้องการ ${spec.tpCost})`, state };
  if (force.ap < 30) return { ok: false, message: 'AP ไม่พอ (ต้องการ 30 AP)', state };

  force.ap -= 30;
  force.tp -= spec.tpCost;
  capital.gold -= spec.goldCost;
  force.researchedTechs.push(techId);

  pushLog(next, 'domestic', `🔬 ${force.name} วิจัยเทคโนโลยี [${spec.nameTh}] สำเร็จ! (${spec.summary})`);
  return { ok: true, message: `วิจัย ${spec.nameTh} สำเร็จ`, state: next };
}

function checkVictory(state: GameState): void {
  const survivingForceIds = new Set(
    Object.values(state.bases)
      .filter((b) => b.forceId > 0)
      .map((b) => b.forceId)
  );
  if (survivingForceIds.size === 1) {
    state.winnerForceId = Array.from(survivingForceIds)[0];
    const winner = state.forces[state.winnerForceId];
    pushLog(state, 'system', `🏆 ${winner?.name ?? 'ผู้ชนะ'} รวมแผ่นดินในฉาก ${state.scenarioTitle} ได้สำเร็จ!`);
  }
}

/**
 * Process End of Active Force's Turn & Advance 10-Day Xun Calendar when round completes.
 */
export function endTurn(state: GameState): CommandResult {
  const next = cloneState(state);
  const reg = new PKHookRegistry(next.hookPreset, next.customHookOverrides);
  const activeId = next.activeForceId;

  // 1. Active force field structures (Watchtower auto-fire, Music Platform Will regen)
  for (const s of Object.values(next.structures)) {
    if (s.forceId !== activeId) continue;
    if (s.type === 'watchtower') {
      const target = Object.values(next.units).find(
        (u) => areForcesHostile(next, activeId, u.forceId) && hexDistance(s.pos, u.pos) <= 2
      );
      if (target) {
        const dmg = 280;
        target.troops = Math.max(0, target.troops - dmg);
        pushFX(next, target.pos, `หอธนู -${dmg}`, '#f97316', 'damage');
        if (target.troops <= 0) {
          const tile = getTile(next.map, target.pos.x, target.pos.y);
          if (tile) tile.unitId = -1;
          delete next.units[target.id];
        }
      }
    } else if (s.type === 'musicPlatform') {
      const cap = next.forces[activeId]?.researchedTechs.includes('train_1') ? 120 : 100;
      for (const u of Object.values(next.units)) {
        if (u.forceId === activeId && hexDistance(s.pos, u.pos) <= 2) {
          u.will = Math.min(cap, u.will + 12);
        }
      }
    }
  }

  // 2. Unit Logistics (Food Consumption & Starvation) + Status Recovery + Fire/Poison damage
  for (const unit of Object.values(next.units)) {
    if (unit.forceId !== activeId) continue;

    // Food consumption (FUNC_152)
    const consumed = computeUnitFoodConsumption(next, unit, reg);
    if (unit.food >= consumed) {
      unit.food -= consumed;
    } else {
      unit.food = 0;
      const desertion = Math.max(150, Math.floor(unit.troops * 0.12));
      unit.troops = Math.max(0, unit.troops - desertion);
      unit.will = Math.max(0, unit.will - 15);
      const ln = next.persons[unit.officerIds[0]]?.name ?? 'ทัพ';
      pushFX(next, unit.pos, `อดอยาก -${desertion}!`, '#ef4444', 'fire');
      pushLog(next, 'logistics', `⚠️ ทัพ ${ln} ขาดเสบียง! ทหารหนีทัพ -${desertion} นาย, กำลังใจ -15`);
      if (unit.troops <= 0) {
        const t = getTile(next.map, unit.pos.x, unit.pos.y);
        if (t) t.unitId = -1;
        delete next.units[unit.id];
        continue;
      }
    }

    // Tile fire / poison damage
    const tile = getTile(next.map, unit.pos.x, unit.pos.y);
    if (tile && tile.fireTurns > 0 && !unitHasSkill(next, unit, 'fireGod')) {
      const dmg = Math.floor(reg.getConfig().baseFireDamage * 0.6);
      unit.troops = Math.max(50, unit.troops - dmg);
      pushFX(next, unit.pos, `🔥 -${dmg}`, '#f97316', 'fire');
    }
    if (tile && tile.terrain === TerrainId.Poison) {
      const dmg = 220;
      unit.troops = Math.max(50, unit.troops - dmg);
      pushFX(next, unit.pos, `พิษ -${dmg}`, '#a855f7', 'stratagem');
    }

    // Music skill passive Will recovery for adjacent allies
    if (unitHasSkill(next, unit, 'music')) {
      const cap = next.forces[activeId]?.researchedTechs.includes('train_1') ? 120 : 100;
      for (const ally of Object.values(next.units)) {
        if (ally.forceId === activeId && hexDistance(unit.pos, ally.pos) <= 1) {
          ally.will = Math.min(cap, ally.will + 10);
        }
      }
    }

    // Decrement abnormal status
    if (unit.statusTurns > 0) {
      unit.statusTurns -= 1;
      if (unit.statusTurns === 0) unit.status = 'normal';
    }
  }

  // Advance to next surviving force
  const currentIdx = next.forceOrder.indexOf(activeId);
  let nextIdx = (currentIdx + 1) % next.forceOrder.length;
  let wrappedRound = nextIdx === 0;

  // Skip eliminated forces (no bases & no units)
  for (let guard = 0; guard < next.forceOrder.length; guard++) {
    const fid = next.forceOrder[nextIdx];
    const hasAssets =
      Object.values(next.bases).some((b) => b.forceId === fid) ||
      Object.values(next.units).some((u) => u.forceId === fid);
    if (hasAssets) break;
    nextIdx = (nextIdx + 1) % next.forceOrder.length;
    if (nextIdx === 0) wrappedRound = true;
  }

  next.activeForceId = next.forceOrder[nextIdx];

  // If full round finished => Advance 10-Day Xun Calendar!
  if (wrappedRound) {
    next.turn += 1;
    if (next.date.xun < 3) {
      next.date.xun = (next.date.xun + 1) as 2 | 3;
    } else {
      next.date.xun = 1;
      if (next.date.month < 12) {
        next.date.month += 1;
      } else {
        next.date.month = 1;
        next.date.year += 1;
      }
      next.date.season = getSeasonForMonth(next.date.month);
      next.date.windDir = nextInt(next.rng, 0, 5) as WindDirection;
    }

    // Fire decay & slight wind spread
    const burningToSpread: HexPos[] = [];
    for (const tile of next.map.tiles) {
      if (tile.fireTurns > 0) {
        if (rollPercent(next.rng, 30)) burningToSpread.push({ x: tile.x, y: tile.y });
        tile.fireTurns -= 1;
      }
    }

    // Decrement Truce timers on diplomacy relations
    for (const rel of next.diplomacy) {
      if (rel.state === 'truce' && rel.truceTurns > 0) {
        rel.truceTurns -= 1;
        if (rel.truceTurns === 0) {
          rel.state = 'neutral';
          const fa = next.forces[rel.forceA]?.shortName ?? '';
          const fb = next.forces[rel.forceB]?.shortName ?? '';
          pushLog(next, 'system', `🕊️ สัญญาสงบศึกระหว่าง ${fa} และ ${fb} หมดอายุแล้ว`);
        }
      }
    }
    for (const bp of burningToSpread) {
      const downwind = getNeighborInDirection(next.map, bp, next.date.windDir);
      if (downwind) {
        const dt = getTile(next.map, downwind.x, downwind.y);
        if (dt && isFlammableTerrain(dt.terrain) && dt.fireTurns === 0) {
          dt.fireTurns = 1;
        }
      }
    }

    // 1st of EVERY Month: Monthly Gold Income (FUNC_150) + Academy TP + Rice rate shift
    if (next.date.xun === 1) {
      for (const base of Object.values(next.bases)) {
        if (base.forceId === 0) continue;
        const goldRes = computeMonthlyGoldIncome(next, base, reg);
        base.gold += goldRes.gold;
        base.riceRate = nextInt(next.rng, 3, 7);

        // Academy TP bonus
        const academies = base.facilityIds.filter((id) => next.facilities[id]?.type === 'academy').length;
        if (academies > 0 && next.forces[base.forceId]) {
          next.forces[base.forceId].tp += academies * 40;
        }
        if (base.forceId === next.forceOrder[0]) {
          pushLog(next, 'economy', `💰 ${base.name} เก็บภาษีรายเดือน +${goldRes.gold.toLocaleString()} ทอง (เรตข้าว 1:${base.riceRate})`, goldRes.trace);
        }
      }
    }

    // 1st of JULY (Once per year!): Authentic San11 Annual Harvest (FUNC_151)
    if (next.date.month === 7 && next.date.xun === 1) {
      pushLog(next, 'economy', `🌾 ฤดูเก็บเกี่ยวประจำปี (1 กรกฎาคม ค.ศ. ${next.date.year}) — เก็บเกี่ยวข้าวทั่วแผ่นดิน!`);
      for (const base of Object.values(next.bases)) {
        if (base.forceId === 0) continue;
        const foodRes = computeAnnualHarvestFood(next, base, reg);
        base.food += foodRes.food;
        if (base.forceId === next.forceOrder[0]) {
          pushLog(next, 'economy', `🌾 ${base.name} เก็บเกี่ยวข้าวประจำปี +${foodRes.food.toLocaleString()} เสบียง`, foodRes.trace);
        }
      }
    }

    // Evaluate Historical / Seasonal / Anti-Hegemon Coalition Events!
    const evt = evaluateCalendarEvents(next);
    if (evt) {
      next.pendingEvent = evt;
      pushLog(next, 'system', `${evt.title} — ${evt.effectSummary}`);
    }
  }

  // Refresh next active force's AP, Units, and Officers
  const nextForce = next.forces[next.activeForceId];
  if (nextForce) {
    const apGain = computeTurnApRecovery(next, nextForce);
    nextForce.ap = Math.min(nextForce.maxAp, nextForce.ap + apGain);
  }
  for (const u of Object.values(next.units)) {
    if (u.forceId === next.activeForceId) {
      u.hasMoved = false;
      u.actionDone = false;
    }
  }
  for (const p of Object.values(next.persons)) {
    if (p.forceId === next.activeForceId && p.status === 'active') {
      p.actionDone = false;
    }
  }

  checkVictory(next);
  return { ok: true, message: `เริ่มเทิร์นของ ${nextForce?.name ?? ''}`, state: next };
}

/**
 * Relocate a ready officer from one friendly base to another (10 AP).
 */
export function relocateOfficer(
  state: GameState,
  officerId: number,
  targetBaseId: number
): CommandResult {
  const next = cloneState(state);
  const officer = next.persons[officerId];
  const targetBase = next.bases[targetBaseId];
  if (!officer || !targetBase) return { ok: false, message: 'ไม่พบขุนพลหรือฐานเป้าหมาย', state };
  if (officer.forceId !== next.activeForceId || targetBase.forceId !== next.activeForceId) {
    return { ok: false, message: 'ย้ายได้เฉพาะขุนพลและฐานฝ่ายตนเอง', state };
  }
  if (officer.status !== 'active' || officer.actionDone || officer.baseId === targetBase.id) {
    return { ok: false, message: 'ขุนพลไม่พร้อมย้ายฐาน', state };
  }
  const force = next.forces[next.activeForceId];
  if (!force || force.ap < 10) return { ok: false, message: 'AP ไม่พอ (ต้องการ 10 AP)', state };

  const fromName = officer.baseId ? next.bases[officer.baseId]?.name ?? '' : '';
  force.ap -= 10;
  officer.baseId = targetBase.id;
  officer.actionDone = true;

  pushLog(next, 'logistics', `🏇 ย้ายขุนพล ${officer.name} จาก ${fromName} ไปประจำการที่ ${targetBase.name} (-10 AP)`);
  pushFX(next, targetBase.pos, `ย้าย ${officer.name}`, '#38bdf8', 'heal');
  return { ok: true, message: `ย้าย ${officer.name} ไปยัง ${targetBase.name} สำเร็จ`, state: next };
}

/**
 * Direct Persuasion / Recruitment of a Free Officer or Captive using Affinity Ring + CHA (20 AP).
 */
export function recruitOfficerDirect(
  state: GameState,
  baseId: number,
  recruiterId: number,
  targetOfficerId: number
): CommandResult {
  const next = cloneState(state);
  const base = next.bases[baseId];
  const recruiter = next.persons[recruiterId];
  const target = next.persons[targetOfficerId];
  if (!base || !recruiter || !target) return { ok: false, message: 'ไม่พบข้อมูลขุนพล', state };
  const force = next.forces[base.forceId];
  if (!force || force.id !== next.activeForceId || force.ap < 20) {
    return { ok: false, message: 'ต้องการ 20 AP ในการเกลี้ยกล่อม', state };
  }
  if (recruiter.baseId !== base.id || recruiter.status !== 'active' || recruiter.actionDone) {
    return { ok: false, message: `${recruiter.name} ไม่พร้อมปฏิบัติงาน`, state };
  }
  if (target.status !== 'free' && target.status !== 'captive') {
    return { ok: false, message: 'เป้าหมายไม่ใช่ขุนพลอิสระหรือเชลยศึก', state };
  }

  const leader = next.persons[force.leaderId];
  const affDist = leader ? affinityDistance(leader.affinity, target.affinity) : 35;
  const isHated = leader ? target.hatedIds.includes(leader.id) : false;
  const isLiked = leader ? target.likedIds.includes(leader.id) : false;

  let chance = isHated
    ? 5
    : Math.max(
        15,
        Math.min(
          95,
          Math.floor(45 + recruiter.stats.cha * 0.45 - affDist * 0.75 + (isLiked ? 20 : 0) - (target.status === 'captive' ? 18 : 0))
        )
      );

  const trace: FormulaTrace = {
    id: `trace_rec_${next.nextId++}`,
    turn: next.turn,
    hookId: HookId.FUNC_206_STRATAGEM_CHANCE,
    preset: next.hookPreset,
    title: `เกลี้ยกล่อม: ${recruiter.name} → ${target.name}`,
    summary: `โอกาสสำเร็จ ${chance}% (Affinity Dist = ${affDist})`,
    steps: [
      { label: 'ระยะห่าง Affinity (วงแหวน 0–149)', expression: `dist(${leader?.affinity ?? 0}, ${target.affinity})`, value: affDist },
      { label: 'เสน่ห์ผู้เกลี้ยกล่อม (CHA)', expression: `CHA=${recruiter.stats.cha}, สถานะ=${target.status}`, value: `${chance}%` },
    ],
    finalValue: `${chance}%`,
  };

  force.ap -= 20;
  recruiter.actionDone = true;

  if (rollPercent(next.rng, chance)) {
    target.forceId = force.id;
    target.baseId = base.id;
    target.status = 'active';
    target.loyalty = 85;
    target.actionDone = true;
    force.tp += 50;
    pushFX(next, base.pos, `ได้ตัว ${target.name}!`, '#4ade80', 'capture');
    pushLog(next, 'domestic', `🤝 ${recruiter.name} เกลี้ยกล่อม ${target.name} เข้าร่วม ${force.name} สำเร็จ! (โอกาส ${chance}%)`, trace);
    return { ok: true, message: `${target.name} ยอมเข้าร่วมทัพแล้ว!`, state: next, trace };
  }

  pushLog(next, 'domestic', `❌ ${recruiter.name} เกลี้ยกล่อม ${target.name} ไม่สำเร็จ (โอกาส ${chance}%) — ลองเปิดโต๊ะโต้วาทีได้!`, trace);
  return { ok: true, message: `${target.name} ปฏิเสธคำเชิญ (โอกาส ${chance}%)`, state: next, trace };
}

/**
 * Release a Captive Prisoner: returns them home, improves diplomacy (+15), Order (+5), and awards +30 TP.
 */
export function releaseCaptive(state: GameState, baseId: number, captiveId: number): CommandResult {
  const next = cloneState(state);
  const base = next.bases[baseId];
  const captive = next.persons[captiveId];
  if (!base || !captive || base.forceId !== next.activeForceId || captive.status !== 'captive' || captive.baseId !== base.id) {
    return { ok: false, message: 'ไม่พบเชลยศึกในฐานนี้', state };
  }

  const origForceId = captive.forceId;
  const origBase = origForceId ? Object.values(next.bases).find((b) => b.forceId === origForceId) : null;
  if (origBase) {
    captive.baseId = origBase.id;
    captive.status = 'active';
    captive.actionDone = true;
  } else {
    captive.forceId = null;
    captive.baseId = base.id;
    captive.status = 'free';
  }

  if (origForceId) {
    const rel = next.diplomacy.find(
      (r) =>
        (r.forceA === base.forceId && r.forceB === origForceId) ||
        (r.forceA === origForceId && r.forceB === base.forceId)
    );
    if (rel) rel.friendliness = Math.min(100, rel.friendliness + 15);
  }
  base.order = Math.min(100, base.order + 5);
  next.forces[base.forceId].tp += 30;

  pushLog(next, 'domestic', `🕊️ ปล่อยตัวเชลยศึก ${captive.name} ด้วยเมตตาธรรม (ความสงบ +5, TP +30)`);
  return { ok: true, message: `ปล่อยตัว ${captive.name} แล้ว (+30 TP)`, state: next };
}

/**
 * Execute a Captive Prisoner: permanently removes officer, causes grudge with relatives/sworn brothers!
 */
export function executeCaptive(state: GameState, baseId: number, captiveId: number): CommandResult {
  const next = cloneState(state);
  const base = next.bases[baseId];
  const captive = next.persons[captiveId];
  if (!base || !captive || base.forceId !== next.activeForceId || captive.status !== 'captive' || captive.baseId !== base.id) {
    return { ok: false, message: 'ไม่พบเชลยศึกในฐานนี้', state };
  }

  const execLeaderId = next.forces[base.forceId]?.leaderId;
  captive.status = 'dead';
  captive.baseId = null;
  captive.unitId = null;

  // Create blood grudge with Sworn Brothers, Spouse, and Liked officers!
  if (execLeaderId) {
    for (const p of Object.values(next.persons)) {
      if (
        p.id !== captive.id &&
        ((captive.swornGroupId !== null && p.swornGroupId === captive.swornGroupId) ||
          p.spouseId === captive.id ||
          p.likedIds.includes(captive.id))
      ) {
        if (!p.hatedIds.includes(execLeaderId)) p.hatedIds.push(execLeaderId);
      }
    }
  }

  pushLog(next, 'combat', `⚔️ ประหารเชลยศึก ${captive.name} ที่ ${base.name} — สร้างความแค้นแก่พี่น้องและสหายร่วมสาบาน!`);
  return { ok: true, message: `ประหาร ${captive.name} แล้ว`, state: next };
}

/**
 * Transport Convoy Resupply: Transfer Food, Reinforcements (Troops up to maxTroops), and Gold
 * to an adjacent friendly unit right on the battlefield!
 */
export function resupplyUnit(
  state: GameState,
  transportUnitId: number,
  targetUnitId: number
): CommandResult {
  const next = cloneState(state);
  const convoy = next.units[transportUnitId];
  const target = next.units[targetUnitId];
  if (!convoy || !target || convoy.id === target.id) {
    return { ok: false, message: 'ไม่พบกองลำเลียงหรือทัพเป้าหมาย', state };
  }
  if (convoy.forceId !== next.activeForceId || target.forceId !== convoy.forceId) {
    return { ok: false, message: 'ส่งกำลังบำรุงได้เฉพาะทัพฝ่ายตนเอง', state };
  }
  if (convoy.weaponId !== WeaponId.Transport) {
    return { ok: false, message: 'ต้องเป็นกองลำเลียงจึงจะถ่ายโอนเสบียงและกำลังเสริมได้', state };
  }
  if (convoy.actionDone || convoy.status !== 'normal') {
    return { ok: false, message: 'กองลำเลียงนี้ดำเนินการแล้วในเทิร์นนี้', state };
  }
  if (hexDistance(convoy.pos, target.pos) !== 1) {
    return { ok: false, message: 'กองลำเลียงต้องอยู่ประชิดทัพเป้าหมาย (ระยะ 1 ช่อง)', state };
  }

  // Keep minimal food (400) and troops (500) on the convoy so it can return safely
  const transferableFood = Math.max(0, Math.min(6000, convoy.food - 400));
  const troopNeed = Math.max(0, target.maxTroops - target.troops);
  const transferableTroops = Math.max(0, Math.min(troopNeed, convoy.troops - 500));
  const transferableGold = Math.min(300, convoy.gold);

  if (transferableFood === 0 && transferableTroops === 0 && transferableGold === 0) {
    return { ok: false, message: 'กองลำเลียงมีเสบียง/ทหารไม่พอแบ่งส่งเพิ่ม หรือทัพเป้าหมายเต็มแล้ว', state };
  }

  convoy.food -= transferableFood;
  target.food += transferableFood;

  convoy.troops -= transferableTroops;
  target.troops += transferableTroops;

  convoy.gold -= transferableGold;
  target.gold += transferableGold;

  convoy.actionDone = true;
  convoy.hasMoved = true;

  const convoyName = next.persons[convoy.officerIds[0]]?.name ?? 'กองลำเลียง';
  const targetName = next.persons[target.officerIds[0]]?.name ?? 'ทัพแนวหน้า';
  pushFX(
    next,
    target.pos,
    `📦 +${transferableFood} ข้าว${transferableTroops > 0 ? ` +${transferableTroops} พล` : ''}`,
    '#4ade80',
    'heal'
  );
  pushLog(
    next,
    'logistics',
    `📦 กองลำเลียง ${convoyName} เติมกำลังบำรุงให้ทัพ ${targetName} (เสบียง +${transferableFood.toLocaleString()}, ทหาร +${transferableTroops.toLocaleString()})`
  );

  return { ok: true, message: `ถ่ายโอนเสบียง +${transferableFood.toLocaleString()} และทหาร +${transferableTroops.toLocaleString()} สำเร็จ!`, state: next };
}

/**
 * Assign an Auto-District Delegation policy to a friendly Base (San11 Corps / District system).
 */
export function setBaseDistrictPolicy(
  state: GameState,
  baseId: number,
  policy: DistrictPolicy
): CommandResult {
  const next = cloneState(state);
  const base = next.bases[baseId];
  if (!base || base.forceId !== next.activeForceId) {
    return { ok: false, message: 'ไม่สามารถตั้งค่านโยบายเขตปกครองของฐานนี้ได้', state };
  }
  base.districtPolicy = policy;
  const label =
    policy === 'manual'
      ? 'สั่งการด้วยตนเอง'
      : policy === 'develop_economy'
        ? 'เขตพัฒนาเศรษฐกิจอัตโนมัติ'
        : 'เขตส่งเสบียงขึ้นแนวหน้าอัตโนมัติ';
  pushLog(next, 'domestic', `🏛️ กำหนดนโยบายเขตปกครองให้ ${base.name} → [${label}]`);
  return { ok: true, message: `ตั้งค่า ${base.name} เป็น [${label}]`, state: next };
}

/**
 * Update custom PKHookRegistry formula overrides live (SIRE-style Mod Editor).
 */
export function updateHookOverrides(
  state: GameState,
  overrides: Partial<HookPresetConfig>
): CommandResult {
  const next = cloneState(state);
  const cleaned: Record<string, number | boolean> = { ...(next.customHookOverrides ?? {}) };
  for (const [k, v] of Object.entries(overrides)) {
    if (typeof v === 'number' || typeof v === 'boolean') {
      cleaned[k] = v;
    }
  }
  next.customHookOverrides = cleaned;
  next.commandHistory.push({
    turn: next.turn,
    forceId: next.activeForceId,
    action: 'updateHookOverrides',
    summary: `ปรับสูตร PKHook (${Object.keys(overrides).length} ค่า)`,
  });
  pushLog(next, 'system', `⚙️ ปรับแต่งค่าสูตรคำนวณผ่าน PKHook Mod Editor (${Object.keys(overrides).length} พารามิเตอร์)`);
  return { ok: true, message: 'บันทึกการปรับแต่งสูตร PKHook แล้ว', state: next };
}

export function resetHookOverrides(state: GameState): CommandResult {
  const next = cloneState(state);
  next.customHookOverrides = {};
  pushLog(next, 'system', `♻️ รีเซ็ตค่าสูตร PKHook กลับเป็นค่ามาตรฐานของ [${next.hookPreset}]`);
  return { ok: true, message: 'รีเซ็ตสูตรกลับเป็นค่ามาตรฐานแล้ว', state: next };
}

export function dismissPendingEvent(state: GameState): GameState {
  const next = cloneState(state);
  next.pendingEvent = null;
  return next;
}

/**
 * Create a game with custom Human-controlled forces (Any-Faction or Hot-Seat!) & Difficulty.
 */
export function createConfiguredGame(
  scenario: ScenarioDefinition,
  options: {
    preset: HookPresetId;
    difficulty: 'normal' | 'hard' | 'super';
    humanForceIds: number[];
  }
): GameState {
  const state = createGameFromScenario(scenario, options.preset);
  state.difficulty = options.difficulty;
  for (const f of Object.values(state.forces)) {
    f.isAI = !options.humanForceIds.includes(f.id);
  }
  // Start turn order on the first human-controlled force so player plays immediately!
  const firstHuman = options.humanForceIds.find((id) => Boolean(state.forces[id]));
  if (firstHuman !== undefined) {
    state.activeForceId = firstHuman;
    state.forceOrder = [
      firstHuman,
      ...state.forceOrder.filter((id) => id !== firstHuman),
    ];
  }
  return state;
}
