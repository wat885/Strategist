import {
  areForcesHostile,
  buildCityFacility,
  buildFieldStructure,
  computeReachableHexes,
  dispatchUnit,
  endTurn,
  evaluateStratagem,
  executeAttack,
  executeDomesticAction,
  executeStratagem,
  fromIndex,
  GameState,
  getAvailableTactics,
  getDerivedUnitStats,
  getNeighbors,
  getTile,
  hexDistance,
  moveUnit,
  ShipId,
  TACTIC_SPECS,
  TacticId,
  TerrainId,
  WeaponId,
} from '@san11/core';

/**
 * Hierarchical Utility AI for AI-controlled Forces (Cao Cao / Sun Quan).
 * Respects Diplomacy (Alliances), ZOC pathing, Stratagems, Tactics, and City Logistics.
 */
export function runAiTurn(initialState: GameState): GameState {
  let state = initialState;
  const forceId = state.activeForceId;
  const force = state.forces[forceId];
  if (!force || !force.isAI || state.winnerForceId !== null) {
    return state;
  }

  // 1. Tactical Unit Loop: Move -> Stratagem / Tactic / Attack
  const unitIds = Object.values(state.units)
    .filter((u) => u.forceId === forceId)
    .map((u) => u.id);

  for (const uid of unitIds) {
    let unit = state.units[uid];
    if (!unit || unit.status !== 'normal' || unit.actionDone) continue;

    const enemyUnits = Object.values(state.units).filter((e) =>
      areForcesHostile(state, forceId, e.forceId)
    );
    const enemyBases = Object.values(state.bases).filter(
      (b) => b.forceId === 0 || areForcesHostile(state, forceId, b.forceId)
    );
    if (enemyUnits.length === 0 && enemyBases.length === 0) continue;

    // Pick closest strategic target (unit, neutral empty city, or enemy base)
    let bestTargetPos = enemyBases[0]?.pos ?? enemyUnits[0].pos;
    let bestTargetIsNeutral = Boolean(enemyBases[0] && enemyBases[0].forceId === 0);
    let bestTargetDist = Infinity;
    for (const eu of enemyUnits) {
      const d = hexDistance(unit.pos, eu.pos);
      if (d < bestTargetDist) {
        bestTargetDist = d;
        bestTargetPos = eu.pos;
        bestTargetIsNeutral = false;
      }
    }
    for (const eb of enemyBases) {
      // Neutral empty cities within 22 hexes are high-priority free land grabs (like RTK11 AI!)
      const rawDist = hexDistance(unit.pos, eb.pos);
      const d = eb.forceId === 0 && rawDist <= 22 ? rawDist - 2 : rawDist + 1;
      if (d < bestTargetDist) {
        bestTargetDist = d;
        bestTargetPos = eb.pos;
        bestTargetIsNeutral = eb.forceId === 0;
      }
    }

    // Move closer using ZOC-aware reachability if not already in ideal range
    const derived = getDerivedUnitStats(state, unit);
    const preferredRange = bestTargetIsNeutral
      ? 0
      : unit.weaponId === WeaponId.Bow || unit.weaponId === WeaponId.Catapult
        ? 2
        : 1;

    if (!unit.hasMoved && bestTargetDist > preferredRange) {
      const { reachable } = computeReachableHexes(state, unit, derived.move);
      let bestMovePos = unit.pos;
      let bestMoveScore = -Infinity;

      // Smart Logistics AI: if food is critically low (< 1000) or troops < 1200, retreat to nearest friendly base!
      const needsRetreat = unit.food < 1000 || unit.troops < 1200;
      const nearestFriendlyBase = needsRetreat
        ? Object.values(state.bases)
            .filter((b) => b.forceId === forceId)
            .sort((a, b) => hexDistance(unit.pos, a.pos) - hexDistance(unit.pos, b.pos))[0]
        : null;
      const moveGoal = nearestFriendlyBase ? nearestFriendlyBase.pos : bestTargetPos;

      for (const idx of reachable.keys()) {
        const pos = fromIndex(state.map, idx);
        const tile = state.map.tiles[idx];
        const tileBase = tile.baseId !== -1 ? state.bases[tile.baseId] : null;
        // Don't accidentally re-enter friendly base unless retreating for resupply
        // DO allow stepping onto Neutral Empty Bases (forceId === 0) to capture them instantly!
        if (!needsRetreat && tileBase && tileBase.forceId === forceId) continue;
        const dist = hexDistance(pos, moveGoal);
        const neutralCaptureBonus = !needsRetreat && tileBase && tileBase.forceId === 0 ? 120 : 0;
        const score = needsRetreat
          ? -dist * 15 + (tileBase && tileBase.forceId === forceId ? 50 : 0)
          : -Math.abs(dist - preferredRange) * 10 - dist * 2 + neutralCaptureBonus;
        if (score > bestMoveScore) {
          bestMoveScore = score;
          bestMovePos = pos;
        }
      }

      if (bestMovePos.x !== unit.pos.x || bestMovePos.y !== unit.pos.y) {
        const mv = moveUnit(state, unit.id, bestMovePos);
        if (mv.ok) state = mv.state;
      }
    }

    unit = state.units[uid];
    if (!unit || unit.actionDone) continue;

    // Try high-value Stratagem if officer has high INT (>= 85)
    const freshStats = getDerivedUnitStats(state, unit);
    if (freshStats.unitInt >= 85 && unit.will >= 15) {
      const nearbyEnemy = Object.values(state.units).find(
        (e) =>
          areForcesHostile(state, forceId, e.forceId) &&
          hexDistance(unit.pos, e.pos) <= 2 &&
          e.status === 'normal'
      );
      if (nearbyEnemy) {
        const preferredStrat = freshStats.skills.includes('fireGod') ? 'fire' : 'confuse';
        const evalRes = evaluateStratagem(state, unit, nearbyEnemy, preferredStrat);
        if (evalRes.successChance >= 65 && !evalRes.canReflect) {
          const sr = executeStratagem(state, unit.id, nearbyEnemy.pos, preferredStrat);
          if (sr.ok) {
            state = sr.state;
            continue;
          }
        }
      }
    }

    // Try Attacking an Enemy Unit or Base in range
    const tactics = getAvailableTactics(state, unit);
    // Prefer strongest tactic by dmgCoeff
    const sortedTactics = [...tactics].sort(
      (a, b) => TACTIC_SPECS[b].dmgCoeff - TACTIC_SPECS[a].dmgCoeff
    );

    let attacked = false;
    for (const tid of sortedTactics) {
      const spec = TACTIC_SPECS[tid];
      const targetUnit = Object.values(state.units).find((e) => {
        if (!areForcesHostile(state, forceId, e.forceId)) return false;
        const d = hexDistance(unit.pos, e.pos);
        return d >= spec.minRange && d <= spec.maxRange;
      });
      if (targetUnit) {
        const res = executeAttack(state, unit.id, targetUnit.pos, tid as TacticId);
        if (res.ok) {
          state = res.state;
          attacked = true;
          break;
        }
      }

      const targetBase = Object.values(state.bases).find((b) => {
        if (b.forceId !== 0 && !areForcesHostile(state, forceId, b.forceId)) return false;
        const d = hexDistance(unit.pos, b.pos);
        return d >= spec.minRange && d <= spec.maxRange;
      });
      if (targetBase) {
        const res = executeAttack(state, unit.id, targetBase.pos, tid as TacticId);
        if (res.ok) {
          state = res.state;
          attacked = true;
          break;
        }
      }
    }
    if (attacked) continue;

    // Strategic Field Engineering AI: if idle near frontline (3..5 hexes from enemy) and rich, build a Watchtower!
    if (bestTargetDist >= 3 && bestTargetDist <= 5 && unit.gold >= 350) {
      const existingTowers = Object.values(state.structures).filter(
        (s) => s.forceId === forceId && s.type === 'watchtower'
      ).length;
      if (existingTowers < 3) {
        const buildSpot = getNeighbors(state.map, unit.pos).find((p) => {
          const t = getTile(state.map, p.x, p.y);
          return (
            t &&
            t.unitId === -1 &&
            t.baseId === -1 &&
            t.structureId === -1 &&
            t.terrain !== TerrainId.Cliff &&
            t.terrain !== TerrainId.River &&
            t.terrain !== TerrainId.Sea
          );
        });
        if (buildSpot) {
          const br = buildFieldStructure(state, unit.id, buildSpot, 'watchtower');
          if (br.ok) state = br.state;
        }
      }
    }
  }

  // 2. Strategic Base & Logistics AI (Build / Recruit / Dispatch Reinforcements)
  const myBases = Object.values(state.bases).filter((b) => b.forceId === forceId);
  let myUnitCount = Object.values(state.units).filter((u) => u.forceId === forceId).length;
  const isLargeCampaign = state.forceOrder.length >= 10;
  const maxAiUnits = isLargeCampaign ? 3 : 6;
  let builtThisTurn = false;

  for (const base of myBases) {
    const curForce = state.forces[forceId];
    if (!curForce || curForce.ap < 25) break;

    // Build economy on empty dev slots if rich (cap to 1 build/turn in 10+ force campaigns for speed)
    if (base.type === 'city' && base.gold >= 1200 && (!isLargeCampaign || !builtThisTurn)) {
      const freeSlot = base.devSlots.find((pos) => {
        const tile = state.map.tiles[pos.y * state.map.width + pos.x];
        return tile && tile.facilityId === -1;
      });
      if (freeSlot) {
        const hasFarm = base.facilityIds.some((id) => state.facilities[id]?.type === 'farm');
        const buildType = hasFarm ? 'market' : 'farm';
        const br = buildCityFacility(state, base.id, freeSlot, buildType);
        if (br.ok) {
          state = br.state;
          builtThisTurn = true;
        }
      }
    }

    // Dispatch reinforcement unit if under unit cap and city has strong surplus
    const activeOfficers = Object.values(state.persons)
      .filter((p) => p.baseId === base.id && p.status === 'active' && !p.actionDone)
      .sort((a, b) => b.stats.lead + b.stats.war - (a.stats.lead + a.stats.war));

    if (
      myUnitCount < maxAiUnits &&
      base.troops >= 13000 &&
      base.food >= 12000 &&
      activeOfficers.length >= 1 &&
      state.forces[forceId].ap >= 20
    ) {
      const chosen = activeOfficers.slice(0, Math.min(2, activeOfficers.length)).map((o) => o.id);
      const weapon =
        base.weapons[WeaponId.Cavalry] >= 6000
          ? WeaponId.Cavalry
          : base.weapons[WeaponId.Spear] >= 6000
            ? WeaponId.Spear
            : base.weapons[WeaponId.Bow] >= 6000
              ? WeaponId.Bow
              : WeaponId.Sword;
      const dr = dispatchUnit(state, {
        baseId: base.id,
        officerIds: chosen,
        weaponId: weapon,
        shipId: ShipId.TowerShip,
        troops: 6000,
        food: 9000,
        gold: 300,
      });
      if (dr.ok) {
        state = dr.state;
        myUnitCount += 1;
      }
    } else if (base.will < 80 && activeOfficers.length >= 1 && state.forces[forceId].ap >= 20) {
      const dr = executeDomesticAction(state, base.id, 'drill', activeOfficers[0].id);
      if (dr.ok) state = dr.state;
    }
  }

  // Finish AI turn
  return endTurn(state).state;
}
