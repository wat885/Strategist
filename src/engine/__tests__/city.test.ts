import { describe, expect, it } from 'vitest';
import {
  advanceGameDate,
  applyTurnEconomyForFaction,
  buildInCitySlot,
  countCityBuildings,
  deployUnitFromCity,
  getCityBuildSlots,
  produceWeapon,
  recruitTroops,
} from '../city';
import { createInitialGameState } from '../gameState';

describe('city economy and ROTK 11 domestic actions', () => {
  it('advances 10-day calendar properly across periods and years', () => {
    expect(advanceGameDate({ year: 208, month: 9, period: 1 })).toEqual({ year: 208, month: 9, period: 2 });
    expect(advanceGameDate({ year: 208, month: 12, period: 3 })).toEqual({ year: 209, month: 1, period: 1 });
  });

  it('builds a new facility on an adjacent buildSlot hex and deducts gold & AP', () => {
    const state = createInitialGameState();
    const emptySlots = getCityBuildSlots(state, 'xinye');
    expect(emptySlots.length).toBeGreaterThan(0);

    const res = buildInCitySlot(state, 'xinye', emptySlots[0], 'forge', 'zhugeliang');
    expect(res.ok).toBe(true);
    expect(countCityBuildings(res.state, 'xinye', 'forge')).toBe(1);
    expect(res.state.cities.xinye.gold).toBe(state.cities.xinye.gold - 450);
    expect(res.state.officers.zhugeliang.actedThisTurn).toBe(true);

    // Now producing spears should succeed because forge exists
    const prod = produceWeapon(res.state, 'xinye', 'liubei', 'spear');
    expect(prod.ok).toBe(true);
    expect(prod.state.cities.xinye.weapons.spear).toBeGreaterThan(state.cities.xinye.weapons.spear);
  });

  it('applies Liu Bei benevolence bonus when recruiting troops', () => {
    const state = createInitialGameState();
    const res = recruitTroops(state, 'xinye', 'liubei');
    expect(res.ok).toBe(true);
    // Base (1000 + 99*12 = 2188) * 1.25 = 2735
    expect(res.state.cities.xinye.troops - state.cities.xinye.troops).toBe(2735);
  });

  it('deploys a unit outside the city and deducts troops, weapons, and food', () => {
    const state = createInitialGameState();
    const res = deployUnitFromCity(state, 'xinye', 'guanyu', 'halberd', 3000);
    expect(res.ok).toBe(true);
    expect(res.unitId).toBeDefined();
    expect(res.state.officers.guanyu.status).toBe('deployed');
    expect(res.state.cities.xinye.troops).toBe(state.cities.xinye.troops - 3000);
    expect(res.state.cities.xinye.weapons.halberd).toBe(state.cities.xinye.weapons.halberd - 3000);
  });

  it('collects market & farm income on period 1 and recovers AP with academy bonus', () => {
    let state = createInitialGameState();
    const slot = getCityBuildSlots(state, 'xinye')[0];
    state = buildInCitySlot(state, 'xinye', slot, 'academy', 'zhugeliang').state;
    const goldBefore = state.cities.xinye.gold;
    const apBefore = state.factions.shu.ap;

    const eco = applyTurnEconomyForFaction({ ...state, date: { year: 208, month: 10, period: 1 } }, 'shu');
    expect(eco.state.cities.xinye.gold).toBeGreaterThan(goldBefore);
    expect(eco.state.factions.shu.ap).toBe(Math.min(120, apBefore + 45));
  });
});
