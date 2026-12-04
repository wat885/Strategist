import {
  FormulaTrace,
  FormulaTraceStep,
  GameState,
  Person,
  Unit,
} from '../schema/entities.js';
import {
  APTITUDE_MULTIPLIER,
  APTITUDE_ORDER,
  AptitudeRank,
  HookId,
  SkillId,
  TechId,
  WEAPON_SPECS,
  WeaponId,
} from '../schema/enums.js';
import { getPresetConfig, PKHookRegistry } from '../hooks/registry.js';
import { isWaterTerrain, getTile } from '../map/hexGrid.js';

export type RelationshipKind = 'sworn_or_spouse' | 'liked' | 'normal' | 'hated';

export interface DerivedUnitStats {
  leaderId: number;
  deputyIds: number[];
  effWar: number;
  effLead: number;
  unitInt: number;
  unitAptitude: AptitudeRank;
  aptitudeMultiplier: number;
  atk: number;
  def: number;
  move: number;
  maxTroops: number;
  skills: SkillId[];
  trace: FormulaTrace;
}

/**
 * San11 Relationship Divisor (A):
 * Sworn Brothers / Spouses => A = 1 (100% inheritance)
 * Liked                    => A = 2 (50% inheritance)
 * Normal                   => A = 4 (25% inheritance)
 * Hated                    => A = Infinity (0% inheritance)
 */
export function getRelationshipDivisor(
  leader: Person,
  deputy: Person
): { kind: RelationshipKind; divisor: number } {
  if (
    leader.spouseId === deputy.id ||
    deputy.spouseId === leader.id ||
    (leader.swornGroupId !== null && leader.swornGroupId === deputy.swornGroupId)
  ) {
    return { kind: 'sworn_or_spouse', divisor: 1 };
  }
  if (leader.hatedIds.includes(deputy.id) || deputy.hatedIds.includes(leader.id)) {
    return { kind: 'hated', divisor: Number.POSITIVE_INFINITY };
  }
  if (leader.likedIds.includes(deputy.id) || deputy.likedIds.includes(leader.id)) {
    return { kind: 'liked', divisor: 2 };
  }
  return { kind: 'normal', divisor: 4 };
}

/**
 * San11 Circular Affinity Distance (0..149 ring, max distance = 75).
 */
export function affinityDistance(a: number, b: number): number {
  const diff = Math.abs(a - b) % 150;
  return Math.min(diff, 150 - diff);
}

/**
 * Compute Effective Stats for any 1..3 officer formation before or after dispatch.
 * Implements San11's "Only Add, Never Subtract" (只加不减) rule + FormulaTrace.
 */
export function computeFormationStats(
  officers: Person[],
  weaponId: WeaponId,
  researchedTechs: TechId[],
  hookRegistry: PKHookRegistry,
  options?: { isOnWater?: boolean; turn?: number }
): DerivedUnitStats {
  const sorted = [...officers].sort((a, b) => b.rankCommandCap - a.rankCommandCap);
  const leader = sorted[0];
  const deputies = sorted.slice(1, 3);
  const spec = WEAPON_SPECS[weaponId];
  const config = hookRegistry.getConfig();
  const steps: FormulaTraceStep[] = [];

  // 1. Effective WAR & LEAD ("Only Add, Never Subtract")
  let effWar = leader.stats.war;
  let effLead = leader.stats.lead;
  steps.push({
    label: 'แม่ทัพหลัก (Leader)',
    expression: `${leader.name}: WAR=${leader.stats.war}, LEAD=${leader.stats.lead}, INT=${leader.stats.int}`,
    value: `WAR ${effWar} / LEAD ${effLead}`,
  });

  for (const dep of deputies) {
    const rel = getRelationshipDivisor(leader, dep);
    const warBonus =
      config.allowDeputyStatStack && Number.isFinite(rel.divisor)
        ? Math.floor(Math.max(0, dep.stats.war - leader.stats.war) / rel.divisor)
        : 0;
    const leadBonus =
      config.allowDeputyStatStack && Number.isFinite(rel.divisor)
        ? Math.floor(Math.max(0, dep.stats.lead - leader.stats.lead) / rel.divisor)
        : 0;

    effWar += warBonus;
    effLead += leadBonus;

    steps.push({
      label: `รองแม่ทัพ (${dep.name})`,
      expression: `ความสัมพันธ์=${rel.kind} (A=${Number.isFinite(rel.divisor) ? rel.divisor : '∞'}) → +WAR ${warBonus}, +LEAD ${leadBonus}`,
      value: `EffWAR=${effWar}, EffLEAD=${effLead}`,
    });
  }

  // 2. Unit INT = max among all assigned officers
  const unitInt = Math.max(...officers.map((o) => o.stats.int));
  steps.push({
    label: 'Unit INT (สูงสุดในทัพ)',
    expression: `max(${officers.map((o) => `${o.name}:${o.stats.int}`).join(', ')})`,
    value: unitInt,
  });

  // 3. Unit Aptitude = highest aptitude among assigned officers
  let unitAptitude: AptitudeRank = 'C';
  let aptMultiplier = 0.6; // Sword / Transport fallback
  const aptCategory = options?.isOnWater ? 'navy' : spec.aptitudeCategory;

  if (aptCategory) {
    let bestRank: AptitudeRank = 'C';
    for (const o of officers) {
      const rank = o.aptitudes[aptCategory];
      if (APTITUDE_ORDER[rank] > APTITUDE_ORDER[bestRank]) {
        bestRank = rank;
      }
    }
    unitAptitude = bestRank;
    aptMultiplier = APTITUDE_MULTIPLIER[bestRank];
  }

  // Tech bonuses for weapon branch
  let techAtkBonus = 0;
  let techDefBonus = 0;
  let techMoveBonus = 0;
  let techTroopCapBonus = 0;

  if (weaponId === WeaponId.Spear && researchedTechs.includes('spear_2')) techAtkBonus += 5;
  if (weaponId === WeaponId.Spear && researchedTechs.includes('spear_4')) {
    techAtkBonus += 8;
    techDefBonus += 8;
  }
  if (weaponId === WeaponId.Halberd && researchedTechs.includes('halberd_2')) techDefBonus += 6;
  if (weaponId === WeaponId.Halberd && researchedTechs.includes('halberd_4')) {
    techAtkBonus += 6;
    techDefBonus += 10;
  }
  if (weaponId === WeaponId.Bow && researchedTechs.includes('bow_2')) techAtkBonus += 5;
  if (weaponId === WeaponId.Bow && researchedTechs.includes('bow_4')) techAtkBonus += 10;
  if (weaponId === WeaponId.Cavalry && researchedTechs.includes('cav_1')) techMoveBonus += 4;
  if (weaponId === WeaponId.Cavalry && researchedTechs.includes('cav_4')) techAtkBonus += 10;
  if (researchedTechs.includes('train_2')) techTroopCapBonus += 3000;
  if (researchedTechs.includes('train_4')) techTroopCapBonus += 2000;

  // 4. Final ATK & DEF
  const rawAtk = Math.floor((effWar * spec.atkWeight + techAtkBonus) * aptMultiplier);
  const rawDef = Math.floor((effLead * spec.defWeight + techDefBonus) * aptMultiplier);

  const hooked = hookRegistry.apply(
    HookId.FUNC_163_UNIT_ATK_DEF,
    { officers, weaponId, effWar, effLead, aptMultiplier },
    { atk: Math.max(10, rawAtk), def: Math.max(10, rawDef) }
  );

  // 5. Skills & Movement Points
  const skills = officers.map((o) => o.skillId).filter((s) => s !== 'none');
  let move = spec.baseMove + techMoveBonus;
  if (skills.includes('march')) move += 4;
  if (options?.isOnWater && skills.includes('fleet')) move += 4;
  if (weaponId === WeaponId.Transport && skills.includes('transportMaster')) move += 5;

  const maxTroops = Math.min(18000, leader.rankCommandCap + techTroopCapBonus);

  steps.push({
    label: `ความถนัด (${aptCategory ?? 'ไม่มี'}) & อาวุธ (${spec.nameTh})`,
    expression: `Apt=${unitAptitude} (×${aptMultiplier}), W_atk=${spec.atkWeight}, W_def=${spec.defWeight}`,
    value: `ATK=${hooked.atk}, DEF=${hooked.def}, MOVE=${move}`,
  });

  const trace: FormulaTrace = {
    id: `trace_unit_${leader.id}_${options?.turn ?? 0}`,
    turn: options?.turn ?? 0,
    hookId: HookId.FUNC_163_UNIT_ATK_DEF,
    preset: hookRegistry.getPresetId(),
    title: `FUNC_163 คำนวณพลังทัพ (${leader.name} · ${spec.nameTh})`,
    summary: `ATK ${hooked.atk} / DEF ${hooked.def} / INT ${unitInt} / Apt ${unitAptitude}`,
    steps,
    finalValue: `${hooked.atk}/${hooked.def}`,
  };

  return {
    leaderId: leader.id,
    deputyIds: deputies.map((d) => d.id),
    effWar,
    effLead,
    unitInt,
    unitAptitude,
    aptitudeMultiplier: aptMultiplier,
    atk: hooked.atk,
    def: hooked.def,
    move,
    maxTroops,
    skills,
    trace,
  };
}

export function getDerivedUnitStats(
  state: GameState,
  unit: Unit,
  hookRegistry?: PKHookRegistry
): DerivedUnitStats {
  const reg = hookRegistry ?? new PKHookRegistry(state.hookPreset, state.customHookOverrides);
  const officers = unit.officerIds
    .map((id) => state.persons[id])
    .filter((p): p is Person => Boolean(p));
  const force = state.forces[unit.forceId];
  const tile = getTile(state.map, unit.pos.x, unit.pos.y);
  const isOnWater = tile ? isWaterTerrain(tile.terrain) : false;

  return computeFormationStats(
    officers,
    unit.weaponId,
    force?.researchedTechs ?? [],
    reg,
    { isOnWater, turn: state.turn }
  );
}

export function getWeaponAptitudePreview(
  officers: Person[],
  weaponId: WeaponId,
  preset = getPresetConfig('san11pk_vanilla').id
): DerivedUnitStats {
  return computeFormationStats(officers, weaponId, [], new PKHookRegistry(preset));
}
