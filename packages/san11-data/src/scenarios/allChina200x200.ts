import {
  Base,
  Facility,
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
  placeLandingBeach,
} from '../mapSculptor.js';

const MAP_W = 200;
const MAP_H = 200;

function weaponsPack(scale = 1): Record<WeaponId, number> {
  return {
    [WeaponId.Sword]: 0,
    [WeaponId.Spear]: Math.floor(14000 * scale),
    [WeaponId.Halberd]: Math.floor(12000 * scale),
    [WeaponId.Bow]: Math.floor(12000 * scale),
    [WeaponId.Cavalry]: Math.floor(10000 * scale),
    [WeaponId.Ram]: 2,
    [WeaponId.Tower]: 1,
    [WeaponId.Catapult]: 1,
    [WeaponId.Juggernaut]: 0,
    [WeaponId.Transport]: 0,
  };
}

function shipsPack(scale = 1): Record<ShipId, number> {
  return {
    [ShipId.Raft]: 99,
    [ShipId.TowerShip]: Math.floor(6 * scale),
    [ShipId.Warship]: Math.floor(2 * scale),
  };
}

function cityDevSlots(center: HexPos): HexPos[] {
  const offsets: HexPos[] = [
    { x: -2, y: -1 }, { x: -1, y: -2 }, { x: 1, y: -2 }, { x: 2, y: -1 },
    { x: 2, y: 1 }, { x: 1, y: 2 }, { x: -1, y: 2 }, { x: -2, y: 1 },
  ];
  return offsets
    .map((o) => ({ x: center.x + o.x, y: center.y + o.y }))
    .filter((p) => p.x >= 5 && p.y >= 5 && p.x < MAP_W - 5 && p.y < MAP_H - 5);
}

/**
 * Authentic RTK11 Full-Scale Han China 200x200 Map (40,000 Hex Tiles):
 * - 100% Solid Impassable Cliff Walls (Qinling, Sichuan/Bashu Ring, Luoyang Basin,
 *   Taihang Mountains, Dabie Mountains, Southern Wuling Mountains — ZERO random holes!)
 * - 10 Legendary RTK11 1-Hex Chokepoint Gates:
 *   Tongguan, Hulao, Wuguan, Huguan, Yangping, Jian'ge, Fushui, Sanguan, Hefei, Yiling/Sanxia!
 * - Continuous Yellow River, Yangtze River, and East China Sea crossable ONLY via Ports & Landings!
 */
function buildAllChina200x200Map(bases: Base[]): HexMapData {
  const map = createBaseMap(MAP_W, MAP_H);

  // Pass 1: Biomes + East China Sea
  for (let y = 0; y < MAP_H; y++) {
    const coastX = 180 + Math.sin(y * 0.05) * 7 - (y > 145 ? (y - 145) * 0.35 : 0);
    for (let x = 0; x < MAP_W; x++) {
      const t = map.tiles[y * MAP_W + x];
      if (x >= coastX) {
        t.terrain = TerrainId.Sea;
        continue;
      }
      const h = ((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1 + 1) % 1;
      if (x < 45 && y < 75 && h > 0.45) {
        t.terrain = TerrainId.Sand;
      } else if (h > 0.80) {
        t.terrain = TerrainId.Forest;
        t.elevation = 1;
      } else if (h > 0.73) {
        t.terrain = TerrainId.Highland;
        t.elevation = 2;
      } else if (y > 148 && h < 0.14) {
        t.terrain = TerrainId.Wetland;
      } else if (h < 0.18) {
        t.terrain = TerrainId.Earth;
      }
    }
  }

  // Pass 2: Major Navigable Rivers (Yellow River & Yangtze River)
  // Yellow River: West -> North bend -> Central Plains -> East Sea
  drawRiverChannel(
    map,
    [
      { x: 10, y: 60 },
      { x: 55, y: 60 },
      { x: 76, y: 62 },
      { x: 114, y: 62 },
      { x: 150, y: 54 },
      { x: 184, y: 48 },
    ],
    2,
    false
  );
  // Yangtze River: Sichuan -> Three Gorges -> Jingzhou -> Red Cliffs -> Jiangdong -> Sea
  drawRiverChannel(
    map,
    [
      { x: 26, y: 154 },
      { x: 56, y: 148 },
      { x: 74, y: 136 },
      { x: 96, y: 128 },
      { x: 122, y: 124 },
      { x: 152, y: 114 },
      { x: 184, y: 112 },
    ],
    2,
    true
  );

  // Pass 3: 100% Solid Impassable RTK11 Mountain Ranges (radius=3 -> ZERO leaks!)
  drawMapBorderCliffs(map, 3);

  // 3A. Qinling Wall (เทือกเขาฉินหลิ่ง): Seals Guanzhong/Liangzhou from Hanzhong & Sichuan!
  drawSolidCliffRidge(
    map,
    [
      { x: 2, y: 94 },
      { x: 46, y: 94 },
      { x: 84, y: 94 },
      { x: 98, y: 94 },
    ],
    3,
    false
  );

  // 3B. Sichuan / Bashu Fortress Wall (กำแพงภูเขาเสฉวน): Encloses Hanzhong, Zitong, Chengdu, Jiangzhou!
  // North-South spine separating Shu (West) from Jingzhou (East)
  drawSolidCliffRidge(
    map,
    [
      { x: 74, y: 94 },
      { x: 74, y: 136 },
      { x: 74, y: 196 },
    ],
    3,
    true
  );
  // Inner Sichuan cliff dividing Hanzhong (y~104) from Zitong/Chengdu (y~126..144) -> ONLY pass = ด่านเจี้ยนเก๋อ!
  drawSolidCliffRidge(
    map,
    [
      { x: 2, y: 116 },
      { x: 46, y: 116 },
      { x: 74, y: 116 },
    ],
    3,
    false
  );
  // Inner Chengdu cliff dividing Zitong from Chengdu -> ONLY pass = ด่านฝูสุ่ย!
  drawSolidCliffRidge(
    map,
    [
      { x: 2, y: 132 },
      { x: 42, y: 132 },
      { x: 74, y: 132 },
    ],
    2,
    true
  );

  // 3C. Luoyang Mountain Basin (วงแหวนภูเขาลั่วหยาง): Completely seals Luoyang (92,78)!
  drawSolidCliffRidge(
    map,
    [
      { x: 76, y: 63 },
      { x: 76, y: 94 }, // Western wall (Tongguan sits at 76,78!)
    ],
    3,
    true
  );
  drawSolidCliffRidge(
    map,
    [
      { x: 106, y: 63 },
      { x: 106, y: 94 }, // Eastern wall (Hulao Gate sits at 106,78!)
    ],
    3,
    true
  );

  // 3D. Taihang Mountains (เทือกเขาไท่หาง): Seals Jinyang (80,38) from Ye (118,44) -> ONLY pass = ด่านหู (96,42)!
  drawSolidCliffRidge(
    map,
    [
      { x: 96, y: 2 },
      { x: 96, y: 42 },
      { x: 96, y: 60 },
    ],
    3,
    true
  );

  // 3E. Dabie Mountains (เทือกเขาต้าเปี๋ย): Seals Shouchun from Lujiang/Jingzhou -> ONLY pass = ด่านหับป๋า (142,106)!
  drawSolidCliffRidge(
    map,
    [
      { x: 116, y: 106 },
      { x: 142, y: 106 },
      { x: 162, y: 106 },
    ],
    3,
    true
  );

  // 3F. Liangzhou Western Pass Ridge separating Wuwei/Tianshui from Chang'an
  drawSolidCliffRidge(
    map,
    [
      { x: 46, y: 62 },
      { x: 46, y: 94 },
    ],
    2,
    true
  );

  // Pass 4: Carve EXACT 1-Hex Chokepoint Corridors through ALL 10 Legendary RTK11 Gates!
  // 1. ด่านถงกวน (76,78): Chang'an (58,78) <-> Luoyang (92,78)
  carveExactCorridor(map, { x: 58, y: 78 }, { x: 76, y: 78 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 76, y: 78 }, { x: 92, y: 78 }, TerrainId.Road, 0, { mountainInCliff: true });

  // 2. ด่านหู่เหลา (106,78): Luoyang (92,78) <-> Xuchang (118,84) / Chenliu (126,76)
  carveExactCorridor(map, { x: 92, y: 78 }, { x: 106, y: 78 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 106, y: 78 }, { x: 118, y: 84 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 106, y: 78 }, { x: 126, y: 76 }, TerrainId.Road, 0);

  // 3. ด่านอู่กวน (86,94): Luoyang (92,78) <-> Wan (94,104) -> Xiangyang (94,114)
  carveExactCorridor(map, { x: 92, y: 78 }, { x: 86, y: 94 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 86, y: 94 }, { x: 94, y: 104 }, TerrainId.Road, 0, { mountainInCliff: true });

  // 4. ด่านหู (96,42): Jinyang (80,38) <-> Ye (118,44)
  carveExactCorridor(map, { x: 80, y: 38 }, { x: 96, y: 42 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 96, y: 42 }, { x: 118, y: 44 }, TerrainId.Road, 0, { mountainInCliff: true });

  // 5. ด่านซานกวน (46,78): Tianshui (34,76) <-> Chang'an (58,78)
  carveExactCorridor(map, { x: 34, y: 76 }, { x: 46, y: 78 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 46, y: 78 }, { x: 58, y: 78 }, TerrainId.Road, 0, { mountainInCliff: true });

  // 6. ด่านหยางผิง (46,94): Chang'an/Tianshui <-> Hanzhong (46,104)
  carveExactCorridor(map, { x: 46, y: 78 }, { x: 46, y: 94 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 46, y: 94 }, { x: 46, y: 104 }, TerrainId.Road, 0, { mountainInCliff: true });

  // 7. ด่านเจี้ยนเก๋อ (46,116): Hanzhong (46,104) <-> Zitong (44,124) [1-HEX CANYON!]
  carveExactCorridor(map, { x: 46, y: 104 }, { x: 46, y: 116 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 46, y: 116 }, { x: 44, y: 124 }, TerrainId.Road, 0, { mountainInCliff: true });

  // 8. ด่านฝูสุ่ย (42,132): Zitong (44,124) <-> Chengdu (36,144)
  carveExactCorridor(map, { x: 44, y: 124 }, { x: 42, y: 132 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 42, y: 132 }, { x: 36, y: 144 }, TerrainId.Road, 0, { mountainInCliff: true });

  // 9. ด่านอี้หลิง/ซานเสีย (74,136): Yong'an (66,138) <-> Jiangling (88,134)
  carveExactCorridor(map, { x: 36, y: 144 }, { x: 56, y: 148 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 56, y: 148 }, { x: 66, y: 138 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 66, y: 138 }, { x: 74, y: 136 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 74, y: 136 }, { x: 88, y: 134 }, TerrainId.Road, 0, { mountainInCliff: true });

  // 10. ด่านหับป๋า (142,106): Shouchun (142,94) <-> Lujiang (142,114)
  carveExactCorridor(map, { x: 142, y: 94 }, { x: 142, y: 106 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 142, y: 106 }, { x: 142, y: 114 }, TerrainId.Road, 0, { mountainInCliff: true });

  // Major Interior Regional Highways (staying strictly inside each basin!)
  carveExactCorridor(map, { x: 118, y: 44 }, { x: 148, y: 24 }, TerrainId.Road, 0); // Ye -> Beiping
  carveExactCorridor(map, { x: 118, y: 44 }, { x: 114, y: 59 }, TerrainId.Road, 0); // Ye -> Guandu Port
  carveExactCorridor(map, { x: 114, y: 65 }, { x: 118, y: 84 }, TerrainId.Road, 0); // South Yellow River -> Xuchang
  carveExactCorridor(map, { x: 118, y: 84 }, { x: 142, y: 94 }, TerrainId.Road, 0); // Xuchang -> Shouchun
  carveExactCorridor(map, { x: 118, y: 84 }, { x: 106, y: 104 }, TerrainId.Road, 0); // Xuchang -> Xinye
  carveExactCorridor(map, { x: 94, y: 104 }, { x: 106, y: 104 }, TerrainId.Road, 0); // Wan -> Xinye
  carveExactCorridor(map, { x: 94, y: 104 }, { x: 94, y: 114 }, TerrainId.Road, 0); // Wan -> Xiangyang
  carveExactCorridor(map, { x: 106, y: 104 }, { x: 108, y: 122 }, TerrainId.Road, 0); // Xinye -> Wulin Port
  carveExactCorridor(map, { x: 88, y: 134 }, { x: 112, y: 134 }, TerrainId.Road, 0); // Jiangling -> Jiangxia
  carveExactCorridor(map, { x: 112, y: 134 }, { x: 112, y: 156 }, TerrainId.Road, 0); // Jiangxia -> Changsha
  carveExactCorridor(map, { x: 112, y: 134 }, { x: 134, y: 134 }, TerrainId.Road, 0); // Jiangxia -> Chaisang
  carveExactCorridor(map, { x: 134, y: 134 }, { x: 158, y: 120 }, TerrainId.Road, 0); // Chaisang -> Jianye
  carveExactCorridor(map, { x: 158, y: 120 }, { x: 168, y: 132 }, TerrainId.Road, 0); // Jianye -> Wu
  carveExactCorridor(map, { x: 168, y: 132 }, { x: 166, y: 152 }, TerrainId.Road, 0); // Wu -> Kuaiji
  carveExactCorridor(map, { x: 24, y: 44 }, { x: 42, y: 54 }, TerrainId.Road, 0); // Wuwei -> Anding
  carveExactCorridor(map, { x: 42, y: 54 }, { x: 34, y: 76 }, TerrainId.Road, 0); // Anding -> Tianshui (crossing Yellow River via Landing!)

  // Explicit Landing Beaches across Yellow River & Yangtze River
  placeLandingBeach(map, { x: 40, y: 58 }); // Western Yellow River North Landing
  placeLandingBeach(map, { x: 38, y: 63 }); // Western Yellow River South Landing
  placeLandingBeach(map, { x: 114, y: 65 }); // Guandu South Bank Landing
  placeLandingBeach(map, { x: 148, y: 112 }); // Ruxu North Yangtze Landing
  placeLandingBeach(map, { x: 152, y: 117 }); // Jianye South Yangtze Landing

  // Clear ONLY Cities (never clear Gates' flanking Cliffs!) & connect Ports
  for (const b of bases) {
    if (b.type === 'city') clearCityApron(map, b);
    else if (b.type === 'port') ensurePortConnectivity(map, b.pos);
  }

  assignBaseAreas(map, bases);
  return map;
}

function createWesternOfficers(): Person[] {
  const seeds: Array<{
    id: number; name: string; englishName: string; baseId: number; stats: [number, number, number, number, number];
    skill: Person['skillId']; cap: number; bio: string;
  }> = [
    { id: 601, name: 'ม้าเท้ง', englishName: 'Ma Teng', baseId: 301, stats: [83, 81, 56, 60, 82], skill: 'breed', cap: 12000, bio: 'ขุนศึกใหญ่แห่งเหลียงโจว ยอดนักเพาะพันธุ์ม้าศึกตะวันตก' },
    { id: 602, name: 'ม้าเฉียว', englishName: 'Ma Chao', baseId: 301, stats: [91, 97, 44, 26, 82], skill: 'cavGod', cap: 12000, bio: 'เทพม้าศึกแห่งซีเหลียง ท่าไม้ตายม้าติดคริติคอล 100%!' },
    { id: 603, name: 'บังเต๊ก', englishName: 'Pang De', baseId: 301, stats: [86, 94, 65, 42, 70], skill: 'braveGeneral', cap: 10000, bio: 'ขุนพลโลงศพผู้กล้าหาญแห่งซีเหลียง' },
    { id: 604, name: 'ม้าต้าย', englishName: 'Ma Dai', baseId: 302, stats: [81, 85, 62, 54, 72], skill: 'march', cap: 9000, bio: 'แม่ทัพม้าเร็วผู้ภักดีแห่งตระกูลม้า' },
    { id: 605, name: 'หันซุย', englishName: 'Han Sui', baseId: 302, stats: [82, 71, 83, 74, 76], skill: 'virtualReality', cap: 11000, bio: 'เจ้าเมืองเสเหลียงผู้เจนจัดสงครามตะวันตก' },
    { id: 606, name: 'ลิโป้', englishName: 'Lu Bu', baseId: 303, stats: [87, 100, 26, 13, 40], skill: 'flyingGeneral', cap: 12000, bio: 'ยอดขุนพลอันดับหนึ่งใต้หล้า (ขุนพลเหิน ทะลุ ZOC + คริติคอลทุกเหล่าเมื่อ WAR สูงกว่า!)' },
  ];

  return seeds.map((s) => ({
    id: s.id,
    name: s.name,
    englishName: s.englishName,
    chineseName: s.name,
    forceId: 4,
    baseId: s.baseId,
    unitId: null,
    stats: { lead: s.stats[0], war: s.stats[1], int: s.stats[2], pol: s.stats[3], cha: s.stats[4] },
    aptitudes: { spear: 'A', halberd: 'A', bow: 'B', cavalry: 'S', siege: 'B', navy: 'C' },
    affinity: 55,
    swornGroupId: null,
    spouseId: null,
    likedIds: [601],
    hatedIds: [201],
    personality: 'bold',
    loyalty: 94,
    rankCommandCap: s.cap,
    skillId: s.skill,
    status: 'active',
    actionDone: false,
    bio: s.bio,
  }));
}

export function createAllChina200x200Scenario(): ScenarioDefinition {
  const forces: Force[] = [
    {
      id: 1, name: 'จ๊กก๊ก (เล่าปี่)', shortName: 'เล่าปี่', leaderId: 101,
      color: '#16a34a', accentColor: '#86efac', isAI: false,
      ap: 200, maxAp: 255, tp: 500, researchedTechs: ['spear_1'],
    },
    {
      id: 2, name: 'วุยก๊ก (โจโฉ)', shortName: 'โจโฉ', leaderId: 201,
      color: '#2563eb', accentColor: '#93c5fd', isAI: true,
      ap: 220, maxAp: 255, tp: 650, researchedTechs: ['cav_1', 'spear_1'],
    },
    {
      id: 3, name: 'ง่อก๊ก (ซุนกวน)', shortName: 'ซุนกวน', leaderId: 301,
      color: '#dc2626', accentColor: '#fca5a5', isAI: true,
      ap: 200, maxAp: 255, tp: 550, researchedTechs: ['bow_1', 'fire_1'],
    },
    {
      id: 4, name: 'พันธมิตรซีเหลียง (ม้าเท้ง–ลิโป้)', shortName: 'ซีเหลียง', leaderId: 601,
      color: '#9333ea', accentColor: '#d8b4fe', isAI: true,
      ap: 190, maxAp: 255, tp: 450, researchedTechs: ['cav_1'],
    },
  ];

  const makeBase = (
    id: number,
    name: string,
    type: Base['type'],
    forceId: number,
    x: number,
    y: number,
    scale: number,
    description: string
  ): Base => ({
    id,
    name,
    chineseName: name,
    type,
    forceId,
    districtId: forceId,
    pos: { x, y },
    hp: type === 'city' ? 5200 : type === 'gate' ? 4200 : 3000,
    maxHp: type === 'city' ? 5200 : type === 'gate' ? 4200 : 3000,
    gold: Math.floor((type === 'city' ? 5200 : 1400) * scale),
    food: Math.floor((type === 'city' ? 45000 : 15000) * scale),
    troops: Math.floor((type === 'city' ? 24000 : 9500) * scale),
    will: 90,
    order: 90,
    riceRate: 5,
    weapons: weaponsPack(scale),
    ships: shipsPack(type === 'port' ? 1.4 : 0.8),
    devSlots: type === 'city' ? cityDevSlots({ x, y }) : [],
    facilityIds: [],
    description,
  });

  const bases: Base[] = [
    // === FORCE 1: SHU (7 Cities + 4 Legendary Gates + 2 Ports) ===
    makeBase(1, 'เฉิงตู', 'city', 1, 36, 144, 1.3, 'ราชธานีเสฉวน ล้อมด้วยกำแพงภูเขา 3 ชั้น'),
    makeBase(2, 'ฮันต๋ง', 'city', 1, 46, 104, 1.1, 'ประตูยุทธศาสตร์สู่กวนจงเหนือเทือกเขาเจี้ยนเก๋อ'),
    makeBase(3, 'กังเหลง', 'city', 1, 88, 134, 1.1, 'เมืองเอกแห่งเกงจิ๋วใต้'),
    makeBase(4, 'กังแฮ', 'city', 1, 112, 134, 1.1, 'ฐานที่มั่นแนวหน้าริมแม่น้ำแยงซี'),
    makeBase(5, 'หย่งอัน', 'city', 1, 66, 138, 0.95, 'เมืองด่านภูเขาปากทางช่องแคบซานเสีย'),
    makeBase(11, 'จื่อถง', 'city', 1, 44, 124, 1.0, 'เมืองหน้าด่านชั้นกลางระหว่างเจี้ยนเก๋อกับเฉิงตู'),
    makeBase(12, 'เจียงโจว', 'city', 1, 56, 148, 0.95, 'เมืองท่าฝั่งตะวันออกเฉียงใต้ของเสฉวน'),
    makeBase(6, 'ด่านเจี้ยนเก๋อ', 'gate', 1, 46, 116, 0.85, 'คอขวดหน้าผา 1 ช่อง — หนึ่งคนเฝ้าด่าน หมื่นคนมิอาจผ่าน!'),
    makeBase(7, 'ด่านหยางผิง', 'gate', 1, 46, 94, 0.8, 'ด่านหน้าผาฉินหลิ่งป้องกันฮันต๋งจากทิศเหนือ'),
    makeBase(13, 'ด่านฝูสุ่ย', 'gate', 1, 42, 132, 0.75, 'ด่านชั้นในสุดท้ายก่อนถึงราชธานีเฉิงตู'),
    makeBase(14, 'ด่านอี้หลิง', 'gate', 1, 74, 136, 0.8, 'คอขวดช่องแคบซานเสียเชื่อมเสฉวนกับเกงจิ๋ว'),
    makeBase(8, 'ท่าแฮเค้า', 'port', 1, 110, 126, 0.75, 'ท่าเรือแนวหน้าของจ๊กก๊ก'),

    // === FORCE 2: WEI (10 Cities + 4 Legendary Gates + 3 Ports) ===
    makeBase(101, 'ลั่วหยาง', 'city', 2, 92, 78, 1.4, 'ราชธานีกลางวงแหวนภูเขา — ล้อมด้วยด่านถงกวน หู่เหลา และอู่กวน!'),
    makeBase(102, 'สวี่ชาง', 'city', 2, 118, 84, 1.3, 'ศูนย์บัญชาการใหญ่ของโจโฉ'),
    makeBase(103, 'เงียบกุ๋น', 'city', 2, 118, 44, 1.3, 'เมืองเอกเหอเป่ยฝั่งเหนือแม่น้ำฮวงโห'),
    makeBase(104, 'ฉางอาน', 'city', 2, 58, 78, 1.2, 'มหานครแห่งกวนจงฝั่งตะวันตกของด่านถงกวน'),
    makeBase(105, 'ซงหยง', 'city', 2, 94, 114, 1.2, 'ป้อมปราการเกงจิ๋วเหนือ'),
    makeBase(106, 'ซินเอี๋ย', 'city', 2, 106, 104, 1.0, 'เมืองหน้าด่านตงง้วนใต้'),
    makeBase(107, 'โซ่วชุน', 'city', 2, 142, 94, 1.1, 'เมืองยุทธศาสตร์แม่น้ำหวยเหนือด่านหับป๋า'),
    makeBase(112, 'จิ้นหยาง', 'city', 2, 80, 38, 1.0, 'เมืองป้อมเขาฝั่งตะวันตกของเทือกเขาไท่หาง'),
    makeBase(113, 'ปักเป๋ง', 'city', 2, 148, 24, 1.0, 'เมืองชายแดนตะวันออกเฉียงเหนือ'),
    makeBase(114, 'ว่านเฉิง', 'city', 2, 94, 104, 1.0, 'เมืองปากทางใต้ของด่านอู่กวน'),
    makeBase(115, 'เฉินหลิว', 'city', 2, 126, 76, 1.05, 'เมืองตงง้วนหน้าด่านหู่เหลา'),
    makeBase(108, 'ด่านหู่เหลา', 'gate', 2, 106, 78, 0.9, 'ด่านเสือหมอบ 1 ช่อง — ประตูตะวันออกเดียวสู่ลั่วหยาง!'),
    makeBase(109, 'ด่านถงกวน', 'gate', 2, 76, 78, 0.9, 'ด่านคอขวด 1 ช่อง — ทางผ่านเดียวระหว่างฉางอานกับลั่วหยาง!'),
    makeBase(116, 'ด่านหู', 'gate', 2, 96, 42, 0.85, 'ด่านทะลุเทือกเขาไท่หางเชื่อมจิ้นหยางกับเงียบกุ๋น!'),
    makeBase(117, 'ด่านอู่กวน', 'gate', 2, 86, 94, 0.8, 'ด่านเขาฉินหลิ่งเชื่อมลั่วหยางลงใต้สู่ว่านเฉิง/ซงหยง!'),
    makeBase(110, 'ท่าอูหลิน', 'port', 2, 108, 122, 0.8, 'ท่าเรือฝั่งเหนือแม่น้ำแยงซี'),
    makeBase(111, 'ท่ากัวต๋อ', 'port', 2, 114, 59, 0.8, 'ท่าข้ามแม่น้ำฮวงโหสู่เหอเป่ย'),

    // === FORCE 3: WU (6 Cities + 1 Legendary Gate + 3 Ports) ===
    makeBase(201, 'เจี้ยนเย่', 'city', 3, 158, 120, 1.35, 'ราชธานีใหญ่แห่งง่อก๊กริมแยงซีตอนล่าง'),
    makeBase(202, 'ไฉซาง', 'city', 3, 134, 134, 1.2, 'กองบัญชาการใหญ่ทัพเรือจิวยี่'),
    makeBase(203, 'อู๋จวิ้น', 'city', 3, 168, 132, 1.1, 'เมืองมั่งคั่งแห่งกังตั๋ง'),
    makeBase(204, 'ฉางซา', 'city', 3, 112, 156, 1.0, 'เมืองใหญ่แห่งเกงจิ๋วใต้'),
    makeBase(205, 'หุ้ยจี', 'city', 3, 166, 152, 1.0, 'เมืองท่าชายฝั่งตะวันออกเฉียงใต้'),
    makeBase(210, 'ลู่เจียง', 'city', 3, 142, 114, 1.0, 'เมืองหน้าด่านใต้ด่านหับป๋า'),
    makeBase(206, 'ด่านหับป๋า', 'gate', 3, 142, 106, 0.85, 'ด่านคอขวดต้าเปี๋ย — สมรภูมิชี้ขาดระหว่างวุยกับง่อ!'),
    makeBase(207, 'ท่าเซ็กเพ็ก', 'port', 3, 122, 126, 0.8, 'ท่าเรือยุทธศาสตร์ผาแดง'),
    makeBase(208, 'ท่าหรูซวี', 'port', 3, 148, 116, 0.8, 'ท่าเรือยุทธศาสตร์ข้ามแม่น้ำแยงซีสู่เจี้ยนเย่'),
    makeBase(209, 'ท่าปากน้ำอู๋', 'port', 3, 166, 114, 0.7, 'ท่าเรือหลวงของง่อก๊ก'),

    // === FORCE 4: WESTERN COALITION (3 Cities + 1 Gate) ===
    makeBase(301, 'อู่เวย', 'city', 4, 24, 44, 1.2, 'ศูนย์กลางม้าศึกแห่งซีเหลียง'),
    makeBase(302, 'เทียนสุ่ย', 'city', 4, 34, 76, 1.1, 'เมืองหน้าด่านซีเหลียงประชิดด่านซานกวน'),
    makeBase(303, 'อันติ้ง', 'city', 4, 42, 54, 1.0, 'ฐานทัพม้าเร็วของลิโป้และม้าเฉียว'),
    makeBase(304, 'ด่านซานกวน', 'gate', 4, 46, 78, 0.8, 'ด่านคอขวดกั้นเทียนสุ่ยกับฉางอาน'),
  ];

  const baseOfficers = createInitialOfficers().map((o) => {
    if (o.forceId === 1) {
      const shuCities = [1, 2, 3, 4, 5, 11, 12];
      return { ...o, baseId: shuCities[o.id % shuCities.length] };
    }
    if (o.forceId === 2) {
      const weiCities = [101, 102, 103, 104, 105, 106, 107, 112, 113, 114, 115];
      return { ...o, baseId: weiCities[o.id % weiCities.length] };
    }
    if (o.forceId === 3) {
      const wuCities = [201, 202, 203, 204, 205, 210];
      return { ...o, baseId: wuCities[o.id % wuCities.length] };
    }
    return { ...o, baseId: 4 };
  });

  const persons: Person[] = [...baseOfficers, ...createWesternOfficers()];

  const initialFacilities: Facility[] = [
    { id: 6001, type: 'market', pos: bases[0].devSlots[0], baseId: 1, hp: 300, maxHp: 300, isComplete: true },
    { id: 6002, type: 'farm', pos: bases[0].devSlots[1], baseId: 1, hp: 300, maxHp: 300, isComplete: true },
    { id: 6003, type: 'barracks', pos: bases[0].devSlots[2], baseId: 1, hp: 400, maxHp: 400, isComplete: true },
    { id: 6004, type: 'market', pos: bases[3].devSlots[0], baseId: 4, hp: 300, maxHp: 300, isComplete: true },
    { id: 6005, type: 'farm', pos: bases[3].devSlots[1], baseId: 4, hp: 300, maxHp: 300, isComplete: true },
    { id: 6010, type: 'market', pos: bases[12].devSlots[0], baseId: 101, hp: 300, maxHp: 300, isComplete: true },
    { id: 6011, type: 'farm', pos: bases[12].devSlots[1], baseId: 101, hp: 300, maxHp: 300, isComplete: true },
    { id: 6020, type: 'market', pos: bases[29].devSlots[0], baseId: 201, hp: 300, maxHp: 300, isComplete: true },
    { id: 6021, type: 'farm', pos: bases[29].devSlots[1], baseId: 201, hp: 300, maxHp: 300, isComplete: true },
    { id: 6030, type: 'stable', pos: bases[39].devSlots[0], baseId: 301, hp: 400, maxHp: 400, isComplete: true },
  ];

  const initialUnits: ScenarioDefinition['initialUnits'] = [
    {
      id: 6201, forceId: 1, officerIds: [102, 103], weaponId: WeaponId.Spear, shipId: ShipId.TowerShip,
      pos: { x: 110, y: 132 }, troops: 10000, maxTroops: 12000, will: 96, food: 15000, gold: 400, originBaseId: 4,
    },
    {
      id: 6202, forceId: 1, officerIds: [104, 105], weaponId: WeaponId.Bow, shipId: ShipId.TowerShip,
      pos: { x: 46, y: 108 }, troops: 9000, maxTroops: 12000, will: 98, food: 14000, gold: 400, originBaseId: 2,
    },
    {
      id: 6210, forceId: 2, officerIds: [201, 202], weaponId: WeaponId.Cavalry, shipId: ShipId.TowerShip,
      pos: { x: 106, y: 110 }, troops: 12000, maxTroops: 15000, will: 95, food: 18000, gold: 500, originBaseId: 106,
    },
    {
      id: 6220, forceId: 3, officerIds: [302, 304], weaponId: WeaponId.Bow, shipId: ShipId.Warship,
      pos: { x: 132, y: 132 }, troops: 10000, maxTroops: 12000, will: 96, food: 15000, gold: 400, originBaseId: 202,
    },
    {
      id: 6230, forceId: 4, officerIds: [602, 606], weaponId: WeaponId.Cavalry, shipId: ShipId.Raft,
      pos: { x: 38, y: 76 }, troops: 11000, maxTroops: 12000, will: 98, food: 16000, gold: 400, originBaseId: 302,
    },
  ];

  return {
    id: 'all_china_200x200',
    title: 'แผ่นดินจีนสามก๊กแบบ RTK11 (200×200)',
    subtitle: '40,000 ช่อง · เทือกเขาหน้าผาปิดตาย + 10 ด่านระดับตำนาน (ถงกวน/หู่เหลา/เจี้ยนเก๋อ/ด่านหู/หับป๋า) + 43 ฐานที่มั่น!',
    year: 207,
    month: 6,
    width: MAP_W,
    height: MAP_H,
    seed: 2070601,
    forces,
    bases,
    persons,
    initialUnits,
    initialFacilities,
    diplomacy: [
      { forceA: 1, forceB: 3, friendliness: 78, state: 'allied', truceTurns: 0 },
      { forceA: 1, forceB: 2, friendliness: 5, state: 'hostile', truceTurns: 0 },
      { forceA: 2, forceB: 3, friendliness: 10, state: 'hostile', truceTurns: 0 },
      { forceA: 2, forceB: 4, friendliness: 15, state: 'hostile', truceTurns: 0 },
      { forceA: 1, forceB: 4, friendliness: 50, state: 'neutral', truceTurns: 0 },
      { forceA: 3, forceB: 4, friendliness: 40, state: 'neutral', truceTurns: 0 },
    ],
    buildMap: () => buildAllChina200x200Map(bases),
  };
}
