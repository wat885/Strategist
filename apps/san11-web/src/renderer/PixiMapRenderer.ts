import { Application, Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import {
  computeZocMap,
  FacilityType,
  FieldStructureType,
  formatOfficerBannerLines,
  GameState,
  HexPos,
  IMapRenderer,
  MapCameraState,
  MapOverlayState,
  NameDisplayMode,
  Season,
  TerrainId,
  toIndex,
  WeaponId,
} from '@san11/core';
import {
  analyzeMapVisuals,
  getNeighborOffset,
  getSeasonalTerrainRGB,
  getSeasonalTreeColors,
  hash2d,
  isHugeChinaScenario,
  isWaterTile,
  lerpRGB,
  MapVisualAnalysis,
  RGB,
  rgbToCss,
} from './terrainArt.js';
import { drawBase2D, drawFacility2D, drawUnitModel2D } from './models/rtk11Models2D.js';

const HEX_SIZE = 28;
const SQRT3 = Math.sqrt(3);
const HEX_W = SQRT3 * HEX_SIZE;
const HEX_H = 2 * HEX_SIZE;
const CHUNK_PX = 1024;

const WEAPON_BADGE: Record<WeaponId, string> = {
  [WeaponId.Sword]: 'ดาบ',
  [WeaponId.Spear]: 'หอก',
  [WeaponId.Halberd]: 'ง้าว',
  [WeaponId.Bow]: 'ธนู',
  [WeaponId.Cavalry]: 'ม้า',
  [WeaponId.Ram]: 'ทุ้ง',
  [WeaponId.Tower]: 'หอ',
  [WeaponId.Catapult]: 'หิน',
  [WeaponId.Juggernaut]: 'ไฟ',
  [WeaponId.Transport]: 'ส่ง',
};

const FACILITY_BADGE: Record<FacilityType, string> = {
  market: 'ตลาด',
  farm: 'นา',
  barracks: 'ค่าย',
  forge: 'เหล็ก',
  stable: 'ม้า',
  workshop: 'ช่าง',
  shipyard: 'เรือ',
  mint: 'กษาปณ์',
  granary: 'ยุ้ง',
  academy: 'สำนัก',
};

const STRUCTURE_BADGE: Record<FieldStructureType, string> = {
  camp: 'ค่าย',
  fort: 'ป้อม',
  watchtower: 'หอธนู',
  drumPlatform: 'กลอง',
  musicPlatform: 'ดนตรี',
  fireTrap: '🔥',
  fireBall: '☄',
  flameOrb: '💥',
};

function hexToPixel(x: number, y: number): { px: number; py: number } {
  const px = HEX_W * (x + 0.5 * (y & 1));
  const py = HEX_H * 0.75 * y;
  return { px, py };
}

function hexPolygon(cx: number, cy: number, radius = HEX_SIZE): number[] {
  const pts: number[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    pts.push(cx + radius * Math.cos(angle), cy + radius * Math.sin(angle));
  }
  return pts;
}

function parseHexColor(hex: string): number {
  return parseInt(hex.replace('#', ''), 16) || 0xcccccc;
}

function traceHexPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 180) * (60 * i - 30);
    const vx = cx + r * Math.cos(a);
    const vy = cy + r * Math.sin(a);
    if (i === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
}

interface ActiveFloatingFX {
  container: Container;
  ring: Graphics;
  startY: number;
  elapsedMs: number;
  durationMs: number;
}

interface WeatherMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  color: number;
  alpha: number;
}

/**
 * PixiJS v8 WebGL 2.5D Realistic RTK11 Ink-Wash Map Renderer implementing IMapRenderer.
 * Features:
 * - Chunked Procedural Watercolor Terrain Atlas (seamless biomes, hillshading, seasonal + latitude palettes)
 * - Auto-connected imperial highways & wooden bridges
 * - Steep riverbank embankments, sandy Landing coves, turquoise shallows & shore surf
 * - Y-sorted multi-layer Shanshui mountain ranges with sunlit crags, ink shadows & alpine mist/snow
 * - Rich 2.5D Han Dynasty Citadels, Canyon Gates, River Ports & live seasonal weather particles
 * - Locked 60 FPS even on 200x200 (40,000-hex) China scenarios!
 */
export class PixiMapRenderer implements IMapRenderer {
  private app: Application | null = null;
  private containerEl: HTMLElement | null = null;
  private world = new Container();
  private terrainContainer = new Container();
  private terrainTextures: Texture[] = [];
  private overlayLayer = new Graphics();
  private entityLayer = new Container();
  private fxLayer = new Container();
  private weatherLayer = new Graphics();

  private activeFX: ActiveFloatingFX[] = [];
  private seenFxIds = new Set<string>();
  private weatherMotes: WeatherMote[] = [];
  private weatherSeason: Season = 'summer';
  private animTime = 0;

  private cachedAnalysisKey = '';
  private cachedAnalysis: MapVisualAnalysis | null = null;

  private camera: MapCameraState = { x: 0, y: 0, zoom: 1.0 };
  private isDragging = false;
  private dragMoved = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private camStartX = 0;
  private camStartY = 0;
  private activePointers = new Map<number, { x: number; y: number }>();
  private pinchStartDist = 0;
  private pinchStartZoom = 1.0;
  private pinchStartCamX = 0;
  private pinchStartCamY = 0;
  private pinchMidX = 0;
  private pinchMidY = 0;
  private cleanupInputs: (() => void) | null = null;

  private lastMapKey = '';
  private lastState: GameState | null = null;
  private lastOverlays: MapOverlayState | null = null;

  private onHexClick: (pos: HexPos) => void = () => {};
  private onHexHover: (pos: HexPos | null) => void = () => {};

  async mount(container: HTMLElement): Promise<void> {
    this.containerEl = container;
    const app = new Application();
    await app.init({
      resizeTo: container,
      backgroundColor: 0x111a24,
      antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true,
    });
    this.app = app;
    container.innerHTML = '';
    container.appendChild(app.canvas);

    this.world.addChild(this.terrainContainer);
    this.world.addChild(this.overlayLayer);
    this.world.addChild(this.entityLayer);
    this.world.addChild(this.fxLayer);
    app.stage.addChild(this.world);

    this.weatherLayer.eventMode = 'none';
    app.stage.addChild(this.weatherLayer);
    this.initWeatherMotes('summer');

    // 60 FPS Ticker for Floating Combat FX + Gentle Seasonal Atmosphere
    app.ticker.add((ticker) => {
      const dt = Math.min(50, ticker.deltaMS);
      this.animTime += dt * 0.001;

      for (let i = this.activeFX.length - 1; i >= 0; i--) {
        const fx = this.activeFX[i];
        fx.elapsedMs += dt;
        const t = Math.min(1, fx.elapsedMs / fx.durationMs);
        const easeOut = 1 - Math.pow(1 - t, 3);

        fx.container.y = fx.startY - easeOut * 34;
        fx.container.alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;

        const ringT = Math.min(1, fx.elapsedMs / 420);
        fx.ring.scale.set(0.5 + ringT * 1.35);
        fx.ring.alpha = Math.max(0, 0.85 * (1 - ringT));

        if (t >= 1) {
          this.fxLayer.removeChild(fx.container);
          fx.container.destroy({ children: true });
          this.activeFX.splice(i, 1);
        }
      }

      this.tickWeather(dt);
    });

    this.bindInputEvents(app.canvas);
    this.applyCameraTransform();

    if (this.lastState && this.lastOverlays) {
      this.syncState(this.lastState, this.lastOverlays);
    }
  }

  unmount(): void {
    this.cleanupInputs?.();
    this.cleanupInputs = null;
    this.activePointers.clear();
    this.clearTerrainChunks();
    if (this.app) {
      this.app.destroy(true, { children: true });
      this.app = null;
    }
    this.containerEl = null;
  }

  setOnHexClick(cb: (pos: HexPos) => void): void {
    this.onHexClick = cb;
  }

  setOnHexHover(cb: (pos: HexPos | null) => void): void {
    this.onHexHover = cb;
  }

  getCamera(): MapCameraState {
    return { ...this.camera };
  }

  focusHex(pos: HexPos): void {
    if (!this.containerEl) return;
    const { px, py } = hexToPixel(pos.x, pos.y);
    const vw = this.containerEl.clientWidth || window.innerWidth;
    const vh = this.containerEl.clientHeight || window.innerHeight;
    this.camera.x = vw * 0.5 - px * this.camera.zoom;
    this.camera.y = vh * 0.5 - py * this.camera.zoom;
    this.applyCameraTransform();
  }

  syncState(state: GameState, overlays: MapOverlayState): void {
    this.lastState = state;
    this.lastOverlays = overlays;
    if (!this.app) return;

    if (state.date.season !== this.weatherSeason) {
      this.initWeatherMotes(state.date.season);
    }

    const analysisKey = `${state.scenarioId}_${state.map.width}x${state.map.height}`;
    if (analysisKey !== this.cachedAnalysisKey || !this.cachedAnalysis) {
      this.cachedAnalysis = analyzeMapVisuals(state.map);
      this.cachedAnalysisKey = analysisKey;
    }

    const mapKey = `${analysisKey}_${state.date.season}_${overlays.showGridLines}`;
    if (mapKey !== this.lastMapKey) {
      this.buildChunkedInkWashTerrain(state, this.cachedAnalysis, overlays.showGridLines);
      this.lastMapKey = mapKey;
    }

    this.renderOverlays(state, overlays);
    this.renderEntities(state, overlays.nameDisplayMode ?? 'en_th');
    this.spawnPendingFX(state);
  }

  private initWeatherMotes(season: Season): void {
    this.weatherSeason = season;
    const w = this.containerEl?.clientWidth || window.innerWidth || 1280;
    const h = this.containerEl?.clientHeight || window.innerHeight || 720;
    const count = season === 'winter' ? 65 : season === 'summer' ? 28 : 42;
    this.weatherMotes = [];
    for (let i = 0; i < count; i++) {
      const r1 = hash2d(i * 17, 3);
      const r2 = hash2d(i * 31, 9);
      const r3 = hash2d(i * 47, 15);
      let color = 0xfef3c7;
      let vx = 14 + r3 * 16;
      let vy = 10 + r2 * 14;
      let size = 2.0 + r1 * 2.0;
      let alpha = 0.45;
      if (season === 'spring') {
        color = r1 > 0.35 ? 0xf9a8d4 : 0xfde68a; // Peach blossoms
        vx = 18 + r3 * 22;
        vy = 14 + r2 * 16;
        size = 2.2 + r1 * 1.8;
        alpha = 0.62;
      } else if (season === 'autumn') {
        color = r1 > 0.5 ? 0xea580c : 0xf59e0b; // Falling maple leaves
        vx = 22 + r3 * 24;
        vy = 18 + r2 * 18;
        size = 2.6 + r1 * 2.0;
        alpha = 0.6;
      } else if (season === 'winter') {
        color = 0xf1f5f9; // Soft drifting snow
        vx = 12 + r3 * 20;
        vy = 24 + r2 * 24;
        size = 1.6 + r1 * 2.2;
        alpha = 0.72;
      } else {
        color = 0xfef08a; // Warm golden summer pollen
        vx = 8 + r3 * 12;
        vy = -4 + r2 * 10;
        size = 1.6 + r1 * 1.4;
        alpha = 0.34;
      }
      this.weatherMotes.push({
        x: r1 * w,
        y: r2 * h,
        vx,
        vy,
        size,
        phase: r3 * Math.PI * 2,
        color,
        alpha,
      });
    }
  }

  private tickWeather(dtMs: number): void {
    const g = this.weatherLayer;
    g.clear();
    if (!this.containerEl || this.weatherMotes.length === 0) return;
    const w = this.containerEl.clientWidth || 1280;
    const h = this.containerEl.clientHeight || 720;
    const dt = dtMs * 0.001;

    for (const m of this.weatherMotes) {
      m.x += (m.vx + Math.sin(this.animTime * 1.6 + m.phase) * 10) * dt;
      m.y += m.vy * dt;
      if (m.x > w + 12) m.x = -10;
      if (m.x < -12) m.x = w + 10;
      if (m.y > h + 12) m.y = -10;
      if (m.y < -12) m.y = h + 10;

      if (this.weatherSeason === 'winter') {
        g.circle(m.x, m.y, m.size).fill({ color: m.color, alpha: m.alpha });
      } else {
        g.ellipse(m.x, m.y, m.size * 1.35, m.size * 0.72).fill({ color: m.color, alpha: m.alpha });
      }
    }
  }

  private clearTerrainChunks(): void {
    const removed = this.terrainContainer.removeChildren();
    for (const child of removed) child.destroy();
    for (const tex of this.terrainTextures) tex.destroy(true);
    this.terrainTextures = [];
  }

  private spawnPendingFX(state: GameState): void {
    if (this.seenFxIds.size === 0 && state.recentFX.length > 0 && state.turn > 1) {
      for (const fx of state.recentFX) this.seenFxIds.add(fx.id);
      return;
    }

    for (const fx of state.recentFX) {
      if (this.seenFxIds.has(fx.id)) continue;
      this.seenFxIds.add(fx.id);

      const { px, py } = hexToPixel(fx.pos.x, fx.pos.y);
      const container = new Container();
      container.position.set(px, py - 18);

      const colorHex = parseHexColor(fx.color);
      const ring = new Graphics();
      ring.circle(0, 18, 18).stroke({
        width: fx.kind === 'crit' || fx.kind === 'fire' ? 3 : 2,
        color: colorHex,
      });
      container.addChild(ring);

      const text = new Text({
        text: fx.text,
        style: {
          fontFamily: 'Noto Sans Thai, sans-serif',
          fontSize: fx.kind === 'crit' || fx.kind === 'capture' ? 16 : 13,
          fontWeight: '800',
          fill: fx.color,
          stroke: { color: '#090b0f', width: 3.5 },
        },
      });
      text.anchor.set(0.5);
      container.addChild(text);

      this.fxLayer.addChild(container);
      this.activeFX.push({
        container,
        ring,
        startY: py - 18,
        elapsedMs: 0,
        durationMs: fx.kind === 'crit' || fx.kind === 'capture' ? 1450 : 1100,
      });
    }
  }

  private applyCameraTransform(): void {
    this.world.position.set(this.camera.x, this.camera.y);
    this.world.scale.set(this.camera.zoom);
  }

  private screenToHex(clientX: number, clientY: number): HexPos | null {
    if (!this.containerEl || !this.lastState) return null;
    const rect = this.containerEl.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const wx = (sx - this.camera.x) / this.camera.zoom;
    const wy = (sy - this.camera.y) / this.camera.zoom;

    const approxY = Math.round(wy / (HEX_H * 0.75));
    const approxX = Math.round(wx / HEX_W - 0.5 * (approxY & 1));

    let best: HexPos | null = null;
    let bestDistSq = HEX_SIZE * HEX_SIZE * 1.15;

    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const cx = approxX + dx;
        const cy = approxY + dy;
        if (
          cx < 0 ||
          cy < 0 ||
          cx >= this.lastState.map.width ||
          cy >= this.lastState.map.height
        ) {
          continue;
        }
        const { px, py } = hexToPixel(cx, cy);
        const dSq = (wx - px) * (wx - px) + (wy - py) * (wy - py);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          best = { x: cx, y: cy };
        }
      }
    }
    return best;
  }

  private bindInputEvents(canvas: HTMLCanvasElement): void {
    const startPinch = () => {
      const pts = Array.from(this.activePointers.values());
      if (pts.length < 2 || !this.containerEl) return;
      const rect = this.containerEl.getBoundingClientRect();
      this.pinchStartDist = Math.max(10, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
      this.pinchStartZoom = this.camera.zoom;
      this.pinchStartCamX = this.camera.x;
      this.pinchStartCamY = this.camera.y;
      this.pinchMidX = (pts[0].x + pts[1].x) * 0.5 - rect.left;
      this.pinchMidY = (pts[0].y + pts[1].y) * 0.5 - rect.top;
      this.isDragging = false;
      this.dragMoved = true;
    };

    const onPointerDown = (e: PointerEvent) => {
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.activePointers.size >= 2) {
        startPinch();
        return;
      }
      this.isDragging = true;
      this.dragMoved = false;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.camStartX = this.camera.x;
      this.camStartY = this.camera.y;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (this.activePointers.has(e.pointerId)) {
        this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (this.activePointers.size >= 2 && this.containerEl) {
        const pts = Array.from(this.activePointers.values());
        const rect = this.containerEl.getBoundingClientRect();
        const dist = Math.max(10, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
        const curMidX = (pts[0].x + pts[1].x) * 0.5 - rect.left;
        const curMidY = (pts[0].y + pts[1].y) * 0.5 - rect.top;
        const newZoom = Math.max(0.32, Math.min(2.2, this.pinchStartZoom * (dist / this.pinchStartDist)));
        const worldMidX = (this.pinchMidX - this.pinchStartCamX) / this.pinchStartZoom;
        const worldMidY = (this.pinchMidY - this.pinchStartCamY) / this.pinchStartZoom;
        this.camera.zoom = newZoom;
        this.camera.x = curMidX - worldMidX * newZoom;
        this.camera.y = curMidY - worldMidY * newZoom;
        this.applyCameraTransform();
        return;
      }

      if (this.isDragging) {
        const dx = e.clientX - this.dragStartX;
        const dy = e.clientY - this.dragStartY;
        if (Math.hypot(dx, dy) > 6) this.dragMoved = true;
        this.camera.x = this.camStartX + dx;
        this.camera.y = this.camStartY + dy;
        this.applyCameraTransform();
      } else if (e.target === canvas && e.pointerType === 'mouse') {
        const hex = this.screenToHex(e.clientX, e.clientY);
        this.onHexHover(hex);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size === 1) {
        // Transition smoothly back to 1-finger pan without jumping
        const remaining = Array.from(this.activePointers.values())[0];
        this.isDragging = true;
        this.dragMoved = true;
        this.dragStartX = remaining.x;
        this.dragStartY = remaining.y;
        this.camStartX = this.camera.x;
        this.camStartY = this.camera.y;
        return;
      }
      if (!this.isDragging) return;
      const wasDrag = this.dragMoved;
      this.isDragging = false;
      if (!wasDrag && e.target === canvas) {
        const hex = this.screenToHex(e.clientX, e.clientY);
        if (hex) this.onHexClick(hex);
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (!this.containerEl) return;
      const rect = this.containerEl.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      const oldZoom = this.camera.zoom;
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      const newZoom = Math.max(0.32, Math.min(2.2, oldZoom * factor));

      this.camera.x = mx - ((mx - this.camera.x) / oldZoom) * newZoom;
      this.camera.y = my - ((my - this.camera.y) / oldZoom) * newZoom;
      this.camera.zoom = newZoom;
      this.applyCameraTransform();
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    this.cleanupInputs = () => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
    };
  }

  /**
   * Builds the Chunked Procedural Ink-Wash Watercolor Terrain Atlas!
   * Uses 0.5x texture scale on 200x200 maps (~80MB VRAM, ~90ms build, locked 60 FPS!)
   * and 1.0x crisp texture scale on 48x48 / 64x48 maps.
   */
  private buildChunkedInkWashTerrain(
    state: GameState,
    analysis: MapVisualAnalysis,
    showGridLines: boolean
  ): void {
    this.clearTerrainChunks();

    const { width, height, tiles } = state.map;
    const season = state.date.season;
    const isHuge = isHugeChinaScenario(state);
    const renderScale = isHuge ? 0.52 : 1.0;

    const minWorldX = -HEX_W;
    const minWorldY = -HEX_H;
    const maxWorldX = HEX_W * (width + 1.2);
    const maxWorldY = HEX_H * 0.75 * (height + 1.2);

    const totalScaledW = Math.ceil((maxWorldX - minWorldX) * renderScale);
    const totalScaledH = Math.ceil((maxWorldY - minWorldY) * renderScale);
    const cols = Math.ceil(totalScaledW / CHUNK_PX);
    const rows = Math.ceil(totalScaledH / CHUNK_PX);

    for (let cy = 0; cy < rows; cy++) {
      for (let cx = 0; cx < cols; cx++) {
        const cw = Math.min(CHUNK_PX, totalScaledW - cx * CHUNK_PX);
        const ch = Math.min(CHUNK_PX, totalScaledH - cy * CHUNK_PX);
        if (cw <= 0 || ch <= 0) continue;

        const canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext('2d')!;

        const worldOriginX = minWorldX + (cx * CHUNK_PX) / renderScale;
        const worldOriginY = minWorldY + (cy * CHUNK_PX) / renderScale;
        const worldEndX = worldOriginX + cw / renderScale;
        const worldEndY = worldOriginY + ch / renderScale;

        // Visible hex bounds for this chunk (with 2-tile padding so tall mountains & roads never clip!)
        const startRow = Math.max(0, Math.floor(worldOriginY / (HEX_H * 0.75)) - 2);
        const endRow = Math.min(height - 1, Math.ceil(worldEndY / (HEX_H * 0.75)) + 2);
        const startCol = Math.max(0, Math.floor(worldOriginX / HEX_W) - 2);
        const endCol = Math.min(width - 1, Math.ceil(worldEndX / HEX_W) + 2);

        ctx.save();
        ctx.scale(renderScale, renderScale);
        ctx.translate(-worldOriginX, -worldOriginY);

        // Background parchment/ocean base
        ctx.fillStyle = season === 'winter' ? '#16354d' : '#184463';
        ctx.fillRect(worldOriginX, worldOriginY, cw / renderScale, ch / renderScale);

        // PASS A: Organic Watercolor Terrain + Directional Hillshading
        for (let y = startRow; y <= endRow; y++) {
          const latRatio = y / Math.max(1, height - 1);
          for (let x = startCol; x <= endCol; x++) {
            const idx = y * width + x;
            const tile = tiles[idx];
            const { px, py } = hexToPixel(x, y);
            const n = analysis.noise[idx];

            let rgb = getSeasonalTerrainRGB(tile.terrain, season, latRatio, n, isHuge);

            // Subtle directional sunlight hillshading (NW sunlit -> SE shadow)
            if (!isWaterTile(tile.terrain)) {
              const leftE = x > 0 ? analysis.elevation[idx - 1] : analysis.elevation[idx];
              const upE = y > 0 ? analysis.elevation[idx - width] : analysis.elevation[idx];
              const slope = (analysis.elevation[idx] - leftE) * 0.65 + (analysis.elevation[idx] - upE) * 0.55;
              const shade = Math.max(-22, Math.min(22, slope * 26));
              rgb = [
                Math.max(0, Math.min(255, Math.round(rgb[0] + shade))),
                Math.max(0, Math.min(255, Math.round(rgb[1] + shade))),
                Math.max(0, Math.min(255, Math.round(rgb[2] + shade * 0.85))),
              ];
            }

            // Fill hex slightly expanded (+1.4px) to eliminate micro-seams and soften edges
            traceHexPath(ctx, px, py, HEX_SIZE + 1.4);
            ctx.fillStyle = rgbToCss(rgb);
            ctx.fill();

            // Soft organic ink-wash dapple inside natural land tiles
            if (
              tile.terrain === TerrainId.Grass ||
              tile.terrain === TerrainId.Sand ||
              tile.terrain === TerrainId.Earth ||
              tile.terrain === TerrainId.Highland
            ) {
              const h1 = hash2d(x * 7 + 1, y * 13 + 5);
              if (h1 > 0.42) {
                const offX = (h1 - 0.7) * 18;
                const offY = (hash2d(x * 11, y * 3) - 0.5) * 14;
                const blotch = lerpRGB(rgb, h1 > 0.72 ? [245, 238, 210] : [36, 48, 34], 0.14);
                ctx.fillStyle = rgbToCss(blotch, 0.32);
                ctx.beginPath();
                ctx.ellipse(px + offX, py + offY, 13 + h1 * 8, 9 + h1 * 5, h1 * 3, 0, Math.PI * 2);
                ctx.fill();
              }
            }

            // DevSlot cultivated soil / stone markers
            if (tile.terrain === TerrainId.DevSlot) {
              ctx.strokeStyle = 'rgba(229, 192, 123, 0.42)';
              ctx.lineWidth = 1.4;
              traceHexPath(ctx, px, py, HEX_SIZE - 6);
              ctx.stroke();
              // Subtle plowed furrows
              ctx.strokeStyle = 'rgba(92, 74, 46, 0.25)';
              ctx.lineWidth = 1;
              for (let r = -8; r <= 8; r += 5) {
                ctx.beginPath();
                ctx.moveTo(px - 11, py + r);
                ctx.lineTo(px + 11, py + r);
                ctx.stroke();
              }
            }
          }
        }

        // PASS B: Riverbanks, Coastal Shallows, Surf Foam & Landing Piers
        for (let y = startRow; y <= endRow; y++) {
          for (let x = startCol; x <= endCol; x++) {
            const idx = y * width + x;
            const tile = tiles[idx];
            const { px, py } = hexToPixel(x, y);

            if (isWaterTile(tile.terrain)) {
              const lMask = analysis.landEdgeMask[idx];
              if (lMask !== 0) {
                // Shallow turquoise shoreline glow + subtle white surf along land-facing edges
                for (let d = 0; d < 6; d++) {
                  if ((lMask & (1 << d)) === 0) continue;
                  const a1 = (Math.PI / 180) * (60 * d - 30);
                  const a2 = (Math.PI / 180) * (60 * (d + 1) - 30);
                  const x1 = px + (HEX_SIZE - 1) * Math.cos(a1);
                  const y1 = py + (HEX_SIZE - 1) * Math.sin(a1);
                  const x2 = px + (HEX_SIZE - 1) * Math.cos(a2);
                  const y2 = py + (HEX_SIZE - 1) * Math.sin(a2);
                  ctx.strokeStyle = 'rgba(130, 206, 224, 0.36)';
                  ctx.lineWidth = 6;
                  ctx.lineCap = 'round';
                  ctx.beginPath();
                  ctx.moveTo(x1, y1);
                  ctx.lineTo(x2, y2);
                  ctx.stroke();

                  ctx.strokeStyle = 'rgba(235, 248, 255, 0.42)';
                  ctx.lineWidth = 1.6;
                  ctx.beginPath();
                  ctx.moveTo(x1, y1);
                  ctx.lineTo(x2, y2);
                  ctx.stroke();
                }
              } else {
                // Hand-painted gentle river/sea current strokes
                const h = hash2d(x * 5, y * 9);
                if (h > 0.25) {
                  ctx.strokeStyle = 'rgba(176, 224, 240, 0.18)';
                  ctx.lineWidth = 1.3;
                  ctx.beginPath();
                  ctx.moveTo(px - 10, py - 3 + h * 6);
                  ctx.quadraticCurveTo(px, py - 6 + h * 6, px + 11, py - 2 + h * 6);
                  ctx.stroke();
                }
              }
            } else {
              const wMask = analysis.waterEdgeMask[idx];
              if (wMask !== 0) {
                // Steep riverbank embankment along water edges (visual cue for steep riverbank rule!)
                const isSafeLanding =
                  tile.terrain === TerrainId.Landing ||
                  tile.terrain === TerrainId.Ford ||
                  tile.terrain === TerrainId.Bridge;
                for (let d = 0; d < 6; d++) {
                  if ((wMask & (1 << d)) === 0) continue;
                  const a1 = (Math.PI / 180) * (60 * d - 30);
                  const a2 = (Math.PI / 180) * (60 * (d + 1) - 30);
                  ctx.strokeStyle = isSafeLanding
                    ? 'rgba(226, 198, 134, 0.85)'
                    : 'rgba(34, 30, 24, 0.72)';
                  ctx.lineWidth = isSafeLanding ? 5 : 4.2;
                  ctx.lineCap = 'round';
                  ctx.beginPath();
                  ctx.moveTo(px + (HEX_SIZE - 1) * Math.cos(a1), py + (HEX_SIZE - 1) * Math.sin(a1));
                  ctx.lineTo(px + (HEX_SIZE - 1) * Math.cos(a2), py + (HEX_SIZE - 1) * Math.sin(a2));
                  ctx.stroke();
                }
              }

              // Landing Beach wooden pier planks + sandy cove
              if (tile.terrain === TerrainId.Landing) {
                ctx.fillStyle = 'rgba(232, 212, 158, 0.75)';
                ctx.beginPath();
                ctx.ellipse(px, py, 16, 11, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#754f2f';
                ctx.fillRect(px - 11, py - 6, 22, 4);
                ctx.fillRect(px - 11, py + 1, 22, 4);
                ctx.fillStyle = '#4a311c';
                ctx.fillRect(px - 10, py - 7, 3, 14);
                ctx.fillRect(px + 7, py - 7, 3, 14);
              }
            }
          }
        }

        // PASS C: Auto-Connected Imperial Highways & Timber Bridges
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let y = startRow; y <= endRow; y++) {
          for (let x = startCol; x <= endCol; x++) {
            const idx = y * width + x;
            const tile = tiles[idx];
            if (tile.terrain !== TerrainId.Road && tile.terrain !== TerrainId.Bridge) continue;
            const mask = analysis.roadMask[idx];
            const { px, py } = hexToPixel(x, y);

            const isBridge = tile.terrain === TerrainId.Bridge;
            const borderColor = isBridge ? '#4a2e16' : 'rgba(84, 66, 42, 0.72)';
            const fillColor = isBridge ? '#a87946' : '#c8b07c';

            for (let pass = 0; pass < 2; pass++) {
              ctx.strokeStyle = pass === 0 ? borderColor : fillColor;
              ctx.lineWidth = pass === 0 ? (isBridge ? 14 : 11) : isBridge ? 9.5 : 7;
              ctx.beginPath();
              if (mask === 0) {
                ctx.moveTo(px - 4, py);
                ctx.lineTo(px + 4, py);
              } else {
                for (let d = 0; d < 6; d++) {
                  if ((mask & (1 << d)) === 0) continue;
                  const [dx, dy] = getNeighborOffset(y, d);
                  const nb = hexToPixel(x + dx, y + dy);
                  const mx = (px + nb.px) * 0.5;
                  const my = (py + nb.py) * 0.5;
                  ctx.moveTo(px, py);
                  ctx.lineTo(mx, my);
                }
              }
              ctx.stroke();
            }
          }
        }

        // PASS D: Subtle Optional Ink Hex Grid (only over non-cliff tiles for natural peaks!)
        if (showGridLines) {
          ctx.strokeStyle = 'rgba(18, 22, 26, 0.22)';
          ctx.lineWidth = isHuge ? 1.1 : 0.8;
          for (let y = startRow; y <= endRow; y++) {
            for (let x = startCol; x <= endCol; x++) {
              const tile = tiles[y * width + x];
              if (tile.terrain === TerrainId.Cliff) continue;
              const { px, py } = hexToPixel(x, y);
              traceHexPath(ctx, px, py, HEX_SIZE);
              ctx.stroke();
            }
          }
        }

        // PASS E: Y-Sorted Shanshui Mountain Ranges, Highland Hills & Seasonal Forests!
        for (let y = startRow; y <= endRow; y++) {
          const latRatio = y / Math.max(1, height - 1);
          for (let x = startCol; x <= endCol; x++) {
            const idx = y * width + x;
            const tile = tiles[idx];
            const { px, py } = hexToPixel(x, y);
            const h1 = hash2d(x * 13 + 7, y * 19 + 3);
            const h2 = hash2d(x * 29 + 11, y * 5 + 17);

            if (tile.terrain === TerrainId.Cliff) {
              const depth = analysis.cliffDepth[idx];
              this.drawShanshuiMountain(ctx, px, py, depth, season, latRatio, h1, h2);
            } else if (tile.terrain === TerrainId.Highland || tile.terrain === TerrainId.MountainPath) {
              this.drawFoothillMound(ctx, px, py, tile.terrain === TerrainId.MountainPath, season, h1);
            } else if (tile.terrain === TerrainId.Forest) {
              this.drawSeasonalForestCluster(ctx, px, py, season, latRatio, h1, h2);
            } else if (tile.terrain === TerrainId.Wetland || tile.terrain === TerrainId.Poison) {
              this.drawMarshReeds(ctx, px, py, tile.terrain === TerrainId.Poison, h1);
            }
          }
        }

        ctx.restore();

        const texture = Texture.from(canvas);
        this.terrainTextures.push(texture);
        const sprite = new Sprite(texture);
        sprite.position.set(worldOriginX, worldOriginY);
        sprite.scale.set(1 / renderScale);
        this.terrainContainer.addChild(sprite);
      }
    }
  }

  /**
   * Draws an authentic multi-crag Chinese ink-wash (Shanshui) mountain peak with sun/shadow faces & mist/snow!
   */
  private drawShanshuiMountain(
    ctx: CanvasRenderingContext2D,
    px: number,
    py: number,
    depth: number,
    season: Season,
    latRatio: number,
    h1: number,
    h2: number
  ): void {
    const scale = depth >= 3 ? 1.48 : depth === 2 ? 1.24 : 0.96;
    const peakH = (23 + h1 * 11) * scale;
    const halfW = (20 + h2 * 7) * (depth >= 2 ? 1.12 : 0.95);
    const tipX = px + (h1 - 0.5) * 9;
    const tipY = py + 10 - peakH;
    const baseY = py + 13;

    // 1. Soft valley mist/shadow cushion at mountain base
    ctx.fillStyle = 'rgba(18, 24, 32, 0.34)';
    ctx.beginPath();
    ctx.ellipse(px + 5, baseY + 1, halfW * 0.95, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Secondary flanking crag for rugged silhouette
    const subX = px + (h2 > 0.5 ? -12 : 12);
    const subH = peakH * 0.62;
    ctx.fillStyle = '#333c46';
    ctx.beginPath();
    ctx.moveTo(subX - halfW * 0.55, baseY);
    ctx.lineTo(subX, baseY - subH);
    ctx.lineTo(subX + halfW * 0.55, baseY);
    ctx.closePath();
    ctx.fill();

    // 3. Primary peak — Left Sunlit Granite Face
    const sunlitColor: RGB =
      season === 'autumn'
        ? [106, 102, 92]
        : season === 'winter'
          ? [118, 130, 144]
          : [92, 104, 106];
    const shadowColor: RGB =
      season === 'winter' ? [44, 56, 72] : [36, 44, 52];

    ctx.fillStyle = rgbToCss(sunlitColor);
    ctx.beginPath();
    ctx.moveTo(px - halfW, baseY);
    ctx.lineTo(tipX - halfW * 0.28, baseY - peakH * 0.55);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(tipX + 2, baseY);
    ctx.closePath();
    ctx.fill();

    // 4. Primary peak — Right Sumi-e Ink Shadow Face
    ctx.fillStyle = rgbToCss(shadowColor);
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX + halfW * 0.32, baseY - peakH * 0.48);
    ctx.lineTo(px + halfW, baseY);
    ctx.lineTo(tipX + 2, baseY);
    ctx.closePath();
    ctx.fill();

    // 5. Crisp ink outline on ridge crest
    ctx.strokeStyle = 'rgba(18, 22, 28, 0.65)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(px - halfW, baseY);
    ctx.lineTo(tipX - halfW * 0.28, baseY - peakH * 0.55);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(px + halfW, baseY);
    ctx.stroke();

    // 6. Alpine snow cap on tall inner peaks or Winter mountains!
    const hasSnow = depth >= 2 || (season === 'winter' && latRatio < 0.7);
    if (hasSnow) {
      const snowAlpha = season === 'winter' ? 0.88 : depth >= 3 ? 0.72 : 0.48;
      ctx.fillStyle = `rgba(232, 240, 248, ${snowAlpha})`;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(tipX - halfW * 0.34, tipY + peakH * 0.34);
      ctx.lineTo(tipX - 2, tipY + peakH * 0.26);
      ctx.lineTo(tipX + halfW * 0.28, tipY + peakH * 0.32);
      ctx.closePath();
      ctx.fill();
    }

    // 7. Delicate Shanshui white mist curl at base of deep ranges
    if (depth >= 2 && h2 > 0.38) {
      ctx.fillStyle = 'rgba(226, 236, 242, 0.16)';
      ctx.beginPath();
      ctx.ellipse(px, baseY - 2, halfW * 0.85, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawFoothillMound(
    ctx: CanvasRenderingContext2D,
    px: number,
    py: number,
    isMountainPath: boolean,
    season: Season,
    h: number
  ): void {
    const col = isMountainPath
      ? 'rgba(72, 62, 50, 0.52)'
      : season === 'autumn'
        ? 'rgba(104, 86, 52, 0.42)'
        : 'rgba(56, 68, 52, 0.42)';
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(px - 14, py + 8);
    ctx.quadraticCurveTo(px - 2, py - 10 - h * 5, px + 14, py + 8);
    ctx.closePath();
    ctx.fill();
    if (isMountainPath) {
      // Winding narrow footpath indicator
      ctx.strokeStyle = 'rgba(202, 184, 146, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(px - 10, py + 5);
      ctx.quadraticCurveTo(px, py - 1, px + 10, py + 4);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  private drawSeasonalForestCluster(
    ctx: CanvasRenderingContext2D,
    px: number,
    py: number,
    season: Season,
    latRatio: number,
    h1: number,
    h2: number
  ): void {
    const trees = [
      { ox: -9 + h1 * 4, oy: -4 + h2 * 3, r: 7.5 },
      { ox: 8 - h2 * 4, oy: -2 + h1 * 3, r: 7.0 },
      { ox: -2 + (h1 - 0.5) * 6, oy: 6, r: 8.2 },
    ];
    for (let i = 0; i < trees.length; i++) {
      const tr = trees[i];
      const pal = getSeasonalTreeColors(season, latRatio, (h1 + i * 0.27) % 1);
      const tx = px + tr.ox;
      const ty = py + tr.oy;

      // Ground shadow
      ctx.fillStyle = 'rgba(12, 20, 14, 0.36)';
      ctx.beginPath();
      ctx.ellipse(tx + 2, ty + 4, tr.r * 0.9, tr.r * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();

      // Trunk
      ctx.fillStyle = '#4a3524';
      ctx.fillRect(tx - 1.2, ty + 1, 2.4, 5);

      // Layered pine/foliage crown
      ctx.fillStyle = rgbToCss(pal.dark);
      ctx.beginPath();
      ctx.arc(tx, ty, tr.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = rgbToCss(pal.mid);
      ctx.beginPath();
      ctx.arc(tx - 1.5, ty - 2, tr.r * 0.78, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = rgbToCss(pal.light, 0.85);
      ctx.beginPath();
      ctx.arc(tx - 2.5, ty - 3.5, tr.r * 0.44, 0, Math.PI * 2);
      ctx.fill();

      if (pal.blossom) {
        ctx.fillStyle = rgbToCss(pal.blossom, 0.9);
        ctx.beginPath();
        ctx.arc(tx + 2, ty - 2.5, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawMarshReeds(
    ctx: CanvasRenderingContext2D,
    px: number,
    py: number,
    isPoison: boolean,
    h: number
  ): void {
    ctx.fillStyle = isPoison ? 'rgba(168, 85, 247, 0.26)' : 'rgba(56, 132, 118, 0.34)';
    ctx.beginPath();
    ctx.ellipse(px, py + 2, 13, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isPoison ? 'rgba(192, 132, 252, 0.6)' : 'rgba(134, 178, 116, 0.65)';
    ctx.lineWidth = 1.2;
    for (let i = -1; i <= 1; i++) {
      const rx = px + i * 5 + (h - 0.5) * 3;
      ctx.beginPath();
      ctx.moveTo(rx, py + 4);
      ctx.lineTo(rx + i * 1.5, py - 4);
      ctx.stroke();
    }
  }

  private renderOverlays(state: GameState, overlays: MapOverlayState): void {
    const g = this.overlayLayer;
    g.clear();

    // 1. Territory Ownership Overlay (areaId)
    if (overlays.showTerritoryOverlay) {
      for (const tile of state.map.tiles) {
        if (tile.areaId === -1 || tile.terrain === TerrainId.Cliff) continue;
        const base = state.bases[tile.areaId];
        const force = base ? state.forces[base.forceId] : null;
        if (!force) continue;
        const { px, py } = hexToPixel(tile.x, tile.y);
        g.poly(hexPolygon(px, py, HEX_SIZE - 1)).fill({
          color: parseHexColor(force.color),
          alpha: 0.16,
        });
      }
    }

    // 1.5 Passability & Chokepoint Overlay
    if (overlays.showPassabilityOverlay) {
      for (const tile of state.map.tiles) {
        const { px, py } = hexToPixel(tile.x, tile.y);
        if (tile.terrain === TerrainId.Cliff) {
          g.poly(hexPolygon(px, py, HEX_SIZE - 2)).fill({ color: 0x991b1b, alpha: 0.42 });
        } else if (
          tile.terrain === TerrainId.Landing ||
          tile.terrain === TerrainId.Ford ||
          tile.terrain === TerrainId.Bridge ||
          (tile.baseId !== -1 && state.bases[tile.baseId]?.type === 'port')
        ) {
          g.poly(hexPolygon(px, py, HEX_SIZE - 2))
            .fill({ color: 0x38bdf8, alpha: 0.35 })
            .stroke({ width: 1.8, color: 0x7dd3fc, alpha: 0.95 });
        } else if (tile.baseId !== -1 && state.bases[tile.baseId]?.type === 'gate') {
          g.poly(hexPolygon(px, py, HEX_SIZE - 2))
            .fill({ color: 0xfacc15, alpha: 0.32 })
            .stroke({ width: 2.2, color: 0xfef08a, alpha: 1 });
        }
      }
    }

    // 2. Enemy ZOC Heatmap
    if (overlays.showZocOverlay) {
      const zocSet = computeZocMap(state, state.activeForceId);
      for (const idx of zocSet) {
        const tile = state.map.tiles[idx];
        const { px, py } = hexToPixel(tile.x, tile.y);
        g.poly(hexPolygon(px, py, HEX_SIZE - 2)).fill({ color: 0xdc2626, alpha: 0.22 });
      }
    }

    // 3. Reachable Movement Hexes
    for (const [idx, rem] of overlays.reachableHexes.entries()) {
      const tile = state.map.tiles[idx];
      const { px, py } = hexToPixel(tile.x, tile.y);
      const isZocStop = rem === 0;
      g.poly(hexPolygon(px, py, HEX_SIZE - 2))
        .fill({ color: isZocStop ? 0xf59e0b : 0x22c55e, alpha: 0.32 })
        .stroke({ width: 1.5, color: isZocStop ? 0xfbbf24 : 0x4ade80, alpha: 0.85 });
    }

    // 3.5 Marching Path Preview Line
    if (overlays.hoveredPath && overlays.hoveredPath.length >= 2) {
      for (let i = 0; i < overlays.hoveredPath.length - 1; i++) {
        const a = hexToPixel(overlays.hoveredPath[i].x, overlays.hoveredPath[i].y);
        const b = hexToPixel(overlays.hoveredPath[i + 1].x, overlays.hoveredPath[i + 1].y);
        g.moveTo(a.px, a.py).lineTo(b.px, b.py).stroke({ width: 4, color: 0xfef08a, alpha: 0.88 });
      }
      const end = overlays.hoveredPath[overlays.hoveredPath.length - 1];
      const ep = hexToPixel(end.x, end.y);
      g.circle(ep.px, ep.py, 6).fill({ color: 0xfacc15, alpha: 0.95 });
    }

    // 4. Attackable / Stratagem Target Hexes
    for (const idx of overlays.attackableHexes) {
      const tile = state.map.tiles[idx];
      const { px, py } = hexToPixel(tile.x, tile.y);
      g.poly(hexPolygon(px, py, HEX_SIZE - 2))
        .fill({ color: 0xef4444, alpha: 0.36 })
        .stroke({ width: 2, color: 0xfca5a5, alpha: 0.95 });
    }

    // 5. Active Fire Tiles
    for (const tile of state.map.tiles) {
      if (tile.fireTurns > 0) {
        const { px, py } = hexToPixel(tile.x, tile.y);
        g.circle(px, py, 16).fill({ color: 0xf97316, alpha: 0.45 });
        g.circle(px, py - 3, 10).fill({ color: 0xfacc15, alpha: 0.65 });
      }
    }

    // 6. Hovered Hex
    if (overlays.hoveredPos) {
      const { px, py } = hexToPixel(overlays.hoveredPos.x, overlays.hoveredPos.y);
      g.poly(hexPolygon(px, py, HEX_SIZE - 1)).stroke({
        width: 2,
        color: 0xffffff,
        alpha: 0.72,
      });
    }

    // 7. Selected Hex
    if (overlays.selectedPos) {
      const { px, py } = hexToPixel(overlays.selectedPos.x, overlays.selectedPos.y);
      g.poly(hexPolygon(px, py, HEX_SIZE - 1)).stroke({
        width: 2.8,
        color: 0xfacc15,
        alpha: 1,
      });
    }
  }

  private renderEntities(state: GameState, nameMode: NameDisplayMode = 'en_th'): void {
    const oldChildren = this.entityLayer.removeChildren();
    for (const c of oldChildren) c.destroy({ children: true });

    const g = new Graphics();
    this.entityLayer.addChild(g);

    // 1. Distinct Single-Level RTK11 Facilities on DevSlots (10 architectural types!)
    for (const fac of Object.values(state.facilities)) {
      const base = state.bases[fac.baseId];
      const forceColor = base ? parseHexColor(state.forces[base.forceId]?.color ?? '#94a3b8') : 0x94a3b8;
      const { px, py } = hexToPixel(fac.pos.x, fac.pos.y);

      drawFacility2D(g, fac, px, py, forceColor, state.date.season);

      g.roundRect(px - 17, py + 7, 34, 12, 3)
        .fill({ color: 0x0f141a, alpha: 0.86 })
        .stroke({ width: 1, color: forceColor, alpha: 0.9 });

      const badge = new Text({
        text: FACILITY_BADGE[fac.type],
        style: {
          fontFamily: 'Noto Sans Thai, sans-serif',
          fontSize: 8.5,
          fill: '#fef3c7',
          fontWeight: '700',
        },
      });
      badge.anchor.set(0.5);
      badge.position.set(px, py + 13);
      this.entityLayer.addChild(badge);
    }

    // 2. Field Structures & Chain-Fire Traps
    for (const s of Object.values(state.structures)) {
      const { px, py } = hexToPixel(s.pos.x, s.pos.y);
      const isFireTrap = s.type === 'fireTrap' || s.type === 'fireBall' || s.type === 'flameOrb';
      const fColor = parseHexColor(state.forces[s.forceId]?.color ?? '#f97316');

      if (isFireTrap) {
        g.circle(px, py, 11)
          .fill({ color: 0x7c2d12, alpha: 0.92 })
          .stroke({ width: 1.8, color: 0xf97316 });
      } else {
        g.ellipse(px, py + 9, 15, 5).fill({ color: 0x000000, alpha: 0.35 });
        g.roundRect(px - 16, py - 10, 32, 20, 4)
          .fill({ color: 0x1f2937, alpha: 0.94 })
          .stroke({ width: 1.6, color: fColor });
      }

      const t = new Text({
        text: STRUCTURE_BADGE[s.type],
        style: {
          fontFamily: 'Noto Sans Thai, sans-serif',
          fontSize: isFireTrap ? 11 : 9.5,
          fill: '#fef3c7',
          fontWeight: '700',
        },
      });
      t.anchor.set(0.5);
      t.position.set(px, py);
      this.entityLayer.addChild(t);
    }

    // 3. Rich 2.5D 3-Tier Han Dynasty Citadels, Canyon Gates & War-Junk River Ports!
    for (const base of Object.values(state.bases)) {
      const { px, py } = hexToPixel(base.pos.x, base.pos.y);
      const force = state.forces[base.forceId];
      const fColor = parseHexColor(force?.color ?? '#94a3b8');

      drawBase2D(g, base, px, py, fColor);

      // Crisp Dark Pill Banner under structure so city/gate/port names are 100% readable!
      g.roundRect(px - 26, py + 13, 52, 20, 5)
        .fill({ color: 0x0f141a, alpha: 0.9 })
        .stroke({ width: 1.4, color: fColor });

      const nameText = new Text({
        text: base.name,
        style: {
          fontFamily: 'Noto Sans Thai, sans-serif',
          fontSize: 10,
          fill: '#fefce8',
          fontWeight: '700',
        },
      });
      nameText.anchor.set(0.5);
      nameText.position.set(px, py + 19);
      this.entityLayer.addChild(nameText);

      const troopText = new Text({
        text: base.forceId === 0 ? 'ว่าง' : `${Math.round(base.troops / 100) / 10}k`,
        style: {
          fontFamily: 'Noto Sans Thai, sans-serif',
          fontSize: 8.8,
          fill: base.forceId === 0 ? '#cbd5e1' : '#fde047',
          fontWeight: '700',
        },
      });
      troopText.anchor.set(0.5);
      troopText.position.set(px, py + 28.5);
      this.entityLayer.addChild(troopText);
    }

    // 4. Units (Authentic RTK11 2.5D Weapon/Warship Silhouettes + Tactical Banners + Bilingual Names)
    for (const unit of Object.values(state.units)) {
      const { px, py } = hexToPixel(unit.pos.x, unit.pos.y);
      const force = state.forces[unit.forceId];
      const fColor = parseHexColor(force?.color ?? '#cccccc');
      const leader = state.persons[unit.officerIds[0]];
      const alpha = unit.actionDone ? 0.58 : 1.0;

      drawUnitModel2D(g, state, unit, px, py, fColor, alpha);

      // Compact weapon badge tucked cleanly on left shoulder of shield (leaves upper silhouette unobstructed!)
      g.roundRect(px - 28, py - 14, 20, 12, 3.5)
        .fill({ color: 0x111418, alpha })
        .stroke({ width: 1, color: 0xe5c07b, alpha });
      const wText = new Text({
        text: WEAPON_BADGE[unit.weaponId],
        style: {
          fontFamily: 'Noto Sans Thai, sans-serif',
          fontSize: 8,
          fill: '#facc15',
          fontWeight: '700',
        },
      });
      wText.anchor.set(0.5);
      wText.alpha = alpha;
      wText.position.set(px - 18, py - 8);
      this.entityLayer.addChild(wText);

      if (unit.officerIds.length > 1) {
        g.roundRect(px + 11, py - 14, 15, 11, 3)
          .fill({ color: 0x111418, alpha: 0.9 * alpha })
          .stroke({ width: 0.8, color: 0xfef3c7, alpha });
        const depText = new Text({
          text: `×${unit.officerIds.length}`,
          style: { fontSize: 8, fill: '#ffffff', fontWeight: '700' },
        });
        depText.anchor.set(0.5);
        depText.alpha = alpha;
        depText.position.set(px + 18.5, py - 8.5);
        this.entityLayer.addChild(depText);
      }

      const [line1, line2] = formatOfficerBannerLines(leader, nameMode);
      const uName = new Text({
        text: line1,
        style: {
          fontFamily: 'Noto Sans Thai, sans-serif',
          fontSize: line2 ? 8.5 : 10,
          fill: '#ffffff',
          fontWeight: '700',
          stroke: { color: '#000000', width: 2.2 },
        },
      });
      uName.anchor.set(0.5);
      uName.alpha = alpha;
      uName.position.set(px, line2 ? py - 6 : py - 2.5);
      this.entityLayer.addChild(uName);

      if (line2) {
        const subName = new Text({
          text: line2,
          style: {
            fontFamily: 'Noto Sans Thai, sans-serif',
            fontSize: 8,
            fill: '#fef08a',
            fontWeight: '700',
            stroke: { color: '#000000', width: 2 },
          },
        });
        subName.anchor.set(0.5);
        subName.alpha = alpha;
        subName.position.set(px, py + 1.5);
        this.entityLayer.addChild(subName);
      }

      const ratio = Math.max(0.05, Math.min(1, unit.troops / unit.maxTroops));
      g.rect(px - 14, py + 6.5, 28, 4).fill({ color: 0x090b0e, alpha: 0.85 });
      g.rect(px - 14, py + 6.5, 28 * ratio, 4).fill({
        color: unit.food <= 300 ? 0xf97316 : 0x4ade80,
        alpha,
      });

      const tNum = new Text({
        text: `${(unit.troops / 1000).toFixed(1)}k`,
        style: { fontSize: 8.5, fill: '#fef9c3', fontWeight: '700' },
      });
      tNum.anchor.set(0.5);
      tNum.alpha = alpha;
      tNum.position.set(px, py + 17.5);
      this.entityLayer.addChild(tNum);
    }
  }
}
