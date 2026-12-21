import type {
  EquipSlot,
  GameDatabase,
  LadderData,
  PlayerState,
  Rect,
  SkillData,
  StatKey,
} from '../engine/types';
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

export interface ActiveBuff {
  skillId: string;
  name: string;
  remainingSec: number;
  durationSec: number;
  defBonus: number;
  damageReduction: number;
  color: string;
}

export interface PlayerSaveData {
  level: number;
  exp: number;
  maxExp: number;
  hp: number;
  baseMaxHp: number;
  mp: number;
  baseMaxMp: number;
  str: number;
  dex: number;
  int: number;
  luk: number;
  ap: number;
  sp: number;
  mesos: number;
  equipment: Record<EquipSlot, string | null>;
  inventory: [string, number][];
  skillLevels: [string, number][];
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

  public baseMaxHp = 120;
  public baseMaxMp = 60;
  public hp = 140;
  public mp = 60;
  public maxHp = 140;
  public maxMp = 60;

  public str = 12;
  public dex = 6;
  public int = 4;
  public luk = 4;
  public ap = 0;
  public sp = 1;

  public mesos = 80;
  public readonly mastery = 0.6; // 60% classic warrior mastery

  public equipment: Record<EquipSlot, string | null> = {
    weapon: 'wooden_sword',
    armor: 'adventurer_tunic',
    hat: 'red_headband',
  };

  // Inventory counts keyed by itemId
  public readonly inventory = new Map<string, number>([
    ['red_potion', 6],
    ['blue_potion', 5],
  ]);

  // Skill levels keyed by skillId
  public readonly skillLevels = new Map<string, number>([
    ['basic_attack', 1],
    ['power_strike', 1],
    ['slash_blast', 0],
    ['iron_body', 0],
    ['rush_dash', 0],
  ]);

  // Active buffs keyed by skillId
  public readonly buffs = new Map<string, ActiveBuff>();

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

  public recalcDerivedStats(db: GameDatabase, fillIfFirst = false): void {
    let bonusHp = 0;
    let bonusMp = 0;
    for (const slot of ['weapon', 'armor', 'hat'] as EquipSlot[]) {
      const id = this.equipment[slot];
      if (!id) continue;
      const item = db.items[id];
      bonusHp += item?.stats?.maxHp ?? 0;
      bonusMp += item?.stats?.maxMp ?? 0;
    }
    this.maxHp = this.baseMaxHp + bonusHp;
    this.maxMp = this.baseMaxMp + bonusMp;
    if (fillIfFirst) {
      this.hp = this.maxHp;
      this.mp = this.maxMp;
    } else {
      this.hp = Math.min(this.hp, this.maxHp);
      this.mp = Math.min(this.mp, this.maxMp);
    }
  }

  public getEquipStatBonus(stat: 'watk' | 'def' | StatKey | 'maxHp' | 'maxMp', db: GameDatabase): number {
    let total = 0;
    for (const slot of ['weapon', 'armor', 'hat'] as EquipSlot[]) {
      const id = this.equipment[slot];
      if (!id) continue;
      const item = db.items[id];
      total += item?.stats?.[stat] ?? 0;
    }
    return total;
  }

  public getWeaponAttack(db: GameDatabase): number {
    return Math.max(8, this.getEquipStatBonus('watk', db));
  }

  public getEffectiveStr(db: GameDatabase): number {
    return this.str + this.getEquipStatBonus('str', db);
  }

  public getEffectiveDex(db: GameDatabase): number {
    return this.dex + this.getEquipStatBonus('dex', db);
  }

  public getEffectiveLuk(db: GameDatabase): number {
    return this.luk + this.getEquipStatBonus('luk', db);
  }

  public getDefense(db: GameDatabase): number {
    let def = this.getEquipStatBonus('def', db);
    for (const buff of this.buffs.values()) {
      def += buff.defBonus;
    }
    return def;
  }

  public getDamageReduction(): number {
    let reduction = 0;
    for (const buff of this.buffs.values()) {
      reduction = Math.min(0.6, reduction + buff.damageReduction);
    }
    return reduction;
  }

  /**
   * Classic Pre-Big Bang Melee Damage Range:
   * Max = ((STR * 4.0 + DEX) / 100) * WeaponAttack
   * Min = ((STR * 4.0 * 0.9 * Mastery + DEX) / 100) * WeaponAttack
   */
  public getDamageRange(db: GameDatabase): { min: number; max: number } {
    const effStr = this.getEffectiveStr(db);
    const effDex = this.getEffectiveDex(db);
    const watk = this.getWeaponAttack(db);
    const max = Math.max(2, Math.round(((effStr * 4.0 + effDex) / 100) * watk));
    const min = Math.max(
      1,
      Math.min(max, Math.round(((effStr * 4.0 * 0.9 * this.mastery + effDex) / 100) * watk))
    );
    return { min, max };
  }

  public allocateStat(stat: StatKey): boolean {
    if (this.ap <= 0) return false;
    this.ap -= 1;
    this[stat] += 1;
    return true;
  }

  public getSkillLevel(skillId: string): number {
    return this.skillLevels.get(skillId) ?? 0;
  }

  public upgradeSkill(skillId: string, db: GameDatabase): boolean {
    if (this.sp <= 0) return false;
    const skill = db.skills[skillId];
    if (!skill) return false;
    const cur = this.getSkillLevel(skillId);
    if (cur >= skill.maxLevel) return false;
    this.sp -= 1;
    this.skillLevels.set(skillId, cur + 1);
    return true;
  }

  public getSkillMpCost(skill: SkillData): number {
    const lv = Math.max(1, this.getSkillLevel(skill.id));
    return skill.mpCost + (lv - 1) * (skill.mpCostPerLevel ?? 0);
  }

  public getSkillDamageMultiplier(skill: SkillData): number {
    const lv = Math.max(1, this.getSkillLevel(skill.id));
    return skill.damageMultiplier + (lv - 1) * (skill.damagePerLevel ?? 0);
  }

  public applyBuff(skill: SkillData): ActiveBuff {
    const lv = Math.max(1, this.getSkillLevel(skill.id));
    const durationSec = ((skill.buffDurationMs ?? 45000) + (lv - 1) * (skill.buffDurationPerLevelMs ?? 5000)) / 1000;
    const defBonus = (skill.buffDefBonus ?? 10) + (lv - 1) * 3;
    const damageReduction = Math.min(0.45, (skill.buffDamageReduction ?? 0.18) + (lv - 1) * 0.025);
    const buff: ActiveBuff = {
      skillId: skill.id,
      name: skill.name,
      remainingSec: durationSec,
      durationSec,
      defBonus,
      damageReduction,
      color: skill.vfxColor,
    };
    this.buffs.set(skill.id, buff);
    return buff;
  }

  public addItem(itemId: string, quantity: number): void {
    if (quantity <= 0) return;
    if (itemId === 'meso') {
      this.mesos += quantity;
      return;
    }
    const prev = this.inventory.get(itemId) ?? 0;
    this.inventory.set(itemId, prev + quantity);
  }

  public removeItem(itemId: string, quantity: number): boolean {
    const prev = this.inventory.get(itemId) ?? 0;
    if (prev < quantity) return false;
    const next = prev - quantity;
    if (next <= 0) {
      this.inventory.delete(itemId);
    } else {
      this.inventory.set(itemId, next);
    }
    return true;
  }

  public getItemCount(itemId: string): number {
    return this.inventory.get(itemId) ?? 0;
  }

  public equipItem(itemId: string, db: GameDatabase): boolean {
    const item = db.items[itemId];
    if (!item || item.type !== 'equip' || !item.slot) return false;
    if (this.getItemCount(itemId) <= 0) return false;

    const slot = item.slot;
    const previousId = this.equipment[slot];
    this.removeItem(itemId, 1);
    if (previousId) {
      this.addItem(previousId, 1);
    }
    this.equipment[slot] = itemId;
    this.recalcDerivedStats(db);
    return true;
  }

  public unequipSlot(slot: EquipSlot, db: GameDatabase): boolean {
    const currentId = this.equipment[slot];
    if (!currentId) return false;
    this.equipment[slot] = null;
    this.addItem(currentId, 1);
    this.recalcDerivedStats(db);
    return true;
  }

  public usePotion(itemId: string, db: GameDatabase): { hpHealed: number; mpHealed: number; itemName: string } | null {
    if (!this.isAlive) return null;
    const count = this.getItemCount(itemId);
    const item = db.items[itemId];
    if (count <= 0 || !item || item.type !== 'consumable') return null;

    const hpRestore = item.hpRestore ?? 0;
    const mpRestore = item.mpRestore ?? 0;

    if (hpRestore > 0 && this.hp >= this.maxHp && mpRestore === 0) return null;
    if (mpRestore > 0 && this.mp >= this.maxMp && hpRestore === 0) return null;

    this.removeItem(itemId, 1);
    const prevHp = this.hp;
    const prevMp = this.mp;
    this.hp = Math.min(this.maxHp, this.hp + hpRestore);
    this.mp = Math.min(this.maxMp, this.mp + mpRestore);

    return {
      hpHealed: this.hp - prevHp,
      mpHealed: this.mp - prevMp,
      itemName: item.name,
    };
  }

  public useQuickPotion(kind: 'hp' | 'mp', db: GameDatabase): { hpHealed: number; mpHealed: number; itemName: string } | null {
    const order =
      kind === 'hp'
        ? ['red_potion', 'orange_potion']
        : ['blue_potion', 'mana_elixir'];
    for (const id of order) {
      if (this.getItemCount(id) > 0) {
        return this.usePotion(id, db);
      }
    }
    return null;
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
    for (const [id, buff] of this.buffs.entries()) {
      buff.remainingSec -= dt;
      if (buff.remainingSec <= 0) {
        this.buffs.delete(id);
      }
    }
  }

  public computeSkillHitbox(skill: SkillData): Rect {
    const hb = skill.hitbox;
    if (skill.centered) {
      return {
        x: this.body.x + hb.offsetX,
        y: this.body.y + hb.offsetY,
        width: hb.width,
        height: hb.height,
      };
    }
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

  public toSaveData(): PlayerSaveData {
    return {
      level: this.level,
      exp: this.exp,
      maxExp: this.maxExp,
      hp: this.hp,
      baseMaxHp: this.baseMaxHp,
      mp: this.mp,
      baseMaxMp: this.baseMaxMp,
      str: this.str,
      dex: this.dex,
      int: this.int,
      luk: this.luk,
      ap: this.ap,
      sp: this.sp,
      mesos: this.mesos,
      equipment: { ...this.equipment },
      inventory: Array.from(this.inventory.entries()),
      skillLevels: Array.from(this.skillLevels.entries()),
    };
  }

  public loadSaveData(data: PlayerSaveData, db: GameDatabase): void {
    this.level = data.level;
    this.exp = data.exp;
    this.maxExp = data.maxExp;
    this.baseMaxHp = data.baseMaxHp;
    this.baseMaxMp = data.baseMaxMp;
    this.str = data.str;
    this.dex = data.dex;
    this.int = data.int;
    this.luk = data.luk;
    this.ap = data.ap;
    this.sp = data.sp;
    this.mesos = data.mesos;
    this.equipment = {
      weapon: data.equipment.weapon ?? null,
      armor: data.equipment.armor ?? null,
      hat: data.equipment.hat ?? null,
    };
    this.inventory.clear();
    for (const [id, qty] of data.inventory) {
      if (qty > 0 && db.items[id]) {
        this.inventory.set(id, qty);
      }
    }
    this.skillLevels.clear();
    for (const skill of Object.values(db.skills)) {
      this.skillLevels.set(skill.id, skill.defaultLevel);
    }
    for (const [id, lv] of data.skillLevels) {
      if (db.skills[id]) {
        this.skillLevels.set(id, Math.min(db.skills[id].maxLevel, Math.max(0, lv)));
      }
    }
    this.recalcDerivedStats(db);
    this.hp = Math.min(this.maxHp, Math.max(1, data.hp));
    this.mp = Math.min(this.maxMp, Math.max(0, data.mp));
  }
}
