import { describe, expect, it } from 'vitest';
import {
  areForcesHostile,
  breakDiplomacy,
  createGameFromScenario,
  dispatchUnit,
  endTurn,
  getDiplomacyRelation,
  proposeAlliance,
  proposeTruce,
  ransomCaptive,
  resupplyUnit,
  sendDiplomaticGift,
  setBaseDistrictPolicy,
  ShipId,
  toIndex,
  WeaponId,
} from '../src/index.js';
import { createJingzhouRedCliffsScenario } from '../../san11-data/src/index.js';
import { runPlayerDistrictAutomation } from '../../san11-ai/src/index.js';

describe('Phase 4B: Transport Convoy Resupply, Diplomacy & District Delegation AI', () => {
  it('transfers food and reinforcement troops from Transport Convoy to an adjacent friendly unit', () => {
    const scenario = createJingzhouRedCliffsScenario();
    let state = createGameFromScenario(scenario);

    // Lower Guan Yu's troops & food so he needs resupply
    const guan = state.units[3001];
    guan.troops = 5000;
    guan.food = 1000;

    // Dispatch a Transport Convoy from Jiangxia (base 1)
    const disp = dispatchUnit(state, {
      baseId: 1,
      officerIds: [113], // Mi Zhu
      weaponId: WeaponId.Transport,
      shipId: ShipId.Raft,
      troops: 3000,
      food: 10000,
      gold: 500,
    });
    expect(disp.ok).toBe(true);
    state = disp.state;

    const convoy = Object.values(state.units).find((u) => u.weaponId === WeaponId.Transport)!;
    expect(convoy).toBeDefined();

    // Place convoy right next to Guan Yu (distance 1)
    const adjPos = { x: guan.pos.x - 1, y: guan.pos.y };
    state.map.tiles[toIndex(state.map, convoy.pos.x, convoy.pos.y)].unitId = -1;
    convoy.pos = adjPos;
    state.map.tiles[toIndex(state.map, adjPos.x, adjPos.y)].unitId = convoy.id;

    const res = resupplyUnit(state, convoy.id, guan.id);
    expect(res.ok).toBe(true);
    expect(res.state.units[guan.id].food).toBe(7000); // +6000 food transferred
    expect(res.state.units[guan.id].troops).toBe(7500); // +2500 troops transferred (500 kept on convoy)
  });

  it('supports Diplomacy Gift, Truce, Alliance, Break Diplomacy, and Ransom Captive', () => {
    const scenario = createJingzhouRedCliffsScenario();
    let state = createGameFromScenario(scenario);

    // Send gift from Liu Bei (1) to Cao Cao (2) using Liu Bei (101)
    const giftRes = sendDiplomaticGift(state, 2, 101);
    expect(giftRes.ok).toBe(true);
    state = giftRes.state;
    const rel = getDiplomacyRelation(state, 1, 2)!;
    expect(rel.friendliness).toBeGreaterThan(5);

    // Break alliance with Sun Quan (3) -> becomes hostile!
    expect(areForcesHostile(state, 1, 3)).toBe(false);
    const brk = breakDiplomacy(state, 3);
    expect(brk.ok).toBe(true);
    state = brk.state;
    expect(areForcesHostile(state, 1, 3)).toBe(true);

    // Boost friendliness & propose Truce / Alliance cleanly
    getDiplomacyRelation(state, 1, 3)!.friendliness = 95;
    state.forces[1].ap = 200;
    state.persons[113].actionDone = false;
    const truceRes = proposeTruce(state, 3, 113);
    expect(truceRes.ok).toBe(true);
    state = truceRes.state;

    state.persons[114].actionDone = false;
    const allyRes = proposeAlliance(state, 3, 114);
    expect(allyRes.ok).toBe(true);
    state = allyRes.state;

    // Test Ransom Captive (simulate Zhao Yun captured at Xinye base 3)
    state.persons[105].status = 'captive';
    state.persons[105].baseId = 3;
    state.persons[105].unitId = null;
    state.forces[1].ap = 100;
    const ranRes = ransomCaptive(state, 105);
    expect(ranRes.ok).toBe(true);
    expect(ranRes.state.persons[105].status).toBe('active');
    expect(ranRes.state.persons[105].baseId).toBe(1);
  });

  it('runs Auto-District Delegation policies (develop_economy and supply_frontline)', () => {
    const scenario = createJingzhouRedCliffsScenario();
    let state = createGameFromScenario(scenario);

    // Delegate Jiangling (base 2) to supply_frontline -> automatically dispatches a Transport Convoy!
    state = setBaseDistrictPolicy(state, 2, 'supply_frontline').state;
    state = setBaseDistrictPolicy(state, 1, 'develop_economy').state;
    const facBefore = state.bases[1].facilityIds.length;

    state = runPlayerDistrictAutomation(state);
    expect(state.bases[1].facilityIds.length).toBeGreaterThan(facBefore);
    const hasAutoConvoy = Object.values(state.units).some(
      (u) => u.forceId === 1 && u.weaponId === WeaponId.Transport
    );
    expect(hasAutoConvoy).toBe(true);

    // End turn decrements truce timer cleanly without errors
    const next = endTurn(state);
    expect(next.ok).toBe(true);
  });
});
