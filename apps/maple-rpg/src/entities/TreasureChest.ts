import type { Rect } from '../engine/types';
import type { Player } from './Player';

export type ChestTier = 'wooden' | 'silver' | 'golden';
export type ChestState = 'CLOSED' | 'OPENED';

export interface ChestLootEntry {
  itemId: string;
  quantity: number;
}

export const CLASS_MAPLE_WEAPON: Record<string, string> = {
  fighter: 'maple_sword',
  page: 'maple_sword',
  spearman: 'dragon_halberd',
  hunter: 'maple_bow',
  crossbowman: 'golden_crossbow',
  fp_wizard: 'arcane_staff',
  il_wizard: 'arcane_staff',
  cleric: 'arcane_staff',
  bandit: 'kris_dagger',
  assassin: 'maple_kandayo',
  brawler: 'maple_knuckle',
  gunslinger: 'maple_cannon',
};

export const CLASS_DRAGON_WEAPON: Record<string, string> = {
  fighter: 'dragon_claymore',
  page: 'dragon_claymore',
  spearman: 'dragon_faltizan',
  hunter: 'dragon_shiner_bow',
  crossbowman: 'dragon_shiner_cross',
  fp_wizard: 'dragon_wand',
  il_wizard: 'dragon_wand',
  cleric: 'dragon_wand',
  bandit: 'dragon_kanzir',
  assassin: 'dragon_purple_sleve',
  brawler: 'dragon_slash_claw',
  gunslinger: 'dragon_revolver',
};

export class TreasureChest {
  public readonly x: number;
  public readonly y: number;
  public readonly tier: ChestTier;
  public readonly isTemporaryBossChest: boolean;

  public state: ChestState = 'CLOSED';
  public animTime = Math.random() * 6;
  public openFlashTimer = 0;
  private respawnTimer = 0;
  private despawnTimer = 0;
  public removed = false;

  constructor(x: number, y: number, tier: ChestTier, isTemporaryBossChest = false) {
    this.x = x;
    this.y = y;
    this.tier = tier;
    this.isTemporaryBossChest = isTemporaryBossChest;
  }

  public get isClosed(): boolean {
    return this.state === 'CLOSED' && !this.removed;
  }

  public getRect(): Rect {
    return {
      x: this.x - 22,
      y: this.y - 34,
      width: 44,
      height: 34,
    };
  }

  public open(player: Player): { loot: ChestLootEntry[]; isJackpot: boolean } {
    this.state = 'OPENED';
    this.openFlashTimer = 0.7;
    if (this.isTemporaryBossChest) {
      this.despawnTimer = 4.0;
    } else {
      this.respawnTimer = this.tier === 'silver' ? 80 : 60;
    }

    const isJackpot = Math.random() < 0.15;
    const mult = isJackpot ? 2 : 1;
    const loot: ChestLootEntry[] = [];

    if (this.tier === 'wooden') {
      loot.push({ itemId: 'meso', quantity: (45 + Math.floor(Math.random() * 55)) * mult });
      loot.push({ itemId: 'red_potion', quantity: 1 + Math.floor(Math.random() * 2) });
      if (Math.random() < 0.65) {
        loot.push({ itemId: 'blue_potion', quantity: 1 + Math.floor(Math.random() * 2) });
      }
      if (Math.random() < 0.25) {
        loot.push({ itemId: 'return_scroll', quantity: 1 });
      }
      if (isJackpot) {
        loot.push({ itemId: 'scroll_armor_60', quantity: 1 });
      }
    } else if (this.tier === 'silver') {
      loot.push({ itemId: 'meso', quantity: (130 + Math.floor(Math.random() * 120)) * mult });
      loot.push({ itemId: 'orange_potion', quantity: 2 });
      loot.push({ itemId: 'mana_elixir', quantity: 1 + Math.floor(Math.random() * 2) });
      if (Math.random() < 0.55 || isJackpot) {
        loot.push({
          itemId: Math.random() < 0.55 ? 'scroll_weapon_60' : 'scroll_armor_60',
          quantity: 1,
        });
      }
      if (Math.random() < 0.22) {
        loot.push({ itemId: 'bronze_helm', quantity: 1 });
      }
    } else {
      // Golden Boss Chest — guaranteed big Mesos, Scroll, and high chance of class Maple Weapon!
      loot.push({ itemId: 'meso', quantity: (320 + Math.floor(Math.random() * 420)) * mult });
      loot.push({ itemId: 'orange_potion', quantity: 3 });
      loot.push({ itemId: 'mana_elixir', quantity: 3 });
      loot.push({ itemId: 'scroll_weapon_100', quantity: isJackpot ? 2 : 1 });
      if (Math.random() < 0.65 || isJackpot) {
        const classWeapon = CLASS_MAPLE_WEAPON[player.classId] ?? 'maple_sword';
        loot.push({ itemId: classWeapon, quantity: 1 });
      }
    }

    return { loot, isJackpot };
  }

  public update(dt: number): void {
    this.animTime += dt;
    if (this.openFlashTimer > 0) {
      this.openFlashTimer = Math.max(0, this.openFlashTimer - dt);
    }
    if (this.state === 'OPENED') {
      if (this.isTemporaryBossChest) {
        this.despawnTimer -= dt;
        if (this.despawnTimer <= 0) {
          this.removed = true;
        }
      } else {
        this.respawnTimer -= dt;
        if (this.respawnTimer <= 0) {
          this.state = 'CLOSED';
        }
      }
    }
  }
}
