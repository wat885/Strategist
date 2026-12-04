import {
  Base,
  Facility,
  FieldStructure,
  Force,
  HexMapData,
  HexPos,
  ScenarioDefinition,
  ShipId,
  TerrainId,
  TileData,
  WeaponId,
} from '@san11/core';
import { createInitialOfficers } from '../officers.js';

const MAP_W = 48;
const MAP_H = 48;

function defaultWeapons(scale = 1): Record<WeaponId, number> {
  return {
    [WeaponId.Sword]: 0,
    [WeaponId.Spear]: Math.floor(12000 * scale),
    [WeaponId.Halberd]: Math.floor(10000 * scale),
    [WeaponId.Bow]: Math.floor(10000 * scale),
    [WeaponId.Cavalry]: Math.floor(8000 * scale),
    [WeaponId.Ram]: Math.max(1, Math.floor(2 * scale)),
    [WeaponId.Tower]: 1,
    [WeaponId.Catapult]: Math.max(1, Math.floor(1 * scale)),
    [WeaponId.Juggernaut]: 0,
    [WeaponId.Transport]: 0,
  };
}

function defaultShips(scale = 1): Record<ShipId, number> {
  return {
    [ShipId.Raft]: 99,
    [ShipId.TowerShip]: Math.floor(6 * scale),
    [ShipId.Warship]: Math.floor(2 * scale),
  };
}

function ringDevSlots(center: HexPos, count = 10): HexPos[] {
  const candidates: HexPos[] = [
    { x: center.x - 2, y: center.y - 1 },
    { x: center.x - 1, y: center.y - 2 },
    { x: center.x + 1, y: center.y - 2 },
    { x: center.x + 2, y: center.y - 1 },
    { x: center.x + 2, y: center.y + 1 },
    { x: center.x + 1, y: center.y + 2 },
    { x: center.x - 1, y: center.y + 2 },
    { x: center.x - 2, y: center.y + 1 },
    { x: center.x - 3, y: center.y },
    { x: center.x + 3, y: center.y },
    { x: center.x, y: center.y - 3 },
    { x: center.x, y: center.y + 3 },
  ];
  return candidates
    .filter((p) => p.x >= 2 && p.y >= 2 && p.x < MAP_W - 2 && p.y < MAP_H - 2)
    .slice(0, count);
}

/**
 * Hand-sculpted + deterministic 48x48 Jingzhou–Red Cliffs Map:
 * - Yangtze River sweeping SW -> NE across the middle of the map
 * - Han River joining from Xiangyang (NW) into Xiakou
 * - Northern Cao Cao plains & Nanyang mountain pass
 * - Central Chibi (Red Cliffs) chokepoint with forests, cliffs & Wulin / Chibi opposing ports
 * - Southern Liu Bei (Jiangxia / Jiangling) & Eastern Sun Quan (Chaisang / Lujiang / Hefei Gate)
 */
function buildJingzhouRedCliffsMap(bases: Base[]): HexMapData {
  const tiles: TileData[] = new Array(MAP_W * MAP_H);

  // Deterministic pseudo-noise helper for natural ink-wash terrain variation
  const hash2d = (x: number, y: number): number => {
    const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    return n - Math.floor(n);
  };

  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      let terrain = TerrainId.Grass;
      let elevation = 0;
      const h = hash2d(x, y);

      // 1. Main Yangtze River curve from (0, 34) -> (24, 24) -> (47, 16)
      const yangtzeCenterY = 34 - x * 0.38 + Math.sin(x * 0.18) * 2.2;
      const distYangtze = Math.abs(y - yangtzeCenterY);

      // 2. Han River flowing from (8, 4) -> (21, 24)
      const hanCenterX = 8 + (y - 4) * 0.65 + Math.cos(y * 0.22) * 1.4;
      const distHan = y >= 4 && y <= 25 ? Math.abs(x - hanCenterX) : 99;

      // 3. Mountain ranges: NW border, Red Cliffs ridge, Eastern mountains
      const isBorderMountain = x <= 1 || y <= 1 || x >= MAP_W - 2 || y >= MAP_H - 2;
      const isNorthRidge = y >= 11 && y <= 14 && x >= 12 && x <= 26 && Math.abs(x - 19) > 1;
      const isSouthWestRidge = y >= 37 && y <= 41 && x >= 11 && x <= 22 && Math.abs(x - 16) > 1;
      const isEastRidge = x >= 34 && x <= 37 && y >= 22 && y <= 34 && Math.abs(y - 28) > 1;

      if (distYangtze <= 1.7) {
        terrain = distYangtze <= 0.7 ? TerrainId.Sea : TerrainId.River;
        elevation = 0;
      } else if (distHan <= 1.1) {
        terrain = TerrainId.River;
        elevation = 0;
      } else if (isBorderMountain || isNorthRidge || isSouthWestRidge || isEastRidge) {
        terrain = h > 0.35 ? TerrainId.Cliff : TerrainId.MountainPath;
        elevation = terrain === TerrainId.Cliff ? 3 : 2;
      } else {
        // Rich natural biomes
        if (distYangtze > 1.7 && distYangtze <= 3.1 && h > 0.62) {
          terrain = TerrainId.Wetland;
        } else if (y < 14 && h > 0.7) {
          terrain = TerrainId.Sand; // Northern plains cavalry country
        } else if (h > 0.76) {
          terrain = TerrainId.Forest;
          elevation = 1;
        } else if (h > 0.68) {
          terrain = TerrainId.Highland;
          elevation = 2;
        } else if (h < 0.08 && y > 30) {
          terrain = TerrainId.Poison;
        } else if (h < 0.25) {
          terrain = TerrainId.Earth;
        }
      }

      // Key Bridges & Fords across rivers
      if (Math.abs(x - 13) <= 0 && Math.abs(y - Math.round(yangtzeCenterY)) <= 2) {
        terrain = TerrainId.Ford;
      }
      if (Math.abs(x - 14) <= 1 && Math.abs(y - 14) <= 1) {
        terrain = TerrainId.Bridge;
      }

      // Compute owning areaId (nearest base)
      let nearestBaseId = -1;
      let bestDist = Infinity;
      for (const b of bases) {
        const d = Math.hypot(x - b.pos.x, y - b.pos.y);
        if (d < bestDist) {
          bestDist = d;
          nearestBaseId = b.id;
        }
      }

      tiles[y * MAP_W + x] = {
        x,
        y,
        terrain,
        elevation,
        areaId: nearestBaseId,
        baseId: -1,
        unitId: -1,
        facilityId: -1,
        structureId: -1,
        fireTurns: 0,
      };
    }
  }

  // Carve clear approaches & highway roads between major bases
  const roadPairs: Array<[HexPos, HexPos]> = [
    [{ x: 10, y: 8 }, { x: 19, y: 12 }],   // Xiangyang -> Nanyang Gate
    [{ x: 19, y: 12 }, { x: 26, y: 8 }],   // Nanyang Gate -> Xinye
    [{ x: 10, y: 8 }, { x: 21, y: 20 }],   // Xiangyang -> Wulin Port
    [{ x: 26, y: 8 }, { x: 21, y: 20 }],   // Xinye -> Wulin Port
    [{ x: 10, y: 39 }, { x: 16, y: 39 }],  // Jiangling -> Jingnan Gate
    [{ x: 16, y: 39 }, { x: 25, y: 35 }],  // Jingnan Gate -> Jiangxia
    [{ x: 25, y: 35 }, { x: 22, y: 28 }],  // Jiangxia -> Xiakou Port
    [{ x: 39, y: 36 }, { x: 35, y: 28 }],  // Chaisang -> Hefei Gate
    [{ x: 35, y: 28 }, { x: 40, y: 23 }],  // Hefei Gate -> Lujiang
    [{ x: 39, y: 36 }, { x: 29, y: 26 }],  // Chaisang -> Chibi Port
  ];

  for (const [a, b] of roadPairs) {
    const steps = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) * 2;
    for (let i = 0; i <= steps; i++) {
      const rx = Math.round(a.x + ((b.x - a.x) * i) / steps);
      const ry = Math.round(a.y + ((b.y - a.y) * i) / steps);
      const t = tiles[ry * MAP_W + rx];
      if (t && t.terrain !== TerrainId.River && t.terrain !== TerrainId.Sea) {
        t.terrain = TerrainId.Road;
        t.elevation = 0;
      }
    }
  }

  // Ensure Red Cliffs (Wulin 21,20 <-> Chibi 29,26) has lush forest banks for Fire Plots!
  const forestClusters: HexPos[] = [
    { x: 22, y: 19 }, { x: 23, y: 19 }, { x: 24, y: 20 }, { x: 20, y: 19 },
    { x: 24, y: 27 }, { x: 25, y: 28 }, { x: 26, y: 27 }, { x: 28, y: 27 },
  ];
  for (const fc of forestClusters) {
    const t = tiles[fc.y * MAP_W + fc.x];
    if (t && t.terrain !== TerrainId.River && t.terrain !== TerrainId.Sea) {
      t.terrain = TerrainId.Forest;
      t.elevation = 1;
    }
  }

  // Ensure area around every base is passable
  for (const base of bases) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const tx = base.pos.x + dx;
        const ty = base.pos.y + dy;
        const t = tiles[ty * MAP_W + tx];
        if (!t) continue;
        if (t.terrain === TerrainId.Cliff) {
          t.terrain = TerrainId.Grass;
          t.elevation = 0;
        }
        if (base.type !== 'port' && (t.terrain === TerrainId.River || t.terrain === TerrainId.Sea)) {
          t.terrain = TerrainId.Grass;
        }
      }
    }
  }

  return { width: MAP_W, height: MAP_H, tiles };
}

export function createJingzhouRedCliffsScenario(): ScenarioDefinition {
  const forces: Force[] = [
    {
      id: 1, name: 'กองทัพเล่าปี่ (จ๊กก๊ก)', shortName: 'เล่าปี่', leaderId: 101,
      color: '#16a34a', accentColor: '#86efac', isAI: false,
      ap: 180, maxAp: 255, tp: 450, researchedTechs: ['spear_1'],
    },
    {
      id: 2, name: 'กองทัพโจโฉ (วุยก๊ก)', shortName: 'โจโฉ', leaderId: 201,
      color: '#2563eb', accentColor: '#93c5fd', isAI: true,
      ap: 200, maxAp: 255, tp: 600, researchedTechs: ['cav_1', 'spear_1'],
    },
    {
      id: 3, name: 'กองทัพซุนกวน (ง่อก๊ก)', shortName: 'ซุนกวน', leaderId: 301,
      color: '#dc2626', accentColor: '#fca5a5', isAI: true,
      ap: 180, maxAp: 255, tp: 500, researchedTechs: ['bow_1', 'fire_1'],
    },
  ];

  // 6 Cities + 3 Gates + 4 Ports = 13 Bases
  const bases: Base[] = [
    // === 6 CITIES ===
    {
      id: 1, name: 'กังแฮ', chineseName: '江夏', type: 'city', forceId: 1, districtId: 1,
      pos: { x: 25, y: 35 }, hp: 4500, maxHp: 4500, gold: 4800, food: 42000, troops: 24000,
      will: 92, order: 90, riceRate: 5, weapons: defaultWeapons(1.1), ships: defaultShips(1.0),
      devSlots: ringDevSlots({ x: 25, y: 35 }, 10), facilityIds: [],
      description: 'ฐานที่มั่นหลักของเล่าปี่และขงเบ้งฝั่งใต้แม่น้ำแยงซี',
    },
    {
      id: 2, name: 'กังเหลง', chineseName: '江陵', type: 'city', forceId: 1, districtId: 1,
      pos: { x: 10, y: 39 }, hp: 5000, maxHp: 5000, gold: 3600, food: 35000, troops: 19000,
      will: 88, order: 86, riceRate: 4, weapons: defaultWeapons(0.9), ships: defaultShips(0.8),
      devSlots: ringDevSlots({ x: 10, y: 39 }, 10), facilityIds: [],
      description: 'เมืองหน้าด่านยุทธศาสตร์ฝั่งตะวันตกของเกงจิ๋ว',
    },
    {
      id: 3, name: 'ซินเอี๋ย', chineseName: '新野', type: 'city', forceId: 2, districtId: 2,
      pos: { x: 26, y: 8 }, hp: 4800, maxHp: 4800, gold: 6500, food: 55000, troops: 34000,
      will: 94, order: 92, riceRate: 5, weapons: defaultWeapons(1.4), ships: defaultShips(1.0),
      devSlots: ringDevSlots({ x: 26, y: 8 }, 10), facilityIds: [],
      description: 'กองบัญชาการใหญ่ทัพวุยของโจโฉก่อนยกทัพลงใต้',
    },
    {
      id: 4, name: 'ซงหยง', chineseName: '襄陽', type: 'city', forceId: 2, districtId: 2,
      pos: { x: 10, y: 8 }, hp: 5500, maxHp: 5500, gold: 5200, food: 48000, troops: 28000,
      will: 90, order: 88, riceRate: 6, weapons: defaultWeapons(1.2), ships: defaultShips(1.2),
      devSlots: ringDevSlots({ x: 10, y: 8 }, 10), facilityIds: [],
      description: 'เมืองหลวงแห่งเกงจิ๋วเหนือ ป้อมปราการแข็งแกร่งริมแม่น้ำฮั่น',
    },
    {
      id: 5, name: 'ไฉซาง', chineseName: '柴桑', type: 'city', forceId: 3, districtId: 3,
      pos: { x: 39, y: 36 }, hp: 5000, maxHp: 5000, gold: 5600, food: 46000, troops: 27000,
      will: 94, order: 92, riceRate: 5, weapons: defaultWeapons(1.1), ships: defaultShips(1.6),
      devSlots: ringDevSlots({ x: 39, y: 36 }, 10), facilityIds: [],
      description: 'กองบัญชาการใหญ่ทัพเรือของจิวยี่และซุนกวน',
    },
    {
      id: 6, name: 'ลู่เจียง', chineseName: '廬江', type: 'city', forceId: 3, districtId: 3,
      pos: { x: 40, y: 23 }, hp: 4400, maxHp: 4400, gold: 4000, food: 34000, troops: 20000,
      will: 88, order: 88, riceRate: 5, weapons: defaultWeapons(1.0), ships: defaultShips(1.3),
      devSlots: ringDevSlots({ x: 40, y: 23 }, 8), facilityIds: [],
      description: 'เมืองท่าสำคัญทางฝั่งตะวันออกเฉียงเหนือของง่อก๊ก',
    },

    // === 3 STRATEGIC GATES ===
    {
      id: 7, name: 'ด่านเกงหนาน', chineseName: '荊南關', type: 'gate', forceId: 1, districtId: 1,
      pos: { x: 16, y: 39 }, hp: 3600, maxHp: 3600, gold: 800, food: 12000, troops: 7500,
      will: 85, order: 90, riceRate: 5, weapons: defaultWeapons(0.4), ships: defaultShips(0),
      devSlots: [], facilityIds: [],
      description: 'ด่านภูเขาเชื่อมเส้นทางระหว่างกังเหลงและกังแฮ',
    },
    {
      id: 8, name: 'ด่านหนานหยาง', chineseName: '南陽關', type: 'gate', forceId: 2, districtId: 2,
      pos: { x: 19, y: 12 }, hp: 4000, maxHp: 4000, gold: 1000, food: 14000, troops: 9000,
      will: 88, order: 90, riceRate: 5, weapons: defaultWeapons(0.5), ships: defaultShips(0),
      devSlots: [], facilityIds: [],
      description: 'ด่านเขาคอขวดคุมแนวรบระหว่างซงหยงกับซินเอี๋ย',
    },
    {
      id: 9, name: 'ด่านหับป๋า', chineseName: '合肥關', type: 'gate', forceId: 3, districtId: 3,
      pos: { x: 35, y: 28 }, hp: 3800, maxHp: 3800, gold: 900, food: 12000, troops: 8000,
      will: 88, order: 90, riceRate: 5, weapons: defaultWeapons(0.4), ships: defaultShips(0),
      devSlots: [], facilityIds: [],
      description: 'ด่านยุทธศาสตร์ป้องกันเส้นทางลงใต้สู่ไฉซาง',
    },

    // === 4 YANGTZE PORTS ===
    {
      id: 10, name: 'ท่าแฮเค้า', chineseName: '夏口港', type: 'port', forceId: 1, districtId: 1,
      pos: { x: 22, y: 28 }, hp: 2800, maxHp: 2800, gold: 1200, food: 14000, troops: 8000,
      will: 88, order: 88, riceRate: 5, weapons: defaultWeapons(0.4), ships: defaultShips(1.0),
      devSlots: [], facilityIds: [],
      description: 'ท่าเรือยุทธศาสตร์ฝั่งใต้ของเล่าปี่ ตรงข้ามท่าอูหลิน',
    },
    {
      id: 11, name: 'ท่าอูหลิน', chineseName: '烏林港', type: 'port', forceId: 2, districtId: 2,
      pos: { x: 21, y: 20 }, hp: 3000, maxHp: 3000, gold: 1500, food: 18000, troops: 11000,
      will: 86, order: 85, riceRate: 5, weapons: defaultWeapons(0.5), ships: defaultShips(1.4),
      devSlots: [], facilityIds: [],
      description: 'ค่ายเรือใหญ่ของโจโฉริมฝั่งเหนือของศึกเซ็กเพ็ก — จุดยุทธศาสตร์ที่เสี่ยงต่ออุบายเพลิง!',
    },
    {
      id: 12, name: 'ท่าเซ็กเพ็ก', chineseName: '赤壁港', type: 'port', forceId: 3, districtId: 3,
      pos: { x: 29, y: 26 }, hp: 3000, maxHp: 3000, gold: 1500, food: 16000, troops: 10000,
      will: 92, order: 90, riceRate: 5, weapons: defaultWeapons(0.5), ships: defaultShips(1.5),
      devSlots: [], facilityIds: [],
      description: 'ผาแดงอันเลื่องชื่อ ฐานปล่อยเรือเพลิงของจิวยี่และอุยกาย',
    },
    {
      id: 13, name: 'ท่าปากน้ำเจียงตง', chineseName: '江東港', type: 'port', forceId: 3, districtId: 3,
      pos: { x: 35, y: 18 }, hp: 2600, maxHp: 2600, gold: 1000, food: 12000, troops: 7500,
      will: 88, order: 88, riceRate: 5, weapons: defaultWeapons(0.4), ships: defaultShips(1.2),
      devSlots: [], facilityIds: [],
      description: 'ท่าเรือลาดตระเวนตอนล่างแม่น้ำแยงซีของง่อก๊ก',
    },
  ];

  // Initial Facilities (showing PUK Absorption readiness right away — 2 adjacent markets/farms at Jiangxia!)
  const jxSlots = bases[0].devSlots;
  const xySlots = bases[2].devSlots;
  const csSlots = bases[4].devSlots;

  const initialFacilities: Facility[] = [
    // Jiangxia (Liu Bei): 2 Markets + 2 Farms + Barracks + Forge so player can test PUK Lv.1->Lv.2 Absorb on Turn 1!
    { id: 1001, type: 'market', level: 1, pos: jxSlots[0], baseId: 1, hp: 300, maxHp: 300, isComplete: true },
    { id: 1002, type: 'market', level: 1, pos: jxSlots[1], baseId: 1, hp: 300, maxHp: 300, isComplete: true },
    { id: 1003, type: 'farm', level: 1, pos: jxSlots[2], baseId: 1, hp: 300, maxHp: 300, isComplete: true },
    { id: 1004, type: 'farm', level: 1, pos: jxSlots[3], baseId: 1, hp: 300, maxHp: 300, isComplete: true },
    { id: 1005, type: 'barracks', level: 1, pos: jxSlots[4], baseId: 1, hp: 400, maxHp: 400, isComplete: true },
    { id: 1006, type: 'forge', level: 1, pos: jxSlots[5], baseId: 1, hp: 400, maxHp: 400, isComplete: true },
    // Xinye (Cao Cao)
    { id: 1010, type: 'market', level: 2, pos: xySlots[0], baseId: 3, hp: 450, maxHp: 450, isComplete: true },
    { id: 1011, type: 'farm', level: 2, pos: xySlots[1], baseId: 3, hp: 450, maxHp: 450, isComplete: true },
    { id: 1012, type: 'barracks', level: 1, pos: xySlots[2], baseId: 3, hp: 400, maxHp: 400, isComplete: true },
    { id: 1013, type: 'stable', level: 1, pos: xySlots[3], baseId: 3, hp: 400, maxHp: 400, isComplete: true },
    // Chaisang (Sun Quan)
    { id: 1020, type: 'market', level: 2, pos: csSlots[0], baseId: 5, hp: 450, maxHp: 450, isComplete: true },
    { id: 1021, type: 'farm', level: 1, pos: csSlots[1], baseId: 5, hp: 300, maxHp: 300, isComplete: true },
    { id: 1022, type: 'barracks', level: 1, pos: csSlots[2], baseId: 5, hp: 400, maxHp: 400, isComplete: true },
  ];

  // Pre-placed Battlefield Structures & Red Cliffs Chain-Fire Trap Line!
  const initialStructures: FieldStructure[] = [
    { id: 2001, type: 'fireBall', forceId: 1, pos: { x: 22, y: 21 }, hp: 120, maxHp: 120 },
    { id: 2002, type: 'fireTrap', forceId: 1, pos: { x: 23, y: 21 }, hp: 100, maxHp: 100 },
    { id: 2003, type: 'flameOrb', forceId: 3, pos: { x: 24, y: 21 }, hp: 120, maxHp: 120 },
    { id: 2004, type: 'drumPlatform', forceId: 1, pos: { x: 23, y: 31 }, hp: 400, maxHp: 400 },
    { id: 2005, type: 'watchtower', forceId: 2, pos: { x: 20, y: 18 }, hp: 500, maxHp: 500 },
  ];

  // Initial Vanguard Units deployed on the Yangtze Frontline!
  const initialUnits: ScenarioDefinition['initialUnits'] = [
    // Liu Bei Vanguard: Sworn Brothers (Guan Yu + Zhang Fei) & Strategists (Zhuge Liang + Pang Tong) & Zhao Yun
    {
      id: 3001, forceId: 1, officerIds: [102, 103], weaponId: WeaponId.Spear, shipId: ShipId.TowerShip,
      pos: { x: 23, y: 29 }, troops: 9000, maxTroops: 12000, will: 95, food: 12000, gold: 400, originBaseId: 1,
    },
    {
      id: 3002, forceId: 1, officerIds: [104, 106], weaponId: WeaponId.Bow, shipId: ShipId.TowerShip,
      pos: { x: 24, y: 30 }, troops: 7500, maxTroops: 12000, will: 100, food: 10000, gold: 500, originBaseId: 1,
    },
    {
      id: 3003, forceId: 1, officerIds: [105], weaponId: WeaponId.Cavalry, shipId: ShipId.TowerShip,
      pos: { x: 21, y: 30 }, troops: 8000, maxTroops: 11000, will: 95, food: 10000, gold: 300, originBaseId: 1,
    },
    // Cao Cao Vanguard at Wulin North Bank (right near the Chain-Fire trap line!)
    {
      id: 3010, forceId: 2, officerIds: [201, 208], weaponId: WeaponId.Cavalry, shipId: ShipId.TowerShip,
      pos: { x: 23, y: 19 }, troops: 11000, maxTroops: 15000, will: 95, food: 15000, gold: 600, originBaseId: 3,
    },
    {
      id: 3011, forceId: 2, officerIds: [204, 206], weaponId: WeaponId.Halberd, shipId: ShipId.TowerShip,
      pos: { x: 22, y: 20 }, troops: 9500, maxTroops: 11000, will: 92, food: 12000, gold: 400, originBaseId: 11,
    },
    {
      id: 3012, forceId: 2, officerIds: [202, 205], weaponId: WeaponId.Bow, shipId: ShipId.TowerShip,
      pos: { x: 24, y: 20 }, troops: 8500, maxTroops: 12000, will: 94, food: 12000, gold: 400, originBaseId: 3,
    },
    {
      id: 3013, forceId: 2, officerIds: [212, 213], weaponId: WeaponId.Spear, shipId: ShipId.Warship,
      pos: { x: 22, y: 23 }, troops: 8000, maxTroops: 9000, will: 88, food: 10000, gold: 300, originBaseId: 11,
    },
    // Sun Quan Allied Red Cliffs Navy!
    {
      id: 3020, forceId: 3, officerIds: [302, 312], weaponId: WeaponId.Bow, shipId: ShipId.Warship,
      pos: { x: 27, y: 25 }, troops: 9500, maxTroops: 12000, will: 100, food: 13000, gold: 500, originBaseId: 5,
    },
    {
      id: 3021, forceId: 3, officerIds: [304, 305], weaponId: WeaponId.Halberd, shipId: ShipId.Warship,
      pos: { x: 26, y: 24 }, troops: 8500, maxTroops: 10000, will: 96, food: 11000, gold: 400, originBaseId: 12,
    },
  ];

  return {
    id: 'jingzhou_red_cliffs_208',
    title: 'ศึกเกงจิ๋ว–เซ็กเพ็ก (ค.ศ. 208)',
    subtitle: 'แผนที่ยุทธศาสตร์ 48×48 · 3 ก๊ก · 6 เมือง + 3 ด่าน + 4 ท่าเรือ · พันธมิตรเล่าปี่–ซุนกวนต้านทัพโจโฉ',
    year: 208,
    month: 6, // Starts June 208 => 1st of July Annual Harvest triggers in just 3 turns!
    width: MAP_W,
    height: MAP_H,
    seed: 2080601,
    forces,
    bases,
    persons: createInitialOfficers(),
    initialUnits,
    initialFacilities,
    initialStructures,
    diplomacy: [
      { forceA: 1, forceB: 3, friendliness: 85, state: 'allied', truceTurns: 36 }, // พันธมิตรเล่าปี่-ซุนกวน!
      { forceA: 1, forceB: 2, friendliness: 5, state: 'hostile', truceTurns: 0 },
      { forceA: 2, forceB: 3, friendliness: 10, state: 'hostile', truceTurns: 0 },
    ],
    buildMap: () => buildJingzhouRedCliffsMap(bases),
  };
}
