import * as THREE from 'three';
import {
  Base,
  Facility,
  GameState,
  Season,
  ShipId,
  SkillId,
  TerrainId,
  Unit,
  WeaponId,
} from '@san11/core';

const LEGENDARY_SKILLS = new Set<SkillId>([
  'flyingGeneral',
  'godOfWar',
  'fightingGod',
  'cavGod',
  'bowGod',
  'halberdGod',
  'spearGod',
  'fireGod',
  'divineStrategy',
]);

export function unitHasLegendarySkill(state: GameState, unit: Unit): boolean {
  for (const pid of unit.officerIds) {
    const p = state.persons[pid];
    if (p && LEGENDARY_SKILLS.has(p.skillId)) return true;
  }
  return false;
}

export function getCityTier(base: Base): 1 | 2 | 3 {
  if (base.devSlots.length >= 13 || base.maxHp >= 5600) return 1; // Imperial Metropolis
  if (base.devSlots.length >= 10 || base.maxHp >= 5000) return 2; // Regional Major City
  return 3; // Frontier Town
}

/**
 * Inspects flanking Cliff tiles to orient a Gate fortress perpendicularly across the canyon!
 * Returns 0 (wall runs E-W, blocking N-S passage) or Math.PI / 2 (wall runs N-S, blocking E-W passage).
 */
export function detectGateRotationY(state: GameState, base: Base): number {
  const { width, height, tiles } = state.map;
  const { x, y } = base.pos;
  const isCliff = (cx: number, cy: number) => {
    if (cx < 0 || cy < 0 || cx >= width || cy >= height) return true;
    return tiles[cy * width + cx].terrain === TerrainId.Cliff;
  };
  const ewCliffs = (isCliff(x - 1, y) ? 1 : 0) + (isCliff(x + 1, y) ? 1 : 0);
  const nsCliffs = (isCliff(x, y - 1) ? 1 : 0) + (isCliff(x, y + 1) ? 1 : 0);
  return nsCliffs > ewCliffs ? Math.PI / 2 : 0;
}

/**
 * Shared Geometry & Material Cache for RTK11 3D Models.
 * Keeps GPU memory tiny and prevents GC stalls even with 43 cities + 10 gates + 22 ports + 30 armies on 200x200!
 */
export class Rtk11Model3DCache {
  private geos: Record<string, THREE.BufferGeometry> = {};
  private mats = new Map<string, THREE.Material>();

  constructor() {
    this.geos = {
      // Base primitives
      box: new THREE.BoxGeometry(1, 1, 1),
      cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 8),
      cyl6: new THREE.CylinderGeometry(0.5, 0.5, 1, 6),
      cone4: new THREE.ConeGeometry(0.72, 1, 4),
      cone6: new THREE.ConeGeometry(0.55, 1, 6),
      cone3: new THREE.ConeGeometry(0.5, 1, 3),
      sphere: new THREE.SphereGeometry(0.5, 8, 6),
      ring: new THREE.RingGeometry(0.58, 0.72, 20),
      wheel: new THREE.CylinderGeometry(0.14, 0.14, 0.08, 8),
      spearShaft: new THREE.CylinderGeometry(0.018, 0.018, 0.72, 5),
      spearTip: new THREE.ConeGeometry(0.045, 0.14, 4),
      flagPole: new THREE.CylinderGeometry(0.025, 0.025, 1.35, 6),
      flagCloth: new THREE.BoxGeometry(0.62, 0.36, 0.03),
      shield: new THREE.BoxGeometry(0.16, 0.28, 0.04),
    };
  }

  g(key: string): THREE.BufferGeometry {
    return this.geos[key];
  }

  stdMat(color: number, roughness = 0.82, metalness = 0.05, opacity = 1): THREE.MeshStandardMaterial {
    const key = `std_${color}_${roughness}_${metalness}_${opacity}`;
    let m = this.mats.get(key) as THREE.MeshStandardMaterial | undefined;
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        transparent: opacity < 0.99,
        opacity,
      });
      this.mats.set(key, m);
    }
    return m;
  }

  basicMat(color: number, opacity = 1, doubleSide = false): THREE.MeshBasicMaterial {
    const key = `bas_${color}_${opacity}_${doubleSide}`;
    let m = this.mats.get(key) as THREE.MeshBasicMaterial | undefined;
    if (!m) {
      m = new THREE.MeshBasicMaterial({
        color,
        transparent: opacity < 0.99,
        opacity,
        side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
      });
      this.mats.set(key, m);
    }
    return m;
  }

  disposeAll(): void {
    for (const geo of Object.values(this.geos)) geo.dispose();
    for (const mat of this.mats.values()) mat.dispose();
    this.geos = {};
    this.mats.clear();
  }

  /** Helper to create a positioned/scaled mesh sharing cached geometry & material */
  mesh(
    geoKey: string,
    mat: THREE.Material,
    pos: [number, number, number],
    scale: [number, number, number],
    rot?: [number, number, number]
  ): THREE.Mesh {
    const m = new THREE.Mesh(this.g(geoKey), mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.scale.set(scale[0], scale[1], scale[2]);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    return m;
  }

  /** Builds a waving faction flag assembly tagged for 60fps wind animation */
  buildFlag(fColor: number, x: number, y: number, z: number, scale = 1): THREE.Group {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    grp.scale.setScalar(scale);
    grp.add(this.mesh('flagPole', this.stdMat(0xd4b270, 0.6, 0.2), [0, 0.65, 0], [1, 1, 1]));
    const cloth = this.mesh('flagCloth', this.stdMat(fColor, 0.55), [0.31, 1.12, 0], [1, 1, 1]);
    cloth.userData.animKind = 'flag';
    cloth.userData.phase = (x * 1.7 + z * 2.3) % 6.28;
    grp.add(cloth);
    return grp;
  }

  /**
   * Build Authentic RTK11 3D Base Model:
   * - Cities: 3 Architectural Tiers (Metropolis / Major City / Frontier Town) + Damage Smoke/Fire!
   * - Gates: Auto-oriented canyon fortress wall + twin watchtowers + dark arch + command hall
   * - Ports: Timber quay + supply storehouse + wooden crane + 2 moored war junks!
   */
  buildBaseModel(state: GameState, base: Base, fColor: number): THREE.Group {
    const group = new THREE.Group();
    const isNeutral = base.forceId === 0;
    const roofColor = isNeutral ? 0x64748b : fColor;
    const stoneMat = this.stdMat(isNeutral ? 0x71717a : 0x7c7b77, 0.92);
    const darkStoneMat = this.stdMat(0x4b4a46, 0.94);
    const wallPlasterMat = this.stdMat(0xc8bea8, 0.88);
    const roofMat = this.stdMat(roofColor, 0.62, 0.08);
    const goldMat = this.stdMat(0xeab308, 0.35, 0.6);
    const woodMat = this.stdMat(0x6b4a2b, 0.88);

    if (base.type === 'city') {
      const tier = getCityTier(base);

      if (tier === 1) {
        // TIER 1: IMPERIAL METROPOLIS (Chang'an, Luoyang, Chengdu, Jianye, Ye, Xiangyang)
        // Raised stone citadel foundation
        group.add(this.mesh('box', darkStoneMat, [0, 0.1, 0], [1.85, 0.2, 1.85]));
        // Outer curtain wall + courtyard
        group.add(this.mesh('box', stoneMat, [0, 0.36, 0], [1.66, 0.44, 1.66]));
        group.add(this.mesh('box', this.stdMat(0x3a3630, 0.95), [0, 0.59, 0], [1.38, 0.04, 1.38]));
        // 4 corner pagoda watchtowers with pitched roofs!
        for (const [cx, cz] of [
          [-0.76, -0.76],
          [0.76, -0.76],
          [-0.76, 0.76],
          [0.76, 0.76],
        ]) {
          group.add(this.mesh('box', stoneMat, [cx, 0.54, cz], [0.34, 0.72, 0.34]));
          group.add(this.mesh('cone4', roofMat, [cx, 1.02, cz], [0.46, 0.28, 0.46], [0, Math.PI / 4, 0]));
        }
        // Front & Back Gatehouse Arches
        group.add(this.mesh('box', darkStoneMat, [0, 0.42, 0.83], [0.46, 0.54, 0.16]));
        group.add(this.mesh('box', this.basicMat(0x0c0a09), [0, 0.3, 0.88], [0.24, 0.34, 0.1]));
        group.add(this.mesh('cone4', roofMat, [0, 0.8, 0.83], [0.5, 0.22, 0.36], [0, Math.PI / 4, 0]));

        // Grand 3-Tier Han Imperial Palace Hall in center!
        group.add(this.mesh('box', wallPlasterMat, [0, 0.82, 0], [0.96, 0.44, 0.88]));
        group.add(this.mesh('cone4', roofMat, [0, 1.18, 0], [1.35, 0.36, 1.25], [0, Math.PI / 4, 0]));
        group.add(this.mesh('box', wallPlasterMat, [0, 1.38, 0], [0.64, 0.32, 0.58]));
        group.add(this.mesh('cone4', roofMat, [0, 1.66, 0], [0.96, 0.32, 0.88], [0, Math.PI / 4, 0]));
        group.add(this.mesh('cone4', goldMat, [0, 1.9, 0], [0.54, 0.24, 0.5], [0, Math.PI / 4, 0]));
        if (!isNeutral) group.add(this.buildFlag(fColor, 0.56, 0.65, 0.52, 0.95));
      } else if (tier === 2) {
        // TIER 2: MAJOR REGIONAL CITY
        group.add(this.mesh('box', stoneMat, [0, 0.28, 0], [1.5, 0.54, 1.5]));
        group.add(this.mesh('box', this.stdMat(0x3a3630, 0.95), [0, 0.56, 0], [1.24, 0.04, 1.24]));
        for (const [cx, cz] of [
          [-0.68, -0.68],
          [0.68, -0.68],
          [-0.68, 0.68],
          [0.68, 0.68],
        ]) {
          group.add(this.mesh('box', darkStoneMat, [cx, 0.44, cz], [0.3, 0.68, 0.3]));
          group.add(this.mesh('cone4', roofMat, [cx, 0.88, cz], [0.38, 0.22, 0.38], [0, Math.PI / 4, 0]));
        }
        // Front gate arch
        group.add(this.mesh('box', this.basicMat(0x0c0a09), [0, 0.24, 0.76], [0.24, 0.34, 0.08]));
        // 2-Tier Prefectural Keep + Courtyard houses
        group.add(this.mesh('box', wallPlasterMat, [0, 0.76, -0.05], [0.78, 0.42, 0.72]));
        group.add(this.mesh('cone4', roofMat, [0, 1.12, -0.05], [1.08, 0.36, 1.02], [0, Math.PI / 4, 0]));
        group.add(this.mesh('cone4', roofMat, [0, 1.4, -0.05], [0.68, 0.28, 0.64], [0, Math.PI / 4, 0]));
        if (!isNeutral) group.add(this.buildFlag(fColor, 0.5, 0.58, 0.46, 0.85));
      } else {
        // TIER 3: FRONTIER TOWN (Xinye, Xiaopei, Shangyong, Yong'an, Xiangping, Jiaozhi)
        group.add(this.mesh('box', this.stdMat(0x82725c, 0.94), [0, 0.22, 0], [1.28, 0.44, 1.28]));
        group.add(this.mesh('box', woodMat, [-0.58, 0.4, -0.58], [0.24, 0.64, 0.24]));
        group.add(this.mesh('box', woodMat, [0.58, 0.4, 0.58], [0.24, 0.64, 0.24]));
        group.add(this.mesh('box', wallPlasterMat, [0, 0.58, 0], [0.66, 0.36, 0.62]));
        group.add(this.mesh('cone4', roofMat, [0, 0.94, 0], [0.92, 0.38, 0.88], [0, Math.PI / 4, 0]));
        if (!isNeutral) group.add(this.buildFlag(fColor, 0.44, 0.46, 0.4, 0.78));
      }
    } else if (base.type === 'gate') {
      // AUTO-ORIENTED CANYON GATE FORTRESS
      const rotY = detectGateRotationY(state, base);
      const gateBody = new THREE.Group();
      gateBody.rotation.y = rotY;
      // Heavy double-thick stone wall spanning the canyon
      gateBody.add(this.mesh('box', darkStoneMat, [0, 0.36, 0], [1.78, 0.72, 0.72]));
      // Crenellations along top ridge
      for (let bx = -0.72; bx <= 0.73; bx += 0.36) {
        gateBody.add(this.mesh('box', stoneMat, [bx, 0.78, 0.28], [0.2, 0.14, 0.14]));
        gateBody.add(this.mesh('box', stoneMat, [bx, 0.78, -0.28], [0.2, 0.14, 0.14]));
      }
      // Dark arched tunnel pass-through
      gateBody.add(this.mesh('box', this.basicMat(0x0c0a09), [0, 0.25, 0], [0.46, 0.48, 0.78]));
      // Twin flanking watchtowers
      for (const ox of [-0.72, 0.72]) {
        gateBody.add(this.mesh('box', stoneMat, [ox, 0.56, 0], [0.42, 1.04, 0.54]));
        gateBody.add(this.mesh('cone4', roofMat, [ox, 1.2, 0], [0.54, 0.28, 0.62], [0, Math.PI / 4, 0]));
      }
      // Central Gatehouse Command Hall
      gateBody.add(this.mesh('box', wallPlasterMat, [0, 0.9, 0], [0.76, 0.34, 0.52]));
      gateBody.add(this.mesh('cone4', roofMat, [0, 1.22, 0], [1.04, 0.34, 0.78], [0, Math.PI / 4, 0]));
      if (!isNeutral) gateBody.add(this.buildFlag(fColor, 0.55, 0.78, 0, 0.8));
      group.add(gateBody);
    } else {
      // AUTHENTIC RIVER PORT: Timber Quay + Warehouse + Crane + 2 Moored War-Junks!
      group.add(this.mesh('box', woodMat, [0, 0.08, 0], [1.44, 0.16, 1.38]));
      // Pier pilings
      for (const [px, pz] of [
        [-0.64, -0.6],
        [0.64, -0.6],
        [-0.64, 0.6],
        [0.64, 0.6],
      ]) {
        group.add(this.mesh('cyl6', this.stdMat(0x3f2814, 0.95), [px, -0.05, pz], [0.14, 0.38, 0.14]));
      }
      // Waterfront supply storehouse
      group.add(this.mesh('box', wallPlasterMat, [-0.34, 0.32, -0.26], [0.62, 0.36, 0.54]));
      group.add(this.mesh('cone4', roofMat, [-0.34, 0.64, -0.26], [0.82, 0.3, 0.74], [0, Math.PI / 4, 0]));
      // Wooden loading crane arm
      group.add(this.mesh('box', woodMat, [0.34, 0.42, -0.34], [0.08, 0.58, 0.08]));
      group.add(this.mesh('box', woodMat, [0.46, 0.66, -0.22], [0.06, 0.48, 0.06], [0.6, 0, -0.5]));
      // Moored sailboat junk
      const junk = new THREE.Group();
      junk.position.set(0.28, 0.16, 0.34);
      junk.userData.animKind = 'bobbing';
      junk.userData.phase = (base.id * 1.3) % 6.28;
      junk.add(this.mesh('box', this.stdMat(0x4a2e16, 0.88), [0, 0.08, 0], [0.76, 0.16, 0.32]));
      junk.add(this.mesh('cone3', this.stdMat(0xfef9c3, 0.8), [0, 0.52, 0], [0.56, 0.72, 0.34]));
      group.add(junk);
      if (!isNeutral) group.add(this.buildFlag(fColor, -0.58, 0.18, 0.46, 0.75));
    }

    // Dynamic Battle Damage Smoke & Embers when Base HP < 50%!
    if (!isNeutral && base.hp < base.maxHp * 0.5) {
      const smoke = this.mesh('sphere', this.basicMat(0x1f2937, 0.65), [0.22, 1.55, 0.15], [0.48, 0.48, 0.48]);
      smoke.userData.animKind = 'smoke';
      smoke.userData.phase = base.id;
      group.add(smoke);
      const fire = this.mesh('cone6', this.basicMat(0xf97316, 0.9), [0.18, 1.05, 0.22], [0.34, 0.55, 0.34]);
      group.add(fire);
    }

    return group;
  }

  /**
   * Build Distinct Single-Level RTK11 City Facility Model (10 recognizable architectural types!)
   */
  buildFacilityModel(fac: Facility, fColor: number, season: Season): THREE.Group {
    const grp = new THREE.Group();
    const woodMat = this.stdMat(0x755130, 0.88);
    const plasterMat = this.stdMat(0xd6cbb5, 0.86);
    const roofMat = this.stdMat(fColor, 0.68);

    switch (fac.type) {
      case 'market': {
        // Two bustling stalls with colorful cloth awnings
        grp.add(this.mesh('box', woodMat, [-0.24, 0.18, 0.08], [0.38, 0.26, 0.36]));
        grp.add(this.mesh('cone4', this.stdMat(0xd97706, 0.75), [-0.24, 0.4, 0.08], [0.54, 0.2, 0.5], [0, Math.PI / 4, 0]));
        grp.add(this.mesh('box', plasterMat, [0.24, 0.2, -0.08], [0.38, 0.32, 0.38]));
        grp.add(this.mesh('cone4', roofMat, [0.24, 0.46, -0.08], [0.54, 0.22, 0.54], [0, Math.PI / 4, 0]));
        break;
      }
      case 'farm': {
        // Seasonal rice paddy beds (emerald in spring/summer, golden harvest in autumn, frosted in winter!)
        const cropColor =
          season === 'autumn' ? 0xd4a024 : season === 'winter' ? 0x94a3b8 : 0x4d8b31;
        grp.add(this.mesh('box', this.stdMat(cropColor, 0.95), [0, 0.04, 0], [0.95, 0.08, 0.92]));
        grp.add(this.mesh('box', this.stdMat(0x6b583e, 0.95), [0, 0.06, 0], [0.96, 0.06, 0.08]));
        grp.add(this.mesh('box', this.stdMat(0x6b583e, 0.95), [0, 0.06, 0], [0.08, 0.06, 0.94]));
        // Small wooden barn + waterwheel
        grp.add(this.mesh('box', woodMat, [-0.28, 0.18, -0.26], [0.28, 0.24, 0.24]));
        grp.add(this.mesh('cone4', this.stdMat(0xb08a4e, 0.9), [-0.28, 0.38, -0.26], [0.4, 0.18, 0.36], [0, Math.PI / 4, 0]));
        break;
      }
      case 'barracks': {
        // Twin military tents + spear rack
        grp.add(this.mesh('cone4', this.stdMat(0xe7e0cc, 0.85), [-0.22, 0.24, 0.12], [0.54, 0.46, 0.54], [0, Math.PI / 4, 0]));
        grp.add(this.mesh('cone4', roofMat, [0.24, 0.28, -0.14], [0.58, 0.52, 0.58], [0, Math.PI / 4, 0]));
        break;
      }
      case 'forge': {
        // Stone furnace + tall chimney + glowing orange forge fire!
        grp.add(this.mesh('box', this.stdMat(0x4b5563, 0.92), [-0.08, 0.24, 0], [0.68, 0.44, 0.58]));
        grp.add(this.mesh('cyl6', this.stdMat(0x374151, 0.94), [0.22, 0.52, -0.14], [0.22, 0.72, 0.22]));
        grp.add(this.mesh('sphere', this.basicMat(0xf97316, 0.95), [-0.14, 0.18, 0.28], [0.24, 0.2, 0.14]));
        break;
      }
      case 'stable': {
        // Wooden fenced corral + stable barn
        grp.add(this.mesh('box', this.stdMat(0x8c7350, 0.94), [0, 0.04, 0], [0.92, 0.06, 0.86]));
        grp.add(this.mesh('box', woodMat, [-0.22, 0.22, -0.2], [0.48, 0.36, 0.36]));
        grp.add(this.mesh('cone4', roofMat, [-0.22, 0.48, -0.2], [0.66, 0.22, 0.52], [0, Math.PI / 4, 0]));
        // Mini standing horse in corral
        grp.add(this.mesh('box', this.stdMat(0x5c361d, 0.85), [0.24, 0.18, 0.18], [0.26, 0.14, 0.12]));
        break;
      }
      case 'mint': {
        // Ornate Golden-Roofed Treasury!
        grp.add(this.mesh('box', plasterMat, [0, 0.26, 0], [0.74, 0.48, 0.74]));
        grp.add(this.mesh('cone4', this.stdMat(0xfacc15, 0.35, 0.65), [0, 0.66, 0], [1.02, 0.38, 1.02], [0, Math.PI / 4, 0]));
        break;
      }
      case 'granary': {
        // Iconic Twin Round Grain Silos!
        for (const ox of [-0.24, 0.24]) {
          grp.add(this.mesh('cyl', plasterMat, [ox, 0.26, 0], [0.42, 0.5, 0.42]));
          grp.add(this.mesh('cone6', this.stdMat(0xca8a04, 0.78), [ox, 0.6, 0], [0.54, 0.26, 0.54]));
        }
        break;
      }
      case 'academy': {
        // Scholar Pavilion with deep sapphire-blue roof & gold trim
        grp.add(this.mesh('box', plasterMat, [0, 0.26, 0], [0.76, 0.44, 0.76]));
        grp.add(this.mesh('cone4', this.stdMat(0x1d4ed8, 0.6), [0, 0.64, 0], [1.06, 0.38, 1.06], [0, Math.PI / 4, 0]));
        grp.add(this.mesh('sphere', this.stdMat(0xfacc15, 0.3, 0.6), [0, 0.86, 0], [0.16, 0.16, 0.16]));
        break;
      }
      default: {
        // workshop / shipyard
        grp.add(this.mesh('box', woodMat, [0, 0.22, 0], [0.78, 0.4, 0.68]));
        grp.add(this.mesh('cone4', roofMat, [0, 0.54, 0], [1.0, 0.32, 0.9], [0, Math.PI / 4, 0]));
      }
    }
    return grp;
  }

  /**
   * Builds a sculpted 3D soldier figurine (torso, head, weapon/shield)
   */
  private buildSoldier(
    armorMat: THREE.Material,
    skinMat: THREE.Material,
    steelMat: THREE.Material,
    weapon: WeaponId
  ): THREE.Group {
    const s = new THREE.Group();
    // Armor torso
    s.add(this.mesh('cyl6', armorMat, [0, 0.18, 0], [0.18, 0.32, 0.18]));
    // Helmet / Head
    s.add(this.mesh('sphere', skinMat, [0, 0.39, 0], [0.14, 0.14, 0.14]));
    s.add(this.mesh('cone6', steelMat, [0, 0.46, 0], [0.18, 0.1, 0.18]));

    if (weapon === WeaponId.Spear) {
      // Long slanted spear pointing forward!
      s.add(this.mesh('spearShaft', this.stdMat(0x6b4a2b), [0.11, 0.38, 0.1], [1, 1.15, 1], [0.55, 0, 0]));
      s.add(this.mesh('spearTip', steelMat, [0.11, 0.72, 0.32], [1, 1.2, 1], [0.55, 0, 0]));
    } else if (weapon === WeaponId.Halberd) {
      // Heavy shield + crescent halberd
      s.add(this.mesh('shield', armorMat, [-0.11, 0.22, 0.11], [1.1, 1.1, 1]));
      s.add(this.mesh('spearShaft', this.stdMat(0x52361d), [0.12, 0.38, 0.04], [1.1, 1.05, 1], [0.22, 0, 0]));
      s.add(this.mesh('box', steelMat, [0.14, 0.68, 0.12], [0.14, 0.14, 0.03]));
    } else if (weapon === WeaponId.Bow) {
      // Curved bow held forward
      s.add(this.mesh('box', this.stdMat(0x784f26), [0.06, 0.3, 0.14], [0.04, 0.36, 0.04], [0, 0, 0.25]));
    } else {
      // Sword + round shield
      s.add(this.mesh('cyl', steelMat, [-0.1, 0.22, 0.1], [0.18, 0.04, 0.18], [Math.PI / 2, 0, 0]));
      s.add(this.mesh('box', steelMat, [0.11, 0.3, 0.12], [0.03, 0.28, 0.04], [0.6, 0, 0]));
    }
    return s;
  }

  /**
   * Builds a sculpted 3D Warhorse + Armored Rider + Cavalry Lance!
   */
  private buildCavalryRider(
    horseMat: THREE.Material,
    armorMat: THREE.Material,
    skinMat: THREE.Material,
    steelMat: THREE.Material
  ): THREE.Group {
    const c = new THREE.Group();
    // Horse body
    c.add(this.mesh('box', horseMat, [0, 0.25, 0], [0.2, 0.19, 0.46]));
    // Horse neck & head
    c.add(this.mesh('box', horseMat, [0, 0.39, 0.21], [0.12, 0.22, 0.13], [0.42, 0, 0]));
    c.add(this.mesh('box', horseMat, [0, 0.47, 0.31], [0.1, 0.1, 0.18], [0.2, 0, 0]));
    // 4 legs
    for (const [lx, lz] of [
      [-0.07, 0.16],
      [0.07, 0.16],
      [-0.07, -0.16],
      [0.07, -0.16],
    ]) {
      c.add(this.mesh('box', horseMat, [lx, 0.1, lz], [0.055, 0.2, 0.055]));
    }
    // Rider on saddle
    c.add(this.mesh('cyl6', armorMat, [0, 0.44, -0.02], [0.16, 0.26, 0.16]));
    c.add(this.mesh('sphere', skinMat, [0, 0.62, -0.02], [0.12, 0.12, 0.12]));
    c.add(this.mesh('cone6', steelMat, [0, 0.68, -0.02], [0.16, 0.09, 0.16]));
    // Long cavalry lance
    c.add(this.mesh('spearShaft', this.stdMat(0x6b4a2b), [0.12, 0.56, 0.14], [1, 1.25, 1], [0.7, 0, 0]));
    c.add(this.mesh('spearTip', steelMat, [0.12, 0.85, 0.48], [1, 1.2, 1], [0.7, 0, 0]));
    return c;
  }

  /**
   * Builds Authentic RTK11 3D Army Formation (10 Land Weapon Types OR 3 Naval Warship Types when on water!)
   */
  buildUnitModel(state: GameState, unit: Unit, fColor: number): THREE.Group {
    const root = new THREE.Group();
    const tile = state.map.tiles[unit.pos.y * state.map.width + unit.pos.x];
    const onWater = tile && (tile.terrain === TerrainId.River || tile.terrain === TerrainId.Sea);
    const dim = unit.actionDone ? 0.62 : 1.0;

    const armorMat = this.stdMat(fColor, 0.58, 0.15, dim);
    const skinMat = this.stdMat(0xe8c39e, 0.85, 0, dim);
    const steelMat = this.stdMat(0xcbd5e1, 0.35, 0.65, dim);
    const woodMat = this.stdMat(0x6e4a28, 0.88, 0, dim);
    const darkWoodMat = this.stdMat(0x422a14, 0.9, 0, dim);

    // Subtle faction formation ring under unit
    const isLegend = unitHasLegendarySkill(state, unit);
    const ringColor = unit.status === 'confused' ? 0xc084fc : isLegend ? 0xfacc15 : fColor;
    const baseRing = this.mesh(
      'ring',
      this.basicMat(ringColor, isLegend ? 0.88 : 0.55, true),
      [0, 0.04, 0],
      [isLegend ? 1.15 : 0.98, isLegend ? 1.15 : 0.98, 1],
      [-Math.PI / 2, 0, 0]
    );
    root.add(baseRing);

    // === NAVAL MODE: Auto-transform into RTK11 Warship when on River/Sea! ===
    if (onWater) {
      const shipGrp = new THREE.Group();
      shipGrp.userData.animKind = 'bobbing';
      shipGrp.userData.phase = (unit.id * 1.1) % 6.28;

      if (unit.shipId === ShipId.Warship) {
        // Massive Armored Warship (闘艦): Ram prow + 2 sails + command deck!
        shipGrp.add(this.mesh('box', darkWoodMat, [0, 0.14, 0], [0.68, 0.24, 1.48]));
        shipGrp.add(this.mesh('cone4', steelMat, [0, 0.16, 0.86], [0.42, 0.38, 0.42], [Math.PI / 2, 0, 0]));
        shipGrp.add(this.mesh('box', armorMat, [-0.34, 0.26, 0], [0.06, 0.16, 1.2]));
        shipGrp.add(this.mesh('box', armorMat, [0.34, 0.26, 0], [0.06, 0.16, 1.2]));
        // Twin masts + billowing cream sails
        shipGrp.add(this.mesh('cyl6', woodMat, [0, 0.72, 0.24], [0.06, 1.15, 0.06]));
        shipGrp.add(this.mesh('box', this.stdMat(0xfef9c3, 0.8, 0, dim), [0, 0.78, 0.29], [0.76, 0.64, 0.04]));
        shipGrp.add(this.mesh('cyl6', woodMat, [0, 0.64, -0.34], [0.05, 0.95, 0.05]));
        shipGrp.add(this.mesh('box', this.stdMat(0xfef3c7, 0.8, 0, dim), [0, 0.68, -0.29], [0.6, 0.5, 0.04]));
        // Rear command pavilion
        shipGrp.add(this.mesh('box', woodMat, [0, 0.38, -0.48], [0.54, 0.28, 0.38]));
        shipGrp.add(this.mesh('cone4', armorMat, [0, 0.6, -0.48], [0.68, 0.2, 0.5], [0, Math.PI / 4, 0]));
        shipGrp.add(this.buildFlag(fColor, -0.24, 0.32, -0.58, 0.75));
      } else if (unit.shipId === ShipId.TowerShip) {
        // Tower Ship (楼船): 2-tier wooden archery tower + single large sail!
        shipGrp.add(this.mesh('box', darkWoodMat, [0, 0.12, 0], [0.62, 0.22, 1.28]));
        shipGrp.add(this.mesh('box', woodMat, [0, 0.42, -0.12], [0.46, 0.42, 0.56]));
        shipGrp.add(this.mesh('cone4', armorMat, [0, 0.74, -0.12], [0.66, 0.24, 0.72], [0, Math.PI / 4, 0]));
        shipGrp.add(this.mesh('cyl6', woodMat, [0, 0.62, 0.34], [0.05, 0.96, 0.05]));
        shipGrp.add(this.mesh('box', this.stdMat(0xfef9c3, 0.8, 0, dim), [0, 0.66, 0.38], [0.62, 0.52, 0.04]));
        shipGrp.add(this.buildFlag(fColor, -0.22, 0.32, -0.45, 0.7));
      } else {
        // Raft / Transport Boat
        shipGrp.add(this.mesh('box', woodMat, [0, 0.08, 0], [0.52, 0.14, 1.05]));
        shipGrp.add(this.mesh('cone3', this.stdMat(0xfef9c3, 0.85, 0, dim), [0, 0.44, 0.05], [0.48, 0.6, 0.28]));
        shipGrp.add(this.buildFlag(fColor, -0.18, 0.15, -0.35, 0.65));
      }

      root.add(shipGrp);
    } else {
      // === LAND MODE: 10 Distinct RTK11 Weapon Formations (Scaling with unit.troops!) ===
      const troopCount = unit.troops;
      const density = troopCount >= 7500 ? 3 : troopCount >= 3500 ? 2 : 1;

      if (unit.weaponId === WeaponId.Cavalry) {
        // 1..3 Sculpted Warhorses + Riders!
        const horseColors = [0x6b3e1f, 0x3b2314, 0x8c5a32];
        const slots: Array<[number, number]> =
          density === 3
            ? [
                [0, 0.18],
                [-0.38, -0.18],
                [0.38, -0.18],
              ]
            : density === 2
              ? [
                  [-0.24, 0.06],
                  [0.26, -0.12],
                ]
              : [[0, 0]];
        slots.forEach(([ox, oz], idx) => {
          const rider = this.buildCavalryRider(
            this.stdMat(horseColors[idx % 3], 0.85, 0, dim),
            armorMat,
            skinMat,
            steelMat
          );
          rider.position.set(ox, 0.02, oz);
          root.add(rider);
        });
        root.add(this.buildFlag(fColor, -0.44, 0.04, -0.32, 0.78));
      } else if (unit.weaponId === WeaponId.Ram) {
        // Armored 4-Wheel Roofed Battering Ram + Iron-Tipped Log!
        root.add(this.mesh('box', darkWoodMat, [0, 0.22, 0], [0.64, 0.34, 0.92]));
        root.add(this.mesh('cone4', armorMat, [0, 0.52, 0], [0.92, 0.3, 1.15], [0, Math.PI / 4, 0]));
        root.add(this.mesh('cyl6', woodMat, [0, 0.24, 0.36], [0.16, 0.96, 0.16], [Math.PI / 2, 0, 0]));
        root.add(this.mesh('cone6', steelMat, [0, 0.24, 0.88], [0.22, 0.22, 0.22], [Math.PI / 2, 0, 0]));
        for (const [wx, wz] of [
          [-0.36, 0.28],
          [0.36, 0.28],
          [-0.36, -0.28],
          [0.36, -0.28],
        ]) {
          root.add(this.mesh('wheel', darkWoodMat, [wx, 0.14, wz], [1, 1, 1], [0, 0, Math.PI / 2]));
        }
        root.add(this.buildFlag(fColor, -0.42, 0.04, -0.4, 0.75));
      } else if (unit.weaponId === WeaponId.Tower) {
        // Tall 2-Story Wheeled Siege Tower + Assault Bridge!
        root.add(this.mesh('box', woodMat, [0, 0.56, 0], [0.68, 1.02, 0.68]));
        root.add(this.mesh('cone4', armorMat, [0, 1.18, 0], [0.88, 0.26, 0.88], [0, Math.PI / 4, 0]));
        root.add(this.mesh('box', darkWoodMat, [0, 0.82, 0.44], [0.46, 0.06, 0.48], [0.35, 0, 0]));
        for (const [wx, wz] of [
          [-0.38, 0.26],
          [0.38, 0.26],
          [-0.38, -0.26],
          [0.38, -0.26],
        ]) {
          root.add(this.mesh('wheel', darkWoodMat, [wx, 0.14, wz], [1, 1, 1], [0, 0, Math.PI / 2]));
        }
        root.add(this.buildFlag(fColor, 0.36, 0.8, -0.32, 0.65));
      } else if (unit.weaponId === WeaponId.Catapult) {
        // Wheeled Trebuchet / Catapult with throwing arm & stone boulder!
        root.add(this.mesh('box', darkWoodMat, [0, 0.18, 0], [0.62, 0.16, 0.94]));
        root.add(this.mesh('box', woodMat, [-0.22, 0.44, 0], [0.09, 0.54, 0.12]));
        root.add(this.mesh('box', woodMat, [0.22, 0.44, 0], [0.09, 0.54, 0.12]));
        // Throwing beam + stone boulder
        root.add(this.mesh('box', woodMat, [0, 0.68, -0.05], [0.09, 0.09, 1.05], [-0.48, 0, 0]));
        root.add(this.mesh('sphere', this.stdMat(0x94a3b8, 0.95), [0, 0.92, -0.45], [0.24, 0.24, 0.24]));
        for (const [wx, wz] of [
          [-0.34, 0.3],
          [0.34, 0.3],
          [-0.34, -0.3],
          [0.34, -0.3],
        ]) {
          root.add(this.mesh('wheel', darkWoodMat, [wx, 0.14, wz], [1, 1, 1], [0, 0, Math.PI / 2]));
        }
        root.add(this.buildFlag(fColor, -0.4, 0.04, -0.38, 0.72));
      } else if (unit.weaponId === WeaponId.Juggernaut) {
        // Iconic RTK11 Fire-Ox / Dragon Juggernaut (木獣) with glowing flame snout!
        root.add(this.mesh('box', this.stdMat(0x991b1b, 0.7, 0.15, dim), [0, 0.3, 0], [0.64, 0.42, 0.92]));
        root.add(this.mesh('box', this.stdMat(0xeab308, 0.4, 0.5, dim), [0, 0.42, 0.5], [0.44, 0.34, 0.32]));
        root.add(this.mesh('cone6', this.basicMat(0xf97316, 0.95), [0, 0.38, 0.8], [0.28, 0.42, 0.28], [Math.PI / 2, 0, 0]));
        for (const [wx, wz] of [
          [-0.36, 0.28],
          [0.36, 0.28],
          [-0.36, -0.28],
          [0.36, -0.28],
        ]) {
          root.add(this.mesh('wheel', darkWoodMat, [wx, 0.14, wz], [1, 1, 1], [0, 0, Math.PI / 2]));
        }
        root.add(this.buildFlag(fColor, -0.38, 0.1, -0.42, 0.75));
      } else if (unit.weaponId === WeaponId.Transport) {
        // Supply Wagon loaded with golden rice sacks & treasure chests!
        root.add(this.mesh('box', woodMat, [0, 0.22, 0], [0.66, 0.24, 0.94]));
        root.add(this.mesh('sphere', this.stdMat(0xe5c07b, 0.9, 0, dim), [-0.14, 0.42, 0.15], [0.34, 0.26, 0.4]));
        root.add(this.mesh('sphere', this.stdMat(0xd4a359, 0.9, 0, dim), [0.16, 0.42, -0.1], [0.34, 0.26, 0.4]));
        root.add(this.mesh('box', this.stdMat(0xfacc15, 0.4, 0.5, dim), [0, 0.44, -0.28], [0.38, 0.22, 0.24]));
        for (const [wx, wz] of [
          [-0.38, 0.26],
          [0.38, 0.26],
          [-0.38, -0.26],
          [0.38, -0.26],
        ]) {
          root.add(this.mesh('wheel', darkWoodMat, [wx, 0.14, wz], [1, 1, 1], [0, 0, Math.PI / 2]));
        }
        root.add(this.buildFlag(fColor, -0.4, 0.04, -0.38, 0.72));
      } else {
        // Infantry Formations: Spear / Halberd / Bow / Sword (3..5 soldiers scaling with troops!)
        const slots: Array<[number, number]> =
          density === 3
            ? [
                [0, 0.26],
                [-0.32, 0.14],
                [0.32, 0.14],
                [-0.24, -0.24],
                [0.24, -0.24],
              ]
            : density === 2
              ? [
                  [0, 0.22],
                  [-0.28, -0.14],
                  [0.28, -0.14],
                ]
              : [
                  [-0.16, 0.08],
                  [0.18, -0.08],
                ];
        for (const [ox, oz] of slots) {
          const sol = this.buildSoldier(armorMat, skinMat, steelMat, unit.weaponId);
          sol.position.set(ox, 0.02, oz);
          root.add(sol);
        }
        root.add(this.buildFlag(fColor, -0.44, 0.04, -0.34, 0.8));
      }
    }

    // Status Visual Cues: Confused Purple Spinning Halo / Low-Food Warning Beacon
    if (unit.status === 'confused') {
      const halo = this.mesh(
        'ring',
        this.basicMat(0xc084fc, 0.9, true),
        [0, 1.38, 0],
        [0.52, 0.52, 1],
        [Math.PI / 2, 0, 0]
      );
      halo.userData.animKind = 'spin';
      root.add(halo);
    }
    if (unit.food <= 300) {
      const warn = this.mesh('sphere', this.basicMat(0xf97316, 0.95), [0.46, 1.25, 0], [0.22, 0.22, 0.22]);
      warn.userData.animKind = 'smoke';
      warn.userData.phase = unit.id;
      root.add(warn);
    }

    return root;
  }
}
