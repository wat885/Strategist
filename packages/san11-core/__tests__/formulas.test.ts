import { describe, expect, it } from 'vitest';
import {
  affinityDistance,
  computeCombatDamage,
  computeFormationStats,
  createGameFromScenario,
  evaluateStratagem,
  getRelationshipDivisor,
  HookId,
  PKHookRegistry,
  WeaponId,
} from '../src/index.js';
import { createJingzhouRedCliffsScenario } from '../../san11-data/src/index.js';

describe('San11PK Reverse-Engineered Formulas (Golden-Master)', () => {
  it('enforces "Only Add, Never Subtract" with Relationship Divisor A = 1 / 2 / 4 / Infinity', () => {
    const scenario = createJingzhouRedCliffsScenario();
    const state = createGameFromScenario(scenario);
    const liuBei = state.persons[101];    // WAR 73, LEAD 75, Sworn Group 1
    const guanYu = state.persons[102];    // WAR 97, LEAD 95, Sworn Group 1
    const zhangFei = state.persons[103];  // WAR 98, LEAD 85, Sworn Group 1
    const zhugeLiang = state.persons[104];// WAR 38, LEAD 92, INT 100, Liked by Liu Bei
    const caoCao = state.persons[201];    // Hated by Liu Bei

    expect(getRelationshipDivisor(liuBei, guanYu).divisor).toBe(1);
    expect(getRelationshipDivisor(liuBei, zhugeLiang).divisor).toBe(2);
    expect(getRelationshipDivisor(liuBei, caoCao).divisor).toBe(Number.POSITIVE_INFINITY);

    const reg = new PKHookRegistry('san11pk_vanilla');

    // Sworn brothers Liu Bei + Zhang Fei: Liu Bei (WAR 73) inherits 100% of Zhang Fei's WAR gap (+25 => 98!)
    const swornFormation = computeFormationStats([liuBei, zhangFei], WeaponId.Spear, [], reg);
    expect(swornFormation.effWar).toBe(98);
    expect(swornFormation.unitAptitude).toBe('S'); // Inherits Zhang Fei's S aptitude

    // Zhuge Liang as deputy adds INT=100, does NOT subtract WAR (38 < 97)!
    const guanZhuge = computeFormationStats([guanYu, zhugeLiang], WeaponId.Spear, [], reg);
    expect(guanZhuge.effWar).toBe(97); // Never reduced by Zhuge's 38 WAR
    expect(guanZhuge.unitInt).toBe(100); // Max INT taken from deputy!
    expect(guanZhuge.skills).toContain('godOfWar');
    expect(guanZhuge.skills).toContain('divineStrategy');
  });

  it('computes circular Affinity ring distance (0..149) symmetrically', () => {
    expect(affinityDistance(75, 75)).toBe(0);
    expect(affinityDistance(10, 140)).toBe(20); // Wraps around 150!
    expect(affinityDistance(25, 125)).toBe(50);
  });

  it('computes Master Combat Damage (FUNC_209) with squared Atk, Tactics, and Preset differences', () => {
    const scenario = createJingzhouRedCliffsScenario();
    const state = createGameFromScenario(scenario, 'san11pk_vanilla');
    const guanUnit = state.units[3001]; // Guan Yu + Zhang Fei (Spear)
    const caoUnit = state.units[3010];  // Cao Cao + Xun You (Cavalry — Spear counters Cav!)

    const normalDmg = computeCombatDamage(state, guanUnit, caoUnit, 'normal_melee', false);
    const tacticDmg = computeCombatDamage(state, guanUnit, caoUnit, 'spear_dual', false);
    const critTacticDmg = computeCombatDamage(state, guanUnit, caoUnit, 'spear_dual', true);

    expect(normalDmg.counterMultiplier).toBe(1.15); // Spear > Cavalry
    expect(tacticDmg.troopDamage).toBeGreaterThan(normalDmg.troopDamage);
    expect(critTacticDmg.troopDamage).toBeGreaterThan(tacticDmg.troopDamage);
    expect(critTacticDmg.trace.hookId).toBe(HookId.FUNC_209_ATTACK_DAMAGE);
    expect(critTacticDmg.trace.steps.length).toBeGreaterThanOrEqual(5);

    // Switching to SIRE Balanced preset scales crit & Atk^2 stronger
    const sireReg = new PKHookRegistry('sire_balanced');
    const sireCritDmg = computeCombatDamage(state, guanUnit, caoUnit, 'spear_dual', true, sireReg);
    expect(sireCritDmg.troopDamage).toBeGreaterThan(critTacticDmg.troopDamage);

    // Custom PKHookRegistry override works cleanly!
    sireReg.setHook(HookId.FUNC_209_ATTACK_DAMAGE, (_input, _def) => 7777);
    const hookedDmg = computeCombatDamage(state, guanUnit, caoUnit, 'spear_dual', true, sireReg);
    expect(hookedDmg.troopDamage).toBe(7777);
  });

  it('evaluates Stratagem Priority Overrides: Insight 0%, DivineStrategy Vanilla 100% vs SIRE 92%, HundredOuts 1 Will', () => {
    const scenario = createJingzhouRedCliffsScenario();
    const state = createGameFromScenario(scenario, 'san11pk_vanilla');
    const zhugeUnit = state.units[3002]; // Zhuge Liang (神算, INT 100) + Pang Tong (連環)
    const zhaoYunUnit = state.units[3003]; // Zhao Yun (洞察)
    const zhangLiaoUnit = state.units[3011]; // Zhang Liao (INT 78)
    const caoUnit = state.units[3010]; // Cao Cao + Xun You (百出)

    // Vanilla Divine Strategy => 100% success & 100% crit against lower INT
    const vanillaEval = evaluateStratagem(state, zhugeUnit, zhangLiaoUnit, 'confuse');
    expect(vanillaEval.successChance).toBe(100);
    expect(vanillaEval.critChance).toBe(100);
    expect(vanillaEval.canChain).toBe(true); // Pang Tong 連環!

    // SIRE Balanced caps Divine Strategy at 92%
    const sireReg = new PKHookRegistry('sire_balanced');
    const sireEval = evaluateStratagem(state, zhugeUnit, zhangLiaoUnit, 'confuse', sireReg);
    expect(sireEval.successChance).toBe(92);

    // Insight (Zhao Yun) blocks stratagem 100% even from Cao Cao!
    const insightEval = evaluateStratagem(state, caoUnit, zhaoYunUnit, 'confuse');
    expect(insightEval.successChance).toBe(0);
    expect(insightEval.willCost).toBe(1); // Xun You 百出 reduces Will cost to 1!
  });
});
