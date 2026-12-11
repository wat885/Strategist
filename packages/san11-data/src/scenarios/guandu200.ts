import {
  Base,
  Facility,
  FieldStructure,
  Force,
  HexMapData,
  HexPos,
  Person,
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

const MAP_W = 64;
const MAP_H = 48;

function weaponsPack(scale = 1): Record<WeaponId, number> {
  return {
    [WeaponId.Sword]: 0,
    [WeaponId.Spear]: Math.floor(14000 * scale),
    [WeaponId.Halberd]: Math.floor(11000 * scale),
    [WeaponId.Bow]: Math.floor(12000 * scale),
    [WeaponId.Cavalry]: Math.floor(11000 * scale),
    [WeaponId.Ram]: Math.max(1, Math.floor(2 * scale)),
    [WeaponId.Tower]: 1,
    [WeaponId.Catapult]: Math.max(1, Math.floor(2 * scale)),
    [WeaponId.Juggernaut]: 0,
    [WeaponId.Transport]: 0,
  };
}

function shipsPack(scale = 1): Record<ShipId, number> {
  return {
    [ShipId.Raft]: 99,
    [ShipId.TowerShip]: Math.floor(5 * scale),
    [ShipId.Warship]: Math.floor(2 * scale),
  };
}

function slotsAround(center: HexPos, count = 8): HexPos[] {
  const pts: HexPos[] = [
    { x: center.x - 2, y: center.y - 1 },
    { x: center.x - 1, y: center.y - 2 },
    { x: center.x + 1, y: center.y - 2 },
    { x: center.x + 2, y: center.y - 1 },
    { x: center.x + 2, y: center.y + 1 },
    { x: center.x + 1, y: center.y + 2 },
    { x: center.x - 1, y: center.y + 2 },
    { x: center.x - 2, y: center.y + 1 },
  ];
  return pts.filter((p) => p.x >= 3 && p.y >= 3 && p.x < MAP_W - 3 && p.y < MAP_H - 3).slice(0, count);
}

/**
 * Authentic RTK11-Style 64x48 Battle of Guandu Map:
 * - Yellow River cuts completely across with steep banks -> crossable ONLY at Baima/Liyang Ports, Yanjin Ford & Wuchao Secret Landing!
 * - Solid Mountain Ridges flanking ป้อมกัวต๋อ (32,28) so Guandu blocks the road to Xuchang!
 * - Secret Mountain Path on far East for Cao Cao's legendary raid on Wuchao Supply Depot!
 */
function buildGuanduMap(bases: Base[]): HexMapData {
  const map = createBaseMap(MAP_W, MAP_H);
  const hash = (x: number, y: number) => {
    const n = Math.sin(x * 19.19 + y * 47.73) * 43758.5453;
    return n - Math.floor(n);
  };

  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const t = map.tiles[y * MAP_W + x];
      const h = hash(x, y);
      if (y < 18 && h > 0.62) {
        t.terrain = TerrainId.Sand;
      } else if (h > 0.78) {
        t.terrain = TerrainId.Forest;
        t.elevation = 1;
      } else if (h > 0.72) {
        t.terrain = TerrainId.Highland;
        t.elevation = 2;
      } else if (h < 0.18) {
        t.terrain = TerrainId.Earth;
      }
    }
  }

  // Yellow River flowing cleanly across x=0..63
  drawRiverChannel(
    map,
    [
      { x: 0, y: 20 },
      { x: 22, y: 20 },
      { x: 44, y: 20 },
      { x: 63, y: 19 },
    ],
    2,
    false
  );

  // Solid Map Border Cliffs
  drawMapBorderCliffs(map, 2);

  // Solid Mountain Wall flanking ป้อมกัวต๋อ (32,28) across Central Plains!
  drawSolidCliffRidge(
    map,
    [
      { x: 2, y: 28 },
      { x: 32, y: 28 },
      { x: 61, y: 28 },
    ],
    2,
    true
  );

  // Mountain Ridge shielding Wuchao Depot on West side (forces approach from Ye or Eastern Raid)
  drawSolidCliffRidge(
    map,
    [
      { x: 38, y: 2 },
      { x: 38, y: 17 },
    ],
    2,
    true
  );

  // Carve EXACT 1-hex corridor through ป้อมกัวต๋อ (32,28)
  carveExactCorridor(map, { x: 32, y: 23 }, { x: 32, y: 28 }, TerrainId.Road, 0, {
    mountainInCliff: true,
  });
  carveExactCorridor(map, { x: 32, y: 28 }, { x: 32, y: 40 }, TerrainId.Road, 0, {
    mountainInCliff: true,
  });

  // Carve Secret Eastern Mountain Path from Chenliu (52,36) -> Secret Crossing (50,22) -> Wuchao (46,14)!
  carveExactCorridor(map, { x: 52, y: 36 }, { x: 50, y: 23 }, TerrainId.Road, 0, {
    mountainInCliff: true,
  });
  carveExactCorridor(map, { x: 30, y: 8 }, { x: 46, y: 14 }, TerrainId.Road, 0, {
    mountainInCliff: true,
  });

  // Highways linking bases
  carveExactCorridor(map, { x: 30, y: 8 }, { x: 22, y: 17 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 22, y: 23 }, { x: 32, y: 25 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 52, y: 36 }, { x: 32, y: 40 }, TerrainId.Road, 0);

  // Explicit River Crossings: Yanjin Ford (35,20) + Wuchao Secret Landings (49,17 & 50,22)
  paintHexDisk(map, { x: 35, y: 20 }, 1, TerrainId.Ford, 0);
  carveExactCorridor(map, { x: 35, y: 20 }, { x: 32, y: 25 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 35, y: 20 }, { x: 30, y: 8 }, TerrainId.Road, 0);

  placeLandingBeach(map, { x: 50, y: 22 });
  placeLandingBeach(map, { x: 49, y: 17 });
  carveExactCorridor(map, { x: 49, y: 17 }, { x: 46, y: 14 }, TerrainId.Road, 0);

  for (const b of bases) {
    if (b.type === 'city') clearCityApron(map, b);
    else if (b.type === 'port') ensurePortConnectivity(map, b.pos);
  }

  assignBaseAreas(map, bases);
  return map;
}

function createYuanShaoOfficers(): Person[] {
  const seeds: Array<{
    id: number; name: string; englishName: string; baseId: number; stats: [number, number, number, number, number];
    apt: ['S' | 'A' | 'B' | 'C', 'S' | 'A' | 'B' | 'C', 'S' | 'A' | 'B' | 'C', 'S' | 'A' | 'B' | 'C', 'S' | 'A' | 'B' | 'C', 'S' | 'A' | 'B' | 'C'];
    skill: Person['skillId']; personality: Person['personality']; cap: number; bio: string;
  }> = [
    { id: 501, name: 'อ้วนเสี้ยว', englishName: 'Yuan Shao', baseId: 201, stats: [81, 69, 71, 74, 92], apt: ['A', 'A', 'A', 'A', 'B', 'B'], skill: 'fame', personality: 'bold', cap: 15000, bio: 'ประมุขสี่มณฑลแห่งเหอเป่ย ผู้ครองกำลังพลมหาศาลในศึกกัวต๋อ' },
    { id: 502, name: 'งันเหลียง', englishName: 'Yan Liang', baseId: 201, stats: [84, 94, 42, 31, 62], apt: ['S', 'A', 'B', 'S', 'C', 'C'], skill: 'braveGeneral', personality: 'reckless', cap: 11000, bio: 'ยอดขุนพลอันดับหนึ่งแห่งเหอเป่ย พลังบู๊สะท้านฟ้า' },
    { id: 503, name: 'บุนทิว', englishName: 'Wen Chou', baseId: 201, stats: [82, 93, 45, 33, 60], apt: ['A', 'S', 'A', 'S', 'C', 'C'], skill: 'cavGod', personality: 'reckless', cap: 11000, bio: 'ขุนพลม้าศึกคู่ใจอ้วนเสี้ยว เก่งทั้งม้าและธนู' },
    { id: 504, name: 'เทียนเฟิง', englishName: 'Tian Feng', baseId: 201, stats: [74, 29, 93, 88, 65], apt: ['B', 'B', 'A', 'C', 'A', 'B'], skill: 'deepPlot', personality: 'calm', cap: 8000, bio: 'ยอดกุนซือผู้ซื่อตรงแห่งเหอเป่ย' },
    { id: 505, name: 'จูโซ่ว', englishName: 'Ju Shou', baseId: 202, stats: [78, 35, 92, 87, 74], apt: ['B', 'B', 'A', 'B', 'A', 'B'], skill: 'harvest', personality: 'calm', cap: 9000, bio: 'เสนาธิการใหญ่ผู้ดูแลเสบียงและยุทธศาสตร์ระยะยาว' },
    { id: 506, name: 'จุนหยูฉง', englishName: 'Chunyu Qiong', baseId: 203, stats: [73, 76, 51, 40, 48], apt: ['A', 'A', 'B', 'B', 'B', 'C'], skill: 'sweep', personality: 'reckless', cap: 9000, bio: 'แม่ทัพผู้เฝ้าคลังเสบียงอูเฉา' },
    { id: 507, name: 'เกาลำ', englishName: 'Gao Lan', baseId: 202, stats: [82, 83, 64, 52, 65], apt: ['A', 'A', 'B', 'A', 'B', 'C'], skill: 'ironWall', personality: 'calm', cap: 9000, bio: 'ขุนพลฝีมือดีแห่งสี่เสาหลักเหอเป่ย' },
    { id: 508, name: 'อ้วนถำ', englishName: 'Yuan Tan', baseId: 202, stats: [70, 72, 58, 56, 70], apt: ['B', 'B', 'B', 'A', 'C', 'C'], skill: 'uplift', personality: 'bold', cap: 9000, bio: 'บุตรชายคนโตของอ้วนเสี้ยว' },
  ];

  return seeds.map((s) => ({
    id: s.id,
    name: s.name,
    englishName: s.englishName,
    chineseName: s.name,
    forceId: 2,
    baseId: s.baseId,
    unitId: null,
    stats: { lead: s.stats[0], war: s.stats[1], int: s.stats[2], pol: s.stats[3], cha: s.stats[4] },
    aptitudes: { spear: s.apt[0], halberd: s.apt[1], bow: s.apt[2], cavalry: s.apt[3], siege: s.apt[4], navy: s.apt[5] },
    affinity: 100,
    swornGroupId: null,
    spouseId: null,
    likedIds: [501],
    hatedIds: [201],
    personality: s.personality,
    loyalty: 95,
    rankCommandCap: s.cap,
    skillId: s.skill,
    status: 'active',
    actionDone: false,
    bio: s.bio,
  }));
}

export function createGuanduScenario(): ScenarioDefinition {
  const forces: Force[] = [
    {
      id: 1, name: 'กองทัพโจโฉ (วุย)', shortName: 'โจโฉ', leaderId: 201,
      color: '#2563eb', accentColor: '#93c5fd', isAI: false,
      ap: 200, maxAp: 255, tp: 550, researchedTechs: ['cav_1', 'spear_1'],
    },
    {
      id: 2, name: 'กองทัพอ้วนเสี้ยว (เหอเป่ย)', shortName: 'อ้วนเสี้ยว', leaderId: 501,
      color: '#d97706', accentColor: '#fde68a', isAI: true,
      ap: 200, maxAp: 255, tp: 500, researchedTechs: ['bow_1', 'halberd_1'],
    },
  ];

  const bases: Base[] = [
    {
      id: 101, name: 'สวี่ชาง', chineseName: 'สวี่ชาง', type: 'city', forceId: 1, districtId: 1,
      pos: { x: 32, y: 40 }, hp: 5200, maxHp: 5200, gold: 6000, food: 46000, troops: 28000,
      will: 95, order: 92, riceRate: 5, weapons: weaponsPack(1.2), ships: shipsPack(0.8),
      devSlots: slotsAround({ x: 32, y: 40 }, 8), facilityIds: [],
      description: 'ราชธานีชั่วคราวของโจโฉ ศูนย์กลางเสบียงและกำลังพล',
    },
    {
      id: 102, name: 'ป้อมกัวต๋อ', chineseName: 'ป้อมกัวต๋อ', type: 'gate', forceId: 1, districtId: 1,
      pos: { x: 32, y: 28 }, hp: 4600, maxHp: 4600, gold: 1800, food: 20000, troops: 14000,
      will: 95, order: 90, riceRate: 5, weapons: weaponsPack(0.8), ships: shipsPack(0),
      devSlots: [], facilityIds: [],
      description: 'ด่านคอขวดหน้าผาสำคัญที่สุดของโจโฉ ต้านทัพใหญ่เหอเป่ย!',
    },
    {
      id: 103, name: 'เฉินหลิว', chineseName: 'เฉินหลิว', type: 'city', forceId: 1, districtId: 1,
      pos: { x: 52, y: 36 }, hp: 4400, maxHp: 4400, gold: 4200, food: 34000, troops: 18000,
      will: 88, order: 88, riceRate: 5, weapons: weaponsPack(0.9), ships: shipsPack(0.5),
      devSlots: slotsAround({ x: 52, y: 36 }, 8), facilityIds: [],
      description: 'เมืองปีกขวาของโจโฉ เชื่อมซอกเขาลับไปลอบตีอูเฉา!',
    },
    {
      id: 104, name: 'ท่าไป๋หม่า', chineseName: 'ท่าไป๋หม่า', type: 'port', forceId: 1, districtId: 1,
      pos: { x: 22, y: 22 }, hp: 3000, maxHp: 3000, gold: 1200, food: 15000, troops: 9000,
      will: 90, order: 88, riceRate: 5, weapons: weaponsPack(0.5), ships: shipsPack(1.0),
      devSlots: [], facilityIds: [],
      description: 'ท่าข้ามแม่น้ำฮวงโหจุดปะทะแรกของศึกกัวต๋อ',
    },
    {
      id: 201, name: 'เงียบกุ๋น', chineseName: 'เงียบกุ๋น', type: 'city', forceId: 2, districtId: 2,
      pos: { x: 30, y: 8 }, hp: 5800, maxHp: 5800, gold: 7800, food: 72000, troops: 45000,
      will: 92, order: 90, riceRate: 6, weapons: weaponsPack(1.5), ships: shipsPack(1.0),
      devSlots: slotsAround({ x: 30, y: 8 }, 8), facilityIds: [],
      description: 'เมืองหลวงอันมั่งคั่งของอ้วนเสี้ยวแห่งเหอเป่ย',
    },
    {
      id: 202, name: 'ลี่หยาง', chineseName: 'ลี่หยาง', type: 'port', forceId: 2, districtId: 2,
      pos: { x: 22, y: 18 }, hp: 3400, maxHp: 3400, gold: 1800, food: 26000, troops: 16000,
      will: 90, order: 88, riceRate: 5, weapons: weaponsPack(0.7), ships: shipsPack(1.2),
      devSlots: [], facilityIds: [],
      description: 'ท่าเรือยกพลข้ามแม่น้ำฮวงโหของทัพเหอเป่ย',
    },
    {
      id: 203, name: 'คลังเสบียงอูเฉา', chineseName: 'คลังเสบียงอูเฉา', type: 'gate', forceId: 2, districtId: 2,
      pos: { x: 46, y: 14 }, hp: 3200, maxHp: 3200, gold: 2500, food: 90000, troops: 11000,
      will: 82, order: 80, riceRate: 7, weapons: weaponsPack(0.5), ships: shipsPack(0),
      devSlots: [], facilityIds: [],
      description: 'คลังเสบียงยักษ์ 90,000 ของอ้วนเสี้ยว! หากโจโฉลอบข้ามฝั่งเผาได้จะพลิกชะตาศึกทันที',
    },
  ];

  const caoOfficers = createInitialOfficers()
    .filter((o) => o.forceId === 2)
    .map((o, idx) => ({
      ...o,
      forceId: 1,
      baseId: idx % 3 === 0 ? 101 : idx % 3 === 1 ? 102 : 103,
    }));

  const guanYu200 = createInitialOfficers().find((o) => o.id === 102)!;
  guanYu200.forceId = 1;
  guanYu200.baseId = 104;

  const persons: Person[] = [...caoOfficers, guanYu200, ...createYuanShaoOfficers()];

  const initialFacilities: Facility[] = [
    { id: 4001, type: 'market', pos: bases[0].devSlots[0], baseId: 101, hp: 300, maxHp: 300, isComplete: true },
    { id: 4002, type: 'farm', pos: bases[0].devSlots[1], baseId: 101, hp: 300, maxHp: 300, isComplete: true },
    { id: 4003, type: 'barracks', pos: bases[0].devSlots[2], baseId: 101, hp: 400, maxHp: 400, isComplete: true },
    { id: 4004, type: 'stable', pos: bases[0].devSlots[3], baseId: 101, hp: 400, maxHp: 400, isComplete: true },
    { id: 4010, type: 'market', pos: bases[4].devSlots[0], baseId: 201, hp: 300, maxHp: 300, isComplete: true },
    { id: 4011, type: 'farm', pos: bases[4].devSlots[1], baseId: 201, hp: 300, maxHp: 300, isComplete: true },
    { id: 4012, type: 'barracks', pos: bases[4].devSlots[2], baseId: 201, hp: 400, maxHp: 400, isComplete: true },
  ];

  const initialStructures: FieldStructure[] = [
    { id: 4101, type: 'fireTrap', forceId: 1, pos: { x: 47, y: 15 }, hp: 100, maxHp: 100 },
    { id: 4102, type: 'flameOrb', forceId: 1, pos: { x: 48, y: 15 }, hp: 120, maxHp: 120 },
    { id: 4103, type: 'drumPlatform', forceId: 1, pos: { x: 31, y: 25 }, hp: 400, maxHp: 400 },
  ];

  const initialUnits: ScenarioDefinition['initialUnits'] = [
    {
      id: 4201, forceId: 1, officerIds: [201, 208], weaponId: WeaponId.Cavalry, shipId: ShipId.TowerShip,
      pos: { x: 32, y: 25 }, troops: 11000, maxTroops: 15000, will: 96, food: 14000, gold: 500, originBaseId: 102,
    },
    {
      id: 4202, forceId: 1, officerIds: [102, 204], weaponId: WeaponId.Cavalry, shipId: ShipId.TowerShip,
      pos: { x: 23, y: 24 }, troops: 9500, maxTroops: 12000, will: 100, food: 12000, gold: 400, originBaseId: 104,
    },
    {
      id: 4210, forceId: 2, officerIds: [502, 504], weaponId: WeaponId.Spear, shipId: ShipId.TowerShip,
      pos: { x: 22, y: 16 }, troops: 11000, maxTroops: 11000, will: 94, food: 15000, gold: 400, originBaseId: 202,
    },
    {
      id: 4211, forceId: 2, officerIds: [503], weaponId: WeaponId.Cavalry, shipId: ShipId.TowerShip,
      pos: { x: 25, y: 16 }, troops: 10500, maxTroops: 11000, will: 94, food: 15000, gold: 400, originBaseId: 201,
    },
    {
      id: 4212, forceId: 2, officerIds: [506], weaponId: WeaponId.Halberd, shipId: ShipId.Raft,
      pos: { x: 47, y: 14 }, troops: 7500, maxTroops: 9000, will: 82, food: 14000, gold: 300, originBaseId: 203,
    },
  ];

  return {
    id: 'guandu_200',
    title: 'ศึกกัวต๋อ (ค.ศ. 200)',
    subtitle: '64×48 · แม่น้ำฮวงโหตลิ่งชัน + ป้อมกัวต๋อขวางสันเขา + ซอกเขาลับฝั่งตะวันออกลอบเผาอูเฉา!',
    year: 200,
    month: 4,
    width: MAP_W,
    height: MAP_H,
    seed: 2000401,
    forces,
    bases,
    persons,
    initialUnits,
    initialFacilities,
    initialStructures,
    diplomacy: [{ forceA: 1, forceB: 2, friendliness: 0, state: 'hostile', truceTurns: 0 }],
    buildMap: () => buildGuanduMap(bases),
  };
}
