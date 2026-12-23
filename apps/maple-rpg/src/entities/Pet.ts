import type { Facing, GameDatabase } from '../engine/types';
import type { FloatingTextManager } from './FloatingText';
import type { LootDrop } from './LootDrop';
import type { Player } from './Player';

export type PetType = 'kitty' | 'yeti' | 'slime' | 'husky' | 'balrog' | 'pinkbean';

export interface PetSaveData {
  enabled: boolean;
  petType: PetType;
  autoLoot: boolean;
  autoHpPct: number; // 0 = OFF, else 0.35 / 0.55 / 0.75
  autoMpPct: number; // 0 = OFF, else 0.25 / 0.40 / 0.60
}

export const PET_CATALOG: Record<PetType, { name: string; thai: string; color: string; accent: string }> = {
  kitty: { name: 'Brown Kitty', thai: 'แมวน้ำตาล', color: '#d97706', accent: '#fef3c7' },
  yeti: { name: 'Jr. Yeti', thai: 'เยติจิ๋ว', color: '#e0f2fe', accent: '#38bdf8' },
  slime: { name: 'Ribbon Slime', thai: 'สไลม์โบว์แดง', color: '#4ade80', accent: '#ef4444' },
  husky: { name: 'Snow Husky', thai: 'ฮัสกี้', color: '#94a3b8', accent: '#f8fafc' },
  balrog: { name: 'Mini Balrog', thai: 'มินิบัลร็อก', color: '#dc2626', accent: '#facc15' },
  pinkbean: { name: 'Pink Bean', thai: 'พิงก์บีน', color: '#f472b6', accent: '#fef08a' },
};

export class Pet {
  public x: number;
  public y: number;
  public facing: Facing = 1;
  public animTime = 0;

  public enabled = true;
  public petType: PetType = 'kitty';
  public autoLoot = true;
  public autoHpPct = 0.55;
  public autoMpPct = 0.35;

  public speechText = '';
  public speechTimer = 0;

  private lootCooldown = 0;
  private hpPotCooldown = 0;
  private mpPotCooldown = 0;

  constructor(spawnX: number, spawnY: number) {
    this.x = spawnX - 38;
    this.y = spawnY;
  }

  public snapToPlayer(player: Player): void {
    this.x = player.body.x - player.body.facing * 38;
    this.y = player.body.y;
    this.facing = player.body.facing;
  }

  public say(text: string, duration = 1.1): void {
    this.speechText = text;
    this.speechTimer = duration;
  }

  public update(
    player: Player,
    lootDrops: LootDrop[],
    db: GameDatabase,
    floatingText: FloatingTextManager,
    dt: number,
    hooks: {
      onAutoPotion: (kind: 'hp' | 'mp') => void;
    }
  ): void {
    if (!this.enabled) return;

    this.animTime += dt;
    if (this.speechTimer > 0) this.speechTimer = Math.max(0, this.speechTimer - dt);
    if (this.lootCooldown > 0) this.lootCooldown = Math.max(0, this.lootCooldown - dt);
    if (this.hpPotCooldown > 0) this.hpPotCooldown = Math.max(0, this.hpPotCooldown - dt);
    if (this.mpPotCooldown > 0) this.mpPotCooldown = Math.max(0, this.mpPotCooldown - dt);

    // 1. Auto-HP & Auto-MP Potion feeding
    if (player.isAlive) {
      if (
        this.autoHpPct > 0 &&
        this.hpPotCooldown <= 0 &&
        player.hp / player.maxHp <= this.autoHpPct
      ) {
        const healed = player.useQuickPotion('hp', db);
        if (healed && healed.hpHealed > 0) {
          this.hpPotCooldown = 0.9;
          this.say('HP+');
          floatingText.spawn(player.body.x, player.body.y - 58, `+${healed.hpHealed} HP (Pet)`, 'heal_hp');
          hooks.onAutoPotion('hp');
        }
      }

      if (
        this.autoMpPct > 0 &&
        this.mpPotCooldown <= 0 &&
        player.mp / player.maxMp <= this.autoMpPct
      ) {
        const healed = player.useQuickPotion('mp', db);
        if (healed && healed.mpHealed > 0) {
          this.mpPotCooldown = 0.9;
          this.say('MP+');
          floatingText.spawn(player.body.x, player.body.y - 58, `+${healed.mpHealed} MP (Pet)`, 'heal_mp');
          hooks.onAutoPotion('mp');
        }
      }
    }

    // 2. Find nearest grounded loot drop if Auto-Loot is enabled
    let targetDrop: LootDrop | null = null;
    if (this.autoLoot && player.isAlive) {
      let bestDist = 280;
      for (const drop of lootDrops) {
        if (drop.collected || drop.pickingUp || !drop.body.grounded) continue;
        const dist = Math.hypot(drop.body.x - player.body.x, drop.body.y - player.body.y);
        if (dist < bestDist) {
          bestDist = dist;
          targetDrop = drop;
        }
      }
    }

    // 3. Move smoothly toward target loot drop or follow behind player
    const desiredX = targetDrop ? targetDrop.body.x : player.body.x - player.body.facing * 42;
    const desiredY = targetDrop ? targetDrop.body.y : player.body.y;

    const dx = desiredX - this.x;
    const dy = desiredY - this.y;
    const dist = Math.hypot(dx, dy);

    // Warp to player if too far away (e.g., after teleport/climb/drop)
    if (!targetDrop && dist > 320) {
      this.snapToPlayer(player);
      return;
    }

    if (Math.abs(dx) > 4) {
      this.facing = dx > 0 ? 1 : -1;
    }

    const moveSpeed = targetDrop ? 320 : 230;
    if (dist > 6) {
      const step = Math.min(dist, moveSpeed * dt);
      this.x += (dx / dist) * step;
      this.y += (dy / dist) * step;
    }

    // 4. Vacuum loot drop when pet reaches it
    if (targetDrop && this.lootCooldown <= 0) {
      const dropDist = Math.hypot(targetDrop.body.x - this.x, targetDrop.body.y - this.y);
      if (dropDist <= 32) {
        targetDrop.startPickup();
        this.lootCooldown = 0.14;
        if (this.speechTimer <= 0) {
          this.say('Loot!', 0.7);
        }
      }
    }
  }

  public toSaveData(): PetSaveData {
    return {
      enabled: this.enabled,
      petType: this.petType,
      autoLoot: this.autoLoot,
      autoHpPct: this.autoHpPct,
      autoMpPct: this.autoMpPct,
    };
  }

  public loadSaveData(data?: PetSaveData): void {
    if (!data) return;
    this.enabled = data.enabled ?? true;
    this.petType = data.petType in PET_CATALOG ? data.petType : 'kitty';
    this.autoLoot = data.autoLoot ?? true;
    this.autoHpPct = typeof data.autoHpPct === 'number' ? data.autoHpPct : 0.55;
    this.autoMpPct = typeof data.autoMpPct === 'number' ? data.autoMpPct : 0.35;
  }
}
