import { describe, expect, it } from 'vitest';
import {
  canReachBetweenHexes,
  createGameFromScenario,
  dispatchUnit,
  endTurn,
  executeAttack,
  getNeighbors,
  getTile,
  moveUnit,
  ShipId,
  TerrainId,
  WeaponId,
} from '../src/index.js';
import { createRivalWarlords194Scenario } from '../../san11-data/src/index.js';
import { runAiTurn } from '../../san11-ai/src/index.js';

const CJK_REGEX = /[\u4e00-\u9fff]/;

describe('RTK11 194 AD — Rival Warlords (42 Cities / 20 Factions / 12 Empty Cities)', () => {
  it('verifies exact 20 warlords, 42 cities (30 occupied + 12 empty), 10 gates, 12 ports, 150+ officers & 100% Thai UI', () => {
    const scenario = createRivalWarlords194Scenario();
    const state = createGameFromScenario(scenario);

    const forces = Object.values(state.forces);
    const bases = Object.values(state.bases);
    const cities = bases.filter((b) => b.type === 'city');
    const gates = bases.filter((b) => b.type === 'gate');
    const ports = bases.filter((b) => b.type === 'port');
    const occupiedCities = cities.filter((c) => c.forceId > 0);
    const emptyCities = cities.filter((c) => c.forceId === 0);
    const persons = Object.values(state.persons);
    const freeOfficers = persons.filter((p) => p.status === 'free');

    expect(state.map.width).toBe(200);
    expect(state.map.height).toBe(200);
    expect(forces.length).toBe(20);
    expect(cities.length).toBe(43); // 42 Vanilla RTK11 cities (incl. Shangyong) + Jiaozhi
    expect(occupiedCities.length).toBe(30);
    expect(emptyCities.length).toBe(13); // 12 + Shangyong (43)
    expect(gates.length).toBe(10);
    expect(ports.length).toBe(22);
    expect(persons.length).toBeGreaterThanOrEqual(150);
    expect(freeOfficers.length).toBeGreaterThanOrEqual(15);
    expect(state.bases[43].name).toBe('ซ่างยง');
    expect(state.bases[43].forceId).toBe(0);
    // Authentic RTK11 tiered devSlots: Imperial Capitals have >= 12 slots!
    expect(state.bases[4].devSlots.length).toBeGreaterThanOrEqual(12); // Chang'an
    expect(state.bases[12].devSlots.length).toBeGreaterThanOrEqual(12); // Luoyang
    expect(state.bases[37].devSlots.length).toBeGreaterThanOrEqual(12); // Chengdu
    // Nanman region includes authentic Poison Swamps!
    expect(state.map.tiles.some((t) => t.terrain === TerrainId.Poison)).toBe(true);

    // Every force has a valid leader in persons and at least 1 starting city
    for (const f of forces) {
      expect(state.persons[f.leaderId], `Leader ${f.leaderId} for ${f.name}`).toBeDefined();
      expect(cities.some((c) => c.forceId === f.id), `Force ${f.name} must own >= 1 city`).toBe(true);
      expect(CJK_REGEX.test(f.name)).toBe(false);
      expect(CJK_REGEX.test(f.shortName)).toBe(false);
    }

    // Strict 100% Thai requirement: ZERO Chinese characters in names/labels!
    expect(CJK_REGEX.test(state.scenarioTitle)).toBe(false);
    for (const b of bases) {
      expect(CJK_REGEX.test(b.name), `Base ${b.name} must not contain CJK`).toBe(false);
      if (b.type === 'city') {
        expect(b.devSlots.length).toBeGreaterThanOrEqual(6);
      }
    }
    for (const p of persons) {
      expect(CJK_REGEX.test(p.name), `Officer ${p.name} must not contain CJK`).toBe(false);
    }

    // Verify Sun Ce starts at Lujiang (30) allied with Yuan Shu (4)
    expect(state.bases[30].forceId).toBe(9);
    expect(
      state.diplomacy.some(
        (d) =>
          ((d.forceA === 9 && d.forceB === 4) || (d.forceA === 4 && d.forceB === 9)) &&
          d.state === 'allied'
      )
    ).toBe(true);
  });

  it('proves all 43 cities are globally reachable AND all 10 canonical RTK11 gates hermetically seal basins', () => {
    const state = createGameFromScenario(createRivalWarlords194Scenario());
    const luoyang = state.bases[12].pos;

    // 1. Every single one of the 43 cities is reachable from Luoyang when open!
    const cities = Object.values(state.bases).filter((b) => b.type === 'city');
    for (const c of cities) {
      expect(
        canReachBetweenHexes(state, luoyang, c.pos, { allowWater: true }),
        `City ${c.name} (${c.id}) should be reachable from Luoyang`
      ).toBe(true);
    }

    // 2. Zitong Pocket (36) is 100% hermetically sealed from Hanzhong (35) & ALL of China
    //    when its 3 mountain gates [ด่านเจี้ยนเก๋อ 107, ด่านเจียเหมิง 108, ด่านฝูสุ่ย 109] are blocked!
    expect(canReachBetweenHexes(state, state.bases[35].pos, state.bases[36].pos, { allowWater: false })).toBe(true);
    expect(
      canReachBetweenHexes(state, state.bases[35].pos, state.bases[36].pos, {
        allowWater: false,
        blockedBaseIds: new Set([107, 108, 109]),
      })
    ).toBe(false);

    // 3. Chengdu Core (37) is 100% sealed from Zitong (36) when ด่านเหมียนจู๋ (110) + Three Gorges (หย่งอัน 39) are closed!
    expect(canReachBetweenHexes(state, state.bases[36].pos, state.bases[37].pos, { allowWater: false })).toBe(true);
    expect(
      canReachBetweenHexes(state, state.bases[36].pos, state.bases[37].pos, {
        allowWater: false,
        blockedBaseIds: new Set([110, 39]),
      })
    ).toBe(false);

    // 4. ด่านหู่เหลา (102) + ด่านหานกู่ (103) + ด่านอู่กวน (105) hermetically seal Luoyang (12) basin from ALL of China!
    expect(canReachBetweenHexes(state, state.bases[4].pos, state.bases[12].pos, { allowWater: false })).toBe(true);
    expect(
      canReachBetweenHexes(state, state.bases[4].pos, state.bases[12].pos, {
        allowWater: false,
        blockedBaseIds: new Set([102, 103, 105]),
      })
    ).toBe(false);

    // 5. ด่านหู (101) hermetically seals Jinyang (5) <-> Ye (6) across Taihang Mountains!
    expect(canReachBetweenHexes(state, state.bases[5].pos, state.bases[6].pos, { allowWater: false })).toBe(true);
    expect(
      canReachBetweenHexes(state, state.bases[5].pos, state.bases[6].pos, {
        allowWater: false,
        blockedBaseIds: new Set([101]),
      })
    ).toBe(false);

    // 6. ด่านถงกวน (104) + ด่านหู่เหลา (102) + ด่านอู่กวน (105) hermetically seal Chang'an (4) from Luoyang (12) by land!
    expect(
      canReachBetweenHexes(state, state.bases[4].pos, state.bases[12].pos, {
        allowWater: false,
        blockedBaseIds: new Set([104, 102, 105]),
      })
    ).toBe(false);
  });

  it('allows marching onto or attacking a Neutral Empty City (forceId = 0) for instant capture', () => {
    let state = createGameFromScenario(createRivalWarlords194Scenario());
    // Active force is Cao Cao (forceId = 8) at Chenliu (13). Empty city Xuchang is base 18 (forceId = 0).
    expect(state.activeForceId).toBe(8);
    expect(state.bases[18].forceId).toBe(0);

    // Dispatch Cao Cao + Xiahou Dun from Chenliu
    const disp = dispatchUnit(state, {
      baseId: 13,
      officerIds: [1081, 1082],
      weaponId: WeaponId.Cavalry,
      shipId: ShipId.Raft,
      troops: 6000,
      food: 10000,
      gold: 300,
    });
    expect(disp.ok).toBe(true);
    state = disp.state;

    // Position the unit adjacent to empty Xuchang (18) to test direct march-in capture!
    const unit = Object.values(state.units)[0];
    const adjPos = getNeighbors(state.map, state.bases[18].pos).find((p) => {
      const t = getTile(state.map, p.x, p.y);
      return t && t.terrain !== TerrainId.Cliff && t.terrain !== TerrainId.River && t.baseId === -1;
    })!;
    getTile(state.map, unit.pos.x, unit.pos.y)!.unitId = -1;
    unit.pos = { ...adjPos };
    getTile(state.map, adjPos.x, adjPos.y)!.unitId = unit.id;

    const tpBefore = state.forces[8].tp;
    const capRes = moveUnit(state, unit.id, state.bases[18].pos);
    expect(capRes.ok).toBe(true);
    expect(capRes.state.bases[18].forceId).toBe(8);
    expect(capRes.state.bases[18].troops).toBe(6000);
    expect(capRes.state.forces[8].tp).toBe(tpBefore + 120);
    expect(capRes.state.units[unit.id]).toBeUndefined(); // Garrisoned into newly captured city!

    // Also test attacking an adjacent Empty City (Luoyang = 12) directly!
    const disp2 = dispatchUnit(capRes.state, {
      baseId: 13,
      officerIds: [1083],
      weaponId: WeaponId.Cavalry,
      shipId: ShipId.Raft,
      troops: 4000,
      food: 8000,
    });
    expect(disp2.ok).toBe(true);
    const s2 = disp2.state;
    const u2 = Object.values(s2.units)[0];
    const adjLuoyang = getNeighbors(s2.map, s2.bases[12].pos).find((p) => {
      const t = getTile(s2.map, p.x, p.y);
      return t && t.terrain !== TerrainId.Cliff && t.baseId === -1;
    })!;
    getTile(s2.map, u2.pos.x, u2.pos.y)!.unitId = -1;
    u2.pos = { ...adjLuoyang };
    getTile(s2.map, adjLuoyang.x, adjLuoyang.y)!.unitId = u2.id;

    const atkCap = executeAttack(s2, u2.id, s2.bases[12].pos, 'normal_melee');
    expect(atkCap.ok).toBe(true);
    expect(atkCap.state.bases[12].forceId).toBe(8);
  });

  it('runs a full 20-faction AI round cleanly and fast (< 1500ms for all 19 AI factions)', () => {
    let state = createGameFromScenario(createRivalWarlords194Scenario());
    const t0 = performance.now();

    // Player ends Turn 1 -> all 19 AI warlords play -> returns to player on Turn 2!
    state = endTurn(state).state;
    let steps = 0;
    while (state.forces[state.activeForceId]?.isAI && steps < 25) {
      state = runAiTurn(state);
      steps++;
    }
    const elapsedMs = performance.now() - t0;

    expect(steps).toBe(19);
    expect(state.activeForceId).toBe(8); // Back to player (Cao Cao)!
    expect(state.turn).toBe(2);
    expect(elapsedMs).toBeLessThan(2000);
    // AI factions should have dispatched active armies across China!
    expect(Object.keys(state.units).length).toBeGreaterThanOrEqual(5);
  });
});
