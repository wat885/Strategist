import { formatDateLabel, GameState } from '@san11/core';

export interface SaveSlotMeta {
  slotKey: string;
  label: string;
  savedAt: string;
  turn: number;
  dateLabel: string;
  scenarioTitle: string;
  preset: string;
  activeForceName: string;
}

interface StoredSave {
  version: number;
  meta: SaveSlotMeta;
  state: GameState;
}

const PREFIX = 'san11_re_save_v2_';
export const SAVE_SLOTS = [
  { key: 'autosave', label: 'บันทึกอัตโนมัติ (Auto-Save)' },
  { key: 'slot1', label: 'ช่องบันทึกที่ 1' },
  { key: 'slot2', label: 'ช่องบันทึกที่ 2' },
  { key: 'slot3', label: 'ช่องบันทึกที่ 3' },
] as const;

export function saveGameToSlot(slotKey: string, state: GameState, customLabel?: string): boolean {
  try {
    const slotInfo = SAVE_SLOTS.find((s) => s.key === slotKey);
    const meta: SaveSlotMeta = {
      slotKey,
      label: customLabel ?? slotInfo?.label ?? slotKey,
      savedAt: new Date().toLocaleString('th-TH'),
      turn: state.turn,
      dateLabel: formatDateLabel(state.date),
      scenarioTitle: state.scenarioTitle,
      preset: state.hookPreset,
      activeForceName: state.forces[state.activeForceId]?.shortName ?? '',
    };
    const payload: StoredSave = { version: 2, meta, state };
    localStorage.setItem(PREFIX + slotKey, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function loadGameFromSlot(slotKey: string): GameState | null {
  try {
    const raw = localStorage.getItem(PREFIX + slotKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSave;
    if (!parsed?.state?.map?.tiles || !parsed?.state?.forces) return null;
    return parsed.state;
  } catch {
    return null;
  }
}

export function deleteSaveSlot(slotKey: string): void {
  try {
    localStorage.removeItem(PREFIX + slotKey);
  } catch {
    // ignore
  }
}

export function listSaveSlots(): Array<{ key: string; label: string; meta: SaveSlotMeta | null }> {
  return SAVE_SLOTS.map((s) => {
    try {
      const raw = localStorage.getItem(PREFIX + s.key);
      if (!raw) return { key: s.key, label: s.label, meta: null };
      const parsed = JSON.parse(raw) as StoredSave;
      return { key: s.key, label: s.label, meta: parsed.meta ?? null };
    } catch {
      return { key: s.key, label: s.label, meta: null };
    }
  });
}

export function exportStateAsJson(state: GameState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `san11-re-turn${state.turn}-${state.hookPreset}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseImportedState(jsonText: string): GameState | null {
  try {
    const parsed = JSON.parse(jsonText) as GameState;
    if (!parsed?.map?.tiles || !parsed?.forces || !parsed?.bases) return null;
    return parsed;
  } catch {
    return null;
  }
}
