import { AptitudeRank, Person, Personality, SkillId } from '@san11/core';

interface Officer194Seed {
  id: number;
  name: string;
  en: string;
  forceId: number | null;
  baseId: number;
  stats: [number, number, number, number, number]; // lead, war, int, pol, cha
  apt: [AptitudeRank, AptitudeRank, AptitudeRank, AptitudeRank, AptitudeRank, AptitudeRank]; // spear, halberd, bow, cav, siege, navy
  aff: number;
  skill: SkillId;
  cap?: number;
  pers?: Personality;
  sworn?: number;
  spouse?: number;
  liked?: number[];
  hated?: number[];
  bio: string;
}

const SEEDS_194: Officer194Seed[] = [
  // =========================================================================
  // FORCE 1: อ้วนเสี้ยว (เงียบกุ๋น=6, ผิงหยวน=7, หนานผี=8) — 14 นาย
  // =========================================================================
  { id: 1001, name: 'อ้วนเสี้ยว', en: 'Yuan Shao', forceId: 1, baseId: 6, stats: [81, 69, 71, 74, 88], apt: ['A', 'A', 'A', 'A', 'B', 'C'], aff: 101, skill: 'fame', cap: 15000, pers: 'reckless', hated: [1041], bio: 'ประมุขตระกูลอ้วนสี่ชั่วอายุคน มหาอำนาจอันดับหนึ่งแห่งเหอเป่ย' },
  { id: 1002, name: 'งันเหลียง', en: 'Yan Liang', forceId: 1, baseId: 6, stats: [83, 94, 42, 32, 62], apt: ['A', 'S', 'B', 'A', 'C', 'C'], aff: 101, skill: 'braveGeneral', cap: 12000, pers: 'reckless', liked: [1003], bio: 'ยอดขุนพลอันดับหนึ่งแห่งเหอเป่ย พละกำลังมหาศาล' },
  { id: 1003, name: 'บุนทิว', en: 'Wen Chou', forceId: 1, baseId: 8, stats: [82, 93, 35, 29, 60], apt: ['A', 'A', 'B', 'S', 'C', 'C'], aff: 101, skill: 'braveGeneral', cap: 12000, pers: 'reckless', liked: [1002], bio: 'คู่หูงันเหลียง ยอดแม่ทัพม้าศึกแห่งเหอเป่ย' },
  { id: 1004, name: 'เตียวคับ', en: 'Zhang He', forceId: 1, baseId: 6, stats: [89, 89, 70, 58, 71], apt: ['S', 'A', 'A', 'A', 'B', 'C'], aff: 30, skill: 'march', cap: 12000, pers: 'calm', bio: 'แม่ทัพยอดฝีมือผู้รอบคอบ ชำนาญทั้งหอกและกลยุทธ์สนามรบ' },
  { id: 1005, name: 'เกาลำ', en: 'Gao Lan', forceId: 1, baseId: 7, stats: [80, 82, 63, 52, 65], apt: ['A', 'A', 'B', 'B', 'C', 'C'], aff: 98, skill: 'sweep', cap: 10000, bio: 'หนึ่งในสี่เสาหลักแห่งเหอเป่ย' },
  { id: 1006, name: 'ชุนอวี๋ฉง', en: 'Chunyu Qiong', forceId: 1, baseId: 7, stats: [74, 77, 52, 46, 55], apt: ['B', 'A', 'B', 'B', 'C', 'C'], aff: 101, skill: 'none', cap: 9000, bio: 'แม่ทัพอาวุโสแห่งเหอเป่ย' },
  { id: 1007, name: 'เทียนเฟิง', en: 'Tian Feng', forceId: 1, baseId: 6, stats: [72, 31, 93, 87, 74], apt: ['B', 'B', 'B', 'C', 'B', 'C'], aff: 102, skill: 'deepPlot', cap: 10000, pers: 'calm', bio: 'ยอดกุนซือตรงไปตรงมาแห่งเหอเป่ย ผู้วางแผนเฉียบคม' },
  { id: 1008, name: 'จูโซ่ว', en: 'Ju Shou', forceId: 1, baseId: 6, stats: [78, 42, 92, 85, 78], apt: ['B', 'B', 'A', 'B', 'B', 'C'], aff: 101, skill: 'virtualReality', cap: 10000, pers: 'calm', bio: 'กุนซือเอกผู้ทัดทานและวางยุทธศาสตร์ระยะยาวให้อ้วนเสี้ยว' },
  { id: 1009, name: 'เซิ่นเพ่ย', en: 'Shen Pei', forceId: 1, baseId: 8, stats: [82, 74, 83, 82, 76], apt: ['A', 'A', 'A', 'B', 'A', 'C'], aff: 101, skill: 'ironWall', cap: 11000, pers: 'bold', bio: 'ขุนนางภักดีผู้เชี่ยวชาญการตั้งรับเมือง' },
  { id: 1010, name: 'กัวถู', en: 'Guo Tu', forceId: 1, baseId: 7, stats: [58, 35, 81, 76, 52], apt: ['C', 'C', 'B', 'C', 'B', 'C'], aff: 100, skill: 'none', cap: 8000, bio: 'กุนซือฝ่ายบุกของตระกูลอ้วน' },
  { id: 1011, name: 'สวีโยว', en: 'Xu You', forceId: 1, baseId: 8, stats: [54, 33, 85, 74, 48], apt: ['C', 'C', 'B', 'C', 'C', 'C'], aff: 90, skill: 'none', cap: 8000, bio: 'กุนซือเจ้าเล่ห์ผู้รู้ความลับทางทหารของอ้วนเสี้ยว' },
  { id: 1012, name: 'อ้วนถำ', en: 'Yuan Tan', forceId: 1, baseId: 7, stats: [75, 74, 58, 56, 68], apt: ['B', 'A', 'B', 'B', 'C', 'C'], aff: 102, skill: 'none', cap: 10000, bio: 'บุตรชายคนโตของอ้วนเสี้ยว ประจำการที่ผิงหยวน' },
  { id: 1013, name: 'อ้วนซี', en: 'Yuan Xi', forceId: 1, baseId: 8, stats: [70, 62, 66, 70, 74], apt: ['B', 'B', 'B', 'B', 'C', 'C'], aff: 101, skill: 'none', cap: 9000, bio: 'บุตรชายคนรองของอ้วนเสี้ยว ประจำการที่หนานผี' },
  { id: 1014, name: 'อ้วนซง', en: 'Yuan Shang', forceId: 1, baseId: 6, stats: [74, 72, 65, 64, 75], apt: ['B', 'B', 'A', 'B', 'C', 'C'], aff: 101, skill: 'none', cap: 9000, bio: 'บุตรชายคนเล็กของอ้วนเสี้ยว ผู้เป็นทายาทคนโปรด' },

  // =========================================================================
  // FORCE 2: เล่าเปียว (ซงหยง=23, กังเหลง=24, กังแฮ=25) — 10 นาย
  // =========================================================================
  { id: 1021, name: 'เล่าเปียว', en: 'Liu Biao', forceId: 2, baseId: 23, stats: [73, 46, 75, 81, 86], apt: ['B', 'B', 'B', 'C', 'B', 'A'], aff: 70, skill: 'benevolence', cap: 13000, pers: 'calm', bio: 'เจ้ามณฑลเกงจิ๋วผู้รักสงบ แหล่งพักพิงของนักปราชญ์ทั่วหล้า' },
  { id: 1022, name: 'ฮองตง', en: 'Huang Zhong', forceId: 2, baseId: 24, stats: [86, 93, 60, 52, 75], apt: ['A', 'A', 'S', 'A', 'B', 'B'], aff: 75, skill: 'bowGod', cap: 12000, pers: 'bold', bio: 'ขุนพลเฒ่าเทพเกาทัณฑ์ ยิงธนูไม่เคยพลาดเป้า!' },
  { id: 1023, name: 'บุนเพ่ง', en: 'Wen Pin', forceId: 2, baseId: 23, stats: [84, 83, 64, 58, 72], apt: ['A', 'S', 'B', 'B', 'B', 'A'], aff: 68, skill: 'ironWall', cap: 11000, pers: 'calm', bio: 'ยอดขุนพลแนวหน้าผู้ภักดีแห่งเกงจิ๋ว' },
  { id: 1024, name: 'ชัวมอ', en: 'Cai Mao', forceId: 2, baseId: 23, stats: [76, 68, 70, 72, 58], apt: ['B', 'B', 'B', 'C', 'B', 'S'], aff: 65, skill: 'fleet', cap: 11000, bio: 'แม่ทัพใหญ่กองทัพเรือเกงจิ๋ว' },
  { id: 1025, name: 'หวงจู่', en: 'Huang Zu', forceId: 2, baseId: 25, stats: [75, 76, 56, 48, 52], apt: ['B', 'B', 'A', 'C', 'B', 'A'], aff: 69, skill: 'sweep', cap: 10000, hated: [1091], bio: 'เจ้าเมืองกังแฮ คู่อาฆาตสังหารซุนเกี๋ยนบิดาของซุนเซ็ก' },
  { id: 1026, name: 'เก๊งเหลียง', en: 'Kuai Liang', forceId: 2, baseId: 23, stats: [66, 30, 88, 86, 80], apt: ['C', 'C', 'B', 'C', 'B', 'B'], aff: 70, skill: 'deepPlot', cap: 9000, pers: 'calm', bio: 'กุนซือผู้ช่วยเล่าเปียวสยบมณฑลเกงจิ๋ว' },
  { id: 1027, name: 'เก๊งอวด', en: 'Kuai Yue', forceId: 2, baseId: 24, stats: [62, 32, 85, 84, 78], apt: ['C', 'C', 'B', 'C', 'B', 'B'], aff: 70, skill: 'craft', cap: 9000, bio: 'ที่ปรึกษาการเมืองและเสบียงแห่งเกงจิ๋ว' },
  { id: 1028, name: 'อี้จี๋', en: 'Yi Ji', forceId: 2, baseId: 24, stats: [48, 28, 82, 85, 84], apt: ['C', 'C', 'C', 'C', 'C', 'B'], aff: 75, skill: 'wealth', cap: 8000, bio: 'ขุนนางผู้เปี่ยมเมตตาและชำนาญการทูต' },
  { id: 1029, name: 'เล่ากี๋', en: 'Liu Qi', forceId: 2, baseId: 25, stats: [64, 40, 68, 72, 78], apt: ['C', 'C', 'B', 'C', 'C', 'B'], aff: 73, skill: 'none', cap: 9000, bio: 'บุตรชายคนโตของเล่าเปียว ประจำการที่กังแฮ' },
  { id: 1030, name: 'จางอวิ่น', en: 'Zhang Yun', forceId: 2, baseId: 25, stats: [72, 70, 60, 56, 55], apt: ['B', 'B', 'B', 'C', 'C', 'A'], aff: 66, skill: 'fleet', cap: 9000, bio: 'รองแม่ทัพเรือเกงจิ๋ว' },

  // =========================================================================
  // FORCE 3: เล่าเจี้ยง (เฉิงตู=37, จื่อถง=36, เจียงโจว=38) — 9 นาย
  // =========================================================================
  { id: 1031, name: 'เล่าเจี้ยง', en: 'Liu Zhang', forceId: 3, baseId: 37, stats: [58, 34, 62, 71, 76], apt: ['C', 'C', 'B', 'C', 'C', 'C'], aff: 82, skill: 'benevolence', cap: 12000, pers: 'timid', bio: 'เจ้ามณฑลเสฉวนผู้รักความสงบ ครอบครองแดนสวรรค์หลังด่านเจี้ยนเก๋อ' },
  { id: 1032, name: 'จางเหริน', en: 'Zhang Ren', forceId: 3, baseId: 36, stats: [86, 85, 76, 62, 78], apt: ['A', 'S', 'A', 'B', 'B', 'C'], aff: 82, skill: 'halberdGod', cap: 12000, pers: 'calm', bio: 'ยอดแม่ทัพอันดับหนึ่งแห่งเสฉวน ซื่อสัตย์และเชี่ยวชาญการตั้งซุ่ม' },
  { id: 1033, name: 'เงียมหงัน', en: 'Yan Yan', forceId: 3, baseId: 38, stats: [82, 84, 68, 60, 77], apt: ['A', 'A', 'S', 'B', 'B', 'B'], aff: 81, skill: 'bowGod', cap: 11000, pers: 'bold', bio: 'ขุนพลเฒ่าผู้กล้าหาญแห่งเมืองเจียงโจว' },
  { id: 1034, name: 'ฝ่าเจิ้ง', en: 'Fa Zheng', forceId: 3, baseId: 37, stats: [74, 48, 94, 80, 62], apt: ['B', 'B', 'A', 'C', 'A', 'C'], aff: 76, skill: 'deepPlot', cap: 10000, pers: 'bold', bio: 'ยอดกุนซือจอมวางแผนแห่งเสฉวน สติปัญญาเฉียบแหลมดุจกุยแก' },
  { id: 1035, name: 'อู๋อี้', en: 'Wu Yi', forceId: 3, baseId: 37, stats: [79, 76, 66, 64, 72], apt: ['A', 'A', 'B', 'B', 'C', 'C'], aff: 80, skill: 'march', cap: 10000, bio: 'แม่ทัพใหญ่สายตระกูลอู๋แห่งเสฉวน' },
  { id: 1036, name: 'เหลยถง', en: 'Lei Tong', forceId: 3, baseId: 36, stats: [75, 79, 54, 48, 60], apt: ['A', 'B', 'B', 'B', 'C', 'C'], aff: 82, skill: 'none', cap: 9000, bio: 'แม่ทัพหน้าแห่งด่านเจี้ยนเก๋อและจื่อถง' },
  { id: 1037, name: 'อู๋หลาน', en: 'Wu Lan', forceId: 3, baseId: 38, stats: [74, 78, 52, 46, 58], apt: ['A', 'B', 'B', 'B', 'C', 'C'], aff: 82, skill: 'none', cap: 9000, bio: 'ขุนพลคู่หูเหลยถงแห่งเสฉวน' },
  { id: 1038, name: 'หวงฉวน', en: 'Huang Quan', forceId: 3, baseId: 37, stats: [76, 54, 84, 83, 76], apt: ['B', 'B', 'A', 'C', 'B', 'C'], aff: 81, skill: 'craft', cap: 9000, bio: 'ขุนนางและกุนซือผู้ภักดีแห่งเสฉวน' },
  { id: 1039, name: 'จางซง', en: 'Zhang Song', forceId: 3, baseId: 37, stats: [42, 22, 87, 84, 65], apt: ['C', 'C', 'C', 'C', 'C', 'C'], aff: 75, skill: 'none', cap: 8000, bio: 'นักปราชญ์ผู้จำแผนที่ภูมิประเทศเสฉวนได้ทุกตารางนิ้ว' },

  // =========================================================================
  // FORCE 4: อ้วนสุด (โซ่วชุน=20, หรู่หนาน=19) — 8 นาย
  // =========================================================================
  { id: 1041, name: 'อ้วนสุด', en: 'Yuan Shu', forceId: 4, baseId: 20, stats: [66, 62, 65, 62, 64], apt: ['B', 'B', 'B', 'B', 'B', 'B'], aff: 112, skill: 'wealth', cap: 13000, pers: 'reckless', hated: [1001], bio: 'ขุนศึกผู้ครอบครองตราหยกแผ่นดิน ณ โซ่วชุน มั่งคั่งและทะเยอทะยาน' },
  { id: 1042, name: 'กิเหลง', en: 'Ji Ling', forceId: 4, baseId: 20, stats: [81, 84, 54, 48, 65], apt: ['A', 'S', 'B', 'A', 'C', 'C'], aff: 112, skill: 'sweep', cap: 11000, pers: 'bold', bio: 'ยอดขุนพลง้าวสามง่าม มือขวาอันดับหนึ่งของอ้วนสุด' },
  { id: 1043, name: 'เฉียวรุ่ย', en: 'Qiao Rui', forceId: 4, baseId: 19, stats: [74, 75, 58, 52, 60], apt: ['B', 'A', 'B', 'B', 'C', 'C'], aff: 112, skill: 'none', cap: 10000, bio: 'แม่ทัพใหญ่แนวหน้าประจำเมืองหรู่หนาน' },
  { id: 1044, name: 'จางซวิน', en: 'Zhang Xun', forceId: 4, baseId: 20, stats: [75, 73, 62, 56, 60], apt: ['B', 'A', 'B', 'B', 'B', 'C'], aff: 112, skill: 'none', cap: 10000, bio: 'ผู้บัญชาการกองทัพหลักแห่งหวยหนาน' },
  { id: 1045, name: 'เล่ยป๋อ', en: 'Lei Bo', forceId: 4, baseId: 19, stats: [71, 76, 48, 42, 54], apt: ['B', 'A', 'B', 'B', 'C', 'C'], aff: 113, skill: 'none', cap: 9000, bio: 'ขุนพลหวยหนานผู้เชี่ยวชาญการตีโฉบฉวย' },
  { id: 1046, name: 'เฉินหลาน', en: 'Chen Lan', forceId: 4, baseId: 19, stats: [70, 75, 49, 44, 55], apt: ['B', 'A', 'B', 'B', 'C', 'C'], aff: 113, skill: 'none', cap: 9000, bio: 'คู่หูเล่ยป๋อ ประจำการแนวหน้าหรู่หนาน' },
  { id: 1047, name: 'หยวนอิ้น', en: 'Yuan Yin', forceId: 4, baseId: 20, stats: [56, 42, 68, 76, 66], apt: ['C', 'C', 'B', 'C', 'C', 'C'], aff: 112, skill: 'transportMaster', cap: 8000, bio: 'ญาติสนิทผู้ดูแลคลังและเสบียงของอ้วนสุด' },
  { id: 1048, name: 'หยางหง', en: 'Yang Hong', forceId: 4, baseId: 20, stats: [54, 34, 78, 77, 65], apt: ['C', 'C', 'B', 'C', 'C', 'C'], aff: 112, skill: 'none', cap: 8000, bio: 'เสนาธิการใหญ่แห่งโซ่วชุน' },

  // =========================================================================
  // FORCE 5: กองซุนจ้าน (ปักเป๋ง=10, จี้=9) — 6 นาย
  // =========================================================================
  { id: 1051, name: 'กองซุนจ้าน', en: 'Gongsun Zan', forceId: 5, baseId: 10, stats: [85, 83, 66, 56, 77], apt: ['B', 'B', 'A', 'S', 'C', 'C'], aff: 58, skill: 'whiteHorse', cap: 13000, pers: 'bold', hated: [1001], bio: 'แม่ทัพม้าขาวแห่งแดนเหนือ ยอดนักรบธนูบนหลังม้า!' },
  { id: 1052, name: 'จูล่ง', en: 'Zhao Yun', forceId: 5, baseId: 10, stats: [91, 96, 76, 65, 81], apt: ['S', 'A', 'A', 'S', 'B', 'B'], aff: 75, skill: 'insight', cap: 12000, pers: 'calm', liked: [1111], bio: 'สุภาพบุรุษหอกเงินแห่งฉางซาน ต้านทานทุกกลอุบาย 100%!' },
  { id: 1053, name: 'กวนจิ้ง', en: 'Guan Jing', forceId: 5, baseId: 10, stats: [60, 44, 76, 74, 62], apt: ['C', 'C', 'B', 'B', 'C', 'C'], aff: 58, skill: 'none', cap: 8000, bio: 'กุนซือประจำกองทัพม้าขาว' },
  { id: 1054, name: 'เถียนไข่', en: 'Tian Kai', forceId: 5, baseId: 9, stats: [75, 72, 62, 58, 66], apt: ['B', 'B', 'B', 'A', 'C', 'C'], aff: 58, skill: 'march', cap: 10000, bio: 'แม่ทัพม้าศึกประจำเมืองจี้' },
  { id: 1055, name: 'เหยียนกัง', en: 'Yan Gang', forceId: 5, baseId: 9, stats: [77, 79, 50, 44, 58], apt: ['B', 'B', 'A', 'A', 'C', 'C'], aff: 58, skill: 'whiteHorse', cap: 10000, bio: 'ผู้บัญชาการกองม้าขาวแนวหน้า' },
  { id: 1056, name: 'กองซุนฟ่าน', en: 'Gongsun Fan', forceId: 5, baseId: 9, stats: [72, 70, 58, 56, 64], apt: ['B', 'B', 'B', 'A', 'C', 'C'], aff: 58, skill: 'none', cap: 9000, bio: 'ญาติสนิทและแม่ทัพของกองซุนจ้าน' },

  // =========================================================================
  // FORCE 6: ลิฉุย (ฉางอาน=4, อันติ้ง=2) — 8 นาย
  // =========================================================================
  { id: 1061, name: 'ลิฉุย', en: 'Li Jue', forceId: 6, baseId: 4, stats: [77, 78, 52, 34, 42], apt: ['B', 'A', 'B', 'A', 'C', 'C'], aff: 145, skill: 'sweep', cap: 12000, pers: 'reckless', bio: 'ขุนพลเก่าตั๋งโต๊ะผู้ยึดฉางอานและกุมองค์พระเจ้าเหี้ยนเต้' },
  { id: 1062, name: 'กุยกี', en: 'Guo Si', forceId: 6, baseId: 4, stats: [75, 77, 48, 32, 40], apt: ['B', 'A', 'B', 'A', 'C', 'C'], aff: 145, skill: 'none', cap: 11000, pers: 'reckless', bio: 'คู่หูลิฉุย แม่ทัพซีเหลียงสายตั๋งโต๊ะ' },
  { id: 1063, name: 'กาเซี่ยง', en: 'Jia Xu', forceId: 6, baseId: 4, stats: [86, 48, 97, 85, 62], apt: ['B', 'B', 'A', 'B', 'A', 'C'], aff: 25, skill: 'counterPlot', cap: 11000, pers: 'calm', bio: 'จอมกุนซือพิษผู้เอาตัวรอดได้ทุกยุค สะท้อนกลอุบายศัตรู!' },
  { id: 1064, name: 'เตียวสิ้ว', en: 'Zhang Xiu', forceId: 6, baseId: 2, stats: [83, 84, 68, 55, 70], apt: ['S', 'A', 'B', 'A', 'C', 'C'], aff: 142, skill: 'escape', cap: 11000, pers: 'bold', liked: [1063], bio: 'ราชันย์หอกเหนือ หลานจางจี้ประจำการที่อันติ้ง' },
  { id: 1065, name: 'จางจี้', en: 'Zhang Ji', forceId: 6, baseId: 2, stats: [76, 75, 62, 54, 60], apt: ['B', 'A', 'B', 'A', 'C', 'C'], aff: 144, skill: 'none', cap: 10000, bio: 'แม่ทัพอาวุโสฝ่ายซีเหลียง อาของเตียวสิ้ว' },
  { id: 1066, name: 'ฝานโฉว', en: 'Fan Chou', forceId: 6, baseId: 4, stats: [74, 76, 49, 40, 52], apt: ['B', 'B', 'B', 'A', 'C', 'C'], aff: 145, skill: 'none', cap: 10000, bio: 'หนึ่งในสี่ขุนพลผู้บุกยึดฉางอานคืนจากหวังอวิ๋น' },
  { id: 1067, name: 'หูเจิน', en: 'Hu Zhen', forceId: 6, baseId: 2, stats: [71, 74, 46, 38, 48], apt: ['B', 'B', 'B', 'A', 'C', 'C'], aff: 145, skill: 'none', cap: 9000, bio: 'แม่ทัพม้าศึกฝั่งตะวันตกของฉางอาน' },
  { id: 1068, name: 'หลี่ซู่', en: 'Li Su', forceId: 6, baseId: 4, stats: [66, 65, 72, 64, 58], apt: ['B', 'B', 'B', 'B', 'C', 'C'], aff: 144, skill: 'none', cap: 8500, bio: 'ขุนนางและทูตผู้เคยเกลี้ยกล่อมลิโป้' },

  // =========================================================================
  // FORCE 7: ม้าเท้ง (อู่เวย=1, เทียนสุ่ย=3) — 7 นาย
  // =========================================================================
  { id: 1071, name: 'ม้าเท้ง', en: 'Ma Teng', forceId: 7, baseId: 1, stats: [83, 81, 56, 60, 82], apt: ['A', 'A', 'B', 'S', 'C', 'C'], aff: 55, skill: 'breed', cap: 13000, pers: 'bold', bio: 'ขุนศึกใหญ่แห่งซีเหลียง ยอดนักเพาะพันธุ์ม้าศึกตะวันตก' },
  { id: 1072, name: 'ม้าเฉียว', en: 'Ma Chao', forceId: 7, baseId: 1, stats: [91, 97, 44, 26, 82], apt: ['A', 'A', 'B', 'S', 'C', 'C'], aff: 55, skill: 'cavGod', cap: 12000, pers: 'reckless', bio: 'เทพม้าศึกแห่งซีเหลียง ท่าไม้ตายม้าติดคริติคอล 100%!' },
  { id: 1073, name: 'บังเต๊ก', en: 'Pang De', forceId: 7, baseId: 3, stats: [86, 94, 65, 42, 70], apt: ['A', 'A', 'B', 'S', 'C', 'C'], aff: 55, skill: 'braveGeneral', cap: 11000, pers: 'bold', bio: 'ขุนพลโลงศพแห่งซีเหลียง ผู้ไม่เคยหวั่นเกรงความตาย' },
  { id: 1074, name: 'หันซุย', en: 'Han Sui', forceId: 7, baseId: 3, stats: [82, 71, 83, 74, 76], apt: ['B', 'B', 'A', 'A', 'B', 'C'], aff: 54, skill: 'virtualReality', cap: 11000, pers: 'calm', bio: 'พี่น้องร่วมสาบานม้าเท้ง ยอดนักการทหารแห่งซีเหลียง' },
  { id: 1075, name: 'ม้าต้าย', en: 'Ma Dai', forceId: 7, baseId: 1, stats: [81, 85, 62, 54, 72], apt: ['A', 'A', 'B', 'S', 'C', 'C'], aff: 56, skill: 'march', cap: 10000, bio: 'หลานชายม้าเท้ง แม่ทัพม้าเร็วผู้ซื่อสัตย์' },
  { id: 1076, name: 'ม้าเทียด', en: 'Ma Tie', forceId: 7, baseId: 1, stats: [72, 74, 52, 48, 64], apt: ['B', 'B', 'B', 'A', 'C', 'C'], aff: 55, skill: 'none', cap: 9000, bio: 'บุตรชายคนรองของม้าเท้ง' },
  { id: 1077, name: 'เฉิงอี๋', en: 'Cheng Yi', forceId: 7, baseId: 3, stats: [75, 78, 50, 44, 58], apt: ['B', 'B', 'B', 'A', 'C', 'C'], aff: 54, skill: 'none', cap: 9000, bio: 'หนึ่งในแปดขุนพลม้าศึกแห่งซีเหลียง' },

  // =========================================================================
  // FORCE 8: โจโฉ (เฉินหลิว=13) — 12 นาย
  // =========================================================================
  { id: 1081, name: 'โจโฉ', en: 'Cao Cao', forceId: 8, baseId: 13, stats: [96, 72, 91, 94, 96], apt: ['A', 'A', 'A', 'S', 'A', 'A'], aff: 25, skill: 'virtualReality', cap: 15000, pers: 'bold', hated: [1101], bio: 'วีรบุรุษยุคกลียุค ถูกหลิโป้ตลบหลังแต่ทีมกุนซือและขุนพลแกร่งที่สุดในแผ่นดิน!' },
  { id: 1082, name: 'แฮหัวตุ้น', en: 'Xiahou Dun', forceId: 8, baseId: 13, stats: [89, 90, 58, 70, 81], apt: ['S', 'A', 'B', 'S', 'B', 'C'], aff: 25, skill: 'braveGeneral', cap: 12000, pers: 'reckless', liked: [1081], bio: 'ขุนพลตาเดียวคู่ใจโจโฉ เฉียบขาดและดุดัน' },
  { id: 1083, name: 'แฮหัวเอี๋ยน', en: 'Xiahou Yuan', forceId: 8, baseId: 13, stats: [87, 91, 55, 52, 72], apt: ['A', 'A', 'S', 'S', 'B', 'C'], aff: 25, skill: 'march', cap: 12000, pers: 'reckless', liked: [1081], bio: 'แม่ทัพม้าสายฟ้าและเกาทัณฑ์แห่งวุยก๊ก' },
  { id: 1084, name: 'โจหยิน', en: 'Cao Ren', forceId: 8, baseId: 13, stats: [89, 86, 62, 58, 74], apt: ['A', 'S', 'A', 'A', 'A', 'B'], aff: 25, skill: 'ironWall', cap: 12000, pers: 'calm', liked: [1081], bio: 'กำแพงเหล็กแห่งตระกูลโจ ยอดแม่ทัพฝ่ายตั้งรับ' },
  { id: 1085, name: 'โจหอง', en: 'Cao Hong', forceId: 8, baseId: 13, stats: [80, 81, 52, 48, 62], apt: ['A', 'A', 'B', 'A', 'C', 'C'], aff: 25, skill: 'indomitable', cap: 10000, bio: 'ขุนพลผู้สละม้าศึกช่วยชีวิตโจโฉ' },
  { id: 1086, name: 'เตียนอุย', en: 'Dian Wei', forceId: 8, baseId: 13, stats: [78, 95, 35, 29, 58], apt: ['A', 'S', 'C', 'B', 'C', 'C'], aff: 25, skill: 'adamant', cap: 10000, pers: 'reckless', bio: 'องครักษ์เอกจอมพลังแห่งโจโฉ แข็งแกร่งดุจเหล็กกล้า!' },
  { id: 1087, name: 'อิกิ๋ม', en: 'Yu Jin', forceId: 8, baseId: 13, stats: [84, 78, 72, 65, 62], apt: ['A', 'A', 'A', 'B', 'B', 'C'], aff: 25, skill: 'ironWall', cap: 11000, pers: 'calm', bio: 'หนึ่งในห้าทหารเสือวุยก๊ก วินัยทัพเข้มงวด' },
  { id: 1088, name: 'งักจิ้น', en: 'Yue Jin', forceId: 8, baseId: 13, stats: [84, 84, 56, 52, 68], apt: ['S', 'A', 'B', 'B', 'A', 'C'], aff: 25, skill: 'sweep', cap: 10000, pers: 'bold', bio: 'ขุนพลแนวหน้าผู้ปีนกำแพงตีเมืองเป็นคนแรกเสมอ' },
  { id: 1089, name: 'ลิเตียน', en: 'Li Dian', forceId: 8, baseId: 13, stats: [79, 78, 76, 72, 74], apt: ['A', 'A', 'A', 'B', 'B', 'C'], aff: 25, skill: 'assist', cap: 10000, pers: 'calm', bio: 'แม่ทัพนักปราชญ์ผู้สุขุมรอบคอบ' },
  { id: 1090, name: 'ซุนฮก', en: 'Xun Yu', forceId: 8, baseId: 13, stats: [62, 14, 95, 98, 93], apt: ['C', 'C', 'B', 'C', 'B', 'C'], aff: 24, skill: 'fame', cap: 10000, pers: 'calm', bio: 'มหาเสนาบดีผู้วางรากฐานการปกครองและคัดเลือกยอดคนให้โจโฉ' },
  { id: 1080, name: 'ซุนฮิว', en: 'Xun You', forceId: 8, baseId: 13, stats: [73, 26, 94, 88, 78], apt: ['B', 'B', 'A', 'C', 'A', 'C'], aff: 25, skill: 'hundredOuts', cap: 10000, pers: 'calm', bio: 'ยอดกุนซือร้อยกลอุบาย ค่า Will อุบายเหลือเพียง 1!' },
  { id: 1079, name: 'เทียหยก', en: 'Cheng Yu', forceId: 8, baseId: 13, stats: [74, 49, 90, 79, 58], apt: ['B', 'B', 'A', 'C', 'B', 'C'], aff: 25, skill: 'deepPlot', cap: 9500, pers: 'bold', bio: 'กุนซือผู้เด็ดขาดและกล้าหาญแห่งวุยก๊ก' },

  // =========================================================================
  // FORCE 9: ซุนเซ็ก (ลู่เจียง=30) — 10 นาย
  // =========================================================================
  { id: 1091, name: 'ซุนเซ็ก', en: 'Sun Ce', forceId: 9, baseId: 30, stats: [92, 92, 69, 70, 92], apt: ['S', 'A', 'A', 'S', 'B', 'A'], aff: 125, skill: 'braveGeneral', cap: 13000, pers: 'reckless', sworn: 2, spouse: 1099, hated: [1025], bio: 'ปาอ๋องน้อยแห่งกังตั๋ง ยืมทหารอ้วนสุดตั้งหลักที่ลู่เจียง เตรียมข้ามแยงซีพิชิตกังตั๋ง!' },
  { id: 1092, name: 'จิวยี่', en: 'Zhou Yu', forceId: 9, baseId: 30, stats: [97, 71, 96, 86, 93], apt: ['A', 'A', 'S', 'B', 'A', 'S'], aff: 125, skill: 'fireGod', cap: 13000, pers: 'calm', sworn: 2, spouse: 1100, bio: 'มหาแม่ทัพเทพอัคคีแห่งง่อก๊ก สหายร่วมสาบานซุนเซ็ก (ไฟ 100% + แรง x2!)' },
  { id: 1093, name: 'เทียเภา', en: 'Cheng Pu', forceId: 9, baseId: 30, stats: [84, 79, 78, 74, 81], apt: ['S', 'A', 'A', 'B', 'B', 'S'], aff: 125, skill: 'ironWall', cap: 11000, pers: 'calm', bio: 'ขุนพลอาวุโสสามแผ่นดินตระกูลซุน' },
  { id: 1094, name: 'อุยกาย', en: 'Huang Gai', forceId: 9, baseId: 30, stats: [81, 83, 65, 62, 74], apt: ['A', 'A', 'B', 'B', 'B', 'S'], aff: 125, skill: 'fireGod', cap: 10500, pers: 'bold', bio: 'แม่ทัพเรืออาวุโสผู้เชี่ยวชาญการโจมตีด้วยไฟ' },
  { id: 1095, name: 'ฮันต๋ง', en: 'Han Dang', forceId: 9, baseId: 30, stats: [81, 82, 60, 56, 70], apt: ['A', 'A', 'A', 'B', 'C', 'S'], aff: 125, skill: 'fleet', cap: 10000, bio: 'ยอดขุนพลทัพเรือคู่บุญตระกูลซุน' },
  { id: 1096, name: 'จิวท่าย', en: 'Zhou Tai', forceId: 9, baseId: 30, stats: [82, 91, 48, 38, 62], apt: ['A', 'S', 'B', 'B', 'C', 'S'], aff: 125, skill: 'indomitable', cap: 10500, pers: 'bold', bio: 'ยอดองครักษ์ผู้กล้าแกร่งดุจเหล็กไหลแห่งกังตั๋ง' },
  { id: 1097, name: 'เตียวเจียว', en: 'Zhang Zhao', forceId: 9, baseId: 30, stats: [55, 22, 84, 97, 82], apt: ['C', 'C', 'B', 'C', 'C', 'B'], aff: 125, skill: 'benevolence', cap: 9000, pers: 'calm', bio: 'มหาปราชญ์ด้านการปกครองแห่งกังตั๋ง "งานในถามเตียวเจียว"' },
  { id: 1098, name: 'เตียวหง', en: 'Zhang Hong', forceId: 9, baseId: 30, stats: [52, 24, 86, 94, 84], apt: ['C', 'C', 'B', 'C', 'C', 'B'], aff: 125, skill: 'craft', cap: 9000, bio: 'ยอดนักปราชญ์และกุนซือผู้วางยุทธศาสตร์กังตั๋งคู่เตียวเจียว' },
  { id: 1099, name: 'ไต้เกี้ยว', en: 'Da Qiao', forceId: 9, baseId: 30, stats: [38, 22, 68, 72, 90], apt: ['C', 'C', 'B', 'C', 'C', 'C'], aff: 125, skill: 'music', cap: 6000, spouse: 1091, bio: 'ยอดหญิงงามแห่งกังตั๋ง คู่ชีวิตซุนเซ็ก ฟื้นฟูกำลังใจรอบกาย' },
  { id: 1100, name: 'เสียวเกี้ยว', en: 'Xiao Qiao', forceId: 9, baseId: 30, stats: [36, 20, 68, 70, 91], apt: ['C', 'C', 'B', 'C', 'C', 'C'], aff: 125, skill: 'music', cap: 6000, spouse: 1092, bio: 'ยอดหญิงงามแห่งกังตั๋ง คู่ชีวิตจิวยี่' },

  // =========================================================================
  // FORCE 10: ลิโป้ (ปู้หยาง=14) — 8 นาย
  // =========================================================================
  { id: 1101, name: 'ลิโป้', en: 'Lu Bu', forceId: 10, baseId: 14, stats: [87, 100, 26, 13, 40], apt: ['A', 'A', 'S', 'S', 'C', 'C'], aff: 149, skill: 'flyingGeneral', cap: 13000, pers: 'reckless', spouse: 1105, hated: [1081], bio: 'ยอดขุนพลอันดับหนึ่งใต้หล้า (WAR 100 · ขุนพลเหิน ทะลุ ZOC + คริทุกเหล่า!)' },
  { id: 1102, name: 'เตียวเลี้ยว', en: 'Zhang Liao', forceId: 10, baseId: 14, stats: [92, 92, 78, 58, 78], apt: ['A', 'S', 'A', 'S', 'B', 'C'], aff: 28, skill: 'majesty', cap: 12000, pers: 'calm', bio: 'แม่ทัพม้าผู้เกรียงไกร โจมตีลดขวัญกำลังใจศัตรู -20!' },
  { id: 1103, name: 'เกาซุ่น', en: 'Gao Shun', forceId: 10, baseId: 14, stats: [85, 85, 58, 50, 74], apt: ['S', 'A', 'B', 'A', 'A', 'C'], aff: 148, skill: 'ironWall', cap: 11000, pers: 'calm', bio: 'ผู้บัญชาการกองทัพทลายค่าย ไม่เคยพ่ายแพ้ในสนามรบ' },
  { id: 1104, name: 'ตันก๋ง', en: 'Chen Gong', forceId: 10, baseId: 14, stats: [75, 54, 89, 81, 70], apt: ['B', 'B', 'A', 'B', 'B', 'C'], aff: 147, skill: 'deepPlot', cap: 10000, pers: 'bold', hated: [1081], bio: 'กุนซือเอกผู้แปรพักตร์จากโจโฉมาช่วยลิโป้ยึดเมืองปู้หยาง' },
  { id: 1105, name: 'เตียวเสี้ยน', en: 'Diaochan', forceId: 10, baseId: 14, stats: [40, 26, 72, 68, 94], apt: ['C', 'C', 'B', 'C', 'C', 'C'], aff: 149, skill: 'music', cap: 6000, spouse: 1101, bio: 'หนึ่งในสี่ยอดหญิงงามแห่งแผ่นดิน คู่ใจลิโป้' },
  { id: 1106, name: 'จางป้า', en: 'Zang Ba', forceId: 10, baseId: 14, stats: [78, 81, 56, 52, 66], apt: ['A', 'A', 'B', 'A', 'C', 'C'], aff: 145, skill: 'march', cap: 9500, bio: 'ขุนพลแห่งภูเขาไท่ซาน พันธมิตรศึกของลิโป้' },
  { id: 1107, name: 'ซ่งเสี้ยน', en: 'Song Xian', forceId: 10, baseId: 14, stats: [68, 72, 46, 40, 50], apt: ['B', 'B', 'B', 'A', 'C', 'C'], aff: 146, skill: 'none', cap: 8500, bio: 'หนึ่งในแปดขุนพลม้าของลิโป้' },
  { id: 1108, name: 'เว่ยซวี่', en: 'Wei Xu', forceId: 10, baseId: 14, stats: [67, 73, 44, 38, 48], apt: ['B', 'B', 'B', 'A', 'C', 'C'], aff: 146, skill: 'none', cap: 8500, bio: 'ขุนพลม้าศึกของลิโป้' },

  // =========================================================================
  // FORCE 11: เล่าปี่ (เสี่ยวเพ่ย=16) — 6 นาย
  // =========================================================================
  { id: 1111, name: 'เล่าปี่', en: 'Liu Bei', forceId: 11, baseId: 16, stats: [78, 73, 74, 78, 99], apt: ['A', 'A', 'A', 'A', 'B', 'C'], aff: 75, skill: 'escape', cap: 13000, pers: 'calm', sworn: 1, liked: [1112, 1113, 1052], bio: 'วีรบุรุษผู้เปี่ยมคุณธรรม (CHA 99 · หลบหนี ทะลุ ZOC!) พันธมิตรโตเกี๋ยม ณ เสี่ยวเพ่ย' },
  { id: 1112, name: 'กวนอู', en: 'Guan Yu', forceId: 11, baseId: 16, stats: [95, 97, 75, 62, 93], apt: ['S', 'S', 'B', 'A', 'B', 'A'], aff: 75, skill: 'godOfWar', cap: 13000, pers: 'bold', sworn: 1, liked: [1111, 1113], bio: 'เทพเจ้าแห่งสงคราม ง้าวมังกรเขียว คริติคอลทุกเหล่าเมื่อ WAR สูงกว่า!' },
  { id: 1113, name: 'เตียวหุย', en: 'Zhang Fei', forceId: 11, baseId: 16, stats: [85, 98, 30, 22, 45], apt: ['S', 'A', 'C', 'A', 'C', 'C'], aff: 75, skill: 'fightingGod', cap: 12000, pers: 'reckless', sworn: 1, liked: [1111, 1112], bio: 'เทพสงครามทวนอสรพิษ ท่าไม้ตายหอกและง้าวติดคริติคอล 100%!' },
  { id: 1114, name: 'กั้นหยง', en: 'Jian Yong', forceId: 11, baseId: 16, stats: [52, 34, 75, 76, 80], apt: ['C', 'C', 'B', 'C', 'C', 'C'], aff: 75, skill: 'none', cap: 8000, bio: 'สหายเก่าแก่และทูตเจรจาคนสนิทของเล่าปี่' },
  { id: 1115, name: 'ซุนเขียน', en: 'Sun Qian', forceId: 11, baseId: 16, stats: [50, 32, 78, 82, 84], apt: ['C', 'C', 'C', 'C', 'C', 'C'], aff: 75, skill: 'benevolence', cap: 8000, bio: 'ขุนนางนักการทูตผู้ภักดีแห่งเล่าปี่' },
  { id: 1116, name: 'กวนผิง', en: 'Guan Ping', forceId: 11, baseId: 16, stats: [80, 82, 70, 62, 76], apt: ['A', 'A', 'B', 'A', 'C', 'B'], aff: 75, skill: 'assist', cap: 9500, liked: [1112], bio: 'บุตรบุญธรรมกวนอู ชำนาญการตีประสาน 100%' },

  // =========================================================================
  // FORCE 12: โตเกี๋ยม (เซี่ยพี=17) — 5 นาย
  // =========================================================================
  { id: 1121, name: 'โตเกี๋ยม', en: 'Tao Qian', forceId: 12, baseId: 17, stats: [66, 44, 70, 80, 86], apt: ['B', 'B', 'B', 'C', 'C', 'C'], aff: 74, skill: 'benevolence', cap: 11000, pers: 'calm', liked: [1111], bio: 'เจ้ามณฑลสวีโจวผู้โอบอ้อมอารี พันธมิตรใกล้ชิดเล่าปี่' },
  { id: 1122, name: 'บิต๊ก', en: 'Mi Zhu', forceId: 12, baseId: 17, stats: [54, 34, 78, 86, 85], apt: ['C', 'C', 'B', 'C', 'C', 'C'], aff: 75, skill: 'wealth', cap: 8500, bio: 'มหาเศรษฐีผู้มั่งคั่งแห่งสวีโจว (+50% รายได้ทอง!)' },
  { id: 1123, name: 'บิฮอง', en: 'Mi Fang', forceId: 12, baseId: 17, stats: [68, 69, 52, 50, 56], apt: ['B', 'B', 'B', 'C', 'C', 'C'], aff: 75, skill: 'none', cap: 8500, bio: 'น้องชายบิต๊ก แม่ทัพรักษาเมืองเซี่ยพี' },
  { id: 1124, name: 'เฉินเติง', en: 'Chen Deng', forceId: 12, baseId: 17, stats: [78, 62, 85, 84, 80], apt: ['A', 'B', 'A', 'B', 'B', 'B'], aff: 73, skill: 'craft', cap: 10000, pers: 'calm', bio: 'ยอดกุนซือและผู้บริหารแห่งสวีโจว' },
  { id: 1125, name: 'เฉินกุย', en: 'Chen Gui', forceId: 12, baseId: 17, stats: [56, 26, 84, 82, 76], apt: ['C', 'C', 'B', 'C', 'C', 'C'], aff: 73, skill: 'none', cap: 8000, bio: 'บิดาของเฉินเติง ขุนนางเฒ่าผู้เฉียบแหลม' },

  // =========================================================================
  // FORCE 13: ขงหยง (เป๋ยไห่=15) — 4 นาย
  // =========================================================================
  { id: 1131, name: 'ขงหยง', en: 'Kong Rong', forceId: 13, baseId: 15, stats: [56, 28, 76, 82, 88], apt: ['C', 'C', 'B', 'C', 'C', 'B'], aff: 76, skill: 'fame', cap: 10000, pers: 'calm', liked: [1111], bio: 'ทายาทขงจื๊อและเจ้าเมืองเป๋ยไห่ พันธมิตรเล่าปี่' },
  { id: 1132, name: 'หวางซิว', en: 'Wang Xiu', forceId: 13, baseId: 15, stats: [64, 52, 78, 84, 80], apt: ['B', 'B', 'B', 'C', 'C', 'C'], aff: 76, skill: 'harvest', cap: 8500, bio: 'ขุนนางซื่อสัตย์ผู้ดูแลเสบียงและราษฎรแห่งเป๋ยไห่' },
  { id: 1133, name: 'อู่ไห่', en: 'Wu An', forceId: 13, baseId: 15, stats: [74, 77, 50, 44, 62], apt: ['A', 'B', 'B', 'B', 'C', 'C'], aff: 76, skill: 'none', cap: 9000, bio: 'แม่ทัพกล้าตายแห่งเป๋ยไห่' },
  { id: 1134, name: 'จงเป่า', en: 'Zong Bao', forceId: 13, baseId: 15, stats: [68, 71, 48, 42, 56], apt: ['B', 'B', 'B', 'C', 'C', 'C'], aff: 76, skill: 'none', cap: 8500, bio: 'นายกองรักษาชายฝั่งเป๋ยไห่' },

  // =========================================================================
  // FORCE 14: จางหยาง (จิ้นหยาง=5) — 4 นาย
  // =========================================================================
  { id: 1141, name: 'จางหยาง', en: 'Zhang Yang', forceId: 14, baseId: 5, stats: [75, 72, 62, 66, 78], apt: ['B', 'B', 'B', 'A', 'C', 'C'], aff: 90, skill: 'ironWall', cap: 11000, pers: 'calm', bio: 'เจ้าเมืองจิ้นหยางหลังเทือกเขาไท่หาง มีด่านหูเป็นปราการธรรมชาติ' },
  { id: 1142, name: 'ยางโฉ่ว', en: 'Yang Chou', forceId: 14, baseId: 5, stats: [73, 76, 52, 46, 58], apt: ['B', 'A', 'B', 'A', 'C', 'C'], aff: 90, skill: 'none', cap: 9500, bio: 'แม่ทัพแนวหน้าแห่งจิ้นหยาง' },
  { id: 1143, name: 'มู่ซุ่น', en: 'Mu Shun', forceId: 14, baseId: 5, stats: [70, 74, 42, 36, 52], apt: ['B', 'A', 'C', 'B', 'C', 'C'], aff: 90, skill: 'none', cap: 9000, bio: 'ขุนพลกล้าหาญแห่งปิ้งโจว' },
  { id: 1144, name: 'ซุยกู้', en: 'Sui Gu', forceId: 14, baseId: 5, stats: [71, 70, 60, 56, 62], apt: ['B', 'B', 'B', 'B', 'C', 'C'], aff: 90, skill: 'none', cap: 9000, bio: 'แม่ทัพเฝ้าด่านหูแห่งจิ้นหยาง' },

  // =========================================================================
  // FORCE 15: กองซุนตู้ (เซียงผิง=11) — 4 นาย
  // =========================================================================
  { id: 1151, name: 'กองซุนตู้', en: 'Gongsun Du', forceId: 15, baseId: 11, stats: [77, 72, 74, 76, 74], apt: ['B', 'B', 'B', 'A', 'C', 'B'], aff: 60, skill: 'fame', cap: 11000, pers: 'calm', bio: 'เจ้าเมืองเหลียวตงมุมสุดตะวันออกเฉียงเหนือ ห่างไกลไฟสงคราม' },
  { id: 1152, name: 'กองซุนคัง', en: 'Gongsun Kang', forceId: 15, baseId: 11, stats: [74, 70, 68, 70, 68], apt: ['B', 'B', 'B', 'A', 'C', 'B'], aff: 60, skill: 'none', cap: 9500, bio: 'บุตรชายคนโตและผู้สืบทอดแห่งเหลียวตง' },
  { id: 1153, name: 'กองซุนกง', en: 'Gongsun Gong', forceId: 15, baseId: 11, stats: [62, 54, 65, 68, 66], apt: ['C', 'C', 'B', 'B', 'C', 'C'], aff: 60, skill: 'none', cap: 8500, bio: 'บุตรชายคนรองของกองซุนตู้' },
  { id: 1154, name: 'หลิวอี้', en: 'Liu Yi', forceId: 15, baseId: 11, stats: [68, 70, 60, 58, 62], apt: ['B', 'B', 'B', 'A', 'C', 'C'], aff: 60, skill: 'march', cap: 9000, bio: 'แม่ทัพม้าชายแดนเหลียวตง' },

  // =========================================================================
  // FORCE 16: เตียวฬ่อ (ฮันต๋ง=35) — 5 นาย
  // =========================================================================
  { id: 1161, name: 'เตียวฬ่อ', en: 'Zhang Lu', forceId: 16, baseId: 35, stats: [72, 55, 74, 78, 85], apt: ['B', 'B', 'B', 'C', 'B', 'C'], aff: 108, skill: 'harvest', cap: 11000, pers: 'calm', bio: 'เจ้าลัทธิข้าวห้าถังแห่งฮันต๋ง (+50% ผลผลิตข้าว!) ปกครองหุบเขาปลอดภัย' },
  { id: 1162, name: 'หยางเริ่น', en: 'Yang Ren', forceId: 16, baseId: 35, stats: [78, 79, 58, 50, 64], apt: ['A', 'A', 'B', 'B', 'C', 'C'], aff: 108, skill: 'ironWall', cap: 10000, bio: 'แม่ทัพผู้รักษาด่านหยางผิง' },
  { id: 1163, name: 'เหยียนผู่', en: 'Yan Pu', forceId: 16, baseId: 35, stats: [64, 38, 83, 82, 76], apt: ['C', 'C', 'B', 'C', 'B', 'C'], aff: 108, skill: 'deepPlot', cap: 9000, bio: 'กุนซือคนสำคัญและที่ปรึกษาคู่ใจเตียวฬ่อ' },
  { id: 1164, name: 'หยางป๋อ', en: 'Yang Bo', forceId: 16, baseId: 35, stats: [70, 72, 52, 48, 56], apt: ['B', 'B', 'B', 'B', 'C', 'C'], aff: 108, skill: 'none', cap: 9000, bio: 'แม่ทัพรักษาเมืองฮันต๋ง' },
  { id: 1165, name: 'เตียวเหวย', en: 'Zhang Wei', forceId: 16, baseId: 35, stats: [73, 75, 56, 52, 62], apt: ['B', 'A', 'B', 'B', 'C', 'C'], aff: 108, skill: 'none', cap: 9500, bio: 'น้องชายเตียวฬ่อ ผู้นำทัพแนวหน้าฮันต๋ง' },

  // =========================================================================
  // FORCE 17: เล่าอิ้ว (เจี้ยนเย่=32) — 5 นาย
  // =========================================================================
  { id: 1171, name: 'เล่าอิ้ว', en: 'Liu Yao', forceId: 17, baseId: 32, stats: [72, 58, 72, 76, 80], apt: ['B', 'B', 'B', 'C', 'C', 'A'], aff: 132, skill: 'benevolence', cap: 11000, pers: 'calm', hated: [1091], bio: 'ข้าหลวงมณฑลหยางโจว ณ เจี้ยนเย่ แนวหน้าต้านซุนเซ็ก' },
  { id: 1172, name: 'ไทสูจู้', en: 'Taishi Ci', forceId: 17, baseId: 32, stats: [86, 93, 66, 58, 82], apt: ['A', 'S', 'S', 'A', 'B', 'A'], aff: 126, skill: 'halberdGod', cap: 12000, pers: 'bold', bio: 'สุดยอดแม่ทัพทวนคู่มือหนึ่งแห่งกังตั๋ง คู่ปรับดวลเดือดซุนเซ็ก!' },
  { id: 1173, name: 'จางอิง', en: 'Zhang Ying', forceId: 17, baseId: 32, stats: [74, 75, 56, 50, 60], apt: ['B', 'B', 'B', 'C', 'C', 'A'], aff: 132, skill: 'fleet', cap: 9500, bio: 'แม่ทัพรักษาท่าเรือเจี้ยนเย่' },
  { id: 1174, name: 'เสวี่ยหลี่', en: 'Xue Li', forceId: 17, baseId: 32, stats: [71, 70, 62, 58, 60], apt: ['B', 'B', 'B', 'C', 'C', 'B'], aff: 132, skill: 'none', cap: 9000, bio: 'นายพลฝ่ายสนับสนุนเล่าอิ้ว' },
  { id: 1175, name: 'เจ๋อหรง', en: 'Ze Rong', forceId: 17, baseId: 32, stats: [66, 68, 60, 56, 48], apt: ['B', 'B', 'B', 'C', 'C', 'B'], aff: 133, skill: 'wealth', cap: 8500, bio: 'ขุนศึกผู้คุมเสบียงในเขตเจี้ยนเย่' },

  // =========================================================================
  // FORCE 18: เหยียนไป๋หู่ (อู๋จวิ้น=33) — 3 นาย (★ ระดับท้าทายสุดโหด ★★★★★)
  // =========================================================================
  { id: 1181, name: 'เหยียนไป๋หู่', en: 'Yan Baihu', forceId: 18, baseId: 33, stats: [74, 77, 48, 40, 60], apt: ['B', 'A', 'B', 'C', 'C', 'A'], aff: 136, skill: 'sweep', cap: 10000, pers: 'reckless', bio: 'พยัคฆ์ขาวแห่งอู๋จวิ้น! ระดับท้าทายสูงสุดของด่าน 194' },
  { id: 1182, name: 'เหยียนอวี๋', en: 'Yan Yu', forceId: 18, baseId: 33, stats: [76, 82, 42, 34, 56], apt: ['A', 'A', 'B', 'C', 'C', 'B'], aff: 136, skill: 'braveGeneral', cap: 9500, pers: 'reckless', bio: 'น้องชายเหยียนไป๋หู่ ขุนพลนักสู้ตัวฉกาจแห่งอู๋จวิ้น' },
  { id: 1183, name: 'โจวซิน', en: 'Zhou Xin', forceId: 18, baseId: 33, stats: [66, 64, 65, 62, 64], apt: ['B', 'B', 'B', 'C', 'C', 'B'], aff: 135, skill: 'none', cap: 8500, bio: 'เจ้าเมืองพันธมิตรแถบอู๋จวิ้น' },

  // =========================================================================
  // FORCE 19: หวางหล่าง (หุ้ยจี=34) — 4 นาย
  // =========================================================================
  { id: 1191, name: 'หวางหล่าง', en: 'Wang Lang', forceId: 19, baseId: 34, stats: [65, 42, 76, 82, 78], apt: ['C', 'B', 'B', 'C', 'C', 'A'], aff: 134, skill: 'benevolence', cap: 10000, pers: 'calm', bio: 'เจ้าเมืองหุ้ยจีและบัณฑิตนักโต้วาทีชื่อดังแห่งกังตั๋ง' },
  { id: 1192, name: 'อวี๋ฟาน', en: 'Yu Fan', forceId: 19, baseId: 34, stats: [68, 52, 85, 84, 78], apt: ['B', 'B', 'A', 'C', 'B', 'A'], aff: 127, skill: 'deepPlot', cap: 9500, pers: 'bold', bio: 'ยอดกุนซือและปราชญ์แห่งหุ้ยจี' },
  { id: 1193, name: 'โจวอ๋าง', en: 'Zhou Ang', forceId: 19, baseId: 34, stats: [73, 74, 54, 50, 58], apt: ['B', 'B', 'B', 'C', 'C', 'A'], aff: 134, skill: 'none', cap: 9000, bio: 'แม่ทัพป้องกันชายฝั่งหุ้ยจี' },
  { id: 1194, name: 'ซวีจ้ง', en: 'Xu Jing', forceId: 19, baseId: 34, stats: [64, 56, 70, 74, 72], apt: ['C', 'B', 'B', 'C', 'C', 'B'], aff: 134, skill: 'craft', cap: 8500, bio: 'ขุนนางบริหารเมืองหุ้ยจี' },

  // =========================================================================
  // FORCE 20: ซื่อเซี่ย (เจียวจื่อ=42) — 4 นาย
  // =========================================================================
  { id: 1201, name: 'ซื่อเซี่ย', en: 'Shi Xie', forceId: 20, baseId: 42, stats: [70, 54, 76, 86, 88], apt: ['B', 'B', 'B', 'C', 'C', 'A'], aff: 118, skill: 'wealth', cap: 11000, pers: 'calm', bio: 'เจ้าเมืองเจียวจื่อดินแดนใต้สุด มั่งคั่งการค้าทางทะเลและร่มเย็น' },
  { id: 1202, name: 'ซื่ออี', en: 'Shi Yi', forceId: 20, baseId: 42, stats: [72, 68, 66, 72, 74], apt: ['B', 'B', 'B', 'C', 'C', 'A'], aff: 118, skill: 'none', cap: 9500, bio: 'น้องชายซื่อเซี่ย แม่ทัพรักษาด่านแดนใต้' },
  { id: 1203, name: 'ซื่อหุย', en: 'Shi Hui', forceId: 20, baseId: 42, stats: [74, 75, 58, 56, 64], apt: ['A', 'B', 'B', 'C', 'C', 'B'], aff: 118, skill: 'march', cap: 9500, bio: 'บุตรชายซื่อเซี่ย แม่ทัพแนวหน้าเจียวจื่อ' },
  { id: 1204, name: 'ซื่อจื่อ', en: 'Shi Zhi', forceId: 20, baseId: 42, stats: [66, 62, 68, 70, 72], apt: ['B', 'B', 'B', 'C', 'C', 'B'], aff: 118, skill: 'harvest', cap: 8500, bio: 'ทายาทผู้ดูแลเสบียงแห่งเจียวจื่อ' },

  // =========================================================================
  // ขุนพลอิสระระดับตำนานใน ค.ศ. 194 (FREE OFFICERS — 15 นาย! รอให้ชักชวน!)
  // =========================================================================
  { id: 1501, name: 'กุยแก', en: 'Guo Jia', forceId: null, baseId: 13, stats: [70, 15, 98, 84, 82], apt: ['C', 'C', 'A', 'C', 'A', 'C'], aff: 25, skill: 'deepPlot', cap: 10000, pers: 'calm', liked: [1081], bio: 'กุนซืออัจฉริยะอันดับหนึ่งของวุยก๊ก (อิสระใกล้เฉินหลิว!)' },
  { id: 1502, name: 'เคาทู', en: 'Xu Chu', forceId: null, baseId: 18, stats: [74, 96, 36, 20, 62], apt: ['A', 'S', 'C', 'A', 'C', 'C'], aff: 25, skill: 'adamant', cap: 11000, pers: 'reckless', bio: 'พยัคฆ์คลั่งจอมพลังแห่งสวี่ชาง (อิสระ!)' },
  { id: 1503, name: 'ซิหลง', en: 'Xu Huang', forceId: null, baseId: 12, stats: [88, 90, 74, 48, 72], apt: ['S', 'S', 'B', 'A', 'B', 'C'], aff: 26, skill: 'ironWall', cap: 11000, pers: 'calm', bio: 'ยอดขุนพลขวานยักษ์ (อิสระแถบลั่วหยาง!)' },
  { id: 1504, name: 'สุมาอี้', en: 'Sima Yi', forceId: null, baseId: 12, stats: [98, 63, 96, 93, 87], apt: ['A', 'A', 'A', 'S', 'S', 'B'], aff: 20, skill: 'counterPlot', cap: 14000, pers: 'calm', bio: 'พยัคฆ์ซ่อนเล็บแห่งเหอเน่ย สะท้อนกลอุบายศัตรู (อิสระแถบลั่วหยาง!)' },
  { id: 1505, name: 'ขงเบ้ง', en: 'Zhuge Liang', forceId: null, baseId: 23, stats: [92, 38, 100, 95, 92], apt: ['A', 'B', 'S', 'C', 'S', 'A'], aff: 75, skill: 'divineStrategy', cap: 14000, pers: 'calm', liked: [1111], bio: 'มังกรหลับแห่งโงลังกั๋ง (INT 100 · เทพกลยุทธ์! อิสระแถบซงหยง)' },
  { id: 1506, name: 'บังทอง', en: 'Pang Tong', forceId: null, baseId: 23, stats: [78, 34, 97, 85, 69], apt: ['B', 'B', 'A', 'C', 'A', 'A'], aff: 75, skill: 'chainPlot', cap: 11000, pers: 'bold', liked: [1505], bio: 'หงส์ดรุณแห่งเกงจิ๋ว อุบายชิ่งโดนทัพติดกัน (อิสระแถบซงหยง!)' },
  { id: 1507, name: 'ชีซี', en: 'Xu Shu', forceId: null, baseId: 22, stats: [84, 64, 93, 80, 82], apt: ['A', 'A', 'A', 'B', 'B', 'C'], aff: 75, skill: 'virtualReality', cap: 11000, pers: 'calm', liked: [1111], bio: 'ยอดกุนซือผู้ชี้ทางมังกรหลับ (อิสระที่ซินเอี๋ย!)' },
  { id: 1508, name: 'อุยเอี๋ยน', en: 'Wei Yan', forceId: null, baseId: 27, stats: [86, 92, 69, 49, 45], apt: ['S', 'A', 'B', 'A', 'B', 'C'], aff: 74, skill: 'uplift', cap: 11000, pers: 'reckless', bio: 'ขุนพลดุดันผู้ฆ่าทัพศัตรูฟื้นกำลังใจ +10 (อิสระที่ฉางซา!)' },
  { id: 1509, name: 'โลซก', en: 'Lu Su', forceId: null, baseId: 30, stats: [80, 56, 92, 90, 89], apt: ['B', 'B', 'A', 'B', 'B', 'A'], aff: 125, skill: 'wealth', cap: 11000, pers: 'calm', liked: [1092], bio: 'มหาเศรษฐีและกุนซือผู้สร้างพันธมิตรเล่า–ซุน (อิสระที่ลู่เจียง!)' },
  { id: 1510, name: 'ลิบอง', en: 'Lu Meng', forceId: null, baseId: 30, stats: [91, 81, 89, 78, 82], apt: ['A', 'S', 'A', 'B', 'B', 'S'], aff: 125, skill: 'insight', cap: 12000, pers: 'calm', bio: 'แม่ทัพผู้ใฝ่เรียนรู้แห่งกังตั๋ง ต้านทานกลอุบาย (อิสระที่ลู่เจียง!)' },
  { id: 1511, name: 'กำเหลง', en: 'Gan Ning', forceId: null, baseId: 24, stats: [86, 94, 76, 38, 62], apt: ['A', 'S', 'A', 'B', 'C', 'S'], aff: 124, skill: 'sweep', cap: 11000, pers: 'reckless', bio: 'จอมโจรกระดิ่งแพรแห่งแม่น้ำแยงซี (อิสระที่กังเหลง!)' },
  { id: 1512, name: 'ลกซุน', en: 'Lu Xun', forceId: null, baseId: 33, stats: [95, 69, 95, 87, 90], apt: ['S', 'A', 'S', 'B', 'A', 'S'], aff: 125, skill: 'fireGod', cap: 13000, pers: 'calm', bio: 'บัณฑิตหนุ่มผู้เผาค่ายอี้หลิง 700 ลี้ (อิสระที่อู๋จวิ้น!)' },
  { id: 1513, name: 'หลิงถ่ง', en: 'Ling Tong', forceId: null, baseId: 33, stats: [81, 89, 62, 54, 72], apt: ['A', 'S', 'B', 'B', 'C', 'A'], aff: 125, skill: 'march', cap: 10000, bio: 'ขุนพลหนุ่มผู้กล้าหาญแห่งกังตั๋ง (อิสระที่อู๋จวิ้น!)' },
  { id: 1514, name: 'ม้าเลี้ยง', en: 'Ma Liang', forceId: null, baseId: 24, stats: [55, 25, 87, 88, 88], apt: ['C', 'C', 'B', 'C', 'C', 'B'], aff: 75, skill: 'benevolence', cap: 8500, bio: 'ปราชญ์คิ้วขาวผู้มีชื่อเสียงแห่งเกงจิ๋ว (อิสระที่กังเหลง!)' },
  { id: 1515, name: 'ซุนกวน', en: 'Sun Quan', forceId: null, baseId: 30, stats: [78, 67, 80, 89, 95], apt: ['B', 'B', 'A', 'B', 'B', 'A'], aff: 125, skill: 'benevolence', cap: 12000, pers: 'calm', liked: [1091, 1092], bio: 'น้องชายซุนเซ็ก ผู้สืบทอดสายเลือดพยัคฆ์กังตั๋ง (อิสระที่ลู่เจียง!)' },
];

export function createOfficers194(): Person[] {
  return SEEDS_194.map((s) => ({
    id: s.id,
    name: s.name,
    englishName: s.en,
    chineseName: s.name,
    forceId: s.forceId,
    baseId: s.baseId,
    unitId: null,
    stats: {
      lead: s.stats[0],
      war: s.stats[1],
      int: s.stats[2],
      pol: s.stats[3],
      cha: s.stats[4],
    },
    aptitudes: {
      spear: s.apt[0],
      halberd: s.apt[1],
      bow: s.apt[2],
      cavalry: s.apt[3],
      siege: s.apt[4],
      navy: s.apt[5],
    },
    affinity: s.aff,
    swornGroupId: s.sworn ?? null,
    spouseId: s.spouse ?? null,
    likedIds: s.liked ?? [],
    hatedIds: s.hated ?? [],
    personality: s.pers ?? 'bold',
    loyalty: s.forceId === null ? 0 : 94,
    rankCommandCap: s.cap ?? 9000,
    skillId: s.skill,
    status: s.forceId === null ? 'free' : 'active',
    actionDone: false,
    bio: s.bio,
  }));
}
