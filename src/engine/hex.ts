import type { HexCoord, TerrainType, Tile, Unit, UnitType } from '../types/game';

export const HEX_DIRECTIONS: readonly HexCoord[] = [
  { q: 1, r: 0 },
  { q: 1, r: -1 },
  { q: 0, r: -1 },
  { q: -1, r: 0 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
];

export function hexKey(coord: HexCoord): string {
  return `${coord.q},${coord.r}`;
}

export function offsetToAxial(col: number, row: number): HexCoord {
  const q = col - Math.floor(row / 2);
  const r = row;
  return { q, r };
}

export function axialToOffset(coord: HexCoord): { col: number; row: number } {
  const col = coord.q + Math.floor(coord.r / 2);
  const row = coord.r;
  return { col, row };
}

export function hexDistance(a: HexCoord, b: HexCoord): number {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  const ds = -a.q - a.r - (-b.q - b.r);
  return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(ds));
}

export function getNeighbors(coord: HexCoord): HexCoord[] {
  return HEX_DIRECTIONS.map((d) => ({ q: coord.q + d.q, r: coord.r + d.r }));
}

export function hexToPixel(coord: HexCoord, size: number): { x: number; y: number } {
  const x = size * (Math.sqrt(3) * coord.q + (Math.sqrt(3) / 2) * coord.r);
  const y = size * (1.5 * coord.r);
  return { x, y };
}

export function axialRound(fq: number, fr: number): HexCoord {
  const fs = -fq - fr;
  let rq = Math.round(fq);
  let rr = Math.round(fr);
  const rs = Math.round(fs);

  const qDiff = Math.abs(rq - fq);
  const rDiff = Math.abs(rr - fr);
  const sDiff = Math.abs(rs - fs);

  if (qDiff > rDiff && qDiff > sDiff) {
    rq = -rr - rs;
  } else if (rDiff > sDiff) {
    rr = -rq - rs;
  }
  return { q: rq, r: rr };
}

export function pixelToHex(x: number, y: number, size: number): HexCoord {
  const fq = ((Math.sqrt(3) / 3) * x - (1 / 3) * y) / size;
  const fr = ((2 / 3) * y) / size;
  return axialRound(fq, fr);
}

export function getTerrainMoveCost(terrain: TerrainType, unitType: UnitType): number {
  switch (terrain) {
    case 'road':
    case 'bridge':
      return 1;
    case 'plain':
    case 'buildSlot':
    case 'city':
      return 1;
    case 'forest':
      return unitType === 'cavalry' ? 3 : 2;
    case 'mountain':
      return unitType === 'cavalry' ? Infinity : 3;
    case 'river':
      return 4;
    default:
      return 1;
  }
}

export function getUnitBaseMovement(unitType: UnitType, hasSwiftTrait = false): number {
  const base: Record<UnitType, number> = {
    spear: 3,
    halberd: 3,
    bow: 3,
    cavalry: 5,
  };
  return base[unitType] + (hasSwiftTrait && unitType === 'cavalry' ? 1 : 0);
}

export function getReachableHexes(
  start: HexCoord,
  maxMove: number,
  unitType: UnitType,
  factionId: string,
  tiles: Record<string, Tile>,
  units: Record<string, Unit>,
  citiesFaction: Record<string, string>
): Map<string, number> {
  const occupiedByEnemy = new Set<string>();
  const occupiedByAny = new Set<string>();

  for (const unit of Object.values(units)) {
    if (unit.troops <= 0) continue;
    const k = hexKey(unit);
    occupiedByAny.add(k);
    if (unit.factionId !== factionId) {
      occupiedByEnemy.add(k);
    }
  }

  const startKey = hexKey(start);
  const dist = new Map<string, number>([[startKey, 0]]);
  const frontier: Array<{ coord: HexCoord; cost: number }> = [{ coord: start, cost: 0 }];

  while (frontier.length > 0) {
    frontier.sort((a, b) => a.cost - b.cost);
    const current = frontier.shift()!;
    const currentKey = hexKey(current.coord);

    if (current.cost > (dist.get(currentKey) ?? Infinity)) continue;

    for (const next of getNeighbors(current.coord)) {
      const nextKey = hexKey(next);
      const tile = tiles[nextKey];
      if (!tile) continue;

      if (occupiedByEnemy.has(nextKey)) continue;
      if (tile.cityId && citiesFaction[tile.cityId] !== factionId) continue;

      const stepCost = getTerrainMoveCost(tile.terrain, unitType);
      if (!Number.isFinite(stepCost)) continue;

      const newCost = current.cost + stepCost;
      if (newCost <= maxMove && newCost < (dist.get(nextKey) ?? Infinity)) {
        dist.set(nextKey, newCost);
        frontier.push({ coord: next, cost: newCost });
      }
    }
  }

  // Cannot end movement on another unit's tile (except start)
  const reachable = new Map<string, number>();
  for (const [key, cost] of dist.entries()) {
    if (key === startKey) continue;
    if (occupiedByAny.has(key)) continue;
    const tile = tiles[key];
    // Do not stop on friendly city hex to keep deployed units cleanly outside cities
    if (tile?.cityId) continue;
    reachable.set(key, cost);
  }
  return reachable;
}

export function findNextStepToward(
  start: HexCoord,
  goal: HexCoord,
  maxMove: number,
  unitType: UnitType,
  factionId: string,
  tiles: Record<string, Tile>,
  units: Record<string, Unit>,
  citiesFaction: Record<string, string>
): HexCoord | null {
  const reachable = getReachableHexes(start, maxMove, unitType, factionId, tiles, units, citiesFaction);
  let bestCoord: HexCoord | null = null;
  let bestScore = hexDistance(start, goal);

  for (const key of reachable.keys()) {
    const tile = tiles[key];
    if (!tile) continue;
    const d = hexDistance(tile, goal);
    if (d < bestScore) {
      bestScore = d;
      bestCoord = { q: tile.q, r: tile.r };
    }
  }
  return bestCoord;
}
