import { describe, expect, it } from 'vitest';
import { deployUnitFromCity } from '../city';
import { createInitialGameState } from '../gameState';
import { hexKey, offsetToAxial } from '../hex';
import { calculateStratagemSuccessRate, executeStratagem } from '../stratagem';

describe('ROTK 11 pure INT & Trait stratagems', () => {
  it('grants Zhuge Liang 100% stratagem rate against lower INT officer and spreads fire in forests', () => {
    let state = createInitialGameState();
    const zhuge = deployUnitFromCity(state, 'xinye', 'zhugeliang', 'bow', 3000);
    state = zhuge.state;
    const dun = deployUnitFromCity(state, 'xiangyang', 'xiahoudun', 'halberd', 3000);
    state = dun.state;

    // Place Zhuge Liang near Bowang forest (col 5, row 4) and Xiahou Dun inside forest (col 6, row 4)
    const zCoord = offsetToAxial(5, 4);
    const dCoord = offsetToAxial(6, 4);
    state = {
      ...state,
      units: {
        ...state.units,
        [zhuge.unitId!]: { ...state.units[zhuge.unitId!], q: zCoord.q, r: zCoord.r },
        [dun.unitId!]: { ...state.units[dun.unitId!], q: dCoord.q, r: dCoord.r },
      },
    };

    const rate = calculateStratagemSuccessRate(state, state.units[zhuge.unitId!], state.units[dun.unitId!], 'fire');
    expect(rate).toBe(100);

    const res = executeStratagem(state, zhuge.unitId!, dCoord, 'fire', () => 0.99);
    expect(res.success).toBe(true);
    expect(res.state.tiles[hexKey(dCoord)].fireTurns).toBeGreaterThan(0);
    // Adjacent forest at (7,4) should catch fire too
    expect(res.state.tiles[hexKey(offsetToAxial(7, 4))].fireTurns).toBeGreaterThan(0);
    expect(res.state.units[dun.unitId!].troops).toBeLessThan(3000);
  });

  it('makes Zhao Yun immune to Confuse due to Insight trait', () => {
    let state = createInitialGameState();
    const zhao = deployUnitFromCity(state, 'jiangling', 'zhaoyun', 'cavalry', 3000);
    state = zhao.state;
    const sima = deployUnitFromCity(state, 'wan', 'simayi', 'spear', 3000);
    state = sima.state;

    const rate = calculateStratagemSuccessRate(state, state.units[sima.unitId!], state.units[zhao.unitId!], 'confuse');
    expect(rate).toBe(0);
  });

  it('reflects failed stratagem back to caster when targeting Sima Yi (Deep Counsel)', () => {
    let state = createInitialGameState();
    const zhang = deployUnitFromCity(state, 'jiangling', 'zhangfei', 'spear', 3000);
    state = zhang.state;
    const sima = deployUnitFromCity(state, 'wan', 'simayi', 'spear', 3000);
    state = sima.state;

    const posA = offsetToAxial(5, 3);
    const posB = offsetToAxial(6, 3);
    state = {
      ...state,
      units: {
        ...state.units,
        [zhang.unitId!]: { ...state.units[zhang.unitId!], q: posA.q, r: posA.r },
        [sima.unitId!]: { ...state.units[sima.unitId!], q: posB.q, r: posB.r },
      },
    };

    // Force failure roll (0.99)
    const res = executeStratagem(state, zhang.unitId!, posB, 'confuse', () => 0.99);
    expect(res.success).toBe(false);
    expect(res.reflected).toBe(true);
    expect(res.state.units[zhang.unitId!].confusedTurns).toBe(1);
  });
});
