import { GameState, getNeighbors, HexMapData, Season, TerrainId } from '@san11/core';

export type RGB = [number, number, number];

// Odd-R neighbor offsets matching @san11/core's hexGrid.ts
const ODD_R_EVEN_DIRS: ReadonlyArray<[number, number]> = [
  [1, 0],   // 0: E
  [0, 1],   // 1: SE
  [-1, 1],  // 2: SW
  [-1, 0],  // 3: W
  [-1, -1], // 4: NW
  [0, -1],  // 5: NE
];

const ODD_R_ODD_DIRS: ReadonlyArray<[number, number]> = [
  [1, 0],   // 0: E
  [1, 1],   // 1: SE
  [0, 1],   // 2: SW
  [-1, 0],  // 3: W
  [0, -1],  // 4: NW
  [1, -1],  // 5: NE
];

export function getNeighborOffset(y: number, dir: number): [number, number] {
  return (y & 1) === 1 ? ODD_R_ODD_DIRS[dir] : ODD_R_EVEN_DIRS[dir];
}

/**
 * Fast deterministic 2D hash in [0, 1)
 */
export function hash2d(x: number, y: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/**
 * Smooth 2D value noise in [0, 1]
 */
export function valueNoise2d(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);

  const a = hash2d(xi, yi);
  const b = hash2d(xi + 1, yi);
  const c = hash2d(xi, yi + 1);
  const d = hash2d(xi + 1, yi + 1);

  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/**
 * Multi-octave Fractal Brownian Motion noise in [0, 1]
 */
export function fbm2d(x: number, y: number, octaves = 3): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    val += valueNoise2d(x * freq, y * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return val / norm;
}

export function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

export function lerpRGB(a: RGB, b: RGB, t: number): RGB {
  const k = Math.max(0, Math.min(1, t));
  return [
    clampByte(a[0] + (b[0] - a[0]) * k),
    clampByte(a[1] + (b[1] - a[1]) * k),
    clampByte(a[2] + (b[2] - a[2]) * k),
  ];
}

export function rgbToCss(rgb: RGB, alpha = 1): string {
  if (alpha >= 0.999) return `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha.toFixed(3)})`;
}

export function rgbToHexInt(rgb: RGB): number {
  return (rgb[0] << 16) | (rgb[1] << 8) | rgb[2];
}

export function isWaterTile(t: TerrainId): boolean {
  return t === TerrainId.River || t === TerrainId.Sea;
}

export function isRoadConnectable(t: TerrainId): boolean {
  return (
    t === TerrainId.Road ||
    t === TerrainId.Bridge ||
    t === TerrainId.BaseTile ||
    t === TerrainId.Landing ||
    t === TerrainId.Ford
  );
}

export interface MapVisualAnalysis {
  width: number;
  height: number;
  roadMask: Uint8Array;
  waterEdgeMask: Uint8Array; // for land tiles: which neighbors are water
  landEdgeMask: Uint8Array;  // for water tiles: which neighbors are land
  cliffDepth: Uint8Array;    // 0 = non-cliff, 1 = cliff edge, 2 = ridge, 3 = deep peak
  noise: Float32Array;       // FBM noise per tile [0,1]
  elevation: Float32Array;   // continuous smooth elevation per tile
}

/**
 * Precomputes topology masks & organic height/noise once per scenario (<15ms even on 200x200!).
 */
export function analyzeMapVisuals(map: HexMapData): MapVisualAnalysis {
  const { width, height, tiles } = map;
  const len = tiles.length;
  const roadMask = new Uint8Array(len);
  const waterEdgeMask = new Uint8Array(len);
  const landEdgeMask = new Uint8Array(len);
  const cliffDepth = new Uint8Array(len);
  const noise = new Float32Array(len);
  const rawElev = new Float32Array(len);
  const elevation = new Float32Array(len);

  for (let i = 0; i < len; i++) {
    const t = tiles[i];
    const n = fbm2d(t.x * 0.14 + 3.1, t.y * 0.14 + 7.4, 3);
    noise[i] = n;

    // Neighbor bitmasks
    const isRoad = isRoadConnectable(t.terrain);
    const isWater = isWaterTile(t.terrain);
    let rMask = 0;
    let wMask = 0;
    let lMask = 0;
    let cliffNeighbors = 0;

    for (let d = 0; d < 6; d++) {
      const [dx, dy] = getNeighborOffset(t.y, d);
      const nx = t.x + dx;
      const ny = t.y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) {
        if (t.terrain === TerrainId.Cliff) cliffNeighbors++;
        continue;
      }
      const nt = tiles[ny * width + nx];
      if (isRoad && isRoadConnectable(nt.terrain)) rMask |= 1 << d;
      if (!isWater && isWaterTile(nt.terrain)) wMask |= 1 << d;
      if (isWater && !isWaterTile(nt.terrain)) lMask |= 1 << d;
      if (nt.terrain === TerrainId.Cliff) cliffNeighbors++;
    }

    roadMask[i] = rMask;
    waterEdgeMask[i] = wMask;
    landEdgeMask[i] = lMask;

    if (t.terrain === TerrainId.Cliff) {
      cliffDepth[i] = cliffNeighbors >= 6 ? 2 : 1;
    }

    // Raw target height per terrain
    switch (t.terrain) {
      case TerrainId.Sea:
        rawElev[i] = -0.55;
        break;
      case TerrainId.River:
        rawElev[i] = -0.35;
        break;
      case TerrainId.Ford:
      case TerrainId.Landing:
        rawElev[i] = 0.08;
        break;
      case TerrainId.Wetland:
      case TerrainId.Poison:
        rawElev[i] = 0.12;
        break;
      case TerrainId.Bridge:
        rawElev[i] = 0.25;
        break;
      case TerrainId.Grass:
      case TerrainId.Earth:
      case TerrainId.Sand:
      case TerrainId.Road:
      case TerrainId.DevSlot:
      case TerrainId.BaseTile:
        rawElev[i] = 0.34 + n * 0.18;
        break;
      case TerrainId.Forest:
        rawElev[i] = 0.46 + n * 0.22;
        break;
      case TerrainId.Highland:
        rawElev[i] = 0.85 + n * 0.32;
        break;
      case TerrainId.MountainPath:
        rawElev[i] = 0.95 + n * 0.28;
        break;
      case TerrainId.Cliff:
        rawElev[i] = 1.9 + n * 0.65;
        break;
      default:
        rawElev[i] = 0.35;
    }
  }

  // Second pass on cliffDepth: mark deep alpine interior (depth = 3)
  for (let i = 0; i < len; i++) {
    if (cliffDepth[i] !== 2) continue;
    const t = tiles[i];
    let allInner = true;
    for (let d = 0; d < 6; d++) {
      const [dx, dy] = getNeighborOffset(t.y, d);
      const nx = t.x + dx;
      const ny = t.y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      if (cliffDepth[ny * width + nx] < 2) {
        allInner = false;
        break;
      }
    }
    if (allInner) {
      cliffDepth[i] = 3;
      rawElev[i] += 0.75;
    }
  }

  // Gentle elevation smoothing (preserves sharp riverbanks & tall cliffs!)
  for (let i = 0; i < len; i++) {
    const t = tiles[i];
    if (isWaterTile(t.terrain) || t.terrain === TerrainId.Cliff) {
      elevation[i] = rawElev[i];
      continue;
    }
    let sum = rawElev[i] * 3;
    let wt = 3;
    const ns = getNeighbors(map, t);
    for (const n of ns) {
      const ni = n.y * width + n.x;
      if (isWaterTile(tiles[ni].terrain) || tiles[ni].terrain === TerrainId.Cliff) continue;
      sum += rawElev[ni];
      wt += 1;
    }
    elevation[i] = sum / wt;
  }

  return {
    width,
    height,
    roadMask,
    waterEdgeMask,
    landEdgeMask,
    cliffDepth,
    noise,
    elevation,
  };
}

/**
 * Returns authentic RTK11 Ink-Wash Seasonal + Latitude-aware RGB terrain color!
 */
export function getSeasonalTerrainRGB(
  terrain: TerrainId,
  season: Season,
  latRatio: number, // 0 = Far North (Beiping/Wuwei), 1 = Far South (Jiaozhi/Kuaiji)
  n: number,        // [0..1] FBM noise
  isHugeChinaMap: boolean
): RGB {
  // Winter snow factor stronger in Northern China!
  const winterSnow =
    season === 'winter'
      ? Math.max(0, Math.min(1, (0.72 - latRatio) * 1.45 + (n - 0.45) * 0.45))
      : 0;

  let base: RGB;

  switch (terrain) {
    case TerrainId.Grass: {
      if (season === 'spring') base = lerpRGB([108, 146, 90], [134, 166, 102], n);
      else if (season === 'summer') base = lerpRGB([82, 122, 74], [108, 145, 86], n);
      else if (season === 'autumn') base = lerpRGB([148, 134, 78], [176, 152, 86], n);
      else base = lerpRGB([96, 114, 92], [118, 132, 108], n);
      // Southern China slightly warmer/lusher; Northwest slightly drier steppe
      if (isHugeChinaMap && latRatio < 0.35 && season !== 'winter') {
        base = lerpRGB(base, [154, 140, 102], (0.35 - latRatio) * 0.9);
      }
      if (winterSnow > 0) base = lerpRGB(base, [218, 228, 236], winterSnow * 0.82);
      return base;
    }

    case TerrainId.Earth: {
      if (season === 'autumn') base = lerpRGB([142, 118, 82], [164, 136, 94], n);
      else base = lerpRGB([128, 110, 82], [150, 130, 96], n);
      if (winterSnow > 0) base = lerpRGB(base, [196, 206, 214], winterSnow * 0.65);
      return base;
    }

    case TerrainId.Sand: {
      base = lerpRGB([182, 160, 116], [204, 182, 134], n);
      if (winterSnow > 0) base = lerpRGB(base, [212, 218, 224], winterSnow * 0.45);
      return base;
    }

    case TerrainId.Forest: {
      if (season === 'spring') base = lerpRGB([64, 106, 68], [86, 128, 82], n);
      else if (season === 'summer') base = lerpRGB([46, 86, 56], [68, 110, 68], n);
      else if (season === 'autumn') base = lerpRGB([132, 92, 52], [168, 112, 54], n);
      else base = lerpRGB([58, 78, 72], [82, 100, 96], n);
      if (winterSnow > 0) base = lerpRGB(base, [188, 202, 214], winterSnow * 0.55);
      return base;
    }

    case TerrainId.Highland: {
      if (season === 'autumn') base = lerpRGB([126, 112, 76], [148, 128, 86], n);
      else base = lerpRGB([102, 112, 82], [124, 130, 94], n);
      if (winterSnow > 0) base = lerpRGB(base, [206, 216, 226], winterSnow * 0.72);
      return base;
    }

    case TerrainId.MountainPath: {
      base = lerpRGB([112, 102, 88], [132, 120, 102], n);
      if (winterSnow > 0) base = lerpRGB(base, [185, 194, 204], winterSnow * 0.55);
      return base;
    }

    case TerrainId.Cliff: {
      // Ink-wash dark slate-granite stone base
      base = lerpRGB([52, 58, 66], [76, 82, 90], n);
      if (winterSnow > 0) base = lerpRGB(base, [176, 188, 202], winterSnow * 0.5);
      return base;
    }

    case TerrainId.Road:
      return lerpRGB([164, 144, 106], [182, 162, 122], n);

    case TerrainId.Bridge:
      return [154, 118, 74];

    case TerrainId.Landing:
      return lerpRGB([212, 188, 132], [228, 206, 152], n);

    case TerrainId.Ford:
      return lerpRGB([96, 148, 156], [122, 168, 174], n);

    case TerrainId.Wetland:
      return lerpRGB([68, 102, 92], [88, 120, 104], n);

    case TerrainId.Poison:
      return lerpRGB([92, 68, 106], [116, 84, 128], n);

    case TerrainId.DevSlot: {
      if (season === 'autumn') base = lerpRGB([154, 140, 86], [176, 156, 94], n);
      else base = lerpRGB([116, 136, 92], [138, 156, 104], n);
      if (winterSnow > 0) base = lerpRGB(base, [208, 218, 226], winterSnow * 0.65);
      return base;
    }

    case TerrainId.BaseTile:
      return [132, 118, 96];

    case TerrainId.River: {
      // Yellow River (Northern half of China) carries warm silt-teal tint; Yangtze is rich jade-cerulean!
      if (isHugeChinaMap && latRatio < 0.42) {
        return lerpRGB([56, 108, 118], [76, 128, 132], n);
      }
      if (season === 'winter') return lerpRGB([34, 78, 104], [48, 96, 124], n);
      return lerpRGB([36, 98, 128], [54, 122, 148], n);
    }

    case TerrainId.Sea: {
      if (season === 'winter') return lerpRGB([22, 58, 86], [34, 74, 102], n);
      return lerpRGB([24, 68, 98], [38, 88, 120], n);
    }

    default:
      return [96, 124, 86];
  }
}

/**
 * Returns foliage canopy colors for seasonal trees (Spring peach/jade, Summer pine, Autumn crimson/gold, Winter frosted spruce).
 */
export function getSeasonalTreeColors(season: Season, latRatio: number, seed: number): { dark: RGB; mid: RGB; light: RGB; blossom?: RGB } {
  if (season === 'autumn') {
    const isRed = seed > 0.62;
    const isGold = seed < 0.28;
    if (isRed) return { dark: [118, 42, 28], mid: [164, 62, 34], light: [204, 96, 48] };
    if (isGold) return { dark: [134, 96, 30], mid: [182, 138, 42], light: [222, 178, 68] };
    return { dark: [76, 92, 46], mid: [118, 118, 52], light: [158, 146, 68] };
  }
  if (season === 'winter') {
    const snowy = latRatio < 0.55;
    return {
      dark: [36, 56, 52],
      mid: snowy ? [82, 108, 106] : [52, 78, 68],
      light: snowy ? [216, 228, 238] : [92, 122, 108],
    };
  }
  if (season === 'spring') {
    return {
      dark: [36, 72, 44],
      mid: [56, 104, 62],
      light: [88, 138, 82],
      blossom: seed > 0.78 ? [242, 176, 194] : undefined,
    };
  }
  // Summer lush emerald
  return {
    dark: [26, 62, 38],
    mid: [42, 88, 52],
    light: [72, 122, 72],
  };
}

/**
 * Helper: determine whether current GameState uses the huge 200x200 China map
 */
export function isHugeChinaScenario(state: GameState): boolean {
  return state.map.width >= 150 && state.map.height >= 150;
}
