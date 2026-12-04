import type { CityBuildingType, GameState, Unit, UnitType } from '../types/game';
import {
  buildInCitySlot,
  countCityBuildings,
  deployUnitFromCity,
  getCityBuildSlots,
  getCityOfficers,
  produceWeapon,
  recruitTroops,
} from './city';
import { attackCity, attackUnit } from './combat';
import { findNextStepToward, getUnitBaseMovement, hexDistance } from './hex';
import { calculateStratagemSuccessRate, executeStratagem } from './stratagem';
import { UNIT_TYPES } from './traits';

export interface AiTurnResult {
  state: GameState;
  actions: string[];
}

function pickBestWeaponForOfficer(state: GameState, officerId: string, cityId: string): UnitType {
  const officer = state.officers[officerId];
  const city = state.cities[cityId];
  const order: UnitType[] = ['cavalry', 'spear', 'halberd', 'bow'];
  const rank: Record<string, number> = { S: 4, A: 3, B: 2, C: 1 };

  return [...order]
    .filter((w) => city.weapons[w] >= 1500)
    .sort((a, b) => rank[officer.aptitude[b]] - rank[officer.aptitude[a]])[0] ?? 'spear';
}

function planDomesticActions(state: GameState, factionId: string, actions: string[]): GameState {
  let nextState = state;
  const myCities = Object.values(nextState.cities).filter((c) => c.factionId === factionId);

  for (const city of myCities) {
    const available = getCityOfficers(nextState, city.id, true);
    if (available.length === 0) continue;

    // 1. Build needed city infrastructure on empty buildSlot
    const emptySlots = getCityBuildSlots(nextState, city.id);
    if (emptySlots.length > 0 && city.gold >= 500 && nextState.factions[factionId].ap >= 20) {
      let desired: CityBuildingType | null = null;
      if (countCityBuildings(nextState, city.id, 'barracks') === 0) desired = 'barracks';
      else if (countCityBuildings(nextState, city.id, 'market') < 2) desired = 'market';
      else if (countCityBuildings(nextState, city.id, 'farm') < 2) desired = 'farm';
      else if (countCityBuildings(nextState, city.id, 'forge') === 0) desired = 'forge';
      else if (countCityBuildings(nextState, city.id, 'academy') === 0) desired = 'academy';

      if (desired) {
        const builder = [...available].sort((a, b) => b.stats.pol - a.stats.pol)[0];
        const res = buildInCitySlot(nextState, city.id, emptySlots[0], desired, builder.id);
        if (res.ok) {
          nextState = res.state;
          actions.push(`[AI] ${res.message}`);
        }
      }
    }

    // 2. Recruit troops if garrison is low
    const freshCity = nextState.cities[city.id];
    const availAfterBuild = getCityOfficers(nextState, city.id, true);
    if (
      availAfterBuild.length > 0 &&
      freshCity.troops < 6000 &&
      freshCity.gold >= 400 &&
      countCityBuildings(nextState, city.id, 'barracks') > 0
    ) {
      const recruiter = [...availAfterBuild].sort((a, b) => b.stats.cha - a.stats.cha)[0];
      const res = recruitTroops(nextState, city.id, recruiter.id);
      if (res.ok) {
        nextState = res.state;
        actions.push(`[AI] ${res.message}`);
      }
    }

    // 3. Produce weapons if running low
    const availForForge = getCityOfficers(nextState, city.id, true);
    const cityNow = nextState.cities[city.id];
    if (availForForge.length > 0 && cityNow.gold >= 500) {
      if (cityNow.weapons.spear < 2000 && countCityBuildings(nextState, city.id, 'forge') > 0) {
        const res = produceWeapon(nextState, city.id, availForForge[0].id, 'spear');
        if (res.ok) {
          nextState = res.state;
          actions.push(`[AI] ${res.message}`);
        }
      }
    }

    // 4. Deploy combat unit if enough troops & active units < 4
    const myUnitCount = Object.values(nextState.units).filter((u) => u.factionId === factionId).length;
    const cityDeploy = nextState.cities[city.id];
    const commanders = getCityOfficers(nextState, city.id, false).sort(
      (a, b) => b.stats.lead + b.stats.war - (a.stats.lead + a.stats.war)
    );
    if (myUnitCount < 4 && commanders.length > 0 && cityDeploy.troops >= 4500 && cityDeploy.food >= 3000) {
      const commander = commanders[0];
      const weapon = pickBestWeaponForOfficer(nextState, commander.id, city.id);
      const res = deployUnitFromCity(nextState, city.id, commander.id, weapon, 3500);
      if (res.ok) {
        nextState = res.state;
        actions.push(`[AI] ${res.message}`);
      }
    }
  }

  return nextState;
}

function getCityFactionMap(state: GameState): Record<string, string> {
  const map: Record<string, string> = {};
  for (const c of Object.values(state.cities)) {
    map[c.id] = c.factionId;
  }
  return map;
}

function planTacticalActions(
  state: GameState,
  factionId: string,
  actions: string[],
  rng: () => number
): GameState {
  let nextState = state;
  const unitIds = Object.values(nextState.units)
    .filter((u) => u.factionId === factionId)
    .map((u) => u.id);

  for (const unitId of unitIds) {
    const unit: Unit | undefined = nextState.units[unitId];
    if (!unit || unit.hasActed || unit.confusedTurns > 0) continue;

    const officer = nextState.officers[unit.officerId];
    const enemyUnits = Object.values(nextState.units).filter((u) => u.factionId !== factionId);
    const enemyCities = Object.values(nextState.cities).filter((c) => c.factionId !== factionId);
    if (enemyUnits.length === 0 && enemyCities.length === 0) break;

    // Pick closest strategic target (enemy unit within 5 hexes, else nearest enemy city)
    let targetCoord = enemyCities[0] ? { q: enemyCities[0].q, r: enemyCities[0].r } : null;
    let bestDist = Infinity;

    for (const c of enemyCities) {
      const d = hexDistance(unit, c);
      if (d < bestDist) {
        bestDist = d;
        targetCoord = { q: c.q, r: c.r };
      }
    }
    for (const e of enemyUnits) {
      const d = hexDistance(unit, e);
      if (d <= 5 && d < bestDist) {
        bestDist = d;
        targetCoord = { q: e.q, r: e.r };
      }
    }

    // Move closer if not yet in attack range
    const range = UNIT_TYPES[unit.unitType].range;
    if (targetCoord && hexDistance(unit, targetCoord) > range && !unit.hasMoved) {
      const maxMove = getUnitBaseMovement(unit.unitType, officer.traitId === 'swiftCavalry');
      const nextStep = findNextStepToward(
        unit,
        targetCoord,
        maxMove,
        unit.unitType,
        factionId,
        nextState.tiles,
        nextState.units,
        getCityFactionMap(nextState)
      );
      if (nextStep) {
        nextState = {
          ...nextState,
          units: {
            ...nextState.units,
            [unit.id]: { ...unit, q: nextStep.q, r: nextStep.r, hasMoved: true },
          },
        };
      }
    }

    const movedUnit = nextState.units[unitId];
    if (!movedUnit) continue;

    // 1. High-INT strategist considers Stratagem first
    const nearbyEnemy = Object.values(nextState.units)
      .filter((u) => u.factionId !== factionId && hexDistance(movedUnit, u) <= 2)
      .sort((a, b) => a.troops - b.troops)[0];

    if (nearbyEnemy && officer.stats.int >= 85 && movedUnit.will >= 15) {
      const confuseRate = calculateStratagemSuccessRate(nextState, movedUnit, nearbyEnemy, 'confuse');
      if (nearbyEnemy.confusedTurns === 0 && confuseRate >= 65) {
        const res = executeStratagem(nextState, movedUnit.id, nearbyEnemy, 'confuse', rng);
        nextState = res.state;
        actions.push(`[AI] ${res.message}`);
        continue;
      }
      const fireRate = calculateStratagemSuccessRate(nextState, movedUnit, nearbyEnemy, 'fire');
      if (fireRate >= 65) {
        const res = executeStratagem(nextState, movedUnit.id, nearbyEnemy, 'fire', rng);
        nextState = res.state;
        actions.push(`[AI] ${res.message}`);
        continue;
      }
    }

    // 2. Attack enemy unit in range
    const attackableEnemy = Object.values(nextState.units)
      .filter((u) => u.factionId !== factionId && hexDistance(movedUnit, u) <= range)
      .sort((a, b) => a.troops - b.troops)[0];

    if (attackableEnemy) {
      const canTactic = movedUnit.will >= UNIT_TYPES[movedUnit.unitType].tacticWillCost;
      const res = attackUnit(nextState, movedUnit.id, attackableEnemy.id, canTactic, rng);
      nextState = res.state;
      actions.push(`[AI] ${res.message}`);
      continue;
    }

    // 3. Attack enemy city in range
    const attackableCity = Object.values(nextState.cities).find(
      (c) => c.factionId !== factionId && hexDistance(movedUnit, c) <= range
    );
    if (attackableCity) {
      const res = attackCity(nextState, movedUnit.id, attackableCity.id);
      nextState = res.state;
      actions.push(`[AI] ${res.message}`);
    }
  }

  return nextState;
}

export function runAiTurn(
  state: GameState,
  factionId: string,
  rng: () => number = Math.random
): AiTurnResult {
  const actions: string[] = [];
  let nextState = planDomesticActions(state, factionId, actions);
  nextState = planTacticalActions(nextState, factionId, actions, rng);
  return { state: nextState, actions };
}
