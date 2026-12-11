import {
  Base,
  DiplomacyRelation,
  Facility,
  Force,
  ScenarioDefinition,
} from '@san11/core';
import { createOfficers194 } from '../officers194.js';
import {
  buildMasterChina200x200Map,
  createMasterBase,
  MASTER_CHINA_BASE_TEMPLATES,
  MASTER_MAP_H,
  MASTER_MAP_W,
} from './masterChinaMap200x200.js';

/**
 * Ownership table for June 194 AD — Rival Warlords (群雄割拠 / ขุนศึกตั้งตัว)
 * Exact 30 Occupied Cities + 12 Empty Cities (forceId = 0) = 42 Canonical RTK11 Cities!
 */
const BASE_OWNER_194: Record<number, { forceId: number; scale: number }> = {
  // === 30 OCCUPIED CITIES ===
  // Force 1: อ้วนเสี้ยว (เงียบกุ๋น, ผิงหยวน, หนานผี)
  6: { forceId: 1, scale: 1.35 },
  7: { forceId: 1, scale: 1.15 },
  8: { forceId: 1, scale: 1.2 },
  // Force 2: เล่าเปียว (ซงหยง, กังเหลง, กังแฮ)
  23: { forceId: 2, scale: 1.25 },
  24: { forceId: 2, scale: 1.1 },
  25: { forceId: 2, scale: 1.05 },
  // Force 3: เล่าเจี้ยง (จื่อถง, เฉิงตู, เจียงโจว)
  36: { forceId: 3, scale: 1.05 },
  37: { forceId: 3, scale: 1.3 },
  38: { forceId: 3, scale: 1.0 },
  // Force 4: อ้วนสุด (หรู่หนาน, โซ่วชุน)
  19: { forceId: 4, scale: 1.05 },
  20: { forceId: 4, scale: 1.25 },
  // Force 5: กองซุนจ้าน (จี้, ปักเป๋ง)
  9: { forceId: 5, scale: 1.0 },
  10: { forceId: 5, scale: 1.2 },
  // Force 6: ลิฉุย (อันติ้ง, ฉางอาน)
  2: { forceId: 6, scale: 1.0 },
  4: { forceId: 6, scale: 1.25 },
  // Force 7: ม้าเท้ง (อู่เวย, เทียนสุ่ย)
  1: { forceId: 7, scale: 1.2 },
  3: { forceId: 7, scale: 1.05 },
  // Force 8: โจโฉ (เฉินหลิว)
  13: { forceId: 8, scale: 1.25 },
  // Force 9: ซุนเซ็ก (ลู่เจียง)
  30: { forceId: 9, scale: 1.15 },
  // Force 10: ลิโป้ (ปู้หยาง)
  14: { forceId: 10, scale: 1.15 },
  // Force 11: เล่าปี่ (เสี่ยวเพ่ย)
  16: { forceId: 11, scale: 0.95 },
  // Force 12: โตเกี๋ยม (เซี่ยพี)
  17: { forceId: 12, scale: 1.1 },
  // Force 13: ขงหยง (เป๋ยไห่)
  15: { forceId: 13, scale: 0.85 },
  // Force 14: จางหยาง (จิ้นหยาง)
  5: { forceId: 14, scale: 0.95 },
  // Force 15: กองซุนตู้ (เซียงผิง)
  11: { forceId: 15, scale: 0.95 },
  // Force 16: เตียวฬ่อ (ฮันต๋ง)
  35: { forceId: 16, scale: 1.05 },
  // Force 17: เล่าอิ้ว (เจี้ยนเย่)
  32: { forceId: 17, scale: 1.05 },
  // Force 18: เหยียนไป๋หู่ (อู๋จวิ้น)
  33: { forceId: 18, scale: 0.8 },
  // Force 19: หวางหล่าง (หุ้ยจี)
  34: { forceId: 19, scale: 0.9 },
  // Force 20: ซื่อเซี่ย (เจียวจื่อ)
  42: { forceId: 20, scale: 0.95 },

  // === 13 EMPTY / NEUTRAL CITIES (forceId = 0) ===
  // 12 ลั่วหยาง, 18 สวี่ชาง, 21 ว่านเฉิง, 22 ซินเอี๋ย, 26 อู่หลิง, 27 ฉางซา,
  // 28 หลิงหลิง, 29 กุ้ยหยาง, 31 ไฉซาง, 39 หย่งอัน, 40 เจี้ยนหนิง, 41 อวิ๋นหนาน, 43 ซ่างยง!
  // (All omitted city IDs default to forceId: 0!)

  // === 10 CANONICAL RTK11 GATES (101..110) ===
  101: { forceId: 14, scale: 0.85 }, // ด่านหู -> จางหยาง
  // 102 ด่านหู่เหลา, 103 ด่านหานกู่, 105 ด่านอู่กวน -> ว่าง (0) รอบลั่วหยางที่ร้าง!
  104: { forceId: 6, scale: 0.9 },   // ด่านถงกวน -> ลิฉุย
  106: { forceId: 16, scale: 0.85 }, // ด่านหยางผิง -> เตียวฬ่อ
  107: { forceId: 3, scale: 0.9 },   // ด่านเจี้ยนเก๋อ -> เล่าเจี้ยง
  108: { forceId: 3, scale: 0.85 },  // ด่านเจียเหมิง -> เล่าเจี้ยง
  109: { forceId: 3, scale: 0.85 },  // ด่านฝูสุ่ย -> เล่าเจี้ยง
  110: { forceId: 3, scale: 0.9 },   // ด่านเหมียนจู๋ -> เล่าเจี้ยง

  // === 22 AUTHENTIC RTK11 PORTS (201..222) ===
  201: { forceId: 8, scale: 0.8 },   // ท่ากัวต๋อ -> โจโฉ
  202: { forceId: 10, scale: 0.8 },  // ท่าไป๋หม่า -> ลิโป้
  203: { forceId: 1, scale: 0.85 },  // ท่าหลีหยาง -> อ้วนเสี้ยว
  205: { forceId: 1, scale: 0.8 },   // ท่าหลินจี้ -> อ้วนเสี้ยว
  206: { forceId: 13, scale: 0.75 }, // ท่าตงอา -> ขงหยง
  207: { forceId: 5, scale: 0.8 },   // ท่าอันผิง -> กองซุนจ้าน
  208: { forceId: 2, scale: 0.8 },   // ท่าจงหลิง -> เล่าเปียว
  209: { forceId: 2, scale: 0.8 },   // ท่าอูหลิน -> เล่าเปียว
  210: { forceId: 2, scale: 0.8 },   // ท่าแฮเค้า -> เล่าเปียว
  211: { forceId: 2, scale: 0.8 },   // ท่ากังเหลง -> เล่าเปียว
  216: { forceId: 9, scale: 0.85 },  // ท่าหรูซวี -> ซุนเซ็ก
  217: { forceId: 17, scale: 0.8 },  // ท่าเจี้ยนเย่ -> เล่าอิ้ว
  218: { forceId: 12, scale: 0.75 }, // ท่าเจียงตู -> โตเกี๋ยม
  219: { forceId: 9, scale: 0.8 },   // ท่าฉือถิง -> ซุนเซ็ก
  220: { forceId: 18, scale: 0.75 }, // ท่าปากน้ำอู๋ -> เหยียนไป๋หู่
  222: { forceId: 3, scale: 0.8 },   // ท่าเจียงโจว -> เล่าเจี้ยง
};

export function createRivalWarlords194Scenario(): ScenarioDefinition {
  // Ordered by iconic popularity in Faction Picker (IDs 1..20 match officers194.ts & events.ts!)
  const forces: Force[] = [
    {
      id: 8, name: 'ก๊กโจโฉ (เฉินหลิว)', shortName: 'โจโฉ', leaderId: 1081,
      color: '#2563eb', accentColor: '#93c5fd', isAI: false,
      ap: 200, maxAp: 255, tp: 500, researchedTechs: ['cav_1'],
    },
    {
      id: 11, name: 'ก๊กเล่าปี่ (เสี่ยวเพ่ย)', shortName: 'เล่าปี่', leaderId: 1111,
      color: '#16a34a', accentColor: '#86efac', isAI: true,
      ap: 190, maxAp: 255, tp: 450, researchedTechs: ['spear_1'],
    },
    {
      id: 9, name: 'ก๊กซุนเซ็ก (ลู่เจียง)', shortName: 'ซุนเซ็ก', leaderId: 1091,
      color: '#dc2626', accentColor: '#fca5a5', isAI: true,
      ap: 200, maxAp: 255, tp: 500, researchedTechs: ['fire_1'],
    },
    {
      id: 10, name: 'ก๊กลิโป้ (ปู้หยาง)', shortName: 'ลิโป้', leaderId: 1101,
      color: '#9333ea', accentColor: '#d8b4fe', isAI: true,
      ap: 190, maxAp: 255, tp: 450, researchedTechs: ['cav_1'],
    },
    {
      id: 1, name: 'ก๊กอ้วนเสี้ยว (เหอเป่ย)', shortName: 'อ้วนเสี้ยว', leaderId: 1001,
      color: '#eab308', accentColor: '#fde047', isAI: true,
      ap: 220, maxAp: 255, tp: 600, researchedTechs: ['spear_1', 'bow_1'],
    },
    {
      id: 7, name: 'ก๊กม้าเท้ง (ซีเหลียง)', shortName: 'ม้าเท้ง', leaderId: 1071,
      color: '#b45309', accentColor: '#fdba74', isAI: true,
      ap: 190, maxAp: 255, tp: 450, researchedTechs: ['cav_1'],
    },
    {
      id: 2, name: 'ก๊กเล่าเปียว (เกงจิ๋ว)', shortName: 'เล่าเปียว', leaderId: 1021,
      color: '#0284c7', accentColor: '#7dd3fc', isAI: true,
      ap: 200, maxAp: 255, tp: 450, researchedTechs: ['bow_1'],
    },
    {
      id: 4, name: 'ก๊กอ้วนสุด (โซ่วชุน)', shortName: 'อ้วนสุด', leaderId: 1041,
      color: '#e11d48', accentColor: '#fda4af', isAI: true,
      ap: 190, maxAp: 255, tp: 400, researchedTechs: [],
    },
    {
      id: 5, name: 'ก๊กกองซุนจ้าน (ปักเป๋ง)', shortName: 'กองซุนจ้าน', leaderId: 1051,
      color: '#cbd5e1', accentColor: '#f8fafc', isAI: true,
      ap: 190, maxAp: 255, tp: 450, researchedTechs: ['cav_1'],
    },
    {
      id: 6, name: 'ก๊กลิฉุย (ฉางอาน)', shortName: 'ลิฉุย', leaderId: 1061,
      color: '#581c87', accentColor: '#c084fc', isAI: true,
      ap: 190, maxAp: 255, tp: 400, researchedTechs: [],
    },
    {
      id: 3, name: 'ก๊กเล่าเจี้ยง (เสฉวน)', shortName: 'เล่าเจี้ยง', leaderId: 1031,
      color: '#0d9488', accentColor: '#5eead4', isAI: true,
      ap: 190, maxAp: 255, tp: 400, researchedTechs: ['def_1'],
    },
    {
      id: 12, name: 'ก๊กโตเกี๋ยม (เซี่ยพี)', shortName: 'โตเกี๋ยม', leaderId: 1121,
      color: '#ea580c', accentColor: '#fdba74', isAI: true,
      ap: 180, maxAp: 255, tp: 350, researchedTechs: [],
    },
    {
      id: 13, name: 'ก๊กขงหยง (เป๋ยไห่)', shortName: 'ขงหยง', leaderId: 1131,
      color: '#65a30d', accentColor: '#bef264', isAI: true,
      ap: 170, maxAp: 255, tp: 350, researchedTechs: [],
    },
    {
      id: 16, name: 'ก๊กเตียวฬ่อ (ฮันต๋ง)', shortName: 'เตียวฬ่อ', leaderId: 1161,
      color: '#a16207', accentColor: '#fde68a', isAI: true,
      ap: 180, maxAp: 255, tp: 350, researchedTechs: [],
    },
    {
      id: 17, name: 'ก๊กเล่าอิ้ว (เจี้ยนเย่)', shortName: 'เล่าอิ้ว', leaderId: 1171,
      color: '#38bdf8', accentColor: '#bae6fd', isAI: true,
      ap: 180, maxAp: 255, tp: 350, researchedTechs: [],
    },
    {
      id: 14, name: 'ก๊กจางหยาง (จิ้นหยาง)', shortName: 'จางหยาง', leaderId: 1141,
      color: '#64748b', accentColor: '#cbd5e1', isAI: true,
      ap: 170, maxAp: 255, tp: 300, researchedTechs: [],
    },
    {
      id: 15, name: 'ก๊กกองซุนตู้ (เซียงผิง)', shortName: 'กองซุนตู้', leaderId: 1151,
      color: '#1e3a8a', accentColor: '#93c5fd', isAI: true,
      ap: 170, maxAp: 255, tp: 300, researchedTechs: [],
    },
    {
      id: 19, name: 'ก๊กหวางหล่าง (หุ้ยจี)', shortName: 'หวางหล่าง', leaderId: 1191,
      color: '#6366f1', accentColor: '#c7d2fe', isAI: true,
      ap: 170, maxAp: 255, tp: 300, researchedTechs: [],
    },
    {
      id: 20, name: 'ก๊กซื่อเซี่ย (เจียวจื่อ)', shortName: 'ซื่อเซี่ย', leaderId: 1201,
      color: '#15803d', accentColor: '#86efac', isAI: true,
      ap: 170, maxAp: 255, tp: 300, researchedTechs: [],
    },
    {
      id: 18, name: 'ก๊กเหยียนไป๋หู่ (อู๋จวิ้น)', shortName: 'เหยียนไป๋หู่', leaderId: 1181,
      color: '#94a3b8', accentColor: '#e2e8f0', isAI: true,
      ap: 165, maxAp: 255, tp: 250, researchedTechs: [],
    },
  ];

  const bases: Base[] = MASTER_CHINA_BASE_TEMPLATES.map((tpl) => {
    const owner = BASE_OWNER_194[tpl.id];
    return createMasterBase(tpl, owner ? owner.forceId : 0, owner ? owner.scale : 1);
  });

  // Sculpt authentic RTK11 China geography once so every city receives its exact validated 8..16 dry devSlots!
  let initialMapUsed = false;
  const sculptedInitialMap = buildMasterChina200x200Map(bases);

  const persons = createOfficers194();

  // Starter economic facilities on major faction capitals (single-level only!)
  const starterCapitalIds = [1, 4, 6, 10, 13, 14, 16, 17, 20, 23, 30, 32, 35, 37];
  const initialFacilities: Facility[] = [];
  let facId = 7001;
  for (const cid of starterCapitalIds) {
    const base = bases.find((b) => b.id === cid);
    if (!base || base.devSlots.length < 2) continue;
    initialFacilities.push(
      { id: facId++, type: 'market', pos: base.devSlots[0], baseId: base.id, hp: 300, maxHp: 300, isComplete: true },
      { id: facId++, type: 'farm', pos: base.devSlots[1], baseId: base.id, hp: 300, maxHp: 300, isComplete: true }
    );
  }

  // Iconic June 194 AD Diplomatic Relations (Alliances & Blood Rivalries!)
  const diplomacy: DiplomacyRelation[] = [
    // พันธมิตรสวีโจว: เล่าปี่ <-> โตเกี๋ยม <-> ขงหยง
    { forceA: 11, forceB: 12, friendliness: 90, state: 'allied', truceTurns: 0 },
    { forceA: 11, forceB: 13, friendliness: 85, state: 'allied', truceTurns: 0 },
    { forceA: 12, forceB: 13, friendliness: 80, state: 'allied', truceTurns: 0 },
    // พันธมิตรหวยหนาน: ซุนเซ็ก <-> อ้วนสุด (ซุนเซ็กยืมทหารตั้งตัวที่ลู่เจียง)
    { forceA: 9, forceB: 4, friendliness: 75, state: 'allied', truceTurns: 0 },
    // พันธมิตรต้านซุนเซ็กแห่งกังตั๋ง: เล่าอิ้ว <-> เหยียนไป๋หู่ <-> หวางหล่าง
    { forceA: 17, forceB: 18, friendliness: 80, state: 'allied', truceTurns: 0 },
    { forceA: 17, forceB: 19, friendliness: 80, state: 'allied', truceTurns: 0 },
    { forceA: 18, forceB: 19, friendliness: 75, state: 'allied', truceTurns: 0 },
    // คู่แค้นประวัติศาสตร์
    { forceA: 8, forceB: 10, friendliness: 0, state: 'hostile', truceTurns: 0 },  // โจโฉ vs ลิโป้
    { forceA: 1, forceB: 5, friendliness: 5, state: 'hostile', truceTurns: 0 },   // อ้วนเสี้ยว vs กองซุนจ้าน
    { forceA: 1, forceB: 4, friendliness: 10, state: 'hostile', truceTurns: 0 },  // อ้วนเสี้ยว vs อ้วนสุด
    { forceA: 9, forceB: 17, friendliness: 5, state: 'hostile', truceTurns: 0 },  // ซุนเซ็ก vs เล่าอิ้ว
    { forceA: 9, forceB: 2, friendliness: 10, state: 'hostile', truceTurns: 0 },  // ซุนเซ็ก vs เล่าเปียว (แค้นหวงจู่)
    { forceA: 6, forceB: 7, friendliness: 15, state: 'hostile', truceTurns: 0 },  // ลิฉุย vs ม้าเท้ง
  ];

  return {
    id: 'rival_warlords_194',
    title: 'ค.ศ. 194 — ขุนศึกตั้งตัว (Rival Warlords · 43 เมือง / 20 ก๊ก)',
    subtitle: 'ภูมิศาสตร์แผ่นดินจีนต้นฉบับ RTK11 · 43 เมือง (13 เมืองว่าง รวมซ่างยง!) + 10 ด่านแท้ + 22 ท่าเรือ + 3 ทะเลสาบยักษ์ · ขุนพล 152 นาย',
    year: 194,
    month: 6,
    width: MASTER_MAP_W,
    height: MASTER_MAP_H,
    seed: 1940601,
    forces,
    bases,
    persons,
    diplomacy,
    initialFacilities,
    buildMap: () => {
      if (!initialMapUsed) {
        initialMapUsed = true;
        return sculptedInitialMap;
      }
      return buildMasterChina200x200Map(bases);
    },
  };
}
