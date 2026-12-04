import { ScenarioDefinition } from '@san11/core';
import { createJingzhouRedCliffsScenario } from './jingzhouRedCliffs.js';
import { createGuanduScenario } from './guandu200.js';
import { createAllChina200x200Scenario } from './allChina200x200.js';

export interface ScenarioCatalogEntry {
  id: string;
  title: string;
  subtitle: string;
  sizeLabel: string;
  recommended: boolean;
  create: () => ScenarioDefinition;
}

export const SCENARIO_CATALOG: ScenarioCatalogEntry[] = [
  {
    id: 'jingzhou_red_cliffs_208',
    title: 'ศึกเกงจิ๋ว–เซ็กเพ็ก (ค.ศ. 208)',
    subtitle: '3 ก๊ก (เล่าปี่+ซุนกวน vs โจโฉ) · 6 เมือง + 3 ด่าน + 4 ท่าเรือ · เน้นยุทธนาวีและกับดักไฟลูกโซ่',
    sizeLabel: '48×48',
    recommended: true,
    create: createJingzhouRedCliffsScenario,
  },
  {
    id: 'guandu_200',
    title: 'ศึกกัวต๋อ (ค.ศ. 200)',
    subtitle: '2 ก๊ก (โจโฉ vs อ้วนเสี้ยว) · แม่น้ำฮวงโห · เป้าหมายลอบเผาคลังเสบียงอูเฉา 90,000!',
    sizeLabel: '64×48',
    recommended: false,
    create: createGuanduScenario,
  },
  {
    id: 'all_china_200x200',
    title: 'แผ่นดินจีนสามก๊กเต็มรูปแบบ',
    subtitle: '4 ก๊ก (เล่าปี่ / โจโฉ / ซุนกวน / ซีเหลียง-ลิโป้) · 32 ฐานที่มั่นทั่วแผ่นดินจีน (40,000 ช่อง!)',
    sizeLabel: '200×200',
    recommended: false,
    create: createAllChina200x200Scenario,
  },
];

export function createScenarioById(id: string): ScenarioDefinition {
  const found = SCENARIO_CATALOG.find((s) => s.id === id);
  return found ? found.create() : createJingzhouRedCliffsScenario();
}
