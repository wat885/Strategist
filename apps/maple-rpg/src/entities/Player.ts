import type {
  AuraStyle,
  ClassData,
  EquipSlot,
  GameDatabase,
  LadderData,
  PlayerState,
  Rect,
  SkillData,
  StatKey,
  WingStyle,
} from '../engine/types';

export const ALL_EQUIP_SLOTS: EquipSlot[] = ['weapon', 'armor', 'hat', 'gloves', 'cape', 'shoes'];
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
  atkBonus: number;
  speedBonus: number;
  critBonus: number;
  expBonus: number;
  damageBonus: number;
  color: string;
}

export interface PlayerSaveData {
  name?: string;
  classId?: string;
  jobTier?: 2 | 3 | 4;
  hairColor?: string;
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
  equipment: Partial<Record<EquipSlot, string | null>>;
  equipEnhancements?: Partial<Record<EquipSlot, number>>;
  auraStyle?: AuraStyle;
  wingStyle?: WingStyle;
  inventory: [string, number][];
  skillLevels: [string, number][];
}

export class Player {
  public name = 'MapleHero';
  public classId = 'fighter';
  public jobTier: 2 | 3 | 4 = 2;
  public job = 'Fighter';
  public hairColor = '#6b4226';
  public readonly body: PhysicsBody;

  public state: PlayerState = 'IDLE';
  public animTime = 0;

  // Classic RPG stats
  public level = 1;
  public exp = 0;
  public maxExp = 20;

  public baseMaxHp = 135;
  public baseMaxMp = 55;
  public hp = 155;
  public mp = 55;
  public maxHp = 155;
  public maxMp = 55;

  public str = 13;
  public dex = 6;
  public int = 4;
  public luk = 4;
  public ap = 0;
  public sp = 2;

  public mesos = 80;
  public readonly mastery = 0.6;

  public equipment: Record<EquipSlot, string | null> = {
    weapon: 'wooden_sword',
    armor: 'adventurer_tunic',
    hat: 'red_headband',
    gloves: null,
    cape: null,
    shoes: null,
  };

  // Classic Scroll Enhancement levels (+0 to +7)
  public equipEnhancements: Record<EquipSlot, number> = {
    weapon: 0,
    armor: 0,
    hat: 0,
    gloves: 0,
    cape: 0,
    shoes: 0,
  };

  // Style Shop Cosmetics
  public auraStyle: AuraStyle = 'none';
  public wingStyle: WingStyle = 'none';

  public readonly inventory = new Map<string, number>([
    ['red_potion', 6],
    ['blue_potion', 6],
  ]);

  public readonly skillLevels = new Map<string, number>();
  public readonly buffs = new Map<string, ActiveBuff>();

  // Combat & timers
  public invulnTimer = 0;
  public hitStunTimer = 0;
  public levelUpVfxTimer = 0;
  public activeAttack: ActiveAttack | null = null;
  public activeLadder: LadderData | null = null;
  public readonly skillCooldowns = new Map<string, number>();

  // GM / Cheats Mode runtime flags (not persisted to save files)
  public cheats = {
    godMode: false,
    oneHitKill: false,
    infiniteMpNoCd: false,
    exp5x: false,
  };

  public get hasActiveCheats(): boolean {
    return (
      this.cheats.godMode ||
      this.cheats.oneHitKill ||
      this.cheats.infiniteMpNoCd ||
      this.cheats.exp5x
    );
  }

  constructor(spawnX: number, spawnY: number) {
    this.body = new PhysicsBody(spawnX, spawnY, PLAYER_WIDTH, STAND_HEIGHT);
  }

  public getClassData(db: GameDatabase): ClassData {
    return db.classes[this.classId] ?? db.classes.fighter;
  }

  public applyClassSetup(
    name: string,
    classId: string,
    hairColor: string,
    db: GameDatabase
  ): void {
    const cls = db.classes[classId] ?? db.classes.fighter;
    this.name = name.trim() || 'MapleHero';
    this.classId = cls.id;
    this.jobTier = 2;
    this.job = cls.jobTierNames?.[0] ?? cls.name;
    this.hairColor = hairColor || cls.defaultHairColor;

    this.level = 1;
    this.exp = 0;
    this.maxExp = 20;
    this.str = cls.baseStats.str;
    this.dex = cls.baseStats.dex;
    this.int = cls.baseStats.int;
    this.luk = cls.baseStats.luk;
    this.baseMaxHp = cls.baseStats.maxHp;
    this.baseMaxMp = cls.baseStats.maxMp;
    this.ap = 0;
    this.sp = 2; // Start with 2 SP so player can try their class skills right away!
    this.mesos = 100;

    this.equipment = {
      weapon: cls.starterEquipment.weapon ?? null,
      armor: cls.starterEquipment.armor ?? null,
      hat: cls.starterEquipment.hat ?? null,
      gloves: cls.starterEquipment.gloves ?? null,
      cape: cls.starterEquipment.cape ?? null,
      shoes: cls.starterEquipment.shoes ?? null,
    };
    this.equipEnhancements = { weapon: 0, armor: 0, hat: 0, gloves: 0, cape: 0, shoes: 0 };

    this.inventory.clear();
    this.inventory.set('red_potion', 6);
    this.inventory.set('blue_potion', 8);
    this.inventory.set('return_scroll', 2);

    this.buffs.clear();
    this.skillCooldowns.clear();
    this.skillLevels.clear();

    const basicSkill = db.skills[cls.basicSkillId];
    if (basicSkill) {
      this.skillLevels.set(basicSkill.id, 1);
    }
    for (const sid of cls.skillIds) {
      const sk = db.skills[sid];
      if (sk) {
        this.skillLevels.set(sk.id, sk.defaultLevel);
      }
    }
    if (cls.passiveSkillId && db.skills[cls.passiveSkillId]) {
      this.skillLevels.set(cls.passiveSkillId, db.skills[cls.passiveSkillId].defaultLevel);
    }
    if (cls.thirdJobSkillId && db.skills[cls.thirdJobSkillId]) {
      this.skillLevels.set(cls.thirdJobSkillId, 1);
    }
    if (cls.ultimateSkillId && db.skills[cls.ultimateSkillId]) {
      this.skillLevels.set(cls.ultimateSkillId, 1);
    }

    this.recalcDerivedStats(db, true);
    this.state = 'IDLE';
    this.activeAttack = null;
    this.activeLadder = null;
  }

  public get isAlive(): boolean {
    return this.state !== 'DEAD';
  }

  public get isInvulnerable(): boolean {
    return this.cheats.godMode || this.invulnTimer > 0 || !this.isAlive;
  }

  public getHurtbox(): Rect {
    const h = this.state === 'PRONE' ? PRONE_HEIGHT : STAND_HEIGHT;
    return this.body.getRect(h);
  }

  public recalcDerivedStats(db: GameDatabase, fillIfFirst = false): void {
    let bonusHp = 0;
    let bonusMp = 0;
    for (const slot of ALL_EQUIP_SLOTS) {
      const id = this.equipment[slot];
      if (!id) continue;
      const item = db.items[id];
      bonusHp += item?.stats?.maxHp ?? 0;
      bonusMp += item?.stats?.maxMp ?? 0;
    }
    // Enhancement HP bonus on armor/hat/cape/shoes (+20 HP per +1)
    bonusHp += (this.equipEnhancements.armor + this.equipEnhancements.hat + this.equipEnhancements.cape + this.equipEnhancements.shoes) * 20;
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
    for (const slot of ALL_EQUIP_SLOTS) {
      const id = this.equipment[slot];
      if (!id) continue;
      const item = db.items[id];
      total += item?.stats?.[stat] ?? 0;
    }
    const cls = this.getClassData(db);
    if (stat === 'watk') {
      if (this.equipment.weapon) total += this.equipEnhancements.weapon * 4;
      if (this.equipment.gloves) total += this.equipEnhancements.gloves * 3;
      if (this.equipment.cape) total += this.equipEnhancements.cape * 2;
      if (this.equipment.shoes) total += this.equipEnhancements.shoes * 1;
    } else if (stat === cls.primaryStat && this.equipment.weapon) {
      total += this.equipEnhancements.weapon * 2;
    } else if (stat === 'def') {
      total += (this.equipEnhancements.armor + this.equipEnhancements.hat + this.equipEnhancements.cape + this.equipEnhancements.shoes) * 3;
    }
    return total;
  }

  public applyScroll(
    scrollId: string,
    db: GameDatabase
  ): { success: boolean; slot: EquipSlot; newLevel: number; delta: number; itemName: string } | null {
    const scroll = db.items[scrollId];
    if (!scroll || !scroll.scrollChance) return null;
    if (this.getItemCount(scrollId) <= 0) return null;

    let slot: EquipSlot | undefined = scroll.scrollSlot;
    if (scroll.isChaosScroll) {
      const equippedSlots = ALL_EQUIP_SLOTS.filter((s) => Boolean(this.equipment[s]));
      if (equippedSlots.length === 0) return null;
      slot = equippedSlots[Math.floor(Math.random() * equippedSlots.length)];
    }
    if (!slot) return null;
    const equippedId = this.equipment[slot];
    if (!equippedId) return null;
    if (!scroll.isChaosScroll && this.equipEnhancements[slot] >= 10) return null;

    this.removeItem(scrollId, 1);
    const success = Math.random() <= scroll.scrollChance;
    let delta = 0;
    if (success) {
      if (scroll.isChaosScroll) {
        delta = Math.floor(Math.random() * 5) - 1; // -1 to +3!
        this.equipEnhancements[slot] = Math.max(0, Math.min(10, this.equipEnhancements[slot] + delta));
      } else {
        delta = scroll.scrollPower ?? 1;
        this.equipEnhancements[slot] = Math.min(10, this.equipEnhancements[slot] + delta);
      }
      this.recalcDerivedStats(db);
    }
    return {
      success,
      slot,
      newLevel: this.equipEnhancements[slot],
      delta,
      itemName: db.items[equippedId]?.name ?? slot,
    };
  }

  public getPassiveBonuses(db: GameDatabase): {
    atk: number;
    mastery: number;
    crit: number;
    speed: number;
    mpLeech: number;
  } {
    const cls = this.getClassData(db);
    if (!cls.passiveSkillId) return { atk: 0, mastery: 0, crit: 0, speed: 0, mpLeech: 0 };
    const sk = db.skills[cls.passiveSkillId];
    const lv = this.getSkillLevel(cls.passiveSkillId);
    if (!sk || lv <= 0) return { atk: 0, mastery: 0, crit: 0, speed: 0, mpLeech: 0 };
    return {
      atk: (sk.passiveAtkBonus ?? 0) * lv,
      mastery: (sk.passiveMasteryBonus ?? 0) * lv,
      crit: (sk.passiveCritBonus ?? 0) * lv,
      speed: (sk.passiveSpeedBonus ?? 0) * lv,
      mpLeech: (sk.passiveMpLeech ?? 0) * lv,
    };
  }

  public getWeaponAttack(db: GameDatabase): number {
    let watk = Math.max(8, this.getEquipStatBonus('watk', db)) + this.getPassiveBonuses(db).atk;
    for (const buff of this.buffs.values()) {
      watk += buff.atkBonus;
    }
    return watk;
  }

  public getEffectiveStat(stat: StatKey, db: GameDatabase): number {
    return this[stat] + this.getEquipStatBonus(stat, db);
  }

  public getEffectiveStr(db: GameDatabase): number {
    return this.getEffectiveStat('str', db);
  }

  public getEffectiveDex(db: GameDatabase): number {
    return this.getEffectiveStat('dex', db);
  }

  public getEffectiveLuk(db: GameDatabase): number {
    return this.getEffectiveStat('luk', db);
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

  public getSpeedBonus(db?: GameDatabase): number {
    let bonus = db ? this.getPassiveBonuses(db).speed : 0;
    for (const buff of this.buffs.values()) {
      bonus += buff.speedBonus;
    }
    return bonus;
  }

  public getCritBonus(db?: GameDatabase): number {
    let bonus = db ? this.getPassiveBonuses(db).crit : 0;
    for (const buff of this.buffs.values()) {
      bonus += buff.critBonus;
    }
    return bonus;
  }

  public getDamageBuffMultiplier(): number {
    let bonus = 0;
    for (const buff of this.buffs.values()) {
      bonus += buff.damageBonus;
    }
    return 1 + bonus;
  }

  public getExpBonusMultiplier(): number {
    let bonus = 0;
    for (const buff of this.buffs.values()) {
      bonus += buff.expBonus;
    }
    return 1 + bonus;
  }

  public canAdvanceJob(db: GameDatabase): { nextTier: 3 | 4; nextJobName: string } | null {
    const cls = this.getClassData(db);
    if (this.jobTier === 2 && this.level >= 70) {
      return { nextTier: 3, nextJobName: cls.jobTierNames?.[1] ?? `${cls.name} III` };
    }
    if (this.jobTier === 3 && this.level >= 120) {
      return { nextTier: 4, nextJobName: cls.jobTierNames?.[2] ?? `${cls.name} IV` };
    }
    return null;
  }

  public advanceJob(db: GameDatabase): { tier: 3 | 4; jobName: string } | null {
    const next = this.canAdvanceJob(db);
    if (!next) return null;
    this.jobTier = next.nextTier;
    this.job = next.nextJobName;
    const isFourth = next.nextTier === 4;
    this.ap += isFourth ? 15 : 10;
    this.sp += isFourth ? 15 : 10;
    this.baseMaxHp += isFourth ? 420 : 220;
    this.baseMaxMp += isFourth ? 240 : 120;
    this.recalcDerivedStats(db);
    this.hp = this.maxHp;
    this.mp = this.maxMp;
    this.levelUpVfxTimer = 2.2;
    return { tier: next.nextTier, jobName: next.nextJobName };
  }

  /**
   * Classic Pre-Big Bang Class-Specific Damage Range (scaled cleanly for Lv.1 -> Lv.120):
   * Scales on the class's Primary Stat (STR for Warrior, DEX for Archer, INT for Mage, LUK for Thief)
   */
  public getDamageRange(db: GameDatabase): { min: number; max: number } {
    const cls = this.getClassData(db);
    const primary = this.getEffectiveStat(cls.primaryStat, db);
    const secondary = this.getEffectiveStat(cls.secondaryStat, db);
    const watk = this.getWeaponAttack(db);
    const effMastery = Math.min(0.92, this.mastery + this.getPassiveBonuses(db).mastery);
    const levelBoost = 1 + Math.max(0, this.level - 1) * 0.032;

    const max = Math.max(2, Math.round(((primary * 4.0 + secondary) / 100) * watk * levelBoost));
    const min = Math.max(
      1,
      Math.min(
        max,
        Math.round(((primary * 4.0 * 0.9 * effMastery + secondary) / 100) * watk * levelBoost)
      )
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
    const durationSec =
      ((skill.buffDurationMs ?? 48000) + (lv - 1) * (skill.buffDurationPerLevelMs ?? 5000)) / 1000;
    const defBonus = skill.buffDefBonus ? skill.buffDefBonus + (lv - 1) * 3 : 0;
    const damageReduction = skill.buffDamageReduction
      ? Math.min(0.45, skill.buffDamageReduction + (lv - 1) * 0.025)
      : 0;
    const atkBonus = skill.buffAtkBonus ? skill.buffAtkBonus + (lv - 1) * 2 : 0;
    const speedBonus = skill.buffSpeedBonus ? skill.buffSpeedBonus + (lv - 1) * 6 : 0;
    const critBonus = skill.buffCritBonus ? skill.buffCritBonus + (lv - 1) * 0.02 : 0;
    const expBonus = skill.buffExpBonus ? skill.buffExpBonus + (lv - 1) * 0.05 : 0;
    const damageBonus = skill.buffDamageBonus ? skill.buffDamageBonus + (lv - 1) * 0.04 : 0;

    const buff: ActiveBuff = {
      skillId: skill.id,
      name: skill.name,
      remainingSec: durationSec,
      durationSec,
      defBonus,
      damageReduction,
      atkBonus,
      speedBonus,
      critBonus,
      expBonus,
      damageBonus,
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

  public usePotion(
    itemId: string,
    db: GameDatabase
  ): { hpHealed: number; mpHealed: number; buffName?: string; itemName: string } | null {
    if (!this.isAlive) return null;
    const count = this.getItemCount(itemId);
    const item = db.items[itemId];
    if (count <= 0 || !item || item.type !== 'consumable') return null;

    // Buff Potions (Warrior Elixir, Speed Pill, Onyx Apple!)
    if (item.buffAtk || item.buffSpeed || item.buffCrit) {
      this.removeItem(itemId, 1);
      const dur = item.buffDurationSec ?? 60;
      this.buffs.set(`pot_${item.id}`, {
        skillId: `pot_${item.id}`,
        name: item.name,
        remainingSec: dur,
        durationSec: dur,
        defBonus: 0,
        damageReduction: 0,
        atkBonus: item.buffAtk ?? 0,
        speedBonus: item.buffSpeed ?? 0,
        critBonus: item.buffCrit ?? 0,
        expBonus: 0,
        damageBonus: 0,
        color: item.color,
      });
      return { hpHealed: 0, mpHealed: 0, buffName: item.name, itemName: item.name };
    }

    const hpRestore =
      (item.hpRestore ?? 0) + (item.hpPctRestore ? Math.round(this.maxHp * item.hpPctRestore) : 0);
    const mpRestore =
      (item.mpRestore ?? 0) + (item.mpPctRestore ? Math.round(this.maxMp * item.mpPctRestore) : 0);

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
        ? ['red_potion', 'orange_potion', 'white_potion', 'reindeer_milk', 'melting_cheese', 'ginger_ale', 'power_elixir']
        : ['blue_potion', 'mana_elixir', 'ginger_ale', 'power_elixir'];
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
      name: this.name,
      classId: this.classId,
      jobTier: this.jobTier,
      hairColor: this.hairColor,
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
      equipEnhancements: { ...this.equipEnhancements },
      auraStyle: this.auraStyle,
      wingStyle: this.wingStyle,
      inventory: Array.from(this.inventory.entries()),
      skillLevels: Array.from(this.skillLevels.entries()),
    };
  }

  public loadSaveData(data: PlayerSaveData, db: GameDatabase): void {
    const cls = db.classes[data.classId ?? 'fighter'] ?? db.classes.fighter;
    this.name = data.name?.trim() || 'MapleHero';
    this.classId = cls.id;
    this.jobTier = data.jobTier === 3 || data.jobTier === 4 ? data.jobTier : 2;
    this.job = cls.jobTierNames?.[this.jobTier - 2] ?? cls.name;
    this.hairColor = data.hairColor || cls.defaultHairColor;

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
      gloves: data.equipment.gloves ?? null,
      cape: data.equipment.cape ?? null,
      shoes: data.equipment.shoes ?? null,
    };
    this.equipEnhancements = {
      weapon: data.equipEnhancements?.weapon ?? 0,
      armor: data.equipEnhancements?.armor ?? 0,
      hat: data.equipEnhancements?.hat ?? 0,
      gloves: data.equipEnhancements?.gloves ?? 0,
      cape: data.equipEnhancements?.cape ?? 0,
      shoes: data.equipEnhancements?.shoes ?? 0,
    };
    this.auraStyle = data.auraStyle ?? 'none';
    this.wingStyle = data.wingStyle ?? 'none';
    this.inventory.clear();
    for (const [id, qty] of data.inventory) {
      if (qty > 0 && db.items[id]) {
        this.inventory.set(id, qty);
      }
    }
    this.skillLevels.clear();
    const basicSkill = db.skills[cls.basicSkillId];
    if (basicSkill) this.skillLevels.set(basicSkill.id, 1);
    for (const sid of cls.skillIds) {
      const sk = db.skills[sid];
      if (sk) this.skillLevels.set(sk.id, sk.defaultLevel);
    }
    if (cls.passiveSkillId && db.skills[cls.passiveSkillId]) {
      this.skillLevels.set(cls.passiveSkillId, db.skills[cls.passiveSkillId].defaultLevel);
    }
    if (cls.thirdJobSkillId && db.skills[cls.thirdJobSkillId]) {
      this.skillLevels.set(cls.thirdJobSkillId, 1);
    }
    if (cls.ultimateSkillId && db.skills[cls.ultimateSkillId]) {
      this.skillLevels.set(cls.ultimateSkillId, 1);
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
