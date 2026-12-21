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

export interface MapData {
  id: string;
  name: string;
  theme: 'henesys_field' | 'henesys_town';
  bounds: { width: number; height: number };
  defaultSpawn: { x: number; y: number };
  footholds: FootholdData[];
  ladders: LadderData[];
  portals: PortalData[];
  spawns: MobSpawnData[];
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
}

export interface SkillHitbox {
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
}

export interface SkillData {
  id: string;
  name: string;
  mpCost: number;
  cooldownMs: number;
  castDurationMs: number;
  hitFrameMs: number;
  damageMultiplier: number;
  maxTargets: number;
  hitbox: SkillHitbox;
  vfxColor: string;
}

export interface ItemData {
  id: string;
  name: string;
  type: 'consumable' | 'equip' | 'etc' | 'meso';
  hpRestore?: number;
  mpRestore?: number;
  stats?: {
    watk?: number;
    str?: number;
    dex?: number;
    int?: number;
    luk?: number;
  };
  color: string;
}

export interface GameDatabase {
  maps: MapsFile;
  mobs: Record<string, MobData>;
  skills: Record<string, SkillData>;
  items: Record<string, ItemData>;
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
