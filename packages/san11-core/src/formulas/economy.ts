import {
  Base,
  Facility,
  Force,
  FormulaTrace,
  FormulaTraceStep,
  GameState,
  Unit,
} from '../schema/entities.js';
import {
  FacilityType,
  FieldStructureType,
  HookId,
  TechBranch,
  TechId,
} from '../schema/enums.js';
import { PKHookRegistry } from '../hooks/registry.js';
import { hexDistance } from '../map/hexGrid.js';

export interface FacilitySpec {
  type: FacilityType;
  name: string;
  nameTh: string;
  goldCost: number;
  apCost: number;
  maxHp: number;
  canAbsorb: boolean; // PUK Lv.1 -> Lv.2 -> Lv.3
  baseGoldIncome?: number;
  baseFoodIncome?: number;
  description: string;
}

export const FACILITY_SPECS: Record<FacilityType, FacilitySpec> = {
  market: {
    type: 'market', name: 'Market', nameTh: 'ตลาดการค้า',
    goldCost: 200, apCost: 20, maxHp: 300, canAbsorb: true, baseGoldIncome: 350,
    description: 'เพิ่มรายได้ทองทุกวันที่ 1 ของเดือน (รวมร่าง PUK ได้ถึง Lv.3)',
  },
  farm: {
    type: 'farm', name: 'Farm', nameTh: 'นาข้าว',
    goldCost: 200, apCost: 20, maxHp: 300, canAbsorb: true, baseFoodIncome: 4500,
    description: 'เพิ่มผลผลิตข้าวประจำปีในวันที่ 1 เดือน 7 (รวมร่าง PUK ได้ถึง Lv.3)',
  },
  barracks: {
    type: 'barracks', name: 'Barracks', nameTh: 'ค่ายเกณฑ์ทหาร',
    goldCost: 300, apCost: 20, maxHp: 400, canAbsorb: true,
    description: 'ปลดล็อกและเพิ่มจำนวนเกณฑ์ทหารต่อครั้ง',
  },
  forge: {
    type: 'forge', name: 'Blacksmith', nameTh: 'โรงตีเหล็ก',
    goldCost: 300, apCost: 20, maxHp: 400, canAbsorb: true,
    description: 'ผลิตหอก ง้าว และหน้าไม้ให้คลังเมือง',
  },
  stable: {
    type: 'stable', name: 'Stable', nameTh: 'คอกม้าศึก',
    goldCost: 350, apCost: 20, maxHp: 400, canAbsorb: true,
    description: 'เพาะพันธุ์ม้าศึกให้คลังเมือง',
  },
  workshop: {
    type: 'workshop', name: 'Workshop', nameTh: 'โรงเครื่องตีเมือง',
    goldCost: 500, apCost: 30, maxHp: 450, canAbsorb: false,
    description: 'ผลิตรถกระทุ้ง เครื่องยิงหิน และรถพ่นไฟ',
  },
  shipyard: {
    type: 'shipyard', name: 'Shipyard', nameTh: 'อู่ต่อเรือ',
    goldCost: 450, apCost: 30, maxHp: 450, canAbsorb: false,
    description: 'ต่อเรือหอรบและเรือประจัญบาน',
  },
  mint: {
    type: 'mint', name: 'Mint', nameTh: 'โรงกษาปณ์',
    goldCost: 600, apCost: 30, maxHp: 500, canAbsorb: false,
    description: 'เพิ่มรายได้ตลาดรอบข้าง (ระยะ 1 ช่อง) +50% แบบ San11PK!',
  },
  granary: {
    type: 'granary', name: 'Granary', nameTh: 'ยุ้งฉางหลวง',
    goldCost: 600, apCost: 30, maxHp: 500, canAbsorb: false,
    description: 'เพิ่มผลผลิตนาข้าวรอบข้าง (ระยะ 1 ช่อง) +50% แบบ San11PK!',
  },
  academy: {
    type: 'academy', name: 'Academy', nameTh: 'สำนักบัณฑิต',
    goldCost: 450, apCost: 25, maxHp: 400, canAbsorb: false,
    description: 'เพิ่ม Tech Points (TP) รายเดือน +40 และช่วยค้นหาขุนพล',
  },
};

export interface FieldStructureSpec {
  type: FieldStructureType;
  nameTh: string;
  goldCost: number;
  maxHp: number;
  description: string;
}

export const FIELD_STRUCTURE_SPECS: Record<FieldStructureType, FieldStructureSpec> = {
  camp: {
    type: 'camp', nameTh: 'ค่ายเสบียง (陣)', goldCost: 300, maxHp: 500,
    description: 'ลดการบริโภคเสบียงกองทัพรอบข้าง 30%',
  },
  fort: {
    type: 'fort', nameTh: 'ป้อมปราการ (砦)', goldCost: 450, maxHp: 850,
    description: 'สร้าง ZOC ขวางศัตรูและยิงโต้ตอบ',
  },
  watchtower: {
    type: 'watchtower', nameTh: 'หอธนู (箭楼)', goldCost: 350, maxHp: 500,
    description: 'ยิงธนูอัตโนมัติใส่ศัตรูในระยะ 2 ช่องทุกเทิร์น',
  },
  drumPlatform: {
    type: 'drumPlatform', nameTh: 'หอกลองศึก (太鼓台)', goldCost: 350, maxHp: 400,
    description: 'เพิ่ม ScalePart พลังโจมตี +15% ให้พันธมิตรในระยะ 3 ช่อง',
  },
  musicPlatform: {
    type: 'musicPlatform', nameTh: 'แท่นดนตรี (軍楽台)', goldCost: 350, maxHp: 400,
    description: 'ฟื้นฟูกำลังใจ (Will) +12 ให้พันธมิตรในระยะ 2 ช่องทุกเทิร์น',
  },
  fireTrap: {
    type: 'fireTrap', nameTh: 'หลุมไฟ (火種)', goldCost: 150, maxHp: 100,
    description: 'กับดักไฟ ระเบิดลูกโซ่เมื่อโดนจุดไฟ',
  },
  fireBall: {
    type: 'fireBall', nameTh: 'ลูกไฟเพลิง (火球)', goldCost: 200, maxHp: 120,
    description: 'กับดักลูกไฟแรงสูง ระเบิดลูกโซ่เป็นโดมิโน',
  },
  flameOrb: {
    type: 'flameOrb', nameTh: 'ระเบิดอัคคี (業火種)', goldCost: 350, maxHp: 120,
    description: 'ระเบิดลูกโซ่รัศมี 2 ช่อง ล้างผลาญทั้งแนวรบ!',
  },
};

export interface TechSpec {
  id: TechId;
  branch: TechBranch;
  tier: 1 | 2 | 3 | 4;
  nameTh: string;
  tpCost: number;
  goldCost: number;
  prerequisite?: TechId;
  summary: string;
}

export const TECH_TREE: TechSpec[] = [
  // Spear
  { id: 'spear_1', branch: 'spear', tier: 1, nameTh: 'หอกฝึกหัด', tpCost: 300, goldCost: 300, summary: 'เพิ่มประสิทธิภาพท่าหอก +5%' },
  { id: 'spear_2', branch: 'spear', tier: 2, nameTh: 'หอกชำนาญศึก', tpCost: 600, goldCost: 500, prerequisite: 'spear_1', summary: 'ทัพหอก ATK +5 และดาเมจ ×1.10' },
  { id: 'spear_3', branch: 'spear', tier: 3, nameTh: 'หอกประจัญบาน', tpCost: 1000, goldCost: 800, prerequisite: 'spear_2', summary: 'ลดค่า Will ท่าหอกลง 5' },
  { id: 'spear_4', branch: 'spear', tier: 4, nameTh: 'หอกหัวกะทิ', tpCost: 1500, goldCost: 1200, prerequisite: 'spear_3', summary: 'ทัพหอก ATK/DEF +8 และดาเมจ ×1.15' },
  // Halberd
  { id: 'halberd_1', branch: 'halberd', tier: 1, nameTh: 'ง้าวฝึกหัด', tpCost: 300, goldCost: 300, summary: 'ลดความเสียหายตีโต้' },
  { id: 'halberd_2', branch: 'halberd', tier: 2, nameTh: 'ง้าวชำนาญศึก', tpCost: 600, goldCost: 500, prerequisite: 'halberd_1', summary: 'ทัพง้าว DEF +6 และดาเมจ ×1.10' },
  { id: 'halberd_3', branch: 'halberd', tier: 3, nameTh: 'โล่ใหญ่เหล็กกล้า', tpCost: 1000, goldCost: 800, prerequisite: 'halberd_2', summary: 'เพิ่มโอกาสป้องกันลูกธนู' },
  { id: 'halberd_4', branch: 'halberd', tier: 4, nameTh: 'ง้าวหัวกะทิ', tpCost: 1500, goldCost: 1200, prerequisite: 'halberd_3', summary: 'ทัพง้าว ATK +6 / DEF +10 และดาเมจ ×1.15' },
  // Bow
  { id: 'bow_1', branch: 'bow', tier: 1, nameTh: 'หน้าไม้ฝึกหัด', tpCost: 300, goldCost: 300, summary: 'เพิ่มความแม่นยำศร' },
  { id: 'bow_2', branch: 'bow', tier: 2, nameTh: 'พลธนูชำนาญศึก', tpCost: 600, goldCost: 500, prerequisite: 'bow_1', summary: 'ทัพธนู ATK +5 และดาเมจ ×1.10' },
  { id: 'bow_3', branch: 'bow', tier: 3, nameTh: 'ศรไกลข้ามป่า', tpCost: 1000, goldCost: 800, prerequisite: 'bow_2', summary: 'ยิงธนูไกลขึ้นและแรงในป่า' },
  { id: 'bow_4', branch: 'bow', tier: 4, nameTh: 'ธนูหัวกะทิ', tpCost: 1500, goldCost: 1200, prerequisite: 'bow_3', summary: 'ทัพธนู ATK +10 และดาเมจ ×1.15' },
  // Cavalry
  { id: 'cav_1', branch: 'cavalry', tier: 1, nameTh: 'เกือกม้าศึก', tpCost: 300, goldCost: 300, summary: 'ทัพม้า Move +4' },
  { id: 'cav_2', branch: 'cavalry', tier: 2, nameTh: 'ทหารม้าชำนาญศึก', tpCost: 600, goldCost: 500, prerequisite: 'cav_1', summary: 'ทัพม้าดาเมจ ×1.10' },
  { id: 'cav_3', branch: 'cavalry', tier: 3, nameTh: 'ยิงธนูบนหลังม้า', tpCost: 1000, goldCost: 800, prerequisite: 'cav_2', summary: 'ปลดล็อกยิงประสานบนหลังม้า' },
  { id: 'cav_4', branch: 'cavalry', tier: 4, nameTh: 'ม้าศึกหัวกะทิ', tpCost: 1500, goldCost: 1200, prerequisite: 'cav_3', summary: 'ทัพม้า ATK +10 และดาเมจ ×1.15' },
  // Training
  { id: 'train_1', branch: 'training', tier: 1, nameTh: 'ฝึกวินัยทหาร', tpCost: 300, goldCost: 300, summary: 'เพดานกำลังใจ Will 100 → 120' },
  { id: 'train_2', branch: 'training', tier: 2, nameTh: 'ขยายกองพล', tpCost: 700, goldCost: 600, prerequisite: 'train_1', summary: 'เพดานทหารต่อทัพ +3,000 นาย' },
  { id: 'train_3', branch: 'training', tier: 3, nameTh: 'ฝึกศึกต่อเนื่อง', tpCost: 1000, goldCost: 800, prerequisite: 'train_2', summary: 'ฝึกทหารในเมืองได้ Will มากขึ้น' },
  { id: 'train_4', branch: 'training', tier: 4, nameTh: 'กองทัพจักรพรรดิ', tpCost: 1500, goldCost: 1200, prerequisite: 'train_3', summary: 'เพดานทหารต่อทัพเพิ่มอีก +2,000 นาย' },
  // Fire & Admin shortcuts (tiers 1..2 representative)
  { id: 'fire_1', branch: 'fire', tier: 1, nameTh: 'ดินประสิว', tpCost: 400, goldCost: 400, summary: 'ความแรงกับดักไฟ +25%' },
  { id: 'fire_2', branch: 'fire', tier: 2, nameTh: 'ระเบิดอัคคี', tpCost: 800, goldCost: 700, prerequisite: 'fire_1', summary: 'ปลดล็อกระเบิดอัคคีรัศมี 2 ช่อง' },
  { id: 'admin_1', branch: 'admin', tier: 1, nameTh: 'จัดระบบภาษี', tpCost: 400, goldCost: 400, summary: 'ฟื้น AP +10 ต่อเทิร์น' },
  { id: 'admin_2', branch: 'admin', tier: 2, nameTh: 'เกณฑ์ไพร่พลระบบใหม่', tpCost: 800, goldCost: 700, prerequisite: 'admin_1', summary: 'ลดค่าใช้จ่ายบำรุงทัพ 15%' },
];

export const PUK_LEVEL_MULTIPLIER: Record<1 | 2 | 3, number> = {
  1: 1.0,
  2: 1.5,
  3: 2.0,
};

/**
 * FUNC_150: Monthly Gold Income (collected on 1st of EVERY month in San11!).
 * Accounts for PUK Lv.1/2/3 facilities, adjacent Mint (+50%), Order scaling, and Wealth skill (+50%).
 */
export function computeMonthlyGoldIncome(
  state: GameState,
  base: Base,
  hookRegistry?: PKHookRegistry
): { gold: number; trace: FormulaTrace } {
  const reg = hookRegistry ?? new PKHookRegistry(state.hookPreset);
  const facilities = base.facilityIds
    .map((id) => state.facilities[id])
    .filter((f): f is Facility => Boolean(f && f.isComplete));

  const mints = facilities.filter((f) => f.type === 'mint');
  const markets = facilities.filter((f) => f.type === 'market');
  const steps: FormulaTraceStep[] = [];

  let baseGold = base.type === 'city' ? 250 : base.type === 'port' ? 120 : 80;
  let marketSum = 0;

  for (const m of markets) {
    const spec = FACILITY_SPECS.market;
    const lvMult = PUK_LEVEL_MULTIPLIER[m.level];
    const hasAdjacentMint = mints.some((mint) => hexDistance(mint.pos, m.pos) <= 1);
    const mintMult = hasAdjacentMint ? 1.5 : 1.0;
    marketSum += Math.floor((spec.baseGoldIncome ?? 350) * lvMult * mintMult);
  }

  const orderScale = 0.6 + (base.order / 100) * 0.4;
  const hasWealthOfficer = Object.values(state.persons).some(
    (p) => p.baseId === base.id && p.status === 'active' && p.skillId === 'wealth'
  );
  const wealthMult = hasWealthOfficer ? 1.5 : 1.0;

  const rawGold = Math.floor((baseGold + marketSum) * orderScale * wealthMult);
  const finalGold = reg.apply(HookId.FUNC_150_CITY_GOLD_INCOME, { base, markets, mints }, rawGold);

  steps.push({ label: 'ภาษีพื้นฐาน + ตลาด (รวม Mint)', expression: `${baseGold} + ${marketSum}`, value: baseGold + marketSum });
  steps.push({ label: 'ความสงบ (Order) & สกิล 富豪', expression: `Order=${base.order} (×${orderScale.toFixed(2)}) × Wealth(${wealthMult})`, value: finalGold });

  const trace: FormulaTrace = {
    id: `trace_gold_${base.id}_${state.turn}`,
    turn: state.turn,
    hookId: HookId.FUNC_150_CITY_GOLD_INCOME,
    preset: reg.getPresetId(),
    title: `FUNC_150 ภาษีทองรายเดือน (${base.name})`,
    summary: `+${finalGold.toLocaleString()} ทอง`,
    steps,
    finalValue: finalGold,
  };

  return { gold: finalGold, trace };
}

/**
 * FUNC_151: Annual July 1st Harvest (authentic San11 — food harvested ONCE per year on July 1!).
 */
export function computeAnnualHarvestFood(
  state: GameState,
  base: Base,
  hookRegistry?: PKHookRegistry
): { food: number; trace: FormulaTrace } {
  const reg = hookRegistry ?? new PKHookRegistry(state.hookPreset);
  const facilities = base.facilityIds
    .map((id) => state.facilities[id])
    .filter((f): f is Facility => Boolean(f && f.isComplete));

  const granaries = facilities.filter((f) => f.type === 'granary');
  const farms = facilities.filter((f) => f.type === 'farm');
  const steps: FormulaTraceStep[] = [];

  const baseFood = base.type === 'city' ? 6000 : base.type === 'port' ? 2000 : 1200;
  let farmSum = 0;

  for (const f of farms) {
    const spec = FACILITY_SPECS.farm;
    const lvMult = PUK_LEVEL_MULTIPLIER[f.level];
    const hasAdjacentGranary = granaries.some((g) => hexDistance(g.pos, f.pos) <= 1);
    const granaryMult = hasAdjacentGranary ? 1.5 : 1.0;
    farmSum += Math.floor((spec.baseFoodIncome ?? 4500) * lvMult * granaryMult);
  }

  const orderScale = 0.6 + (base.order / 100) * 0.4;
  const hasHarvestOfficer = Object.values(state.persons).some(
    (p) => p.baseId === base.id && p.status === 'active' && p.skillId === 'harvest'
  );
  const harvestMult = hasHarvestOfficer ? 1.5 : 1.0;

  const rawFood = Math.floor((baseFood + farmSum) * orderScale * harvestMult);
  const finalFood = reg.apply(HookId.FUNC_151_CITY_FOOD_INCOME, { base, farms, granaries }, rawFood);

  steps.push({ label: 'ผลผลิตพื้นฐาน + นาข้าว (รวม Granary)', expression: `${baseFood} + ${farmSum}`, value: baseFood + farmSum });
  steps.push({ label: 'ความสงบ & สกิล 米道', expression: `Order(${orderScale.toFixed(2)}) × Harvest(${harvestMult})`, value: finalFood });

  const trace: FormulaTrace = {
    id: `trace_food_${base.id}_${state.turn}`,
    turn: state.turn,
    hookId: HookId.FUNC_151_CITY_FOOD_INCOME,
    preset: reg.getPresetId(),
    title: `FUNC_151 เก็บเกี่ยวประจำปี 1 ก.ค. (${base.name})`,
    summary: `+${finalFood.toLocaleString()} เสบียง`,
    steps,
    finalValue: finalFood,
  };

  return { food: finalFood, trace };
}

/**
 * FUNC_152: Unit Food Consumption per 10-day Xun turn.
 * Nearby friendly Camp reduces consumption by 30%.
 */
export function computeUnitFoodConsumption(
  state: GameState,
  unit: Unit,
  hookRegistry?: PKHookRegistry
): number {
  const reg = hookRegistry ?? new PKHookRegistry(state.hookPreset);
  const cfg = reg.getConfig();
  const nearCamp = Object.values(state.structures).some(
    (s) => s.type === 'camp' && s.forceId === unit.forceId && hexDistance(s.pos, unit.pos) <= 2
  );
  const campMult = nearCamp ? 0.7 : 1.0;
  const raw = Math.max(10, Math.ceil((unit.troops / 1000) * cfg.foodPer1000Troops * campMult));
  return reg.apply(HookId.FUNC_152_UNIT_FOOD_CONSUMPTION, { unit, nearCamp }, raw);
}

/**
 * AP Recovery per 10-day turn (capped at 255 like San11).
 */
export function computeTurnApRecovery(state: GameState, force: Force): number {
  const leader = state.persons[force.leaderId];
  const statBonus = leader
    ? Math.floor((leader.stats.pol + leader.stats.cha + leader.stats.int) / 12)
    : 15;
  const techBonus = force.researchedTechs.includes('admin_1') ? 10 : 0;
  return Math.min(70, 25 + statBonus + techBonus);
}
