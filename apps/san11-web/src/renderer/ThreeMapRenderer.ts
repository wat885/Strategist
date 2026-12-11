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
import {
  analyzeMapVisuals,
  fbm2d,
  getNeighborOffset,
  getSeasonalTerrainRGB,
  getSeasonalTreeColors,
  hash2d,
  isHugeChinaScenario,
  isWaterTile,
  lerpRGB,
  MapVisualAnalysis,
  rgbToHexInt,
} from './terrainArt.js';
import { getCityTier, Rtk11Model3DCache } from './models/rtk11Models3D.js';

const HEX_R = 1.0;
const SQRT3 = Math.sqrt(3);
const HEX_W = SQRT3 * HEX_R;
const HEX_H = 2 * HEX_R;
const WATER_LEVEL = 0.2;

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

function hexToWorld(x: number, y: number): { wx: number; wz: number } {
  return {
    wx: HEX_W * (x + 0.5 * (y & 1)),
    wz: HEX_H * 0.75 * y,
  };
}

function worldToNearestHex(wx: number, wz: number, width: number, height: number): HexPos | null {
  const approxY = Math.round(wz / (HEX_H * 0.75));
  const approxX = Math.round(wx / HEX_W - 0.5 * (approxY & 1));
  let best: HexPos | null = null;
  let bestDistSq = HEX_R * HEX_R * 2.2;

  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = approxX + dx;
      const cy = approxY + dy;
      if (cx < 0 || cy < 0 || cx >= width || cy >= height) continue;
      const c = hexToWorld(cx, cy);
      const dSq = (wx - c.wx) * (wx - c.wx) + (wz - c.wz) * (wz - c.wz);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = { x: cx, y: cy };
      }
    }
  }
  return best;
}

function parseHexColor(hex: string): number {
  return parseInt(hex.replace('#', ''), 16) || 0xcccccc;
}

/**
 * Generates a subtle tileable parchment/stone grain texture to give the 3D heightfield tactile RTK11 brush feel!
 */
function createTerrainGrainTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm2d(x * 0.08, y * 0.08, 3);
      const fine = hash2d(x, y);
      const shade = Math.round(218 + (n - 0.5) * 44 + (fine - 0.5) * 18);
      const i = (y * size + x) * 4;
      img.data[i] = Math.min(255, Math.max(0, shade));
      img.data[i + 1] = Math.min(255, Math.max(0, shade - 2));
      img.data[i + 2] = Math.min(255, Math.max(0, shade - 6));
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(36, 36);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const WATER_VERTEX_SHADER = `
  varying vec3 vWorldPos;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const WATER_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  uniform vec3 uSunColor;
  varying vec3 vWorldPos;
  varying vec2 vUv;

  void main() {
    vec2 p = vWorldPos.xz;
    float w1 = sin(p.x * 1.15 + uTime * 1.35 + sin(p.y * 0.7) * 1.4);
    float w2 = cos(p.y * 1.35 - uTime * 1.05 + sin(p.x * 0.65) * 1.2);
    float w3 = sin((p.x + p.y) * 2.1 - uTime * 1.9);
    float wave = (w1 + w2) * 0.35 + w3 * 0.18;

    vec3 col = mix(uDeepColor, uShallowColor, clamp(0.45 + wave * 0.35, 0.0, 1.0));
    float spec = smoothstep(0.62, 0.96, wave);
    col += uSunColor * spec * 0.28;

    gl_FragColor = vec4(col, 0.80);
  }
`;

interface Active3DFX {
  sprite: THREE.Sprite;
  startY: number;
  elapsedMs: number;
  durationMs: number;
}

/**
 * Full 3D Three.js Realistic RTK11 Continuous Heightfield & Animated Water Renderer implementing IMapRenderer.
 * Features:
 * - Continuous 3D sculpted terrain mesh with seamless biome blending, elevation hillshading & seasonal snow!
 * - Custom GLSL animated flowing water shader with wave interference & sunlight shimmer!
 * - Multi-part 3D Han Dynasty Citadels (walls, 4 corner towers, 2-tier pagoda roof), Canyon Gates & Sailboat Ports!
 * - Layered 3D seasonal pine/autumn/peach-blossom forests, jagged alpine cliff peaks & 3D weather particles!
 */
export class ThreeMapRenderer implements IMapRenderer {
  private containerEl: HTMLElement | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(44, 1, 0.5, 450);
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.35);

  private staticGroup = new THREE.Group();
  private overlayGroup = new THREE.Group();
  private entityGroup = new THREE.Group();
  private fxGroup = new THREE.Group();

  private terrainMesh: THREE.Mesh | null = null;
  private waterMaterial: THREE.ShaderMaterial | null = null;
  private weatherPoints: THREE.Points | null = null;
  private weatherVelocities: Float32Array | null = null;
  private grainTexture: THREE.CanvasTexture | null = null;

  private cachedAnalysisKey = '';
  private cachedAnalysis: MapVisualAnalysis | null = null;

  private dirLight = new THREE.DirectionalLight(0xfff1d6, 1.45);
  private fillLight = new THREE.DirectionalLight(0x93c5fd, 0.35);
  private hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x2c342b, 0.82);

  // Orbit Camera State
  private target = new THREE.Vector3(38, 0, 38);
  private yaw = 0;
  private pitch = 0.82;
  private distance = 28;

  private pointerMode: 'none' | 'pan' | 'orbit' | 'pinch' = 'none';
  private dragMoved = false;
  private startX = 0;
  private startY = 0;
  private startTarget = new THREE.Vector3();
  private startYaw = 0;
  private startPitch = 0;
  private activePointers = new Map<number, { x: number; y: number }>();
  private pinchStartDist = 0;
  private pinchStartDistance = 28;
  private pinchStartMidX = 0;
  private pinchStartMidY = 0;
  private cleanupInputs: (() => void) | null = null;

  private rafId = 0;
  private lastTime = 0;
  private animTime = 0;
  private lastMapKey = '';
  private lastSeason: Season | null = null;
  private lastState: GameState | null = null;
  private lastOverlays: MapOverlayState | null = null;

  private activeFX: Active3DFX[] = [];
  private seenFxIds = new Set<string>();
  private disposableTextures: THREE.Texture[] = [];

  private onHexClick: (pos: HexPos) => void = () => {};
  private onHexHover: (pos: HexPos | null) => void = () => {};

  // Shared reusable geometries + RTK11 procedural 3D model cache
  private hexPlateGeo = new THREE.CylinderGeometry(HEX_R * 0.93, HEX_R * 0.93, 0.05, 6);
  private facBoxGeo = new THREE.BoxGeometry(0.76, 0.42, 0.76);
  private fireConeGeo = new THREE.ConeGeometry(0.42, 1.05, 6);
  private modelCache = new Rtk11Model3DCache();
  private animatedNodes: THREE.Object3D[] = [];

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
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    this.renderer = renderer;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    this.scene.background = new THREE.Color(0x16222c);
    this.scene.fog = new THREE.FogExp2(0x182530, 0.0068);

    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();

    this.dirLight.position.set(55, 85, 40);
    this.fillLight.position.set(-45, 35, -35);
    this.scene.add(this.hemiLight);
    this.scene.add(this.dirLight);
    this.scene.add(this.fillLight);
    this.scene.add(this.staticGroup);
    this.scene.add(this.overlayGroup);
    this.scene.add(this.entityGroup);
    this.scene.add(this.fxGroup);

    this.grainTexture = createTerrainGrainTexture();
    this.buildWeatherParticles('summer');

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
      this.animTime += dt * 0.001;
      if (this.waterMaterial) {
        this.waterMaterial.uniforms.uTime.value = this.animTime;
      }
      this.tickWeatherParticles(dt * 0.001);
      this.tickAnimatedEntities();
      this.tickFX(dt);
      this.renderer?.render(this.scene, this.camera);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  unmount(): void {
    cancelAnimationFrame(this.rafId);
    this.cleanupInputs?.();
    this.cleanupInputs = null;
    this.activePointers.clear();
    window.removeEventListener('resize', this.resizeHandler);
    window.removeEventListener('keydown', this.keyHandler);
    this.clearDynamicTextures();
    this.grainTexture?.dispose();
    this.grainTexture = null;
    if (this.weatherPoints) {
      this.scene.remove(this.weatherPoints);
      this.weatherPoints.geometry.dispose();
      (this.weatherPoints.material as THREE.Material).dispose();
      this.weatherPoints = null;
    }
    this.disposeGroup(this.staticGroup);
    this.disposeGroup(this.overlayGroup);
    this.clearEntityGroup();
    this.disposeGroup(this.fxGroup);
    this.modelCache.disposeAll();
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
      this.buildWeatherParticles(state.date.season);
      this.lastSeason = state.date.season;
    }

    const analysisKey = `${state.scenarioId}_${state.map.width}x${state.map.height}`;
    if (analysisKey !== this.cachedAnalysisKey || !this.cachedAnalysis) {
      this.cachedAnalysis = analyzeMapVisuals(state.map);
      this.cachedAnalysisKey = analysisKey;
    }

    const mapKey = `${analysisKey}_${state.date.season}_${overlays.showGridLines}`;
    if (mapKey !== this.lastMapKey) {
      this.buildContinuous3DTerrain(state, this.cachedAnalysis, overlays.showGridLines);
      this.lastMapKey = mapKey;
    }

    this.renderOverlays(state, overlays);
    this.renderEntities(state, overlays.nameDisplayMode ?? 'en_th');
    this.spawnPendingFX(state);
  }

  private getSurfaceY(x: number, y: number): number {
    if (!this.cachedAnalysis || !this.lastState) return 0.4;
    const idx = y * this.lastState.map.width + x;
    const e = this.cachedAnalysis.elevation[idx] ?? 0.4;
    return Math.max(WATER_LEVEL + 0.04, e);
  }

  private applySeasonalLighting(season: Season): void {
    if (season === 'spring') {
      this.dirLight.color.setHex(0xfff8e7);
      this.dirLight.intensity = 1.45;
      this.hemiLight.color.setHex(0xe0f2fe);
      this.scene.background = new THREE.Color(0x18262e);
      this.scene.fog = new THREE.FogExp2(0x1b2b33, 0.0064);
    } else if (season === 'summer') {
      this.dirLight.color.setHex(0xfff1cc);
      this.dirLight.intensity = 1.55;
      this.hemiLight.color.setHex(0xdbeafe);
      this.scene.background = new THREE.Color(0x16242f);
      this.scene.fog = new THREE.FogExp2(0x1a2833, 0.006);
    } else if (season === 'autumn') {
      this.dirLight.color.setHex(0xffd6a5);
      this.dirLight.intensity = 1.4;
      this.hemiLight.color.setHex(0xfef3c7);
      this.scene.background = new THREE.Color(0x231e1a);
      this.scene.fog = new THREE.FogExp2(0x26201b, 0.0068);
    } else {
      this.dirLight.color.setHex(0xdbeafe);
      this.dirLight.intensity = 1.25;
      this.hemiLight.color.setHex(0xf1f5f9);
      this.scene.background = new THREE.Color(0x1b2633);
      this.scene.fog = new THREE.FogExp2(0x1e2a38, 0.0076);
    }
  }

  private buildWeatherParticles(season: Season): void {
    if (this.weatherPoints) {
      this.scene.remove(this.weatherPoints);
      this.weatherPoints.geometry.dispose();
      (this.weatherPoints.material as THREE.Material).dispose();
    }

    const count = season === 'winter' ? 280 : season === 'summer' ? 110 : 180;
    const positions = new Float32Array(count * 3);
    const vels = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (hash2d(i, 1) - 0.5) * 44;
      positions[i * 3 + 1] = 1.5 + hash2d(i, 2) * 16;
      positions[i * 3 + 2] = (hash2d(i, 3) - 0.5) * 44;
      vels[i * 3] = 0.8 + hash2d(i, 4) * 1.4;
      vels[i * 3 + 1] = season === 'winter' ? -(1.4 + hash2d(i, 5) * 1.4) : -(0.7 + hash2d(i, 5) * 0.9);
      vels[i * 3 + 2] = (hash2d(i, 6) - 0.5) * 1.1;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const color =
      season === 'spring'
        ? 0xf9a8d4
        : season === 'autumn'
          ? 0xf59e0b
          : season === 'winter'
            ? 0xf8fafc
            : 0xfef08a;

    const mat = new THREE.PointsMaterial({
      color,
      size: season === 'winter' ? 0.24 : 0.28,
      transparent: true,
      opacity: season === 'summer' ? 0.42 : 0.78,
      depthWrite: false,
    });

    this.weatherVelocities = vels;
    this.weatherPoints = new THREE.Points(geo, mat);
    this.scene.add(this.weatherPoints);
  }

  private tickWeatherParticles(dt: number): void {
    if (!this.weatherPoints || !this.weatherVelocities) return;
    const posAttr = this.weatherPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const vels = this.weatherVelocities;
    const count = arr.length / 3;

    this.weatherPoints.position.set(this.target.x, 0, this.target.z);

    for (let i = 0; i < count; i++) {
      let x = arr[i * 3] + vels[i * 3] * dt;
      let y = arr[i * 3 + 1] + vels[i * 3 + 1] * dt;
      let z = arr[i * 3 + 2] + vels[i * 3 + 2] * dt;

      if (y < 0.4) {
        y = 16.5;
        x = (hash2d(i + Math.floor(this.animTime * 10), 1) - 0.5) * 44;
        z = (hash2d(i + Math.floor(this.animTime * 10), 3) - 0.5) * 44;
      }
      if (x > 22) x = -22;
      if (z > 22) z = -22;
      if (z < -22) z = 22;

      arr[i * 3] = x;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = z;
    }
    posAttr.needsUpdate = true;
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
    if (!this.containerEl || !this.lastState) return null;
    const rect = this.containerEl.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);

    if (this.terrainMesh) {
      const hits = this.raycaster.intersectObject(this.terrainMesh, false);
      if (hits.length > 0) {
        const pt = hits[0].point;
        return worldToNearestHex(pt.x, pt.z, this.lastState.map.width, this.lastState.map.height);
      }
    }

    const fallbackPt = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.groundPlane, fallbackPt)) {
      return worldToNearestHex(
        fallbackPt.x,
        fallbackPt.z,
        this.lastState.map.width,
        this.lastState.map.height
      );
    }
    return null;
  }

  private bindInputs(canvas: HTMLCanvasElement): void {
    const onContextMenu = (e: Event) => e.preventDefault();

    const startPinch = () => {
      const pts = Array.from(this.activePointers.values());
      if (pts.length < 2) return;
      this.pointerMode = 'pinch';
      this.dragMoved = true;
      this.pinchStartDist = Math.max(10, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
      this.pinchStartDistance = this.distance;
      this.pinchStartMidX = (pts[0].x + pts[1].x) * 0.5;
      this.pinchStartMidY = (pts[0].y + pts[1].y) * 0.5;
      this.startYaw = this.yaw;
      this.startPitch = this.pitch;
    };

    const onPointerDown = (e: PointerEvent) => {
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.activePointers.size >= 2) {
        startPinch();
        return;
      }

      this.dragMoved = false;
      this.startX = e.clientX;
      this.startY = e.clientY;
      this.startTarget.copy(this.target);
      this.startYaw = this.yaw;
      this.startPitch = this.pitch;

      if (e.button === 2 || e.shiftKey) {
        this.pointerMode = 'orbit';
      } else if (e.button === 0) {
        this.pointerMode = 'pan';
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (this.activePointers.has(e.pointerId)) {
        this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (this.pointerMode === 'pinch' && this.activePointers.size >= 2) {
        const pts = Array.from(this.activePointers.values());
        const dist = Math.max(10, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
        const midX = (pts[0].x + pts[1].x) * 0.5;
        const midY = (pts[0].y + pts[1].y) * 0.5;
        this.distance = Math.max(10, Math.min(82, this.pinchStartDistance * (this.pinchStartDist / dist)));
        this.yaw = this.startYaw - (midX - this.pinchStartMidX) * 0.006;
        this.pitch = Math.max(0.36, Math.min(1.32, this.startPitch + (midY - this.pinchStartMidY) * 0.005));
        this.updateCamera();
        return;
      }

      if (this.pointerMode === 'none') {
        if (e.target === canvas && e.pointerType === 'mouse') {
          this.onHexHover(this.screenToHex(e.clientX, e.clientY));
        }
        return;
      }

      const dx = e.clientX - this.startX;
      const dy = e.clientY - this.startY;
      if (Math.hypot(dx, dy) > 6) this.dragMoved = true;

      if (this.pointerMode === 'orbit') {
        this.yaw = this.startYaw - dx * 0.007;
        this.pitch = Math.max(0.36, Math.min(1.32, this.startPitch + dy * 0.006));
        this.updateCamera();
      } else if (this.pointerMode === 'pan') {
        const panScale = this.distance * 0.00145;
        const cosY = Math.cos(this.yaw);
        const sinY = Math.sin(this.yaw);
        const moveX = (-dx * cosY - dy * sinY) * panScale;
        const moveZ = (dx * sinY - dy * cosY) * panScale;
        this.target.set(this.startTarget.x + moveX, 0, this.startTarget.z + moveZ);
        this.updateCamera();
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size === 1) {
        const remaining = Array.from(this.activePointers.values())[0];
        this.pointerMode = 'pan';
        this.dragMoved = true;
        this.startX = remaining.x;
        this.startY = remaining.y;
        this.startTarget.copy(this.target);
        return;
      }
      const wasPanClick = this.pointerMode === 'pan' && !this.dragMoved;
      this.pointerMode = 'none';
      if (wasPanClick && e.target === canvas) {
        const hex = this.screenToHex(e.clientX, e.clientY);
        if (hex) this.onHexClick(hex);
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 1.1 : 0.91;
      this.distance = Math.max(10, Math.min(82, this.distance * factor));
      this.updateCamera();
    };

    canvas.addEventListener('contextmenu', onContextMenu);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    this.cleanupInputs = () => {
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
    };
  }

  private disposeGroup(group: THREE.Group): void {
    while (group.children.length > 0) {
      const obj = group.children.pop()!;
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.InstancedMesh).isInstancedMesh || (obj as THREE.LineSegments).isLineSegments) {
        const m = obj as THREE.Mesh;
        if (m.geometry && m.geometry !== this.hexPlateGeo && m.geometry !== this.facBoxGeo && m.geometry !== this.fireConeGeo) {
          m.geometry.dispose();
        }
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material?.dispose();
      } else if ((obj as THREE.Sprite).isSprite) {
        (obj as THREE.Sprite).material.dispose();
      }
    }
  }

  /**
   * Clears entityGroup without disposing shared geometries/materials owned by modelCache!
   */
  private clearEntityGroup(): void {
    this.animatedNodes = [];
    while (this.entityGroup.children.length > 0) {
      const obj = this.entityGroup.children.pop()!;
      if ((obj as THREE.Sprite).isSprite) {
        (obj as THREE.Sprite).material.dispose();
      } else if (obj.userData.ownedMat && (obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material?.dispose();
      }
    }
  }

  /**
   * Animates waving flags, bobbing warships/junks, spinning confusion halos & pulsing damage smoke at 60 FPS!
   */
  private tickAnimatedEntities(): void {
    const t = this.animTime;
    for (let i = 0; i < this.animatedNodes.length; i++) {
      const node = this.animatedNodes[i];
      const kind = node.userData.animKind as string;
      const phase = (node.userData.phase as number) ?? 0;
      if (kind === 'flag') {
        node.rotation.y = Math.sin(t * 4.2 + phase) * 0.24;
      } else if (kind === 'bobbing') {
        const baseY = (node.userData.baseY as number) ?? 0;
        node.position.y = baseY + Math.sin(t * 2.4 + phase) * 0.05;
        node.rotation.z = Math.sin(t * 1.9 + phase) * 0.04;
      } else if (kind === 'spin') {
        node.rotation.z = t * 2.6;
      } else if (kind === 'smoke') {
        const baseScale = (node.userData.baseScale as number) ?? 1;
        const s = baseScale * (0.85 + Math.sin(t * 3.5 + phase) * 0.22);
        node.scale.setScalar(s);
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
   * Builds a Continuous 3D Sculpted Heightfield Terrain Mesh + GLSL Animated Water +
   * Auto-Connected Roads + Layered 3D Seasonal Forests + Jagged 3D Mountain Peaks!
   */
  private buildContinuous3DTerrain(
    state: GameState,
    analysis: MapVisualAnalysis,
    showGridLines: boolean
  ): void {
    this.disposeGroup(this.staticGroup);
    this.waterMaterial = null;

    const { width, height, tiles } = state.map;
    const season = state.date.season;
    const isHuge = isHugeChinaScenario(state);

    const mapWorldW = width * HEX_W + HEX_W;
    const mapWorldH = height * HEX_H * 0.75 + HEX_H;

    // 1. Continuous Sculpted Heightfield Mesh (seamless rolling hills, valleys, canyons & riverbeds!)
    const segX = isHuge ? 220 : Math.min(180, width * 2);
    const segZ = isHuge ? 220 : Math.min(180, height * 2);
    const planeGeo = new THREE.PlaneGeometry(mapWorldW, mapWorldH, segX, segZ);
    planeGeo.rotateX(-Math.PI / 2);
    planeGeo.translate(mapWorldW * 0.5 - HEX_W * 0.5, 0, mapWorldH * 0.5 - HEX_H * 0.5);

    const posAttr = planeGeo.attributes.position as THREE.BufferAttribute;
    const vertCount = posAttr.count;
    const colors = new Float32Array(vertCount * 3);

    for (let i = 0; i < vertCount; i++) {
      const wx = posAttr.getX(i);
      const wz = posAttr.getZ(i);

      // Inverse-distance weighted smooth sample across nearest 3x3 hexes!
      const approxY = Math.round(wz / (HEX_H * 0.75));
      const approxX = Math.round(wx / HEX_W - 0.5 * (approxY & 1));

      let sumH = 0;
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let sumW = 0;

      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const hx = Math.max(0, Math.min(width - 1, approxX + dx));
          const hy = Math.max(0, Math.min(height - 1, approxY + dy));
          const c = hexToWorld(hx, hy);
          const distSq = (wx - c.wx) * (wx - c.wx) + (wz - c.wz) * (wz - c.wz);
          const w = 1 / (distSq * 1.45 + 0.16);
          const tidx = hy * width + hx;
          const tile = tiles[tidx];
          const latRatio = hy / Math.max(1, height - 1);

          let hVal = analysis.elevation[tidx];
          if (tile.terrain === TerrainId.Cliff) {
            // Dramatic alpine relief scaling with ridge depth
            const depth = analysis.cliffDepth[tidx];
            hVal = (depth >= 3 ? 3.5 : depth === 2 ? 2.75 : 1.85) + analysis.noise[tidx] * 0.85;
          }

          let rgb = getSeasonalTerrainRGB(tile.terrain, season, latRatio, analysis.noise[tidx], isHuge);
          if (tile.terrain === TerrainId.Cliff && (analysis.cliffDepth[tidx] >= 2 || season === 'winter')) {
            rgb = lerpRGB(rgb, [232, 240, 248], season === 'winter' ? 0.65 : 0.35);
          }

          sumH += hVal * w;
          sumR += rgb[0] * w;
          sumG += rgb[1] * w;
          sumB += rgb[2] * w;
          sumW += w;
        }
      }

      const microRelief = (fbm2d(wx * 0.35, wz * 0.35, 2) - 0.5) * 0.22;
      const finalY = sumH / sumW + microRelief;
      posAttr.setY(i, finalY);

      let r = sumR / sumW;
      let g = sumG / sumW;
      let b = sumB / sumW;

      // Alpine snow peaks above y = 2.65
      if (finalY > 2.55) {
        const snowK = Math.min(0.85, (finalY - 2.55) * 0.72);
        r = r + (236 - r) * snowK;
        g = g + (242 - g) * snowK;
        b = b + (248 - b) * snowK;
      } else if (finalY > 0.08 && finalY < 0.28) {
        // Warm sandy embankment right along waterline
        const shoreK = 1 - Math.abs(finalY - 0.18) / 0.11;
        r = r + (192 - r) * shoreK * 0.32;
        g = g + (172 - g) * shoreK * 0.32;
        b = b + (128 - b) * shoreK * 0.32;
      }

      colors[i * 3] = r / 255;
      colors[i * 3 + 1] = g / 255;
      colors[i * 3 + 2] = b / 255;
    }

    planeGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    planeGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.grainTexture ?? undefined,
      roughness: 0.92,
      metalness: 0.02,
    });
    const terrainMesh = new THREE.Mesh(planeGeo, terrainMat);
    this.terrainMesh = terrainMesh;
    this.staticGroup.add(terrainMesh);

    // 2. Custom GLSL Animated Water Plane (Yellow River / Yangtze / East China Sea!)
    const waterGeo = new THREE.PlaneGeometry(mapWorldW + 8, mapWorldH + 8);
    waterGeo.rotateX(-Math.PI / 2);
    waterGeo.translate(mapWorldW * 0.5 - HEX_W * 0.5, WATER_LEVEL, mapWorldH * 0.5 - HEX_H * 0.5);

    const deepHex = season === 'winter' ? 0x12344d : 0x15445e;
    const shallowHex = season === 'winter' ? 0x265c78 : 0x2d7f96;
    const sunHex = season === 'autumn' ? 0xffd7a8 : 0xe0f7ff;

    const waterMat = new THREE.ShaderMaterial({
      vertexShader: WATER_VERTEX_SHADER,
      fragmentShader: WATER_FRAGMENT_SHADER,
      transparent: true,
      uniforms: {
        uTime: { value: this.animTime },
        uDeepColor: { value: new THREE.Color(deepHex) },
        uShallowColor: { value: new THREE.Color(shallowHex) },
        uSunColor: { value: new THREE.Color(sunHex) },
      },
    });
    this.waterMaterial = waterMat;
    this.staticGroup.add(new THREE.Mesh(waterGeo, waterMat));

    // 3. Auto-Connected 3D Imperial Road Ribbons (InstancedMesh)
    const roadSegments: Array<{ mx: number; mz: number; y: number; rot: number; len: number; isBridge: boolean }> = [];
    const cliffTiles: Array<{ wx: number; wz: number; y: number; depth: number; seed: number }> = [];
    const forestTiles: Array<{ wx: number; wz: number; y: number; lat: number; seed: number }> = [];

    for (let i = 0; i < tiles.length; i++) {
      const tile = tiles[i];
      const { wx, wz } = hexToWorld(tile.x, tile.y);
      const surfY = Math.max(WATER_LEVEL + 0.06, analysis.elevation[i]);

      if (tile.terrain === TerrainId.Road || tile.terrain === TerrainId.Bridge) {
        const mask = analysis.roadMask[i];
        for (let d = 0; d < 3; d++) {
          // Only draw dirs 0,1,2 to avoid duplicating segments!
          if ((mask & (1 << d)) === 0) continue;
          const [dx, dy] = getNeighborOffset(tile.y, d);
          const nx = tile.x + dx;
          const ny = tile.y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const nb = hexToWorld(nx, ny);
          const nY = Math.max(WATER_LEVEL + 0.06, analysis.elevation[ny * width + nx]);
          roadSegments.push({
            mx: (wx + nb.wx) * 0.5,
            mz: (wz + nb.wz) * 0.5,
            y: Math.max(surfY, nY) + 0.05,
            rot: Math.atan2(nb.wx - wx, nb.wz - wz),
            len: Math.hypot(nb.wx - wx, nb.wz - wz),
            isBridge: tile.terrain === TerrainId.Bridge,
          });
        }
      } else if (tile.terrain === TerrainId.Cliff) {
        cliffTiles.push({
          wx,
          wz,
          y: surfY,
          depth: analysis.cliffDepth[i],
          seed: hash2d(tile.x * 13, tile.y * 19),
        });
      } else if (tile.terrain === TerrainId.Forest) {
        forestTiles.push({
          wx,
          wz,
          y: surfY,
          lat: tile.y / Math.max(1, height - 1),
          seed: hash2d(tile.x * 7, tile.y * 11),
        });
      }
    }

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    if (roadSegments.length > 0) {
      const roadGeo = new THREE.BoxGeometry(0.36, 0.05, 1.0);
      const roadMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
      const roadMesh = new THREE.InstancedMesh(roadGeo, roadMat, roadSegments.length);
      roadSegments.forEach((seg, idx) => {
        dummy.position.set(seg.mx, seg.y, seg.mz);
        dummy.rotation.set(0, seg.rot, 0);
        dummy.scale.set(seg.isBridge ? 1.35 : 1.0, seg.isBridge ? 1.8 : 1.0, seg.len * 1.04);
        dummy.updateMatrix();
        roadMesh.setMatrixAt(idx, dummy.matrix);
        color.setHex(seg.isBridge ? 0x8d5e32 : 0xc4aa78);
        roadMesh.setColorAt(idx, color);
      });
      roadMesh.instanceMatrix.needsUpdate = true;
      if (roadMesh.instanceColor) roadMesh.instanceColor.needsUpdate = true;
      this.staticGroup.add(roadMesh);
    }

    // 4. Jagged Multi-Scale 3D Alpine Mountain Crags on Cliff Spines
    if (cliffTiles.length > 0) {
      const peakGeo = new THREE.ConeGeometry(HEX_R * 0.96, 2.2, 5);
      const peakMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
      const peakMesh = new THREE.InstancedMesh(peakGeo, peakMat, cliffTiles.length);
      cliffTiles.forEach((c, idx) => {
        const scaleH = (c.depth >= 3 ? 1.45 : c.depth === 2 ? 1.15 : 0.78) + c.seed * 0.35;
        dummy.position.set(c.wx, c.y + 0.45 * scaleH, c.wz);
        dummy.scale.set(0.95 + c.seed * 0.35, scaleH, 0.95 + c.seed * 0.35);
        dummy.rotation.set(0, c.seed * Math.PI * 2, 0);
        dummy.updateMatrix();
        peakMesh.setMatrixAt(idx, dummy.matrix);
        const snowTint = c.depth >= 3 || season === 'winter';
        color.setHex(snowTint ? 0x8a99a8 : 0x454f59);
        peakMesh.setColorAt(idx, color);
      });
      peakMesh.instanceMatrix.needsUpdate = true;
      if (peakMesh.instanceColor) peakMesh.instanceColor.needsUpdate = true;
      this.staticGroup.add(peakMesh);
    }

    // 5. Layered 3D Seasonal Forests (Timber Trunks + Multi-Color Seasonal Foliage Canopies!)
    if (forestTiles.length > 0) {
      const offsets = isHuge
        ? [[0.0, 0.0]]
        : [
            [-0.34, -0.22],
            [0.34, -0.14],
            [0.02, 0.32],
          ];
      const totalTrees = forestTiles.length * offsets.length;
      const trunkGeo = new THREE.CylinderGeometry(0.055, 0.08, 0.36, 5);
      const trunkMat = new THREE.MeshLambertMaterial({ color: 0x4a3423 });
      const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, totalTrees);

      const canopyGeo = new THREE.ConeGeometry(isHuge ? 0.42 : 0.33, 0.96, 6);
      const canopyMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
      const canopyMesh = new THREE.InstancedMesh(canopyGeo, canopyMat, totalTrees);

      let ti = 0;
      for (const f of forestTiles) {
        for (let k = 0; k < offsets.length; k++) {
          const [ox, oz] = offsets[k];
          const treeScale = 0.85 + ((ti * 17) % 10) * 0.035;
          const pal = getSeasonalTreeColors(season, f.lat, (f.seed + k * 0.31) % 1);

          dummy.position.set(f.wx + ox, f.y + 0.16 * treeScale, f.wz + oz);
          dummy.scale.set(treeScale, treeScale, treeScale);
          dummy.rotation.set(0, ti * 0.9, 0);
          dummy.updateMatrix();
          trunkMesh.setMatrixAt(ti, dummy.matrix);

          dummy.position.set(f.wx + ox, f.y + 0.62 * treeScale, f.wz + oz);
          dummy.updateMatrix();
          canopyMesh.setMatrixAt(ti, dummy.matrix);

          color.setHex(rgbToHexInt(pal.blossom ?? pal.mid));
          canopyMesh.setColorAt(ti, color);
          ti++;
        }
      }
      trunkMesh.instanceMatrix.needsUpdate = true;
      canopyMesh.instanceMatrix.needsUpdate = true;
      if (canopyMesh.instanceColor) canopyMesh.instanceColor.needsUpdate = true;
      this.staticGroup.add(trunkMesh);
      this.staticGroup.add(canopyMesh);
    }

    // 6. Optional Crisp Projected Hex Grid Overlay (1 single LineSegments draw call!)
    if (showGridLines && !isHuge) {
      const gridVerts: number[] = [];
      for (let i = 0; i < tiles.length; i++) {
        const tile = tiles[i];
        if (tile.terrain === TerrainId.Cliff || isWaterTile(tile.terrain)) continue;
        const { wx, wz } = hexToWorld(tile.x, tile.y);
        const y = Math.max(WATER_LEVEL + 0.08, analysis.elevation[i]) + 0.07;
        for (let s = 0; s < 6; s++) {
          const a1 = (Math.PI / 180) * (60 * s - 30);
          const a2 = (Math.PI / 180) * (60 * (s + 1) - 30);
          gridVerts.push(
            wx + HEX_R * 0.98 * Math.cos(a1),
            y,
            wz + HEX_R * 0.98 * Math.sin(a1),
            wx + HEX_R * 0.98 * Math.cos(a2),
            y,
            wz + HEX_R * 0.98 * Math.sin(a2)
          );
        }
      }
      const gridGeo = new THREE.BufferGeometry();
      gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridVerts, 3));
      const gridMat = new THREE.LineBasicMaterial({ color: 0x101820, transparent: true, opacity: 0.24 });
      this.staticGroup.add(new THREE.LineSegments(gridGeo, gridMat));
    }
  }

  private renderOverlays(state: GameState, overlays: MapOverlayState): void {
    this.disposeGroup(this.overlayGroup);

    const addPlate = (x: number, y: number, colorHex: number, opacity: number, yLift = 0.08) => {
      const { wx, wz } = hexToWorld(x, y);
      const surfaceY = this.getSurfaceY(x, y) + yLift;
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity,
      });
      const mesh = new THREE.Mesh(this.hexPlateGeo, mat);
      mesh.position.set(wx, surfaceY, wz);
      this.overlayGroup.add(mesh);
    };

    if (overlays.showTerritoryOverlay) {
      for (const tile of state.map.tiles) {
        if (tile.areaId === -1 || tile.terrain === TerrainId.Cliff) continue;
        const base = state.bases[tile.areaId];
        const force = base ? state.forces[base.forceId] : null;
        if (force) addPlate(tile.x, tile.y, parseHexColor(force.color), 0.17, 0.04);
      }
    }

    if (overlays.showPassabilityOverlay) {
      for (const tile of state.map.tiles) {
        if (
          tile.terrain === TerrainId.Landing ||
          tile.terrain === TerrainId.Ford ||
          tile.terrain === TerrainId.Bridge ||
          (tile.baseId !== -1 && state.bases[tile.baseId]?.type === 'port')
        ) {
          addPlate(tile.x, tile.y, 0x38bdf8, 0.5, 0.07);
        } else if (tile.baseId !== -1 && state.bases[tile.baseId]?.type === 'gate') {
          addPlate(tile.x, tile.y, 0xfacc15, 0.58, 0.09);
        }
      }
    }

    if (overlays.showZocOverlay) {
      const zocSet = computeZocMap(state, state.activeForceId);
      for (const idx of zocSet) {
        const tile = state.map.tiles[idx];
        addPlate(tile.x, tile.y, 0xef4444, 0.28, 0.05);
      }
    }

    for (const [idx, rem] of overlays.reachableHexes.entries()) {
      const tile = state.map.tiles[idx];
      addPlate(tile.x, tile.y, rem === 0 ? 0xf59e0b : 0x22c55e, 0.44, 0.08);
    }

    for (const idx of overlays.attackableHexes) {
      const tile = state.map.tiles[idx];
      addPlate(tile.x, tile.y, 0xdc2626, 0.54, 0.1);
    }

    for (const tile of state.map.tiles) {
      if (tile.fireTurns > 0) {
        const { wx, wz } = hexToWorld(tile.x, tile.y);
        const sy = this.getSurfaceY(tile.x, tile.y);
        const fireMesh = new THREE.Mesh(
          this.fireConeGeo,
          new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.88 })
        );
        fireMesh.position.set(wx, sy + 0.52, wz);
        this.overlayGroup.add(fireMesh);
      }
    }

    if (overlays.hoveredPath && overlays.hoveredPath.length >= 2) {
      const pts = overlays.hoveredPath.map((p) => {
        const { wx, wz } = hexToWorld(p.x, p.y);
        return new THREE.Vector3(wx, this.getSurfaceY(p.x, p.y) + 0.34, wz);
      });
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const lineMat = new THREE.LineBasicMaterial({ color: 0xfef08a, linewidth: 2 });
      this.overlayGroup.add(new THREE.Line(lineGeo, lineMat));
    }

    if (overlays.hoveredPos) {
      addPlate(overlays.hoveredPos.x, overlays.hoveredPos.y, 0xffffff, 0.32, 0.11);
    }

    if (overlays.selectedPos) {
      addPlate(overlays.selectedPos.x, overlays.selectedPos.y, 0xfacc15, 0.52, 0.13);
    }
  }

  private renderEntities(state: GameState, nameMode: NameDisplayMode = 'en_th'): void {
    this.clearEntityGroup();
    this.clearDynamicTextures();

    // 1. Distinct Single-Level RTK11 Facilities on DevSlots (10 architectural types!)
    for (const fac of Object.values(state.facilities)) {
      const base = state.bases[fac.baseId];
      const fColor = base ? parseHexColor(state.forces[base.forceId]?.color ?? '#94a3b8') : 0x94a3b8;
      const { wx, wz } = hexToWorld(fac.pos.x, fac.pos.y);
      const sy = this.getSurfaceY(fac.pos.x, fac.pos.y);

      const facModel = this.modelCache.buildFacilityModel(fac, fColor, state.date.season);
      facModel.position.set(wx, sy, wz);
      this.entityGroup.add(facModel);

      const label = this.createBillboard([FACILITY_BADGE[fac.type]], {
        bg: 'rgba(18, 22, 28, 0.88)',
        border: '#e5c07b',
        textColor: '#fef3c7',
        scale: 1.32,
      });
      label.position.set(wx, sy + 1.32, wz);
      this.entityGroup.add(label);
    }

    // 2. Field Structures & Chain-Fire Traps
    for (const s of Object.values(state.structures)) {
      const { wx, wz } = hexToWorld(s.pos.x, s.pos.y);
      const sy = this.getSurfaceY(s.pos.x, s.pos.y);
      const isFireTrap = s.type === 'fireTrap' || s.type === 'fireBall' || s.type === 'flameOrb';
      const fColor = parseHexColor(state.forces[s.forceId]?.color ?? '#f97316');

      const mesh = new THREE.Mesh(
        isFireTrap ? this.fireConeGeo : this.facBoxGeo,
        new THREE.MeshLambertMaterial({ color: isFireTrap ? 0xea580c : fColor })
      );
      mesh.userData.ownedMat = true;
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

    // 3. Authentic 3-Tier RTK11 Han Citadels, Auto-Oriented Canyon Gates & War-Junk River Ports!
    for (const base of Object.values(state.bases)) {
      const { wx, wz } = hexToWorld(base.pos.x, base.pos.y);
      const sy = this.getSurfaceY(base.pos.x, base.pos.y);
      const force = state.forces[base.forceId];
      const fColor = parseHexColor(force?.color ?? '#94a3b8');
      const baseY = base.type === 'port' ? WATER_LEVEL : sy;

      const baseModel = this.modelCache.buildBaseModel(state, base, fColor);
      baseModel.position.set(wx, baseY, wz);
      this.entityGroup.add(baseModel);

      const labelLift =
        base.type === 'port'
          ? 2.15
          : base.type === 'city' && getCityTier(base) === 1
            ? 2.75
            : 2.35;
      const label = this.createBillboard(
        [base.name, base.forceId === 0 ? 'ว่าง' : `${(base.troops / 1000).toFixed(1)}k`],
        {
          bg: 'rgba(15, 20, 26, 0.92)',
          border: base.forceId === 0 ? '#94a3b8' : force?.color ?? '#e5c07b',
          textColor: base.forceId === 0 ? '#cbd5e1' : '#fefce8',
          scale: 2.15,
        }
      );
      label.position.set(wx, baseY + labelLift, wz);
      this.entityGroup.add(label);
    }

    // 4. Authentic RTK11 3D Army Weapon Formations & Naval Warships + Bilingual Officer Billboards!
    for (const unit of Object.values(state.units)) {
      const { wx, wz } = hexToWorld(unit.pos.x, unit.pos.y);
      const tile = state.map.tiles[unit.pos.y * state.map.width + unit.pos.x];
      const onWater = tile && (tile.terrain === TerrainId.River || tile.terrain === TerrainId.Sea);
      const unitY = onWater ? WATER_LEVEL : this.getSurfaceY(unit.pos.x, unit.pos.y);
      const force = state.forces[unit.forceId];
      const fColor = parseHexColor(force?.color ?? '#cccccc');
      const leader = state.persons[unit.officerIds[0]];

      const unitModel = this.modelCache.buildUnitModel(state, unit, fColor);
      unitModel.position.set(wx, unitY, wz);
      this.entityGroup.add(unitModel);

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

      const label = this.createBillboard(billboardLines, {
        bg: unit.actionDone ? 'rgba(18, 22, 28, 0.7)' : 'rgba(18, 22, 28, 0.94)',
        border: unit.status === 'confused' ? '#c084fc' : force?.color ?? '#ffffff',
        textColor: '#ffffff',
        scale: 2.15,
      });
      label.position.set(wx, unitY + 2.38, wz);
      this.entityGroup.add(label);
    }

    // Collect tagged animated nodes (flags, bobbing boats, spinning confusion halos, damage smoke) once!
    this.animatedNodes = [];
    this.entityGroup.traverse((obj) => {
      if (obj.userData.animKind) {
        if (obj.userData.animKind === 'bobbing') {
          obj.userData.baseY = obj.position.y;
        } else if (obj.userData.animKind === 'smoke') {
          obj.userData.baseScale = obj.scale.x;
        }
        this.animatedNodes.push(obj);
      }
    });
  }

  private spawnPendingFX(state: GameState): void {
    if (this.seenFxIds.size === 0 && state.recentFX.length > 0 && state.turn > 1) {
      for (const fx of state.recentFX) this.seenFxIds.add(fx.id);
      return;
    }

    for (const fx of state.recentFX) {
      if (this.seenFxIds.has(fx.id)) continue;
      this.seenFxIds.add(fx.id);
      const { wx, wz } = hexToWorld(fx.pos.x, fx.pos.y);
      const sy = this.getSurfaceY(fx.pos.x, fx.pos.y) + 2.7;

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
        durationMs: fx.kind === 'crit' || fx.kind === 'capture' ? 1450 : 1100,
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
