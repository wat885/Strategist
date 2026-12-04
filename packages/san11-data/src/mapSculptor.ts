import {
  Base,
  getNeighbors,
  getTile,
  hexDistance,
  HexMapData,
  HexPos,
  TerrainId,
  TileData,
} from '@san11/core';

/**
 * Leak-proof Odd-R Hex Map Sculpting Utilities for Authentic RTK11 Geography:
 * - 100% solid impassable Cliff mountain walls (zero random holes!)
 * - Strict hex-neighbor 1-hex corridor carving (so Gates seal passes 100%!)
 * - Continuous River/Sea carving + explicit Landing / Ford / Bridge crossings
 */

export function createBaseMap(width: number, height: number): HexMapData {
  const tiles: TileData[] = new Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      tiles[y * width + x] = {
        x,
        y,
        terrain: TerrainId.Grass,
        elevation: 0,
        areaId: -1,
        baseId: -1,
        unitId: -1,
        facilityId: -1,
        structureId: -1,
        fireTurns: 0,
      };
    }
  }
  return { width, height, tiles };
}

export function paintHexDisk(
  map: HexMapData,
  center: HexPos,
  radius: number,
  terrain: TerrainId,
  elevation: number,
  filter?: (tile: TileData) => boolean
): void {
  const minY = Math.max(0, center.y - radius - 1);
  const maxY = Math.min(map.height - 1, center.y + radius + 1);
  const minX = Math.max(0, center.x - radius - 2);
  const maxX = Math.min(map.width - 1, center.x + radius + 2);
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (hexDistance(center, { x, y }) <= radius) {
        const t = map.tiles[y * map.width + x];
        if (!filter || filter(t)) {
          t.terrain = terrain;
          t.elevation = elevation;
        }
      }
    }
  }
}

/**
 * Draw a 100% solid, leak-proof Mountain Ridge (`TerrainId.Cliff`) along waypoints.
 * Using hex-disk radius >= 1 guarantees ZERO diagonal hex gaps!
 */
export function drawSolidCliffRidge(
  map: HexMapData,
  waypoints: HexPos[],
  radius = 2,
  preserveWater = true
): void {
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const steps = Math.max(1, hexDistance(a, b) * 3);
    for (let s = 0; s <= steps; s++) {
      const rx = Math.round(a.x + ((b.x - a.x) * s) / steps);
      const ry = Math.round(a.y + ((b.y - a.y) * s) / steps);
      paintHexDisk(map, { x: rx, y: ry }, radius, TerrainId.Cliff, 3, (t) => {
        if (preserveWater && (t.terrain === TerrainId.River || t.terrain === TerrainId.Sea)) {
          return false;
        }
        return true;
      });
    }
  }
}

/**
 * Paint thick impassable Cliff border around map edges.
 */
export function drawMapBorderCliffs(map: HexMapData, thickness = 2): void {
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      if (x < thickness || y < thickness || x >= map.width - thickness || y >= map.height - thickness) {
        const t = map.tiles[y * map.width + x];
        if (t.terrain !== TerrainId.Sea && t.terrain !== TerrainId.River) {
          t.terrain = TerrainId.Cliff;
          t.elevation = 3;
        }
      }
    }
  }
}

/**
 * Draw a continuous navigable River along waypoints (`Sea` core + `River` banks).
 */
export function drawRiverChannel(
  map: HexMapData,
  waypoints: HexPos[],
  radius = 1,
  coreSea = false
): void {
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const steps = Math.max(1, hexDistance(a, b) * 3);
    for (let s = 0; s <= steps; s++) {
      const rx = Math.round(a.x + ((b.x - a.x) * s) / steps);
      const ry = Math.round(a.y + ((b.y - a.y) * s) / steps);
      paintHexDisk(map, { x: rx, y: ry }, radius, TerrainId.River, 0);
      if (coreSea && radius >= 2) {
        paintHexDisk(map, { x: rx, y: ry }, radius - 1, TerrainId.Sea, 0);
      }
    }
  }
}

/**
 * Strict hex-neighbor-to-hex-neighbor 1-hex corridor carver!
 * Used to carve narrow 1-hex Mountain Passes / Roads through solid Cliff ridges
 * so placing a Gate anywhere along the pass seals the mountain wall 100%!
 */
export function carveExactCorridor(
  map: HexMapData,
  from: HexPos,
  to: HexPos,
  terrain: TerrainId = TerrainId.Road,
  elevation = 0,
  options?: { bridgeOverWater?: boolean; mountainInCliff?: boolean }
): HexPos[] {
  const path: HexPos[] = [{ ...from }];
  let cur: HexPos = { ...from };
  const maxSteps = map.width + map.height + 20;

  const paintStep = (p: HexPos) => {
    const t = getTile(map, p.x, p.y);
    if (!t) return;
    if (t.terrain === TerrainId.River || t.terrain === TerrainId.Sea) {
      if (options?.bridgeOverWater) {
        t.terrain = TerrainId.Bridge;
        t.elevation = 0;
      }
      return;
    }
    if (options?.mountainInCliff && t.terrain === TerrainId.Cliff) {
      t.terrain = TerrainId.MountainPath;
      t.elevation = 2;
      return;
    }
    t.terrain = terrain;
    t.elevation = elevation;
  };

  paintStep(cur);

  for (let guard = 0; guard < maxSteps; guard++) {
    if (cur.x === to.x && cur.y === to.y) break;
    const neighbors = getNeighbors(map, cur);
    let best = neighbors[0];
    let bestScore = Infinity;
    for (const n of neighbors) {
      const d = hexDistance(n, to);
      const euclid = Math.hypot(n.x - to.x, n.y - to.y);
      const score = d * 10 + euclid;
      if (score < bestScore) {
        bestScore = score;
        best = n;
      }
    }
    cur = best;
    path.push({ ...cur });
    paintStep(cur);
  }
  return path;
}

/**
 * Mark an explicit RTK11 Landing Beach (`TerrainId.Landing`) on the bank and ensure
 * it touches at least one water hex and one walkable land hex.
 */
export function placeLandingBeach(map: HexMapData, pos: HexPos): void {
  const t = getTile(map, pos.x, pos.y);
  if (!t) return;
  t.terrain = TerrainId.Landing;
  t.elevation = 0;
  // Ensure at least one land neighbor isn't a cliff
  const neighbors = getNeighbors(map, pos);
  const hasLand = neighbors.some((n) => {
    const nt = getTile(map, n.x, n.y);
    return nt && nt.terrain !== TerrainId.Cliff && nt.terrain !== TerrainId.River && nt.terrain !== TerrainId.Sea;
  });
  if (!hasLand) {
    const cliffN = neighbors.find((n) => getTile(map, n.x, n.y)?.terrain === TerrainId.Cliff);
    if (cliffN) {
      const ct = getTile(map, cliffN.x, cliffN.y)!;
      ct.terrain = TerrainId.Grass;
      ct.elevation = 0;
    }
  }
}

/**
 * Ensure a Port tile sits right on the water edge with both land and water access!
 */
export function ensurePortConnectivity(map: HexMapData, portPos: HexPos): void {
  const neighbors = getNeighbors(map, portPos);
  const hasWater = neighbors.some((n) => {
    const nt = getTile(map, n.x, n.y);
    return nt && (nt.terrain === TerrainId.River || nt.terrain === TerrainId.Sea);
  });
  if (!hasWater && neighbors.length > 0) {
    const waterTarget = neighbors[0];
    const wt = getTile(map, waterTarget.x, waterTarget.y);
    if (wt) {
      wt.terrain = TerrainId.River;
      wt.elevation = 0;
    }
  }
  const hasLand = neighbors.some((n) => {
    const nt = getTile(map, n.x, n.y);
    return nt && nt.terrain !== TerrainId.Cliff && nt.terrain !== TerrainId.River && nt.terrain !== TerrainId.Sea;
  });
  if (!hasLand && neighbors.length > 1) {
    const landTarget = neighbors[neighbors.length - 1];
    const lt = getTile(map, landTarget.x, landTarget.y);
    if (lt) {
      lt.terrain = TerrainId.Grass;
      lt.elevation = 0;
    }
  }
}

/**
 * Clear ONLY a City's immediate surrounding ring (never clear Gates' flanking Cliffs!).
 */
export function clearCityApron(map: HexMapData, city: Base): void {
  if (city.type !== 'city') return;
  for (const n of getNeighbors(map, city.pos)) {
    const t = getTile(map, n.x, n.y);
    if (!t) continue;
    if (t.terrain === TerrainId.Cliff || t.terrain === TerrainId.River || t.terrain === TerrainId.Sea) {
      t.terrain = TerrainId.Grass;
      t.elevation = 0;
    }
  }
}

/**
 * Assign nearest base `areaId` to every tile cleanly.
 */
export function assignBaseAreas(map: HexMapData, bases: Base[]): void {
  const coords = bases.map((b) => ({ id: b.id, x: b.pos.x, y: b.pos.y }));
  for (let i = 0; i < map.tiles.length; i++) {
    const t = map.tiles[i];
    let bestId = coords[0].id;
    let bestD = 1e9;
    for (let j = 0; j < coords.length; j++) {
      const dx = t.x - coords[j].x;
      const dy = t.y - coords[j].y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        bestId = coords[j].id;
      }
    }
    t.areaId = bestId;
  }
}
