import { SkillId } from '@san11/core';

export interface SkillMeta {
  id: SkillId;
  kanji: string;
  nameTh: string;
  category: 'move' | 'attack' | 'defense' | 'stratagem' | 'support' | 'domestic';
  summary: string;
}

export const SKILL_CATALOG: Record<SkillId, SkillMeta> = {
  none: { id: 'none', kanji: '—', nameTh: 'ไม่มี', category: 'support', summary: '-' },
  march: { id: 'march', kanji: '行軍', nameTh: 'เดินทัพไว', category: 'move', summary: 'เพิ่มระยะเคลื่อนที่ +4' },
  escape: { id: 'escape', kanji: '遁走', nameTh: 'หลบหลีก ZOC', category: 'move', summary: 'เดินทะลุ Zone of Control (ZOC) ศัตรูได้' },
  fleet: { id: 'fleet', kanji: '操舵', nameTh: 'ชำนาญเรือ', category: 'move', summary: 'เดินทัพบนแม่น้ำ/ทะเล +4' },
  flyingGeneral: { id: 'flyingGeneral', kanji: '飛将', nameTh: 'ขุนพลเหิน', category: 'attack', summary: 'ทะลุ ZOC + คริติคอลทุกเหล่าเมื่อ WAR สูงกว่า' },
  godOfWar: { id: 'godOfWar', kanji: '神将', nameTh: 'เทพสงคราม', category: 'attack', summary: 'โจมตีปกติและท่าไม้ตายติดคริติคอล 100% เมื่อ WAR สูงกว่า' },
  fightingGod: { id: 'fightingGod', kanji: '闘神', nameTh: 'เทพนักรบ', category: 'attack', summary: 'ท่าไม้ตายหอกและง้าวติดคริติคอล 100%' },
  braveGeneral: { id: 'braveGeneral', kanji: '勇将', nameTh: 'ขุนพลกล้า', category: 'attack', summary: 'ท่าไม้ตายติดคริติคอล 100% เมื่อ WAR สูงกว่า' },
  spearGod: { id: 'spearGod', kanji: '槍神', nameTh: 'เทพหอก', category: 'attack', summary: 'ท่าไม้ตายหอกติดคริติคอล 100%' },
  halberdGod: { id: 'halberdGod', kanji: '戟神', nameTh: 'เทพง้าว', category: 'attack', summary: 'ท่าไม้ตายง้าวติดคริติคอล 100%' },
  bowGod: { id: 'bowGod', kanji: '弓神', nameTh: 'เทพธนู', category: 'attack', summary: 'ท่าไม้ตายธนูติดคริติคอล 100%' },
  cavGod: { id: 'cavGod', kanji: '騎神', nameTh: 'เทพม้าศึก', category: 'attack', summary: 'ท่าไม้ตายม้าศึกติดคริติคอล 100%' },
  whiteHorse: { id: 'whiteHorse', kanji: '白馬', nameTh: 'อาชาขาว', category: 'attack', summary: 'ท่าไม้ตายม้าศึกติดคริติคอล 100%' },
  capture: { id: 'capture', kanji: '捕縛', nameTh: 'จับเป็น', category: 'attack', summary: 'ตีทัพศัตรูแตกจับกุมขุนพลได้ 100%' },
  majesty: { id: 'majesty', kanji: '威風', nameTh: 'น่าเกรงขาม', category: 'attack', summary: 'โจมตีลดกำลังใจ (Will) ศัตรูเพิ่ม -20' },
  sweep: { id: 'sweep', kanji: '掃討', nameTh: 'กวาดล้าง', category: 'attack', summary: 'โจมตีลดกำลังใจ (Will) ศัตรูเพิ่ม -10' },
  ironWall: { id: 'ironWall', kanji: '鉄壁', nameTh: 'กำแพงเหล็ก', category: 'defense', summary: 'ป้องกันการโดนโจมตีประสาน (Assist Attack) 100%' },
  indomitable: { id: 'indomitable', kanji: '不屈', nameTh: 'ไม่ยอมแพ้', category: 'defense', summary: 'ลดดาเมจ 35% เมื่อทหารเหลือน้อยกว่า 3,000' },
  adamant: { id: 'adamant', kanji: '金剛', nameTh: 'เพชรแข็ง', category: 'defense', summary: 'สะท้อนความเสียหายที่ต่ำกว่า 500 เป็น 0' },
  rattanArmor: { id: 'rattanArmor', kanji: '藤甲', nameTh: 'เกราะหวาย', category: 'defense', summary: 'ลดดาเมจกายภาพ 50% แต่โดนไฟแรงขึ้น 2 เท่า!' },
  divineStrategy: { id: 'divineStrategy', kanji: '神算', nameTh: 'เทพหยั่งรู้', category: 'stratagem', summary: 'อุบายติด 100% + คริ เมื่อ INT สูงกว่า (ปรับเพดานได้ใน SIRE)' },
  virtualReality: { id: 'virtualReality', kanji: '虚実', nameTh: 'ลวงจริง', category: 'stratagem', summary: 'อุบายติด 100% เมื่อ INT สูงกว่าศัตรู' },
  deepPlot: { id: 'deepPlot', kanji: '深謀', nameTh: 'อุบายลึกซึ้ง', category: 'stratagem', summary: 'อุบายที่สำเร็จติดคริติคอล 100%' },
  insight: { id: 'insight', kanji: '洞察', nameTh: 'ผู้หยั่งรู้ศึก', category: 'stratagem', summary: 'ต้านทานอุบายศัตรูทุกชนิด 100%' },
  counterPlot: { id: 'counterPlot', kanji: '反計', nameTh: 'สะท้อนกล', category: 'stratagem', summary: 'สะท้อนอุบายที่ล้มเหลวกลับใส่ผู้ใช้เมื่อ INT สูงกว่า' },
  fireGod: { id: 'fireGod', kanji: '火神', nameTh: 'เทพอัคคี', category: 'stratagem', summary: 'อุบายไฟติด 100% + ดาเมจไฟ 2× + กันไฟ 100%' },
  chainPlot: { id: 'chainPlot', kanji: '連環', nameTh: 'กลลูกโซ่', category: 'stratagem', summary: 'อุบายชิ่งใส่ศัตรูที่อยู่ประชิดเป้าหมายเพิ่มอีก 1 ทัพ' },
  hundredOuts: { id: 'hundredOuts', kanji: '百出', nameTh: 'ร้อยอุบาย', category: 'stratagem', summary: 'ลดค่า Will ของทุกอุบายเหลือเพียง 1 หน่วย!' },
  ghostGate: { id: 'ghostGate', kanji: '鬼門', nameTh: 'ประตูภูต', category: 'stratagem', summary: 'เพิ่มอานุภาพอุบายพิเศษ' },
  assist: { id: 'assist', kanji: '輔佐', nameTh: 'ผู้ช่วยรบ', category: 'support', summary: 'โอกาสโจมตีประสาน (Assist Attack) 100%' },
  uplift: { id: 'uplift', kanji: '昂揚', nameTh: 'ฮึกเหิม', category: 'support', summary: 'ตีทัพศัตรูแตกฟื้นกำลังใจ Will +10' },
  music: { id: 'music', kanji: '奏楽', nameTh: 'บรรเลงเพลงศึก', category: 'support', summary: 'ฟื้นกำลังใจพันธมิตรรอบข้าง +10 ทุกเทิร์น' },
  wealth: { id: 'wealth', kanji: '富豪', nameTh: 'มั่งคั่ง', category: 'domestic', summary: 'เพิ่มรายได้ภาษีทองคำเมือง +50%' },
  harvest: { id: 'harvest', kanji: '米道', nameTh: 'อุดมสมบูรณ์', category: 'domestic', summary: 'เพิ่มผลผลิตเก็บเกี่ยวข้าว +50%' },
  fame: { id: 'fame', kanji: '名声', nameTh: 'ชื่อเสียง', category: 'domestic', summary: 'เกณฑ์ทหารได้มากขึ้น +50%' },
  benevolence: { id: 'benevolence', kanji: '仁政', nameTh: 'คุณธรรม', category: 'domestic', summary: 'รักษาความภักดีขุนพลในเมือง' },
  craft: { id: 'craft', kanji: '能吏', nameTh: 'ยอดช่าง', category: 'domestic', summary: 'ตีอาวุธได้ผลผลิต 2 เท่า' },
  breed: { id: 'breed', kanji: '繁殖', nameTh: 'ยอดเลี้ยงม้า', category: 'domestic', summary: 'เพาะพันธุ์ม้าศึกได้ 2 เท่า' },
  transportMaster: { id: 'transportMaster', kanji: '搬運', nameTh: 'ยอดลำเลียง', category: 'move', summary: 'กองลำเลียงเดินไกลขึ้น +5' },
};
