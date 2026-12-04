import officersData from '../data/officers.json';
import jingzhouData from '../data/scenarios/jingzhou.json';
import type {
  BattleLogEntry,
  City,
  GameState,
  HexCoord,
  Officer,
  ScenarioData,
  TerrainType,
  Tile,
} from '../types/game';
import { runAiTurn } from './ai';
import { tryUnlockChronicle } from './chronicles';
import { advanceGameDate, applyTurnEconomyForFaction, formatGameDate } from './city';
import { processFieldEffectsAndFire } from './combat';
import { getNeighbors, hexKey, offsetToAxial } from './hex';
import { BUILDINGS } from './traits';

const SAVE_STORAGE_KEY = 'strategist_rotk11_save_v1';

function charToTerrain(ch: string): TerrainType {
  switch (ch) {
    case 'F':
      return 'forest';
    case 'M':
      return 'mountain';
    case 'R':
    case '~':
      return 'river';
    case 'B':
      return 'bridge';
    case '=':
      return 'road';
    case 'C':
      return 'city';
    case 'S':
      return 'buildSlot';
    default:
      return 'plain';
  }
}

export function appendLog(
  state: GameState,
  text: string,
  kind: BattleLogEntry['kind'] = 'info'
): GameState {
  const entry: BattleLogEntry = {
    id: `log_${state.turn}_${state.logs.length + 1}_${Math.random().toString(36).slice(2, 5)}`,
    turn: state.turn,
    dateLabel: formatGameDate(state.date),
    text,
    kind,
  };
  return {
    ...state,
    logs: [entry, ...state.logs].slice(0, 80),
  };
}

export function addFloatingEffect(
  state: GameState,
  coord: HexCoord,
  text: string,
  color = '#a63429'
): GameState {
  const effect = {
    id: `fx_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    q: coord.q,
    r: coord.r,
    text,
    color,
    createdAt: Date.now(),
  };
  return {
    ...state,
    effects: [...state.effects.slice(-8), effect],
  };
}

export function createInitialGameState(
  scenario: ScenarioData = jingzhouData as ScenarioData,
  officerList: Officer[] = officersData as Officer[]
): GameState {
  const factions: GameState['factions'] = {};
  for (const f of scenario.factions) {
    factions[f.id] = { ...f };
  }

  const tiles: Record<string, Tile> = {};
  for (let row = 0; row < scenario.height; row++) {
    const rowStr = scenario.terrainRows[row] ?? '';
    for (let col = 0; col < scenario.width; col++) {
      const ch = rowStr[col] ?? '.';
      const axial = offsetToAxial(col, row);
      tiles[hexKey(axial)] = {
        q: axial.q,
        r: axial.r,
        col,
        row,
        terrain: charToTerrain(ch),
        fireTurns: 0,
      };
    }
  }

  const cities: Record<string, City> = {};
  for (const c of scenario.cities) {
    const axial = offsetToAxial(c.col, c.row);
    const { col: _col, row: _row, ...rest } = c;
    cities[c.id] = { ...rest, weapons: { ...rest.weapons }, q: axial.q, r: axial.r };
    const key = hexKey(axial);
    if (tiles[key]) {
      tiles[key] = { ...tiles[key], terrain: 'city', cityId: c.id };
    }
    // Bind adjacent buildSlot tiles to this city
    for (const neighbor of getNeighbors(axial)) {
      const nk = hexKey(neighbor);
      if (tiles[nk] && tiles[nk].terrain === 'buildSlot') {
        tiles[nk] = { ...tiles[nk], ownerCityId: c.id };
      }
    }
  }

  for (const b of scenario.initialBuildings) {
    const axial = offsetToAxial(b.col, b.row);
    const key = hexKey(axial);
    const info = BUILDINGS[b.type];
    if (tiles[key] && info) {
      tiles[key] = {
        ...tiles[key],
        ownerCityId: b.cityId ?? tiles[key].ownerCityId,
        building: {
          type: b.type,
          factionId: b.factionId,
          hp: info.maxHp,
          maxHp: info.maxHp,
          cityId: b.cityId,
        },
      };
    }
  }

  const officers: Record<string, Officer> = {};
  for (const o of officerList) {
    officers[o.id] = {
      ...o,
      stats: { ...o.stats },
      aptitude: { ...o.aptitude },
      actedThisTurn: false,
    };
  }
  for (const p of scenario.officerPlacements) {
    if (officers[p.officerId]) {
      officers[p.officerId] = {
        ...officers[p.officerId],
        factionId: p.factionId,
        cityId: p.cityId,
        status: p.status,
      };
    }
  }

  let state: GameState = {
    scenarioId: scenario.id,
    scenarioTitle: scenario.title,
    mapWidth: scenario.width,
    mapHeight: scenario.height,
    turn: 1,
    date: { year: scenario.year, month: scenario.month, period: 1 },
    activeFactionId: scenario.factions[0].id,
    factions,
    tiles,
    cities,
    officers,
    units: {},
    unlockedChronicles: [],
    pendingChronicleId: null,
    debate: null,
    logs: [],
    effects: [],
    winnerFactionId: null,
  };

  state = tryUnlockChronicle(state, 'scenario_start');
  state = appendLog(state, `เปิดฉาก${scenario.title} — ${scenario.subtitle}`, 'chronicle');
  return state;
}

export function moveUnit(state: GameState, unitId: string, destination: HexCoord): GameState {
  const unit = state.units[unitId];
  if (!unit || unit.hasMoved || unit.confusedTurns > 0) return state;
  return {
    ...state,
    units: {
      ...state.units,
      [unitId]: { ...unit, q: destination.q, r: destination.r, hasMoved: true },
    },
  };
}

export function endPlayerTurn(state: GameState, rng: () => number = Math.random): GameState {
  if (state.winnerFactionId) return state;

  const factionIds = Object.keys(state.factions);
  const playerFactionId = factionIds[0];
  let nextState = state;

  // Run all AI factions sequentially
  for (const fid of factionIds) {
    if (fid === playerFactionId) continue;
    const faction = nextState.factions[fid];
    if (!faction.isAI) continue;

    // Economy & field effects for AI faction
    const eco = applyTurnEconomyForFaction(nextState, fid);
    nextState = eco.state;
    const field = processFieldEffectsAndFire(nextState, fid);
    nextState = field.state;
    for (const ev of field.events) {
      nextState = appendLog(nextState, ev, 'combat');
    }

    const aiRes = runAiTurn(nextState, fid, rng);
    nextState = aiRes.state;
    for (const msg of aiRes.actions) {
      nextState = appendLog(nextState, msg, 'ai');
    }

    if (nextState.winnerFactionId) break;
  }

  if (nextState.winnerFactionId) {
    return nextState;
  }

  // Advance 10-day calendar & start next player turn
  const nextDate = advanceGameDate(nextState.date);
  nextState = {
    ...nextState,
    turn: nextState.turn + 1,
    date: nextDate,
    activeFactionId: playerFactionId,
  };

  const playerEco = applyTurnEconomyForFaction(nextState, playerFactionId);
  nextState = playerEco.state;
  for (const s of playerEco.summary) {
    nextState = appendLog(nextState, s, 'domestic');
  }

  const playerField = processFieldEffectsAndFire(nextState, playerFactionId);
  nextState = playerField.state;
  for (const ev of playerField.events) {
    nextState = appendLog(nextState, ev, 'combat');
  }

  // Check if player lost all cities
  const playerCities = Object.values(nextState.cities).filter((c) => c.factionId === playerFactionId);
  if (playerCities.length === 0) {
    const enemyFaction = factionIds.find((id) => id !== playerFactionId) ?? 'wei';
    nextState = { ...nextState, winnerFactionId: enemyFaction };
  }

  nextState = appendLog(nextState, `เข้าสู่เทิร์นที่ ${nextState.turn} — ${formatGameDate(nextDate)}`, 'info');
  return nextState;
}

export function saveGameState(state: GameState): boolean {
  try {
    const serializable: GameState = { ...state, effects: [] };
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(serializable));
    return true;
  } catch {
    return false;
  }
}

export function loadGameState(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    if (!parsed || !parsed.tiles || !parsed.cities) return null;
    return { ...parsed, effects: [] };
  } catch {
    return null;
  }
}
