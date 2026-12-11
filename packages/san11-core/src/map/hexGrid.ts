import { GameState, HexMapData, HexPos, TileData, Unit } from '../schema/entities.js';
import { SkillId, TerrainId, WeaponId } from '../schema/enums.js';

/**
 * Odd-R Offset Hex Grid Geometry (San11 uses Odd-R layout up to 200x200).
 * Flat array index = y * width + x.
 */

export const ODD_R_EVEN_DIRS: ReadonlyArray<HexPos> = [
  { x: +1, y: 0 },  // East (0)
  { x: 0, y: +1 },  // SE (1)
  { x: -1, y: +1 }, // SW (2)
  { x: -1, y: 0 },  // West (3)
  { x: -1, y: -1 }, // NW (4)
  { x: 0, y: -1 },  // NE (5)
];

export const ODD_R_ODD_DIRS: ReadonlyArray<HexPos> = [
  { x: +1, y: 0 },  // East (0)
  { x: +1, y: +1 }, // SE (1)
  { x: 0, y: +1 },  // SW (2)
  { x: -1, y: 0 },  // West (3)
  { x: 0, y: -1 },  // NW (4)
  { x: +1, y: -1 }, // NE (5)
];

export function inBounds(map: HexMapData, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < map.width && y < map.height;
}

export function toIndex(map: HexMapData, x: number, y: number): number {
  return y * map.width + x;
}

export function fromIndex(map: HexMapData, index: number): HexPos {
  return { x: index % map.width, y: Math.floor(index / map.width) };
}

export function getTile(map: HexMapData, x: number, y: number): TileData | null {
  if (!inBounds(map, x, y)) return null;
  return map.tiles[y * map.width + x];
}

export function oddRToCube(pos: HexPos): { q: number; r: number; s: number } {
  const q = pos.x - ((pos.y - (pos.y & 1)) >> 1);
  const r = pos.y;
  const s = -q - r;
  return { q, r, s };
}

export function hexDistance(a: HexPos, b: HexPos): number {
  const ca = oddRToCube(a);
  const cb = oddRToCube(b);
  return Math.max(Math.abs(ca.q - cb.q), Math.abs(ca.r - cb.r), Math.abs(ca.s - cb.s));
}

export function getNeighbors(map: HexMapData, pos: HexPos): HexPos[] {
  const dirs = (pos.y & 1) === 1 ? ODD_R_ODD_DIRS : ODD_R_EVEN_DIRS;
  const result: HexPos[] = [];
  for (const d of dirs) {
    const nx = pos.x + d.x;
    const ny = pos.y + d.y;
    if (inBounds(map, nx, ny)) {
      result.push({ x: nx, y: ny });
    }
  }
  return result;
}

export function getNeighborInDirection(map: HexMapData, pos: HexPos, dirIndex: number): HexPos | null {
  const dirs = (pos.y & 1) === 1 ? ODD_R_ODD_DIRS : ODD_R_EVEN_DIRS;
  const d = dirs[((dirIndex % 6) + 6) % 6];
  const nx = pos.x + d.x;
  const ny = pos.y + d.y;
  return inBounds(map, nx, ny) ? { x: nx, y: ny } : null;
}

export function getDirectionIndex(from: HexPos, to: HexPos): number {
  const dirs = (from.y & 1) === 1 ? ODD_R_ODD_DIRS : ODD_R_EVEN_DIRS;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  for (let i = 0; i < 6; i++) {
    if (dirs[i].x === dx && dirs[i].y === dy) return i;
  }
  // Approximate angle if distance > 1
  const angle = Math.atan2(dy, dx);
  const sector = Math.round(angle / (Math.PI / 3));
  return ((sector % 6) + 6) % 6;
}

export function getHexesInRange(map: HexMapData, center: HexPos, minRange: number, maxRange: number): HexPos[] {
  const res: HexPos[] = [];
  const minY = Math.max(0, center.y - maxRange);
  const maxY = Math.min(map.height - 1, center.y + maxRange);
  const minX = Math.max(0, center.x - maxRange - 1);
  const maxX = Math.min(map.width - 1, center.x + maxRange + 1);
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const d = hexDistance(center, { x, y });
      if (d >= minRange && d <= maxRange) {
        res.push({ x, y });
      }
    }
  }
  return res;
}

export function isWaterTerrain(terrain: TerrainId): boolean {
  return terrain === TerrainId.River || terrain === TerrainId.Sea;
}

export function isFlammableTerrain(terrain: TerrainId): boolean {
  return terrain === TerrainId.Forest || terrain === TerrainId.Grass || terrain === TerrainId.DevSlot;
}

/**
 * Authentic RTK11 Water-Entry Check:
 * Land units CANNOT jump into River/Sea from normal steep riverbanks!
 * Embarking/disembarking is ONLY allowed via Port, Landing Beach, Ford, or Bridge.
 */
export function isWaterEntryTile(state: GameState, tile: TileData): boolean {
  if (
    tile.terrain === TerrainId.Landing ||
    tile.terrain === TerrainId.Ford ||
    tile.terrain === TerrainId.Bridge
  ) {
    return true;
  }
  if (tile.baseId !== -1 && state.bases[tile.baseId]?.type === 'port') {
    return true;
  }
  return false;
}

/**
 * Check whether a unit of `weapon` can step directly from `fromTile` to `toTile`
 * obeying RTK11 Cliff walls, MountainPath restrictions, and Steep Riverbank rules.
 */
export function canStepBetweenTiles(
  state: GameState,
  fromTile: TileData,
  toTile: TileData,
  weapon: WeaponId
): boolean {
  if (getTerrainMoveCost(toTile.terrain, weapon) >= INF) return false;

  const fromWater = isWaterTerrain(fromTile.terrain);
  const toWater = isWaterTerrain(toTile.terrain);

  // Land -> Water requires embarking from Port / Landing / Ford / Bridge
  if (!fromWater && toWater) {
    return isWaterEntryTile(state, fromTile);
  }
  // Water -> Land requires disembarking onto Port / Landing / Ford / Bridge
  if (fromWater && !toWater) {
    return isWaterEntryTile(state, toTile);
  }
  return true;
}

/**
 * San11 Terrain x Weapon Movement Cost Matrix (Infinity = impassable).
 */
const INF = 999;

export function getTerrainMoveCost(terrain: TerrainId, weapon: WeaponId): number {
  if (terrain === TerrainId.Cliff) return INF;
  if (terrain === TerrainId.Road || terrain === TerrainId.Bridge) return 3;
  if (terrain === TerrainId.BaseTile) return 4;
  if (terrain === TerrainId.DevSlot) return 4;
  if (terrain === TerrainId.Landing) return 4;

  const isSiege =
    weapon === WeaponId.Ram ||
    weapon === WeaponId.Tower ||
    weapon === WeaponId.Catapult ||
    weapon === WeaponId.Juggernaut;

  switch (terrain) {
    case TerrainId.Grass:
    case TerrainId.Earth:
      return weapon === WeaponId.Cavalry ? 4 : isSiege ? 5 : 4;
    case TerrainId.Sand:
      return weapon === WeaponId.Cavalry ? 4 : isSiege ? 7 : 5;
    case TerrainId.Forest:
      return weapon === WeaponId.Cavalry ? 9 : isSiege ? 10 : 6;
    case TerrainId.Wetland:
      return weapon === WeaponId.Cavalry ? 12 : isSiege ? 12 : 8;
    case TerrainId.Poison:
      return 8;
    case TerrainId.MountainPath:
      return weapon === WeaponId.Cavalry ? 14 : isSiege || weapon === WeaponId.Transport ? INF : 9;
    case TerrainId.Highland:
      return weapon === WeaponId.Cavalry ? 8 : isSiege ? 9 : 6;
    case TerrainId.Ford:
      return isSiege ? 8 : 6;
    case TerrainId.River:
    case TerrainId.Sea:
      return 5; // Navigable by ship once embarked via Port / Landing / Ford
    default:
      return 5;
  }
}

export function areForcesHostile(state: GameState, forceA: number, forceB: number): boolean {
  if (forceA === forceB) return false;
  // Force 0 = Neutral / Empty City (does not exert enemy ZOC or count as hostile faction)
  if (forceA === 0 || forceB === 0) return false;
  const rel = state.diplomacy.find(
    (r) => (r.forceA === forceA && r.forceB === forceB) || (r.forceA === forceB && r.forceB === forceA)
  );
  if (!rel) return true;
  return rel.state !== 'allied' && rel.state !== 'truce';
}

export function unitHasSkill(state: GameState, unit: Unit, skill: SkillId): boolean {
  for (const pid of unit.officerIds) {
    const p = state.persons[pid];
    if (p && p.skillId === skill) return true;
  }
  return false;
}

/**
 * San11 Zone of Control (ZOC):
 * Returns true if `pos` is exerted upon by any adjacent hostile unit (not confused/stunned)
 * or hostile base/fort.
 */
export function isTileInEnemyZOC(state: GameState, pos: HexPos, movingForceId: number): boolean {
  const neighbors = getNeighbors(state.map, pos);
  for (const n of neighbors) {
    const tile = getTile(state.map, n.x, n.y);
    if (!tile) continue;
    if (tile.unitId !== -1) {
      const other = state.units[tile.unitId];
      if (
        other &&
        areForcesHostile(state, movingForceId, other.forceId) &&
        other.status === 'normal'
      ) {
        return true;
      }
    }
    if (tile.baseId !== -1) {
      const base = state.bases[tile.baseId];
      if (base && areForcesHostile(state, movingForceId, base.forceId)) {
        return true;
      }
    }
    if (tile.structureId !== -1) {
      const s = state.structures[tile.structureId];
      if (s && s.type === 'fort' && areForcesHostile(state, movingForceId, s.forceId)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Compute all tiles currently inside enemy ZOC for a given force (used by ZOC Heatmap Overlay).
 */
export function computeZocMap(state: GameState, viewerForceId: number): Set<number> {
  const zocSet = new Set<number>();
  for (const unit of Object.values(state.units)) {
    if (!areForcesHostile(state, viewerForceId, unit.forceId) || unit.status !== 'normal') {
      continue;
    }
    for (const n of getNeighbors(state.map, unit.pos)) {
      const tile = getTile(state.map, n.x, n.y);
      if (tile && tile.terrain !== TerrainId.Cliff) {
        zocSet.add(toIndex(state.map, n.x, n.y));
      }
    }
  }
  for (const base of Object.values(state.bases)) {
    if (!areForcesHostile(state, viewerForceId, base.forceId)) continue;
    for (const n of getNeighbors(state.map, base.pos)) {
      const tile = getTile(state.map, n.x, n.y);
      if (tile && tile.terrain !== TerrainId.Cliff) {
        zocSet.add(toIndex(state.map, n.x, n.y));
      }
    }
  }
  return zocSet;
}

export interface ReachableResult {
  reachable: Map<number, number>; // tileIndex -> remaining move points
  parent: Map<number, number>;    // tileIndex -> parent tileIndex for path reconstruction
}

/**
 * San11 Authentic Dijkstra Reachability with ZOC Stop & Allied Pass-Through.
 */
export function computeReachableHexes(
  state: GameState,
  unit: Unit,
  maxMovePoints: number
): ReachableResult {
  const map = state.map;
  const startIdx = toIndex(map, unit.pos.x, unit.pos.y);
  const ignoresZoc =
    unitHasSkill(state, unit, 'escape') || unitHasSkill(state, unit, 'flyingGeneral');

  const bestRem = new Map<number, number>();
  const parent = new Map<number, number>();
  const queue: Array<{ idx: number; rem: number }> = [{ idx: startIdx, rem: maxMovePoints }];
  bestRem.set(startIdx, maxMovePoints);

  while (queue.length > 0) {
    // Extract highest remaining move (small frontier -> linear scan is fast)
    let bestI = 0;
    for (let i = 1; i < queue.length; i++) {
      if (queue[i].rem > queue[bestI].rem) bestI = i;
    }
    const cur = queue.splice(bestI, 1)[0];
    if (cur.rem < (bestRem.get(cur.idx) ?? -1)) continue;
    if (cur.rem <= 0) continue;

    const curPos = fromIndex(map, cur.idx);
    const curTile = map.tiles[cur.idx];
    const neighbors = getNeighbors(map, curPos);

    for (const n of neighbors) {
      const nIdx = toIndex(map, n.x, n.y);
      const tile = map.tiles[nIdx];
      if (!canStepBetweenTiles(state, curTile, tile, unit.weaponId)) continue;
      const cost = getTerrainMoveCost(tile.terrain, unit.weaponId);
      if (cost >= INF) continue;

      // Hostile units / hostile bases / blocking enemy forts cannot be entered
      if (tile.unitId !== -1 && tile.unitId !== unit.id) {
        const occ = state.units[tile.unitId];
        if (occ && areForcesHostile(state, unit.forceId, occ.forceId)) continue;
      }
      if (tile.baseId !== -1) {
        const base = state.bases[tile.baseId];
        if (base && areForcesHostile(state, unit.forceId, base.forceId)) continue;
      }
      if (tile.structureId !== -1) {
        const s = state.structures[tile.structureId];
        if (
          s &&
          (s.type === 'fort' || s.type === 'watchtower' || s.type === 'camp') &&
          areForcesHostile(state, unit.forceId, s.forceId)
        ) {
          continue;
        }
      }

      if (cur.rem < cost) continue;
      let nextRem = cur.rem - cost;

      // ZOC Halt Rule: entering an enemy ZOC tile consumes all remaining movement!
      // Marching onto an Empty/Neutral base (forceId === 0) also stops there to capture it!
      const isFriendlyBase =
        tile.baseId !== -1 && state.bases[tile.baseId]?.forceId === unit.forceId;
      const isNeutralBase =
        tile.baseId !== -1 && state.bases[tile.baseId]?.forceId === 0;
      if (isNeutralBase || (!ignoresZoc && !isFriendlyBase && isTileInEnemyZOC(state, n, unit.forceId))) {
        nextRem = 0;
      }

      const prevBest = bestRem.get(nIdx);
      if (prevBest === undefined || nextRem > prevBest) {
        bestRem.set(nIdx, nextRem);
        parent.set(nIdx, cur.idx);
        if (nextRem > 0) {
          queue.push({ idx: nIdx, rem: nextRem });
        }
      }
    }
  }

  // Filter out tiles occupied by allied units (can pass through, cannot end on same hex)
  // Friendly bases CAN be entered (to re-enter/garrison the base!)
  const reachable = new Map<number, number>();
  for (const [idx, rem] of bestRem.entries()) {
    if (idx === startIdx) continue;
    const tile = map.tiles[idx];
    if (tile.unitId !== -1 && tile.unitId !== unit.id) continue;
    reachable.set(idx, rem);
  }

  return { reachable, parent };
}

/**
 * Topology Reachability Helper (BFS):
 * Verifies whether `fromPos` can reach `toPos` obeying Cliff walls, Steep Riverbanks,
 * and optional blocked Gate/Base IDs (used for Automated Chokepoint Verification & AI!).
 */
export function canReachBetweenHexes(
  state: GameState,
  fromPos: HexPos,
  toPos: HexPos,
  options?: {
    weapon?: WeaponId;
    blockedBaseIds?: Set<number>;
    allowWater?: boolean;
  }
): boolean {
  const map = state.map;
  const weapon = options?.weapon ?? WeaponId.Spear;
  const blocked = options?.blockedBaseIds ?? new Set<number>();
  const allowWater = options?.allowWater ?? true;

  const startIdx = toIndex(map, fromPos.x, fromPos.y);
  const goalIdx = toIndex(map, toPos.x, toPos.y);
  if (startIdx === goalIdx) return true;

  const visited = new Uint8Array(map.tiles.length);
  const queue: number[] = [startIdx];
  visited[startIdx] = 1;
  let head = 0;

  while (head < queue.length) {
    const curIdx = queue[head++];
    const curTile = map.tiles[curIdx];
    const curPos = fromIndex(map, curIdx);
    for (const n of getNeighbors(map, curPos)) {
      const nIdx = toIndex(map, n.x, n.y);
      if (visited[nIdx]) continue;
      const nextTile = map.tiles[nIdx];
      if (nextTile.baseId !== -1 && blocked.has(nextTile.baseId) && nIdx !== goalIdx) continue;
      if (!allowWater && isWaterTerrain(nextTile.terrain)) continue;
      if (!canStepBetweenTiles(state, curTile, nextTile, weapon)) continue;
      if (nIdx === goalIdx) return true;
      visited[nIdx] = 1;
      queue.push(nIdx);
    }
  }
  return false;
}

/**
 * Chain-Fire Detonation BFS (San11 signature mechanic!):
 * Igniting a FireTrap / FireBall / FlameOrb chains to nearby fire traps in range!
 */
export function resolveChainFireTiles(state: GameState, origin: HexPos): {
  ignitedIndices: number[];
  detonatedStructureIds: number[];
} {
  const map = state.map;
  const visited = new Set<number>();
  const ignited = new Set<number>();
  const detonatedIds: number[] = [];
  const queue: HexPos[] = [origin];

  while (queue.length > 0) {
    const pos = queue.shift()!;
    const idx = toIndex(map, pos.x, pos.y);
    if (visited.has(idx)) continue;
    visited.add(idx);

    const tile = map.tiles[idx];
    if (tile.terrain !== TerrainId.River && tile.terrain !== TerrainId.Sea && tile.terrain !== TerrainId.Cliff) {
      ignited.add(idx);
    }

    if (tile.structureId !== -1) {
      const s = state.structures[tile.structureId];
      if (s && (s.type === 'fireTrap' || s.type === 'fireBall' || s.type === 'flameOrb')) {
        detonatedIds.push(s.id);
        const radius = s.type === 'flameOrb' ? 2 : 1;
        const blastHexes = getHexesInRange(map, pos, 1, radius);
        for (const bh of blastHexes) {
          const bIdx = toIndex(map, bh.x, bh.y);
          const bTile = map.tiles[bIdx];
          if (bTile.terrain !== TerrainId.River && bTile.terrain !== TerrainId.Sea && bTile.terrain !== TerrainId.Cliff) {
            ignited.add(bIdx);
          }
          if (bTile.structureId !== -1 && !visited.has(bIdx)) {
            const bs = state.structures[bTile.structureId];
            if (bs && (bs.type === 'fireTrap' || bs.type === 'fireBall' || bs.type === 'flameOrb')) {
              queue.push(bh);
            }
          }
        }
      }
    }
  }

  return {
    ignitedIndices: Array.from(ignited),
    detonatedStructureIds: detonatedIds,
  };
}
