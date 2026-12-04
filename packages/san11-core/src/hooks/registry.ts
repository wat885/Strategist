import { HookId, HookPresetId } from '../schema/enums.js';

/**
 * Parameter table exposed via PKHookRegistry so switching between
 * `san11pk_vanilla` and `sire_balanced` (or custom user hooks) cleanly modifies
 * every San11PK formula without touching engine code.
 */
export interface HookPresetConfig {
  id: HookPresetId;
  label: string;
  description: string;
  /** FUNC_209: Multiplier for critical damage (Vanilla=1.15, SIRE=1.20) */
  critMultiplier: number;
  /** FUNC_209: Divisor for squared stat gap (Vanilla=300, SIRE=260 for stronger stat scaling) */
  atkSqDivisor: number;
  /** FUNC_209: Floor defense stat (Vanilla=40, SIRE=45) */
  defFloor: number;
  /** FUNC_209: Counter advantage multiplier (Vanilla=1.15 / 0.85) */
  advantageMultiplier: number;
  disadvantageMultiplier: number;
  /** FUNC_209: Global damage scale */
  globalDamageScale: number;
  /** FUNC_206: Whether Divine Strategy (神算) gives guaranteed 100% crit or capped at 92% in SIRE */
  divineStrategyGuaranteed: boolean;
  divineStrategyCap: number;
  /** FUNC_206: Stratagem INT delta multiplier */
  stratagemIntSlope: number;
  /** FUNC_152: Food consumed per 1,000 troops per 10-day turn (Vanilla=25) */
  foodPer1000Troops: number;
  /** FUNC_163: Max deputy bonus cap */
  allowDeputyStatStack: boolean;
  /** FUNC_211: Base capture probability (%) */
  baseCaptureChance: number;
  /** FUNC_212: Base fire tile damage */
  baseFireDamage: number;
  /** FUNC_100: Building cost multiplier */
  buildCostScale: number;
}

export const HOOK_PRESETS: Record<HookPresetId, HookPresetConfig> = {
  san11pk_vanilla: {
    id: 'san11pk_vanilla',
    label: 'San11PK Vanilla (ต้นฉบับ 2006)',
    description:
      'สูตรคำนวณต้นฉบับจาก Reverse Engineering ของ San11PK — สกิลเทพหยั่งรู้ติด 100%+คริ, Atk²/300, คริ 1.15×, เสบียง 25/1,000 คน/เทิร์น',
    critMultiplier: 1.15,
    atkSqDivisor: 300,
    defFloor: 40,
    advantageMultiplier: 1.15,
    disadvantageMultiplier: 0.85,
    globalDamageScale: 1.0,
    divineStrategyGuaranteed: true,
    divineStrategyCap: 100,
    stratagemIntSlope: 1.8,
    foodPer1000Troops: 25,
    allowDeputyStatStack: true,
    baseCaptureChance: 25,
    baseFireDamage: 550,
    buildCostScale: 1.0,
  },
  sire_balanced: {
    id: 'sire_balanced',
    label: 'SIRE Balanced (ปรับสมดุลคอมมูนิตี้)',
    description:
      'Preset สไตล์ SIRE v2 — สกิลเทพหยั่งรู้ปรับเพดาน 92% ไม่โกงขาด, คริติคอลแรงขึ้น 1.25×, ค่า Atk² แรงขึ้น (/260), เสบียงตึงขึ้น 30/1,000 คน/เทิร์น',
    critMultiplier: 1.25,
    atkSqDivisor: 260,
    defFloor: 45,
    advantageMultiplier: 1.2,
    disadvantageMultiplier: 0.82,
    globalDamageScale: 1.05,
    divineStrategyGuaranteed: false,
    divineStrategyCap: 92,
    stratagemIntSlope: 1.6,
    foodPer1000Troops: 30,
    allowDeputyStatStack: true,
    baseCaptureChance: 22,
    baseFireDamage: 680,
    buildCostScale: 1.0,
  },
};

export type HookCallback<TInput = unknown, TOutput = unknown> = (
  input: TInput,
  defaultResult: TOutput,
  config: HookPresetConfig
) => TOutput;

/**
 * PK2.2-Style Hook Registry: allows registering custom formula overrides per HookId
 * and switching presets at runtime.
 */
export class PKHookRegistry {
  private presetId: HookPresetId;
  private customOverrides: Partial<HookPresetConfig>;
  private overrides = new Map<HookId, HookCallback<any, any>>();

  constructor(
    initialPreset: HookPresetId = 'san11pk_vanilla',
    customOverrides?: Partial<HookPresetConfig>
  ) {
    this.presetId = initialPreset;
    this.customOverrides = customOverrides ? { ...customOverrides } : {};
  }

  getPresetId(): HookPresetId {
    return this.presetId;
  }

  getConfig(): HookPresetConfig {
    return { ...HOOK_PRESETS[this.presetId], ...this.customOverrides };
  }

  setPreset(presetId: HookPresetId): void {
    this.presetId = presetId;
  }

  setCustomOverrides(overrides: Partial<HookPresetConfig>): void {
    this.customOverrides = { ...this.customOverrides, ...overrides };
  }

  clearCustomOverrides(): void {
    this.customOverrides = {};
  }

  setHook<TInput, TOutput>(hookId: HookId, fn: HookCallback<TInput, TOutput>): void {
    this.overrides.set(hookId, fn);
  }

  clearHook(hookId: HookId): void {
    this.overrides.delete(hookId);
  }

  clearAllHooks(): void {
    this.overrides.clear();
  }

  apply<TInput, TOutput>(hookId: HookId, input: TInput, defaultResult: TOutput): TOutput {
    const fn = this.overrides.get(hookId);
    if (!fn) return defaultResult;
    return fn(input, defaultResult, this.getConfig());
  }
}

export function getPresetConfig(
  presetId: HookPresetId,
  customOverrides?: Partial<HookPresetConfig>
): HookPresetConfig {
  return { ...HOOK_PRESETS[presetId], ...(customOverrides ?? {}) };
}
