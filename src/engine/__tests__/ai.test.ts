import { describe, expect, it } from 'vitest';
import { runAiTurn } from '../ai';
import { createInitialGameState, endPlayerTurn } from '../gameState';

describe('heuristic AI opponent (Wei / Cao Cao)', () => {
  it('executes domestic builds/deployments and marches units across turns cleanly', () => {
    let state = createInitialGameState();
    const turn1 = runAiTurn(state, 'wei', () => 0.3);
    expect(turn1.actions.length).toBeGreaterThan(0);

    const weiUnits = Object.values(turn1.state.units).filter((u) => u.factionId === 'wei');
    expect(weiUnits.length).toBeGreaterThan(0);

    // Run 3 full turns via endPlayerTurn to confirm no crashes or invalid states
    state = turn1.state;
    for (let i = 0; i < 3; i++) {
      state = endPlayerTurn(state, () => 0.4);
    }
    expect(state.turn).toBe(4);
    expect(state.activeFactionId).toBe('shu');
  });
});
