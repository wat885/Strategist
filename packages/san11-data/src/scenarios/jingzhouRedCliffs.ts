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
  WeaponId,
} from '@san11/core';
import { createInitialOfficers } from '../officers.js';
import {
  assignBaseAreas,
  carveExactCorridor,
  clearCityApron,
  createBaseMap,
  drawMapBorderCliffs,
  drawRiverChannel,
  drawSolidCliffRidge,
  ensurePortConnectivity,
  paintHexDisk,
  placeLandingBeach,
} from '../mapSculptor.js';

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

function ringDevSlots(center: HexPos, count = 8): HexPos[] {
  const candidates: HexPos[] = [
    { x: center.x - 2, y: center.y - 1 },
    { x: center.x - 1, y: center.y - 2 },
    { x: center.x + 1, y: center.y - 2 },
    { x: center.x + 2, y: center.y - 1 },
    { x: center.x + 2, y: center.y + 1 },
    { x: center.x + 1, y: center.y + 2 },
    { x: center.x - 1, y: center.y + 2 },
    { x: center.x - 2, y: center.y + 1 },
  ];
  return candidates
    .filter((p) => p.x >= 3 && p.y >= 3 && p.x < MAP_W - 3 && p.y < MAP_H - 3)
    .slice(0, count);
}

/**
 * Authentic RTK11-Style 48x48 Jingzhou–Red Cliffs Map:
 * - 100% Solid Impassable Cliff Walls sealing every regional pass (ZERO random holes!)
 * - 3 True Chokepoint Gates (ด่านหนานหยาง, ด่านเกงหนาน, ด่านหับป๋า) carved 1-hex wide
 * - Steep Yangtze & Han Riverbanks crossable ONLY via Ports, Landing Beaches, Fords & Bridges!
 */
function buildJingzhouRedCliffsMap(bases: Base[]): HexMapData {
  const map = createBaseMap(MAP_W, MAP_H);

  const hash2d = (x: number, y: number): number => {
    const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    return n - Math.floor(n);
  };

  // Pass 1: Natural Biomes (Plains, Forests, Sands, Wetlands)
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const t = map.tiles[y * MAP_W + x];
      const h = hash2d(x, y);
      if (y < 14 && h > 0.72) {
        t.terrain = TerrainId.Sand;
      } else if (h > 0.77) {
        t.terrain = TerrainId.Forest;
        t.elevation = 1;
      } else if (h > 0.69) {
        t.terrain = TerrainId.Highland;
        t.elevation = 2;
      } else if (h < 0.08 && y > 32) {
        t.terrain = TerrainId.Wetland;
      } else if (h < 0.22) {
        t.terrain = TerrainId.Earth;
      }
    }
  }

  // Pass 2: Major Continuous Rivers (Yangtze sweeping SW -> NE, Han River from NW)
  drawRiverChannel(
    map,
    [
      { x: 0, y: 33 },
      { x: 12, y: 30 },
      { x: 22, y: 24 },
      { x: 32, y: 21 },
      { x: 47, y: 15 },
    ],
    2,
    true
  );
  drawRiverChannel(
    map,
    [
      { x: 14, y: 0 },
      { x: 15, y: 12 },
      { x: 19, y: 23 },
    ],
    1,
    false
  );

  // Pass 3: 100% Solid Impassable Cliff Walls (ZERO leaks!)
  drawMapBorderCliffs(map, 2);

  // 3A. North Mountain Wall separating Xiangyang (West) from Xinye (East) -> ONLY pass = ด่านหนานหยาง (19,12)!
  drawSolidCliffRidge(
    map,
    [
      { x: 19, y: 1 },
      { x: 19, y: 12 },
      { x: 19, y: 19 },
    ],
    2,
    true
  );

  // 3B. Southwest Mountain Wall separating Jiangling (10,39) from Jiangxia (25,35) -> ONLY pass = ด่านเกงหนาน (16,39)!
  drawSolidCliffRidge(
    map,
    [
      { x: 16, y: 28 },
      { x: 16, y: 39 },
      { x: 16, y: 46 },
    ],
    2,
    true
  );

  // 3C. East Dabie Mountain Wall separating Lujiang (40,23) from Chaisang (39,36) -> ONLY pass = ด่านหับป๋า (35,28)!
  drawSolidCliffRidge(
    map,
    [
      { x: 31, y: 26 },
      { x: 35, y: 28 },
      { x: 46, y: 29 },
    ],
    2,
    true
  );

  // Pass 4: Carve EXACT 1-Hex Historical Chokepoint Corridors through Cliffs & Connect Bases!
  // North Corridor via ด่านหนานหยาง (19,12) — crosses Han River via Bridge!
  carveExactCorridor(map, { x: 10, y: 8 }, { x: 19, y: 12 }, TerrainId.Road, 0, {
    bridgeOverWater: true,
    mountainInCliff: true,
  });
  carveExactCorridor(map, { x: 19, y: 12 }, { x: 26, y: 8 }, TerrainId.Road, 0, {
    mountainInCliff: true,
  });

  // Southwest Corridor via ด่านเกงหนาน (16,39)
  carveExactCorridor(map, { x: 10, y: 39 }, { x: 16, y: 39 }, TerrainId.Road, 0, {
    mountainInCliff: true,
  });
  carveExactCorridor(map, { x: 16, y: 39 }, { x: 25, y: 35 }, TerrainId.Road, 0, {
    mountainInCliff: true,
  });

  // East Corridor via ด่านหับป๋า (35,28)
  carveExactCorridor(map, { x: 39, y: 36 }, { x: 35, y: 28 }, TerrainId.Road, 0, {
    mountainInCliff: true,
  });
  carveExactCorridor(map, { x: 35, y: 28 }, { x: 40, y: 23 }, TerrainId.Road, 0, {
    mountainInCliff: true,
  });

  // Interior Roads to Ports (never piercing the 3 mountain walls!)
  carveExactCorridor(map, { x: 26, y: 8 }, { x: 22, y: 19 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 25, y: 35 }, { x: 22, y: 27 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 39, y: 36 }, { x: 29, y: 25 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 40, y: 23 }, { x: 35, y: 18 }, TerrainId.Road, 0);

  // Explicit River Crossings: Western Ford & Red Cliffs Landing Beaches!
  paintHexDisk(map, { x: 12, y: 30 }, 1, TerrainId.Ford, 0);
  carveExactCorridor(map, { x: 10, y: 39 }, { x: 12, y: 30 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 10, y: 8 }, { x: 12, y: 30 }, TerrainId.Road, 0);

  // Red Cliffs North & South Landing Beaches (for amphibious assault!)
  placeLandingBeach(map, { x: 23, y: 21 }); // North Wulin Beach
  placeLandingBeach(map, { x: 24, y: 26 }); // South Red Cliffs Beach

  // Lush Forest Banks at Red Cliffs for Fire Plots!
  const forestSpots: HexPos[] = [
    { x: 23, y: 19 }, { x: 24, y: 19 }, { x: 24, y: 20 },
    { x: 25, y: 27 }, { x: 26, y: 27 }, { x: 27, y: 27 },
  ];
  for (const fc of forestSpots) {
    const t = map.tiles[fc.y * MAP_W + fc.x];
    if (t && t.terrain !== TerrainId.River && t.terrain !== TerrainId.Sea && t.terrain !== TerrainId.Cliff) {
      t.terrain = TerrainId.Forest;
      t.elevation = 1;
    }
  }

  // Clear ONLY Cities (NEVER clear Gates' flanking cliffs!) and verify Port water+land links!
  for (const b of bases) {
    if (b.type === 'city') {
      clearCityApron(map, b);
    } else if (b.type === 'port') {
      ensurePortConnectivity(map, b.pos);
    }
  }

  assignBaseAreas(map, bases);
  return map;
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

  // 6 Cities + 3 True Chokepoint Gates + 4 Yangtze Ports = 13 Bases
  const bases: Base[] = [
    // === 6 CITIES ===
    {
      id: 1, name: 'กังแฮ', chineseName: 'กังแฮ', type: 'city', forceId: 1, districtId: 1,
      pos: { x: 25, y: 35 }, hp: 4500, maxHp: 4500, gold: 4800, food: 42000, troops: 24000,
      will: 92, order: 90, riceRate: 5, weapons: defaultWeapons(1.1), ships: defaultShips(1.0),
      devSlots: ringDevSlots({ x: 25, y: 35 }, 8), facilityIds: [],
      description: 'ฐานที่มั่นหลักของเล่าปี่และขงเบ้งฝั่งใต้แม่น้ำแยงซี',
    },
    {
      id: 2, name: 'กังเหลง', chineseName: 'กังเหลง', type: 'city', forceId: 1, districtId: 1,
      pos: { x: 10, y: 39 }, hp: 5000, maxHp: 5000, gold: 3600, food: 35000, troops: 19000,
      will: 88, order: 86, riceRate: 4, weapons: defaultWeapons(0.9), ships: defaultShips(0.8),
      devSlots: ringDevSlots({ x: 10, y: 39 }, 8), facilityIds: [],
      description: 'เมืองหน้าด่านยุทธศาสตร์ฝั่งตะวันตกของเกงจิ๋ว',
    },
    {
      id: 3, name: 'ซินเอี๋ย', chineseName: 'ซินเอี๋ย', type: 'city', forceId: 2, districtId: 2,
      pos: { x: 26, y: 8 }, hp: 4800, maxHp: 4800, gold: 6500, food: 55000, troops: 34000,
      will: 94, order: 92, riceRate: 5, weapons: defaultWeapons(1.4), ships: defaultShips(1.0),
      devSlots: ringDevSlots({ x: 26, y: 8 }, 8), facilityIds: [],
      description: 'กองบัญชาการใหญ่ทัพวุยของโจโฉก่อนยกทัพลงใต้',
    },
    {
      id: 4, name: 'ซงหยง', chineseName: 'ซงหยง', type: 'city', forceId: 2, districtId: 2,
      pos: { x: 10, y: 8 }, hp: 5500, maxHp: 5500, gold: 5200, food: 48000, troops: 28000,
      will: 90, order: 88, riceRate: 6, weapons: defaultWeapons(1.2), ships: defaultShips(1.2),
      devSlots: ringDevSlots({ x: 10, y: 8 }, 8), facilityIds: [],
      description: 'เมืองหลวงแห่งเกงจิ๋วเหนือ ป้อมปราการแข็งแกร่งริมแม่น้ำฮั่น',
    },
    {
      id: 5, name: 'ไฉซาง', chineseName: 'ไฉซาง', type: 'city', forceId: 3, districtId: 3,
      pos: { x: 39, y: 36 }, hp: 5000, maxHp: 5000, gold: 5600, food: 46000, troops: 27000,
      will: 94, order: 92, riceRate: 5, weapons: defaultWeapons(1.1), ships: defaultShips(1.6),
      devSlots: ringDevSlots({ x: 39, y: 36 }, 8), facilityIds: [],
      description: 'กองบัญชาการใหญ่ทัพเรือของจิวยี่และซุนกวน',
    },
    {
      id: 6, name: 'ลู่เจียง', chineseName: 'ลู่เจียง', type: 'city', forceId: 3, districtId: 3,
      pos: { x: 40, y: 23 }, hp: 4400, maxHp: 4400, gold: 4000, food: 34000, troops: 20000,
      will: 88, order: 88, riceRate: 5, weapons: defaultWeapons(1.0), ships: defaultShips(1.3),
      devSlots: ringDevSlots({ x: 40, y: 23 }, 6), facilityIds: [],
      description: 'เมืองท่าสำคัญทางฝั่งตะวันออกเฉียงเหนือของง่อก๊ก',
    },

    // === 3 TRUE 1-HEX CHOKEPOINT GATES ===
    {
      id: 7, name: 'ด่านเกงหนาน', chineseName: 'ด่านเกงหนาน', type: 'gate', forceId: 1, districtId: 1,
      pos: { x: 16, y: 39 }, hp: 3800, maxHp: 3800, gold: 800, food: 12000, troops: 7500,
      will: 88, order: 90, riceRate: 5, weapons: defaultWeapons(0.4), ships: defaultShips(0),
      devSlots: [], facilityIds: [],
      description: 'ด่านคอขวดหน้าผา 1 ช่อง เชื่อมเส้นทางบกเดียวระหว่างกังเหลงกับกังแฮ!',
    },
    {
      id: 8, name: 'ด่านหนานหยาง', chineseName: 'ด่านหนานหยาง', type: 'gate', forceId: 2, districtId: 2,
      pos: { x: 19, y: 12 }, hp: 4200, maxHp: 4200, gold: 1000, food: 14000, troops: 9000,
      will: 90, order: 90, riceRate: 5, weapons: defaultWeapons(0.5), ships: defaultShips(0),
      devSlots: [], facilityIds: [],
      description: 'ด่านคอขวดหน้าผา 1 ช่อง กั้นแนวเขาเด็ดขาดระหว่างซงหยงกับซินเอี๋ย!',
    },
    {
      id: 9, name: 'ด่านหับป๋า', chineseName: 'ด่านหับป๋า', type: 'gate', forceId: 3, districtId: 3,
      pos: { x: 35, y: 28 }, hp: 4000, maxHp: 4000, gold: 900, food: 12000, troops: 8000,
      will: 90, order: 90, riceRate: 5, weapons: defaultWeapons(0.4), ships: defaultShips(0),
      devSlots: [], facilityIds: [],
      description: 'ด่านคอขวดหน้าผา 1 ช่อง ป้องกันเส้นทางลงใต้จากลู่เจียงสู่ไฉซาง!',
    },

    // === 4 YANGTZE PORTS (Key Embarkation Points!) ===
    {
      id: 10, name: 'ท่าแฮเค้า', chineseName: 'ท่าแฮเค้า', type: 'port', forceId: 1, districtId: 1,
      pos: { x: 22, y: 27 }, hp: 2800, maxHp: 2800, gold: 1200, food: 14000, troops: 8000,
      will: 88, order: 88, riceRate: 5, weapons: defaultWeapons(0.4), ships: defaultShips(1.0),
      devSlots: [], facilityIds: [],
      description: 'ท่าเรือยุทธศาสตร์ฝั่งใต้ของเล่าปี่ — จุดลงเรือสู่แม่น้ำแยงซี!',
    },
    {
      id: 11, name: 'ท่าอูหลิน', chineseName: 'ท่าอูหลิน', type: 'port', forceId: 2, districtId: 2,
      pos: { x: 22, y: 21 }, hp: 3000, maxHp: 3000, gold: 1500, food: 18000, troops: 11000,
      will: 86, order: 85, riceRate: 5, weapons: defaultWeapons(0.5), ships: defaultShips(1.4),
      devSlots: [], facilityIds: [],
      description: 'ค่ายเรือใหญ่ของโจโฉริมฝั่งเหนือของศึกเซ็กเพ็ก — จุดลงเรือสู่ผาแดง!',
    },
    {
      id: 12, name: 'ท่าเซ็กเพ็ก', chineseName: 'ท่าเซ็กเพ็ก', type: 'port', forceId: 3, districtId: 3,
      pos: { x: 29, y: 24 }, hp: 3000, maxHp: 3000, gold: 1500, food: 16000, troops: 10000,
      will: 92, order: 90, riceRate: 5, weapons: defaultWeapons(0.5), ships: defaultShips(1.5),
      devSlots: [], facilityIds: [],
      description: 'ผาแดงอันเลื่องชื่อ ฐานปล่อยเรือเพลิงของจิวยี่และอุยกาย',
    },
    {
      id: 13, name: 'ท่าปากน้ำเจียงตง', chineseName: 'ท่าปากน้ำเจียงตง', type: 'port', forceId: 3, districtId: 3,
      pos: { x: 35, y: 19 }, hp: 2600, maxHp: 2600, gold: 1000, food: 12000, troops: 7500,
      will: 88, order: 88, riceRate: 5, weapons: defaultWeapons(0.4), ships: defaultShips(1.2),
      devSlots: [], facilityIds: [],
      description: 'ท่าเรือลาดตระเวนตอนล่างแม่น้ำแยงซีของง่อก๊ก',
    },
  ];

  // Initial Single-Level Facilities
  const jxSlots = bases[0].devSlots;
  const xySlots = bases[2].devSlots;
  const csSlots = bases[4].devSlots;

  const initialFacilities: Facility[] = [
    { id: 1001, type: 'market', pos: jxSlots[0], baseId: 1, hp: 300, maxHp: 300, isComplete: true },
    { id: 1002, type: 'market', pos: jxSlots[1], baseId: 1, hp: 300, maxHp: 300, isComplete: true },
    { id: 1003, type: 'farm', pos: jxSlots[2], baseId: 1, hp: 300, maxHp: 300, isComplete: true },
    { id: 1004, type: 'farm', pos: jxSlots[3], baseId: 1, hp: 300, maxHp: 300, isComplete: true },
    { id: 1005, type: 'barracks', pos: jxSlots[4], baseId: 1, hp: 400, maxHp: 400, isComplete: true },
    { id: 1006, type: 'forge', pos: jxSlots[5], baseId: 1, hp: 400, maxHp: 400, isComplete: true },
    { id: 1010, type: 'market', pos: xySlots[0], baseId: 3, hp: 300, maxHp: 300, isComplete: true },
    { id: 1011, type: 'farm', pos: xySlots[1], baseId: 3, hp: 300, maxHp: 300, isComplete: true },
    { id: 1012, type: 'barracks', pos: xySlots[2], baseId: 3, hp: 400, maxHp: 400, isComplete: true },
    { id: 1013, type: 'stable', pos: xySlots[3], baseId: 3, hp: 400, maxHp: 400, isComplete: true },
    { id: 1020, type: 'market', pos: csSlots[0], baseId: 5, hp: 300, maxHp: 300, isComplete: true },
    { id: 1021, type: 'farm', pos: csSlots[1], baseId: 5, hp: 300, maxHp: 300, isComplete: true },
    { id: 1022, type: 'barracks', pos: csSlots[2], baseId: 5, hp: 400, maxHp: 400, isComplete: true },
  ];

  // Red Cliffs Chain-Fire Trap Line!
  const initialStructures: FieldStructure[] = [
    { id: 2001, type: 'fireBall', forceId: 1, pos: { x: 23, y: 20 }, hp: 120, maxHp: 120 },
    { id: 2002, type: 'fireTrap', forceId: 1, pos: { x: 24, y: 20 }, hp: 100, maxHp: 100 },
    { id: 2003, type: 'flameOrb', forceId: 3, pos: { x: 25, y: 20 }, hp: 120, maxHp: 120 },
    { id: 2004, type: 'drumPlatform', forceId: 1, pos: { x: 23, y: 30 }, hp: 400, maxHp: 400 },
    { id: 2005, type: 'watchtower', forceId: 2, pos: { x: 23, y: 17 }, hp: 500, maxHp: 500 },
  ];

  const initialUnits: ScenarioDefinition['initialUnits'] = [
    // Liu Bei Vanguard
    {
      id: 3001, forceId: 1, officerIds: [102, 103], weaponId: WeaponId.Spear, shipId: ShipId.TowerShip,
      pos: { x: 23, y: 28 }, troops: 9000, maxTroops: 12000, will: 95, food: 12000, gold: 400, originBaseId: 1,
    },
    {
      id: 3002, forceId: 1, officerIds: [104, 106], weaponId: WeaponId.Bow, shipId: ShipId.TowerShip,
      pos: { x: 24, y: 29 }, troops: 7500, maxTroops: 12000, will: 100, food: 10000, gold: 500, originBaseId: 1,
    },
    {
      id: 3003, forceId: 1, officerIds: [105], weaponId: WeaponId.Cavalry, shipId: ShipId.TowerShip,
      pos: { x: 21, y: 29 }, troops: 8000, maxTroops: 11000, will: 95, food: 10000, gold: 300, originBaseId: 1,
    },
    // Cao Cao Vanguard at Wulin North Bank & Yangtze River
    {
      id: 3010, forceId: 2, officerIds: [201, 208], weaponId: WeaponId.Cavalry, shipId: ShipId.TowerShip,
      pos: { x: 24, y: 18 }, troops: 11000, maxTroops: 15000, will: 95, food: 15000, gold: 600, originBaseId: 3,
    },
    {
      id: 3011, forceId: 2, officerIds: [204, 206], weaponId: WeaponId.Halberd, shipId: ShipId.TowerShip,
      pos: { x: 23, y: 19 }, troops: 9500, maxTroops: 11000, will: 92, food: 12000, gold: 400, originBaseId: 11,
    },
    {
      id: 3012, forceId: 2, officerIds: [202, 205], weaponId: WeaponId.Bow, shipId: ShipId.TowerShip,
      pos: { x: 25, y: 19 }, troops: 8500, maxTroops: 12000, will: 94, food: 12000, gold: 400, originBaseId: 3,
    },
    {
      id: 3013, forceId: 2, officerIds: [212, 213], weaponId: WeaponId.Spear, shipId: ShipId.Warship,
      pos: { x: 22, y: 24 }, troops: 8000, maxTroops: 9000, will: 88, food: 10000, gold: 300, originBaseId: 11,
    },
    // Sun Quan Allied Navy on Yangtze River!
    {
      id: 3020, forceId: 3, officerIds: [302, 312], weaponId: WeaponId.Bow, shipId: ShipId.Warship,
      pos: { x: 27, y: 24 }, troops: 9500, maxTroops: 12000, will: 100, food: 13000, gold: 500, originBaseId: 5,
    },
    {
      id: 3021, forceId: 3, officerIds: [304, 305], weaponId: WeaponId.Halberd, shipId: ShipId.Warship,
      pos: { x: 26, y: 23 }, troops: 8500, maxTroops: 10000, will: 96, food: 11000, gold: 400, originBaseId: 12,
    },
  ];

  return {
    id: 'jingzhou_red_cliffs_208',
    title: 'ศึกเกงจิ๋ว–เซ็กเพ็ก (ค.ศ. 208)',
    subtitle: '48×48 · เทือกเขาหน้าผาปิดตาย + 3 ด่านคอขวด + แม่น้ำแยงซีข้ามได้เฉพาะท่าเรือ/หาดลงเรือ!',
    year: 208,
    month: 6,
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
      { forceA: 1, forceB: 3, friendliness: 85, state: 'allied', truceTurns: 36 },
      { forceA: 1, forceB: 2, friendliness: 5, state: 'hostile', truceTurns: 0 },
      { forceA: 2, forceB: 3, friendliness: 10, state: 'hostile', truceTurns: 0 },
    ],
    buildMap: () => buildJingzhouRedCliffsMap(bases),
  };
}
