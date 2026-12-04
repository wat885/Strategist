import { describe, expect, it } from 'vitest';
import {
  buildCityFacility,
  computeMonthlyGoldIncome,
  computeReachableHexes,
  createGameFromScenario,
  endTurn,
  executeStratagem,
  getDerivedUnitStats,
  resolveChainFireTiles,
  toIndex,
} from '../src/index.js';
import { createJingzhouRedCliffsScenario } from '../../san11-data/src/index.js';
import { runAiTurn } from '../../san11-ai/src/index.js';

describe('San11-RE Core Gameplay: ZOC, Chain-Fire, Single-Level Facilities, Annual Harvest & AI', () => {
  it('enforces authentic ZOC halt on normal units while Escape skill ignores ZOC', () => {
    const scenario = createJingzhouRedCliffsScenario();
    const state = createGameFromScenario(scenario);

    // Place Guan Yu right next to Cao Cao's naval vanguard (3013 at 22,24) -> on land at (22,26) or water
    const guan = state.units[3001];
    state.map.tiles[toIndex(state.map, guan.pos.x, guan.pos.y)].unitId = -1;
    guan.pos = { x: 22, y: 26 };
    state.map.tiles[toIndex(state.map, 22, 26)].unitId = guan.id;

    // Place enemy unit on land right at (23,28) -> adjacent to (22,27) / (23,27)
    const enemy = state.units[3011];
    state.map.tiles[toIndex(state.map, enemy.pos.x, enemy.pos.y)].unitId = -1;
    enemy.pos = { x: 24, y: 26 };
    state.map.tiles[toIndex(state.map, 24, 26)].unitId = enemy.id;

    const stats = getDerivedUnitStats(state, guan);
    const { reachable } = computeReachableHexes(state, guan, stats.move);

    // Stepping into (23,26) which is adjacent to enemy (24,26) MUST consume all remaining move (0 left)!
    const zocTileIdx = toIndex(state.map, 23, 26);
    expect(reachable.has(zocTileIdx)).toBe(true);
    expect(reachable.get(zocTileIdx)).toBe(0);

    // Now give Liu Bei (skill: escape) to the unit -> should NOT halt at 0 on ZOC tile!
    guan.officerIds = [101, 102];
    const escapeReach = computeReachableHexes(state, guan, stats.move).reachable;
    expect((escapeReach.get(zocTileIdx) ?? 0)).toBeGreaterThan(0);
  });

  it('triggers Chain-Fire BFS across connected FireBall -> FireTrap -> FlameOrb traps', () => {
    const scenario = createJingzhouRedCliffsScenario();
    const state = createGameFromScenario(scenario);

    // Pre-placed Red Cliffs fire trap chain at (23,20) -> (24,20) -> (25,20)
    const chain = resolveChainFireTiles(state, { x: 23, y: 20 });
    expect(chain.detonatedStructureIds).toEqual(expect.arrayContaining([2001, 2002, 2003]));
    expect(chain.ignitedIndices.length).toBeGreaterThanOrEqual(8);
  });

  it('builds single-level city facility and boosts monthly gold income', () => {
    const scenario = createJingzhouRedCliffsScenario();
    const state = createGameFromScenario(scenario);
    const beforeGold = computeMonthlyGoldIncome(state, state.bases[1]).gold;
    const freeSlot = state.bases[1].devSlots.find((pos) => {
      const tile = state.map.tiles[toIndex(state.map, pos.x, pos.y)];
      return tile && tile.facilityId === -1;
    })!;
    const res = buildCityFacility(state, 1, freeSlot, 'market');
    expect(res.ok).toBe(true);
    const afterGold = computeMonthlyGoldIncome(res.state, res.state.bases[1]).gold;
    expect(afterGold).toBeGreaterThan(beforeGold);
  });

  it('advances 10-day Xun calendar and triggers July 1 Annual Harvest + AI turns cleanly', () => {
    const scenario = createJingzhouRedCliffsScenario();
    let state = createGameFromScenario(scenario);
    const initialFood = state.bases[1].food;

    // Scenario starts June 208 Xun 1 -> 3 full rounds brings us to July 1 (Annual Harvest!)
    for (let round = 0; round < 3; round++) {
      expect(state.activeForceId).toBe(1); // Player Liu Bei
      state = endTurn(state).state;        // -> Force 2 (Cao Cao AI)
      state = runAiTurn(state);            // -> Force 3 (Sun Quan AI)
      state = runAiTurn(state);            // -> Back to Force 1 + Calendar Advances!
    }

    expect(state.date.month).toBe(7);
    expect(state.date.xun).toBe(1);
    // Annual Harvest MUST significantly boost Jiangxia food!
    expect(state.bases[1].food).toBeGreaterThan(initialFood + 10000);
  });

  it('executes Zhuge Liang Fire Plot and preserves deterministic traces', () => {
    const scenario = createJingzhouRedCliffsScenario();
    const state = createGameFromScenario(scenario);
    const zhuge = state.units[3002];
    const res = executeStratagem(state, zhuge.id, { x: 24, y: 29 }, 'fire');
    expect(res.ok).toBe(true);
    expect(res.state.traces.length).toBeGreaterThan(0);
  });
});
