import { describe, expect, it } from 'vitest';
import { createInitialGameState } from '../gameState';
import {
  axialToOffset,
  getNeighbors,
  getReachableHexes,
  getTerrainMoveCost,
  hexDistance,
  hexKey,
  hexToPixel,
  offsetToAxial,
  pixelToHex,
} from '../hex';

describe('hex math and pathfinding', () => {
  it('converts offset <-> axial round-trip accurately', () => {
    for (let row = 0; row < 12; row++) {
      for (let col = 0; col < 16; col++) {
        const axial = offsetToAxial(col, row);
        const back = axialToOffset(axial);
        expect(back).toEqual({ col, row });
      }
    }
  });

  it('converts hexToPixel <-> pixelToHex accurately', () => {
    const coord = { q: 4, r: 3 };
    const pt = hexToPixel(coord, 36);
    expect(pixelToHex(pt.x, pt.y, 36)).toEqual(coord);
  });

  it('computes hexDistance and 6 unique neighbors', () => {
    const origin = { q: 2, r: 2 };
    const neighbors = getNeighbors(origin);
    expect(neighbors).toHaveLength(6);
    for (const n of neighbors) {
      expect(hexDistance(origin, n)).toBe(1);
    }
  });

  it('blocks cavalry from entering mountains', () => {
    expect(getTerrainMoveCost('mountain', 'cavalry')).toBe(Infinity);
    expect(getTerrainMoveCost('mountain', 'spear')).toBe(3);
  });

  it('finds reachable hexes respecting terrain costs', () => {
    const state = createInitialGameState();
    const start = offsetToAxial(4, 3); // road east of Xinye
    const citiesFaction = Object.fromEntries(
      Object.values(state.cities).map((c) => [c.id, c.factionId])
    );
    const reachable = getReachableHexes(start, 4, 'cavalry', 'shu', state.tiles, state.units, citiesFaction);
    // Road tiles east toward bridge should be reachable
    expect(reachable.has(hexKey(offsetToAxial(7, 3)))).toBe(true);
    // City tile itself should not be a stop destination
    expect(reachable.has(hexKey(offsetToAxial(3, 3)))).toBe(false);
  });
});
