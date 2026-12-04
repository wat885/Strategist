/**
 * Core San11PK Reverse-Engineered Enumerations & Constants
 * Clean-room schema mirroring Romance of the Three Kingdoms XI (Power Up Kit).
 */

export enum TerrainId {
  Grass = 0,        // ทุ่งหญ้า / ที่ราบ
  Earth = 1,        // พื้นดิน
  Sand = 2,         // ทราย
  Wetland = 3,      // หนองน้ำ
  Poison = 4,       // บึงพิษ
  Forest = 5,       // ป่าทึบ
  MountainPath = 6, // ทางเขาแคบ
  Highland = 7,     // ที่ราบสูง
  Ford = 8,         // หาดตื้น (ข้ามน้ำได้)
  Road = 9,         // ถนนหลวง
  Cliff = 10,       // หน้าผา (ผ่านไม่ได้)
  River = 11,       // แม่น้ำ (ใช้เรือ)
  Sea = 12,         // ทะเล / แม่น้ำกว้าง
  Bridge = 13,      // สะพาน
  BaseTile = 14,    // ตัวเมือง / ด่าน / ท่าเรือ
  DevSlot = 15,     // ช่องพัฒนาเศรษฐกิจรอบเมือง
  Landing = 16,     // หาดลงเรือ / จุดขึ้นบกริมแม่น้ำ (จุดเดียวที่ขึ้น-ลงน้ำได้นอกเหนือจากท่าเรือ/หาดตื้น/สะพาน)
}

export enum WeaponId {
  Sword = 'sword',           // ดาบ (ฉุกเฉินไม่มีอาวุธ)
  Spear = 'spear',           // หอก
  Halberd = 'halberd',       // ง้าว
  Bow = 'bow',               // ธนู/หน้าไม้
  Cavalry = 'cavalry',       // ม้าศึก
  Ram = 'ram',               // รถกระทุ้งประตู
  Tower = 'tower',           // หอตีเมือง
  Catapult = 'catapult',     // เครื่องยิงหิน
  Juggernaut = 'juggernaut', // รถพ่นไฟ (木獣)
  Transport = 'transport',   // กองลำเลียง
}

export enum ShipId {
  Raft = 'raft',           // แพ/เรือเดินเท้า
  TowerShip = 'towerShip', // เรือหอรบ (楼船)
  Warship = 'warship',     // เรือประจัญบาน (闘艦)
}

export type AptitudeCategory = 'spear' | 'halberd' | 'bow' | 'cavalry' | 'siege' | 'navy';
export type AptitudeRank = 'C' | 'B' | 'A' | 'S';
export type Personality = 'timid' | 'calm' | 'bold' | 'reckless';
export type BaseType = 'city' | 'gate' | 'port';
export type UnitStatus = 'normal' | 'confused' | 'stunned' | 'routed';
export type OfficerStatus = 'active' | 'deployed' | 'moving' | 'captive' | 'free' | 'dead';
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type WindDirection = 0 | 1 | 2 | 3 | 4 | 5; // 6 hex directions

export type FacilityType =
  | 'market'
  | 'farm'
  | 'barracks'
  | 'forge'
  | 'stable'
  | 'workshop'
  | 'shipyard'
  | 'mint'
  | 'granary'
  | 'academy';

export type FieldStructureType =
  | 'camp'
  | 'fort'
  | 'watchtower'
  | 'drumPlatform'
  | 'musicPlatform'
  | 'fireTrap'
  | 'fireBall'
  | 'flameOrb';

export type TacticId =
  | 'normal_melee'
  | 'normal_ranged'
  | 'spear_thrust'      // 突刺 (B) push 1
  | 'spear_spiral'      // 螺旋突 (A) confuse chance
  | 'spear_dual'        // 二段突 (S) push 2
  | 'halberd_pull'      // 熊手 (B) pull
  | 'halberd_sweep'     // 横凪 (A) 3-tile arc
  | 'halberd_whirl'     // 旋風 (S) 6-tile AoE
  | 'bow_fire'          // 火矢 (B) ignite
  | 'bow_pierce'        // 貫矢 (A) 2-tile line
  | 'bow_rain'          // 乱射 (S) AoE rain
  | 'cav_charge'        // 突撃 (B) high dmg
  | 'cav_break'         // 突破 (A) push/follow
  | 'cav_trample'       // 突進 (S) heavy dmg + injury chance
  | 'siege_ram'         // 破砕 (Ram vs base)
  | 'siege_catapult'    // 投石 (Catapult AoE)
  | 'siege_flame'       // 火焔 (Juggernaut fire)
  | 'naval_arrow'       // น้ำ-ยิงไฟ
  | 'naval_ram';        // น้ำ-พุ่งชน

export type StratagemId =
  | 'fire'       // 火計 (วางเพลิง)
  | 'confuse'    // 偽報/撹乱 (ปั่นป่วน/สับสน)
  | 'misinform'  // 偽報 (หลอกถอย)
  | 'ambush'     // 伏兵 (ซุ่มโจมตีในป่า)
  | 'rally'      // 鼓舞 (ปลุกใจพันธมิตร)
  | 'extinguish';// 消火 (ดับไฟ)

/**
 * Core San11PK Skills (Event-Driven Architecture ready to expand to all 100 slots)
 */
export type SkillId =
  | 'none'
  // Movement
  | 'march'          // 行軍 (+4 Move)
  | 'escape'         // 遁走 (Ignore ZOC)
  | 'fleet'          // 操舵 (+4 Naval Move)
  // Offense & Crit
  | 'flyingGeneral'  // 飛将 (ลิโป้: Ignore ZOC + Crit when WAR > target)
  | 'godOfWar'       // 神将 (กวนอู: Crit normal & tactics when WAR > target)
  | 'fightingGod'    // 闘神 (เตียวหุย: Crit Spear & Halberd)
  | 'braveGeneral'   // 勇将 (ซุนเซ็ก/เตียวเลี้ยว: Crit tactics when WAR > target)
  | 'spearGod'       // 槍神
  | 'halberdGod'     // 戟神
  | 'bowGod'         // 弓神 (ฮองตง)
  | 'cavGod'         // 騎神 (ม้าเฉียว)
  | 'whiteHorse'     // 白馬 (จูล่ง/กองซุนจ้าน: Cav archery crit)
  | 'capture'        // 捕縛 (จับกุม 100%)
  | 'majesty'        // 威風 (เตียวเลี้ยว: ลดกำลังใจศัตรู -20)
  | 'sweep'          // 掃討 (ลดกำลังใจศัตรู -10)
  // Defense
  | 'ironWall'       // 鉄壁 (ไม่โดนตีประสาน)
  | 'indomitable'    // 不屈 (กันดาเมจเมื่อทหาร < 3,000)
  | 'adamant'        // 金剛 (กันดาเมจ < 500)
  | 'rattanArmor'    // 藤甲 (ลดดาเมจกายภาพ 50%, โดนไฟ x2)
  // Stratagem
  | 'divineStrategy' // 神算 (ขงเบ้ง: อุบาย 100% + คริ เมื่อ INT > target)
  | 'virtualReality' // 虚実 (โจโฉ: อุบาย 100% เมื่อ INT > target)
  | 'deepPlot'       // 深謀 (สุมาอี้/กุยแก: อุบายสำเร็จ = คริ)
  | 'insight'        // 洞察 (จูล่ง: ต้านทานทุกอุบาย 100%)
  | 'counterPlot'    // 反計 (สุมาอี้: สะท้อนอุบายเมื่อล้มเหลวและ INT สูงกว่า)
  | 'fireGod'        // 火神 (จิวยี่: ไฟ 100% + ดาเมจไฟ x2 + กันไฟ)
  | 'chainPlot'      // 連環 (บังทอง: อุบายชิ่งโดนศัตรูติดกัน)
  | 'hundredOuts'    // 百出 (ซุนฮิว: ค่า Will อุบายเหลือ 1)
  | 'ghostGate'      // 鬼門 (อุบายแรงพิเศษ)
  // Support & Domestic
  | 'assist'         // 輔佐 (ตีประสาน 100%)
  | 'uplift'         // 昂揚 (ฆ่าทัพฟื้น Will +10)
  | 'music'          // 奏楽 (ฟื้น Will รอบตัวทุกเทิร์น)
  | 'wealth'         // 富豪 (+50% ทอง)
  | 'harvest'        // 米道 (+50% ข้าว)
  | 'fame'           // 名声 (+50% เกณฑ์ทหาร)
  | 'benevolence'    // 仁政 (ขุนพลไม่ลด Loyalty)
  | 'craft'          // 能吏 (ผลิตอาวุธ x2)
  | 'breed'          // 繁殖 (ผลิตม้า x2)
  | 'transportMaster'; // 搬運 (+5 Move กองลำเลียง)

export type TechBranch =
  | 'spear'
  | 'halberd'
  | 'bow'
  | 'cavalry'
  | 'training'
  | 'defense'
  | 'fire'
  | 'admin';

export type TechId =
  | 'spear_1' | 'spear_2' | 'spear_3' | 'spear_4'
  | 'halberd_1' | 'halberd_2' | 'halberd_3' | 'halberd_4'
  | 'bow_1' | 'bow_2' | 'bow_3' | 'bow_4'
  | 'cav_1' | 'cav_2' | 'cav_3' | 'cav_4'
  | 'train_1' | 'train_2' | 'train_3' | 'train_4'
  | 'def_1' | 'def_2' | 'def_3' | 'def_4'
  | 'fire_1' | 'fire_2' | 'fire_3' | 'fire_4'
  | 'admin_1' | 'admin_2' | 'admin_3' | 'admin_4';

/**
 * PK2.2-Inspired Hook Function IDs (San11 Reverse-Engineering Hook Registry)
 */
export enum HookId {
  FUNC_100_BUILD_COST = 100,
  FUNC_150_CITY_GOLD_INCOME = 150,
  FUNC_151_CITY_FOOD_INCOME = 151,
  FUNC_152_UNIT_FOOD_CONSUMPTION = 152,
  FUNC_163_UNIT_ATK_DEF = 163,
  FUNC_168_UNIT_MOVE_COST = 168,
  FUNC_206_STRATAGEM_CHANCE = 206,
  FUNC_209_ATTACK_DAMAGE = 209,
  FUNC_210_COUNTER_DAMAGE = 210,
  FUNC_211_CAPTURE_CHANCE = 211,
  FUNC_212_FIRE_DAMAGE = 212,
  FUNC_255_AI_DISPATCH = 255,
}

export type HookPresetId = 'san11pk_vanilla' | 'sire_balanced';

export const APTITUDE_MULTIPLIER: Record<AptitudeRank, number> = {
  S: 1.0,
  A: 0.9,
  B: 0.8,
  C: 0.7,
};

export const APTITUDE_ORDER: Record<AptitudeRank, number> = {
  C: 0,
  B: 1,
  A: 2,
  S: 3,
};

export const PERSONALITY_STRATAGEM_OFFSET: Record<Personality, number> = {
  timid: -3,
  calm: -1,
  bold: 1,
  reckless: 3,
};

/**
 * San11 Weapon Base Stat Weights & Movement Points
 */
export interface WeaponSpec {
  id: WeaponId;
  name: string;
  nameTh: string;
  aptitudeCategory: AptitudeCategory | null;
  atkWeight: number;
  defWeight: number;
  baseMove: number;
  minRange: number;
  maxRange: number;
  tactics: TacticId[];
}

export const WEAPON_SPECS: Record<WeaponId, WeaponSpec> = {
  [WeaponId.Sword]: {
    id: WeaponId.Sword, name: 'Sword', nameTh: 'ทหารดาบ', aptitudeCategory: null,
    atkWeight: 0.65, defWeight: 0.65, baseMove: 22, minRange: 1, maxRange: 1,
    tactics: ['normal_melee'],
  },
  [WeaponId.Spear]: {
    id: WeaponId.Spear, name: 'Spear', nameTh: 'ทัพหอก', aptitudeCategory: 'spear',
    atkWeight: 0.95, defWeight: 0.95, baseMove: 24, minRange: 1, maxRange: 1,
    tactics: ['normal_melee', 'spear_thrust', 'spear_spiral', 'spear_dual'],
  },
  [WeaponId.Halberd]: {
    id: WeaponId.Halberd, name: 'Halberd', nameTh: 'ทัพง้าว', aptitudeCategory: 'halberd',
    atkWeight: 0.90, defWeight: 1.08, baseMove: 22, minRange: 1, maxRange: 1,
    tactics: ['normal_melee', 'halberd_pull', 'halberd_sweep', 'halberd_whirl'],
  },
  [WeaponId.Bow]: {
    id: WeaponId.Bow, name: 'Crossbow', nameTh: 'ทัพธนู', aptitudeCategory: 'bow',
    atkWeight: 0.92, defWeight: 0.80, baseMove: 22, minRange: 1, maxRange: 2,
    tactics: ['normal_ranged', 'bow_fire', 'bow_pierce', 'bow_rain'],
  },
  [WeaponId.Cavalry]: {
    id: WeaponId.Cavalry, name: 'Cavalry', nameTh: 'ทัพม้าศึก', aptitudeCategory: 'cavalry',
    atkWeight: 1.08, defWeight: 0.88, baseMove: 32, minRange: 1, maxRange: 1,
    tactics: ['normal_melee', 'cav_charge', 'cav_break', 'cav_trample'],
  },
  [WeaponId.Ram]: {
    id: WeaponId.Ram, name: 'Battering Ram', nameTh: 'รถกระทุ้งประตู', aptitudeCategory: 'siege',
    atkWeight: 0.95, defWeight: 0.82, baseMove: 16, minRange: 1, maxRange: 1,
    tactics: ['siege_ram'],
  },
  [WeaponId.Tower]: {
    id: WeaponId.Tower, name: 'Siege Tower', nameTh: 'หอตีเมือง', aptitudeCategory: 'siege',
    atkWeight: 0.95, defWeight: 0.85, baseMove: 16, minRange: 1, maxRange: 2,
    tactics: ['normal_ranged', 'bow_fire'],
  },
  [WeaponId.Catapult]: {
    id: WeaponId.Catapult, name: 'Catapult', nameTh: 'เครื่องยิงหิน', aptitudeCategory: 'siege',
    atkWeight: 1.05, defWeight: 0.72, baseMove: 16, minRange: 2, maxRange: 3,
    tactics: ['siege_catapult'],
  },
  [WeaponId.Juggernaut]: {
    id: WeaponId.Juggernaut, name: 'Juggernaut', nameTh: 'รถพ่นไฟ', aptitudeCategory: 'siege',
    atkWeight: 1.02, defWeight: 0.80, baseMove: 18, minRange: 1, maxRange: 2,
    tactics: ['siege_flame'],
  },
  [WeaponId.Transport]: {
    id: WeaponId.Transport, name: 'Transport', nameTh: 'กองลำเลียง', aptitudeCategory: null,
    atkWeight: 0.45, defWeight: 0.55, baseMove: 24, minRange: 1, maxRange: 1,
    tactics: [],
  },
};

export interface TacticSpec {
  id: TacticId;
  name: string;
  nameTh: string;
  dmgCoeff: number;
  willCost: number;
  requiredAptitude: AptitudeRank | null;
  minRange: number;
  maxRange: number;
  isRanged: boolean;
  isAoE?: boolean;
  pushesTarget?: number;
  causesConfuse?: boolean;
  ignitesTile?: boolean;
  siegeBuildingMultiplier?: number;
}

export const TACTIC_SPECS: Record<TacticId, TacticSpec> = {
  normal_melee: {
    id: 'normal_melee', name: 'Attack', nameTh: 'โจมตีประชิด',
    dmgCoeff: 10, willCost: 0, requiredAptitude: null, minRange: 1, maxRange: 1, isRanged: false,
  },
  normal_ranged: {
    id: 'normal_ranged', name: 'Volley', nameTh: 'ยิงธนู',
    dmgCoeff: 0, willCost: 0, requiredAptitude: null, minRange: 1, maxRange: 2, isRanged: true,
  },
  spear_thrust: {
    id: 'spear_thrust', name: 'Thrust', nameTh: 'หอกทะลวง (ผลักถอย)',
    dmgCoeff: 25, willCost: 15, requiredAptitude: 'B', minRange: 1, maxRange: 1, isRanged: false, pushesTarget: 1,
  },
  spear_spiral: {
    id: 'spear_spiral', name: 'Spiral Spear', nameTh: 'หอกควงสว่าน (สับสน)',
    dmgCoeff: 30, willCost: 20, requiredAptitude: 'A', minRange: 1, maxRange: 1, isRanged: false, causesConfuse: true,
  },
  spear_dual: {
    id: 'spear_dual', name: 'Dual Thrust', nameTh: 'หอกสองจังหวะ (ผลักไกล)',
    dmgCoeff: 35, willCost: 25, requiredAptitude: 'S', minRange: 1, maxRange: 1, isRanged: false, pushesTarget: 2,
  },
  halberd_pull: {
    id: 'halberd_pull', name: 'Bear Claw', nameTh: 'ง้าวเกี่ยวรั้ง',
    dmgCoeff: 25, willCost: 15, requiredAptitude: 'B', minRange: 1, maxRange: 1, isRanged: false,
  },
  halberd_sweep: {
    id: 'halberd_sweep', name: 'Horizontal Sweep', nameTh: 'ง้าวกวาด 3 ทิศ',
    dmgCoeff: 30, willCost: 20, requiredAptitude: 'A', minRange: 1, maxRange: 1, isRanged: false, isAoE: true,
  },
  halberd_whirl: {
    id: 'halberd_whirl', name: 'Whirlwind', nameTh: 'พายุง้าวรอบตัว',
    dmgCoeff: 33, willCost: 25, requiredAptitude: 'S', minRange: 1, maxRange: 1, isRanged: false, isAoE: true,
  },
  bow_fire: {
    id: 'bow_fire', name: 'Fire Arrow', nameTh: 'ศรเพลิง',
    dmgCoeff: 10, willCost: 15, requiredAptitude: 'B', minRange: 1, maxRange: 2, isRanged: true, ignitesTile: true,
  },
  bow_pierce: {
    id: 'bow_pierce', name: 'Piercing Arrow', nameTh: 'ศรทะลุแถว',
    dmgCoeff: 20, willCost: 20, requiredAptitude: 'A', minRange: 1, maxRange: 2, isRanged: true, isAoE: true,
  },
  bow_rain: {
    id: 'bow_rain', name: 'Arrow Rain', nameTh: 'ห่าฝนธนู AoE',
    dmgCoeff: 25, willCost: 25, requiredAptitude: 'S', minRange: 2, maxRange: 2, isRanged: true, isAoE: true,
  },
  cav_charge: {
    id: 'cav_charge', name: 'Charge', nameTh: 'ม้าชาร์จประจัญบาน',
    dmgCoeff: 30, willCost: 15, requiredAptitude: 'B', minRange: 1, maxRange: 1, isRanged: false,
  },
  cav_break: {
    id: 'cav_break', name: 'Breakthrough', nameTh: 'ม้าฝ่าวงล้อม',
    dmgCoeff: 35, willCost: 20, requiredAptitude: 'A', minRange: 1, maxRange: 1, isRanged: false, pushesTarget: 1,
  },
  cav_trample: {
    id: 'cav_trample', name: 'Grand Stampede', nameTh: 'ม้าศึกเหยียบย่ำ',
    dmgCoeff: 40, willCost: 25, requiredAptitude: 'S', minRange: 1, maxRange: 1, isRanged: false, pushesTarget: 1,
  },
  siege_ram: {
    id: 'siege_ram', name: 'Smash Gate', nameTh: 'กระทุ้งกำแพงเมือง',
    dmgCoeff: 20, willCost: 15, requiredAptitude: null, minRange: 1, maxRange: 1, isRanged: false, siegeBuildingMultiplier: 2.5,
  },
  siege_catapult: {
    id: 'siege_catapult', name: 'Boulder Barrage', nameTh: 'ยิงหินถล่ม AoE',
    dmgCoeff: 35, willCost: 20, requiredAptitude: null, minRange: 2, maxRange: 3, isRanged: true, isAoE: true, siegeBuildingMultiplier: 2.0,
  },
  siege_flame: {
    id: 'siege_flame', name: 'Dragon Flame', nameTh: 'พ่นเพลิงมังกร',
    dmgCoeff: 25, willCost: 20, requiredAptitude: null, minRange: 1, maxRange: 2, isRanged: true, ignitesTile: true, siegeBuildingMultiplier: 1.8,
  },
  naval_arrow: {
    id: 'naval_arrow', name: 'Naval Fire Volley', nameTh: 'เรือยิงศรเพลิง',
    dmgCoeff: 20, willCost: 15, requiredAptitude: null, minRange: 1, maxRange: 2, isRanged: true, ignitesTile: true,
  },
  naval_ram: {
    id: 'naval_ram', name: 'Naval Ram', nameTh: 'เรือประจัญบานพุ่งชน',
    dmgCoeff: 30, willCost: 20, requiredAptitude: 'A', minRange: 1, maxRange: 1, isRanged: false, pushesTarget: 1,
  },
};
