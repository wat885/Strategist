import chroniclesData from '../data/chronicles.json';
import type { ChronicleEntry, ChronicleTrigger, GameState } from '../types/game';

export const ALL_CHRONICLES: ChronicleEntry[] = chroniclesData as ChronicleEntry[];

export function getChronicleById(id: string): ChronicleEntry | undefined {
  return ALL_CHRONICLES.find((c) => c.id === id);
}

export function tryUnlockChronicle(
  state: GameState,
  trigger: ChronicleTrigger,
  triggerTargetId?: string
): GameState {
  const match = ALL_CHRONICLES.find(
    (entry) =>
      entry.trigger === trigger &&
      (entry.triggerTargetId === undefined || entry.triggerTargetId === triggerTargetId) &&
      !state.unlockedChronicles.includes(entry.id)
  );

  if (!match) return state;

  return {
    ...state,
    unlockedChronicles: [...state.unlockedChronicles, match.id],
    pendingChronicleId: state.pendingChronicleId ?? match.id,
  };
}
