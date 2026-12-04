import type { GameState, HexCoord, StratagemType, Unit } from '../types/game';
import { countFactionBuildings } from './city';
import { getEffectiveWillCost } from './combat';
import { getNeighbors, hexDistance, hexKey } from './hex';

export interface StratagemInfo {
  type: StratagemType;
  name: string;
  willCost: number;
  range: number;
  description: string;
}

export const STRATAGEMS: Record<StratagemType, StratagemInfo> = {
  fire: {
    type: 'fire',
    name: 'อุบายเพลิง',
    willCost: 12,
    range: 2,
    description: 'จุดไฟเผาเป้าหมายในระยะ 2 ช่อง (ลามป่าทึบและจุดระเบิดกับดักไฟ)',
  },
  confuse: {
    type: 'confuse',
    name: 'ปั่นป่วน',
    willCost: 15,
    range: 2,
    description: 'ทำให้ทัพศัตรูสับสน เดินและโจมตีไม่ได้ 1–2 เทิร์น',
  },
  rally: {
    type: 'rally',
    name: 'ปลุกใจ',
    willCost: 10,
    range: 2,
    description: 'ฟื้นฟูกำลังใจ (Will) +22 และล้างสถานะสับสนให้ทัพพันธมิตร',
  },
};

export function calculateStratagemSuccessRate(
  state: GameState,
  caster: Unit,
  targetUnit: Unit | undefined,
  type: StratagemType
): number {
  const casterOff = state.officers[caster.officerId];
  const academyBonus = countFactionBuildings(state, caster.factionId, 'academy') * 10;
  const brilliantBonus = casterOff.traitId === 'brilliantMind' ? 15 : 0;

  if (type === 'rally') {
    return Math.min(100, 75 + Math.round(casterOff.stats.int * 0.25) + academyBonus + brilliantBonus);
  }

  const targetInt = targetUnit ? state.officers[targetUnit.officerId].stats.int : 60;

  if (targetUnit && state.officers[targetUnit.officerId].traitId === 'insight' && type === 'confuse') {
    return 0;
  }

  if (casterOff.traitId === 'divineStrategy' && casterOff.stats.int > targetInt) {
    return 100;
  }

  const intDiff = casterOff.stats.int - targetInt;
  const base = type === 'fire' ? 62 : 55;
  return Math.max(15, Math.min(98, Math.round(base + intDiff * 1.15 + academyBonus + brilliantBonus)));
}

export interface StratagemOutcome {
  state: GameState;
  success: boolean;
  reflected: boolean;
  message: string;
}

export function executeStratagem(
  state: GameState,
  casterId: string,
  targetCoord: HexCoord,
  type: StratagemType,
  rng: () => number = Math.random
): StratagemOutcome {
  const caster = state.units[casterId];
  if (!caster || caster.hasActed || caster.confusedTurns > 0) {
    return { state, success: false, reflected: false, message: 'ทัพนี้ไม่สามารถใช้อุบายได้ในเทิร์นนี้' };
  }

  const info = STRATAGEMS[type];
  const willCost = getEffectiveWillCost(state, caster, info.willCost);
  if (caster.will < willCost) {
    return { state, success: false, reflected: false, message: `กำลังใจไม่พอ (ต้องการ ${willCost})` };
  }
  if (hexDistance(caster, targetCoord) > info.range) {
    return { state, success: false, reflected: false, message: 'เป้าหมายอยู่นอกระยะอุบาย' };
  }

  const targetKey = hexKey(targetCoord);
  const targetTile = state.tiles[targetKey];
  if (!targetTile) {
    return { state, success: false, reflected: false, message: 'ไม่พบพื้นที่เป้าหมาย' };
  }

  const targetUnit = Object.values(state.units).find((u) => hexKey(u) === targetKey);
  const casterOff = state.officers[caster.officerId];

  // Validate target appropriateness
  if (type === 'confuse' && (!targetUnit || targetUnit.factionId === caster.factionId)) {
    return { state, success: false, reflected: false, message: 'อุบายปั่นป่วนต้องเลือกทัพศัตรู' };
  }
  if (type === 'rally' && (!targetUnit || targetUnit.factionId !== caster.factionId)) {
    return { state, success: false, reflected: false, message: 'อุบายปลุกใจต้องเลือกทัพพันธมิตร' };
  }

  const rate = calculateStratagemSuccessRate(state, caster, targetUnit, type);
  const roll = rng() * 100;
  const success = roll < rate;

  let nextUnits = {
    ...state.units,
    [caster.id]: {
      ...caster,
      will: Math.max(0, caster.will - willCost),
      hasActed: true,
      hasMoved: true,
    },
  };
  const nextTiles = { ...state.tiles };

  if (!success) {
    // Check Sima Yi's Deep Counsel reflect trait!
    if (
      targetUnit &&
      targetUnit.factionId !== caster.factionId &&
      state.officers[targetUnit.officerId].traitId === 'deepCounsel'
    ) {
      if (type === 'confuse') {
        nextUnits[caster.id] = { ...nextUnits[caster.id], confusedTurns: 1 };
      } else if (type === 'fire') {
        const casterKey = hexKey(caster);
        nextTiles[casterKey] = { ...nextTiles[casterKey], fireTurns: 2 };
        nextUnits[caster.id] = {
          ...nextUnits[caster.id],
          troops: Math.max(100, nextUnits[caster.id].troops - 380),
        };
      }
      const targetOff = state.officers[targetUnit.officerId];
      return {
        state: { ...state, units: nextUnits, tiles: nextTiles },
        success: false,
        reflected: true,
        message: `${targetOff.name} ใช้สกิล "สะท้อนกล" ตีอุบาย${info.name}ของ${casterOff.name}กลับคืน!`,
      };
    }

    return {
      state: { ...state, units: nextUnits },
      success: false,
      reflected: false,
      message: `${casterOff.name} ใช้อุบาย${info.name}ล้มเหลว (โอกาส ${rate}%)`,
    };
  }

  // Handle Success Effects
  if (type === 'rally' && targetUnit) {
    nextUnits[targetUnit.id] = {
      ...nextUnits[targetUnit.id],
      will: Math.min(100, targetUnit.will + 22),
      confusedTurns: 0,
    };
    const allyOff = state.officers[targetUnit.officerId];
    return {
      state: { ...state, units: nextUnits },
      success: true,
      reflected: false,
      message: `${casterOff.name} ปลุกใจทัพ${allyOff.name} กำลังใจพุ่งขึ้น +22!`,
    };
  }

  if (type === 'confuse' && targetUnit) {
    const duration = casterOff.stats.int - state.officers[targetUnit.officerId].stats.int >= 25 ? 2 : 1;
    nextUnits[targetUnit.id] = {
      ...targetUnit,
      confusedTurns: Math.max(targetUnit.confusedTurns, duration),
      will: Math.max(0, targetUnit.will - 10),
    };
    const targetOff = state.officers[targetUnit.officerId];
    return {
      state: { ...state, units: nextUnits },
      success: true,
      reflected: false,
      message: `${casterOff.name} ปั่นป่วนทัพ${targetOff.name} สำเร็จ! ติดสถานะสับสน ${duration} เทิร์น`,
    };
  }

  // Fire stratagem: ignites target tile, spreads to adjacent forest & detonates fireTrap!
  const ignitedKeys = new Set<string>([targetKey]);
  nextTiles[targetKey] = {
    ...targetTile,
    fireTurns: Math.max(targetTile.fireTurns, targetTile.terrain === 'forest' ? 3 : 2),
    building: targetTile.building?.type === 'fireTrap' ? undefined : targetTile.building,
  };

  let trapBonus = targetTile.building?.type === 'fireTrap' ? 1.5 : 1.0;

  for (const n of getNeighbors(targetCoord)) {
    const nk = hexKey(n);
    const nt = nextTiles[nk];
    if (!nt) continue;
    if (nt.terrain === 'forest' || nt.building?.type === 'fireTrap') {
      ignitedKeys.add(nk);
      if (nt.building?.type === 'fireTrap') trapBonus = 1.5;
      nextTiles[nk] = {
        ...nt,
        fireTurns: Math.max(nt.fireTurns, 3),
        building: nt.building?.type === 'fireTrap' ? undefined : nt.building,
      };
    }
  }

  const divineMult = casterOff.traitId === 'divineStrategy' ? 1.4 : 1.0;
  const baseFireDmg = Math.round((380 + casterOff.stats.int * 4.5) * divineMult * trapBonus);
  const hitNames: string[] = [];
  const nextOfficers = { ...state.officers };

  for (const unit of Object.values(nextUnits)) {
    if (ignitedKeys.has(hexKey(unit)) && unit.factionId !== caster.factionId) {
      const victimOff = state.officers[unit.officerId];
      const resist = victimOff.traitId === 'insight' ? 0.5 : 1.0;
      const dmg = Math.round(baseFireDmg * resist);
      const rem = Math.max(0, unit.troops - dmg);
      hitNames.push(`${victimOff.name} (-${dmg})`);
      if (rem === 0) {
        delete nextUnits[unit.id];
        const home = Object.values(state.cities).find((c) => c.factionId === unit.factionId);
        nextOfficers[victimOff.id] = {
          ...victimOff,
          status: home ? 'city' : 'free',
          cityId: home ? home.id : null,
          actedThisTurn: true,
        };
      } else {
        nextUnits[unit.id] = { ...unit, troops: rem, will: Math.max(0, unit.will - 8) };
      }
    }
  }

  const spreadNote = ignitedKeys.size > 1 ? ` ไฟลาม ${ignitedKeys.size} ช่อง!` : '';
  const hitNote = hitNames.length > 0 ? ` เผาโดน: ${hitNames.join(', ')}` : '';
  return {
    state: { ...state, units: nextUnits, tiles: nextTiles, officers: nextOfficers },
    success: true,
    reflected: false,
    message: `${casterOff.name} จุดอุบายเพลิงสำเร็จ!${spreadNote}${hitNote}`,
  };
}
