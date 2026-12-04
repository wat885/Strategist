import type { Aptitude, BuildingType, TerrainType, TraitId, UnitType } from '../types/game';

export interface TraitInfo {
  id: TraitId;
  name: string;
  description: string;
}

export const TRAITS: Record<TraitId, TraitInfo> = {
  divineStrategy: {
    id: 'divineStrategy',
    name: 'เทพหยั่งรู้',
    description: 'อุบายสำเร็จ 100% เมื่อ INT สูงกว่าศัตรู + เพิ่มพลังอุบายไฟ 40%',
  },
  godOfWar: {
    id: 'godOfWar',
    name: 'เทพสงคราม',
    description: 'ท่าไม้ตายติดคริติคอล +35% เมื่อค่า WAR สูงกว่าศัตรู',
  },
  fierceGeneral: {
    id: 'fierceGeneral',
    name: 'ขุนพลคำราม',
    description: 'ท่าไม้ตายทัพหอกมีโอกาสทำให้ศัตรูสับสนสูงขึ้น +35%',
  },
  insight: {
    id: 'insight',
    name: 'ผู้หยั่งรู้ศึก',
    description: 'ภูมิคุ้มกันอุบายปั่นป่วนและลดความเสียหายจากไฟ 50%',
  },
  benevolence: {
    id: 'benevolence',
    name: 'เมตตาธรรม',
    description: 'เกณฑ์ทหารได้เพิ่ม 25% และเพิ่มกำลังใจทัพพันธมิตรใกล้เคียงทุกเทิร์น',
  },
  vanguard: {
    id: 'vanguard',
    name: 'จอมทัพไร้เทียมทาน',
    description: 'ลดค่า Will ท่าไม้ตายและอุบายลง 5 หน่วย + เพิ่มพลังตีทัพรอบข้าง 10%',
  },
  deepCounsel: {
    id: 'deepCounsel',
    name: 'สะท้อนกล',
    description: 'อุบายศัตรูที่พลาดจะสะท้อนกลับใส่ผู้ร่ายทันที',
  },
  ironWall: {
    id: 'ironWall',
    name: 'กำแพงเหล็ก',
    description: 'ลดความเสียหายที่ได้รับจากการโจมตีปกติและท่าไม้ตายลง 18%',
  },
  swiftCavalry: {
    id: 'swiftCavalry',
    name: 'ม้าศึกสายฟ้า',
    description: 'ทัพม้าเดินไกลขึ้น +1 ช่อง และท่าชาร์จทะลวงแรงขึ้น 20%',
  },
  brilliantMind: {
    id: 'brilliantMind',
    name: 'ปราชญ์อัจฉริยะ',
    description: 'เพิ่มอัตราสำเร็จของอุบายทั้งหมด +15% และเริ่มต้นโต้วาทีด้วยเกจโทสะ +25',
  },
};

export const APTITUDE_MULTIPLIER: Record<Aptitude, number> = {
  S: 1.25,
  A: 1.1,
  B: 0.95,
  C: 0.8,
};

export interface UnitTypeInfo {
  id: UnitType;
  name: string;
  shortName: string;
  range: number;
  tacticName: string;
  tacticWillCost: number;
  tacticDesc: string;
  strongAgainst: UnitType;
}

export const UNIT_TYPES: Record<UnitType, UnitTypeInfo> = {
  spear: {
    id: 'spear',
    name: 'ทัพหอก',
    shortName: 'หอก',
    range: 1,
    tacticName: 'แทงทะลวง',
    tacticWillCost: 18,
    tacticDesc: 'โจมตีแรง 1.35x และผลักศัตรูถอย 1 ช่อง พร้อมโอกาสทำให้สับสน',
    strongAgainst: 'cavalry',
  },
  halberd: {
    id: 'halberd',
    name: 'ทัพง้าว',
    shortName: 'ง้าว',
    range: 1,
    tacticName: 'กวาดวงกว้าง',
    tacticWillCost: 20,
    tacticDesc: 'กวาดโจมตีศัตรูรอบตัวทุกช่อง (AoE) พร้อมป้องกันสูง',
    strongAgainst: 'spear',
  },
  bow: {
    id: 'bow',
    name: 'ทัพธนู',
    shortName: 'ธนู',
    range: 2,
    tacticName: 'ศรเพลิง',
    tacticWillCost: 18,
    tacticDesc: 'ยิงระยะไกล 2 ช่อง แรง 1.25x และจุดไฟเผาพื้นที่เป้าหมาย',
    strongAgainst: 'halberd',
  },
  cavalry: {
    id: 'cavalry',
    name: 'ทัพม้าศึก',
    shortName: 'ม้า',
    range: 1,
    tacticName: 'ชาร์จทะลวง',
    tacticWillCost: 20,
    tacticDesc: 'พุ่งชนแรง 1.45x (ยิ่งแรงบนที่ราบ/ถนน) และลดกำลังใจศัตรู',
    strongAgainst: 'bow',
  },
};

export function getWeaponMatchupMultiplier(attacker: UnitType, defender: UnitType): number {
  if (UNIT_TYPES[attacker].strongAgainst === defender) return 1.25;
  if (UNIT_TYPES[defender].strongAgainst === attacker) return 0.85;
  return 1.0;
}

export function getTerrainDefenseBonus(terrain: TerrainType): number {
  switch (terrain) {
    case 'forest':
      return 0.15;
    case 'mountain':
      return 0.25;
    case 'city':
      return 0.3;
    case 'bridge':
      return 0.05;
    default:
      return 0;
  }
}

export interface BuildingInfo {
  type: BuildingType;
  name: string;
  shortLabel: string;
  goldCost: number;
  apCost: number;
  maxHp: number;
  isField: boolean;
  description: string;
}

export const BUILDINGS: Record<BuildingType, BuildingInfo> = {
  market: {
    type: 'market',
    name: 'ตลาดการค้า',
    shortLabel: 'ตลาด',
    goldCost: 300,
    apCost: 15,
    maxHp: 300,
    isField: false,
    description: 'ผลิตเงิน +350 ทุกต้นเดือน',
  },
  farm: {
    type: 'farm',
    name: 'นาข้าว',
    shortLabel: 'นา',
    goldCost: 300,
    apCost: 15,
    maxHp: 300,
    isField: false,
    description: 'เก็บเกี่ยวเสบียง +2,200 ทุก 3 เทิร์น (ทุกเดือน)',
  },
  barracks: {
    type: 'barracks',
    name: 'ค่ายเกณฑ์ทหาร',
    shortLabel: 'ค่าย',
    goldCost: 400,
    apCost: 15,
    maxHp: 400,
    isField: false,
    description: 'ปลดล็อกคำสั่งเกณฑ์ทหารในเมือง',
  },
  forge: {
    type: 'forge',
    name: 'โรงตีเหล็ก',
    shortLabel: 'เหล็ก',
    goldCost: 450,
    apCost: 15,
    maxHp: 400,
    isField: false,
    description: 'ผลิตอาวุธ หอก/ง้าว/ธนู ได้ครั้งละ +2,000 ชิ้น',
  },
  stable: {
    type: 'stable',
    name: 'คอกม้าศึก',
    shortLabel: 'ม้า',
    goldCost: 450,
    apCost: 15,
    maxHp: 400,
    isField: false,
    description: 'ผลิตม้าศึกได้ครั้งละ +2,000 ตัว',
  },
  academy: {
    type: 'academy',
    name: 'สำนักบัณฑิต',
    shortLabel: 'บัณฑิต',
    goldCost: 500,
    apCost: 20,
    maxHp: 350,
    isField: false,
    description: 'เพิ่มอัตราสำเร็จอุบายทั้งฝ่าย +10% และฟื้น AP +10 ต่อเทิร์น',
  },
  watchtower: {
    type: 'watchtower',
    name: 'หอธนู',
    shortLabel: 'หอธนู',
    goldCost: 350,
    apCost: 10,
    maxHp: 500,
    isField: true,
    description: 'ยิงธนูอัตโนมัติใส่ทัพศัตรูในระยะ 2 ช่องทุกเทิร์น',
  },
  fireTrap: {
    type: 'fireTrap',
    name: 'กับดักไฟ',
    shortLabel: 'กับดักไฟ',
    goldCost: 250,
    apCost: 10,
    maxHp: 150,
    isField: true,
    description: 'จุดระเบิดเพลิงเผาศัตรูรอบช่องเมื่อถูกโจมตีหรือโดนอุบายไฟ',
  },
};

export const TERRAIN_LABELS: Record<TerrainType, string> = {
  plain: 'ที่ราบ',
  forest: 'ป่าทึบ (+15% ป้องกัน / ติดไฟง่าย)',
  mountain: 'ภูเขา (+25% ป้องกัน / ม้าผ่านไม่ได้)',
  river: 'แม่น้ำ (เดินช้า)',
  bridge: 'สะพานข้ามแม่น้ำ',
  road: 'ถนนหลวง',
  city: 'ตัวเมือง',
  buildSlot: 'พื้นที่พัฒนาเมือง',
};
