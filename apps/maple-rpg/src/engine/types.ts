export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FootholdData {
  id: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  prev: number;
  next: number;
  canDropThrough: boolean;
}

export interface LadderData {
  id: string;
  x: number;
  topY: number;
  bottomY: number;
  type: 'rope' | 'ladder';
}

export interface PortalData {
  id: string;
  x: number;
  y: number;
  targetMapId: string;
  targetPortalId: string;
  label: string;
}

export interface MobSpawnData {
  mobId: string;
  x: number;
  y: number;
  footholdId: number;
}

export type MapTheme =
  | 'henesys_field'
  | 'henesys_town'
  | 'ellinia_forest'
  | 'mushmom_sanctuary'
  | 'sleepywood_dungeon'
  | 'cursed_sanctuary'
  | 'lith_coast'
  | 'kerning_urban'
  | 'kerning_swamp'
  | 'perion_canyon'
  | 'nautilus_port'
  | 'florina_beach'
  | 'orbis_sky'
  | 'el_nath_snow'
  | 'dead_mine'
  | 'zakum_altar';

export interface MapData {
  id: string;
  name: string;
  theme: MapTheme;
  nearestTownId?: string;
  bounds: { width: number; height: number };
  defaultSpawn: { x: number; y: number };
  footholds: FootholdData[];
  ladders: LadderData[];
  portals: PortalData[];
  spawns: MobSpawnData[];
  npcIds?: string[];
}

export interface MapsFile {
  initialMapId: string;
  maps: Record<string, MapData>;
}

export interface DropTableEntry {
  itemId: string;
  chance: number;
  min: number;
  max: number;
}

export interface MobData {
  id: string;
  name: string;
  level: number;
  maxHp: number;
  maxMp: number;
  speed: number;
  aggroSpeed: number;
  touchDamage: number;
  exp: number;
  kbThreshold: number;
  respawnMs: number;
  width: number;
  height: number;
  color: string;
  outlineColor: string;
  drops: DropTableEntry[];
  isBoss?: boolean;
  canJump?: boolean;
  jumpIntervalMs?: number;
  slamCooldownMs?: number;
  slamRadius?: number;
  slamDamage?: number;
}

export interface SkillHitbox {
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
}

export type SkillKind =
  | 'attack'
  | 'aoe'
  | 'buff'
  | 'dash'
  | 'projectile'
  | 'teleport'
  | 'flash_jump'
  | 'heal'
  | 'passive';

export type ProjectileStyle =
  | 'arrow'
  | 'bolt'
  | 'fireball'
  | 'ice'
  | 'holy'
  | 'star'
  | 'shuriken'
  | 'energy'
  | 'bullet'
  | 'cannon';

export interface SkillData {
  id: string;
  name: string;
  kind: SkillKind;
  hotkey: string;
  description: string;
  maxLevel: number;
  defaultLevel: number;
  mpCost: number;
  mpCostPerLevel?: number;
  cooldownMs: number;
  castDurationMs: number;
  hitFrameMs: number;
  damageMultiplier: number;
  damagePerLevel?: number;
  maxTargets: number;
  hitbox: SkillHitbox;
  vfxColor: string;
  centered?: boolean;
  hitCount?: number;
  buffDurationMs?: number;
  buffDurationPerLevelMs?: number;
  buffDefBonus?: number;
  buffDamageReduction?: number;
  buffAtkBonus?: number;
  buffSpeedBonus?: number;
  buffCritBonus?: number;
  buffExpBonus?: number;
  dashDistance?: number;
  teleportDistance?: number;
  healBase?: number;
  healPerLevel?: number;
  projectileSpeed?: number;
  projectileRange?: number;
  projectileCount?: number;
  projectileStyle?: ProjectileStyle;
  projectileAoeRadius?: number;
  statusEffect?: 'freeze' | 'stun' | 'poison';
  statusDurationSec?: number;
  minLevelRequired?: number;
  jobTier?: 2 | 3 | 4;
  buffDamageBonus?: number;
  guaranteedCrit?: boolean;
  passiveAtkBonus?: number;
  passiveMasteryBonus?: number;
  passiveCritBonus?: number;
  passiveSpeedBonus?: number;
  passiveMpLeech?: number;
}

export type EquipSlot = 'weapon' | 'armor' | 'hat' | 'gloves' | 'cape' | 'shoes';
export type AuraStyle = 'none' | 'gold' | 'flame' | 'frost' | 'void';
export type WingStyle = 'none' | 'angel' | 'demon' | 'fairy';
export type WeaponVisual =
  | 'sword'
  | 'spear'
  | 'bow'
  | 'crossbow'
  | 'staff'
  | 'dagger'
  | 'claw'
  | 'knuckle'
  | 'gun';

export interface ItemStats {
  watk?: number;
  def?: number;
  str?: number;
  dex?: number;
  int?: number;
  luk?: number;
  maxHp?: number;
  maxMp?: number;
}

export type ItemRarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface ItemData {
  id: string;
  name: string;
  type: 'consumable' | 'equip' | 'etc' | 'meso';
  rarity?: ItemRarity;
  reqLevel?: number;
  slot?: EquipSlot;
  weaponVisual?: WeaponVisual;
  price?: number;
  description?: string;
  hpRestore?: number;
  mpRestore?: number;
  hpPctRestore?: number;
  mpPctRestore?: number;
  buffAtk?: number;
  buffSpeed?: number;
  buffCrit?: number;
  buffDurationSec?: number;
  scrollSlot?: EquipSlot;
  scrollChance?: number;
  scrollPower?: number;
  isChaosScroll?: boolean;
  isReturnScroll?: boolean;
  stats?: ItemStats;
  color: string;
}

export type Archetype = 'warrior' | 'archer' | 'mage' | 'thief' | 'pirate';

export interface ClassData {
  id: string;
  name: string;
  thaiName: string;
  archetype: Archetype;
  branchLabel: string;
  jobTierNames?: [string, string, string]; // [2nd Job, 3rd Job, 4th Job]
  description: string;
  accentColor: string;
  defaultHairColor: string;
  primaryStat: StatKey;
  secondaryStat: StatKey;
  baseStats: {
    str: number;
    dex: number;
    int: number;
    luk: number;
    maxHp: number;
    maxMp: number;
  };
  levelGains: {
    hp: number;
    mp: number;
  };
  starterEquipment: Partial<Record<EquipSlot, string>>;
  basicSkillId: string;
  skillIds: [string, string, string, string]; // mapped to Shift, A, D, F
  passiveSkillId?: string; // 2nd Job archetype passive skill
  thirdJobSkillId?: string; // mapped to V (unlocked at 3rd Job Lv.70)
  ultimateSkillId?: string; // mapped to G (unlocked at 4th Job Lv.120)
}

export interface NpcData {
  id: string;
  name: string;
  title: string;
  role: 'shop' | 'quest';
  mapId: string;
  x: number;
  y: number;
  color: string;
  hatColor: string;
  greeting: string;
  shopItems?: string[];
  questIds?: string[];
}

export interface QuestObjective {
  type: 'kill' | 'collect';
  targetId: string;
  required: number;
  label: string;
}

export interface QuestReward {
  exp: number;
  mesos: number;
  items?: { itemId: string; quantity: number }[];
}

export interface QuestData {
  id: string;
  title: string;
  description: string;
  npcId: string;
  minLevel: number;
  prereqQuestId?: string;
  objectives: QuestObjective[];
  rewards: QuestReward;
}

export interface GameDatabase {
  maps: MapsFile;
  mobs: Record<string, MobData>;
  skills: Record<string, SkillData>;
  items: Record<string, ItemData>;
  npcs: Record<string, NpcData>;
  quests: Record<string, QuestData>;
  classes: Record<string, ClassData>;
}

export type Facing = 1 | -1;

export type PlayerState =
  | 'IDLE'
  | 'WALK'
  | 'JUMP'
  | 'CLIMB'
  | 'PRONE'
  | 'ATTACK'
  | 'HIT'
  | 'DEAD';

export type StatKey = 'str' | 'dex' | 'int' | 'luk';

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}
