import * as THREE from 'three';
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
  WeaponId,
} from '@san11/core';

const HEX_R = 1.0;
const SQRT3 = Math.sqrt(3);
const HEX_W = SQRT3 * HEX_R;
const HEX_H = 2 * HEX_R;

const TERRAIN_COLORS: Record<TerrainId, number> = {
  [TerrainId.Grass]: 0x4f6b47,
  [TerrainId.Earth]: 0x76664b,
  [TerrainId.Sand]: 0xa59268,
  [TerrainId.Wetland]: 0x3a544d,
  [TerrainId.Poison]: 0x523960,
  [TerrainId.Forest]: 0x2f4d35,
  [TerrainId.MountainPath]: 0x716a5e,
  [TerrainId.Highland]: 0x62704a,
  [TerrainId.Ford]: 0x4b7e87,
  [TerrainId.Road]: 0x998562,
  [TerrainId.Cliff]: 0x262b33,
  [TerrainId.River]: 0x22556f,
  [TerrainId.Sea]: 0x183d54,
  [TerrainId.Bridge]: 0x8f6b42,
  [TerrainId.BaseTile]: 0x665947,
  [TerrainId.DevSlot]: 0x64754d,
  [TerrainId.Landing]: 0xd6bd82,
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

function getTerrainHeight(terrain: TerrainId): number {
  switch (terrain) {
    case TerrainId.Sea:
      return 0.14;
    case TerrainId.River:
      return 0.18;
    case TerrainId.Ford:
      return 0.28;
    case TerrainId.Wetland:
    case TerrainId.Poison:
      return 0.30;
    case TerrainId.Bridge:
      return 0.38;
    case TerrainId.Forest:
      return 0.44;
    case TerrainId.Highland:
      return 0.92;
    case TerrainId.MountainPath:
      return 1.05;
    case TerrainId.Cliff:
      return 2.35;
    case TerrainId.Landing:
      return 0.32;
    default:
      return 0.40;
  }
}

function hexToWorld(x: number, y: number): { wx: number; wz: number } {
  return {
    wx: HEX_W * (x + 0.5 * (y & 1)),
    wz: HEX_H * 0.75 * y,
  };
}

function parseHexColor(hex: string): number {
  return parseInt(hex.replace('#', ''), 16) || 0xcccccc;
}

interface Active3DFX {
  sprite: THREE.Sprite;
  startY: number;
  elapsedMs: number;
  durationMs: number;
}

/**
 * Full 3D Three.js Ink-Wash Terrain & Tactical Diorama Renderer implementing IMapRenderer.
 * Plugs directly into App.tsx alongside PixiMapRenderer without touching @san11/core!
 *
 * Controls:
 *  - Left-click: Select / Move / Attack (exact 3D instanced hex raycasting)
 *  - Left-drag: Pan smoothly along camera ground plane
 *  - Right-drag (or Q/E keys): 360° Orbit Rotation & Pitch Tilt
 *  - Scroll Wheel: Zoom in/out
 */
export class ThreeMapRenderer implements IMapRenderer {
  private containerEl: HTMLElement | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(45, 1, 0.5, 400);
  private raycaster = new THREE.Raycaster();

  private staticGroup = new THREE.Group();
  private overlayGroup = new THREE.Group();
  private entityGroup = new THREE.Group();
  private fxGroup = new THREE.Group();

  private terrainMesh: THREE.InstancedMesh | null = null;
  private dirLight = new THREE.DirectionalLight(0xfff1d6, 1.35);
  private hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x2c342b, 0.85);

  // Orbit Camera State
  private target = new THREE.Vector3(38, 0, 38);
  private yaw = 0;         // Radians (0..2PI 360° orbit!)
  private pitch = 0.84;    // Elevation angle (~48°)
  private distance = 28;   // Zoom distance

  private pointerMode: 'none' | 'pan' | 'orbit' = 'none';
  private dragMoved = false;
  private startX = 0;
  private startY = 0;
  private startTarget = new THREE.Vector3();
  private startYaw = 0;
  private startPitch = 0;

  private rafId = 0;
  private lastTime = 0;
  private lastMapKey = '';
  private lastSeason: Season | null = null;
  private lastState: GameState | null = null;
  private lastOverlays: MapOverlayState | null = null;

  private activeFX: Active3DFX[] = [];
  private seenFxIds = new Set<string>();
  private disposableTextures: THREE.Texture[] = [];

  private onHexClick: (pos: HexPos) => void = () => {};
  private onHexHover: (pos: HexPos | null) => void = () => {};

  // Shared geometries for dynamic entities
  private hexPlateGeo = new THREE.CylinderGeometry(HEX_R * 0.93, HEX_R * 0.93, 0.06, 6);
  private unitBaseGeo = new THREE.CylinderGeometry(0.46, 0.54, 0.24, 8);
  private poleGeo = new THREE.CylinderGeometry(0.04, 0.04, 1.45, 6);
  private flagGeo = new THREE.BoxGeometry(0.75, 0.45, 0.06);
  private cityWallGeo = new THREE.BoxGeometry(1.35, 0.72, 1.35);
  private cityRoofGeo = new THREE.ConeGeometry(1.12, 0.65, 4);
  private gateWallGeo = new THREE.BoxGeometry(1.35, 0.62, 0.72);
  private portDockGeo = new THREE.BoxGeometry(1.25, 0.22, 1.25);
  private facBoxGeo = new THREE.BoxGeometry(0.76, 0.42, 0.76);
  private facRoofGeo = new THREE.ConeGeometry(0.62, 0.36, 4);
  private fireConeGeo = new THREE.ConeGeometry(0.42, 1.05, 6);

  private resizeHandler = () => this.handleResize();
  private keyHandler = (e: KeyboardEvent) => {
    if (e.key === 'q' || e.key === 'Q') {
      this.yaw -= 0.14;
      this.updateCamera();
    } else if (e.key === 'e' || e.key === 'E') {
      this.yaw += 0.14;
      this.updateCamera();
    }
  };

  async mount(container: HTMLElement): Promise<void> {
    this.containerEl = container;
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = false;
    this.renderer = renderer;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    this.scene.background = new THREE.Color(0x161d24);
    this.scene.fog = new THREE.FogExp2(0x182129, 0.0085);

    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();

    this.dirLight.position.set(45, 75, 35);
    this.scene.add(this.hemiLight);
    this.scene.add(this.dirLight);
    this.scene.add(this.staticGroup);
    this.scene.add(this.overlayGroup);
    this.scene.add(this.entityGroup);
    this.scene.add(this.fxGroup);

    this.bindInputs(renderer.domElement);
    window.addEventListener('resize', this.resizeHandler);
    window.addEventListener('keydown', this.keyHandler);

    this.updateCamera();

    if (this.lastState && this.lastOverlays) {
      this.syncState(this.lastState, this.lastOverlays);
    }

    this.lastTime = performance.now();
    const loop = (now: number) => {
      this.rafId = requestAnimationFrame(loop);
      const dt = Math.min(60, now - this.lastTime);
      this.lastTime = now;
      this.tickFX(dt);
      this.renderer?.render(this.scene, this.camera);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  unmount(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.resizeHandler);
    window.removeEventListener('keydown', this.keyHandler);
    this.clearDynamicTextures();
    this.disposeGroup(this.staticGroup);
    this.disposeGroup(this.overlayGroup);
    this.disposeGroup(this.entityGroup);
    this.disposeGroup(this.fxGroup);
    this.renderer?.dispose();
    this.renderer = null;
    this.containerEl = null;
  }

  setOnHexClick(cb: (pos: HexPos) => void): void {
    this.onHexClick = cb;
  }

  setOnHexHover(cb: (pos: HexPos | null) => void): void {
    this.onHexHover = cb;
  }

  getCamera(): MapCameraState {
    return { x: this.target.x, y: this.target.z, zoom: 30 / this.distance };
  }

  focusHex(pos: HexPos): void {
    const { wx, wz } = hexToWorld(pos.x, pos.y);
    this.target.set(wx, 0, wz);
    this.updateCamera();
  }

  syncState(state: GameState, overlays: MapOverlayState): void {
    this.lastState = state;
    this.lastOverlays = overlays;
    if (!this.renderer) return;

    if (state.date.season !== this.lastSeason) {
      this.applySeasonalLighting(state.date.season);
      this.lastSeason = state.date.season;
    }

    const mapKey = `${state.scenarioId}_${state.map.width}x${state.map.height}_${overlays.showGridLines}`;
    if (mapKey !== this.lastMapKey) {
      this.buildStaticTerrain(state, overlays.showGridLines);
      this.lastMapKey = mapKey;
    }

    this.renderOverlays(state, overlays);
    this.renderEntities(state, overlays.nameDisplayMode ?? 'en_th');
    this.spawnPendingFX(state);
  }

  private applySeasonalLighting(season: Season): void {
    if (season === 'spring') {
      this.dirLight.color.setHex(0xfef9e7);
      this.scene.fog = new THREE.FogExp2(0x182328, 0.008);
    } else if (season === 'summer') {
      this.dirLight.color.setHex(0xfff0cc);
      this.scene.fog = new THREE.FogExp2(0x1a2229, 0.0075);
    } else if (season === 'autumn') {
      this.dirLight.color.setHex(0xfed7aa);
      this.scene.fog = new THREE.FogExp2(0x211d1a, 0.0085);
    } else {
      this.dirLight.color.setHex(0xe0f2fe);
      this.scene.fog = new THREE.FogExp2(0x1b2530, 0.010);
    }
  }

  private handleResize(): void {
    if (!this.containerEl || !this.renderer) return;
    const w = this.containerEl.clientWidth || window.innerWidth;
    const h = this.containerEl.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private updateCamera(): void {
    const horiz = Math.cos(this.pitch) * this.distance;
    const vy = Math.sin(this.pitch) * this.distance;
    this.camera.position.set(
      this.target.x + Math.sin(this.yaw) * horiz,
      vy,
      this.target.z + Math.cos(this.yaw) * horiz
    );
    this.camera.lookAt(this.target);
  }

  private screenToHex(clientX: number, clientY: number): HexPos | null {
    if (!this.containerEl || !this.lastState || !this.terrainMesh) return null;
    const rect = this.containerEl.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObject(this.terrainMesh, false);
    if (hits.length > 0 && hits[0].instanceId !== undefined) {
      const tile = this.lastState.map.tiles[hits[0].instanceId];
      if (tile) return { x: tile.x, y: tile.y };
    }
    return null;
  }

  private bindInputs(canvas: HTMLCanvasElement): void {
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    canvas.addEventListener('pointerdown', (e) => {
      this.dragMoved = false;
      this.startX = e.clientX;
      this.startY = e.clientY;
      this.startTarget.copy(this.target);
      this.startYaw = this.yaw;
      this.startPitch = this.pitch;

      // Right-click or Shift+Left-click => 360° Orbit & Pitch!
      if (e.button === 2 || e.shiftKey) {
        this.pointerMode = 'orbit';
      } else if (e.button === 0) {
        this.pointerMode = 'pan';
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (this.pointerMode === 'none') {
        if (e.target === canvas) {
          this.onHexHover(this.screenToHex(e.clientX, e.clientY));
        }
        return;
      }

      const dx = e.clientX - this.startX;
      const dy = e.clientY - this.startY;
      if (Math.hypot(dx, dy) > 5) this.dragMoved = true;

      if (this.pointerMode === 'orbit') {
        this.yaw = this.startYaw - dx * 0.007;
        this.pitch = Math.max(0.38, Math.min(1.32, this.startPitch + dy * 0.006));
        this.updateCamera();
      } else if (this.pointerMode === 'pan') {
        // Pan intuitively relative to current 360° yaw angle!
        const panScale = this.distance * 0.00145;
        const cosY = Math.cos(this.yaw);
        const sinY = Math.sin(this.yaw);
        // Screen right = (cosY, 0, -sinY), Screen down = (sinY, 0, cosY)
        const moveX = (-dx * cosY - dy * sinY) * panScale;
        const moveZ = (dx * sinY - dy * cosY) * panScale;
        this.target.set(this.startTarget.x + moveX, 0, this.startTarget.z + moveZ);
        this.updateCamera();
      }
    });

    window.addEventListener('pointerup', (e) => {
      const wasPanClick = this.pointerMode === 'pan' && !this.dragMoved;
      this.pointerMode = 'none';
      if (wasPanClick && e.target === canvas) {
        const hex = this.screenToHex(e.clientX, e.clientY);
        if (hex) this.onHexClick(hex);
      }
    });

    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const factor = e.deltaY > 0 ? 1.1 : 0.91;
        this.distance = Math.max(11, Math.min(72, this.distance * factor));
        this.updateCamera();
      },
      { passive: false }
    );
  }

  private disposeGroup(group: THREE.Group): void {
    while (group.children.length > 0) {
      const obj = group.children.pop()!;
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.InstancedMesh).isInstancedMesh) {
        const m = obj as THREE.Mesh;
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material?.dispose();
      } else if ((obj as THREE.Sprite).isSprite) {
        (obj as THREE.Sprite).material.dispose();
      }
    }
  }

  private clearDynamicTextures(): void {
    for (const tex of this.disposableTextures) tex.dispose();
    this.disposableTextures = [];
  }

  private createBillboard(
    lines: string[],
    opts: { bg: string; border: string; textColor: string; scale?: number }
  ): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = lines.length > 1 ? 92 : 60;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = opts.bg;
    ctx.strokeStyle = opts.border;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(8, 8, canvas.width - 16, canvas.height - 16, 14);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = opts.textColor;

    if (lines.length === 1) {
      ctx.font = '700 32px "Noto Sans Thai", sans-serif';
      ctx.fillText(lines[0], canvas.width / 2, canvas.height / 2 + 2);
    } else {
      ctx.font = '700 28px "Noto Sans Thai", sans-serif';
      ctx.fillText(lines[0], canvas.width / 2, 34);
      ctx.font = '700 23px "Noto Sans Thai", sans-serif';
      ctx.fillStyle = '#fde047';
      ctx.fillText(lines[1], canvas.width / 2, 66);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    this.disposableTextures.push(texture);

    const mat = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    const s = opts.scale ?? 1.85;
    sprite.scale.set(s, s * (canvas.height / canvas.width), 1);
    return sprite;
  }

  /**
   * Build 3D Ink-Wash Terrain using InstancedMesh (1 draw call for all hex prisms,
   * 1 for mountain peaks, 1 for pine trees — silky 60 FPS!).
   */
  private buildStaticTerrain(state: GameState, showGridLines: boolean): void {
    this.disposeGroup(this.staticGroup);

    const count = state.map.tiles.length;
    const hexGeo = new THREE.CylinderGeometry(
      HEX_R * (showGridLines ? 0.96 : 0.998),
      HEX_R * (showGridLines ? 0.96 : 0.998),
      1,
      6
    );
    const hexMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const terrainMesh = new THREE.InstancedMesh(hexGeo, hexMat, count);

    const cliffTiles: Array<{ wx: number; wz: number; y: number }> = [];
    const forestTiles: Array<{ wx: number; wz: number; y: number }> = [];

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const tile = state.map.tiles[i];
      const { wx, wz } = hexToWorld(tile.x, tile.y);
      const h = getTerrainHeight(tile.terrain);

      dummy.position.set(wx, h * 0.5, wz);
      dummy.scale.set(1, h, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      terrainMesh.setMatrixAt(i, dummy.matrix);

      color.setHex(TERRAIN_COLORS[tile.terrain] ?? 0x4f6b47);
      terrainMesh.setColorAt(i, color);

      if (tile.terrain === TerrainId.Cliff) {
        cliffTiles.push({ wx, wz, y: h });
      } else if (tile.terrain === TerrainId.Forest) {
        forestTiles.push({ wx, wz, y: h });
      }
    }

    terrainMesh.instanceMatrix.needsUpdate = true;
    if (terrainMesh.instanceColor) terrainMesh.instanceColor.needsUpdate = true;
    this.terrainMesh = terrainMesh;
    this.staticGroup.add(terrainMesh);

    // 3D Mountain Peaks on Cliff Hexes
    if (cliffTiles.length > 0) {
      const peakGeo = new THREE.ConeGeometry(HEX_R * 0.88, 1.85, 6);
      const peakMat = new THREE.MeshLambertMaterial({ color: 0x3b4249 });
      const peakMesh = new THREE.InstancedMesh(peakGeo, peakMat, cliffTiles.length);
      cliffTiles.forEach((c, idx) => {
        const scaleH = 0.85 + ((idx * 37) % 10) * 0.04;
        dummy.position.set(c.wx, c.y + 0.85 * scaleH, c.wz);
        dummy.scale.set(1, scaleH, 1);
        dummy.rotation.set(0, (idx % 6) * 0.5, 0);
        dummy.updateMatrix();
        peakMesh.setMatrixAt(idx, dummy.matrix);
      });
      peakMesh.instanceMatrix.needsUpdate = true;
      this.staticGroup.add(peakMesh);
    }

    // 3D Ink-Wash Conifer Pine Clusters on Forest Hexes (1 tree/tile on 200x200 for 60fps!)
    if (forestTiles.length > 0) {
      const isHuge = count > 6000;
      const offsets = isHuge
        ? [[0.0, 0.0]]
        : [
            [-0.32, -0.22],
            [0.32, -0.14],
            [0.0, 0.30],
          ];
      const treeGeo = new THREE.ConeGeometry(isHuge ? 0.36 : 0.28, 0.92, 5);
      const treeMat = new THREE.MeshLambertMaterial({ color: 0x1e3c26 });
      const treeMesh = new THREE.InstancedMesh(treeGeo, treeMat, forestTiles.length * offsets.length);
      let ti = 0;
      for (const f of forestTiles) {
        for (const [ox, oz] of offsets) {
          dummy.position.set(f.wx + ox, f.y + 0.44, f.wz + oz);
          dummy.scale.set(1, 0.9 + (ti % 3) * 0.14, 1);
          dummy.rotation.set(0, ti * 0.7, 0);
          dummy.updateMatrix();
          treeMesh.setMatrixAt(ti++, dummy.matrix);
        }
      }
      treeMesh.instanceMatrix.needsUpdate = true;
      this.staticGroup.add(treeMesh);
    }

    // Continuous Shimmering Yangtze River Water Surface
    const mapWorldW = state.map.width * HEX_W + 4;
    const mapWorldH = state.map.height * HEX_H * 0.75 + 4;
    const waterGeo = new THREE.PlaneGeometry(mapWorldW, mapWorldH);
    const waterMat = new THREE.MeshLambertMaterial({
      color: 0x1d5873,
      transparent: true,
      opacity: 0.72,
    });
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(mapWorldW * 0.5 - 2, 0.24, mapWorldH * 0.5 - 2);
    this.staticGroup.add(water);
  }

  private renderOverlays(state: GameState, overlays: MapOverlayState): void {
    this.disposeGroup(this.overlayGroup);

    const addPlate = (x: number, y: number, colorHex: number, opacity: number, yLift = 0.04) => {
      const tile = state.map.tiles[y * state.map.width + x];
      if (!tile) return;
      const { wx, wz } = hexToWorld(x, y);
      const surfaceY = getTerrainHeight(tile.terrain) + yLift;
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity,
      });
      const mesh = new THREE.Mesh(this.hexPlateGeo, mat);
      mesh.position.set(wx, surfaceY, wz);
      this.overlayGroup.add(mesh);
    };

    // 1. Territory Shading
    if (overlays.showTerritoryOverlay) {
      for (const tile of state.map.tiles) {
        if (tile.areaId === -1 || tile.terrain === TerrainId.Cliff) continue;
        const base = state.bases[tile.areaId];
        const force = base ? state.forces[base.forceId] : null;
        if (force) addPlate(tile.x, tile.y, parseHexColor(force.color), 0.16, 0.02);
      }
    }

    // 1.5 Passability Overlay (Water Crossings = Cyan, Gates = Gold!)
    if (overlays.showPassabilityOverlay) {
      for (const tile of state.map.tiles) {
        if (
          tile.terrain === TerrainId.Landing ||
          tile.terrain === TerrainId.Ford ||
          tile.terrain === TerrainId.Bridge ||
          (tile.baseId !== -1 && state.bases[tile.baseId]?.type === 'port')
        ) {
          addPlate(tile.x, tile.y, 0x38bdf8, 0.48, 0.04);
        } else if (tile.baseId !== -1 && state.bases[tile.baseId]?.type === 'gate') {
          addPlate(tile.x, tile.y, 0xfacc15, 0.55, 0.05);
        }
      }
    }

    // 2. ZOC Aura
    if (overlays.showZocOverlay) {
      const zocSet = computeZocMap(state, state.activeForceId);
      for (const idx of zocSet) {
        const tile = state.map.tiles[idx];
        addPlate(tile.x, tile.y, 0xef4444, 0.28, 0.03);
      }
    }

    // 3. Reachable Hexes (Jade Green = free move, Amber = ZOC Halt)
    for (const [idx, rem] of overlays.reachableHexes.entries()) {
      const tile = state.map.tiles[idx];
      addPlate(tile.x, tile.y, rem === 0 ? 0xf59e0b : 0x22c55e, 0.42, 0.05);
    }

    // 4. Attackable / Stratagem Targets
    for (const idx of overlays.attackableHexes) {
      const tile = state.map.tiles[idx];
      addPlate(tile.x, tile.y, 0xdc2626, 0.52, 0.06);
    }

    // 5. Active Fire Cones
    for (const tile of state.map.tiles) {
      if (tile.fireTurns <= 0) continue;
      const { wx, wz } = hexToWorld(tile.x, tile.y);
      const sy = getTerrainHeight(tile.terrain);
      const fMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85 });
      const cone = new THREE.Mesh(this.fireConeGeo, fMat);
      cone.position.set(wx, sy + 0.55, wz);
      this.overlayGroup.add(cone);
    }

    // 6. 3D Hover Movement Path Waypoints
    if (overlays.hoveredPath && overlays.hoveredPath.length >= 2) {
      const pts: THREE.Vector3[] = overlays.hoveredPath.map((p) => {
        const tile = state.map.tiles[p.y * state.map.width + p.x];
        const { wx, wz } = hexToWorld(p.x, p.y);
        return new THREE.Vector3(wx, (tile ? getTerrainHeight(tile.terrain) : 0.4) + 0.32, wz);
      });
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const lineMat = new THREE.LineBasicMaterial({ color: 0xfacc15 });
      this.overlayGroup.add(new THREE.Line(lineGeo, lineMat));
    }

    // 7. Hovered & Selected Hexes
    if (overlays.hoveredPos) {
      addPlate(overlays.hoveredPos.x, overlays.hoveredPos.y, 0xffffff, 0.28, 0.07);
    }
    if (overlays.selectedPos) {
      addPlate(overlays.selectedPos.x, overlays.selectedPos.y, 0xfacc15, 0.55, 0.08);
    }
  }

  private renderEntities(state: GameState, nameMode: NameDisplayMode = 'en_th'): void {
    this.disposeGroup(this.entityGroup);
    this.clearDynamicTextures();

    // 1. Single-level City Facilities
    for (const fac of Object.values(state.facilities)) {
      const tile = state.map.tiles[fac.pos.y * state.map.width + fac.pos.x];
      const base = state.bases[fac.baseId];
      const fColor = parseHexColor(state.forces[base?.forceId ?? 0]?.color ?? '#94a3b8');
      const { wx, wz } = hexToWorld(fac.pos.x, fac.pos.y);
      const sy = tile ? getTerrainHeight(tile.terrain) : 0.4;

      const body = new THREE.Mesh(this.facBoxGeo, new THREE.MeshLambertMaterial({ color: 0xd6c7a9 }));
      body.position.set(wx, sy + 0.21, wz);
      this.entityGroup.add(body);

      const roof = new THREE.Mesh(this.facRoofGeo, new THREE.MeshLambertMaterial({ color: fColor }));
      roof.position.set(wx, sy + 0.56, wz);
      roof.rotation.y = Math.PI / 4;
      this.entityGroup.add(roof);

      const label = this.createBillboard([FACILITY_BADGE[fac.type]], {
        bg: 'rgba(18, 22, 28, 0.88)',
        border: '#e5c07b',
        textColor: '#fef3c7',
        scale: 1.35,
      });
      label.position.set(wx, sy + 1.25, wz);
      this.entityGroup.add(label);
    }

    // 2. Field Structures & Chain-Fire Traps
    for (const s of Object.values(state.structures)) {
      const tile = state.map.tiles[s.pos.y * state.map.width + s.pos.x];
      const { wx, wz } = hexToWorld(s.pos.x, s.pos.y);
      const sy = tile ? getTerrainHeight(tile.terrain) : 0.4;
      const isFireTrap = s.type === 'fireTrap' || s.type === 'fireBall' || s.type === 'flameOrb';
      const fColor = parseHexColor(state.forces[s.forceId]?.color ?? '#f97316');

      const mesh = new THREE.Mesh(
        isFireTrap ? this.fireConeGeo : this.facBoxGeo,
        new THREE.MeshLambertMaterial({ color: isFireTrap ? 0xea580c : fColor })
      );
      mesh.position.set(wx, sy + (isFireTrap ? 0.35 : 0.28), wz);
      if (isFireTrap) mesh.scale.set(0.7, 0.6, 0.7);
      this.entityGroup.add(mesh);

      const label = this.createBillboard([STRUCTURE_BADGE[s.type]], {
        bg: isFireTrap ? 'rgba(124, 45, 18, 0.92)' : 'rgba(20, 26, 35, 0.88)',
        border: isFireTrap ? '#f97316' : '#e5c07b',
        textColor: '#fef3c7',
        scale: 1.25,
      });
      label.position.set(wx, sy + 1.15, wz);
      this.entityGroup.add(label);
    }

    // 3. 3D Bases (Cities, Gates, Ports)
    for (const base of Object.values(state.bases)) {
      const tile = state.map.tiles[base.pos.y * state.map.width + base.pos.x];
      const { wx, wz } = hexToWorld(base.pos.x, base.pos.y);
      const sy = tile ? getTerrainHeight(tile.terrain) : 0.4;
      const force = state.forces[base.forceId];
      const fColor = parseHexColor(force?.color ?? '#94a3b8');

      if (base.type === 'city') {
        const wall = new THREE.Mesh(this.cityWallGeo, new THREE.MeshLambertMaterial({ color: 0x475569 }));
        wall.position.set(wx, sy + 0.36, wz);
        this.entityGroup.add(wall);

        const roof = new THREE.Mesh(this.cityRoofGeo, new THREE.MeshLambertMaterial({ color: fColor }));
        roof.position.set(wx, sy + 1.02, wz);
        roof.rotation.y = Math.PI / 4;
        this.entityGroup.add(roof);
      } else if (base.type === 'gate') {
        const gate = new THREE.Mesh(this.gateWallGeo, new THREE.MeshLambertMaterial({ color: 0x57534e }));
        gate.position.set(wx, sy + 0.31, wz);
        this.entityGroup.add(gate);

        const cap = new THREE.Mesh(this.facRoofGeo, new THREE.MeshLambertMaterial({ color: fColor }));
        cap.position.set(wx, sy + 0.78, wz);
        cap.rotation.y = Math.PI / 4;
        this.entityGroup.add(cap);
      } else {
        const dock = new THREE.Mesh(this.portDockGeo, new THREE.MeshLambertMaterial({ color: 0x785536 }));
        dock.position.set(wx, sy + 0.14, wz);
        this.entityGroup.add(dock);

        const roof = new THREE.Mesh(this.facRoofGeo, new THREE.MeshLambertMaterial({ color: fColor }));
        roof.position.set(wx, sy + 0.45, wz);
        roof.rotation.y = Math.PI / 4;
        this.entityGroup.add(roof);
      }

      const label = this.createBillboard(
        [base.name, base.forceId === 0 ? 'ว่าง' : `${(base.troops / 1000).toFixed(1)}k`],
        {
          bg: 'rgba(15, 20, 26, 0.92)',
          border: base.forceId === 0 ? '#94a3b8' : force?.color ?? '#e5c07b',
          textColor: base.forceId === 0 ? '#cbd5e1' : '#fefce8',
          scale: 2.15,
        }
      );
      label.position.set(wx, sy + 2.05, wz);
      this.entityGroup.add(label);
    }

    // 4. 3D Units (Base Pedestal + War Banner + Thai Officer Billboard)
    for (const unit of Object.values(state.units)) {
      const tile = state.map.tiles[unit.pos.y * state.map.width + unit.pos.x];
      const { wx, wz } = hexToWorld(unit.pos.x, unit.pos.y);
      const sy = tile ? getTerrainHeight(tile.terrain) : 0.4;
      const force = state.forces[unit.forceId];
      const fColor = parseHexColor(force?.color ?? '#cccccc');
      const leader = state.persons[unit.officerIds[0]];

      const ped = new THREE.Mesh(
        this.unitBaseGeo,
        new THREE.MeshLambertMaterial({
          color: unit.status === 'confused' ? 0xa855f7 : fColor,
          transparent: unit.actionDone,
          opacity: unit.actionDone ? 0.55 : 1,
        })
      );
      ped.position.set(wx, sy + 0.12, wz);
      this.entityGroup.add(ped);

      const pole = new THREE.Mesh(this.poleGeo, new THREE.MeshLambertMaterial({ color: 0xe5c07b }));
      pole.position.set(wx - 0.25, sy + 0.85, wz);
      this.entityGroup.add(pole);

      const flag = new THREE.Mesh(this.flagGeo, new THREE.MeshLambertMaterial({ color: fColor }));
      flag.position.set(wx + 0.12, sy + 1.32, wz);
      this.entityGroup.add(flag);

      const [nameLine1, nameLine2] = formatOfficerBannerLines(leader, nameMode);
      const billboardLines = nameLine2
        ? [
            `${WEAPON_BADGE[unit.weaponId]}·${nameLine1}`,
            `${nameLine2} · ${(unit.troops / 1000).toFixed(1)}k${unit.officerIds.length > 1 ? ` ×${unit.officerIds.length}` : ''}`,
          ]
        : [
            `${WEAPON_BADGE[unit.weaponId]}·${nameLine1}`,
            `${(unit.troops / 1000).toFixed(1)}k${unit.officerIds.length > 1 ? ` ×${unit.officerIds.length}` : ''}`,
          ];
      const label = this.createBillboard(
        billboardLines,
        {
          bg: unit.actionDone ? 'rgba(18, 22, 28, 0.7)' : 'rgba(18, 22, 28, 0.94)',
          border: unit.status === 'confused' ? '#c084fc' : force?.color ?? '#ffffff',
          textColor: '#ffffff',
          scale: 2.15,
        }
      );
      label.position.set(wx, sy + 2.35, wz);
      this.entityGroup.add(label);
    }
  }

  private spawnPendingFX(state: GameState): void {
    if (this.seenFxIds.size === 0 && state.recentFX.length > 0 && state.turn > 1) {
      for (const fx of state.recentFX) this.seenFxIds.add(fx.id);
      return;
    }

    for (const fx of state.recentFX) {
      if (this.seenFxIds.has(fx.id)) continue;
      this.seenFxIds.add(fx.id);
      const tile = state.map.tiles[fx.pos.y * state.map.width + fx.pos.x];
      const { wx, wz } = hexToWorld(fx.pos.x, fx.pos.y);
      const sy = (tile ? getTerrainHeight(tile.terrain) : 0.4) + 2.6;

      const sprite = this.createBillboard([fx.text], {
        bg: 'rgba(10, 12, 16, 0.92)',
        border: fx.color,
        textColor: fx.color,
        scale: fx.kind === 'crit' || fx.kind === 'capture' ? 2.5 : 2.1,
      });
      sprite.position.set(wx, sy, wz);
      this.fxGroup.add(sprite);
      this.activeFX.push({
        sprite,
        startY: sy,
        elapsedMs: 0,
        durationMs: fx.kind === 'crit' ? 1550 : 1200,
      });
    }
  }

  private tickFX(dt: number): void {
    for (let i = this.activeFX.length - 1; i >= 0; i--) {
      const fx = this.activeFX[i];
      fx.elapsedMs += dt;
      const t = Math.min(1, fx.elapsedMs / fx.durationMs);
      const easeOut = 1 - Math.pow(1 - t, 3);
      fx.sprite.position.y = fx.startY + easeOut * 2.2;
      fx.sprite.material.opacity = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;

      if (t >= 1) {
        this.fxGroup.remove(fx.sprite);
        fx.sprite.material.dispose();
        this.activeFX.splice(i, 1);
      }
    }
  }
}
