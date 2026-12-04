import { describe, expect, it } from 'vitest';
import {
  canReachBetweenHexes,
  canStepBetweenTiles,
  createGameFromScenario,
  getNeighbors,
  getTile,
  TerrainId,
  WeaponId,
} from '../src/index.js';
import {
  createAllChina200x200Scenario,
  createGuanduScenario,
  createJingzhouRedCliffsScenario,
} from '../../san11-data/src/index.js';

describe('Authentic RTK11 Map Topology: Impassable Cliffs, Steep Riverbanks & Sealed Chokepoint Gates', () => {
  it('forbids land units from stepping off normal grass into River, allowing ONLY Port/Landing/Ford/Bridge', () => {
    const state = createGameFromScenario(createJingzhouRedCliffsScenario());
    // Find a normal Grass/Forest/Earth tile adjacent to a River tile
    let checkedNormalBank = false;
    let checkedLandingBank = false;

    for (const tile of state.map.tiles) {
      if (tile.terrain === TerrainId.Grass || tile.terrain === TerrainId.Forest) {
        const waterNeighbor = getNeighbors(state.map, tile)
          .map((p) => getTile(state.map, p.x, p.y)!)
          .find((nt) => nt.terrain === TerrainId.River || nt.terrain === TerrainId.Sea);
        if (waterNeighbor) {
          expect(canStepBetweenTiles(state, tile, waterNeighbor, WeaponId.Spear)).toBe(false);
          checkedNormalBank = true;
          break;
        }
      }
    }

    for (const tile of state.map.tiles) {
      if (tile.terrain === TerrainId.Landing || (tile.baseId !== -1 && state.bases[tile.baseId]?.type === 'port')) {
        const waterNeighbor = getNeighbors(state.map, tile)
          .map((p) => getTile(state.map, p.x, p.y)!)
          .find((nt) => nt.terrain === TerrainId.River || nt.terrain === TerrainId.Sea);
        if (waterNeighbor) {
          expect(canStepBetweenTiles(state, tile, waterNeighbor, WeaponId.Spear)).toBe(true);
          checkedLandingBank = true;
          break;
        }
      }
    }

    expect(checkedNormalBank).toBe(true);
    expect(checkedLandingBank).toBe(true);
  });

  it('forbids Siege & Transport units from entering narrow MountainPath and ALL units from Cliff', () => {
    const state = createGameFromScenario(createJingzhouRedCliffsScenario());
    const roadTile = state.map.tiles.find((t) => t.terrain === TerrainId.Road)!;
    const cliffTile = state.map.tiles.find((t) => t.terrain === TerrainId.Cliff)!;
    const mountainTile = state.map.tiles.find((t) => t.terrain === TerrainId.MountainPath)!;

    expect(canStepBetweenTiles(state, roadTile, cliffTile, WeaponId.Spear)).toBe(false);
    expect(canStepBetweenTiles(state, roadTile, cliffTile, WeaponId.Cavalry)).toBe(false);
    expect(canStepBetweenTiles(state, roadTile, mountainTile, WeaponId.Ram)).toBe(false);
    expect(canStepBetweenTiles(state, roadTile, mountainTile, WeaponId.Catapult)).toBe(false);
    expect(canStepBetweenTiles(state, roadTile, mountainTile, WeaponId.Transport)).toBe(false);
    expect(canStepBetweenTiles(state, roadTile, mountainTile, WeaponId.Spear)).toBe(true);
  });

  it('proves 48x48 Jingzhou Gates hermetically seal land corridors when closed and connect when open', () => {
    const state = createGameFromScenario(createJingzhouRedCliffsScenario());
    const jiangling = state.bases[2].pos; // (10,39)
    const jiangxia = state.bases[1].pos;  // (25,35)
    const jingnanGateId = 7;              // ด่านเกงหนาน (16,39)

    // Open: connected by land!
    expect(canReachBetweenHexes(state, jiangling, jiangxia, { allowWater: false })).toBe(true);
    // Closed: blocking ด่านเกงหนาน cuts off land path 100%! (can't walk around the cliffs!)
    expect(
      canReachBetweenHexes(state, jiangling, jiangxia, {
        allowWater: false,
        blockedBaseIds: new Set([jingnanGateId]),
      })
    ).toBe(false);

    // Same proof for Xiangyang (4) <-> Xinye (3) sealed by ด่านหนานหยาง (8)!
    expect(canReachBetweenHexes(state, state.bases[4].pos, state.bases[3].pos, { allowWater: false })).toBe(true);
    expect(
      canReachBetweenHexes(state, state.bases[4].pos, state.bases[3].pos, {
        allowWater: false,
        blockedBaseIds: new Set([8]),
      })
    ).toBe(false);
  });

  it('proves 200x200 RTK11 China Legendary Gates (Jian\'ge, Tongguan, Hulao, Huguan) hermetically seal basins!', () => {
    const state = createGameFromScenario(createAllChina200x200Scenario());

    // 1. ด่านเจี้ยนเก๋อ (6) seals Hanzhong (2) <-> Zitong (11) 100% by land!
    expect(canReachBetweenHexes(state, state.bases[2].pos, state.bases[11].pos, { allowWater: false })).toBe(true);
    expect(
      canReachBetweenHexes(state, state.bases[2].pos, state.bases[11].pos, {
        allowWater: false,
        blockedBaseIds: new Set([6]),
      })
    ).toBe(false);

    // 2. ด่านถงกวน (109) + ด่านหู่เหลา (108) + ด่านอู่กวน (117) COMPLETELY seal Luoyang (101) basin!
    expect(canReachBetweenHexes(state, state.bases[104].pos, state.bases[101].pos, { allowWater: false })).toBe(true);
    expect(
      canReachBetweenHexes(state, state.bases[104].pos, state.bases[101].pos, {
        allowWater: false,
        blockedBaseIds: new Set([109, 108, 117]),
      })
    ).toBe(false);

    // 3. ด่านหู (116) seals Jinyang (112) <-> Ye (103) across Taihang Mountains 100%!
    expect(canReachBetweenHexes(state, state.bases[112].pos, state.bases[103].pos, { allowWater: false })).toBe(true);
    expect(
      canReachBetweenHexes(state, state.bases[112].pos, state.bases[103].pos, {
        allowWater: false,
        blockedBaseIds: new Set([116]),
      })
    ).toBe(false);

    // 4. Global Reachability: Every single city on 200x200 is reachable from Luoyang when open!
    const cities = Object.values(state.bases).filter((b) => b.type === 'city');
    for (const c of cities) {
      expect(
        canReachBetweenHexes(state, state.bases[101].pos, c.pos, { allowWater: true }),
        `City ${c.name} (${c.id}) should be reachable from Luoyang`
      ).toBe(true);
    }
  });

  it('proves 64x48 Guandu bases are all connected via Ports/Fords/Landings & Gates', () => {
    const state = createGameFromScenario(createGuanduScenario());
    for (const b of Object.values(state.bases)) {
      expect(
        canReachBetweenHexes(state, state.bases[101].pos, b.pos, { allowWater: true }),
        `Guandu base ${b.name} should be reachable from Xuchang`
      ).toBe(true);
    }
  });
});
