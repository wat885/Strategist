import type {
  City,
  CityBuildingType,
  GameDate,
  GameState,
  HexCoord,
  Officer,
  Unit,
  UnitType,
} from '../types/game';
import { getNeighbors, hexKey } from './hex';
import { BUILDINGS } from './traits';

export function formatGameDate(date: GameDate): string {
  const periodLabel = date.period === 1 ? 'ต้นเดือน' : date.period === 2 ? 'กลางเดือน' : 'ปลายเดือน';
  return `ค.ศ. ${date.year} เดือน ${date.month} (${periodLabel})`;
}

export function advanceGameDate(date: GameDate): GameDate {
  if (date.period < 3) {
    return { ...date, period: (date.period + 1) as 1 | 2 | 3 };
  }
  if (date.month < 12) {
    return { year: date.year, month: date.month + 1, period: 1 };
  }
  return { year: date.year + 1, month: 1, period: 1 };
}

export function countCityBuildings(state: GameState, cityId: string, type: CityBuildingType): number {
  let count = 0;
  for (const tile of Object.values(state.tiles)) {
    if (tile.ownerCityId === cityId && tile.building?.type === type) {
      count++;
    }
  }
  return count;
}

export function countFactionBuildings(
  state: GameState,
  factionId: string,
  type: CityBuildingType
): number {
  let count = 0;
  for (const tile of Object.values(state.tiles)) {
    if (tile.building?.factionId === factionId && tile.building.type === type) {
      count++;
    }
  }
  return count;
}

export function getCityOfficers(state: GameState, cityId: string, availableOnly = false): Officer[] {
  return Object.values(state.officers).filter(
    (o) =>
      o.cityId === cityId &&
      o.status === 'city' &&
      (!availableOnly || !o.actedThisTurn)
  );
}

export function getCityFreeOfficers(state: GameState, cityId: string): Officer[] {
  return Object.values(state.officers).filter(
    (o) => o.cityId === cityId && (o.status === 'free' || o.status === 'captured')
  );
}

export function getCityBuildSlots(state: GameState, cityId: string): HexCoord[] {
  const result: HexCoord[] = [];
  for (const tile of Object.values(state.tiles)) {
    if (tile.terrain === 'buildSlot' && tile.ownerCityId === cityId && !tile.building) {
      result.push({ q: tile.q, r: tile.r });
    }
  }
  return result;
}

export function buildInCitySlot(
  state: GameState,
  cityId: string,
  slot: HexCoord,
  buildingType: CityBuildingType,
  officerId: string
): { state: GameState; message: string; ok: boolean } {
  const city = state.cities[cityId];
  const faction = city ? state.factions[city.factionId] : undefined;
  const officer = state.officers[officerId];
  const tile = state.tiles[hexKey(slot)];
  const info = BUILDINGS[buildingType];

  if (!city || !faction || !officer || !tile) {
    return { state, message: 'ข้อมูลการก่อสร้างไม่ถูกต้อง', ok: false };
  }
  if (tile.terrain !== 'buildSlot' || tile.ownerCityId !== cityId || tile.building) {
    return { state, message: 'ช่องนี้ไม่สามารถสร้างสิ่งปลูกสร้างได้', ok: false };
  }
  if (officer.actedThisTurn || officer.cityId !== cityId || officer.status !== 'city') {
    return { state, message: `${officer.name} ไม่พร้อมปฏิบัติงานในเทิร์นนี้`, ok: false };
  }
  if (city.gold < info.goldCost) {
    return { state, message: `เงินในเมืองไม่พอ (ต้องการ ${info.goldCost})`, ok: false };
  }
  if (faction.ap < info.apCost) {
    return { state, message: `AP ไม่พอ (ต้องการ ${info.apCost})`, ok: false };
  }

  const nextTile = {
    ...tile,
    building: {
      type: buildingType,
      factionId: city.factionId,
      hp: info.maxHp,
      maxHp: info.maxHp,
      cityId,
    },
  };

  const nextState: GameState = {
    ...state,
    factions: {
      ...state.factions,
      [faction.id]: { ...faction, ap: faction.ap - info.apCost },
    },
    cities: {
      ...state.cities,
      [cityId]: { ...city, gold: city.gold - info.goldCost },
    },
    officers: {
      ...state.officers,
      [officerId]: { ...officer, actedThisTurn: true },
    },
    tiles: {
      ...state.tiles,
      [hexKey(slot)]: nextTile,
    },
  };

  return {
    state: nextState,
    message: `${officer.name} สร้าง${info.name}ที่เมือง${city.name}สำเร็จ`,
    ok: true,
  };
}

export function recruitTroops(
  state: GameState,
  cityId: string,
  officerId: string
): { state: GameState; message: string; ok: boolean } {
  const city = state.cities[cityId];
  const faction = city ? state.factions[city.factionId] : undefined;
  const officer = state.officers[officerId];
  const goldCost = 300;
  const apCost = 15;

  if (!city || !faction || !officer) {
    return { state, message: 'ไม่พบข้อมูลเมืองหรือขุนพล', ok: false };
  }
  if (countCityBuildings(state, cityId, 'barracks') === 0) {
    return { state, message: 'ต้องสร้างค่ายเกณฑ์ทหาร (Barracks) รอบเมืองก่อน', ok: false };
  }
  if (officer.actedThisTurn || officer.cityId !== cityId || officer.status !== 'city') {
    return { state, message: `${officer.name} ปฏิบัติงานไปแล้วในเทิร์นนี้`, ok: false };
  }
  if (city.gold < goldCost || faction.ap < apCost) {
    return { state, message: 'เงิน (300) หรือ AP (15) ไม่เพียงพอ', ok: false };
  }

  const baseRecruit = 1000 + Math.round(officer.stats.cha * 12);
  const bonus = officer.traitId === 'benevolence' ? 1.25 : 1.0;
  const gained = Math.round(baseRecruit * bonus);

  const nextCity: City = {
    ...city,
    gold: city.gold - goldCost,
    troops: city.troops + gained,
    order: Math.max(40, city.order - 3),
  };

  return {
    state: {
      ...state,
      factions: { ...state.factions, [faction.id]: { ...faction, ap: faction.ap - apCost } },
      cities: { ...state.cities, [cityId]: nextCity },
      officers: { ...state.officers, [officerId]: { ...officer, actedThisTurn: true } },
    },
    message: `${officer.name} เกณฑ์ทหารที่${city.name} เพิ่ม +${gained.toLocaleString()} นาย`,
    ok: true,
  };
}

export function produceWeapon(
  state: GameState,
  cityId: string,
  officerId: string,
  weaponType: UnitType
): { state: GameState; message: string; ok: boolean } {
  const city = state.cities[cityId];
  const faction = city ? state.factions[city.factionId] : undefined;
  const officer = state.officers[officerId];
  const goldCost = 350;
  const apCost = 15;

  if (!city || !faction || !officer) {
    return { state, message: 'ไม่พบข้อมูลเมืองหรือขุนพล', ok: false };
  }
  const requiredBuilding: CityBuildingType = weaponType === 'cavalry' ? 'stable' : 'forge';
  if (countCityBuildings(state, cityId, requiredBuilding) === 0) {
    const label = requiredBuilding === 'stable' ? 'คอกม้าศึก' : 'โรงตีเหล็ก';
    return { state, message: `ต้องสร้าง${label}รอบเมืองก่อนผลิต`, ok: false };
  }
  if (officer.actedThisTurn || officer.cityId !== cityId || officer.status !== 'city') {
    return { state, message: `${officer.name} ไม่พร้อมปฏิบัติงาน`, ok: false };
  }
  if (city.gold < goldCost || faction.ap < apCost) {
    return { state, message: 'เงิน (350) หรือ AP (15) ไม่พอ', ok: false };
  }

  const gained = 1800 + Math.round(officer.stats.pol * 10);
  const nextCity: City = {
    ...city,
    gold: city.gold - goldCost,
    weapons: {
      ...city.weapons,
      [weaponType]: city.weapons[weaponType] + gained,
    },
  };

  return {
    state: {
      ...state,
      factions: { ...state.factions, [faction.id]: { ...faction, ap: faction.ap - apCost } },
      cities: { ...state.cities, [cityId]: nextCity },
      officers: { ...state.officers, [officerId]: { ...officer, actedThisTurn: true } },
    },
    message: `${officer.name} ผลิตยุทโธปกรณ์ที่${city.name} เพิ่ม +${gained.toLocaleString()}`,
    ok: true,
  };
}

export function drillCityTroops(
  state: GameState,
  cityId: string,
  officerId: string
): { state: GameState; message: string; ok: boolean } {
  const city = state.cities[cityId];
  const faction = city ? state.factions[city.factionId] : undefined;
  const officer = state.officers[officerId];
  const apCost = 10;

  if (!city || !faction || !officer) {
    return { state, message: 'ไม่พบข้อมูลเมืองหรือขุนพล', ok: false };
  }
  if (officer.actedThisTurn || officer.cityId !== cityId || officer.status !== 'city') {
    return { state, message: `${officer.name} ปฏิบัติงานไปแล้ว`, ok: false };
  }
  if (faction.ap < apCost) {
    return { state, message: 'AP ไม่เพียงพอ (ต้องการ 10)', ok: false };
  }

  const willGain = 10 + Math.floor(officer.stats.lead / 15);
  const nextCity: City = {
    ...city,
    will: Math.min(100, city.will + willGain),
    order: Math.min(100, city.order + 5),
  };

  return {
    state: {
      ...state,
      factions: { ...state.factions, [faction.id]: { ...faction, ap: faction.ap - apCost } },
      cities: { ...state.cities, [cityId]: nextCity },
      officers: { ...state.officers, [officerId]: { ...officer, actedThisTurn: true } },
    },
    message: `${officer.name} ฝึกซ้อมทัพที่${city.name} กำลังใจเพิ่มเป็น ${nextCity.will}`,
    ok: true,
  };
}

export function findDeployHex(state: GameState, cityId: string): HexCoord | null {
  const city = state.cities[cityId];
  if (!city) return null;

  const occupied = new Set(Object.values(state.units).map((u) => hexKey(u)));
  const neighbors = getNeighbors({ q: city.q, r: city.r });

  // Prefer road/plain first, then buildSlot/forest
  const sorted = [...neighbors].sort((a, b) => {
    const ta = state.tiles[hexKey(a)]?.terrain;
    const tb = state.tiles[hexKey(b)]?.terrain;
    const score = (t?: string) => (t === 'road' ? 0 : t === 'plain' ? 1 : t === 'buildSlot' ? 2 : 3);
    return score(ta) - score(tb);
  });

  for (const coord of sorted) {
    const tile = state.tiles[hexKey(coord)];
    if (!tile) continue;
    if (tile.terrain === 'river' || tile.terrain === 'mountain' || tile.terrain === 'city') continue;
    if (occupied.has(hexKey(coord))) continue;
    return coord;
  }
  return null;
}

export function deployUnitFromCity(
  state: GameState,
  cityId: string,
  officerId: string,
  unitType: UnitType,
  troopsRequested: number
): { state: GameState; message: string; ok: boolean; unitId?: string } {
  const city = state.cities[cityId];
  const faction = city ? state.factions[city.factionId] : undefined;
  const officer = state.officers[officerId];
  const apCost = 10;

  if (!city || !faction || !officer) {
    return { state, message: 'ไม่พบข้อมูลเมืองหรือขุนพล', ok: false };
  }
  if (officer.status !== 'city' || officer.cityId !== cityId) {
    return { state, message: `${officer.name} ไม่ได้ประจำอยู่ในเมืองนี้`, ok: false };
  }
  if (faction.ap < apCost) {
    return { state, message: 'AP ไม่พอสำหรับยกทัพ (ต้องการ 10)', ok: false };
  }

  const troops = Math.min(troopsRequested, city.troops, city.weapons[unitType], 6000);
  if (troops < 1000) {
    return { state, message: 'ทหารหรืออาวุธสายนี้ไม่พอ (ขั้นต่ำ 1,000)', ok: false };
  }

  const foodNeeded = Math.round(troops * 0.6);
  if (city.food < foodNeeded) {
    return { state, message: `เสบียงในเมืองไม่พอ (ต้องการ ${foodNeeded})`, ok: false };
  }

  const spawn = findDeployHex(state, cityId);
  if (!spawn) {
    return { state, message: 'ไม่มีช่องว่างรอบเมืองสำหรับตั้งทัพ', ok: false };
  }

  const unitId = `unit_${officerId}_${state.turn}_${Object.keys(state.units).length + 1}`;
  const newUnit: Unit = {
    id: unitId,
    factionId: city.factionId,
    officerId,
    unitType,
    q: spawn.q,
    r: spawn.r,
    troops,
    maxTroops: troops,
    will: city.will,
    food: foodNeeded,
    hasMoved: false,
    hasActed: false,
    confusedTurns: 0,
  };

  const nextCity: City = {
    ...city,
    troops: city.troops - troops,
    food: city.food - foodNeeded,
    weapons: {
      ...city.weapons,
      [unitType]: city.weapons[unitType] - troops,
    },
  };

  return {
    state: {
      ...state,
      factions: { ...state.factions, [faction.id]: { ...faction, ap: faction.ap - apCost } },
      cities: { ...state.cities, [cityId]: nextCity },
      officers: {
        ...state.officers,
        [officerId]: { ...officer, status: 'deployed', actedThisTurn: true },
      },
      units: { ...state.units, [unitId]: newUnit },
    },
    message: `${officer.name} ยกทัพออกศึกจาก${city.name} (${troops.toLocaleString()} นาย)`,
    ok: true,
    unitId,
  };
}

export function applyTurnEconomyForFaction(state: GameState, factionId: string): {
  state: GameState;
  summary: string[];
} {
  const summary: string[] = [];
  const faction = state.factions[factionId];
  if (!faction) return { state, summary };

  const academyCount = countFactionBuildings(state, factionId, 'academy');
  const apRecovery = 35 + academyCount * 10;
  const nextFaction = {
    ...faction,
    ap: Math.min(faction.maxAp, faction.ap + apRecovery),
  };

  const nextCities = { ...state.cities };
  for (const city of Object.values(state.cities)) {
    if (city.factionId !== factionId) continue;
    let goldGain = 0;
    let foodGain = 0;

    // 1st period of month: collect tax from markets
    if (state.date.period === 1) {
      const markets = countCityBuildings(state, city.id, 'market');
      goldGain = 200 + markets * 350;
      const farms = countCityBuildings(state, city.id, 'farm');
      foodGain = 1000 + farms * 2200;
    }

    const hpRepair = Math.min(city.maxHp - city.hp, 60);
    nextCities[city.id] = {
      ...city,
      gold: city.gold + goldGain,
      food: city.food + foodGain,
      hp: city.hp + hpRepair,
    };

    if (goldGain > 0 || foodGain > 0) {
      summary.push(`${city.name}: เงิน +${goldGain}, เสบียง +${foodGain.toLocaleString()}`);
    }
  }

  // Upkeep & reset units for this faction
  const nextUnits = { ...state.units };
  const nextOfficers = { ...state.officers };

  // Reset city officers
  for (const officer of Object.values(nextOfficers)) {
    if (officer.factionId === factionId) {
      nextOfficers[officer.id] = { ...officer, actedThisTurn: false };
    }
  }

  for (const unit of Object.values(state.units)) {
    if (unit.factionId !== factionId) continue;
    const foodUpkeep = Math.max(80, Math.round(unit.troops * 0.05));
    let nextFood = Math.max(0, unit.food - foodUpkeep);
    let nextTroops = unit.troops;
    let nextWill = unit.will;

    if (nextFood === 0) {
      // Starvation penalty
      const desertion = Math.round(nextTroops * 0.12);
      nextTroops = Math.max(100, nextTroops - desertion);
      nextWill = Math.max(0, nextWill - 12);
      const officer = state.officers[unit.officerId];
      summary.push(`ทัพ${officer?.name ?? ''} ขาดเสบียง! ทหารหนีทัพ -${desertion}`);
    }

    // Benevolence aura: if Liu Bei is in same faction and deployed/city, boost nearby will slightly
    const hasBenevolenceLeader = Object.values(state.officers).some(
      (o) => o.factionId === factionId && o.traitId === 'benevolence'
    );
    if (hasBenevolenceLeader && nextFood > 0) {
      nextWill = Math.min(100, nextWill + 3);
    }

    nextUnits[unit.id] = {
      ...unit,
      food: nextFood,
      troops: nextTroops,
      will: nextWill,
      hasMoved: false,
      hasActed: false,
      confusedTurns: Math.max(0, unit.confusedTurns - 1),
    };
  }

  return {
    state: {
      ...state,
      factions: { ...state.factions, [factionId]: nextFaction },
      cities: nextCities,
      officers: nextOfficers,
      units: nextUnits,
    },
    summary,
  };
}
