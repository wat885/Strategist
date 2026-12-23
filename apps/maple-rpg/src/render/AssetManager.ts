import type { Archetype, MapTheme } from '../engine/types';

export interface SpriteAsset {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
}

const MOB_SPRITE_IDS = [
  'green_slime',
  'mushmom',
  'jr_balrog',
  'zakum',
] as const;

const PLAYER_ARCHETYPES: Archetype[] = ['warrior', 'archer', 'mage', 'thief', 'pirate'];

const BACKDROP_THEME_MAP: Partial<Record<MapTheme, string>> = {
  henesys_field: './assets/bg/henesys_bg.jpg',
  henesys_town: './assets/bg/henesys_bg.jpg',
};

/**
 * Strips solid magenta (#FF00FF) chroma-key pixels (if present) and trims transparent
 * padding so the sprite's feet sit flush on y = 0 with zero floating gap.
 */
function processSpriteToTrimmedCanvas(img: HTMLImageElement): SpriteAsset {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  const tmp = document.createElement('canvas');
  tmp.width = srcW;
  tmp.height = srcH;
  const ctx = tmp.getContext('2d');
  if (!ctx) {
    return { canvas: tmp, width: srcW, height: srcH };
  }

  ctx.drawImage(img, 0, 0);
  const imgData = ctx.getImageData(0, 0, srcW, srcH);
  const d = imgData.data;

  // Detect if corners are magenta chroma-key and remove smoothly
  const isMagenta = (r: number, g: number, b: number): boolean =>
    r > 175 && b > 175 && g < 110 && r - g > 75 && b - g > 75;

  const cornerIsMagenta = isMagenta(d[0], d[1], d[2]);
  let minX = srcW;
  let minY = srcH;
  let maxX = 0;
  let maxY = 0;

  for (let y = 0; y < srcH; y++) {
    for (let x = 0; x < srcW; x++) {
      const idx = (y * srcW + x) * 4;
      const r = d[idx];
      const g = d[idx + 1];
      const b = d[idx + 2];
      let a = d[idx + 3];

      if (cornerIsMagenta && a > 0) {
        if (isMagenta(r, g, b)) {
          a = 0;
          d[idx + 3] = 0;
        } else if (r > 150 && b > 150 && g < 135 && r - g > 45 && b - g > 45) {
          // Soft anti-aliased fringe defringe
          d[idx + 3] = Math.round(a * 0.25);
          d[idx] = Math.min(r, g + 25);
          d[idx + 2] = Math.min(b, g + 25);
          a = d[idx + 3];
        }
      }

      if (a > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  if (maxX <= minX || maxY <= minY) {
    return { canvas: tmp, width: srcW, height: srcH };
  }

  const trimW = maxX - minX + 1;
  const trimH = maxY - minY + 1;
  const out = document.createElement('canvas');
  out.width = trimW;
  out.height = trimH;
  const octx = out.getContext('2d');
  if (octx) {
    octx.drawImage(tmp, minX, minY, trimW, trimH, 0, 0, trimW, trimH);
  }
  return { canvas: out, width: trimW, height: trimH };
}

export class AssetManager {
  private readonly mobSprites = new Map<string, SpriteAsset>();
  private readonly playerSprites = new Map<Archetype, SpriteAsset>();
  private readonly backdrops = new Map<string, HTMLImageElement>();
  private started = false;

  public preloadAll(): void {
    if (this.started) return;
    this.started = true;

    for (const id of MOB_SPRITE_IDS) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          this.mobSprites.set(id, processSpriteToTrimmedCanvas(img));
        } catch {
          // Fallback silently to procedural art if canvas tainted
        }
      };
      img.src = `./assets/mobs/${id}.jpg`;
    }

    for (const arch of PLAYER_ARCHETYPES) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          this.playerSprites.set(arch, processSpriteToTrimmedCanvas(img));
        } catch {
          // Fallback silently
        }
      };
      img.src = `./assets/players/${arch}.jpg`;
    }

    const loadedUrls = new Set<string>();
    for (const url of Object.values(BACKDROP_THEME_MAP)) {
      if (!url || loadedUrls.has(url)) continue;
      loadedUrls.add(url);
      const img = new Image();
      img.onload = () => {
        this.backdrops.set(url, img);
      };
      img.src = url;
    }
  }

  public getMobSprite(mobId: string): SpriteAsset | null {
    return this.mobSprites.get(mobId) ?? null;
  }

  public getPlayerSprite(archetype: Archetype): SpriteAsset | null {
    return this.playerSprites.get(archetype) ?? null;
  }

  public getBackdrop(theme: MapTheme): HTMLImageElement | null {
    const url = BACKDROP_THEME_MAP[theme];
    if (!url) return null;
    return this.backdrops.get(url) ?? null;
  }
}

export const assets = new AssetManager();
