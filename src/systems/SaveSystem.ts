import type { GameDatabase } from '../engine/types';
import type { Pet, PetSaveData } from '../entities/Pet';
import type { Player, PlayerSaveData } from '../entities/Player';
import type { QuestSaveData, QuestSystem } from './QuestSystem';

const SAVE_KEY = 'maple_classic_rpg_save_v1';

export interface GameSavePayload {
  version: 1;
  savedAt: number;
  mapId: string;
  player: PlayerSaveData;
  quests: QuestSaveData;
  pet?: PetSaveData;
}

export class SaveSystem {
  public save(mapId: string, player: Player, quests: QuestSystem, pet?: Pet): boolean {
    try {
      const payload: GameSavePayload = {
        version: 1,
        savedAt: Date.now(),
        mapId,
        player: player.toSaveData(),
        quests: quests.toSaveData(),
        pet: pet?.toSaveData(),
      };
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  public load(player: Player, quests: QuestSystem, db: GameDatabase, pet?: Pet): string | null {
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as GameSavePayload;
      if (!parsed || parsed.version !== 1 || !parsed.player) return null;

      player.loadSaveData(parsed.player, db);
      if (parsed.quests) {
        quests.loadSaveData(parsed.quests);
      }
      if (pet && parsed.pet) {
        pet.loadSaveData(parsed.pet);
      }
      return db.maps.maps[parsed.mapId] ? parsed.mapId : db.maps.initialMapId;
    } catch {
      return null;
    }
  }

  public clear(): void {
    try {
      window.localStorage.removeItem(SAVE_KEY);
    } catch {
      // ignore storage errors
    }
  }
}
