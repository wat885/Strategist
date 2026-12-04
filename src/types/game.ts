export type TerrainType =
  | 'plain'
  | 'forest'
  | 'mountain'
  | 'river'
  | 'bridge'
  | 'road'
  | 'city'
  | 'buildSlot';

export type UnitType = 'spear' | 'halberd' | 'bow' | 'cavalry';
export type Aptitude = 'S' | 'A' | 'B' | 'C';

export type CityBuildingType =
  | 'market'
  | 'farm'
  | 'barracks'
  | 'forge'
  | 'stable'
  | 'academy';

export type FieldBuildingType = 'watchtower' | 'fireTrap';
export type BuildingType = CityBuildingType | FieldBuildingType;

export type StratagemType = 'fire' | 'confuse' | 'rally';

export type TraitId =
  | 'divineStrategy'
  | 'godOfWar'
  | 'fierceGeneral'
  | 'insight'
  | 'benevolence'
  | 'vanguard'
  | 'deepCounsel'
  | 'ironWall'
  | 'swiftCavalry'
  | 'brilliantMind';

export interface HexCoord {
  q: number;
  r: number;
}

export interface Building {
  type: BuildingType;
  factionId: string;
  hp: number;
  maxHp: number;
  cityId?: string;
}

export interface Tile {
  q: number;
  r: number;
  col: number;
  row: number;
  terrain: TerrainType;
  cityId?: string;
  ownerCityId?: string; // for buildSlot tiles belonging to a city
  building?: Building;
  fireTurns: number; // >0 means tile is burning
}

export interface Faction {
  id: string;
  name: string;
  shortName: string;
  color: string;
  accentColor: string;
  isAI: boolean;
  ap: number;
  maxAp: number;
  leaderId: string;
}

export interface City {
  id: string;
  name: string;
  chineseName: string;
  factionId: string;
  q: number;
  r: number;
  hp: number;
  maxHp: number;
  gold: number;
  food: number;
  troops: number;
  will: number;
  order: number;
  weapons: Record<UnitType, number>;
  description: string;
}

export interface OfficerStats {
  lead: number;
  war: number;
  int: number;
  pol: number;
  cha: number;
}

export interface Officer {
  id: string;
  name: string;
  chineseName: string;
  factionId: string | null;
  stats: OfficerStats;
  aptitude: Record<UnitType, Aptitude>;
  traitId: TraitId;
  bio: string;
  status: 'city' | 'deployed' | 'captured' | 'free';
  cityId: string | null;
  actedThisTurn: boolean;
}

export interface Unit {
  id: string;
  factionId: string;
  officerId: string;
  deputyId?: string;
  unitType: UnitType;
  q: number;
  r: number;
  troops: number;
  maxTroops: number;
  will: number;
  food: number;
  hasMoved: boolean;
  hasActed: boolean;
  confusedTurns: number;
}

export type ChronicleTrigger =
  | 'scenario_start'
  | 'city_captured'
  | 'fire_attack'
  | 'confuse_success'
  | 'debate_win'
  | 'victory';

export interface ChronicleEntry {
  id: string;
  category: 'history' | 'strategy';
  title: string;
  subtitle: string;
  trigger: ChronicleTrigger;
  triggerTargetId?: string;
  narrative: string;
  strategicTakeaway: string;
}

export type DebateTopic = 'reason' | 'time' | 'story';
export type DebateCardKind = DebateTopic | 'shout' | 'ignore' | 'calm';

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
  summary: string;
}

export interface DebateState {
  active: boolean;
  playerOfficerId: string;
  targetOfficerId: string;
  cityId: string;
  topic: DebateTopic;
  round: number;
  playerHp: number;
  playerMaxHp: number;
  opponentHp: number;
  opponentMaxHp: number;
  playerRage: number; // 0..100
  opponentRage: number;
  playerHand: DebateCard[];
  opponentHand: DebateCard[];
  logs: DebateRoundLog[];
  result: 'ongoing' | 'player_win' | 'opponent_win';
}

export interface FloatingEffect {
  id: string;
  q: number;
  r: number;
  text: string;
  color: string;
  createdAt: number;
}

export interface BattleLogEntry {
  id: string;
  turn: number;
  dateLabel: string;
  text: string;
  kind: 'info' | 'combat' | 'stratagem' | 'domestic' | 'chronicle' | 'ai';
}

export interface GameDate {
  year: number;
  month: number; // 1..12
  period: 1 | 2 | 3; // 1=ต้นเดือน, 2=กลางเดือน, 3=ปลายเดือน (10-day turns)
}

export interface GameState {
  scenarioId: string;
  scenarioTitle: string;
  mapWidth: number;
  mapHeight: number;
  turn: number;
  date: GameDate;
  activeFactionId: string;
  factions: Record<string, Faction>;
  tiles: Record<string, Tile>;
  cities: Record<string, City>;
  officers: Record<string, Officer>;
  units: Record<string, Unit>;
  unlockedChronicles: string[];
  pendingChronicleId: string | null;
  debate: DebateState | null;
  logs: BattleLogEntry[];
  effects: FloatingEffect[];
  winnerFactionId: string | null;
}

export interface ScenarioData {
  id: string;
  title: string;
  subtitle: string;
  year: number;
  month: number;
  width: number;
  height: number;
  factions: Faction[];
  cities: Array<Omit<City, 'q' | 'r'> & { col: number; row: number }>;
  terrainRows: string[];
  initialBuildings: Array<{
    col: number;
    row: number;
    type: BuildingType;
    factionId: string;
    cityId?: string;
  }>;
  officerPlacements: Array<{
    officerId: string;
    factionId: string | null;
    cityId: string | null;
    status: 'city' | 'free';
  }>;
}
