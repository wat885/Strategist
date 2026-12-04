import {
  Base,
  FormulaTrace,
  FormulaTraceStep,
  GameState,
  Unit,
} from '../schema/entities.js';
import {
  HookId,
  TACTIC_SPECS,
  TacticId,
  TerrainId,
  WeaponId,
} from '../schema/enums.js';
import { PKHookRegistry } from '../hooks/registry.js';
import { getTile, hexDistance } from '../map/hexGrid.js';
import {
  affinityDistance,
  DerivedUnitStats,
  getDerivedUnitStats,
  getRelationshipDivisor,
} from './unitStats.js';

export interface CombatDamageResult {
  troopDamage: number;
  baseHpDamage: number;
  isCrit: boolean;
  willLossTarget: number;
  counterMultiplier: number;
  trace: FormulaTrace;
}

/**
 * San11 Weapon Triangle Counter Matrix:
 * Spear > Cavalry > Halberd > Spear, Cavalry > Bow, Siege weak to melee
 */
export function getWeaponCounterMultiplier(
  atkWeapon: WeaponId,
  defWeapon: WeaponId,
  advMult: number,
  disadvMult: number
): number {
  if (atkWeapon === WeaponId.Spear && defWeapon === WeaponId.Cavalry) return advMult;
  if (atkWeapon === WeaponId.Cavalry && defWeapon === WeaponId.Halberd) return advMult;
  if (atkWeapon === WeaponId.Halberd && defWeapon === WeaponId.Spear) return advMult;
  if (atkWeapon === WeaponId.Cavalry && defWeapon === WeaponId.Bow) return advMult;

  if (atkWeapon === WeaponId.Cavalry && defWeapon === WeaponId.Spear) return disadvMult;
  if (atkWeapon === WeaponId.Halberd && defWeapon === WeaponId.Cavalry) return disadvMult;
  if (atkWeapon === WeaponId.Spear && defWeapon === WeaponId.Halberd) return disadvMult;
  if (atkWeapon === WeaponId.Bow && defWeapon === WeaponId.Cavalry) return disadvMult;

  const isDefSiege =
    defWeapon === WeaponId.Ram ||
    defWeapon === WeaponId.Tower ||
    defWeapon === WeaponId.Catapult ||
    defWeapon === WeaponId.Juggernaut;
  if (isDefSiege && atkWeapon !== WeaponId.Bow) return 1.15;

  const isAtkSiege =
    atkWeapon === WeaponId.Ram ||
    atkWeapon === WeaponId.Tower ||
    atkWeapon === WeaponId.Catapult ||
    atkWeapon === WeaponId.Juggernaut;
  if (isAtkSiege && defWeapon !== WeaponId.Transport) return 0.8;

  return 1.0;
}

export function isNearFriendlyDrumPlatform(state: GameState, unit: Unit): boolean {
  for (const s of Object.values(state.structures)) {
    if (s.type === 'drumPlatform' && s.forceId === unit.forceId) {
      if (hexDistance(unit.pos, s.pos) <= 3) return true;
    }
  }
  return false;
}

/**
 * Determine whether a tactic/attack triggers a San11 Critical Hit via officer skills or WAR advantage.
 */
export function evaluateCritTrigger(
  atkStats: DerivedUnitStats,
  defStats: DerivedUnitStats,
  weapon: WeaponId,
  tacticId: TacticId,
  forceCrit?: boolean
): { guaranteedCrit: boolean; critChance: number; reason: string } {
  if (forceCrit) return { guaranteedCrit: true, critChance: 100, reason: 'Force Crit' };

  const skills = atkStats.skills;
  const isTactic = tacticId !== 'normal_melee' && tacticId !== 'normal_ranged';

  if (skills.includes('godOfWar') && atkStats.effWar > defStats.effWar) {
    return { guaranteedCrit: true, critChance: 100, reason: 'สกิล เทพสงคราม' };
  }
  if (skills.includes('flyingGeneral') && atkStats.effWar > defStats.effWar) {
    return { guaranteedCrit: true, critChance: 100, reason: 'สกิล ขุนพลเหิน' };
  }
  if (
    skills.includes('fightingGod') &&
    (weapon === WeaponId.Spear || weapon === WeaponId.Halberd)
  ) {
    return { guaranteedCrit: true, critChance: 100, reason: 'สกิล เทพนักรบ' };
  }
  if (skills.includes('braveGeneral') && isTactic && atkStats.effWar > defStats.effWar) {
    return { guaranteedCrit: true, critChance: 100, reason: 'สกิล ขุนพลกล้า' };
  }
  if (skills.includes('spearGod') && weapon === WeaponId.Spear && isTactic) {
    return { guaranteedCrit: true, critChance: 100, reason: 'สกิล เทพหอก' };
  }
  if (skills.includes('halberdGod') && weapon === WeaponId.Halberd && isTactic) {
    return { guaranteedCrit: true, critChance: 100, reason: 'สกิล เทพง้าว' };
  }
  if (skills.includes('bowGod') && weapon === WeaponId.Bow && isTactic) {
    return { guaranteedCrit: true, critChance: 100, reason: 'สกิล เทพธนู' };
  }
  if (skills.includes('cavGod') && weapon === WeaponId.Cavalry && isTactic) {
    return { guaranteedCrit: true, critChance: 100, reason: 'สกิล เทพม้าศึก' };
  }
  if (skills.includes('whiteHorse') && weapon === WeaponId.Cavalry && isTactic) {
    return { guaranteedCrit: true, critChance: 100, reason: 'สกิล อาชาขาว' };
  }

  // Base crit chance scales lightly with WAR gap
  const baseChance = Math.max(4, Math.min(25, 6 + Math.floor((atkStats.effWar - defStats.effWar) * 0.35)));
  return { guaranteedCrit: false, critChance: baseChance, reason: 'โอกาสคริติคอลพื้นฐาน' };
}

/**
 * Exact San11PK Reverse-Engineered Master Combat Damage Formula (FUNC_209):
 *
 * Damage = INT(
 *   [ (sqrt(DmgCoeff * 64) + max(0, INT((Atk^2 - max(defFloor, Def)^2) / atkSqDivisor))
 *      + max(0, INT((AtkTroops - DefTroops) / 2000)) + 50)
 *     * 10 * RatioPart * ScalePart ]
 *   * Modifiers
 * )
 */
export function computeCombatDamage(
  state: GameState,
  attacker: Unit,
  defender: Unit,
  tacticId: TacticId,
  isCrit: boolean,
  hookRegistry?: PKHookRegistry
): CombatDamageResult {
  const reg = hookRegistry ?? new PKHookRegistry(state.hookPreset, state.customHookOverrides);
  const cfg = reg.getConfig();
  const tactic = TACTIC_SPECS[tacticId];
  const atkStats = getDerivedUnitStats(state, attacker, reg);
  const defStats = getDerivedUnitStats(state, defender, reg);

  const steps: FormulaTraceStep[] = [];

  // A. DmgCoeff term
  const dmgCoeffTerm = Math.sqrt(tactic.dmgCoeff * 64);
  steps.push({
    label: `A. สัมประสิทธิ์ท่า (${tactic.nameTh})`,
    expression: `sqrt(${tactic.dmgCoeff} × 64)`,
    value: Number(dmgCoeffTerm.toFixed(2)),
  });

  // B. Non-linear Squared Stat Difference
  const flooredDef = Math.max(cfg.defFloor, defStats.def);
  const statDiffTerm = Math.max(
    0,
    Math.floor((atkStats.atk * atkStats.atk - flooredDef * flooredDef) / cfg.atkSqDivisor)
  );
  steps.push({
    label: 'B. ผลต่างกำลังสอง (Atk² − Def²)',
    expression: `max(0, floor((${atkStats.atk}² − max(${cfg.defFloor},${defStats.def})²) / ${cfg.atkSqDivisor}))`,
    value: statDiffTerm,
  });

  // C. Troop scale term
  const troopDiffTerm = Math.max(0, Math.floor((attacker.troops - defender.troops) / 2000));
  steps.push({
    label: 'C. ความได้เปรียบจำนวนทหาร',
    expression: `max(0, floor((${attacker.troops} − ${defender.troops}) / 2000))`,
    value: troopDiffTerm,
  });

  const coreSum = dmgCoeffTerm + statDiffTerm + troopDiffTerm + 50;

  // D. RatioPart (Relative combat strength gate)
  const A = (Math.floor(attacker.troops * 0.01) + 300) * Math.pow(atkStats.atk + 50, 2);
  const B = (Math.floor(defender.troops * 0.01) + 300) * Math.pow(defStats.def + 50, 2);
  const ratioPct = Math.trunc((100 * A) / (A + B) - 50) + 50;
  const ratioPart = Math.max(0.15, ratioPct / 100);
  steps.push({
    label: 'D. RatioPart (ดุลกำลังรบ)',
    expression: `A/(A+B) → ${ratioPct}%`,
    value: Number(ratioPart.toFixed(3)),
  });

  // E. ScalePart (Square-root troop curve + Drum Platform)
  const hasDrum = isNearFriendlyDrumPlatform(state, attacker);
  const drumCoeff = hasDrum ? 1.15 : 1.0;
  const sqrtPart = Math.min(Math.sqrt(Math.floor(attacker.troops / 4)), 40) * 0.000476190455 * drumCoeff;
  const linearPart = Math.floor(attacker.troops / 200) * 0.012;
  const scalePart = Math.max(0.18, sqrtPart * 18 + linearPart);
  steps.push({
    label: 'E. ScalePart (เส้นโค้งทหาร + หอกลองศึก)',
    expression: `troops=${attacker.troops}, drum=${drumCoeff}×`,
    value: Number(scalePart.toFixed(3)),
  });

  // F. Sequential Modifiers
  const critMult = isCrit ? cfg.critMultiplier : 1.0;
  const counterMult = getWeaponCounterMultiplier(
    attacker.weaponId,
    defender.weaponId,
    cfg.advantageMultiplier,
    cfg.disadvantageMultiplier
  );

  // Tech multiplier
  const atkForce = state.forces[attacker.forceId];
  let techMult = 1.0;
  const w = attacker.weaponId;
  if (
    (w === WeaponId.Spear && atkForce?.researchedTechs.includes('spear_4')) ||
    (w === WeaponId.Halberd && atkForce?.researchedTechs.includes('halberd_4')) ||
    (w === WeaponId.Bow && atkForce?.researchedTechs.includes('bow_4')) ||
    (w === WeaponId.Cavalry && atkForce?.researchedTechs.includes('cav_4'))
  ) {
    techMult = 1.15;
  } else if (
    (w === WeaponId.Spear && atkForce?.researchedTechs.includes('spear_2')) ||
    (w === WeaponId.Halberd && atkForce?.researchedTechs.includes('halberd_2')) ||
    (w === WeaponId.Bow && atkForce?.researchedTechs.includes('bow_2')) ||
    (w === WeaponId.Cavalry && atkForce?.researchedTechs.includes('cav_2'))
  ) {
    techMult = 1.1;
  }

  // Terrain defense modifier
  const defTile = getTile(state.map, defender.pos.x, defender.pos.y);
  let terrainMult = 1.0;
  if (defTile?.terrain === TerrainId.Forest) terrainMult = 0.9;
  if (defTile?.terrain === TerrainId.Highland || defTile?.terrain === TerrainId.MountainPath) {
    terrainMult = 0.85;
  }
  if (defTile?.terrain === TerrainId.Wetland) terrainMult = 1.1;

  // Defender skill mitigations
  let defSkillMult = 1.0;
  if (defStats.skills.includes('rattanArmor') && !tactic.ignitesTile) {
    defSkillMult *= 0.5;
  } else if (defStats.skills.includes('rattanArmor') && tactic.ignitesTile) {
    defSkillMult *= 2.0;
  }
  if (defStats.skills.includes('indomitable') && defender.troops < 3000) {
    defSkillMult *= 0.65;
  }

  // Difficulty modifier (Super boosts AI, dampens player slightly)
  let diffMult = 1.0;
  if (state.difficulty === 'super') {
    diffMult = atkForce?.isAI ? 1.15 : 0.9;
  }

  const totalModifiers =
    critMult * counterMult * techMult * terrainMult * defSkillMult * diffMult * cfg.globalDamageScale;

  let rawDamage = Math.floor(coreSum * 10 * ratioPart * scalePart * totalModifiers);
  if (defStats.skills.includes('adamant') && rawDamage < 500) {
    rawDamage = 0;
  }
  rawDamage = Math.max(rawDamage === 0 ? 0 : 40, rawDamage);

  const finalDamage = reg.apply(
    HookId.FUNC_209_ATTACK_DAMAGE,
    { attacker, defender, tacticId, isCrit, atkStats, defStats },
    rawDamage
  );

  // Will loss on defender
  let willLoss = isCrit ? 8 : 4;
  if (atkStats.skills.includes('majesty')) willLoss += 16;
  else if (atkStats.skills.includes('sweep')) willLoss += 8;

  steps.push({
    label: 'F. ตัวคูณสภาพสนามรบ (Modifiers)',
    expression: `Crit(${critMult}) × Counter(${counterMult}) × Tech(${techMult}) × Terrain(${terrainMult}) × DefSkill(${defSkillMult}) × Global(${cfg.globalDamageScale})`,
    value: Number(totalModifiers.toFixed(3)),
  });

  const leaderName = state.persons[attacker.officerIds[0]]?.name ?? 'Unit';
  const targetName = state.persons[defender.officerIds[0]]?.name ?? 'Target';

  const trace: FormulaTrace = {
    id: `trace_dmg_${state.turn}_${state.nextId}`,
    turn: state.turn,
    hookId: HookId.FUNC_209_ATTACK_DAMAGE,
    preset: reg.getPresetId(),
    title: `FUNC_209 ดาเมจการรบ: ${leaderName} → ${targetName} (${tactic.nameTh})`,
    summary: `เสียหาย ${finalDamage.toLocaleString()} นาย${isCrit ? ' [CRIT!]' : ''}`,
    steps,
    finalValue: finalDamage,
  };

  return {
    troopDamage: finalDamage,
    baseHpDamage: 0,
    isCrit,
    willLossTarget: willLoss,
    counterMultiplier: counterMult,
    trace,
  };
}

/**
 * Damage against a Base (City / Gate / Port) — siege engines deal massive structural HP damage!
 */
export function computeSiegeBaseDamage(
  state: GameState,
  attacker: Unit,
  targetBase: Base,
  tacticId: TacticId,
  isCrit: boolean,
  hookRegistry?: PKHookRegistry
): CombatDamageResult {
  const reg = hookRegistry ?? new PKHookRegistry(state.hookPreset, state.customHookOverrides);
  const cfg = reg.getConfig();
  const tactic = TACTIC_SPECS[tacticId];
  const atkStats = getDerivedUnitStats(state, attacker, reg);

  const siegeMult = tactic.siegeBuildingMultiplier ?? 1.0;
  const critMult = isCrit ? cfg.critMultiplier : 1.0;
  const baseDef = targetBase.type === 'gate' ? 95 : targetBase.type === 'city' ? 85 : 70;

  const baseHpDmg = Math.max(
    80,
    Math.floor(
      (160 + Math.sqrt(attacker.troops) * 2.4 + Math.max(0, atkStats.atk - 40) * 3.5) *
        siegeMult *
        critMult *
        cfg.globalDamageScale
    )
  );
  const garrisonDmg = Math.max(
    60,
    Math.floor((baseHpDmg * 1.65 * (100 / baseDef)) * (tactic.isRanged ? 1.15 : 0.85))
  );

  const leaderName = state.persons[attacker.officerIds[0]]?.name ?? 'Unit';
  const trace: FormulaTrace = {
    id: `trace_siege_${state.turn}_${state.nextId}`,
    turn: state.turn,
    hookId: HookId.FUNC_209_ATTACK_DAMAGE,
    preset: reg.getPresetId(),
    title: `FUNC_209 ตีฐานที่มั่น: ${leaderName} → ${targetBase.name}`,
    summary: `HP ฐาน -${baseHpDmg} / ทหารป้องกัน -${garrisonDmg}`,
    steps: [
      { label: 'ATK ทัพบุก', expression: `ATK=${atkStats.atk}, Troops=${attacker.troops}`, value: atkStats.atk },
      { label: 'ตัวคูณตีเมือง (Siege)', expression: `${tactic.nameTh} (${siegeMult}×) × Crit (${critMult}×)`, value: Number((siegeMult * critMult).toFixed(2)) },
      { label: 'ความเสียหายกำแพง/ทหาร', expression: `BaseType=${targetBase.type} (Def=${baseDef})`, value: `HP -${baseHpDmg} / Garrison -${garrisonDmg}` },
    ],
    finalValue: baseHpDmg,
  };

  return {
    troopDamage: garrisonDmg,
    baseHpDamage: baseHpDmg,
    isCrit,
    willLossTarget: 5,
    counterMultiplier: 1.0,
    trace,
  };
}

/**
 * Counter-attack damage (FUNC_210): Melee attacks against normal-status enemies trigger a ~45% counter.
 */
export function computeCounterDamage(
  state: GameState,
  defender: Unit,
  attacker: Unit,
  hookRegistry?: PKHookRegistry
): number {
  const reg = hookRegistry ?? new PKHookRegistry(state.hookPreset, state.customHookOverrides);
  if (defender.status !== 'normal' || defender.troops <= 0) return 0;
  if (defender.weaponId === WeaponId.Transport) return 0;
  const full = computeCombatDamage(state, defender, attacker, 'normal_melee', false, reg);
  const rawCounter = Math.floor(full.troopDamage * 0.45);
  return reg.apply(HookId.FUNC_210_COUNTER_DAMAGE, { defender, attacker }, rawCounter);
}

/**
 * Assist Attack Chance (Sworn Brothers / Spouses / Assist skill = 100%).
 */
export function getAssistAttackChance(state: GameState, attacker: Unit, ally: Unit, defender: Unit): number {
  const defStats = getDerivedUnitStats(state, defender);
  if (defStats.skills.includes('ironWall')) return 0; // 鉄壁 blocks assist attacks!
  if (ally.status !== 'normal' || ally.weaponId === WeaponId.Transport) return 0;

  const allyStats = getDerivedUnitStats(state, ally);
  if (allyStats.skills.includes('assist')) return 100;

  const atkLeader = state.persons[attacker.officerIds[0]];
  const allyLeader = state.persons[ally.officerIds[0]];
  if (!atkLeader || !allyLeader) return 0;

  const rel = getRelationshipDivisor(atkLeader, allyLeader);
  if (rel.kind === 'sworn_or_spouse') return 100;
  if (rel.kind === 'hated') return 0;
  if (rel.kind === 'liked') return 55;

  const dist = affinityDistance(atkLeader.affinity, allyLeader.affinity);
  return dist <= 15 ? 35 : dist <= 30 ? 20 : 10;
}

/**
 * Officer Capture Probability (FUNC_211) when a unit is wiped out.
 */
export function computeCaptureChance(
  state: GameState,
  attacker: Unit,
  defeatedUnit: Unit,
  hookRegistry?: PKHookRegistry
): { chance: number; trace: FormulaTrace } {
  const reg = hookRegistry ?? new PKHookRegistry(state.hookPreset, state.customHookOverrides);
  const cfg = reg.getConfig();
  const atkStats = getDerivedUnitStats(state, attacker, reg);

  let chance = cfg.baseCaptureChance;
  const steps: FormulaTraceStep[] = [
    { label: 'โอกาสพื้นฐาน (Base)', expression: `Preset=${cfg.id}`, value: `${chance}%` },
  ];

  // Check if adjacent to friendly base -> escapes cleanly
  const nearFriendlyBase = Object.values(state.bases).some(
    (b) => b.forceId === defeatedUnit.forceId && hexDistance(b.pos, defeatedUnit.pos) <= 1
  );
  if (nearFriendlyBase) {
    chance = 0;
    steps.push({ label: 'ใกล้ฐานตนเอง', expression: 'หนีกลับเข้าเมืองได้ทัน', value: '0%' });
  } else if (atkStats.skills.includes('capture')) {
    chance = 100;
    steps.push({ label: 'สกิล จับเป็น', expression: 'จับกุมขุนพลศัตรู 100%', value: '100%' });
  } else {
    // Count surrounding friendly units
    const surroundedBy = Object.values(state.units).filter(
      (u) => u.forceId === attacker.forceId && hexDistance(u.pos, defeatedUnit.pos) === 1
    ).length;
    const surroundBonus = Math.min(40, (surroundedBy - 1) * 15);
    chance = Math.min(85, chance + Math.max(0, surroundBonus));
    steps.push({
      label: 'โบนัสปิดล้อม',
      expression: `ทัพฝ่ายเราประชิด ${surroundedBy} ทัพ (+${Math.max(0, surroundBonus)}%)`,
      value: `${chance}%`,
    });
  }

  const finalChance = reg.apply(HookId.FUNC_211_CAPTURE_CHANCE, { attacker, defeatedUnit }, chance);
  const trace: FormulaTrace = {
    id: `trace_cap_${state.turn}_${state.nextId}`,
    turn: state.turn,
    hookId: HookId.FUNC_211_CAPTURE_CHANCE,
    preset: reg.getPresetId(),
    title: 'FUNC_211 คำนวณโอกาสจับกุมขุนพล',
    summary: `โอกาสจับกุม ${finalChance}%`,
    steps,
    finalValue: `${finalChance}%`,
  };

  return { chance: finalChance, trace };
}
