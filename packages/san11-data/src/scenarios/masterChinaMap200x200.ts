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
  assignAuthenticCityDevSlots,
  assignBaseAreas,
  carveExactCorridor,
  carveLakeBasin,
  clearCityApron,
  createBaseMap,
  drawMapBorderCliffs,
  drawOrganicCliffRidge,
  drawRiverChannel,
  ensurePortConnectivity,
  paintHexDisk,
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
  devSlotTarget?: number; // Authentic RTK11 city tier (8..16 slots)
  description: string;
}

/**
 * Authentic 1:1 RTK11 Han Dynasty China Geography on 200x200 (40,000 Hexes):
 * - 43 Cities (All 42 Vanilla RTK11 Cities INCLUDING Shangyong + Jiaozhi for Shi Xie!)
 * - 10 Exact Canonical RTK11 Mountain Gates (Huguan, Hulao, Hangu, Tongguan, Wuguan, Yangping, Jiange, Jiameng, Fushui, Mianzhu)
 * - 22 Authentic RTK11 River & Coastal Ports (Guandu, Baima, Liyang, Yanjin, Wulin, Xiakou, Ruxu, Jiangdu, Shiting, etc.)
 * - Real Chinese Coastline (Liaodong, Bohai Sea, Shandong Peninsula, Yangtze Delta, Hangzhou Bay, Gulf of Tonkin)
 * - Real Winding Rivers (Ordos-loop Yellow River, Wei, Huai, Han, Yangtze, Three Gorges, Xiang) + 3 Great Lakes (Dongting, Poyang, Taihu)!
 */
export const MASTER_CHINA_BASE_TEMPLATES: MasterBaseTemplate[] = [
  // === A. ตะวันตกเฉียงเหนือ — ซีเหลียง & กวนจง (4 เมือง) ===
  { id: 1, key: 'wuwei', name: 'อู่เวย', type: 'city', region: 'ซีเหลียง', pos: { x: 20, y: 42 }, devSlotTarget: 12, description: 'ศูนย์กลางม้าศึกแห่งทางเดินเหอซี ทะเลทรายตะวันตกเฉียงเหนือ' },
  { id: 2, key: 'anding', name: 'อันติ้ง', type: 'city', region: 'ซีเหลียง', pos: { x: 40, y: 56 }, devSlotTarget: 10, description: 'เมืองหน้าด่านฝั่งตะวันตกของโค้งแม่น้ำฮวงโห' },
  { id: 3, key: 'tianshui', name: 'เทียนสุ่ย', type: 'city', region: 'ซีเหลียง', pos: { x: 32, y: 76 }, devSlotTarget: 10, description: 'เมืองยุทธศาสตร์ต้นน้ำแม่น้ำเว่ย ประตูสู่กวนจงและฮันต๋ง' },
  { id: 4, key: 'changan', name: 'ฉางอาน', type: 'city', region: 'กวนจง', pos: { x: 60, y: 76 }, devSlotTarget: 16, description: 'มหานครหลวงตะวันตกริมแม่น้ำเว่ย ช่องพัฒนาสูงสุดในแผ่นดิน (16 ช่อง!)' },

  // === B. ภาคเหนือ — ปิ้งโจว เหอเป่ย โยวโจว เหลียวตง (7 เมือง) ===
  { id: 5, key: 'jinyang', name: 'จิ้นหยาง', type: 'city', region: 'ปิ้งโจว', pos: { x: 90, y: 34 }, devSlotTarget: 10, description: 'เมืองป้อมเขาหลังเทือกเขาไท่หาง หน้าด่านหู' },
  { id: 6, key: 'ye', name: 'เงียบกุ๋น', type: 'city', region: 'เหอเป่ย', pos: { x: 118, y: 42 }, devSlotTarget: 14, description: 'มหานครเอกแห่งเหอเป่ย ฝั่งตะวันออกของเทือกเขาไท่หาง' },
  { id: 7, key: 'pingyuan', name: 'ผิงหยวน', type: 'city', region: 'เหอเป่ย', pos: { x: 136, y: 44 }, devSlotTarget: 10, description: 'เมืองยุทธศาสตร์ริมฝั่งเหนือแม่น้ำฮวงโหใกล้ปากอ่าวป๋อไห่' },
  { id: 8, key: 'nanpi', name: 'หนานผี', type: 'city', region: 'เหอเป่ย', pos: { x: 134, y: 30 }, devSlotTarget: 12, description: 'เมืองใหญ่ริมอ่าวป๋อไห่ เชื่อมเหอเป่ยกับโยวโจว' },
  { id: 9, key: 'ji', name: 'จี้', type: 'city', region: 'โยวโจว', pos: { x: 124, y: 18 }, devSlotTarget: 10, description: 'เมืองชายแดนโยวโจวตะวันตก แหล่งม้าศึกแดนเหนือ' },
  { id: 10, key: 'beiping', name: 'ปักเป๋ง', type: 'city', region: 'โยวโจว', pos: { x: 144, y: 18 }, devSlotTarget: 12, description: 'ฐานทัพม้าขาวแห่งโยวโจว เหนือทะเลป๋อไห่' },
  { id: 11, key: 'xiangping', name: 'เซียงผิง', type: 'city', region: 'เหลียวตง', pos: { x: 170, y: 14 }, devSlotTarget: 8, description: 'ป้อมชายแดนบนคาบสมุทรเหลียวตง สุดขอบตะวันออกเฉียงเหนือ' },

  // === C. ตงง้วน สวีโจว ชิงโจว หวยหนาน (10 เมือง) ===
  { id: 12, key: 'luoyang', name: 'ลั่วหยาง', type: 'city', region: 'กวนจง', pos: { x: 96, y: 76 }, devSlotTarget: 16, description: 'ราชธานีกลางวงแหวนภูเขา ล้อมด้วยด่านหู่เหลา หานกู่ ถงกวน และอู่กวน!' },
  { id: 13, key: 'chenliu', name: 'เฉินหลิว', type: 'city', region: 'ตงง้วน', pos: { x: 122, y: 72 }, devSlotTarget: 12, description: 'ศูนย์กลางตงง้วนหน้าด่านหู่เหลา ใต้ฝั่งแม่น้ำฮวงโห' },
  { id: 14, key: 'puyang', name: 'ปู้หยาง', type: 'city', region: 'ตงง้วน', pos: { x: 136, y: 64 }, devSlotTarget: 12, description: 'เมืองยุทธศาสตร์ใต้แม่น้ำฮวงโห ใจกลางสมรภูมิสี่ทิศ' },
  { id: 15, key: 'beihai', name: 'เป๋ยไห่', type: 'city', region: 'ชิงโจว', pos: { x: 166, y: 56 }, devSlotTarget: 10, description: 'เมืองปราชญ์บนคาบสมุทรซานตงที่ยื่นสู่ทะเลตะวันออก' },
  { id: 16, key: 'xiaopei', name: 'เสี่ยวเพ่ย', type: 'city', region: 'สวีโจว', pos: { x: 142, y: 76 }, devSlotTarget: 8, description: 'เมืองด่านหน้ามณฑลสวีโจว จุดตัดระหว่างตงง้วนกับเซี่ยพี' },
  { id: 17, key: 'xiapi', name: 'เซี่ยพี', type: 'city', region: 'สวีโจว', pos: { x: 156, y: 78 }, devSlotTarget: 12, description: 'เมืองเอกมณฑลสวีโจว เหนือแม่น้ำหวย' },
  { id: 18, key: 'xuchang', name: 'สวี่ชาง', type: 'city', region: 'ตงง้วน', pos: { x: 118, y: 84 }, devSlotTarget: 12, description: 'มหานครตงง้วนใต้ เหมาะแก่การตั้งราชธานีใหม่ของโจโฉ' },
  { id: 19, key: 'runan', name: 'หรู่หนาน', type: 'city', region: 'ตงง้วน', pos: { x: 124, y: 96 }, devSlotTarget: 10, description: 'ทางแยกยุทธศาสตร์ระหว่างตงง้วน หวยหนาน และเกงจิ๋ว' },
  { id: 20, key: 'shouchun', name: 'โซ่วชุน', type: 'city', region: 'หวยหนาน', pos: { x: 142, y: 96 }, devSlotTarget: 12, description: 'เมืองเอกริมแม่น้ำหวย เหนือเทือกเขาต้าเปี๋ย' },
  { id: 21, key: 'wan', name: 'ว่านเฉิง', type: 'city', region: 'เกงจิ๋วเหนือ', pos: { x: 96, y: 102 }, devSlotTarget: 10, description: 'เมืองปากทางใต้ของด่านอู่กวน ประตูเชื่อมลั่วหยาง–ซงหยง' },

  // === D. เกงจิ๋ว (9 เมือง — รวม ซ่างยง เมืองหุบเขาแม่น้ำฮั่นสุ่ยต้นฉบับ RTK11!) ===
  { id: 22, key: 'xinye', name: 'ซินเอี๋ย', type: 'city', region: 'เกงจิ๋วเหนือ', pos: { x: 108, y: 104 }, devSlotTarget: 8, description: 'เมืองหน้าด่านเล็กๆ ระหว่างตงง้วนกับซงหยง (ฐานที่มั่นแรกเล่าปี่-ขงเบ้ง)' },
  { id: 23, key: 'xiangyang', name: 'ซงหยง', type: 'city', region: 'เกงจิ๋ว', pos: { x: 96, y: 116 }, devSlotTarget: 14, description: 'ป้อมปราการเอกริมแม่น้ำฮั่นสุ่ย หัวใจแห่งมณฑลเกงจิ๋ว' },
  { id: 24, key: 'jiangling', name: 'กังเหลง', type: 'city', region: 'เกงจิ๋ว', pos: { x: 88, y: 132 }, devSlotTarget: 12, description: 'เมืองเอกเกงจิ๋วใต้ คุมปากทางช่องแคบซานเสียและทะเลสาบต้งถิง' },
  { id: 25, key: 'jiangxia', name: 'กังแฮ', type: 'city', region: 'เกงจิ๋ว', pos: { x: 118, y: 130 }, devSlotTarget: 10, description: 'จุดบรรจบแม่น้ำฮั่นสุ่ยกับแม่น้ำแยงซี ศูนย์กลางยุทธนาวีเกงจิ๋ว' },
  { id: 26, key: 'wuling', name: 'อู่หลิง', type: 'city', region: 'เกงจิ๋วใต้', pos: { x: 84, y: 148 }, devSlotTarget: 10, description: 'เมืองป่าเขาฝั่งตะวันตกของทะเลสาบต้งถิง' },
  { id: 27, key: 'changsha', name: 'ฉางซา', type: 'city', region: 'เกงจิ๋วใต้', pos: { x: 110, y: 148 }, devSlotTarget: 12, description: 'เมืองใหญ่ฝั่งตะวันออกของทะเลสาบต้งถิง มั่งคั่งและมั่นคง' },
  { id: 28, key: 'lingling', name: 'หลิงหลิง', type: 'city', region: 'เกงจิ๋วใต้', pos: { x: 90, y: 162 }, devSlotTarget: 10, description: 'เมืองตะวันตกเฉียงใต้ริมฝั่งแม่น้ำเซียง' },
  { id: 29, key: 'guiyang', name: 'กุ้ยหยาง', type: 'city', region: 'เกงจิ๋วใต้', pos: { x: 114, y: 162 }, devSlotTarget: 10, description: 'เมืองปากทางเหนือเทือกเขาหนานหลิ่งสู่เจียวจื่อ' },
  { id: 43, key: 'shangyong', name: 'ซ่างยง', type: 'city', region: 'เกงจิ๋วเหนือ', pos: { x: 76, y: 104 }, devSlotTarget: 8, description: 'เมืองหุบเขาแม่น้ำฮั่นสุ่ย สะพานเชื่อมลับระหว่างฮันต๋ง–ว่านเฉิง–ซงหยง!' },

  // === E. กังตั๋ง & หวยหนาน (5 เมือง) ===
  { id: 30, key: 'lujiang', name: 'ลู่เจียง', type: 'city', region: 'หวยหนาน', pos: { x: 138, y: 112 }, devSlotTarget: 10, description: 'ฐานที่มั่นฝั่งเหนือแม่น้ำแยงซี ใต้เทือกเขาต้าเปี๋ย' },
  { id: 31, key: 'chaisang', name: 'ไฉซาง', type: 'city', region: 'กังตั๋ง', pos: { x: 134, y: 132 }, devSlotTarget: 12, description: 'ฐานทัพเรือใหญ่ริมทะเลสาบโผหยางและแม่น้ำแยงซี' },
  { id: 32, key: 'jianye', name: 'เจี้ยนเย่', type: 'city', region: 'กังตั๋ง', pos: { x: 154, y: 122 }, devSlotTarget: 16, description: 'ราชธานีอันยิ่งใหญ่แห่งง่อก๊ก ริมฝั่งใต้แม่น้ำแยงซีตอนล่าง' },
  { id: 33, key: 'wu', name: 'อู๋จวิ้น', type: 'city', region: 'กังตั๋ง', pos: { x: 170, y: 128 }, devSlotTarget: 12, description: 'เมืองมั่งคั่งริมทะเลสาบไท่หูและสามเหลี่ยมปากแม่น้ำแยงซี' },
  { id: 34, key: 'kuaiji', name: 'หุ้ยจี', type: 'city', region: 'กังตั๋ง', pos: { x: 162, y: 146 }, devSlotTarget: 10, description: 'เมืองท่าสำคัญริมอ่าวหางโจวฝั่งตะวันออกเฉียงใต้' },

  // === F. เสฉวน หนานหมาน เจียวโจว (8 เมือง) ===
  { id: 35, key: 'hanzhong', name: 'ฮันต๋ง', type: 'city', region: 'ฮันต๋ง', pos: { x: 44, y: 102 }, devSlotTarget: 12, description: 'หุบเขาต้นน้ำฮั่นสุ่ย ระหว่างด่านหยางผิงกับด่านเจี้ยนเก๋อ–เจียเหมิง' },
  { id: 36, key: 'zitong', name: 'จื่อถง', type: 'city', region: 'เสฉวน', pos: { x: 42, y: 122 }, devSlotTarget: 10, description: 'เมืองหน้าด่านแอ่งเสฉวน ใต้ด่านเจี้ยนเก๋อและด่านเจียเหมิง' },
  { id: 37, key: 'chengdu', name: 'เฉิงตู', type: 'city', region: 'เสฉวน', pos: { x: 32, y: 144 }, devSlotTarget: 16, description: 'ราชธานีแดนสวรรค์แห่งเสฉวน ป้องกันด้วยด่านเหมียนจู๋และกำแพงเขา 3 ชั้น!' },
  { id: 38, key: 'jiangzhou', name: 'เจียงโจว', type: 'city', region: 'เสฉวน', pos: { x: 52, y: 146 }, devSlotTarget: 10, description: 'เมืองท่าริมแม่น้ำแยงซีตอนบนแห่งปาจวิ้น' },
  { id: 39, key: 'yongan', name: 'หย่งอัน', type: 'city', region: 'เสฉวน', pos: { x: 66, y: 136 }, devSlotTarget: 8, description: 'เมืองด่านภูเขาปากทางช่องแคบซานเสีย เชื่อมเสฉวนกับเกงจิ๋ว' },
  { id: 40, key: 'jianning', name: 'เจี้ยนหนิง', type: 'city', region: 'หนานหมาน', pos: { x: 36, y: 174 }, devSlotTarget: 10, description: 'ประตูสู่ดินแดนป่าดิบชื้นและบึงพิษแห่งหนานหมาน' },
  { id: 41, key: 'yunnan', name: 'อวิ๋นหนาน', type: 'city', region: 'หนานหมาน', pos: { x: 18, y: 180 }, devSlotTarget: 10, description: 'ดินแดนป่าเขาลึกและบึงพิษสุดขอบตะวันตกเฉียงใต้' },
  { id: 42, key: 'jiaozhi', name: 'เจียวจื่อ', type: 'city', region: 'เจียวโจว', pos: { x: 96, y: 184 }, devSlotTarget: 8, description: 'เมืองการค้าชายขอบริมอ่าวตังเกี๋ย หลังเทือกเขาหนานหลิ่ง' },

  // === G. 10 ด่านคอขวดต้นฉบับ RTK11 เป๊ะ 100%! (Canonical 10 Gates) ===
  { id: 101, key: 'huguan', name: 'ด่านหู', type: 'gate', region: 'ปิ้งโจว', pos: { x: 104, y: 40 }, description: 'คอขวดเดียวทะลุเทือกเขาไท่หาง เชื่อมจิ้นหยางกับเงียบกุ๋น!' },
  { id: 102, key: 'hulao', name: 'ด่านหู่เหลา', type: 'gate', region: 'กวนจง', pos: { x: 108, y: 76 }, description: 'ด่านเสือหมอบ — ประตูตะวันออกเดียวสู่ราชธานีลั่วหยาง!' },
  { id: 103, key: 'hangu', name: 'ด่านหานกู่', type: 'gate', region: 'กวนจง', pos: { x: 86, y: 76 }, description: 'ด่านชั้นในด้านตะวันตกของลั่วหยาง ระหว่างลั่วหยางกับด่านถงกวน!' },
  { id: 104, key: 'tongguan', name: 'ด่านถงกวน', type: 'gate', region: 'กวนจง', pos: { x: 76, y: 76 }, description: 'ปราการจุดหักศอกแม่น้ำฮวงโห–แม่น้ำเว่ย ปิดทางเข้าฉางอาน!' },
  { id: 105, key: 'wuguan', name: 'ด่านอู่กวน', type: 'gate', region: 'กวนจง', pos: { x: 88, y: 92 }, description: 'ด่านเขาฉินหลิ่งเชื่อมลั่วหยางลงใต้สู่ว่านเฉิง!' },
  { id: 106, key: 'yangping', name: 'ด่านหยางผิง', type: 'gate', region: 'ฮันต๋ง', pos: { x: 44, y: 92 }, description: 'ปราการหน้าผาฉินหลิ่ง ป้องกันฮันต๋งจากทิศเหนือ!' },
  { id: 107, key: 'jiange', name: 'ด่านเจี้ยนเก๋อ', type: 'gate', region: 'เสฉวน', pos: { x: 36, y: 112 }, description: 'หุบเหว 1 ช่องในตำนาน — หนึ่งคนเฝ้าด่าน หมื่นคนมิอาจผ่าน!' },
  { id: 108, key: 'jiameng', name: 'ด่านเจียเหมิง', type: 'gate', region: 'เสฉวน', pos: { x: 52, y: 112 }, description: 'ด่านหุบเขาฝั่งตะวันออกระหว่างฮันต๋งกับจื่อถง!' },
  { id: 109, key: 'fushui', name: 'ด่านฝูสุ่ย', type: 'gate', region: 'เสฉวน', pos: { x: 36, y: 129 }, description: 'ด่านชั้นกลางกั้นจื่อถงกับแอ่งเฉิงตู!' },
  { id: 110, key: 'mianzhu', name: 'ด่านเหมียนจู๋', type: 'gate', region: 'เสฉวน', pos: { x: 34, y: 136 }, description: 'ปราการด่านสุดท้ายหน้าประตูราชธานีเฉิงตู!' },

  // === H. 22 ท่าเรือต้นฉบับ RTK11 (Yellow River, Bohai, Han River, Yangtze, Great Lakes, Three Gorges!) ===
  // สายฮวงโห & ป๋อไห่ (7 ท่า)
  { id: 201, key: 'port_guandu', name: 'ท่ากัวต๋อ', type: 'port', region: 'ตงง้วน', pos: { x: 116, y: 65 }, description: 'ท่าข้ามแม่น้ำฮวงโหฝั่งใต้ สมรภูมิศึกกัวต๋อ' },
  { id: 202, key: 'port_baima', name: 'ท่าไป๋หม่า', type: 'port', region: 'ตงง้วน', pos: { x: 130, y: 61 }, description: 'ท่าเรือแม่น้ำฮวงโหหน้าเมืองปู้หยาง' },
  { id: 203, key: 'port_liyang', name: 'ท่าหลีหยาง', type: 'port', region: 'เหอเป่ย', pos: { x: 120, y: 58 }, description: 'ท่าข้ามแม่น้ำฮวงโหฝั่งเหนือของเงียบกุ๋น' },
  { id: 204, key: 'port_yanjin', name: 'ท่าเหยียนจิน', type: 'port', region: 'ตงง้วน', pos: { x: 106, y: 69 }, description: 'ท่าเรือฮวงโหเหนือด่านหู่เหลาและลั่วหยาง' },
  { id: 205, key: 'port_linji', name: 'ท่าหลินจี้', type: 'port', region: 'เหอเป่ย', pos: { x: 142, y: 47 }, description: 'ท่าเรือแม่น้ำฮวงโหตอนล่างของผิงหยวน' },
  { id: 206, key: 'port_donga', name: 'ท่าตงอา', type: 'port', region: 'ชิงโจว', pos: { x: 148, y: 53 }, description: 'ท่าข้ามปากน้ำฮวงโหเชื่อมผิงหยวน–เป๋ยไห่' },
  { id: 207, key: 'port_anping', name: 'ท่าอันผิง', type: 'port', region: 'โยวโจว', pos: { x: 148, y: 24 }, description: 'ท่าเรือทะเลป๋อไห่เชื่อมปักเป๋ง–เซียงผิง–เป๋ยไห่' },
  // สายฮั่นสุ่ย & เกงจิ๋ว–ต้งถิง (6 ท่า)
  { id: 208, key: 'port_zhongling', name: 'ท่าจงหลิง', type: 'port', region: 'เกงจิ๋ว', pos: { x: 96, y: 111 }, description: 'ท่าเรือแม่น้ำฮั่นสุ่ยหน้าเมืองซงหยง' },
  { id: 209, key: 'port_wulin', name: 'ท่าอูหลิน', type: 'port', region: 'เกงจิ๋ว', pos: { x: 108, y: 129 }, description: 'ท่าเรือฝั่งเหนือแม่น้ำแยงซี ค่ายเรือโจโฉศึกเซ็กเพ็ก' },
  { id: 210, key: 'port_xiakou', name: 'ท่าแฮเค้า', type: 'port', region: 'เกงจิ๋ว', pos: { x: 116, y: 134 }, description: 'ท่าเรือยุทธศาสตร์ปากแม่น้ำฮั่นสุ่ยหน้ากังแฮ' },
  { id: 211, key: 'port_jiangling', name: 'ท่ากังเหลง', type: 'port', region: 'เกงจิ๋ว', pos: { x: 88, y: 135 }, description: 'ท่าเรือแยงซีประจำเมืองกังเหลง' },
  { id: 212, key: 'port_chibi', name: 'ท่าเซ็กเพ็ก', type: 'port', region: 'เกงจิ๋ว', pos: { x: 110, y: 136 }, description: 'ท่าเรือผาแดงริมแม่น้ำแยงซีฝั่งใต้' },
  { id: 213, key: 'port_wuling', name: 'ท่าอู่หลิง', type: 'port', region: 'เกงจิ๋วใต้', pos: { x: 90, y: 145 }, description: 'ท่าเรือฝั่งตะวันตกทะเลสาบต้งถิง' },
  // สายแยงซีตอนล่าง–โผหยาง–กังตั๋ง (7 ท่า)
  { id: 214, key: 'port_hulin', name: 'ท่าหู่หลิน', type: 'port', region: 'กังตั๋ง', pos: { x: 134, y: 127 }, description: 'ท่าเรือฝั่งใต้หน้าเมืองไฉซางและทะเลสาบโผหยาง' },
  { id: 215, key: 'port_jiujiang', name: 'ท่าจิ่วเจียง', type: 'port', region: 'กังตั๋ง', pos: { x: 126, y: 127 }, description: 'ท่าเรือแยงซีเชื่อมกังแฮกับไฉซาง' },
  { id: 216, key: 'port_ruxu', name: 'ท่าหรูซวี', type: 'port', region: 'หวยหนาน', pos: { x: 144, y: 116 }, description: 'ป้อมท่าเรือหรูซวีฝั่งเหนือแม่น้ำแยงซีของลู่เจียง' },
  { id: 217, key: 'port_jianye', name: 'ท่าเจี้ยนเย่', type: 'port', region: 'กังตั๋ง', pos: { x: 152, y: 117 }, description: 'ท่าเรือหลวงฝั่งใต้แม่น้ำแยงซีหน้าเจี้ยนเย่' },
  { id: 218, key: 'port_jiangdu', name: 'ท่าเจียงตู', type: 'port', region: 'สวีโจว', pos: { x: 158, y: 111 }, description: 'ท่าข้ามแยงซีฝั่งเหนือเชื่อมสวีโจว–เจี้ยนเย่' },
  { id: 219, key: 'port_shiting', name: 'ท่าฉือถิง', type: 'port', region: 'กังตั๋ง', pos: { x: 140, y: 123 }, description: 'ท่าเรือยุทธศาสตร์เชื่อมลู่เจียง–ไฉซาง–เจี้ยนเย่' },
  { id: 220, key: 'port_wukou', name: 'ท่าปากน้ำอู๋', type: 'port', region: 'กังตั๋ง', pos: { x: 170, y: 118 }, description: 'ท่าเรือปากแม่น้ำแยงซีและอ่าวอู๋จวิ้น' },
  // สายเสฉวน–ช่องแคบซานเสีย (2 ท่า)
  { id: 221, key: 'port_wushan', name: 'ท่าอู่ซาน', type: 'port', region: 'เสฉวน', pos: { x: 74, y: 132 }, description: 'ท่าเรือช่องแคบซานเสียเชื่อมหย่งอัน–กังเหลง' },
  { id: 222, key: 'port_jiangzhou', name: 'ท่าเจียงโจว', type: 'port', region: 'เสฉวน', pos: { x: 54, y: 143 }, description: 'ท่าเรือแม่น้ำแยงซีตอนบนของเสฉวน' },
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

export function createMasterBase(
  tpl: MasterBaseTemplate,
  forceId: number,
  scale = 1
): Base {
  const isNeutral = forceId === 0;
  const tierHp =
    tpl.type !== 'city'
      ? tpl.type === 'gate'
        ? 4400
        : 3000
      : (tpl.devSlotTarget ?? 10) >= 14
        ? 6000
        : (tpl.devSlotTarget ?? 10) >= 12
          ? 5200
          : 4400;

  return {
    id: tpl.id,
    name: tpl.name,
    chineseName: tpl.name,
    type: tpl.type,
    forceId,
    districtId: forceId,
    pos: { ...tpl.pos },
    hp: isNeutral ? Math.floor(tierHp * 0.5) : tierHp,
    maxHp: tierHp,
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
    devSlots: [],
    facilityIds: [],
    description: tpl.description,
  };
}

/**
 * Computes the authentic East & South China Sea coastline X coordinate for each row Y:
 * - Liaodong Peninsula (y=0..24) + Bohai Sea deep western bay (y=25..44)
 * - Shandong Peninsula jutting east (y=46..66)
 * - Jiangsu / Yellow Sea coast (y=68..106)
 * - Yangtze Delta & Hangzhou Bay (y=108..146)
 * - Southeast & South China Coastline sweeping SW toward Gulf of Tonkin / Jiaozhi (y=148..199)!
 */
function isAuthenticChinaSea(x: number, y: number): boolean {
  const wobble = Math.sin(y * 0.16) * 2.2 + Math.cos(x * 0.11 + y * 0.08) * 1.4;

  // Bohai Sea bay carving west between Liaodong (north) and Shandong (south)
  if (y >= 22 && y <= 46) {
    const bohaiDepth = Math.sin(((y - 22) / 24) * Math.PI);
    const bohaiCoast = 178 - bohaiDepth * 30 + wobble;
    if (x >= bohaiCoast) return true;
  }

  // Liaodong Peninsula (far NE) & Korea Bay east of it
  if (y < 22) {
    const coast = 182 - (22 - y) * 0.25 + wobble;
    return x >= coast;
  }

  // Shandong Peninsula (juts proudly eastward into Yellow Sea!)
  if (y > 46 && y <= 68) {
    const peninsula = Math.sin(((y - 46) / 22) * Math.PI);
    const coast = 166 + peninsula * 22 + wobble;
    return x >= coast;
  }

  // Jiangsu / Xu Province Yellow Sea Coast
  if (y > 68 && y <= 106) {
    const coast = 168 + Math.sin((y - 68) * 0.08) * 4 + wobble;
    return x >= coast;
  }

  // Yangtze Delta bulge & Hangzhou Bay indent
  if (y > 106 && y <= 148) {
    const delta = Math.sin(((y - 106) / 24) * Math.PI) * 11;
    const hangzhouIndent = y > 130 && y < 144 ? Math.sin(((y - 130) / 14) * Math.PI) * 8 : 0;
    const coast = 172 + delta - hangzhouIndent + wobble;
    return x >= coast;
  }

  // Southeast Fujian/Guangdong sweeping SW to Gulf of Tonkin (south of Jiaozhi!)
  const t = (y - 148) / 51;
  const coast = 176 - t * 68 + wobble;
  if (x >= coast) return true;

  // Southern Gulf of Tonkin sea along bottom-east below Jiaozhi
  if (y >= 191 && x >= 88 + (199 - y) * 1.5) return true;

  return false;
}

/**
 * Builds the 1:1 Authentic RTK11 Han Dynasty China 200x200 Geography Map!
 */
export function buildMasterChina200x200Map(bases: Base[]): HexMapData {
  const map = createBaseMap(MASTER_MAP_W, MASTER_MAP_H);

  // =========================================================================
  // PASS 1: Authentic Coastline & Regional Biomes (Hexi Desert, Forests, Nanman Swamps)
  // =========================================================================
  for (let y = 0; y < MASTER_MAP_H; y++) {
    for (let x = 0; x < MASTER_MAP_W; x++) {
      const t = map.tiles[y * MASTER_MAP_W + x];
      if (isAuthenticChinaSea(x, y)) {
        t.terrain = TerrainId.Sea;
        continue;
      }

      const h = ((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1 + 1) % 1;
      const h2 = ((Math.sin(x * 37.719 + y * 17.31) * 29183.17) % 1 + 1) % 1;

      // Northwest Hexi Corridor & Ordos Steppe/Desert
      if (x < 68 && y < 62 && h > 0.36) {
        t.terrain = TerrainId.Sand;
      }
      // Deep Southwest Nanman Jungle + Authentic RTK11 Poison Swamps!
      else if (x < 68 && y > 162) {
        if (h < 0.09) {
          t.terrain = TerrainId.Poison;
        } else if (h < 0.22) {
          t.terrain = TerrainId.Wetland;
        } else if (h > 0.45) {
          t.terrain = TerrainId.Forest;
          t.elevation = 1;
        }
      }
      // Southern Jingzhou & Jiangdong lush woodlands / wetlands
      else if (y > 138 && h > 0.68) {
        t.terrain = TerrainId.Forest;
        t.elevation = 1;
      } else if (y > 142 && h < 0.12) {
        t.terrain = TerrainId.Wetland;
      }
      // General China plains, highlands & scattered forests
      else if (h > 0.8) {
        t.terrain = TerrainId.Forest;
        t.elevation = 1;
      } else if (h > 0.72 && h2 > 0.45) {
        t.terrain = TerrainId.Highland;
        t.elevation = 2;
      } else if (h < 0.16) {
        t.terrain = TerrainId.Earth;
      }
    }
  }

  // =========================================================================
  // PASS 2: Real Winding Chinese River Systems & 3 Great Lakes!
  // =========================================================================

  // 2A. Yellow River (แม่น้ำฮวงโห — True "几" Ordos Loop -> Tongguan Elbow -> Bohai Sea!)
  drawRiverChannel(
    map,
    [
      { x: 6, y: 54 },
      { x: 26, y: 48 },
      { x: 42, y: 42 },
      { x: 48, y: 22 }, // Ordos Loop West
      { x: 66, y: 16 }, // Ordos Loop North
      { x: 78, y: 22 }, // Ordos Loop East
      { x: 76, y: 46 }, // Shanxi-Shaanxi Gorge
      { x: 74, y: 69 }, // Tongguan 90° Elbow!
      { x: 88, y: 68 }, // North of Hangu/Luoyang
      { x: 106, y: 66 }, // North of Hulao
      { x: 122, y: 62 }, // Guandu / Liyang!
      { x: 136, y: 56 }, // Baima / Puyang!
      { x: 146, y: 48 }, // Linji / Pingyuan
      { x: 158, y: 40 }, // Empties into Bohai Sea!
    ],
    2,
    false
  );

  // 2B. Wei River (แม่น้ำเว่ย — Tianshui -> Chang'an -> Tongguan!)
  drawRiverChannel(
    map,
    [
      { x: 26, y: 72 },
      { x: 48, y: 71 },
      { x: 62, y: 71 },
      { x: 74, y: 69 },
    ],
    1,
    false
  );

  // 2C. Huai River (แม่น้ำหวย — Runan -> Shouchun -> Yellow Sea!)
  drawRiverChannel(
    map,
    [
      { x: 124, y: 90 },
      { x: 142, y: 90 },
      { x: 156, y: 86 },
      { x: 172, y: 84 },
    ],
    1,
    false
  );

  // 2D. Han River (แม่น้ำฮั่นสุ่ย — Hanzhong -> Shangyong -> Xiangyang -> Jiangxia!)
  drawRiverChannel(
    map,
    [
      { x: 44, y: 102 },
      { x: 64, y: 102 },
      { x: 76, y: 104 },
      { x: 96, y: 112 },
      { x: 108, y: 120 },
      { x: 118, y: 130 },
    ],
    1,
    false
  );

  // 2E. Yangtze River (แม่น้ำแยงซี — Sichuan -> Three Gorges -> Jingzhou -> Jiangdong -> East Sea!)
  drawRiverChannel(
    map,
    [
      { x: 24, y: 148 },
      { x: 40, y: 148 },
      { x: 54, y: 144 },
      { x: 68, y: 134 }, // Yong'an / Three Gorges!
      { x: 80, y: 132 }, // Exit Three Gorges
      { x: 96, y: 134 }, // South of Jiangling / Dongting junction
      { x: 116, y: 132 }, // Red Cliffs / Jiangxia
      { x: 134, y: 124 }, // Chaisang / Poyang junction
      { x: 148, y: 117 }, // Ruxu / Jianye
      { x: 164, y: 114 }, // Jiangdu / Wukou
      { x: 184, y: 116 }, // East China Sea!
    ],
    2,
    true
  );

  // 2F. 3 Great Lakes of RTK11 (Dongting, Poyang, Taihu!) + Xiang River
  carveLakeBasin(map, { x: 98, y: 144 }, 8, 6, true);  // ทะเลสาบต้งถิง (Dongting Lake)
  drawRiverChannel(map, [{ x: 98, y: 134 }, { x: 98, y: 140 }], 2, true); // Connect Dongting -> Yangtze
  drawRiverChannel(map, [{ x: 100, y: 148 }, { x: 102, y: 160 }, { x: 98, y: 168 }], 1, false); // Xiang River

  carveLakeBasin(map, { x: 136, y: 140 }, 6, 7, true); // ทะเลสาบโผหยาง (Poyang Lake)
  drawRiverChannel(map, [{ x: 135, y: 124 }, { x: 136, y: 136 }], 2, true); // Connect Poyang -> Yangtze

  carveLakeBasin(map, { x: 162, y: 130 }, 4, 4, false); // ทะเลสาบไท่หู (Taihu Lake)

  // =========================================================================
  // PASS 3: 100% Solid Organic Curved RTK11 Mountain Ranges (ZERO Leaks!)
  // =========================================================================
  drawMapBorderCliffs(map, 3);

  // 3A. Taihang Mountains (เทือกเขาไท่หาง — Curved NE-SW sealing Jinyang from Ye!)
  drawOrganicCliffRidge(
    map,
    [
      { x: 112, y: 2 },
      { x: 106, y: 24 },
      { x: 104, y: 40 }, // ด่านหู (104, 40)
      { x: 100, y: 54 },
      { x: 96, y: 66 },
    ],
    3,
    true,
    11
  );

  // 3B. Qinling Mountains (เทือกเขาฉินหลิ่ง — Curved E-W sealing Guanzhong from Hanzhong & Jingzhou!)
  drawOrganicCliffRidge(
    map,
    [
      { x: 2, y: 92 },
      { x: 30, y: 92 },
      { x: 44, y: 92 }, // ด่านหยางผิง (44, 92)
      { x: 64, y: 90 },
      { x: 88, y: 92 }, // ด่านอู่กวน (88, 92)
      { x: 108, y: 92 },
    ],
    3,
    false,
    23
  );

  // 3C. Luoyang Capital Basin Ring (Xiaoshan & Songshan: Tongguan + Hangu + Hulao!)
  drawOrganicCliffRidge(
    map,
    [
      { x: 76, y: 69 },
      { x: 76, y: 76 }, // ด่านถงกวน (76, 76)
      { x: 76, y: 92 },
    ],
    2,
    true,
    31
  );
  drawOrganicCliffRidge(
    map,
    [
      { x: 86, y: 68 },
      { x: 86, y: 76 }, // ด่านหานกู่ (86, 76)
      { x: 86, y: 92 },
    ],
    2,
    true,
    37
  );
  drawOrganicCliffRidge(
    map,
    [
      { x: 108, y: 66 },
      { x: 108, y: 76 }, // ด่านหู่เหลา (108, 76)
      { x: 108, y: 92 },
    ],
    3,
    true,
    41
  );
  // Seal North edge of Luoyang & Hangu corridor cleanly into Yellow River!
  drawOrganicCliffRidge(
    map,
    [
      { x: 76, y: 68 },
      { x: 96, y: 67 },
      { x: 108, y: 66 },
    ],
    2,
    true,
    43
  );

  // 3D. Oval Sichuan Red Basin & Dabashan / Wushan Fortress Walls!
  // Eastern Bashu Wall (seals Sichuan & Nanman from Shangyong/Jingzhou except Three Gorges!)
  drawOrganicCliffRidge(
    map,
    [
      { x: 68, y: 92 },
      { x: 64, y: 112 },
      { x: 74, y: 132 }, // Three Gorges river & road corridor!
      { x: 72, y: 160 },
      { x: 70, y: 196 },
    ],
    3,
    true,
    53
  );
  // North Sichuan Wall (seals Hanzhong from Zitong -> ONLY passes = ด่านเจี้ยนเก๋อ & ด่านเจียเหมิง!)
  drawOrganicCliffRidge(
    map,
    [
      { x: 2, y: 112 },
      { x: 36, y: 112 }, // ด่านเจี้ยนเก๋อ (36, 112)
      { x: 52, y: 112 }, // ด่านเจียเหมิง (52, 112)
      { x: 68, y: 112 },
    ],
    3,
    false,
    59
  );
  // Inner Sichuan Ridge 1 (seals Zitong from Chengdu -> ONLY pass = ด่านฝูสุ่ย!)
  drawOrganicCliffRidge(
    map,
    [
      { x: 2, y: 129 },
      { x: 36, y: 129 }, // ด่านฝูสุ่ย (36, 129)
      { x: 74, y: 129 },
    ],
    3,
    false,
    61
  );
  // Inner Sichuan Ridge 2 (final defense before Chengdu -> ONLY pass = ด่านเหมียนจู๋!)
  drawOrganicCliffRidge(
    map,
    [
      { x: 2, y: 136 },
      { x: 34, y: 136 }, // ด่านเหมียนจู๋ (34, 136)
      { x: 48, y: 136 },
      { x: 48, y: 160 }, // Connects down to Nanman wall so Jiangzhou approaches Chengdu via South corridor!
    ],
    2,
    true,
    67
  );

  // 3E. Dabie Mountains (เทือกเขาต้าเปี๋ย — curved barrier north of Lujiang)
  drawOrganicCliffRidge(
    map,
    [
      { x: 124, y: 106 },
      { x: 134, y: 104 },
      { x: 148, y: 106 },
    ],
    2,
    true,
    71
  );

  // 3F. Nanman Hengduan Wall (เทือกเขาเหิงต้วน — seals Jianning/Yunnan from Sichuan)
  drawOrganicCliffRidge(
    map,
    [
      { x: 2, y: 160 },
      { x: 36, y: 160 },
      { x: 72, y: 160 },
    ],
    3,
    false,
    79
  );

  // 3G. Nanling Mountains (เทือกเขาหนานหลิ่ง — seals Jiaozhi from Southern Jingzhou!)
  drawOrganicCliffRidge(
    map,
    [
      { x: 70, y: 172 },
      { x: 104, y: 172 },
      { x: 156, y: 172 },
    ],
    3,
    false,
    83
  );

  // 3H. Qilian / Hexi Foothills (scenic northwest ridge framing Wuwei & Tianshui)
  drawOrganicCliffRidge(
    map,
    [
      { x: 2, y: 60 },
      { x: 22, y: 62 },
    ],
    2,
    true,
    89
  );

  // =========================================================================
  // PASS 4: Carve EXACT 1-Hex Chokepoint Corridors through ALL 10 Canonical RTK11 Gates!
  // =========================================================================
  // 1. ด่านหู (104,40): Jinyang (90,34) <-> Ye (118,42)
  carveExactCorridor(map, { x: 90, y: 34 }, { x: 104, y: 40 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 104, y: 40 }, { x: 118, y: 42 }, TerrainId.Road, 0, { mountainInCliff: true });

  // 2-4. ด่านถงกวน (76,76) <-> ด่านหานกู่ (86,76) <-> ลั่วหยาง (96,76) <-> ด่านหู่เหลา (108,76) <-> เฉินหลิว (122,72)
  carveExactCorridor(map, { x: 60, y: 76 }, { x: 76, y: 76 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 76, y: 76 }, { x: 86, y: 76 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 86, y: 76 }, { x: 96, y: 76 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 96, y: 76 }, { x: 108, y: 76 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 108, y: 76 }, { x: 122, y: 72 }, TerrainId.Road, 0, { mountainInCliff: true });

  // 5. ด่านอู่กวน (88,92): Luoyang (96,76) <-> Wan (96,102)
  carveExactCorridor(map, { x: 96, y: 76 }, { x: 88, y: 92 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 88, y: 92 }, { x: 96, y: 102 }, TerrainId.Road, 0, { mountainInCliff: true });

  // 6. ด่านหยางผิง (44,92): Tianshui (32,76) & Chang'an (60,76) <-> Hanzhong (44,102)
  carveExactCorridor(map, { x: 32, y: 76 }, { x: 44, y: 92 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 60, y: 76 }, { x: 44, y: 92 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 44, y: 92 }, { x: 44, y: 102 }, TerrainId.Road, 0, { mountainInCliff: true });

  // 7-8. ด่านเจี้ยนเก๋อ (36,112) & ด่านเจียเหมิง (52,112): Perpendicular straight passes through cliff wall!
  carveExactCorridor(map, { x: 44, y: 102 }, { x: 36, y: 108 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 36, y: 108 }, { x: 36, y: 112 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 36, y: 112 }, { x: 36, y: 116 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 36, y: 116 }, { x: 42, y: 122 }, TerrainId.Road, 0, { mountainInCliff: true });

  carveExactCorridor(map, { x: 44, y: 102 }, { x: 52, y: 108 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 52, y: 108 }, { x: 52, y: 112 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 52, y: 112 }, { x: 52, y: 116 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 52, y: 116 }, { x: 42, y: 122 }, TerrainId.Road, 0, { mountainInCliff: true });

  // 9-10. ด่านฝูสุ่ย (36,129) <-> ด่านเหมียนจู๋ (34,136) <-> เฉิงตู (32,144) (Perpendicular straight passes!)
  carveExactCorridor(map, { x: 42, y: 122 }, { x: 36, y: 125 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 36, y: 125 }, { x: 36, y: 129 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 36, y: 129 }, { x: 36, y: 132 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 36, y: 132 }, { x: 34, y: 133 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 34, y: 133 }, { x: 34, y: 136 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 34, y: 136 }, { x: 34, y: 140 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 34, y: 140 }, { x: 32, y: 144 }, TerrainId.Road, 0, { mountainInCliff: true });

  // Sichuan Internal & Three Gorges Corridor (Chengdu -> Jiangzhou -> Yong'an -> Jiangling)
  carveExactCorridor(map, { x: 32, y: 144 }, { x: 52, y: 146 }, TerrainId.Road, 0, { bridgeOverWater: true, mountainInCliff: true });
  carveExactCorridor(map, { x: 52, y: 146 }, { x: 66, y: 136 }, TerrainId.Road, 0, { bridgeOverWater: true });
  carveExactCorridor(map, { x: 66, y: 136 }, { x: 74, y: 132 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 74, y: 132 }, { x: 88, y: 132 }, TerrainId.Road, 0, { mountainInCliff: true });

  // Han River Mountain Valley Corridor (Hanzhong -> Shangyong -> Wan & Xiangyang!)
  carveExactCorridor(map, { x: 44, y: 102 }, { x: 76, y: 104 }, TerrainId.Road, 0, { bridgeOverWater: true, mountainInCliff: true });
  carveExactCorridor(map, { x: 76, y: 104 }, { x: 96, y: 102 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 76, y: 104 }, { x: 96, y: 116 }, TerrainId.Road, 0, { bridgeOverWater: true });

  // Nanman & Jiaozhi Mountain Corridors
  carveExactCorridor(map, { x: 32, y: 144 }, { x: 36, y: 174 }, TerrainId.Road, 0, { bridgeOverWater: true, mountainInCliff: true });
  carveExactCorridor(map, { x: 36, y: 174 }, { x: 18, y: 180 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 114, y: 162 }, { x: 104, y: 172 }, TerrainId.Road, 0, { mountainInCliff: true });
  carveExactCorridor(map, { x: 104, y: 172 }, { x: 96, y: 184 }, TerrainId.Road, 0, { mountainInCliff: true });

  // =========================================================================
  // PASS 5: Regional Imperial Highways (strictly inside each natural basin!)
  // =========================================================================
  // Northwest (Wuwei -> Anding -> Tianshui -> Chang'an)
  carveExactCorridor(map, { x: 20, y: 42 }, { x: 40, y: 56 }, TerrainId.Road, 0, { bridgeOverWater: true });
  carveExactCorridor(map, { x: 40, y: 56 }, { x: 32, y: 76 }, TerrainId.Road, 0, { bridgeOverWater: true });
  carveExactCorridor(map, { x: 40, y: 56 }, { x: 60, y: 76 }, TerrainId.Road, 0, { bridgeOverWater: true });
  carveExactCorridor(map, { x: 32, y: 76 }, { x: 60, y: 76 }, TerrainId.Road, 0);

  // North / Hebei / Youzhou / Liaodong
  carveExactCorridor(map, { x: 118, y: 42 }, { x: 134, y: 30 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 118, y: 42 }, { x: 136, y: 44 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 134, y: 30 }, { x: 136, y: 44 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 134, y: 30 }, { x: 124, y: 18 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 124, y: 18 }, { x: 144, y: 18 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 144, y: 18 }, { x: 170, y: 14 }, TerrainId.Road, 0);
  carveExactCorridor(map, { x: 118, y: 42 }, { x: 120, y: 58 }, TerrainId.Road, 0); // Ye -> Liyang Port
  carveExactCorridor(map, { x: 136, y: 44 }, { x: 142, y: 47 }, TerrainId.Road, 0); // Pingyuan -> Linji Port
  carveExactCorridor(map, { x: 144, y: 18 }, { x: 148, y: 24 }, TerrainId.Road, 0); // Beiping -> Anping Port

  // Central Plains & Shandong & Xu & Huainan
  carveExactCorridor(map, { x: 116, y: 65 }, { x: 122, y: 72 }, TerrainId.Road, 0); // Guandu Port -> Chenliu
  carveExactCorridor(map, { x: 122, y: 72 }, { x: 136, y: 64 }, TerrainId.Road, 0); // Chenliu -> Puyang
  carveExactCorridor(map, { x: 136, y: 64 }, { x: 166, y: 56 }, TerrainId.Road, 0); // Puyang -> Beihai (Shandong!)
  carveExactCorridor(map, { x: 136, y: 64 }, { x: 142, y: 76 }, TerrainId.Road, 0); // Puyang -> Xiaopei
  carveExactCorridor(map, { x: 166, y: 56 }, { x: 156, y: 78 }, TerrainId.Road, 0); // Beihai -> Xiapi
  carveExactCorridor(map, { x: 142, y: 76 }, { x: 156, y: 78 }, TerrainId.Road, 0); // Xiaopei -> Xiapi
  carveExactCorridor(map, { x: 122, y: 72 }, { x: 118, y: 84 }, TerrainId.Road, 0); // Chenliu -> Xuchang
  carveExactCorridor(map, { x: 118, y: 84 }, { x: 124, y: 96 }, TerrainId.Road, 0, { bridgeOverWater: true }); // Xuchang -> Runan
  carveExactCorridor(map, { x: 124, y: 96 }, { x: 142, y: 96 }, TerrainId.Road, 0); // Runan -> Shouchun
  carveExactCorridor(map, { x: 142, y: 96 }, { x: 156, y: 78 }, TerrainId.Road, 0, { bridgeOverWater: true }); // Shouchun -> Xiapi
  carveExactCorridor(map, { x: 142, y: 96 }, { x: 138, y: 112 }, TerrainId.Road, 0, { mountainInCliff: true }); // Shouchun -> Lujiang (Dabie pass!)
  carveExactCorridor(map, { x: 138, y: 112 }, { x: 158, y: 111 }, TerrainId.Road, 0); // Lujiang -> Jiangdu Port
  carveExactCorridor(map, { x: 118, y: 84 }, { x: 108, y: 104 }, TerrainId.Road, 0); // Xuchang -> Xinye
  carveExactCorridor(map, { x: 96, y: 102 }, { x: 108, y: 104 }, TerrainId.Road, 0); // Wan -> Xinye
  carveExactCorridor(map, { x: 96, y: 102 }, { x: 96, y: 116 }, TerrainId.Road, 0, { bridgeOverWater: true }); // Wan -> Xiangyang
  carveExactCorridor(map, { x: 108, y: 104 }, { x: 118, y: 130 }, TerrainId.Road, 0, { bridgeOverWater: true }); // Xinye -> Jiangxia

  // Jingzhou South (around Dongting Lake) & Jiangdong (around Poyang & Taihu Lakes!)
  carveExactCorridor(map, { x: 96, y: 116 }, { x: 88, y: 132 }, TerrainId.Road, 0); // Xiangyang -> Jiangling
  carveExactCorridor(map, { x: 88, y: 132 }, { x: 84, y: 148 }, TerrainId.Road, 0, { bridgeOverWater: true }); // Jiangling -> Wuling
  carveExactCorridor(map, { x: 84, y: 148 }, { x: 90, y: 162 }, TerrainId.Road, 0); // Wuling -> Lingling
  carveExactCorridor(map, { x: 90, y: 162 }, { x: 114, y: 162 }, TerrainId.Road, 0, { bridgeOverWater: true }); // Lingling -> Guiyang
  carveExactCorridor(map, { x: 110, y: 148 }, { x: 114, y: 162 }, TerrainId.Road, 0); // Changsha -> Guiyang
  carveExactCorridor(map, { x: 118, y: 130 }, { x: 110, y: 148 }, TerrainId.Road, 0, { bridgeOverWater: true }); // Jiangxia -> Changsha
  carveExactCorridor(map, { x: 118, y: 130 }, { x: 134, y: 132 }, TerrainId.Road, 0, { bridgeOverWater: true }); // Jiangxia -> Chaisang
  carveExactCorridor(map, { x: 134, y: 132 }, { x: 154, y: 122 }, TerrainId.Road, 0, { bridgeOverWater: true }); // Chaisang -> Jianye
  carveExactCorridor(map, { x: 154, y: 122 }, { x: 170, y: 128 }, TerrainId.Road, 0, { bridgeOverWater: true }); // Jianye -> Wu
  carveExactCorridor(map, { x: 170, y: 128 }, { x: 162, y: 146 }, TerrainId.Road, 0, { bridgeOverWater: true }); // Wu -> Kuaiji (across Hangzhou Bay!)

  // Explicit Sandy Landing Beaches along Yellow River, Yangtze & Great Lakes
  placeLandingBeach(map, { x: 40, y: 45 }); // Western Yellow River South Landing
  placeLandingBeach(map, { x: 122, y: 65 }); // Guandu South Bank Landing
  placeLandingBeach(map, { x: 138, y: 116 }); // Lujiang North Yangtze Landing
  placeLandingBeach(map, { x: 106, y: 144 }); // Dongting East Bank Landing (near Changsha)
  placeLandingBeach(map, { x: 142, y: 136 }); // Poyang East Bank Landing

  // Add subtle scenic forest clusters in Shandong & Jingzhou hills (without blocking roads!)
  paintHexDisk(map, { x: 154, y: 62 }, 3, TerrainId.Forest, 1, (t) => t.terrain === TerrainId.Grass);
  paintHexDisk(map, { x: 102, y: 122 }, 2, TerrainId.Forest, 1, (t) => t.terrain === TerrainId.Grass);

  // =========================================================================
  // PASS 6: Clear City Aprons (NEVER Gates!), Connect All 22 Ports, Assign Tiered DevSlots & Areas!
  // =========================================================================
  const tplById = new Map(MASTER_CHINA_BASE_TEMPLATES.map((tpl) => [tpl.id, tpl]));
  for (const b of bases) {
    if (b.type === 'city') {
      clearCityApron(map, b);
    } else if (b.type === 'port') {
      ensurePortConnectivity(map, b.pos);
    }
  }
  for (const b of bases) {
    if (b.type === 'city') {
      const desired = tplById.get(b.id)?.devSlotTarget ?? 10;
      assignAuthenticCityDevSlots(map, b, bases, desired);
    }
  }

  assignBaseAreas(map, bases);
  return map;
}
