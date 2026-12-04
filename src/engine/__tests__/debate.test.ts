import { describe, expect, it } from 'vitest';
import { playDebateCard, startDebate } from '../debate';
import { createInitialGameState } from '../gameState';

describe('ROTK 11 card-clash debate mini-game', () => {
  it('starts a debate and resolves rounds until a winner is decided', () => {
    let state = createInitialGameState();
    const started = startDebate(state, 'zhugeliang', 'pangtong', 'xinye', () => 0.2);
    expect(started.ok).toBe(true);
    expect(started.state.debate?.active).toBe(true);
    expect(started.state.debate?.playerHand.length).toBe(5);

    state = started.state;
    // Play rounds until debate finishes
    let safety = 0;
    while (state.debate && state.debate.result === 'ongoing' && safety < 10) {
      const card = state.debate.playerHand[0];
      state = playDebateCard(state, card.id, false, () => 0.1);
      safety++;
    }

    expect(state.debate?.result).not.toBe('ongoing');
    if (state.debate?.result === 'player_win') {
      expect(state.officers.pangtong.factionId).toBe('shu');
      expect(state.officers.pangtong.status).toBe('city');
    }
  });
});
