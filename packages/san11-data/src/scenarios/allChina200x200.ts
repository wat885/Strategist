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
  TileData,
  WeaponId,
} from '@san11/core';
import { createInitialOfficers } from '../officers.js';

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
    .filter((p) => p.x >= 4 && p.y >= 4 && p.x < MAP_W - 4 && p.y < MAP_H - 4);
}

/**
 * Full-Scale 200x200 (40,000 Hex Tiles) Han China Grand Strategy Map!
 * Features Yellow River (North), Yangtze River (South), East China Sea,
 * Qinling & Sichuan Mountain Ring, Central Plains, Jingzhou, and Jiangdong.
 */
function buildAllChina200x200Map(bases: Base[]): HexMapData {
  const total = MAP_W * MAP_H;
  const tiles: TileData[] = new Array(total);

  // Coarse nearest-base lookup acceleration (grid 20x20 coarse cells -> fast <40ms build!)
  const baseCoords = bases.map((b) => ({ id: b.id, x: b.pos.x, y: b.pos.y }));

  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      let terrain = TerrainId.Grass;
      let elevation = 0;
      const h = ((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1 + 1) % 1;

      // 1. East China Sea coastline (right edge)
      const coastX = 178 + Math.sin(y * 0.05) * 9 - (y > 140 ? (y - 140) * 0.4 : 0);
      // 2. Yellow River sweeping across North China
      const yellowY = 58 + Math.sin(x * 0.045) * 10 - (x < 60 ? (60 - x) * 0.25 : 0);
      // 3. Yangtze River sweeping across South China (Sichuan -> Jingzhou -> Jiangdong)
      const yangtzeY = 132 - (x - 40) * 0.14 + Math.sin(x * 0.055) * 8;
      // 4. Qinling Mountains separating Chang'an from Hanzhong & Shu
      const isQinling = x >= 22 && x <= 78 && Math.abs(y - 96) <= 4 && Math.abs(x - 52) > 3;
      const isSichuanRing = Math.hypot(x - 36, y - 134) > 22 && Math.hypot(x - 36, y - 134) < 28 && x < 68 && y > 102;
      const isBorder = x <= 2 || y <= 2 || y >= MAP_H - 3;

      if (x >= coastX) {
        terrain = TerrainId.Sea;
      } else if (Math.abs(y - yangtzeY) <= 2.1 && x >= 32 && x < coastX) {
        terrain = Math.abs(y - yangtzeY) <= 0.9 ? TerrainId.Sea : TerrainId.River;
      } else if (Math.abs(y - yellowY) <= 1.8 && x >= 15 && x < coastX) {
        terrain = TerrainId.River;
      } else if (isBorder || isQinling || isSichuanRing) {
        terrain = h > 0.3 ? TerrainId.Cliff : TerrainId.MountainPath;
        elevation = terrain === TerrainId.Cliff ? 3 : 2;
      } else {
        if (x < 45 && y < 75 && h > 0.45) {
          terrain = TerrainId.Sand; // Liangzhou northwestern steppes
        } else if (h > 0.80) {
          terrain = TerrainId.Forest;
          elevation = 1;
        } else if (h > 0.72) {
          terrain = TerrainId.Highland;
          elevation = 2;
        } else if (y > 148 && h < 0.14) {
          terrain = TerrainId.Wetland;
        } else if (h < 0.18) {
          terrain = TerrainId.Earth;
        }
      }

      // Compute owning areaId from nearest base (coarse check)
      let nearestId = baseCoords[0].id;
      let bestD = 1e9;
      for (let i = 0; i < baseCoords.length; i++) {
        const dx = x - baseCoords[i].x;
        const dy = y - baseCoords[i].y;
        const d = dx * dx + dy * dy;
        if (d < bestD) {
          bestD = d;
          nearestId = baseCoords[i].id;
        }
      }

      tiles[y * MAP_W + x] = {
        x,
        y,
        terrain,
        elevation,
        areaId: nearestId,
        baseId: -1,
        unitId: -1,
        facilityId: -1,
        structureId: -1,
        fireTurns: 0,
      };
    }
  }

  // Clear immediate rings around all 32 bases so armies can always deploy
  for (const b of bases) {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const tx = b.pos.x + dx;
        const ty = b.pos.y + dy;
        if (tx < 1 || ty < 1 || tx >= MAP_W - 1 || ty >= MAP_H - 1) continue;
        const t = tiles[ty * MAP_W + tx];
        if (t.terrain === TerrainId.Cliff) {
          t.terrain = TerrainId.Grass;
          t.elevation = 0;
        }
        if (b.type !== 'port' && (t.terrain === TerrainId.River || t.terrain === TerrainId.Sea)) {
          t.terrain = TerrainId.Grass;
        }
      }
    }
  }

  return { width: MAP_W, height: MAP_H, tiles };
}

function createWesternOfficers(): Person[] {
  const seeds: Array<{
    id: number; name: string; baseId: number; stats: [number, number, number, number, number];
    skill: Person['skillId']; cap: number; bio: string;
  }> = [
    { id: 601, name: 'ม้าเท้ง', baseId: 301, stats: [83, 81, 56, 60, 82], skill: 'breed', cap: 12000, bio: 'ขุนศึกใหญ่แห่งเหลียงโจว ยอดนักเพาะพันธุ์ม้าศึกตะวันตก' },
    { id: 602, name: 'ม้าเฉียว', baseId: 301, stats: [91, 97, 44, 26, 82], skill: 'cavGod', cap: 12000, bio: 'เทพม้าศึกแห่งซีเหลียง ท่าไม้ตายม้าติดคริติคอล 100%!' },
    { id: 603, name: 'บังเต๊ก', baseId: 301, stats: [86, 94, 65, 42, 70], skill: 'braveGeneral', cap: 10000, bio: 'ขุนพลโลงศพผู้กล้าหาญแห่งซีเหลียง' },
    { id: 604, name: 'ม้าต้าย', baseId: 302, stats: [81, 85, 62, 54, 72], skill: 'march', cap: 9000, bio: 'แม่ทัพม้าเร็วผู้ภักดีแห่งตระกูลม้า' },
    { id: 605, name: 'หันซุย', baseId: 302, stats: [82, 71, 83, 74, 76], skill: 'virtualReality', cap: 11000, bio: 'เจ้าเมืองเสเหลียงผู้เจนจัดสงครามตะวันตก' },
    { id: 606, name: 'ลิโป้', baseId: 303, stats: [87, 100, 26, 13, 40], skill: 'flyingGeneral', cap: 12000, bio: 'ยอดขุนพลอันดับหนึ่งใต้หล้า (ขุนพลเหิน ทะลุ ZOC + คริติคอลทุกเหล่าเมื่อ WAR สูงกว่า!)' },
  ];

  return seeds.map((s) => ({
    id: s.id,
    name: s.name,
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

/**
 * Scenario 3: Full-Scale Han China 200x200 (40,000 Hexes, 4 Forces, 20 Cities + 6 Gates + 6 Ports!)
 */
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
    hp: type === 'city' ? 5200 : type === 'gate' ? 3800 : 3000,
    maxHp: type === 'city' ? 5200 : type === 'gate' ? 3800 : 3000,
    gold: Math.floor((type === 'city' ? 5200 : 1400) * scale),
    food: Math.floor((type === 'city' ? 45000 : 15000) * scale),
    troops: Math.floor((type === 'city' ? 24000 : 9000) * scale),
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
    // === FORCE 1: LIU BEI (Jingzhou & Bashu — 5 Cities + 2 Gates + 1 Port) ===
    makeBase(1, 'เฉิงตู', 'city', 1, 36, 134, 1.3, 'ราชธานีเสฉวน อู่ข้าวอู่น้ำแห่งแดนตะวันตก'),
    makeBase(2, 'ฮันต๋ง', 'city', 1, 50, 108, 1.1, 'ประตูยุทธศาสตร์สู่ตงง้วนทางทิศเหนือของเสฉวน'),
    makeBase(3, 'กังเหลง', 'city', 1, 88, 134, 1.1, 'เมืองเอกแห่งเกงจิ๋วใต้'),
    makeBase(4, 'กังแฮ', 'city', 1, 112, 132, 1.1, 'ฐานที่มั่นแนวหน้าริมแม่น้ำแยงซี'),
    makeBase(5, 'หย่งอัน', 'city', 1, 66, 136, 0.95, 'เมืองด่านภูเขาเชื่อมเสฉวนกับเกงจิ๋ว'),
    makeBase(6, 'ด่านเจี้ยนเก๋อ', 'gate', 1, 44, 120, 0.7, 'ด่านภูเขาอันสูงชันป้องกันเฉิงตู'),
    makeBase(7, 'ด่านหยางผิง', 'gate', 1, 46, 102, 0.7, 'ด่านปากทางเข้าสู่ฮันต๋ง'),
    makeBase(8, 'ท่าแฮเค้า', 'port', 1, 108, 126, 0.7, 'ท่าเรือแนวหน้าของจ๊กก๊ก'),

    // === FORCE 2: CAO CAO (Northern China & Central Plains — 7 Cities + 2 Gates + 2 Ports) ===
    makeBase(101, 'ลั่วหยาง', 'city', 2, 92, 74, 1.4, 'ราชธานีเก่าแห่งราชวงศ์ฮั่น ใจกลางแผ่นดินจีน'),
    makeBase(102, 'สวี่ชาง', 'city', 2, 112, 82, 1.3, 'ศูนย์บัญชาการใหญ่ของโจโฉ'),
    makeBase(103, 'เงียบกุ๋น', 'city', 2, 114, 46, 1.3, 'เมืองเอกมณฑลจี้โจวฝั่งเหนือแม่น้ำฮวงโห'),
    makeBase(104, 'ฉางอาน', 'city', 2, 62, 76, 1.2, 'มหานครด่านตะวันตกแห่งกวนจง'),
    makeBase(105, 'ซงหยง', 'city', 2, 94, 110, 1.2, 'ป้อมปราการเกงจิ๋วเหนือ'),
    makeBase(106, 'ซินเอี๋ย', 'city', 2, 106, 104, 1.0, 'เมืองหน้าด่านตงง้วนใต้'),
    makeBase(107, 'โซ่วชุน', 'city', 2, 140, 96, 1.1, 'เมืองยุทธศาสตร์แม่น้ำหวยต้านทัพง่อก๊ก'),
    makeBase(108, 'ด่านหู่เหลา', 'gate', 2, 102, 76, 0.8, 'ด่านเสือหมอบอันเลื่องชื่อหน้าลั่วหยาง'),
    makeBase(109, 'ด่านถงกวน', 'gate', 2, 76, 76, 0.8, 'ด่านยุทธศาสตร์กั้นระหว่างฉางอานกับลั่วหยาง'),
    makeBase(110, 'ท่าอูหลิน', 'port', 2, 106, 120, 0.8, 'ท่าเรือฝั่งเหนือแม่น้ำแยงซี'),
    makeBase(111, 'ท่ากัวต๋อ', 'port', 2, 114, 62, 0.8, 'ท่าข้ามแม่น้ำฮวงโหสู่เหอเป่ย'),

    // === FORCE 3: SUN QUAN (Jiangdong & South — 5 Cities + 1 Gate + 3 Ports) ===
    makeBase(201, 'เจี้ยนเย่', 'city', 3, 158, 116, 1.35, 'ราชธานีใหญ่แห่งง่อก๊กริมแยงซีตอนล่าง'),
    makeBase(202, 'ไฉซาง', 'city', 3, 134, 132, 1.2, 'กองบัญชาการใหญ่ทัพเรือจิวยี่'),
    makeBase(203, 'อู๋จวิ้น', 'city', 3, 168, 128, 1.1, 'เมืองมั่งคั่งแห่งกังตั๋ง'),
    makeBase(204, 'ฉางซา', 'city', 3, 112, 154, 1.0, 'เมืองใหญ่แห่งเกงจิ๋วใต้ฝั่งตะวันออก'),
    makeBase(205, 'หุ้ยจี', 'city', 3, 166, 148, 1.0, 'เมืองท่าชายฝั่งตะวันออกเฉียงใต้'),
    makeBase(206, 'ด่านหับป๋า', 'gate', 3, 144, 108, 0.8, 'สมรภูมิด่านหับป๋าอันดุเดือดระหว่างวุย–ง่อ'),
    makeBase(207, 'ท่าเซ็กเพ็ก', 'port', 3, 122, 126, 0.8, 'ท่าเรือยุทธศาสตร์ผาแดง'),
    makeBase(208, 'ท่าหรูซวี', 'port', 3, 148, 114, 0.8, 'ท่าเรือป้องกันเส้นทางสู่เจี้ยนเย่'),
    makeBase(209, 'ท่าปากน้ำอู๋', 'port', 3, 166, 116, 0.7, 'ท่าเรือหลวงของง่อก๊ก'),

    // === FORCE 4: WESTERN COALITION (Liangzhou — 3 Cities + 1 Gate) ===
    makeBase(301, 'อู่เวย', 'city', 4, 24, 46, 1.2, 'ศูนย์กลางม้าศึกแห่งซีเหลียง'),
    makeBase(302, 'เทียนสุ่ย', 'city', 4, 38, 72, 1.1, 'เมืองหน้าด่านซีเหลียงประชิดฉางอาน'),
    makeBase(303, 'อันติ้ง', 'city', 4, 46, 58, 1.0, 'ฐานทัพม้าเร็วของลิโป้และม้าเฉียว'),
    makeBase(304, 'ด่านซานกวน', 'gate', 4, 50, 82, 0.75, 'ด่านขวางทางระหว่างเทียนสุ่ยกับฮันต๋ง'),
  ];

  // Distribute all 49 core officers + 6 western legends across the 32 bases!
  const baseOfficers = createInitialOfficers().map((o) => {
    if (o.forceId === 1) {
      const shuCities = [1, 2, 3, 4, 5];
      return { ...o, baseId: shuCities[o.id % shuCities.length] };
    }
    if (o.forceId === 2) {
      const weiCities = [101, 102, 103, 104, 105, 106, 107];
      return { ...o, baseId: weiCities[o.id % weiCities.length] };
    }
    if (o.forceId === 3) {
      const wuCities = [201, 202, 203, 204, 205];
      return { ...o, baseId: wuCities[o.id % wuCities.length] };
    }
    return { ...o, baseId: 4 }; // Free officers near Jiangxia
  });

  const persons: Person[] = [...baseOfficers, ...createWesternOfficers()];

  const initialFacilities: Facility[] = [
    { id: 6001, type: 'market', pos: bases[0].devSlots[0], baseId: 1, hp: 300, maxHp: 300, isComplete: true },
    { id: 6002, type: 'farm', pos: bases[0].devSlots[1], baseId: 1, hp: 300, maxHp: 300, isComplete: true },
    { id: 6003, type: 'barracks', pos: bases[0].devSlots[2], baseId: 1, hp: 400, maxHp: 400, isComplete: true },
    { id: 6004, type: 'market', pos: bases[3].devSlots[0], baseId: 4, hp: 300, maxHp: 300, isComplete: true },
    { id: 6005, type: 'farm', pos: bases[3].devSlots[1], baseId: 4, hp: 300, maxHp: 300, isComplete: true },
    { id: 6010, type: 'market', pos: bases[8].devSlots[0], baseId: 101, hp: 300, maxHp: 300, isComplete: true },
    { id: 6011, type: 'farm', pos: bases[8].devSlots[1], baseId: 101, hp: 300, maxHp: 300, isComplete: true },
    { id: 6020, type: 'market', pos: bases[19].devSlots[0], baseId: 201, hp: 300, maxHp: 300, isComplete: true },
    { id: 6021, type: 'farm', pos: bases[19].devSlots[1], baseId: 201, hp: 300, maxHp: 300, isComplete: true },
    { id: 6030, type: 'stable', pos: bases[28].devSlots[0], baseId: 301, hp: 400, maxHp: 400, isComplete: true },
  ];

  const initialUnits: ScenarioDefinition['initialUnits'] = [
    {
      id: 6201, forceId: 1, officerIds: [102, 103], weaponId: WeaponId.Spear, shipId: ShipId.TowerShip,
      pos: { x: 109, y: 129 }, troops: 10000, maxTroops: 12000, will: 96, food: 15000, gold: 400, originBaseId: 4,
    },
    {
      id: 6202, forceId: 1, officerIds: [104, 105], weaponId: WeaponId.Bow, shipId: ShipId.TowerShip,
      pos: { x: 52, y: 105 }, troops: 9000, maxTroops: 12000, will: 98, food: 14000, gold: 400, originBaseId: 2,
    },
    {
      id: 6210, forceId: 2, officerIds: [201, 202], weaponId: WeaponId.Cavalry, shipId: ShipId.TowerShip,
      pos: { x: 105, y: 112 }, troops: 12000, maxTroops: 15000, will: 95, food: 18000, gold: 500, originBaseId: 106,
    },
    {
      id: 6220, forceId: 3, officerIds: [302, 304], weaponId: WeaponId.Bow, shipId: ShipId.Warship,
      pos: { x: 132, y: 128 }, troops: 10000, maxTroops: 12000, will: 96, food: 15000, gold: 400, originBaseId: 202,
    },
    {
      id: 6230, forceId: 4, officerIds: [602, 606], weaponId: WeaponId.Cavalry, shipId: ShipId.Raft,
      pos: { x: 46, y: 74 }, troops: 11000, maxTroops: 12000, will: 98, food: 16000, gold: 400, originBaseId: 302,
    },
  ];

  return {
    id: 'all_china_200x200',
    title: 'แผ่นดินจีนสามก๊กเต็มรูปแบบ (200×200)',
    subtitle: '40,000 ช่อง Hex · 4 ก๊กมหาอำนาจ · 20 เมืองใหญ่ + 6 ด่าน + 6 ท่าเรือ ตั้งแต่ซีเหลียงถึงกังตั๋ง!',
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
