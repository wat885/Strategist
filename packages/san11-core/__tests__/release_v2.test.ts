import { describe, expect, it } from 'vitest';
import {
  computeCombatDamage,
  computeReachableHexes,
  createConfiguredGame,
  createGameFromScenario,
  evaluateCalendarEvents,
  getDerivedUnitStats,
  resetHookOverrides,
  updateHookOverrides,
} from '../src/index.js';
import {
  createAllChina200x200Scenario,
  createGuanduScenario,
  createJingzhouRedCliffsScenario,
} from '../../san11-data/src/index.js';

describe('Release v2.0 Milestones 5-8: Mod Editor, Events/Coalition, Guandu 64x48 & All-China 200x200', () => {
  it('applies and resets live PKHook Mod Editor overrides on combat formulas', () => {
    const state = createGameFromScenario(createJingzhouRedCliffsScenario());
    const guan = state.units[3001];
    const cao = state.units[3010];

    const baseDmg = computeCombatDamage(state, guan, cao, 'spear_dual', true).troopDamage;

    // Double globalDamageScale via Mod Editor override
    const modded = updateHookOverrides(state, { globalDamageScale: 2.0 }).state;
    const modDmg = computeCombatDamage(modded, modded.units[3001], modded.units[3010], 'spear_dual', true).troopDamage;
    expect(modDmg).toBeGreaterThan(baseDmg * 1.8);

    // Reset restores exact vanilla damage
    const restored = resetHookOverrides(modded).state;
    const restoredDmg = computeCombatDamage(restored, restored.units[3001], restored.units[3010], 'spear_dual', true).troopDamage;
    expect(restoredDmg).toBe(baseDmg);
  });

  it('triggers Historical East Wind event and Anti-Hegemon Coalition automatically', () => {
    const state = createGameFromScenario(createJingzhouRedCliffsScenario());
    state.date.year = 208;
    state.date.month = 7;
    state.date.xun = 2;

    const eastWind = evaluateCalendarEvents(state);
    expect(eastWind).not.toBeNull();
    expect(eastWind!.id).toBe('evt_east_wind_208');
    expect(state.date.windDir).toBe(0);

    // Simulate Force 1 capturing >55% of bases -> Coalition among remaining forces!
    const allBases = Object.values(state.bases);
    allBases.slice(0, 9).forEach((b) => {
      b.forceId = 1;
    });
    allBases[9].forceId = 2;
    allBases[10].forceId = 3;

    const coalition = evaluateCalendarEvents(state);
    expect(coalition).not.toBeNull();
    expect(coalition!.kind).toBe('coalition');
  });

  it('loads Battle of Guandu 200 AD (64x48) with Wuchao Supply Depot and supports Hot-Seat', () => {
    const sc = createGuanduScenario();
    const state = createConfiguredGame(sc, {
      preset: 'san11pk_vanilla',
      difficulty: 'hard',
      humanForceIds: [1, 2], // Hot-Seat 2 human players!
    });

    expect(state.map.width).toBe(64);
    expect(state.map.height).toBe(48);
    expect(state.map.tiles.length).toBe(64 * 48);
    expect(state.forces[1].isAI).toBe(false);
    expect(state.forces[2].isAI).toBe(false);
    expect(state.bases[203].food).toBe(90000); // Wuchao giant supply depot!
  });

  it('generates Full Han China 200x200 (40,000 hexes, 32 bases) and runs ZOC pathfinding fast', () => {
    const t0 = performance.now();
    const sc = createAllChina200x200Scenario();
    const state = createGameFromScenario(sc);
    const buildMs = performance.now() - t0;

    expect(state.map.width).toBe(200);
    expect(state.map.height).toBe(200);
    expect(state.map.tiles.length).toBe(40000);
    expect(Object.keys(state.bases).length).toBeGreaterThanOrEqual(40);
    expect(Object.keys(state.forces).length).toBe(4);
    expect(buildMs).toBeLessThan(1500);

    const guan = state.units[6201];
    const stats = getDerivedUnitStats(state, guan);
    const p0 = performance.now();
    const reach = computeReachableHexes(state, guan, stats.move);
    const pathMs = performance.now() - p0;

    expect(reach.reachable.size).toBeGreaterThan(10);
    expect(pathMs).toBeLessThan(100);
  });
});
