import {
  areForcesHostile,
  buildCityFacility,
  computeReachableHexes,
  dispatchUnit,
  executeDomesticAction,
  fromIndex,
  GameState,
  getDerivedUnitStats,
  hexDistance,
  moveUnit,
  ShipId,
  WeaponId,
} from '@san11/core';

/**
 * San11 District / Corps Delegation Automation:
 * Runs before the player ends their turn for any player Base assigned to
 * `develop_economy` or `supply_frontline`, saving at least 40 AP for safety.
 */
export function runPlayerDistrictAutomation(initialState: GameState): GameState {
  let state = initialState;
  const forceId = state.activeForceId;
  const force = state.forces[forceId];
  if (!force || force.isAI) return state;

  const myBases = Object.values(state.bases).filter((b) => b.forceId === forceId);
  const enemyBases = Object.values(state.bases).filter((b) =>
    areForcesHostile(state, forceId, b.forceId)
  );

  // Identify frontline base (friendly base closest to an enemy base)
  let frontlineBase = myBases[0];
  let minFrontDist = Infinity;
  for (const b of myBases) {
    for (const eb of enemyBases) {
      const d = hexDistance(b.pos, eb.pos);
      if (d < minFrontDist) {
        minFrontDist = d;
        frontlineBase = b;
      }
    }
  }

  for (const base of myBases) {
    const policy = base.districtPolicy ?? 'manual';
    if (policy === 'manual') continue;
    if ((state.forces[forceId]?.ap ?? 0) < 40) break;

    const freshBase = state.bases[base.id];
    const readyOfficers = Object.values(state.persons)
      .filter((p) => p.baseId === base.id && p.status === 'active' && !p.actionDone)
      .sort((a, b) => b.stats.pol + b.stats.cha - (a.stats.pol + a.stats.cha));

    if (policy === 'develop_economy') {
      // 1. Build missing Market/Farm/Barracks if rich
      if (freshBase.type === 'city' && freshBase.gold >= 900) {
        const freeSlot = freshBase.devSlots.find((pos) => {
          const tile = state.map.tiles[pos.y * state.map.width + pos.x];
          return tile && tile.facilityId === -1;
        });
        if (freeSlot) {
          const markets = freshBase.facilityIds.filter((id) => state.facilities[id]?.type === 'market').length;
          const farms = freshBase.facilityIds.filter((id) => state.facilities[id]?.type === 'farm').length;
          const nextType = markets <= farms ? 'market' : 'farm';
          const br = buildCityFacility(state, base.id, freeSlot, nextType);
          if (br.ok) state = br.state;
        }
      }

      // 2. Keep Order & Will healthy automatically
      if (readyOfficers.length > 0 && state.forces[forceId].ap >= 40) {
        if (freshBase.order < 90 && freshBase.gold >= 300) {
          const pr = executeDomesticAction(state, base.id, 'patrol', readyOfficers[0].id);
          if (pr.ok) state = pr.state;
        } else if (freshBase.will < 90) {
          const dr = executeDomesticAction(state, base.id, 'drill', readyOfficers[0].id);
          if (dr.ok) state = dr.state;
        }
      }
    } else if (policy === 'supply_frontline' && frontlineBase && frontlineBase.id !== base.id) {
      // Dispatch an automated Transport Convoy if rear base has strong surplus food & troops!
      const activeConvoys = Object.values(state.units).filter(
        (u) => u.forceId === forceId && u.weaponId === WeaponId.Transport
      );
      if (
        activeConvoys.length < 2 &&
        freshBase.food >= 16000 &&
        freshBase.troops >= 6000 &&
        readyOfficers.length > 0 &&
        state.forces[forceId].ap >= 40
      ) {
        const dr = dispatchUnit(state, {
          baseId: base.id,
          officerIds: [readyOfficers[0].id],
          weaponId: WeaponId.Transport,
          shipId: ShipId.Raft,
          troops: 2500,
          food: 8000,
          gold: 300,
        });
        if (dr.ok) state = dr.state;
      }
    }
  }

  // Auto-march idle Transport Convoys belonging to supply_frontline bases toward frontlineBase!
  if (frontlineBase) {
    const convoys = Object.values(state.units).filter(
      (u) =>
        u.forceId === forceId &&
        u.weaponId === WeaponId.Transport &&
        !u.hasMoved &&
        state.bases[u.originBaseId]?.districtPolicy === 'supply_frontline'
    );
    for (const c of convoys) {
      const derived = getDerivedUnitStats(state, c);
      const { reachable } = computeReachableHexes(state, c, derived.move);
      let bestPos = c.pos;
      let bestDist = hexDistance(c.pos, frontlineBase.pos);
      for (const idx of reachable.keys()) {
        const pos = fromIndex(state.map, idx);
        const d = hexDistance(pos, frontlineBase.pos);
        if (d < bestDist) {
          bestDist = d;
          bestPos = pos;
        }
      }
      if (bestPos.x !== c.pos.x || bestPos.y !== c.pos.y) {
        const mv = moveUnit(state, c.id, bestPos);
        if (mv.ok) state = mv.state;
      }
    }
  }

  return state;
}
