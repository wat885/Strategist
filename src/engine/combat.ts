import type { FieldBuildingType, GameState, HexCoord, Unit } from '../types/game';
import { getNeighbors, hexDistance, hexKey } from './hex';
import {
  APTITUDE_MULTIPLIER,
  BUILDINGS,
  getTerrainDefenseBonus,
  getWeaponMatchupMultiplier,
  UNIT_TYPES,
} from './traits';

export interface CombatOutcome {
  state: GameState;
  damageDealt: number;
  counterDamage: number;
  message: string;
  critical: boolean;
  cityCapturedId?: string;
}

export function getEffectiveWillCost(state: GameState, unit: Unit, baseCost: number): number {
  const officer = state.officers[unit.officerId];
  const discount = officer?.traitId === 'vanguard' ? 5 : 0;
  return Math.max(5, baseCost - discount);
}

function hasNearbyVanguardAura(state: GameState, unit: Unit): boolean {
  for (const ally of Object.values(state.units)) {
    if (ally.factionId !== unit.factionId || ally.id === unit.id) continue;
    const off = state.officers[ally.officerId];
    if (off?.traitId === 'vanguard' && hexDistance(ally, unit) <= 2) return true;
  }
  return false;
}

export function calculateUnitDamage(
  state: GameState,
  attacker: Unit,
  defender: Unit,
  useTactic: boolean
): { damage: number; critical: boolean } {
  const atkOff = state.officers[attacker.officerId];
  const defOff = state.officers[defender.officerId];
  const defTile = state.tiles[hexKey(defender)];

  const baseScale = Math.sqrt(Math.max(200, attacker.troops)) * 11;
  const statFactor = (atkOff.stats.lead * 0.55 + atkOff.stats.war * 0.45) / 80;
  const defStatFactor = (defOff.stats.lead * 0.65 + defOff.stats.war * 0.35) / 80;
  const aptitudeMult = APTITUDE_MULTIPLIER[atkOff.aptitude[attacker.unitType]];
  const matchupMult = getWeaponMatchupMultiplier(attacker.unitType, defender.unitType);
  const willMult = 0.75 + (attacker.will / 100) * 0.4;
  const terrainDef = getTerrainDefenseBonus(defTile?.terrain ?? 'plain');
  const vanguardMult = hasNearbyVanguardAura(state, attacker) ? 1.1 : 1.0;

  let tacticMult = 1.0;
  let critical = false;

  if (useTactic) {
    if (attacker.unitType === 'spear') tacticMult = 1.35;
    if (attacker.unitType === 'halberd') tacticMult = 1.25;
    if (attacker.unitType === 'bow') tacticMult = 1.25;
    if (attacker.unitType === 'cavalry') {
      const atkTile = state.tiles[hexKey(attacker)];
      const plainBonus = atkTile?.terrain === 'plain' || atkTile?.terrain === 'road' ? 1.15 : 1.0;
      const swiftBonus = atkOff.traitId === 'swiftCavalry' ? 1.2 : 1.0;
      tacticMult = 1.4 * plainBonus * swiftBonus;
    }

    if (atkOff.traitId === 'godOfWar' && atkOff.stats.war > defOff.stats.war) {
      critical = true;
      tacticMult *= 1.35;
    }
  }

  const ironWallMult = defOff.traitId === 'ironWall' ? 0.82 : 1.0;
  const confusedMult = defender.confusedTurns > 0 ? 1.2 : 1.0;

  const raw =
    (baseScale * statFactor * aptitudeMult * matchupMult * willMult * tacticMult * vanguardMult * confusedMult * ironWallMult) /
    Math.max(0.7, defStatFactor * (1 + terrainDef));

  return {
    damage: Math.max(120, Math.round(raw)),
    critical,
  };
}

function removeDefeatedUnit(state: GameState, defeated: Unit): GameState {
  const nextUnits = { ...state.units };
  delete nextUnits[defeated.id];

  // Return officer to nearest friendly city, or mark free if none
  const friendlyCity = Object.values(state.cities).find((c) => c.factionId === defeated.factionId);
  const off = state.officers[defeated.officerId];
  const nextOfficers = { ...state.officers };
  if (off) {
    nextOfficers[off.id] = {
      ...off,
      status: friendlyCity ? 'city' : 'free',
      cityId: friendlyCity ? friendlyCity.id : null,
      actedThisTurn: true,
    };
  }
  return { ...state, units: nextUnits, officers: nextOfficers };
}

export function attackUnit(
  state: GameState,
  attackerId: string,
  defenderId: string,
  useTactic: boolean,
  rng: () => number = Math.random
): CombatOutcome {
  const attacker = state.units[attackerId];
  const defender = state.units[defenderId];
  if (!attacker || !defender || attacker.factionId === defender.factionId) {
    return { state, damageDealt: 0, counterDamage: 0, message: 'เป้าหมายไม่ถูกต้อง', critical: false };
  }
  if (attacker.hasActed || attacker.confusedTurns > 0) {
    return { state, damageDealt: 0, counterDamage: 0, message: 'ทัพนี้ไม่สามารถโจมตีได้ในเทิร์นนี้', critical: false };
  }

  const dist = hexDistance(attacker, defender);
  const maxRange = UNIT_TYPES[attacker.unitType].range;
  if (dist > maxRange) {
    return { state, damageDealt: 0, counterDamage: 0, message: 'เป้าหมายอยู่นอกระยะโจมตี', critical: false };
  }

  const willCost = useTactic
    ? getEffectiveWillCost(state, attacker, UNIT_TYPES[attacker.unitType].tacticWillCost)
    : 0;
  if (useTactic && attacker.will < willCost) {
    return { state, damageDealt: 0, counterDamage: 0, message: `กำลังใจไม่พอสำหรับท่าไม้ตาย (ต้องการ ${willCost})`, critical: false };
  }

  let nextState = state;
  const atkOff = state.officers[attacker.officerId];
  const defOff = state.officers[defender.officerId];
  const { damage, critical } = calculateUnitDamage(state, attacker, defender, useTactic);

  let updatedAttacker: Unit = {
    ...attacker,
    will: Math.max(0, attacker.will - willCost),
    hasActed: true,
    hasMoved: true,
  };
  let updatedDefender: Unit = {
    ...defender,
    troops: Math.max(0, defender.troops - damage),
    will: Math.max(0, defender.will - (useTactic ? 8 : 3)),
  };

  const extraNotes: string[] = [];
  const nextTiles = { ...nextState.tiles };
  const nextUnits = { ...nextState.units };

  // Apply unit-specific tactic side effects
  if (useTactic) {
    if (attacker.unitType === 'spear' && updatedDefender.troops > 0) {
      // Push 1 hex away if open
      const dq = defender.q - attacker.q;
      const dr = defender.r - attacker.r;
      const pushTarget = { q: defender.q + dq, r: defender.r + dr };
      const pushTile = nextTiles[hexKey(pushTarget)];
      const occupied = Object.values(nextUnits).some((u) => hexKey(u) === hexKey(pushTarget));
      if (
        pushTile &&
        !occupied &&
        pushTile.terrain !== 'river' &&
        pushTile.terrain !== 'mountain' &&
        pushTile.terrain !== 'city'
      ) {
        updatedDefender = { ...updatedDefender, q: pushTarget.q, r: pushTarget.r };
        extraNotes.push('ถูกผลักถอย 1 ช่อง');
      }
      const stunChance = atkOff.traitId === 'fierceGeneral' ? 0.6 : 0.25;
      if (defOff.traitId !== 'insight' && rng() < stunChance) {
        updatedDefender = { ...updatedDefender, confusedTurns: Math.max(updatedDefender.confusedTurns, 1) };
        extraNotes.push('ติดสถานะสับสน!');
      }
    }

    if (attacker.unitType === 'bow') {
      const targetKey = hexKey(defender);
      const t = nextTiles[targetKey];
      if (t) {
        nextTiles[targetKey] = { ...t, fireTurns: Math.max(t.fireTurns, 2) };
        extraNotes.push('ศรเพลิงจุดไฟพื้นที่!');
      }
    }

    if (attacker.unitType === 'halberd') {
      // AoE splash damage to other adjacent enemy units
      let splashCount = 0;
      for (const other of Object.values(nextUnits)) {
        if (
          other.id !== defender.id &&
          other.factionId !== attacker.factionId &&
          hexDistance(attacker, other) === 1
        ) {
          const splashDmg = Math.round(damage * 0.6);
          const rem = Math.max(0, other.troops - splashDmg);
          if (rem === 0) {
            nextState = removeDefeatedUnit(nextState, other);
            delete nextUnits[other.id];
          } else {
            nextUnits[other.id] = { ...other, troops: rem };
          }
          splashCount++;
        }
      }
      if (splashCount > 0) extraNotes.push(`กวาดโดนอีก ${splashCount} ทัพ`);
    }
  }

  // Counter-attack if defender survives, is not confused, and is within defender's attack range
  let counterDamage = 0;
  if (
    updatedDefender.troops > 0 &&
    updatedDefender.confusedTurns === 0 &&
    hexDistance(updatedDefender, updatedAttacker) <= UNIT_TYPES[updatedDefender.unitType].range
  ) {
    const counter = calculateUnitDamage(nextState, updatedDefender, updatedAttacker, false);
    counterDamage = Math.round(counter.damage * 0.45);
    updatedAttacker = {
      ...updatedAttacker,
      troops: Math.max(0, updatedAttacker.troops - counterDamage),
    };
  }

  nextUnits[updatedAttacker.id] = updatedAttacker;
  nextUnits[updatedDefender.id] = updatedDefender;
  nextState = { ...nextState, tiles: nextTiles, units: nextUnits };

  if (updatedDefender.troops <= 0) {
    nextState = removeDefeatedUnit(nextState, updatedDefender);
    extraNotes.push(`ทัพ${defOff.name} แตกพ่าย!`);
  }
  if (updatedAttacker.troops <= 0) {
    nextState = removeDefeatedUnit(nextState, updatedAttacker);
  }

  const tacticText = useTactic ? `ใช้ท่า "${UNIT_TYPES[attacker.unitType].tacticName}" ` : '';
  const critText = critical ? ' [คริติคอล!]' : '';
  const noteText = extraNotes.length > 0 ? ` (${extraNotes.join(', ')})` : '';
  const message = `${atkOff.name} ${tacticText}โจมตี ${defOff.name} เสียหาย ${damage.toLocaleString()}${critText}${noteText}`;

  return { state: nextState, damageDealt: damage, counterDamage, message, critical };
}

export function attackCity(
  state: GameState,
  attackerId: string,
  cityId: string
): CombatOutcome {
  const attacker = state.units[attackerId];
  const city = state.cities[cityId];
  if (!attacker || !city || attacker.factionId === city.factionId) {
    return { state, damageDealt: 0, counterDamage: 0, message: 'ไม่สามารถตีเมืองนี้ได้', critical: false };
  }
  if (attacker.hasActed || attacker.confusedTurns > 0) {
    return { state, damageDealt: 0, counterDamage: 0, message: 'ทัพนี้ไม่สามารถสั่งการได้ในเทิร์นนี้', critical: false };
  }
  if (hexDistance(attacker, city) > UNIT_TYPES[attacker.unitType].range) {
    return { state, damageDealt: 0, counterDamage: 0, message: 'เมืองอยู่นอกระยะโจมตี', critical: false };
  }

  const atkOff = state.officers[attacker.officerId];
  const siegeDamage = Math.max(
    80,
    Math.round(Math.sqrt(attacker.troops) * 4.2 * (atkOff.stats.lead / 80))
  );
  const troopDamage = Math.round(siegeDamage * 1.35);
  const counterDamage = city.troops > 0 ? Math.round(Math.min(500, Math.sqrt(city.troops) * 4.2)) : 0;

  const nextHp = Math.max(0, city.hp - siegeDamage);
  const nextCityTroops = Math.max(0, city.troops - troopDamage);
  const updatedAttacker: Unit = {
    ...attacker,
    troops: Math.max(0, attacker.troops - counterDamage),
    hasActed: true,
    hasMoved: true,
  };

  let nextState: GameState = {
    ...state,
    units: { ...state.units, [attacker.id]: updatedAttacker },
    cities: {
      ...state.cities,
      [cityId]: { ...city, hp: nextHp, troops: nextCityTroops },
    },
  };

  let cityCapturedId: string | undefined;
  let message = `${atkOff.name} ตีเมือง${city.name} กำแพง -${siegeDamage}, ทหารเฝ้าเมือง -${troopDamage}`;

  if (nextHp <= 0 || nextCityTroops <= 0) {
    cityCapturedId = cityId;
    const nextCities = {
      ...nextState.cities,
      [cityId]: {
        ...nextState.cities[cityId],
        factionId: attacker.factionId,
        hp: Math.round(city.maxHp * 0.45),
        troops: Math.max(1500, Math.round(updatedAttacker.troops * 0.5)),
        will: 75,
      },
    };

    // Flip ownership of city's buildSlot buildings too
    const nextTiles = { ...nextState.tiles };
    for (const [k, tile] of Object.entries(nextTiles)) {
      if (tile.ownerCityId === cityId && tile.building) {
        nextTiles[k] = {
          ...tile,
          building: { ...tile.building, factionId: attacker.factionId },
        };
      }
    }

    // Relocate enemy officers in this city to another enemy city or mark captured
    const nextOfficers = { ...nextState.officers };
    const fallbackEnemyCity = Object.values(nextCities).find(
      (c) => c.factionId === city.factionId && c.id !== cityId
    );
    for (const off of Object.values(nextOfficers)) {
      if (off.cityId === cityId && off.factionId === city.factionId && off.status === 'city') {
        nextOfficers[off.id] = fallbackEnemyCity
          ? { ...off, cityId: fallbackEnemyCity.id }
          : { ...off, factionId: null, status: 'captured', cityId };
      }
    }

    // Check victory condition
    const remainingEnemyCities = Object.values(nextCities).filter(
      (c) => c.factionId !== attacker.factionId
    );
    const winnerFactionId = remainingEnemyCities.length === 0 ? attacker.factionId : nextState.winnerFactionId;

    nextState = {
      ...nextState,
      cities: nextCities,
      tiles: nextTiles,
      officers: nextOfficers,
      winnerFactionId,
    };

    message = `ยึดเมือง${city.name} สำเร็จโดยทัพ${atkOff.name}!`;
  }

  if (updatedAttacker.troops <= 0) {
    nextState = removeDefeatedUnit(nextState, updatedAttacker);
  }

  return {
    state: nextState,
    damageDealt: siegeDamage,
    counterDamage,
    message,
    critical: Boolean(cityCapturedId),
    cityCapturedId,
  };
}

export function buildFieldStructure(
  state: GameState,
  unitId: string,
  target: HexCoord,
  type: FieldBuildingType
): { state: GameState; message: string; ok: boolean } {
  const unit = state.units[unitId];
  if (!unit || unit.hasActed || unit.confusedTurns > 0) {
    return { state, message: 'ทัพนี้ไม่สามารถก่อสร้างได้', ok: false };
  }
  if (hexDistance(unit, target) !== 1) {
    return { state, message: 'ต้องเลือกช่องที่ติดกับกองทัพ', ok: false };
  }
  const tile = state.tiles[hexKey(target)];
  if (!tile || tile.building || tile.terrain === 'river' || tile.terrain === 'mountain' || tile.terrain === 'city') {
    return { state, message: 'ไม่สามารถสร้างสิ่งปลูกสร้างบนช่องนี้ได้', ok: false };
  }

  const info = BUILDINGS[type];
  const faction = state.factions[unit.factionId];
  const homeCity = Object.values(state.cities).find((c) => c.factionId === unit.factionId);
  if (!faction || !homeCity || homeCity.gold < info.goldCost || faction.ap < info.apCost) {
    return { state, message: `เงิน (${info.goldCost}) หรือ AP (${info.apCost}) ไม่พอ`, ok: false };
  }

  const off = state.officers[unit.officerId];
  return {
    state: {
      ...state,
      factions: { ...state.factions, [faction.id]: { ...faction, ap: faction.ap - info.apCost } },
      cities: { ...state.cities, [homeCity.id]: { ...homeCity, gold: homeCity.gold - info.goldCost } },
      units: { ...state.units, [unitId]: { ...unit, hasActed: true, hasMoved: true } },
      tiles: {
        ...state.tiles,
        [hexKey(target)]: {
          ...tile,
          building: { type, factionId: unit.factionId, hp: info.maxHp, maxHp: info.maxHp },
        },
      },
    },
    message: `ทัพ${off.name} สร้าง${info.name}บนสนามรบสำเร็จ`,
    ok: true,
  };
}

export function processFieldEffectsAndFire(state: GameState, activeFactionId: string): {
  state: GameState;
  events: string[];
} {
  let nextState = state;
  const events: string[] = [];

  // 1. Watchtowers of active faction auto-fire at enemy units within 2 hexes
  for (const tile of Object.values(nextState.tiles)) {
    if (tile.building?.type !== 'watchtower' || tile.building.factionId !== activeFactionId) continue;
    const target = Object.values(nextState.units).find(
      (u) => u.factionId !== activeFactionId && hexDistance(tile, u) <= 2
    );
    if (target) {
      const dmg = 260;
      const rem = Math.max(0, target.troops - dmg);
      const off = nextState.officers[target.officerId];
      if (rem === 0) {
        nextState = removeDefeatedUnit(nextState, target);
        events.push(`หอธนูยิงถล่มทัพ${off.name} จนแตกพ่าย!`);
      } else {
        nextState = {
          ...nextState,
          units: { ...nextState.units, [target.id]: { ...target, troops: rem } },
        };
        events.push(`หอธนูยิงใส่ทัพ${off.name} เสียหาย ${dmg}`);
      }
    }
  }

  // 2. Burning tiles damage units standing on them and decay fireTurns
  const nextTiles = { ...nextState.tiles };
  for (const [key, tile] of Object.entries(nextTiles)) {
    if (tile.fireTurns <= 0) continue;

    // Detonate adjacent fire traps if burning!
    for (const n of getNeighbors(tile)) {
      const nk = hexKey(n);
      const nt = nextTiles[nk];
      if (nt?.building?.type === 'fireTrap') {
        nextTiles[nk] = { ...nt, building: undefined, fireTurns: 3 };
        events.push('กับดักไฟระเบิดต่อเนื่อง!');
      }
    }

    const victim = Object.values(nextState.units).find((u) => hexKey(u) === key);
    if (victim) {
      const off = nextState.officers[victim.officerId];
      const fireMult = off?.traitId === 'insight' ? 0.5 : 1.0;
      const dmg = Math.round(320 * fireMult);
      const rem = Math.max(0, victim.troops - dmg);
      if (rem === 0) {
        nextState = removeDefeatedUnit(nextState, victim);
        events.push(`เปลวเพลิงเผาทัพ${off.name} จนพินาศ!`);
      } else {
        nextState = {
          ...nextState,
          units: { ...nextState.units, [victim.id]: { ...victim, troops: rem } },
        };
        events.push(`ไฟไหม้ทัพ${off.name} เสียหาย ${dmg}`);
      }
    }

    nextTiles[key] = { ...tile, fireTurns: Math.max(0, tile.fireTurns - 1) };
  }

  return { state: { ...nextState, tiles: nextTiles }, events };
}
