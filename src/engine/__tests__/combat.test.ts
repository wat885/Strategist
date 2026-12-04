import { describe, expect, it } from 'vitest';
import { deployUnitFromCity } from '../city';
import { attackCity, attackUnit, calculateUnitDamage } from '../combat';
import { createInitialGameState } from '../gameState';
import { getNeighbors } from '../hex';

describe('ROTK 11 combat, tactics, traits, and city capture', () => {
  it('applies spear > cavalry weapon matchup advantage', () => {
    let state = createInitialGameState();
    const d1 = deployUnitFromCity(state, 'xinye', 'zhangfei', 'spear', 3000);
    // Deploy Guan Yu from xinye & Zhang Liao from xiangyang
    const g = deployUnitFromCity(state, 'xinye', 'guanyu', 'spear', 3000);
    expect(g.ok).toBe(true);
    state = g.state;
    const z = deployUnitFromCity(state, 'xiangyang', 'zhangliao', 'cavalry', 3000);
    expect(z.ok).toBe(true);
    state = z.state;

    const spearUnit = state.units[g.unitId!];
    const cavUnit = state.units[z.unitId!];
    // Place adjacent
    const adj = getNeighbors(spearUnit)[0];
    state = { ...state, units: { ...state.units, [cavUnit.id]: { ...cavUnit, q: adj.q, r: adj.r } } };

    const dmgSpearVsCav = calculateUnitDamage(state, spearUnit, state.units[cavUnit.id], false).damage;
    const dmgCavVsSpear = calculateUnitDamage(state, state.units[cavUnit.id], spearUnit, false).damage;
    expect(dmgSpearVsCav).toBeGreaterThan(dmgCavVsSpear);
    expect(d1.ok).toBe(false); // zhangfei is in jiangling, not xinye
  });

  it('triggers Guan Yu God of War critical when using tactic against lower WAR officer', () => {
    let state = createInitialGameState();
    const g = deployUnitFromCity(state, 'xinye', 'guanyu', 'halberd', 3500);
    state = g.state;
    const s = deployUnitFromCity(state, 'wan', 'simayi', 'spear', 3500);
    state = s.state;

    const guanyuUnit = state.units[g.unitId!];
    const adj = getNeighbors(guanyuUnit)[0];
    state = { ...state, units: { ...state.units, [s.unitId!]: { ...state.units[s.unitId!], q: adj.q, r: adj.r } } };

    const res = attackUnit(state, g.unitId!, s.unitId!, true, () => 0.5);
    expect(res.critical).toBe(true);
    expect(res.damageDealt).toBeGreaterThan(700);
  });

  it('captures an enemy city when city HP drops to 0', () => {
    let state = createInitialGameState();
    const g = deployUnitFromCity(state, 'xinye', 'guanyu', 'halberd', 4000);
    state = g.state;
    const targetCity = state.cities.xiangyang;
    const adj = getNeighbors({ q: targetCity.q, r: targetCity.r })[0];

    state = {
      ...state,
      cities: { ...state.cities, xiangyang: { ...targetCity, hp: 100 } },
      units: { ...state.units, [g.unitId!]: { ...state.units[g.unitId!], q: adj.q, r: adj.r } },
    };

    const res = attackCity(state, g.unitId!, 'xiangyang');
    expect(res.cityCapturedId).toBe('xiangyang');
    expect(res.state.cities.xiangyang.factionId).toBe('shu');
  });
});
