import { Application, Container, Graphics, Text } from 'pixi.js';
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
  TerrainId,
  toIndex,
  WeaponId,
} from '@san11/core';

const HEX_SIZE = 28;
const SQRT3 = Math.sqrt(3);
const HEX_W = SQRT3 * HEX_SIZE;
const HEX_H = 2 * HEX_SIZE;

const TERRAIN_COLORS: Record<TerrainId, number> = {
  [TerrainId.Grass]: 0x4b6346,
  [TerrainId.Earth]: 0x6f6249,
  [TerrainId.Sand]: 0x9b8963,
  [TerrainId.Wetland]: 0x3b534c,
  [TerrainId.Poison]: 0x4c3759,
  [TerrainId.Forest]: 0x2c4732,
  [TerrainId.MountainPath]: 0x676258,
  [TerrainId.Highland]: 0x5c6848,
  [TerrainId.Ford]: 0x4a7b84,
  [TerrainId.Road]: 0x8f7d5d,
  [TerrainId.Cliff]: 0x20242a,
  [TerrainId.River]: 0x26546c,
  [TerrainId.Sea]: 0x1b3f57,
  [TerrainId.Bridge]: 0x8a6a43,
  [TerrainId.BaseTile]: 0x5e5343,
  [TerrainId.DevSlot]: 0x5d6d49,
  [TerrainId.Landing]: 0xc9b17b,
};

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

interface ActiveFloatingFX {
  container: Container;
  ring: Graphics;
  startY: number;
  elapsedMs: number;
  durationMs: number;
}

/**
 * PixiJS v8 WebGL 2.5D Ink-Wash Map Renderer implementing IMapRenderer.
 * Designed for smooth 60 FPS panning/zooming on maps up to 200x200 hexes,
 * with animated floating combat numbers & impact rings.
 */
export class PixiMapRenderer implements IMapRenderer {
  private app: Application | null = null;
  private containerEl: HTMLElement | null = null;
  private world = new Container();
  private terrainLayer = new Graphics();
  private overlayLayer = new Graphics();
  private entityLayer = new Container();
  private fxLayer = new Container();
  private activeFX: ActiveFloatingFX[] = [];
  private seenFxIds = new Set<string>();

  private camera: MapCameraState = { x: 0, y: 0, zoom: 1.0 };
  private isDragging = false;
  private dragMoved = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private camStartX = 0;
  private camStartY = 0;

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
      backgroundColor: 0x13181e,
      antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true,
    });
    this.app = app;
    container.innerHTML = '';
    container.appendChild(app.canvas);

    this.world.addChild(this.terrainLayer);
    this.world.addChild(this.overlayLayer);
    this.world.addChild(this.entityLayer);
    this.world.addChild(this.fxLayer);
    app.stage.addChild(this.world);

    // 60 FPS Ticker for smooth Floating Damage / Crit / Fire animations
    app.ticker.add((ticker) => {
      const dt = ticker.deltaMS;
      for (let i = this.activeFX.length - 1; i >= 0; i--) {
        const fx = this.activeFX[i];
        fx.elapsedMs += dt;
        const t = Math.min(1, fx.elapsedMs / fx.durationMs);
        const easeOut = 1 - Math.pow(1 - t, 3);

        fx.container.y = fx.startY - easeOut * 34;
        fx.container.alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;

        // Expanding impact ring fades quickly
        const ringT = Math.min(1, fx.elapsedMs / 420);
        fx.ring.scale.set(0.5 + ringT * 1.35);
        fx.ring.alpha = Math.max(0, 0.85 * (1 - ringT));

        if (t >= 1) {
          this.fxLayer.removeChild(fx.container);
          fx.container.destroy({ children: true });
          this.activeFX.splice(i, 1);
        }
      }
    });

    this.bindInputEvents(app.canvas);
    this.applyCameraTransform();

    if (this.lastState && this.lastOverlays) {
      this.syncState(this.lastState, this.lastOverlays);
    }
  }

  unmount(): void {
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

    const mapKey = `${state.scenarioId}_${state.map.width}x${state.map.height}_${overlays.showGridLines}`;
    if (mapKey !== this.lastMapKey) {
      this.buildStaticTerrain(state, overlays.showGridLines);
      this.lastMapKey = mapKey;
    }

    this.renderOverlays(state, overlays);
    this.renderEntities(state, overlays.nameDisplayMode ?? 'en_th');
    this.spawnPendingFX(state);
  }

  private spawnPendingFX(state: GameState): void {
    // On first sync, mark any pre-existing FX as seen so loading a save doesn't replay old hits
    if (this.seenFxIds.size === 0 && state.recentFX.length > 0 && state.turn > 1) {
      for (const fx of state.recentFX) this.seenFxIds.add(fx.id);
      return;
    }

    for (const fx of state.recentFX) {
      if (this.seenFxIds.has(fx.id)) continue;
      this.seenFxIds.add(fx.id);
      if (this.seenFxIds.size > 200) {
        const first = this.seenFxIds.values().next().value;
        if (first) this.seenFxIds.delete(first);
      }

      const { px, py } = hexToPixel(fx.pos.x, fx.pos.y);
      const container = new Container();
      container.position.set(px, py - 14);

      const ringColor = parseHexColor(fx.color);
      const ring = new Graphics();
      ring.circle(0, 14, fx.kind === 'crit' ? 22 : 16).stroke({
        width: fx.kind === 'crit' ? 3 : 2,
        color: ringColor,
      });
      container.addChild(ring);

      const label = new Text({
        text: fx.text,
        style: {
          fontFamily: 'Noto Sans Thai, sans-serif',
          fontSize: fx.kind === 'crit' || fx.kind === 'capture' ? 14 : 12,
          fill: fx.color,
          fontWeight: '700',
          stroke: { color: '#090b0e', width: 3.5 },
        },
      });
      label.anchor.set(0.5);
      container.addChild(label);

      this.fxLayer.addChild(container);
      this.activeFX.push({
        container,
        ring,
        startY: py - 14,
        elapsedMs: 0,
        durationMs: fx.kind === 'crit' || fx.kind === 'capture' ? 1550 : 1200,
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
    const wx = (clientX - rect.left - this.camera.x) / this.camera.zoom;
    const wy = (clientY - rect.top - this.camera.y) / this.camera.zoom;

    // Approximate Odd-R row & col, then pick closest of 9 neighbors for exact hit-test
    const approxY = Math.round(wy / (HEX_H * 0.75));
    const approxX = Math.round(wx / HEX_W - 0.5 * (approxY & 1));
    let best: HexPos | null = null;
    let bestDistSq = HEX_SIZE * HEX_SIZE * 1.1;

    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const cx = approxX + dx;
        const cy = approxY + dy;
        if (cx < 0 || cy < 0 || cx >= this.lastState.map.width || cy >= this.lastState.map.height) {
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
    canvas.addEventListener('pointerdown', (e) => {
      this.isDragging = true;
      this.dragMoved = false;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.camStartX = this.camera.x;
      this.camStartY = this.camera.y;
    });

    window.addEventListener('pointermove', (e) => {
      if (this.isDragging) {
        const dx = e.clientX - this.dragStartX;
        const dy = e.clientY - this.dragStartY;
        if (Math.hypot(dx, dy) > 5) this.dragMoved = true;
        this.camera.x = this.camStartX + dx;
        this.camera.y = this.camStartY + dy;
        this.applyCameraTransform();
      } else if (e.target === canvas) {
        const hex = this.screenToHex(e.clientX, e.clientY);
        this.onHexHover(hex);
      }
    });

    window.addEventListener('pointerup', (e) => {
      if (!this.isDragging) return;
      const wasDrag = this.dragMoved;
      this.isDragging = false;
      if (!wasDrag && e.target === canvas) {
        const hex = this.screenToHex(e.clientX, e.clientY);
        if (hex) this.onHexClick(hex);
      }
    });

    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        if (!this.containerEl) return;
        const rect = this.containerEl.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;

        const oldZoom = this.camera.zoom;
        const factor = e.deltaY < 0 ? 1.12 : 0.89;
        const newZoom = Math.max(0.42, Math.min(2.1, oldZoom * factor));

        // Zoom anchored at cursor
        this.camera.x = mx - ((mx - this.camera.x) / oldZoom) * newZoom;
        this.camera.y = my - ((my - this.camera.y) / oldZoom) * newZoom;
        this.camera.zoom = newZoom;
        this.applyCameraTransform();
      },
      { passive: false }
    );
  }

  /**
   * Static ink-wash terrain layer — rebuilt only when scenario or grid toggle changes.
   */
  private buildStaticTerrain(state: GameState, showGridLines: boolean): void {
    const g = this.terrainLayer;
    g.clear();
    const isHugeMap = state.map.tiles.length > 6000;

    for (const tile of state.map.tiles) {
      const { px, py } = hexToPixel(tile.x, tile.y);
      const pts = hexPolygon(px, py, HEX_SIZE);
      const baseColor = TERRAIN_COLORS[tile.terrain] ?? 0x4b6346;

      g.poly(pts).fill({ color: baseColor });

      if (showGridLines && !isHugeMap) {
        g.poly(pts).stroke({ width: 0.75, color: 0x101418, alpha: 0.28 });
      }

      if (isHugeMap) {
        // Crisp dramatic peaks & sandy landings even on 200x200!
        if (tile.terrain === TerrainId.Cliff) {
          g.poly([px - 15, py + 11, px, py - 16, px + 15, py + 11]).fill({ color: 0x343b44 });
          g.poly([px - 4, py - 8, px, py - 16, px + 5, py - 8]).fill({ color: 0x94a3b8, alpha: 0.55 });
        } else if (tile.terrain === TerrainId.Landing) {
          g.circle(px, py, 6).fill({ color: 0xfde68a, alpha: 0.85 });
        } else if (tile.terrain === TerrainId.DevSlot) {
          g.circle(px, py, 5).stroke({ width: 1, color: 0xe5c07b, alpha: 0.45 });
        }
        continue;
      }

      // 2.5D Ink-wash terrain details
      if (tile.terrain === TerrainId.Forest) {
        // Stylized ink-wash pine canopy cluster
        g.circle(px - 6, py + 3, 6).fill({ color: 0x1e3523, alpha: 0.88 });
        g.circle(px + 6, py + 4, 5.5).fill({ color: 0x1b3020, alpha: 0.88 });
        g.circle(px, py - 5, 7).fill({ color: 0x25442b, alpha: 0.92 });
      } else if (tile.terrain === TerrainId.Cliff) {
        // Dramatic impassable dark ink-wash mountain peak with crisp snow/stone ridge!
        g.poly([px - 18, py + 12, px - 2, py - 18, px + 17, py + 12]).fill({ color: 0x2d333c });
        g.poly([px - 2, py - 18, px + 7, py - 2, px + 17, py + 12]).fill({ color: 0x4b5563, alpha: 0.78 });
        g.poly([px - 6, py - 9, px - 2, py - 18, px + 3, py - 9]).fill({ color: 0xcbd5e1, alpha: 0.55 });
      } else if (tile.terrain === TerrainId.Landing) {
        // Sandy landing beach + wooden pier planks!
        g.roundRect(px - 10, py - 5, 20, 4, 2).fill({ color: 0x785536 });
        g.roundRect(px - 10, py + 2, 20, 4, 2).fill({ color: 0x785536 });
      } else if (tile.terrain === TerrainId.MountainPath || tile.terrain === TerrainId.Highland) {
        g.poly([px - 10, py + 7, px, py - 8, px + 10, py + 7]).fill({ color: 0x3f433b, alpha: 0.5 });
      } else if (tile.terrain === TerrainId.River || tile.terrain === TerrainId.Sea) {
        // Subtle water wave stroke
        g.moveTo(px - 9, py - 2).lineTo(px + 8, py - 2).stroke({ width: 1.2, color: 0x6db3c9, alpha: 0.22 });
        g.moveTo(px - 5, py + 5).lineTo(px + 10, py + 5).stroke({ width: 1, color: 0x6db3c9, alpha: 0.18 });
      } else if (tile.terrain === TerrainId.DevSlot) {
        const inner = hexPolygon(px, py, HEX_SIZE - 5);
        g.poly(inner).stroke({ width: 1.1, color: 0xe5c07b, alpha: 0.42 });
      } else if (tile.terrain === TerrainId.Road || tile.terrain === TerrainId.Bridge) {
        g.circle(px, py, 3.5).fill({ color: 0xb6a27b, alpha: 0.45 });
      }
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
          alpha: 0.14,
        });
      }
    }

    // 1.5 Passability & Chokepoint Overlay (Impassable Cliffs = Red, Water Crossings = Cyan, Gates = Gold!)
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
            .stroke({ width: 1.6, color: 0x7dd3fc, alpha: 0.9 });
        } else if (tile.baseId !== -1 && state.bases[tile.baseId]?.type === 'gate') {
          g.poly(hexPolygon(px, py, HEX_SIZE - 1)).stroke({ width: 2.6, color: 0xfacc15, alpha: 0.95 });
        }
      }
    }

    // 2. ZOC Heatmap Overlay
    if (overlays.showZocOverlay) {
      const zocSet = computeZocMap(state, state.activeForceId);
      for (const idx of zocSet) {
        const tile = state.map.tiles[idx];
        const { px, py } = hexToPixel(tile.x, tile.y);
        g.poly(hexPolygon(px, py, HEX_SIZE - 2))
          .fill({ color: 0xef4444, alpha: 0.18 })
          .stroke({ width: 1.4, color: 0xf87171, alpha: 0.65 });
      }
    }

    // 3. Reachable Movement Hexes (Green = free move, Amber = ZOC Halt!)
    for (const [idx, rem] of overlays.reachableHexes.entries()) {
      const tile = state.map.tiles[idx];
      const { px, py } = hexToPixel(tile.x, tile.y);
      const isZocStop = rem === 0;
      g.poly(hexPolygon(px, py, HEX_SIZE - 2))
        .fill({ color: isZocStop ? 0xf59e0b : 0x22c55e, alpha: 0.24 })
        .stroke({ width: 1.6, color: isZocStop ? 0xfbbf24 : 0x4ade80, alpha: 0.85 });
    }

    // 4. Attackable / Stratagem Targets
    for (const idx of overlays.attackableHexes) {
      const tile = state.map.tiles[idx];
      const { px, py } = hexToPixel(tile.x, tile.y);
      g.poly(hexPolygon(px, py, HEX_SIZE - 2))
        .fill({ color: 0xdc2626, alpha: 0.34 })
        .stroke({ width: 2.2, color: 0xfca5a5, alpha: 0.95 });
    }

    // 5. Active Fire Tiles
    for (const tile of state.map.tiles) {
      if (tile.fireTurns <= 0) continue;
      const { px, py } = hexToPixel(tile.x, tile.y);
      g.poly(hexPolygon(px, py, HEX_SIZE - 4)).fill({ color: 0xf97316, alpha: 0.42 });
      g.circle(px, py - 2, 7).fill({ color: 0xfef08a, alpha: 0.72 });
    }

    // 6. Hover Movement Path Preview Line
    if (overlays.hoveredPath && overlays.hoveredPath.length >= 2) {
      const first = hexToPixel(overlays.hoveredPath[0].x, overlays.hoveredPath[0].y);
      g.moveTo(first.px, first.py);
      for (let i = 1; i < overlays.hoveredPath.length; i++) {
        const pt = hexToPixel(overlays.hoveredPath[i].x, overlays.hoveredPath[i].y);
        g.lineTo(pt.px, pt.py);
      }
      g.stroke({ width: 4, color: 0xfacc15, alpha: 0.88 });
      const endPt = hexToPixel(
        overlays.hoveredPath[overlays.hoveredPath.length - 1].x,
        overlays.hoveredPath[overlays.hoveredPath.length - 1].y
      );
      g.circle(endPt.px, endPt.py, 7).fill({ color: 0xfef08a, alpha: 0.9 });
    }

    // 7. Hovered Hex
    if (overlays.hoveredPos) {
      const { px, py } = hexToPixel(overlays.hoveredPos.x, overlays.hoveredPos.y);
      g.poly(hexPolygon(px, py, HEX_SIZE - 1)).stroke({
        width: 1.8,
        color: 0xffffff,
        alpha: 0.65,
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

    // 1. Facilities on DevSlots (single-level)
    for (const fac of Object.values(state.facilities)) {
      const base = state.bases[fac.baseId];
      const forceColor = base ? parseHexColor(state.forces[base.forceId]?.color ?? '#999999') : 0x999999;
      const { px, py } = hexToPixel(fac.pos.x, fac.pos.y);

      g.roundRect(px - 17, py - 10, 34, 20, 5)
        .fill({ color: 0x1d2229, alpha: 0.92 })
        .stroke({ width: 1.5, color: forceColor });

      const badge = new Text({
        text: FACILITY_BADGE[fac.type],
        style: {
          fontFamily: 'Noto Sans Thai, sans-serif',
          fontSize: 9.5,
          fill: '#e5c07b',
          fontWeight: '700',
        },
      });
      badge.anchor.set(0.5);
      badge.position.set(px, py);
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
        g.roundRect(px - 16, py - 10, 32, 20, 5)
          .fill({ color: 0x1f2937, alpha: 0.92 })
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

    // 3. Bases (Cities, Gates, Ports)
    for (const base of Object.values(state.bases)) {
      const { px, py } = hexToPixel(base.pos.x, base.pos.y);
      const force = state.forces[base.forceId];
      const fColor = parseHexColor(force?.color ?? '#94a3b8');

      if (base.type === 'city') {
        // Multi-tiered fortress icon
        g.roundRect(px - 20, py - 18, 40, 34, 6)
          .fill({ color: 0x1b1e24 })
          .stroke({ width: 2.5, color: fColor });
        g.rect(px - 14, py - 24, 28, 8).fill({ color: fColor });
      } else if (base.type === 'gate') {
        g.roundRect(px - 17, py - 14, 34, 28, 4)
          .fill({ color: 0x2a2723 })
          .stroke({ width: 2.2, color: fColor });
      } else {
        // Port
        g.circle(px, py, 16)
          .fill({ color: 0x172d3d })
          .stroke({ width: 2.2, color: fColor });
      }

      const nameText = new Text({
        text: base.name,
        style: {
          fontFamily: 'Noto Sans Thai, sans-serif',
          fontSize: 10.5,
          fill: '#fefce8',
          fontWeight: '700',
          stroke: { color: '#000000', width: 2.5 },
        },
      });
      nameText.anchor.set(0.5);
      nameText.position.set(px, py - 3);
      this.entityLayer.addChild(nameText);

      const troopText = new Text({
        text: base.forceId === 0 ? 'ว่าง' : `${Math.round(base.troops / 100) / 10}k`,
        style: {
          fontFamily: 'Noto Sans Thai, sans-serif',
          fontSize: 9.5,
          fill: base.forceId === 0 ? '#cbd5e1' : '#fde047',
          fontWeight: '700',
        },
      });
      troopText.anchor.set(0.5);
      troopText.position.set(px, py + 9);
      this.entityLayer.addChild(troopText);
    }

    // 4. Units (2.5D Ink-Wash Banner Tokens)
    for (const unit of Object.values(state.units)) {
      const { px, py } = hexToPixel(unit.pos.x, unit.pos.y);
      const force = state.forces[unit.forceId];
      const fColor = parseHexColor(force?.color ?? '#cccccc');
      const leader = state.persons[unit.officerIds[0]];
      const alpha = unit.actionDone ? 0.58 : 1.0;

      // Ground shadow
      g.ellipse(px, py + 12, 16, 6).fill({ color: 0x000000, alpha: 0.42 });

      // Shield body
      g.roundRect(px - 17, py - 16, 34, 28, 7)
        .fill({ color: fColor, alpha: 0.92 * alpha })
        .stroke({
          width: unit.status === 'confused' ? 2.6 : 1.8,
          color: unit.status === 'confused' ? 0xc084fc : 0xfef3c7,
          alpha,
        });

      // Weapon Thai badge (top-left pill)
      g.roundRect(px - 22, py - 22, 22, 13, 4)
        .fill({ color: 0x111418, alpha })
        .stroke({ width: 1, color: 0xe5c07b, alpha });
      const wText = new Text({
        text: WEAPON_BADGE[unit.weaponId],
        style: {
          fontFamily: 'Noto Sans Thai, sans-serif',
          fontSize: 8.5,
          fill: '#facc15',
          fontWeight: '700',
        },
      });
      wText.anchor.set(0.5);
      wText.alpha = alpha;
      wText.position.set(px - 11, py - 15.5);
      this.entityLayer.addChild(wText);

      // Deputy count pips (top-right)
      if (unit.officerIds.length > 1) {
        const depText = new Text({
          text: `×${unit.officerIds.length}`,
          style: { fontSize: 8.5, fill: '#ffffff', fontWeight: '700' },
        });
        depText.anchor.set(0.5);
        depText.position.set(px + 12, py - 12);
        this.entityLayer.addChild(depText);
      }

      // Leader Name (supports EN/TH 2-line compact banner or single-line)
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
      uName.position.set(px, line2 ? py - 6.5 : py - 3);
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
        subName.position.set(px, py + 1.2);
        this.entityLayer.addChild(subName);
      }

      // Troops & HP bar
      const ratio = Math.max(0.05, Math.min(1, unit.troops / unit.maxTroops));
      g.rect(px - 14, py + 6, 28, 4).fill({ color: 0x090b0e, alpha: 0.85 });
      g.rect(px - 14, py + 6, 28 * ratio, 4).fill({
        color: unit.food <= 300 ? 0xf97316 : 0x4ade80,
        alpha,
      });

      const tNum = new Text({
        text: `${(unit.troops / 1000).toFixed(1)}k`,
        style: { fontSize: 8.5, fill: '#fef9c3', fontWeight: '700' },
      });
      tNum.anchor.set(0.5);
      tNum.alpha = alpha;
      tNum.position.set(px, py + 15);
      this.entityLayer.addChild(tNum);
    }
  }
}

export { toIndex };
