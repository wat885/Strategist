import {
  FormulaTrace,
  FormulaTraceStep,
  GameState,
  Unit,
} from '../schema/entities.js';
import {
  HookId,
  PERSONALITY_STRATAGEM_OFFSET,
  StratagemId,
} from '../schema/enums.js';
import { PKHookRegistry } from '../hooks/registry.js';
import { getDerivedUnitStats } from './unitStats.js';

export interface StratagemSpec {
  id: StratagemId;
  name: string;
  nameTh: string;
  willCost: number;
  range: number;
  baseSuccess: number;
  targetsEnemy: boolean;
  targetsTile?: boolean;
}

export const STRATAGEM_SPECS: Record<StratagemId, StratagemSpec> = {
  fire: {
    id: 'fire', name: 'Fire Plot', nameTh: 'วางเพลิง (火計)',
    willCost: 10, range: 2, baseSuccess: 60, targetsEnemy: false, targetsTile: true,
  },
  confuse: {
    id: 'confuse', name: 'Perturb', nameTh: 'ปั่นป่วน (撹乱)',
    willCost: 15, range: 2, baseSuccess: 55, targetsEnemy: true,
  },
  misinform: {
    id: 'misinform', name: 'Misinform', nameTh: 'ปล่อยข่าวลวง (偽報)',
    willCost: 15, range: 2, baseSuccess: 55, targetsEnemy: true,
  },
  ambush: {
    id: 'ambush', name: 'Ambush', nameTh: 'ซุ่มโจมตี (伏兵)',
    willCost: 15, range: 2, baseSuccess: 58, targetsEnemy: true,
  },
  rally: {
    id: 'rally', name: 'Rally', nameTh: 'ปลุกใจ (鼓舞)',
    willCost: 10, range: 2, baseSuccess: 100, targetsEnemy: false,
  },
  extinguish: {
    id: 'extinguish', name: 'Extinguish', nameTh: 'ดับเพลิง (消火)',
    willCost: 5, range: 2, baseSuccess: 100, targetsEnemy: false, targetsTile: true,
  },
};

export interface StratagemEvaluation {
  successChance: number;
  critChance: number;
  willCost: number;
  canReflect: boolean;
  canChain: boolean;
  fireDamageMultiplier: number;
  trace: FormulaTrace;
}

/**
 * Exact San11PK Stratagem Success & Override Formula (FUNC_206).
 */
export function evaluateStratagem(
  state: GameState,
  caster: Unit,
  target: Unit | null,
  stratagemId: StratagemId,
  hookRegistry?: PKHookRegistry
): StratagemEvaluation {
  const reg = hookRegistry ?? new PKHookRegistry(state.hookPreset);
  const cfg = reg.getConfig();
  const spec = STRATAGEM_SPECS[stratagemId];
  const casterStats = getDerivedUnitStats(state, caster, reg);
  const targetStats = target ? getDerivedUnitStats(state, target, reg) : null;
  const steps: FormulaTraceStep[] = [];

  // Hundred Outs (百出): reduces all stratagem Will cost to 1!
  const willCost = casterStats.skills.includes('hundredOuts') ? 1 : spec.willCost;
  const canChain = casterStats.skills.includes('chainPlot');
  const fireDamageMultiplier = casterStats.skills.includes('fireGod') ? 2.0 : 1.0;

  if (!target || !targetStats || stratagemId === 'rally' || stratagemId === 'extinguish') {
    const chance = spec.id === 'fire' ? Math.min(95, Math.max(45, Math.floor(casterStats.unitInt * 0.92))) : 100;
    const crit = casterStats.skills.includes('fireGod') && spec.id === 'fire' ? 100 : 12;
    steps.push({
      label: 'อุบายไม่ปะทะ INT ศัตรู',
      expression: `INT=${casterStats.unitInt}, WillCost=${willCost}`,
      value: `${chance}%`,
    });
    const trace: FormulaTrace = {
      id: `trace_strat_${state.turn}_${state.nextId}`,
      turn: state.turn,
      hookId: HookId.FUNC_206_STRATAGEM_CHANCE,
      preset: reg.getPresetId(),
      title: `FUNC_206 อุบาย: ${spec.nameTh}`,
      summary: `สำเร็จ ${chance}% (Will -${willCost})`,
      steps,
      finalValue: `${chance}%`,
    };
    return {
      successChance: chance,
      critChance: crit,
      willCost,
      canReflect: false,
      canChain,
      fireDamageMultiplier,
      trace,
    };
  }

  const casterInt = casterStats.unitInt;
  const targetInt = targetStats.unitInt;
  const intDelta = casterInt - targetInt;
  const targetLeader = state.persons[target.officerIds[0]];
  const canReflect = targetStats.skills.includes('counterPlot') && targetInt > casterInt;

  let successChance = spec.baseSuccess;
  let critChance = Math.max(5, Math.min(35, 8 + Math.floor(Math.max(0, intDelta) * 0.5)));

  // Priority Override 1: Insight (洞察 — Zhao Yun)
  if (targetStats.skills.includes('insight')) {
    successChance = 0;
    critChance = 0;
    steps.push({
      label: 'Override: เป้าหมายมีสกิล 洞察 (ผู้หยั่งรู้)',
      expression: 'ต้านทานอุบายทุกชนิด 100%',
      value: '0%',
    });
  }
  // Priority Override 2: Divine Strategy (神算 — Zhuge Liang)
  else if (casterStats.skills.includes('divineStrategy') && casterInt > targetInt) {
    successChance = cfg.divineStrategyGuaranteed ? 100 : cfg.divineStrategyCap;
    critChance = cfg.divineStrategyGuaranteed ? 100 : 65;
    steps.push({
      label: 'Override: สกิล 神算 (เทพหยั่งรู้)',
      expression: `INT ${casterInt} > ${targetInt} (Preset=${cfg.id})`,
      value: `สำเร็จ ${successChance}% / คริ ${critChance}%`,
    });
  }
  // Priority Override 3: Virtual Reality (虚実 — Cao Cao)
  else if (casterStats.skills.includes('virtualReality') && casterInt > targetInt) {
    successChance = cfg.divineStrategyGuaranteed ? 100 : Math.min(92, cfg.divineStrategyCap);
    steps.push({
      label: 'Override: สกิล 虚実 (ลวงจริง)',
      expression: `INT ${casterInt} > ${targetInt}`,
      value: `สำเร็จ ${successChance}%`,
    });
  }
  // Priority Override 4: Fire God (火神 — Zhou Yu)
  else if (stratagemId === 'fire' && casterStats.skills.includes('fireGod') && casterInt > targetInt) {
    successChance = 100;
    critChance = 100;
    steps.push({
      label: 'Override: สกิล 火神 (เทพอัคคี)',
      expression: `INT ${casterInt} > ${targetInt} → ไฟ 100% + ดาเมจ 2×`,
      value: '100%',
    });
  } else {
    const intTerm = Math.round(intDelta * cfg.stratagemIntSlope);
    const persOffset = targetLeader ? PERSONALITY_STRATAGEM_OFFSET[targetLeader.personality] : 0;
    const abnormalBonus = target.status !== 'normal' ? 10 : 0;

    successChance = Math.max(5, Math.min(95, spec.baseSuccess + intTerm + persOffset + abnormalBonus));
    if (casterStats.skills.includes('deepPlot')) critChance = 100;

    steps.push({
      label: 'ผลต่างสติปัญญา (ΔINT)',
      expression: `${spec.baseSuccess} + (${casterInt} − ${targetInt}) × ${cfg.stratagemIntSlope}`,
      value: `${spec.baseSuccess + intTerm}%`,
    });
    steps.push({
      label: 'นิสัยและสถานะเป้าหมาย',
      expression: `Personality(${persOffset >= 0 ? '+' : ''}${persOffset}%) + Abnormal(+${abnormalBonus}%)`,
      value: `Clamp(5..95) = ${successChance}%`,
    });
  }

  const hookedChance = reg.apply(
    HookId.FUNC_206_STRATAGEM_CHANCE,
    { caster, target, stratagemId, casterInt, targetInt },
    successChance
  );

  const casterName = state.persons[caster.officerIds[0]]?.name ?? 'Caster';
  const targetName = targetLeader?.name ?? 'Target';

  const trace: FormulaTrace = {
    id: `trace_strat_${state.turn}_${state.nextId}`,
    turn: state.turn,
    hookId: HookId.FUNC_206_STRATAGEM_CHANCE,
    preset: reg.getPresetId(),
    title: `FUNC_206 อุบาย ${spec.nameTh}: ${casterName} → ${targetName}`,
    summary: `สำเร็จ ${hookedChance}% / คริ ${critChance}%${canReflect ? ' [เสี่ยงโดน 反計 สะท้อน!]' : ''}`,
    steps,
    finalValue: `${hookedChance}%`,
  };

  return {
    successChance: hookedChance,
    critChance,
    willCost,
    canReflect,
    canChain,
    fireDamageMultiplier,
    trace,
  };
}
