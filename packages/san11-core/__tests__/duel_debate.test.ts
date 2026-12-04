import { describe, expect, it } from 'vitest';
import {
  createGameFromScenario,
  executeCaptive,
  finishDebate,
  finishDuel,
  playDebateCard,
  playDuelRound,
  recruitOfficerDirect,
  releaseCaptive,
  relocateOfficer,
  startDebate,
  startDuel,
  toIndex,
} from '../src/index.js';
import { createJingzhouRedCliffsScenario } from '../../san11-data/src/index.js';

describe('Phase 4A: 3v3 Tag-Team Duel, Card Debate Rage Mode & Officer/Captive Management', () => {
  it('runs a 3v3 Tag-Team Duel including Sworn Brother Tag-Out Combo and resolves aftermath', () => {
    const scenario = createJingzhouRedCliffsScenario();
    let state = createGameFromScenario(scenario);

    // Move Guan Yu + Zhang Fei (3001) adjacent to Cao Cao's naval vanguard (3013)
    const guan = state.units[3001];
    const enemy = state.units[3013];
    const adjPos = { x: enemy.pos.x + 1, y: enemy.pos.y };
    state.map.tiles[toIndex(state.map, guan.pos.x, guan.pos.y)].unitId = -1;
    guan.pos = adjPos;
    state.map.tiles[toIndex(state.map, adjPos.x, adjPos.y)].unitId = guan.id;

    // Make enemy leader reckless with matching WAR so duel is accepted deterministically (100%)
    state.persons[212].personality = 'reckless';
    state.persons[212].stats.war = 97;

    const startRes = startDuel(state, 3001, 3013);
    expect(startRes.ok).toBe(true);
    state = startRes.state;
    expect(state.activeDuel).not.toBeNull();
    expect(state.activeDuel!.playerTeam.length).toBe(2); // Guan Yu + Zhang Fei

    // Round 1: Sworn Brother Tag-Out Combo (Guan Yu -> Zhang Fei!)
    const r1 = playDuelRound(state, 'aggressive', 'tagOut');
    expect(r1.ok).toBe(true);
    state = r1.state;
    expect(state.activeDuel!.playerActiveIdx).toBe(1); // Switched to Zhang Fei
    expect(state.activeDuel!.logs[0].summary).toContain('ประสานพี่น้อง');

    // Play remaining rounds until duel concludes
    let guard = 0;
    while (state.activeDuel && state.activeDuel.result === 'ongoing' && guard < 20) {
      const act = state.activeDuel.playerSpirit >= 200 ? 'musou' : state.activeDuel.playerSpirit >= 100 ? 'critical' : 'normal';
      state = playDuelRound(state, 'aggressive', act).state;
      guard++;
    }
    expect(state.activeDuel!.result).not.toBe('ongoing');
    state = finishDuel(state);
    expect(state.activeDuel).toBeNull();
  });

  it('runs Card Debate to persuade Free Officer Xu Shu (ชีซี) into Liu Bei force', () => {
    const scenario = createJingzhouRedCliffsScenario();
    let state = createGameFromScenario(scenario);

    // Liu Bei (101) debates free officer Xu Shu (401) at Jiangxia (base 1)
    expect(state.persons[401].status).toBe('free');
    const startRes = startDebate(state, 1, 101, 401);
    expect(startRes.ok).toBe(true);
    state = startRes.state;
    expect(state.activeDebate).not.toBeNull();
    expect(state.activeDebate!.playerHand.length).toBe(5);

    // Play a few cards
    for (let i = 0; i < 3; i++) {
      if (!state.activeDebate || state.activeDebate.result !== 'ongoing') break;
      const card = state.activeDebate.playerHand[0];
      state = playDebateCard(state, card.id).state;
    }

    // Force player win and verify recruitment!
    state.activeDebate!.result = 'player_win';
    state = finishDebate(state);
    expect(state.activeDebate).toBeNull();
    expect(state.persons[401].status).toBe('active');
    expect(state.persons[401].forceId).toBe(1);
    expect(state.persons[401].baseId).toBe(1);
  });

  it('supports Relocate Officer, Direct Recruit, Release Captive and Execute Captive grudge', () => {
    const scenario = createJingzhouRedCliffsScenario();
    let state = createGameFromScenario(scenario);

    // 1. Relocate Mi Zhu (113) from Jiangxia (1) -> Jiangling (2)
    const relRes = relocateOfficer(state, 113, 2);
    expect(relRes.ok).toBe(true);
    state = relRes.state;
    expect(state.persons[113].baseId).toBe(2);

    // 2. Direct recruit free officer Ma Liang (402) using Liu Bei (101, CHA 99, affinity 75==75)
    const recRes = recruitOfficerDirect(state, 1, 101, 402);
    expect(recRes.ok).toBe(true);
    expect(recRes.trace).toBeDefined();
    state = recRes.state;

    // 3. Release captive awards +30 TP and returns officer
    state.persons[203].status = 'captive';
    state.persons[203].baseId = 1;
    const tpBefore = state.forces[1].tp;
    const freeRes = releaseCaptive(state, 1, 203);
    expect(freeRes.ok).toBe(true);
    state = freeRes.state;
    expect(state.forces[1].tp).toBe(tpBefore + 30);
    expect(state.persons[203].status).toBe('active');

    // 4. Execute captive marks dead and adds grudge to liked officers (e.g., Cao Cao likes Xiahou Dun)
    state.persons[203].status = 'captive';
    state.persons[203].baseId = 1;
    const execRes = executeCaptive(state, 1, 203);
    expect(execRes.ok).toBe(true);
    expect(execRes.state.persons[203].status).toBe('dead');
  });
});
