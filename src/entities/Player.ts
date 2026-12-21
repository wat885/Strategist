import type { GameDatabase, LadderData, PlayerState, Rect, SkillData, StatKey } from '../engine/types';
import { PhysicsBody } from '../physics/PhysicsBody';

export const STAND_HEIGHT = 54;
export const PRONE_HEIGHT = 28;
export const PLAYER_WIDTH = 30;

export interface ActiveAttack {
  skill: SkillData;
  elapsedMs: number;
  hasHit: boolean;
  hitbox: Rect;
}

export class Player {
  public readonly name = 'MapleHero';
  public readonly job = 'Warrior';
  public readonly body: PhysicsBody;

  public state: PlayerState = 'IDLE';
  public animTime = 0;

  // Classic RPG stats
  public level = 1;
  public exp = 0;
  public maxExp = 20;

  public hp = 120;
  public maxHp = 120;
  public mp = 60;
  public maxMp = 60;

  public str = 12;
  public dex = 6;
  public int = 4;
  public luk = 4;
  public ap = 0;

  public mesos = 50;
  public readonly equippedWeaponId = 'wooden_sword';
  public readonly mastery = 0.6; // 60% classic warrior mastery

  // Inventory counts keyed by itemId
  public readonly inventory = new Map<string, number>([
    ['red_potion', 5],
    ['blue_potion', 5],
  ]);

  // Combat & timers
  public invulnTimer = 0;
  public hitStunTimer = 0;
  public levelUpVfxTimer = 0;
  public activeAttack: ActiveAttack | null = null;
  public activeLadder: LadderData | null = null;
  public readonly skillCooldowns = new Map<string, number>();

  constructor(spawnX: number, spawnY: number) {
    this.body = new PhysicsBody(spawnX, spawnY, PLAYER_WIDTH, STAND_HEIGHT);
  }

  public get isAlive(): boolean {
    return this.state !== 'DEAD';
  }

  public get isInvulnerable(): boolean {
    return this.invulnTimer > 0 || !this.isAlive;
  }

  public getHurtbox(): Rect {
    const h = this.state === 'PRONE' ? PRONE_HEIGHT : STAND_HEIGHT;
    return this.body.getRect(h);
  }

  public getWeaponAttack(db: GameDatabase): number {
    const weapon = db.items[this.equippedWeaponId];
    return weapon?.stats?.watk ?? 12;
  }

  public getEffectiveStr(db: GameDatabase): number {
    const weapon = db.items[this.equippedWeaponId];
    return this.str + (weapon?.stats?.str ?? 0);
  }

  /**
   * Classic Pre-Big Bang Melee Damage Range:
   * Max = ((STR * 4.0 + DEX) / 100) * WeaponAttack
   * Min = ((STR * 4.0 * 0.9 * Mastery + DEX) / 100) * WeaponAttack
   */
  public getDamageRange(db: GameDatabase): { min: number; max: number } {
    const effStr = this.getEffectiveStr(db);
    const watk = this.getWeaponAttack(db);
    const max = Math.max(2, Math.round(((effStr * 4.0 + this.dex) / 100) * watk));
    const min = Math.max(
      1,
      Math.min(max, Math.round(((effStr * 4.0 * 0.9 * this.mastery + this.dex) / 100) * watk))
    );
    return { min, max };
  }

  public allocateStat(stat: StatKey): boolean {
    if (this.ap <= 0) return false;
    this.ap -= 1;
    this[stat] += 1;
    return true;
  }

  public addItem(itemId: string, quantity: number): void {
    if (itemId === 'meso') {
      this.mesos += quantity;
      return;
    }
    const prev = this.inventory.get(itemId) ?? 0;
    this.inventory.set(itemId, prev + quantity);
  }

  public getItemCount(itemId: string): number {
    return this.inventory.get(itemId) ?? 0;
  }

  public usePotion(itemId: string, db: GameDatabase): { hpHealed: number; mpHealed: number } | null {
    if (!this.isAlive) return null;
    const count = this.getItemCount(itemId);
    const item = db.items[itemId];
    if (count <= 0 || !item || item.type !== 'consumable') return null;

    const hpRestore = item.hpRestore ?? 0;
    const mpRestore = item.mpRestore ?? 0;

    if (hpRestore > 0 && this.hp >= this.maxHp && mpRestore === 0) return null;
    if (mpRestore > 0 && this.mp >= this.maxMp && hpRestore === 0) return null;

    this.inventory.set(itemId, count - 1);
    const prevHp = this.hp;
    const prevMp = this.mp;
    this.hp = Math.min(this.maxHp, this.hp + hpRestore);
    this.mp = Math.min(this.maxMp, this.mp + mpRestore);

    return {
      hpHealed: this.hp - prevHp,
      mpHealed: this.mp - prevMp,
    };
  }

  public getSkillCooldownRemaining(skillId: string): number {
    return Math.max(0, this.skillCooldowns.get(skillId) ?? 0);
  }

  public updateTimers(dt: number): void {
    this.animTime += dt;
    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    }
    if (this.hitStunTimer > 0) {
      this.hitStunTimer = Math.max(0, this.hitStunTimer - dt);
    }
    if (this.levelUpVfxTimer > 0) {
      this.levelUpVfxTimer = Math.max(0, this.levelUpVfxTimer - dt);
    }
    for (const [id, remaining] of this.skillCooldowns.entries()) {
      const next = remaining - dt * 1000;
      if (next <= 0) {
        this.skillCooldowns.delete(id);
      } else {
        this.skillCooldowns.set(id, next);
      }
    }
  }

  public computeSkillHitbox(skill: SkillData): Rect {
    const hb = skill.hitbox;
    const x =
      this.body.facing === 1
        ? this.body.x + hb.offsetX
        : this.body.x - hb.offsetX - hb.width;
    return {
      x,
      y: this.body.y + hb.offsetY,
      width: hb.width,
      height: hb.height,
    };
  }
}
