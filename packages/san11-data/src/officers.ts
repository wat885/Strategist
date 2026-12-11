import { AptitudeCategory, AptitudeRank, Person, Personality, SkillId } from '@san11/core';

interface OfficerSeed {
  id: number;
  name: string;
  englishName: string;
  forceId: number | null;
  baseId: number | null;
  stats: [number, number, number, number, number]; // LEAD, WAR, INT, POL, CHA
  apt: [AptitudeRank, AptitudeRank, AptitudeRank, AptitudeRank, AptitudeRank, AptitudeRank]; // spear, halberd, bow, cav, siege, navy
  affinity: number;
  swornGroupId?: number;
  spouseId?: number;
  likedIds?: number[];
  hatedIds?: number[];
  personality: Personality;
  loyalty: number;
  rankCommandCap: number;
  skillId: SkillId;
  bio: string;
}

const RAW_OFFICERS: OfficerSeed[] = [
  // ==================== LIU BEI (Force 1, Affinity ~75) ====================
  {
    id: 101, name: 'เล่าปี่', englishName: 'Liu Bei', forceId: 1, baseId: 1,
    stats: [75, 73, 74, 78, 99], apt: ['A', 'A', 'B', 'A', 'B', 'B'],
    affinity: 75, swornGroupId: 1, spouseId: 112, likedIds: [104, 105], hatedIds: [201],
    personality: 'calm', loyalty: 100, rankCommandCap: 12000, skillId: 'escape',
    bio: 'ประมุขจ๊กก๊ก ผู้มีคุณธรรมสูงส่งและสกิลหลบหนี เดินทะลุ ZOC ฝ่าวงล้อมได้ดั่งตำนาน',
  },
  {
    id: 102, name: 'กวนอู', englishName: 'Guan Yu', forceId: 1, baseId: 1,
    stats: [95, 97, 75, 62, 93], apt: ['S', 'S', 'B', 'A', 'B', 'A'],
    affinity: 75, swornGroupId: 1, likedIds: [105], hatedIds: [201],
    personality: 'bold', loyalty: 100, rankCommandCap: 12000, skillId: 'godOfWar',
    bio: 'เทพสงครามแห่งสามก๊ก — แทบทุกการโจมตีติดคริติคอลเมื่อ WAR เหนือกว่าศัตรู',
  },
  {
    id: 103, name: 'เตียวหุย', englishName: 'Zhang Fei', forceId: 1, baseId: 1,
    stats: [85, 98, 30, 22, 45], apt: ['S', 'A', 'C', 'A', 'C', 'C'],
    affinity: 75, swornGroupId: 1, likedIds: [104], hatedIds: [],
    personality: 'reckless', loyalty: 100, rankCommandCap: 11000, skillId: 'fightingGod',
    bio: 'ขุนพลคำรามแห่งสะพานเตียงปัน — ท่าหอกและง้าวติดคริติคอล 100% พลังทำลายล้างมหาศาล',
  },
  {
    id: 104, name: 'ขงเบ้ง', englishName: 'Zhuge Liang', forceId: 1, baseId: 1,
    stats: [92, 38, 100, 95, 92], apt: ['A', 'B', 'S', 'C', 'S', 'A'],
    affinity: 76, spouseId: 110, likedIds: [101, 105, 106], hatedIds: [202],
    personality: 'calm', loyalty: 100, rankCommandCap: 12000, skillId: 'divineStrategy',
    bio: 'มังกรหลับแห่งโงลังกั๋ง — อุบายทุกชนิดสำเร็จและติดคริติคอลต่อศัตรูที่มี INT ต่ำกว่า',
  },
  {
    id: 105, name: 'จูล่ง', englishName: 'Zhao Yun', forceId: 1, baseId: 1,
    stats: [91, 96, 76, 65, 81], apt: ['S', 'A', 'A', 'S', 'B', 'B'],
    affinity: 75, likedIds: [101, 104], hatedIds: [],
    personality: 'calm', loyalty: 100, rankCommandCap: 11000, skillId: 'insight',
    bio: 'ขุนพลม้าขาวแห่งเสียงสาน — ต้านทานอุบายศัตรูทุกชนิด 100% เหมาะเป็นหัวหอกทะลวงแนวรบ',
  },
  {
    id: 106, name: 'บังทอง', englishName: 'Pang Tong', forceId: 1, baseId: 2,
    stats: [78, 34, 97, 85, 69], apt: ['B', 'B', 'A', 'C', 'A', 'A'],
    affinity: 77, likedIds: [104, 101], hatedIds: [],
    personality: 'bold', loyalty: 96, rankCommandCap: 9000, skillId: 'chainPlot',
    bio: 'หงส์ดรุณ — อุบายที่สำเร็จจะชิ่งใส่ทัพศัตรูที่อยู่ประชิดต่อเนื่องอีก 1 ทัพ!',
  },
  {
    id: 107, name: 'ฮองตง', englishName: 'Huang Zhong', forceId: 1, baseId: 2,
    stats: [86, 93, 60, 52, 75], apt: ['A', 'A', 'S', 'A', 'B', 'B'],
    affinity: 74, likedIds: [108], hatedIds: [],
    personality: 'bold', loyalty: 95, rankCommandCap: 10000, skillId: 'bowGod',
    bio: 'ยอดขุนพลเฒ่าเทพเกาทัณฑ์ — ทุกท่าไม้ตายธนูติดคริติคอล 100% ยิงศรเพลิงแม่นยำดุจจับวาง',
  },
  {
    id: 108, name: 'อุยเอี๋ยน', englishName: 'Wei Yan', forceId: 1, baseId: 2,
    stats: [82, 92, 69, 49, 45], apt: ['A', 'S', 'B', 'A', 'B', 'B'],
    affinity: 73, likedIds: [107], hatedIds: [],
    personality: 'bold', loyalty: 90, rankCommandCap: 9000, skillId: 'uplift',
    bio: 'ขุนพลแนวหน้าสายดุดัน — สังหารทัพศัตรูแล้วฟื้นกำลังใจ Will +10 ทันที',
  },
  {
    id: 109, name: 'กวนเป๋ง', englishName: 'Guan Ping', forceId: 1, baseId: 7,
    stats: [80, 82, 72, 64, 75], apt: ['A', 'A', 'B', 'A', 'B', 'A'],
    affinity: 75, likedIds: [102, 101], hatedIds: [],
    personality: 'calm', loyalty: 100, rankCommandCap: 8000, skillId: 'assist',
    bio: 'บุตรบุญธรรมกวนอู — ช่วยโจมตีประสาน (Assist Attack) กับทัพพันธมิตร 100%',
  },
  {
    id: 110, name: 'อุยซี', englishName: 'Huang Yueying', forceId: 1, baseId: 1,
    stats: [66, 31, 88, 91, 78], apt: ['C', 'C', 'A', 'C', 'S', 'B'],
    affinity: 76, spouseId: 104, likedIds: [104], hatedIds: [],
    personality: 'calm', loyalty: 100, rankCommandCap: 7000, skillId: 'craft',
    bio: 'ยอดนักประดิษฐ์ภรรยาขงเบ้ง — ผลิตอาวุธ 2 เท่าและเชี่ยวชาญอาวุธตีเมืองระดับ S',
  },
  {
    id: 111, name: 'จิวฉอง', englishName: 'Zhou Cang', forceId: 1, baseId: 7,
    stats: [73, 84, 52, 41, 68], apt: ['A', 'A', 'C', 'B', 'C', 'S'],
    affinity: 75, likedIds: [102, 109], hatedIds: [],
    personality: 'reckless', loyalty: 100, rankCommandCap: 7000, skillId: 'fleet',
    bio: 'ขุนพลองครักษ์กวนอู ผู้ชำนาญการรบทางน้ำระดับ S',
  },
  {
    id: 112, name: 'ซุนฮูหยิน', englishName: 'Sun Shangxiang', forceId: 1, baseId: 2,
    stats: [76, 86, 68, 63, 85], apt: ['A', 'B', 'S', 'A', 'C', 'A'],
    affinity: 110, spouseId: 101, likedIds: [301, 101], hatedIds: [],
    personality: 'bold', loyalty: 96, rankCommandCap: 8000, skillId: 'bowGod',
    bio: 'องค์หญิงนักธนูแห่งง่อก๊ก คู่สมรสเล่าปี่ — สานพลังความสัมพันธ์ A=1 กับเล่าปี่',
  },
  {
    id: 113, name: 'บิต๊ก', englishName: 'Mi Zhu', forceId: 1, baseId: 1,
    stats: [38, 25, 76, 86, 82], apt: ['C', 'C', 'C', 'C', 'B', 'C'],
    affinity: 75, likedIds: [101], hatedIds: [],
    personality: 'timid', loyalty: 100, rankCommandCap: 6000, skillId: 'wealth',
    bio: 'ขุนนางคลังผู้มั่งคั่ง — เพิ่มรายได้ภาษีทองคำให้เมืองที่ประจำการ +50%',
  },
  {
    id: 114, name: 'อิเจี้ย', englishName: 'Yi Ji', forceId: 1, baseId: 2,
    stats: [46, 26, 82, 85, 81], apt: ['C', 'C', 'B', 'C', 'C', 'B'],
    affinity: 75, likedIds: [101, 104], hatedIds: [],
    personality: 'calm', loyalty: 98, rankCommandCap: 6000, skillId: 'benevolence',
    bio: 'นักการทูตและขุนนางผู้ซื่อสัตย์แห่งเกงจิ๋ว',
  },
  {
    id: 115, name: 'เล่ากี๋', englishName: 'Liu Qi', forceId: 1, baseId: 10,
    stats: [52, 30, 68, 74, 79], apt: ['C', 'C', 'B', 'C', 'C', 'A'],
    affinity: 78, likedIds: [101, 104], hatedIds: [201],
    personality: 'timid', loyalty: 96, rankCommandCap: 7000, skillId: 'harvest',
    bio: 'เจ้าเมืองกังแฮและท่าแฮเค้า ผู้ดูแลเสบียงแนวหลังให้ทัพเล่าปี่',
  },

  // ==================== CAO CAO (Force 2, Affinity ~25) ====================
  {
    id: 201, name: 'โจโฉ', englishName: 'Cao Cao', forceId: 2, baseId: 3,
    stats: [96, 72, 91, 94, 96], apt: ['A', 'A', 'A', 'S', 'A', 'B'],
    affinity: 25, likedIds: [203, 204, 205], hatedIds: [101],
    personality: 'bold', loyalty: 100, rankCommandCap: 15000, skillId: 'virtualReality',
    bio: 'มหาอุปราชแห่งวุยก๊ก — คุมทัพได้มหาศาลและใช้อุบายติด 100% เมื่อ INT เหนือกว่า',
  },
  {
    id: 202, name: 'สุมาอี้', englishName: 'Sima Yi', forceId: 2, baseId: 3,
    stats: [98, 63, 96, 93, 87], apt: ['A', 'A', 'A', 'A', 'S', 'B'],
    affinity: 28, likedIds: [201], hatedIds: [104],
    personality: 'calm', loyalty: 94, rankCommandCap: 12000, skillId: 'counterPlot',
    bio: 'ยอดกุนซือแห่งวุย — หากอุบายศัตรูล้มเหลวจะสะท้อนกลับทันที!',
  },
  {
    id: 203, name: 'แฮหัวตุ้น', englishName: 'Xiahou Dun', forceId: 2, baseId: 3,
    stats: [89, 90, 58, 70, 81], apt: ['S', 'A', 'B', 'S', 'B', 'B'],
    affinity: 25, likedIds: [201, 204], hatedIds: [],
    personality: 'bold', loyalty: 100, rankCommandCap: 11000, skillId: 'march',
    bio: 'แม่ทัพตาเดียวผู้ภักดีต่อโจโฉ นำทัพม้าบุกเร็ว',
  },
  {
    id: 204, name: 'เตียวเลี้ยว', englishName: 'Zhang Liao', forceId: 2, baseId: 4,
    stats: [93, 92, 78, 58, 78], apt: ['A', 'S', 'A', 'S', 'B', 'B'],
    affinity: 25, likedIds: [201, 102], hatedIds: [],
    personality: 'calm', loyalty: 98, rankCommandCap: 11000, skillId: 'majesty',
    bio: 'ยอดขุนพลแห่งหับป๋า — ทุกการโจมตีลดกำลังใจ Will ศัตรูฮวบฮาบ -20!',
  },
  {
    id: 205, name: 'ซิหลง', englishName: 'Xu Huang', forceId: 2, baseId: 4,
    stats: [88, 90, 74, 48, 72], apt: ['A', 'S', 'B', 'A', 'B', 'B'],
    affinity: 25, likedIds: [201, 204], hatedIds: [],
    personality: 'calm', loyalty: 98, rankCommandCap: 10000, skillId: 'indomitable',
    bio: 'ยอดขุนพลขวานศึกผู้มีวินัยสูง — แข็งแกร่งยิ่งขึ้นเมื่อถูกบีบเข้าตาจน',
  },
  {
    id: 206, name: 'เคาทู', englishName: 'Xu Chu', forceId: 2, baseId: 3,
    stats: [65, 96, 36, 20, 56], apt: ['A', 'S', 'C', 'A', 'C', 'C'],
    affinity: 25, likedIds: [201], hatedIds: [],
    personality: 'reckless', loyalty: 100, rankCommandCap: 9000, skillId: 'adamant',
    bio: 'พยัคฆ์บ้าองครักษ์โจโฉ — พลังบู๊มหาศาลและสะท้อนการโจมตีเบาเป็น 0',
  },
  {
    id: 207, name: 'โจหยิน', englishName: 'Cao Ren', forceId: 2, baseId: 4,
    stats: [89, 86, 62, 54, 76], apt: ['A', 'S', 'B', 'S', 'B', 'B'],
    affinity: 25, likedIds: [201], hatedIds: [],
    personality: 'calm', loyalty: 100, rankCommandCap: 11000, skillId: 'ironWall',
    bio: 'ยอดแม่ทัพสายป้องกันแห่งซงหยง — ป้องกันการโจมตีประสานได้ 100%',
  },
  {
    id: 208, name: 'ซุนฮิว', englishName: 'Xun You', forceId: 2, baseId: 3,
    stats: [73, 26, 94, 88, 77], apt: ['C', 'B', 'A', 'C', 'A', 'B'],
    affinity: 25, likedIds: [201, 209], hatedIds: [],
    personality: 'calm', loyalty: 99, rankCommandCap: 8000, skillId: 'hundredOuts',
    bio: 'คลังสมองแห่งวุย — ลดค่า Will ในการใช้ทุกอุบายเหลือเพียง 1 หน่วย!',
  },
  {
    id: 209, name: 'กาเซี่ยง', englishName: 'Jia Xu', forceId: 2, baseId: 4,
    stats: [86, 48, 97, 85, 59], apt: ['B', 'B', 'A', 'B', 'A', 'B'],
    affinity: 27, likedIds: [201], hatedIds: [],
    personality: 'timid', loyalty: 95, rankCommandCap: 9000, skillId: 'deepPlot',
    bio: 'กุนซือพิษผู้ไม่เคยพลาดท่า — ทุกอุบายที่สำเร็จติดคริติคอล 100%',
  },
  {
    id: 210, name: 'เตียวคับ', englishName: 'Zhang He', forceId: 2, baseId: 8,
    stats: [90, 89, 69, 57, 72], apt: ['S', 'A', 'A', 'A', 'B', 'B'],
    affinity: 26, likedIds: [201, 204], hatedIds: [],
    personality: 'calm', loyalty: 97, rankCommandCap: 10000, skillId: 'spearGod',
    bio: 'ขุนพลหอกยอดฝีมือแห่งวุยก๊ก',
  },
  {
    id: 211, name: 'แฮหัวเอี๋ยน', englishName: 'Xiahou Yuan', forceId: 2, baseId: 8,
    stats: [86, 91, 56, 52, 74], apt: ['A', 'A', 'S', 'S', 'B', 'B'],
    affinity: 25, likedIds: [201, 203], hatedIds: [],
    personality: 'reckless', loyalty: 100, rankCommandCap: 10000, skillId: 'march',
    bio: 'ขุนพลสายฟ้าแลบ ผู้เชี่ยวชาญธนูและม้าศึกระดับ S',
  },
  {
    id: 212, name: 'ชัวมอ', englishName: 'Cai Mao', forceId: 2, baseId: 11,
    stats: [79, 71, 68, 65, 62], apt: ['B', 'B', 'A', 'C', 'B', 'S'],
    affinity: 30, likedIds: [213], hatedIds: [101],
    personality: 'calm', loyalty: 92, rankCommandCap: 9000, skillId: 'fleet',
    bio: 'แม่ทัพเรือเกงจิ๋วผู้คุมท่าอูหลิน — ความถนัดเรือระดับ S',
  },
  {
    id: 213, name: 'เตียวอุ๋น', englishName: 'Zhang Yun', forceId: 2, baseId: 11,
    stats: [74, 70, 62, 58, 60], apt: ['B', 'B', 'B', 'C', 'B', 'S'],
    affinity: 30, likedIds: [212], hatedIds: [],
    personality: 'calm', loyalty: 92, rankCommandCap: 8000, skillId: 'fleet',
    bio: 'รองแม่ทัพเรือเกงจิ๋ว ผู้คุมกองเรือใหญ่แห่งอูหลิน',
  },
  {
    id: 214, name: 'อิกิ๋ม', englishName: 'Yu Jin', forceId: 2, baseId: 4,
    stats: [84, 78, 72, 57, 56], apt: ['A', 'A', 'A', 'B', 'B', 'B'],
    affinity: 25, likedIds: [201], hatedIds: [],
    personality: 'calm', loyalty: 94, rankCommandCap: 9000, skillId: 'sweep',
    bio: 'ขุนพลเคร่งวินัยแห่งทัพวุย',
  },
  {
    id: 215, name: 'ซุนฮก', englishName: 'Xun Yu', forceId: 2, baseId: 3,
    stats: [52, 14, 95, 98, 93], apt: ['C', 'C', 'B', 'C', 'B', 'C'],
    affinity: 25, likedIds: [201, 208], hatedIds: [],
    personality: 'calm', loyalty: 100, rankCommandCap: 7000, skillId: 'fame',
    bio: 'เตียวเหลียงแห่งวุยก๊ก — ยอดนักบริหารการเมือง 98 และเกณฑ์ทหารได้ +50%',
  },
  {
    id: 216, name: 'หมันทอง', englishName: 'Man Chong', forceId: 2, baseId: 4,
    stats: [81, 61, 82, 85, 74], apt: ['B', 'A', 'A', 'B', 'A', 'B'],
    affinity: 25, likedIds: [207], hatedIds: [],
    personality: 'calm', loyalty: 98, rankCommandCap: 8000, skillId: 'capture',
    bio: 'ผู้พิทักษ์ด่านและนักคุมเชลยแห่งวุย — ตีทัพศัตรูแตกจับกุมได้ 100%',
  },

  // ==================== SUN QUAN (Force 3, Affinity ~125) ====================
  {
    id: 301, name: 'ซุนกวน', englishName: 'Sun Quan', forceId: 3, baseId: 5,
    stats: [76, 67, 80, 89, 95], apt: ['B', 'A', 'A', 'B', 'B', 'S'],
    affinity: 125, likedIds: [302, 303, 304], hatedIds: [201],
    personality: 'calm', loyalty: 100, rankCommandCap: 12000, skillId: 'assist',
    bio: 'เจ้าแห่งกังตั๋ง — ผู้นำง่อก๊กที่เชี่ยวชาญการประสานทัพและการปกครอง',
  },
  {
    id: 302, name: 'จิวยี่', englishName: 'Zhou Yu', forceId: 3, baseId: 5,
    stats: [97, 71, 96, 86, 93], apt: ['A', 'A', 'S', 'B', 'A', 'S'],
    affinity: 125, spouseId: 312, likedIds: [301, 303, 305], hatedIds: [201],
    personality: 'bold', loyalty: 100, rankCommandCap: 12000, skillId: 'fireGod',
    bio: 'แม่ทัพใหญ่ศึกเซ็กเพ็ก — อุบายไฟติด 100%, ดาเมจไฟ 2 เท่า, และต้านทานไฟ 100%!',
  },
  {
    id: 303, name: 'โลซก', englishName: 'Lu Su', forceId: 3, baseId: 5,
    stats: [81, 56, 92, 90, 90], apt: ['B', 'A', 'A', 'B', 'B', 'A'],
    affinity: 120, likedIds: [302, 104, 101], hatedIds: [],
    personality: 'calm', loyalty: 100, rankCommandCap: 10000, skillId: 'wealth',
    bio: 'สถาปนิกพันธมิตรเล่าปี่–ซุนกวน — เพิ่มรายได้ทองคำคลังง่อก๊ก +50%',
  },
  {
    id: 304, name: 'กำเหลง', englishName: 'Gan Ning', forceId: 3, baseId: 12,
    stats: [86, 94, 76, 18, 61], apt: ['A', 'S', 'A', 'B', 'B', 'S'],
    affinity: 125, likedIds: [301, 306], hatedIds: [],
    personality: 'reckless', loyalty: 96, rankCommandCap: 10000, skillId: 'majesty',
    bio: 'ขุนพลกระดิ่งไหม — เจ้าแห่งแม่น้ำแยงซี ลดกำลังใจศัตรูหนักหน่วง',
  },
  {
    id: 305, name: 'อุยกาย', englishName: 'Huang Gai', forceId: 3, baseId: 12,
    stats: [79, 83, 65, 62, 81], apt: ['A', 'A', 'A', 'B', 'A', 'S'],
    affinity: 125, likedIds: [302, 307], hatedIds: [201],
    personality: 'bold', loyalty: 100, rankCommandCap: 9000, skillId: 'fireGod',
    bio: 'ขุนพลเฒ่าผู้อาสาจุดเรือเพลิงเผาทัพโจโฉที่เซ็กเพ็ก!',
  },
  {
    id: 306, name: 'ไทสูจู้', englishName: 'Taishi Ci', forceId: 3, baseId: 6,
    stats: [82, 93, 66, 58, 79], apt: ['A', 'S', 'S', 'A', 'B', 'A'],
    affinity: 125, likedIds: [301, 304], hatedIds: [],
    personality: 'bold', loyalty: 98, rankCommandCap: 10000, skillId: 'halberdGod',
    bio: 'ยอดขุนพลง้าวและธนูแห่งง่อก๊ก',
  },
  {
    id: 307, name: 'จิวท่าย', englishName: 'Zhou Tai', forceId: 3, baseId: 5,
    stats: [78, 91, 48, 38, 60], apt: ['A', 'S', 'B', 'B', 'C', 'S'],
    affinity: 125, likedIds: [301], hatedIds: [],
    personality: 'calm', loyalty: 100, rankCommandCap: 9000, skillId: 'indomitable',
    bio: 'ยอดองครักษ์แผลเต็มร่างของซุนกวน',
  },
  {
    id: 308, name: 'ลิบอง', englishName: 'Lu Meng', forceId: 3, baseId: 6,
    stats: [91, 81, 89, 78, 82], apt: ['S', 'A', 'A', 'B', 'A', 'S'],
    affinity: 125, likedIds: [301, 309], hatedIds: [],
    personality: 'calm', loyalty: 99, rankCommandCap: 11000, skillId: 'braveGeneral',
    bio: 'แม่ทัพผู้ใฝ่ศึกษา บู๊-บุ๋นครบเครื่องแห่งง่อก๊ก',
  },
  {
    id: 309, name: 'ลกซุน', englishName: 'Lu Xun', forceId: 3, baseId: 6,
    stats: [96, 69, 95, 87, 90], apt: ['A', 'A', 'S', 'B', 'A', 'S'],
    affinity: 125, likedIds: [308, 301], hatedIds: [],
    personality: 'calm', loyalty: 100, rankCommandCap: 11000, skillId: 'deepPlot',
    bio: 'ยอดแม่ทัพหนุ่มผู้เผาค่ายเหลียนอิง — อุบายสำเร็จติดคริติคอล 100%',
  },
  {
    id: 310, name: 'เทียเภา', englishName: 'Cheng Pu', forceId: 3, baseId: 9,
    stats: [84, 79, 77, 73, 81], apt: ['A', 'S', 'A', 'B', 'B', 'S'],
    affinity: 125, likedIds: [305, 302], hatedIds: [],
    personality: 'calm', loyalty: 100, rankCommandCap: 10000, skillId: 'ironWall',
    bio: 'ขุนพลอาวุโสสามแผ่นดินผู้พิทักษ์ด่านหับป๋า',
  },
  {
    id: 311, name: 'เล่งทอง', englishName: 'Ling Tong', forceId: 3, baseId: 13,
    stats: [78, 89, 61, 45, 74], apt: ['A', 'S', 'B', 'B', 'C', 'S'],
    affinity: 125, likedIds: [301], hatedIds: [304],
    personality: 'bold', loyalty: 98, rankCommandCap: 9000, skillId: 'sweep',
    bio: 'ขุนพลหนุ่มผู้ห้าวหาญแห่งกังตั๋ง',
  },
  {
    id: 312, name: 'เสียวเกี้ยว', englishName: 'Xiao Qiao', forceId: 3, baseId: 5,
    stats: [45, 22, 74, 72, 95], apt: ['C', 'C', 'B', 'C', 'C', 'B'],
    affinity: 125, spouseId: 302, likedIds: [302], hatedIds: [],
    personality: 'calm', loyalty: 100, rankCommandCap: 6000, skillId: 'music',
    bio: 'ยอดหญิงงามคู่สมรสจิวยี่ — ฟื้นกำลังใจ Will ให้พันธมิตรรอบข้างทุกเทิร์น!',
  },
  {
    id: 313, name: 'เตียวเจียว', englishName: 'Zhang Zhao', forceId: 3, baseId: 5,
    stats: [38, 13, 84, 97, 81], apt: ['C', 'C', 'C', 'C', 'B', 'B'],
    affinity: 125, likedIds: [301], hatedIds: [],
    personality: 'timid', loyalty: 99, rankCommandCap: 6000, skillId: 'harvest',
    bio: 'มหาเสนาบดีฝ่ายในแห่งง่อก๊ก — เชี่ยวชาญการคลังและเสบียงอาหาร',
  },
  {
    id: 314, name: 'ชีเซ่ง', englishName: 'Xu Sheng', forceId: 3, baseId: 9,
    stats: [83, 81, 76, 62, 75], apt: ['A', 'A', 'S', 'B', 'B', 'S'],
    affinity: 125, likedIds: [310, 309], hatedIds: [],
    personality: 'calm', loyalty: 98, rankCommandCap: 9000, skillId: 'ironWall',
    bio: 'แม่ทัพป้องกันเมืองและแม่น้ำแยงซีชั้นยอดของง่อก๊ก',
  },

  // ==================== FREE OFFICERS (ขุนพลอิสระในเกงจิ๋ว — โต้วาทีเกลี้ยกล่อมได้!) ====================
  {
    id: 401, name: 'ชีซี', englishName: 'Xu Shu', forceId: null, baseId: 1,
    stats: [84, 64, 93, 82, 84], apt: ['A', 'A', 'A', 'A', 'B', 'B'],
    affinity: 76, likedIds: [101, 104], hatedIds: [201],
    personality: 'calm', loyalty: 0, rankCommandCap: 9000, skillId: 'deepPlot',
    bio: 'ยอดกุนซือผู้แนะนำขงเบ้งแก่เล่าปี่ เก่งทั้งบุ๋นและบู๊ (อุบายติดคริติคอล 100%)',
  },
  {
    id: 402, name: 'ม้าเลี้ยง', englishName: 'Ma Liang', forceId: null, baseId: 1,
    stats: [55, 24, 87, 89, 86], apt: ['C', 'C', 'B', 'C', 'B', 'B'],
    affinity: 75, likedIds: [104, 101], hatedIds: [],
    personality: 'calm', loyalty: 0, rankCommandCap: 7000, skillId: 'wealth',
    bio: 'คิ้วขาวผู้ปราดเปรื่องแห่งเกงจิ๋ว ยอดนักบริหารและการคลัง (+50% ทอง)',
  },
  {
    id: 403, name: 'ม้าเจ๊ก', englishName: 'Ma Su', forceId: null, baseId: 2,
    stats: [72, 65, 86, 75, 74], apt: ['A', 'B', 'A', 'B', 'A', 'B'],
    affinity: 75, likedIds: [104, 402], hatedIds: [],
    personality: 'bold', loyalty: 0, rankCommandCap: 8000, skillId: 'hundredOuts',
    bio: 'นักยุทธศาสตร์หนุ่มน้องชายม้าเลี้ยง ผู้เชี่ยวชาญตำราพิชัยสงคราม (ร้อยอุบาย)',
  },
  {
    id: 404, name: 'เตียวเจ๊ก', englishName: 'Liao Hua', forceId: null, baseId: 2,
    stats: [78, 79, 58, 52, 68], apt: ['A', 'A', 'B', 'A', 'B', 'B'],
    affinity: 75, likedIds: [102, 101], hatedIds: [],
    personality: 'bold', loyalty: 0, rankCommandCap: 8000, skillId: 'uplift',
    bio: 'ขุนพลแนวหน้าผู้ทรหดแห่งเกงจิ๋ว (ฮึกเหิม ฟื้น Will เมื่อตีศัตรูแตก)',
  },
];

export function createInitialOfficers(): Person[] {
  return RAW_OFFICERS.map((o) => {
    const aptitudes: Record<AptitudeCategory, AptitudeRank> = {
      spear: o.apt[0],
      halberd: o.apt[1],
      bow: o.apt[2],
      cavalry: o.apt[3],
      siege: o.apt[4],
      navy: o.apt[5],
    };
    return {
      id: o.id,
      name: o.name,
      englishName: o.englishName,
      chineseName: o.name,
      forceId: o.forceId,
      baseId: o.baseId,
      unitId: null,
      stats: {
        lead: o.stats[0],
        war: o.stats[1],
        int: o.stats[2],
        pol: o.stats[3],
        cha: o.stats[4],
      },
      aptitudes,
      affinity: o.affinity,
      swornGroupId: o.swornGroupId ?? null,
      spouseId: o.spouseId ?? null,
      likedIds: o.likedIds ?? [],
      hatedIds: o.hatedIds ?? [],
      personality: o.personality,
      loyalty: o.loyalty,
      rankCommandCap: o.rankCommandCap,
      skillId: o.skillId,
      status: o.forceId === null ? 'free' : 'active',
      actionDone: false,
      bio: o.bio,
    };
  });
}
