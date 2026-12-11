import {
  Base,
  BaseType,
  HexMapData,
  HexPos,
  ShipId,
  TerrainId,
  WeaponId,
} from '@san11/core';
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

export const MASTER_MAP_W = 200;
export const MASTER_MAP_H = 200;

export interface MasterBaseTemplate {
  id: number;
  key: string;
  name: string;
  type: BaseType;
  region: string;
  pos: HexPos;
  description: string;
}

/**
 * Canonical 42 RTK11 Cities + 10 Legendary 1-Hex Gates + 12 Strategic Ports = 64 Bases
 * on the 200x200 Full-Scale Han China Master Map!
 */
export const MASTER_CHINA_BASE_TEMPLATES: MasterBaseTemplate[] = [
  // === A. ตะวันตกเฉียงเหนือ (ซีเหลียง & กวนจง — 4 เมือง) ===
  { id: 1, key: 'wuwei', name: 'อู่เวย', type: 'city', region: 'ซีเหลียง', pos: { x: 24, y: 42 }, description: 'ศูนย์กลางม้าศึกแห่งซีเหลียงฝั่งตะวันตกเฉียงเหนือ' },
  { id: 2, key: 'anding', name: 'อันติ้ง', type: 'city', region: 'ซีเหลียง', pos: { x: 40, y: 50 }, description: 'เมืองหน้าด่านเหนือแม่น้ำฮวงโหฝั่งตะวันตก' },
  { id: 3, key: 'tianshui', name: 'เทียนสุ่ย', type: 'city', region: 'ซีเหลียง', pos: { x: 32, y: 78 }, description: 'เมืองยุทธศาสตร์หน้าด่านซานกวน' },
  { id: 4, key: 'changan', name: 'ฉางอาน', type: 'city', region: 'กวนจง', pos: { x: 60, y: 78 }, description: 'มหานครหลวงตะวันตกแห่งกวนจง หลังด่านถงกวน' },

  // === B. ภาคเหนือ (ปิ้งโจว & เหอเป่ย & เหลียวตง — 7 เมือง) ===
  { id: 5, key: 'jinyang', name: 'จิ้นหยาง', type: 'city', region: 'ปิ้งโจว', pos: { x: 80, y: 38 }, description: 'เมืองป้อมเขาหลังเทือกเขาไท่หาง หน้าด่านหู' },
  { id: 6, key: 'ye', name: 'เงียบกุ๋น', type: 'city', region: 'เหอเป่ย', pos: { x: 116, y: 44 }, description: 'เมืองเอกเหอเป่ยอันมั่งคั่ง เหนือแม่น้ำฮวงโห' },
  { id: 7, key: 'pingyuan', name: 'ผิงหยวน', type: 'city', region: 'เหอเป่ย', pos: { x: 136, y: 46 }, description: 'เมืองยุทธศาสตร์ฝั่งเหนือแม่น้ำฮวงโหตอนล่าง' },
  { id: 8, key: 'nanpi', name: 'หนานผี', type: 'city', region: 'เหอเป่ย', pos: { x: 128, y: 30 }, description: 'เมืองใหญ่ฝั่งเหนือเชื่อมเหอเป่ยสู่โยวโจว' },
  { id: 9, key: 'ji', name: 'จี้', type: 'city', region: 'โยวโจว', pos: { x: 122, y: 16 }, description: 'เมืองชายแดนโยวโจวตะวันตก แหล่งม้าศึกภาคเหนือ' },
  { id: 10, key: 'beiping', name: 'ปักเป๋ง', type: 'city', region: 'โยวโจว', pos: { x: 144, y: 20 }, description: 'ฐานทัพม้าขาวแห่งโยวโจว' },
  { id: 11, key: 'xiangping', name: 'เซียงผิง', type: 'city', region: 'เหลียวตง', pos: { x: 166, y: 16 }, description: 'ป้อมชายแดนเหลียวตงมุมสุดตะวันออกเฉียงเหนือ' },

  // === C. ตงง้วน & สวีโจว & หวยหนาน (10 เมือง) ===
  { id: 12, key: 'luoyang', name: 'ลั่วหยาง', type: 'city', region: 'กวนจง', pos: { x: 92, y: 78 }, description: 'ราชธานีกลางวงแหวนภูเขา ล้อมด้วยด่านถงกวน หู่เหลา และอู่กวน' },
  { id: 13, key: 'chenliu', name: 'เฉินหลิว', type: 'city', region: 'ตงง้วน', pos: { x: 120, y: 74 }, description: 'จุดศูนย์กลางตงง้วนหน้าด่านหู่เหลา' },
  { id: 14, key: 'puyang', name: 'ปู้หยาง', type: 'city', region: 'ตงง้วน', pos: { x: 134, y: 68 }, description: 'เมืองยุทธศาสตร์ใต้ฝั่งแม่น้ำฮวงโห ใจกลางสี่ทิศ' },
  { id: 15, key: 'beihai', name: 'เป๋ยไห่', type: 'city', region: 'ชิงโจว', pos: { x: 160, y: 64 }, description: 'เมืองปราชญ์ริมชายฝั่งคาบสมุทรซานตง' },
  { id: 16, key: 'xiaopei', name: 'เสี่ยวเพ่ย', type: 'city', region: 'สวีโจว', pos: { x: 148, y: 76 }, description: 'เมืองหน้าด่านมณฑลสวีโจว จุดยุทธศาสตร์สี่แยกตงง้วน' },
  { id: 17, key: 'xiapi', name: 'เซี่ยพี', type: 'city', region: 'สวีโจว', pos: { x: 162, y: 82 }, description: 'เมืองเอกแห่งมณฑลสวีโจวอันอุดมสมบูรณ์' },
  { id: 18, key: 'xuchang', name: 'สวี่ชาง', type: 'city', region: 'ตงง้วน', pos: { x: 118, y: 88 }, description: 'มหานครตงง้วนใต้ เหมาะแก่การตั้งราชธานีใหม่' },
  { id: 19, key: 'runan', name: 'หรู่หนาน', type: 'city', region: 'ตงง้วน', pos: { x: 130, y: 94 }, description: 'เมืองกันชนระหว่างตงง้วนกับแม่น้ำหวย' },
  { id: 20, key: 'shouchun', name: 'โซ่วชุน', type: 'city', region: 'หวยหนาน', pos: { x: 146, y: 94 }, description: 'เมืองเอกหวยหนาน เหนือด่านหับป๋าและเทือกเขาต้าเปี๋ย' },
  { id: 21, key: 'wan', name: 'ว่านเฉิง', type: 'city', region: 'เกงจิ๋วเหนือ', pos: { x: 92, y: 102 }, description: 'เมืองปากทางใต้ของด่านอู่กวน เชื่อมลั่วหยางกับซงหยง' },

  // === D. เกงจิ๋ว (8 เมือง) ===
  { id: 22, key: 'xinye', name: 'ซินเอี๋ย', type: 'city', region: 'เกงจิ๋วเหนือ', pos: { x: 106, y: 104 }, description: 'เมืองด่านหน้าเล็กๆ ระหว่างตงง้วนกับเกงจิ๋ว' },
  { id: 23, key: 'xiangyang', name: 'ซงหยง', type: 'city', region: 'เกงจิ๋ว', pos: { x: 94, y: 114 }, description: 'ป้อมปราการเอกแห่งเกงจิ๋วเหนือ' },
  { id: 24, key: 'jiangling', name: 'กังเหลง', type: 'city', region: 'เกงจิ๋ว', pos: { x: 88, y: 134 }, description: 'เมืองเอกเกงจิ๋วใต้ คุมปากทางช่องแคบซานเสีย' },
  { id: 25, key: 'jiangxia', name: 'กังแฮ', type: 'city', region: 'เกงจิ๋ว', pos: { x: 114, y: 134 }, description: 'ฐานทัพเรือสำคัญริมแม่น้ำแยงซีตอนกลาง' },
  { id: 26, key: 'wuling', name: 'อู่หลิง', type: 'city', region: 'เกงจิ๋วใต้', pos: { x: 86, y: 150 }, description: 'เมืองเกษตรและป่าเขาทางตะวันตกของเกงจิ๋วใต้' },
  { id: 27, key: 'changsha', name: 'ฉางซา', type: 'city', region: 'เกงจิ๋วใต้', pos: { x: 114, y: 150 }, description: 'เมืองใหญ่ใจกลางเกงจิ๋วใต้ มั่งคั่งและปลอดภัย' },
  { id: 28, key: 'lingling', name: 'หลิงหลิง', type: 'city', region: 'เกงจิ๋วใต้', pos: { x: 94, y: 162 }, description: 'เมืองชายแดนตะวันตกเฉียงใต้ของเกงจิ๋ว' },
  { id: 29, key: 'guiyang', name: 'กุ้ยหยาง', type: 'city', region: 'เกงจิ๋วใต้', pos: { x: 118, y: 162 }, description: 'เมืองปากทางเหนือของเทือกเขาหนานหลิ่งสู่เจียวจื่อ' },

  // === E. กังตั๋ง (5 เมือง) ===
  { id: 30, key: 'lujiang', name: 'ลู่เจียง', type: 'city', region: 'หวยหนาน', pos: { x: 142, y: 113 }, description: 'ฐานที่มั่นแนวหน้าริมฝั่งเหนือแม่น้ำแยงซี ใต้ด่านหับป๋า' },
  { id: 31, key: 'chaisang', name: 'ไฉซาง', type: 'city', region: 'กังตั๋ง', pos: { x: 134, y: 134 }, description: 'ฐานทัพเรือยุทธศาสตร์เชื่อมกังตั๋งกับเกงจิ๋ว' },
  { id: 32, key: 'jianye', name: 'เจี้ยนเย่', type: 'city', region: 'กังตั๋ง', pos: { x: 158, y: 128 }, description: 'มหานครเอกแห่งกังตั๋งริมแม่น้ำแยงซีตอนล่าง' },
  { id: 33, key: 'wu', name: 'อู๋จวิ้น', type: 'city', region: 'กังตั๋ง', pos: { x: 168, y: 138 }, description: 'เมืองมั่งคั่งใจกลางสามเหลี่ยมกังตั๋ง' },
  { id: 34, key: 'kuaiji', name: 'หุ้ยจี', type: 'city', region: 'กังตั๋ง', pos: { x: 164, y: 154 }, description: 'เมืองท่าชายฝั่งตะวันออกเฉียงใต้' },

  // === F. เสฉวน & หนานหมาน & เจียวจื่อ (8 เมือง) ===
  { id: 35, key: 'hanzhong', name: 'ฮันต๋ง', type: 'city', region: 'ฮันต๋ง', pos: { x: 46, y: 104 }, description: 'หุบเขายุทธศาสตร์ระหว่างเทือกเขาฉินหลิ่งกับเจี้ยนเก๋อ' },
  { id: 36, key: 'zitong', name: 'จื่อถง', type: 'city', region: 'เสฉวน', pos: { x: 44, y: 124 }, description: 'เมืองหน้าด่านชั้นกลางใต้ด่านเจี้ยนเก๋อ' },
  { id: 37, key: 'chengdu', name: 'เฉิงตู', type: 'city', region: 'เสฉวน', pos: { x: 36, y: 144 }, description: 'ราชธานีแดนสวรรค์แห่งเสฉวน ล้อมด้วยปราการภูเขา' },
  { id: 38, key: 'jiangzhou', name: 'เจียงโจว', type: 'city', region: 'เสฉวน', pos: { x: 54, y: 148 }, description: 'เมืองท่าริมแม่น้ำแยงซีตอนบนของเสฉวน' },
  { id: 39, key: 'yongan', name: 'หย่งอัน', type: 'city', region: 'เสฉวน', pos: { x: 66, y: 138 }, description: 'เมืองด่านภูเขาปากช่องแคบซานเสีย' },
  { id: 40, key: 'jianning', name: 'เจี้ยนหนิง', type: 'city', region: 'หนานหมาน', pos: { x: 36, y: 174 }, description: 'เมืองปากทางเข้าสู่ดินแดนหนานหมาน' },
  { id: 41, key: 'yunnan', name: 'อวิ๋นหนาน', type: 'city', region: 'หนานหมาน', pos: { x: 18, y: 180 }, description: 'ดินแดนป่าเขาลึกสุดตะวันตกเฉียงใต้' },
  { id: 42, key: 'jiaozhi', name: 'เจียวจื่อ', type: 'city', region: 'เจียวโจว', pos: { x: 108, y: 184 }, description: 'เมืองการค้าชายขอบใต้สุด หลังเทือกเขาหนานหลิ่ง' },

  // === G. 10 ด่านคอขวดระดับตำนาน (1-Hex Sealed Chokepoint Gates) ===
  { id: 101, key: 'tongguan', name: 'ด่านถงกวน', type: 'gate', region: 'กวนจง', pos: { x: 76, y: 78 }, description: 'คอขวด 1 ช่อง — ทางผ่านเดียวระหว่างฉางอานกับลั่วหยาง!' },
  { id: 102, key: 'hulao', name: 'ด่านหู่เหลา', type: 'gate', region: 'กวนจง', pos: { x: 106, y: 78 }, description: 'ด่านเสือหมอบ 1 ช่อง — ประตูตะวันออกเดียวสู่ลั่วหยาง!' },
  { id: 103, key: 'wuguan', name: 'ด่านอู่กวน', type: 'gate', region: 'กวนจง', pos: { x: 86, y: 94 }, description: 'ด่านเขาฉินหลิ่งเชื่อมลั่วหยางลงใต้สู่ว่านเฉิง' },
  { id: 104, key: 'huguan', name: 'ด่านหู', type: 'gate', region: 'ปิ้งโจว', pos: { x: 96, y: 42 }, description: 'ด่านทะลุเทือกเขาไท่หางเชื่อมจิ้นหยางกับเงียบกุ๋น' },
  { id: 105, key: 'sanguan', name: 'ด่านซานกวน', type: 'gate', region: 'ซีเหลียง', pos: { x: 46, y: 78 }, description: 'ด่านคอขวดกั้นเทียนสุ่ยกับฉางอาน' },
  { id: 106, key: 'yangping', name: 'ด่านหยางผิง', type: 'gate', region: 'ฮันต๋ง', pos: { x: 46, y: 94 }, description: 'ด่านหน้าผาฉินหลิ่งป้องกันฮันต๋งจากทิศเหนือ' },
  { id: 107, key: 'jiange', name: 'ด่านเจี้ยนเก๋อ', type: 'gate', region: 'เสฉวน', pos: { x: 46, y: 116 }, description: 'หุบเหว 1 ช่อง — หนึ่งคนเฝ้าด่าน หมื่นคนมิอาจผ่าน!' },
  { id: 108, key: 'fushui', name: 'ด่านฝูสุ่ย', type: 'gate', region: 'เสฉวน', pos: { x: 42, y: 132 }, description: 'ด่านชั้นในสุดท้ายก่อนถึงราชธานีเฉิงตู' },
  { id: 109, key: 'yiling', name: 'ด่านอี้หลิง', type: 'gate', region: 'เกงจิ๋ว', pos: { x: 74, y: 136 }, description: 'คอขวดช่องแคบซานเสียเชื่อมเสฉวนกับเกงจิ๋ว' },
  { id: 110, key: 'hefei', name: 'ด่านหับป๋า', type: 'gate', region: 'หวยหนาน', pos: { x: 142, y: 106 }, description: 'ด่านคอขวดต้าเปี๋ย — สมรภูมิชี้ขาดระหว่างโซ่วชุนกับลู่เจียง!' },

  // === H. 12 ท่าเรือยุทธศาสตร์ (Yellow River & Yangtze River Ports) ===
  { id: 201, key: 'port_guandu', name: 'ท่ากัวต๋อ', type: 'port', region: 'ตงง้วน', pos: { x: 114, y: 59 }, description: 'ท่าข้ามแม่น้ำฮวงโหเชื่อมเงียบกุ๋น–เฉินหลิว' },
  { id: 202, key: 'port_baima', name: 'ท่าไป๋หม่า', type: 'port', region: 'ตงง้วน', pos: { x: 134, y: 62 }, description: 'ท่าเรือฮวงโหฝั่งใต้หน้าเมืองปู้หยาง' },
  { id: 203, key: 'port_linji', name: 'ท่าหลินจี้', type: 'port', region: 'เหอเป่ย', pos: { x: 138, y: 55 }, description: 'ท่าข้ามฮวงโหฝั่งเหนือของผิงหยวน' },
  { id: 204, key: 'port_donghai', name: 'ท่าตงไห่', type: 'port', region: 'ชิงโจว', pos: { x: 162, y: 56 }, description: 'ท่าเรือปากน้ำฮวงโหใกล้เป๋ยไห่' },
  { id: 205, key: 'port_wulin', name: 'ท่าอูหลิน', type: 'port', region: 'เกงจิ๋ว', pos: { x: 108, y: 124 }, description: 'ท่าเรือฝั่งเหนือแม่น้ำแยงซีหน้าซงหยง–ซินเอี๋ย' },
  { id: 206, key: 'port_xiakou', name: 'ท่าแฮเค้า', type: 'port', region: 'เกงจิ๋ว', pos: { x: 114, y: 129 }, description: 'ท่าเรือยุทธศาสตร์ฝั่งใต้หน้าเมืองกังแฮ' },
  { id: 207, key: 'port_chibi', name: 'ท่าเซ็กเพ็ก', type: 'port', region: 'เกงจิ๋ว', pos: { x: 122, y: 129 }, description: 'ท่าเรือยุทธศาสตร์ผาแดงริมแม่น้ำแยงซี' },
  { id: 208, key: 'port_chaisang_n', name: 'ท่าหู่หลิน', type: 'port', region: 'กังตั๋ง', pos: { x: 134, y: 126 }, description: 'ท่าเรือหน้าเมืองไฉซาง' },
  { id: 209, key: 'port_ruxu', name: 'ท่าหรูซวี', type: 'port', region: 'หวยหนาน', pos: { x: 146, y: 119 }, description: 'ท่าข้ามแม่น้ำแยงซีฝั่งลู่เจียงสู่เจี้ยนเย่' },
  { id: 210, key: 'port_jianye', name: 'ท่าเจี้ยนเย่', type: 'port', region: 'กังตั๋ง', pos: { x: 156, y: 122 }, description: 'ท่าเรือหลวงฝั่งใต้แม่น้ำแยงซีหน้าเมืองเจี้ยนเย่' },
  { id: 211, key: 'port_wukou', name: 'ท่าปากน้ำอู๋', type: 'port', region: 'กังตั๋ง', pos: { x: 170, y: 120 }, description: 'ท่าเรือทะเลตะวันออกแห่งอู๋จวิ้น' },
  { id: 212, key: 'port_jiangling', name: 'ท่ากังเหลง', type: 'port', region: 'เกงจิ๋ว', pos: { x: 90, y: 128 }, description: 'ท่าเรือแม่น้ำแยงซีเชื่อมซงหยงกับกังเหลง' },
];

export function masterWeaponsPack(scale = 1): Record<WeaponId, number> {
  return {
    [WeaponId.Sword]: 0,
    [WeaponId.Spear]: Math.floor(12000 * scale),
    [WeaponId.Halberd]: Math.floor(10000 * scale),
    [WeaponId.Bow]: Math.floor(10000 * scale),
    [WeaponId.Cavalry]: Math.floor(9000 * scale),
    [WeaponId.Ram]: scale >= 1.1 ? 2 : 1,
    [WeaponId.Tower]: 1,
    [WeaponId.Catapult]: scale >= 1.2 ? 1 : 0,
    [WeaponId.Juggernaut]: 0,
    [WeaponId.Transport]: 0,
  };
}

export function masterShipsPack(scale = 1): Record<ShipId, number> {
  return {
    [ShipId.Raft]: 99,
    [ShipId.TowerShip]: Math.floor(5 * scale),
    [ShipId.Warship]: Math.floor(2 * scale),
  };
}

export function masterCityDevSlots(center: HexPos): HexPos[] {
  const offsets: HexPos[] = [
    { x: -2, y: -1 }, { x: -1, y: -2 }, { x: 1, y: -2 }, { x: 2, y: -1 },
    { x: 2, y: 1 }, { x: 1, y: 2 }, { x: -1, y: 2 }, { x: -2, y: 1 },
  ];
  return offsets
    .map((o) => ({ x: center.x + o.x, y: center.y + o.y }))
    .filter((p) => p.x >= 5 && p.y >= 5 && p.x < MASTER_MAP_W - 5 && p.y < MASTER_MAP_H - 5);
}

export function createMasterBase(
  tpl: MasterBaseTemplate,
  forceId: number,
  scale = 1
): Base {
  const isNeutral = forceId === 0;
  return {
    id: tpl.id,
    name: tpl.name,
    chineseName: tpl.name,
    type: tpl.type,
    forceId,
    districtId: forceId,
    pos: { ...tpl.pos },
    hp: isNeutral
      ? tpl.type === 'city'
        ? 2500
        : 1800
      : tpl.type === 'city'
        ? 5200
        : tpl.type === 'gate'
          ? 4200
          : 3000,
    maxHp: tpl.type === 'city' ? 5200 : tpl.type === 'gate' ? 4200 : 3000,
    gold: isNeutral
      ? tpl.type === 'city'
        ? 1800
        : 400
      : Math.floor((tpl.type === 'city' ? 4800 : 1200) * scale),
    food: isNeutral
      ? tpl.type === 'city'
        ? 16000
        : 4000
      : Math.floor((tpl.type === 'city' ? 40000 : 12000) * scale),
    troops: isNeutral
      ? 0
      : Math.floor((tpl.type === 'city' ? 20000 : 7500) * scale),
    will: isNeutral ? 60 : 88,
    order: isNeutral ? 70 : 88,
    riceRate: 5,
    weapons: isNeutral ? masterWeaponsPack(0.3) : masterWeaponsPack(scale),
    ships: masterShipsPack(tpl.type === 'port' ? 1.3 : 0.7),
    devSlots: tpl.type === 'city' ? masterCityDevSlots(tpl.pos) : [],
    facilityIds: [],
    description: tpl.description,
  };
}

/**
 * Builds the Authentic 200x200 Master Han China Map (40,000 Hexes) shared across full-China eras:
 * - Solid Impassable Cliff Walls (Qinling, Sichuan 3-Layer Ring, Luoyang Ring, Taihang, Dabie, Nanman, Wuling)
 * - Continuous Yellow River & Yangtze River with Steep Riverbanks (Water entry ONLY via Ports & Landings)
 * - 10 Hermetically Sealed 1-Hex Chokepoint Gates + 12 Connected Ports + All 42 Cities reachable!
 */
export function buildMasterChina200x200Map(bases: Base[]): HexMapData {
  const map = createBaseMap(MASTER_MAP_W, MASTER_MAP_H);

  // Pass 1: Biomes + East China Sea Coastline
  for (let y = 0; y < MASTER_MAP_H; y++) {
    const coastX = 182 + Math.sin(y * 0.05) * 6 - (y > 152 ? (y - 152) * 0.3 : 0);
    for (let x = 0; x < MASTER_MAP_W; x++) {
      const t = map.tiles[y * MASTER_MAP_W + x];
      if (x >= coastX) {
        t.terrain = TerrainId.Sea;
        continue;
      }
      const h = ((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1 + 1) % 1;
      if (x < 46 && y < 74 && h > 0.45) {
        t.terrain = TerrainId.Sand;
      } else if (y > 164 && h > 0.55) {
        t.terrain = TerrainId.Forest;
        t.elevation = 1;
      } else if (h > 0.8) {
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
  drawRiverChannel(
    map,
    [
      { x: 10, y: 60 },
      { x: 55, y: 60 },
      { x: 76, y: 62 },
      { x: 114, y: 62 },
      { x: 148, y: 56 },
      { x: 184, y: 48 },
    ],
    2,
    false
  );
  drawRiverChannel(
    map,
    [
      { x: 26, y: 154 },
      { x: 56, y: 148 },
      { x: 74, y: 136 },
      { x: 96, y: 128 },
      { x: 122, y: 126 },
      { x: 152, y: 120 },
      { x: 184, y: 116 },
    ],
    2,
    true
  );

  // Pass 3: 100% Solid Impassable Mountain Ranges (radius=3 -> ZERO leaks!)
  drawMapBorderCliffs(map, 3);

  // 3A. Qinling Wall (เทือกเขาฉินหลิ่ง)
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

  // 3B. Sichuan / Bashu Fortress Walls + Nanman Wall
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
  drawSolidCliffRidge(
    map,
    [
      { x: 2, y: 132 },
      { x: 42, y: 132 },
      { x: 62, y: 132 },
    ],
    3,
    false
  );
  drawSolidCliffRidge(
    map,
    [
      { x: 2, y: 162 },
      { x: 36, y: 162 },
      { x: 74, y: 162 },
    ],
    3,
    false
  );

  // 3C. Luoyang Capital Basin Ring (วงแหวนภูเขาลั่วหยาง)
  drawSolidCliffRidge(
    map,
    [
      { x: 76, y: 62 },
      { x: 76, y: 78 },
      { x: 76, y: 94 },
    ],
    3,
    true
  );
  drawSolidCliffRidge(
    map,
    [
      { x: 106, y: 62 },
      { x: 106, y: 78 },
      { x: 106, y: 94 },
    ],
    3,
    true
  );
  drawSolidCliffRidge(
    map,
    [
      { x: 76, y: 62 },
      { x: 92, y: 62 },
      { x: 106, y: 62 },
    ],
    2,
    false
  );

  // 3D. Sanguan Ridge (เทือกเขาล่งซี)
  drawSolidCliffRidge(
    map,
    [
      { x: 46, y: 60 },
      { x: 46, y: 78 },
      { x: 46, y: 94 },
    ],
    3,
    true
  );

  // 3E. Taihang Mountains (เทือกเขาไท่หาง — sealed cleanly into North Border Cliff at y=2!)
  drawSolidCliffRidge(
    map,
    [
      { x: 96, y: 2 },
      { x: 96, y: 42 },
      { x: 96, y: 62 },
    ],
    3,
    true
  );

  // 3F. Dabie Mountains (เทือกเขาต้าเปี๋ย)
  drawSolidCliffRidge(
    map,
    [
      { x: 122, y: 106 },
      { x: 142, y: 106 },
      { x: 156, y: 106 },
    ],
    3,
    false
  );

  // 3G. Southern Wuling / Nanling Mountains (เทือกเขาหนานหลิ่ง กั้นเจียวจื่อ)
  drawSolidCliffRidge(
    map,
    [
      { x: 74, y: 172 },
      { x: 112, y: 172 },
      { x: 156, y: 172 },
    ],
    3,
    false
  );

  // Pass 4: Carve EXACT 1-Hex Chokepoint Corridors through the 10 Legendary Gates!
  // 1. ด่านถงกวน (76,78): Chang'an (60,78) <-> Luoyang (92,78)
  carveExactCorridor(map, { x: 60, y: 78 }, { x: 76, y: 78 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 76, y: 78 }, { x: 92, y: 78 }, TerrainId.Road, 0, { mountainInCliff: true });

  // 2. ด่านหู่เหลา (106,78): Luoyang (92,78) <-> Chenliu (120,74)
  carveExactCorridor(map, { x: 92, y: 78 }, { x: 106, y: 78 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 106, y: 78 }, { x: 120, y: 74 }, TerrainId.Road, 0, { mountainInCliff: true });

  // 3. ด่านอู่กวน (86,94): Luoyang (92,78) <-> Wan (92,102)
  carveExactCorridor(map, { x: 92, y: 78 }, { x: 86, y: 94 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 86, y: 94 }, { x: 92, y: 102 }, TerrainId.Road, 0, { mountainInCliff: true });

  // 4. ด่านหู (96,42): Jinyang (80,38) <-> Ye (116,44)
  carveExactCorridor(map, { x: 80, y: 38 }, { x: 96, y: 42 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 96, y: 42 }, { x: 116, y: 44 }, TerrainId.Road, 0, { mountainInCliff: true });

  // 5. ด่านซานกวน (46,78): Tianshui (32,78) <-> Chang'an (60,78)
  carveExactCorridor(map, { x: 32, y: 78 }, { x: 46, y: 78 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 46, y: 78 }, { x: 60, y: 78 }, TerrainId.Road, 0, { mountainInCliff: true });

  // 6. ด่านหยางผิง (46,94): Chang'an (60,78) <-> Hanzhong (46,104)
  carveExactCorridor(map, { x: 60, y: 78 }, { x: 46, y: 94 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 46, y: 94 }, { x: 46, y: 104 }, TerrainId.Road, 0, { mountainInCliff: true });

  // 7. ด่านเจี้ยนเก๋อ (46,116): Hanzhong (46,104) <-> Zitong (44,124)
  carveExactCorridor(map, { x: 46, y: 104 }, { x: 46, y: 116 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 46, y: 116 }, { x: 44, y: 124 }, TerrainId.Road, 0, { mountainInCliff: true });

  // 8. ด่านฝูสุ่ย (42,132): Zitong (44,124) <-> Chengdu (36,144)
  carveExactCorridor(map, { x: 44, y: 124 }, { x: 42, y: 132 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 42, y: 132 }, { x: 36, y: 144 }, TerrainId.Road, 0, { mountainInCliff: true });

  // 9. ด่านอี้หลิง (74,136): Yong'an (66,138) <-> Jiangling (88,134)
  carveExactCorridor(map, { x: 36, y: 144 }, { x: 54, y: 148 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 54, y: 148 }, { x: 66, y: 138 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 66, y: 138 }, { x: 74, y: 136 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 74, y: 136 }, { x: 88, y: 134 }, TerrainId.Road, 0, { mountainInCliff: true });

  // 10. ด่านหับป๋า (142,106): Shouchun (146,94) <-> Lujiang (142,113)
  carveExactCorridor(map, { x: 146, y: 94 }, { x: 142, y: 106 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 142, y: 106 }, { x: 142, y: 113 }, TerrainId.Road, 0, { mountainInCliff: true });

  // Mountain passes into Nanman & Jiaozhi
  carveExactCorridor(map, { x: 36, y: 144 }, { x: 36, y: 174 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 36, y: 174 }, { x: 18, y: 180 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 118, y: 162 }, { x: 108, y: 172 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 108, y: 172 }, { x: 108, y: 184 }, TerrainId.Road, 0, { mountainInCliff: true });

  // Regional Highways (strictly inside each natural basin!)
  // Northwest
  carveExactCorridor(map, { x: 24, y: 42 }, { x: 40, y: 50 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 40, y: 50 }, { x: 40, y: 58 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 38, y: 63 }, { x: 32, y: 78 }, TerrainId.Road, 0);
  // North / Hebei / Youzhou / Liaodong
  carveExactCorridor(map, { x: 116, y: 44 }, { x: 128, y: 30 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 116, y: 44 }, { x: 136, y: 46 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 128, y: 30 }, { x: 136, y: 46 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 128, y: 30 }, { x: 122, y: 16 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 122, y: 16 }, { x: 144, y: 20 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 144, y: 20 }, { x: 166, y: 16 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 116, y: 44 }, { x: 114, y: 59 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 136, y: 46 }, { x: 138, y: 55 }, TerrainId.Road, 0);
  // Central Plains & Xu / Qing / Huainan
  carveExactCorridor(map, { x: 114, y: 65 }, { x: 120, y: 74 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 120, y: 74 }, { x: 134, y: 68 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 134, y: 68 }, { x: 134, y: 62 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 134, y: 68 }, { x: 160, y: 64 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 134, y: 68 }, { x: 148, y: 76 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 160, y: 64 }, { x: 148, y: 76 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 148, y: 76 }, { x: 162, y: 82 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 120, y: 74 }, { x: 118, y: 88 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 118, y: 88 }, { x: 130, y: 94 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 130, y: 94 }, { x: 146, y: 94 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 146, y: 94 }, { x: 162, y: 82 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 118, y: 88 }, { x: 106, y: 104 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 92, y: 102 }, { x: 106, y: 104 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 92, y: 102 }, { x: 94, y: 114 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 106, y: 104 }, { x: 108, y: 124 }, TerrainId.Road, 0);
  // Jingzhou South & Jiangdong
  carveExactCorridor(map, { x: 88, y: 134 }, { x: 114, y: 134 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 88, y: 134 }, { x: 86, y: 150 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 86, y: 150 }, { x: 94, y: 162 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 86, y: 150 }, { x: 114, y: 150 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 114, y: 134 }, { x: 114, y: 150 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 114, y: 150 }, { x: 118, y: 162 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 94, y: 162 }, { x: 118, y: 162 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 114, y: 134 }, { x: 134, y: 134 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 134, y: 134 }, { x: 158, y: 128 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 158, y: 128 }, { x: 168, y: 138 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 168, y: 138 }, { x: 164, y: 154 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 142, y: 113 }, { x: 146, y: 119 }, TerrainId.Road, 0);

  // Explicit Landing Beaches across Yellow River & Yangtze River
  placeLandingBeach(map, { x: 40, y: 58 }); // Western Yellow River North Landing
  placeLandingBeach(map, { x: 38, y: 63 }); // Western Yellow River South Landing
  placeLandingBeach(map, { x: 114, y: 65 }); // Guandu South Bank Landing
  placeLandingBeach(map, { x: 94, y: 124 }); // Xiangyang North Yangtze Landing
  placeLandingBeach(map, { x: 152, y: 117 }); // East Yangtze North Landing

  // Clear ONLY Cities (never clear Gates' flanking Cliffs!) & connect Ports to BOTH land and water
  for (const b of bases) {
    if (b.type === 'city') clearCityApron(map, b);
    else if (b.type === 'port') ensurePortConnectivity(map, b.pos);
  }

  assignBaseAreas(map, bases);
  return map;
}
