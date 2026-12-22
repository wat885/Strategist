import type { GameDatabase } from '../engine/types';
import type { Pet, PetSaveData } from '../entities/Pet';
import type { Player, PlayerSaveData } from '../entities/Player';
import type { QuestSaveData, QuestSystem } from './QuestSystem';

const LEGACY_SAVE_KEY = 'maple_classic_rpg_save_v1';
const SLOTS_KEY = 'maple_classic_rpg_slots_v2';
export const MAX_SAVE_SLOTS = 3;

export interface GameSavePayload {
  version: 1;
  savedAt: number;
  mapId: string;
  player: PlayerSaveData;
  quests: QuestSaveData;
  pet?: PetSaveData;
}

export interface SlotSummary {
  slotIndex: number;
  occupied: boolean;
  name: string;
  classId: string;
  level: number;
  mapId: string;
}

export class SaveSystem {
  public activeSlot = 0;

  constructor() {
    this.migrateLegacySaveIfNeeded();
  }

  private readAllSlots(): (GameSavePayload | null)[] {
    try {
      const raw = window.localStorage.getItem(SLOTS_KEY);
      if (!raw) return [null, null, null];
      const parsed = JSON.parse(raw) as (GameSavePayload | null)[];
      if (!Array.isArray(parsed)) return [null, null, null];
      return [0, 1, 2].map((i) => parsed[i] ?? null);
    } catch {
      return [null, null, null];
    }
  }

  private writeAllSlots(slots: (GameSavePayload | null)[]): boolean {
    try {
      window.localStorage.setItem(SLOTS_KEY, JSON.stringify(slots));
      return true;
    } catch {
      return false;
    }
  }

  private migrateLegacySaveIfNeeded(): void {
    try {
      const existing = window.localStorage.getItem(SLOTS_KEY);
      const legacy = window.localStorage.getItem(LEGACY_SAVE_KEY);
      if (!existing && legacy) {
        const parsed = JSON.parse(legacy) as GameSavePayload;
        if (parsed && parsed.player) {
          this.writeAllSlots([parsed, null, null]);
        }
      }
    } catch {
      // ignore
    }
  }

  public listSlots(): SlotSummary[] {
    const slots = this.readAllSlots();
    return slots.map((s, idx) => {
      if (!s || !s.player) {
        return { slotIndex: idx, occupied: false, name: '', classId: 'fighter', level: 1, mapId: '' };
      }
      return {
        slotIndex: idx,
        occupied: true,
        name: s.player.name ?? 'MapleHero',
        classId: s.player.classId ?? 'fighter',
        level: s.player.level ?? 1,
        mapId: s.mapId ?? 'henesys_hunting_ground_1',
      };
    });
  }

  public save(mapId: string, player: Player, quests: QuestSystem, pet?: Pet, slotIndex = this.activeSlot): boolean {
    const slots = this.readAllSlots();
    const idx = Math.max(0, Math.min(MAX_SAVE_SLOTS - 1, slotIndex));
    this.activeSlot = idx;
    slots[idx] = {
      version: 1,
      savedAt: Date.now(),
      mapId,
      player: player.toSaveData(),
      quests: quests.toSaveData(),
      pet: pet?.toSaveData(),
    };
    return this.writeAllSlots(slots);
  }

  public load(player: Player, quests: QuestSystem, db: GameDatabase, pet?: Pet, slotIndex = this.activeSlot): string | null {
    const slots = this.readAllSlots();
    const idx = Math.max(0, Math.min(MAX_SAVE_SLOTS - 1, slotIndex));
    const parsed = slots[idx];
    if (!parsed || !parsed.player) return null;

    this.activeSlot = idx;
    player.loadSaveData(parsed.player, db);
    if (parsed.quests) {
      quests.loadSaveData(parsed.quests);
    }
    if (pet && parsed.pet) {
      pet.loadSaveData(parsed.pet);
    }
    return db.maps.maps[parsed.mapId] ? parsed.mapId : db.maps.initialMapId;
  }

  public deleteSlot(slotIndex: number): void {
    const slots = this.readAllSlots();
    if (slotIndex >= 0 && slotIndex < MAX_SAVE_SLOTS) {
      slots[slotIndex] = null;
      this.writeAllSlots(slots);
    }
  }

  public clear(): void {
    try {
      window.localStorage.removeItem(SLOTS_KEY);
      window.localStorage.removeItem(LEGACY_SAVE_KEY);
    } catch {
      // ignore
    }
  }
}
