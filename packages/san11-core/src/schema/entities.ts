import {
  AptitudeCategory,
  AptitudeRank,
  BaseType,
  FacilityType,
  FieldStructureType,
  HookId,
  HookPresetId,
  OfficerStatus,
  Personality,
  Season,
  ShipId,
  SkillId,
  TechId,
  TerrainId,
  UnitStatus,
  WeaponId,
  WindDirection,
} from './enums.js';

export interface HexPos {
  x: number; // Odd-R col
  y: number; // Odd-R row
}

export interface RngState {
  s0: number;
  s1: number;
  s2: number;
  s3: number;
}

export interface GameDate {
  year: number;
  month: number;   // 1..12
  xun: 1 | 2 | 3;  // 1=ต้นเดือน (Day 1), 2=กลางเดือน (Day 11), 3=ปลายเดือน (Day 21)
  season: Season;
  windDir: WindDirection;
}

export interface OfficerStats {
  lead: number; // 統率 (Defense)
  war: number;  // 武力 (Attack & Duel)
  int: number;  // 知力 (Stratagem & Debate)
  pol: number;  // 政治 (Domestic & Diplomacy)
  cha: number;  // 魅力 (Recruit & Order)
}

export interface Person {
  id: number;
  name: string;
  englishName?: string;
  chineseName: string;
  forceId: number | null;
  baseId: number | null;
  unitId: number | null;
  stats: OfficerStats;
  aptitudes: Record<AptitudeCategory, AptitudeRank>;
  affinity: number; // Circular ring 0..149
  swornGroupId: number | null;
  spouseId: number | null;
  likedIds: number[];
  hatedIds: number[];
  personality: Personality;
  loyalty: number; // 0..100
  rankCommandCap: number; // 5000..18000
  skillId: SkillId;
  status: OfficerStatus;
  actionDone: boolean;
  bio: string;
}

export interface Facility {
  id: number;
  type: FacilityType;
  pos: HexPos;
  baseId: number;
  hp: number;
  maxHp: number;
  isComplete: boolean;
}

export type DistrictPolicy = 'manual' | 'develop_economy' | 'supply_frontline';

export interface Base {
  id: number;
  name: string;
  chineseName: string;
  type: BaseType; // 'city' | 'gate' | 'port'
  forceId: number;
  districtId: number;
  districtPolicy?: DistrictPolicy;
  pos: HexPos;
  hp: number;
  maxHp: number;
  gold: number;
  food: number;
  troops: number;
  will: number;  // 0..120
  order: number; // 0..100
  riceRate: number; // 3..7 (food per 1 gold)
  weapons: Record<WeaponId, number>;
  ships: Record<ShipId, number>;
  devSlots: HexPos[];
  facilityIds: number[];
  description: string;
}

export interface FieldStructure {
  id: number;
  type: FieldStructureType;
  forceId: number;
  pos: HexPos;
  hp: number;
  maxHp: number;
}

export interface Unit {
  id: number;
  forceId: number;
  officerIds: [number] | [number, number] | [number, number, number]; // Leader + up to 2 Deputies
  weaponId: WeaponId;
  shipId: ShipId;
  pos: HexPos;
  troops: number;
  maxTroops: number;
  will: number; // 0..120
  food: number;
  gold: number;
  originBaseId: number;
  status: UnitStatus;
  statusTurns: number;
  hasMoved: boolean;
  actionDone: boolean;
}

export interface Force {
  id: number;
  name: string;
  shortName: string;
  leaderId: number;
  color: string;
  accentColor: string;
  isAI: boolean;
  ap: number;     // Max 255
  maxAp: number;  // 255
  tp: number;     // Tech Points (技巧P)
  researchedTechs: TechId[];
}

export interface DiplomacyRelation {
  forceA: number;
  forceB: number;
  friendliness: number; // 0..100
  state: 'hostile' | 'neutral' | 'truce' | 'allied';
  truceTurns: number;
}

export interface TileData {
  x: number;
  y: number;
  terrain: TerrainId;
  elevation: number; // 0..3 for 2.5D/3D rendering
  areaId: number;    // Owning Base ID (-1 if neutral wilderness)
  baseId: number;    // Base centered here (-1 if none)
  unitId: number;    // Occupying Unit ID (-1 if none)
  facilityId: number;
  structureId: number;
  fireTurns: number;
}

export interface HexMapData {
  width: number;
  height: number;
  tiles: TileData[]; // length = width * height, index = y * width + x
}

/**
 * Reverse-Engineering Formula Trace — emitted by every core formula for live inspection!
 */
export interface FormulaTraceStep {
  label: string;
  expression: string;
  value: number | string;
}

export interface FormulaTrace {
  id: string;
  turn: number;
  hookId: HookId;
  preset: HookPresetId;
  title: string;
  summary: string;
  steps: FormulaTraceStep[];
  finalValue: number | string;
}

export interface BattleLogEntry {
  id: string;
  turn: number;
  dateLabel: string;
  kind: 'combat' | 'stratagem' | 'domestic' | 'economy' | 'logistics' | 'system' | 'ai';
  text: string;
  traceId?: string;
}

export interface FloatingFX {
  id: string;
  pos: HexPos;
  text: string;
  color: string;
  kind: 'damage' | 'crit' | 'fire' | 'stratagem' | 'heal' | 'capture';
}

export type DuelStance = 'balanced' | 'aggressive' | 'defensive' | 'focus';
export type DuelAction = 'normal' | 'critical' | 'guardBreak' | 'musou' | 'tagOut';

export interface DuelFighter {
  personId: number;
  name: string;
  war: number;
  hp: number;
  maxHp: number;
  knockedOut: boolean;
}

export interface DuelRoundLog {
  round: number;
  playerFighter: string;
  enemyFighter: string;
  playerStance: DuelStance;
  playerAction: DuelAction;
  enemyStance: DuelStance;
  enemyAction: DuelAction;
  damageToEnemy: number;
  damageToPlayer: number;
  summary: string;
}

export interface DuelState {
  active: boolean;
  attackerUnitId: number;
  defenderUnitId: number;
  round: number;
  maxRounds: number;
  playerTeam: DuelFighter[];
  enemyTeam: DuelFighter[];
  playerActiveIdx: number;
  enemyActiveIdx: number;
  playerSpirit: number; // 0..300
  enemySpirit: number;  // 0..300
  logs: DuelRoundLog[];
  result: 'ongoing' | 'player_win' | 'enemy_win' | 'draw';
}

export type DebateTopic = 'reason' | 'time' | 'story';
export type DebateCardKind = DebateTopic | 'shout' | 'ignore' | 'calm' | 'shift';

export interface DebateCard {
  id: string;
  kind: DebateCardKind;
  power: 1 | 2 | 3; // 1=เล็ก, 2=กลาง, 3=ใหญ่
  label: string;
}

export interface DebateRoundLog {
  round: number;
  topic: DebateTopic;
  playerCard: DebateCard;
  opponentCard: DebateCard;
  winner: 'player' | 'opponent' | 'draw';
  damage: number;
  summary: string;
}

export interface DebateState {
  active: boolean;
  baseId: number;
  playerOfficerId: number;
  targetOfficerId: number;
  purpose: 'recruit_free' | 'recruit_captive';
  topic: DebateTopic;
  round: number;
  playerHp: number;
  playerMaxHp: number;
  opponentHp: number;
  opponentMaxHp: number;
  playerRage: number;       // 0..100
  opponentRage: number;     // 0..100
  playerRageTurns: number;  // >0 = Rage Mode active (1.75x damage!)
  opponentRageTurns: number;
  playerHand: DebateCard[];
  opponentHand: DebateCard[];
  logs: DebateRoundLog[];
  result: 'ongoing' | 'player_win' | 'opponent_win';
}

export interface HistoricalEvent {
  id: string;
  title: string;
  subtitle: string;
  kind: 'historical' | 'season_good' | 'season_bad' | 'coalition';
  description: string;
  effectSummary: string;
}

export interface CommandRecord {
  turn: number;
  forceId: number;
  action: string;
  summary: string;
}

export interface GameState {
  scenarioId: string;
  scenarioTitle: string;
  hookPreset: HookPresetId;
  customHookOverrides?: Record<string, number | boolean>;
  difficulty: 'normal' | 'hard' | 'super';
  turn: number;
  date: GameDate;
  activeForceId: number;
  forceOrder: number[];
  rng: RngState;
  map: HexMapData;
  forces: Record<number, Force>;
  bases: Record<number, Base>;
  facilities: Record<number, Facility>;
  structures: Record<number, FieldStructure>;
  persons: Record<number, Person>;
  units: Record<number, Unit>;
  diplomacy: DiplomacyRelation[];
  activeDuel: DuelState | null;
  activeDebate: DebateState | null;
  pendingEvent: HistoricalEvent | null;
  triggeredEventIds: string[];
  commandHistory: CommandRecord[];
  logs: BattleLogEntry[];
  traces: FormulaTrace[];
  recentFX: FloatingFX[];
  nextId: number;
  winnerForceId: number | null;
}

export interface ScenarioDefinition {
  id: string;
  title: string;
  subtitle: string;
  year: number;
  month: number;
  width: number;
  height: number;
  seed: number;
  forces: Force[];
  bases: Base[];
  persons: Person[];
  initialUnits?: Omit<Unit, 'hasMoved' | 'actionDone' | 'status' | 'statusTurns'>[];
  initialFacilities?: Facility[];
  initialStructures?: FieldStructure[];
  diplomacy: DiplomacyRelation[];
  buildMap: () => HexMapData;
}

/**
 * Swappable Map Renderer Contract (Decision #2):
 * PixiJS v8 implements this now; Three.js 3D can implement the exact same interface later
 * without touching a single line of @san11/core!
 */
export interface MapOverlayState {
  selectedPos: HexPos | null;
  hoveredPos: HexPos | null;
  hoveredPath?: HexPos[];
  reachableHexes: Map<number, number>; // tileIndex -> remainingMove
  attackableHexes: Set<number>;
  showZocOverlay: boolean;
  showTerritoryOverlay: boolean;
  showPassabilityOverlay?: boolean;
  showGridLines: boolean;
  nameDisplayMode?: 'en_th' | 'th_en' | 'en' | 'th';
}

export interface MapCameraState {
  x: number;
  y: number;
  zoom: number;
}

export interface IMapRenderer {
  mount(container: HTMLElement): Promise<void>;
  unmount(): void;
  syncState(state: GameState, overlays: MapOverlayState): void;
  focusHex(pos: HexPos): void;
  getCamera(): MapCameraState;
  setOnHexClick(cb: (pos: HexPos) => void): void;
  setOnHexHover(cb: (pos: HexPos | null) => void): void;
}
