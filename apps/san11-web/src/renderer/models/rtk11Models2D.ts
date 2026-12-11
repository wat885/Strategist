import { Graphics } from 'pixi.js';
import {
  Base,
  Facility,
  GameState,
  Season,
  ShipId,
  TerrainId,
  Unit,
  WeaponId,
} from '@san11/core';
import { getCityTier, unitHasLegendarySkill } from './rtk11Models3D.js';

/**
 * Crisp 2.5D RTK11 Architectural & Military Vector Model Drawers for PixiJS v8!
 */

export function drawBase2D(
  g: Graphics,
  base: Base,
  px: number,
  py: number,
  fColor: number
): void {
  const isNeutral = base.forceId === 0;
  const roofCol = isNeutral ? 0x64748b : fColor;

  if (base.type === 'city') {
    const tier = getCityTier(base);

    if (tier === 1) {
      // TIER 1: IMPERIAL METROPOLIS (Double wall, 4 corner pagoda towers, 3-tier Han palace, golden finial!)
      g.ellipse(px + 2, py + 16, 30, 10).fill({ color: 0x000000, alpha: 0.45 });
      g.roundRect(px - 26, py - 14, 52, 30, 3)
        .fill({ color: 0x52525b })
        .stroke({ width: 2, color: 0x18181b });
      g.rect(px - 21, py - 10, 42, 22).fill({ color: 0x2c2723 });
      // 4 corner pagoda turrets with mini faction roofs
      for (const [tx, ty] of [
        [-26, -15],
        [19, -15],
        [-26, 9],
        [19, 9],
      ]) {
        g.rect(px + tx, py + ty, 7, 8)
          .fill({ color: 0x71717a })
          .stroke({ width: 1, color: 0x18181b });
        g.poly([px + tx - 1, py + ty, px + tx + 3.5, py + ty - 5, px + tx + 8, py + ty]).fill({ color: roofCol });
      }
      // Front arched city gate
      g.roundRect(px - 4, py + 7, 8, 9, 3).fill({ color: 0x0c0a09 });
      // 3-Tier Imperial Palace Roofs
      g.poly([px - 20, py - 9, px - 14, py - 18, px + 14, py - 18, px + 20, py - 9])
        .fill({ color: roofCol })
        .stroke({ width: 1.3, color: 0xfef3c7 });
      g.poly([px - 15, py - 18, px - 10, py - 26, px + 10, py - 26, px + 15, py - 18])
        .fill({ color: roofCol })
        .stroke({ width: 1.2, color: 0xfde047 });
      g.poly([px - 9, py - 26, px, py - 33, px + 9, py - 26])
        .fill({ color: 0xeab308 })
        .stroke({ width: 1, color: 0xfef9c3 });
      if (!isNeutral) {
        g.moveTo(px + 18, py - 12).lineTo(px + 18, py - 34).stroke({ width: 1.6, color: 0xfef3c7 });
        g.poly([px + 18, py - 34, px + 30, py - 29, px + 18, py - 25]).fill({ color: fColor });
      }
    } else if (tier === 2) {
      // TIER 2: MAJOR REGIONAL CITY
      g.ellipse(px + 2, py + 15, 25, 9).fill({ color: 0x000000, alpha: 0.42 });
      g.roundRect(px - 22, py - 12, 44, 27, 3)
        .fill({ color: 0x57534e })
        .stroke({ width: 1.8, color: 0x1c1917 });
      g.rect(px - 17, py - 8, 34, 19).fill({ color: 0x2a2623 });
      for (const [tx, ty] of [
        [-22, -13],
        [16, -13],
        [-22, 9],
        [16, 9],
      ]) {
        g.rect(px + tx, py + ty, 6, 7).fill({ color: 0x78716c });
      }
      g.roundRect(px - 3.5, py + 6, 7, 8, 3).fill({ color: 0x0c0a09 });
      g.poly([px - 17, py - 10, px - 11, py - 19, px + 11, py - 19, px + 17, py - 10])
        .fill({ color: roofCol })
        .stroke({ width: 1.3, color: 0xfef3c7 });
      g.poly([px - 11, py - 19, px, py - 27, px + 11, py - 19])
        .fill({ color: roofCol })
        .stroke({ width: 1.2, color: 0xfde047 });
      if (!isNeutral) {
        g.moveTo(px + 15, py - 10).lineTo(px + 15, py - 29).stroke({ width: 1.5, color: 0xfef3c7 });
        g.poly([px + 15, py - 29, px + 26, py - 25, px + 15, py - 21]).fill({ color: fColor });
      }
    } else {
      // TIER 3: FRONTIER TOWN
      g.ellipse(px + 1, py + 14, 21, 7).fill({ color: 0x000000, alpha: 0.38 });
      g.roundRect(px - 18, py - 9, 36, 23, 3)
        .fill({ color: 0x786753 })
        .stroke({ width: 1.6, color: 0x292524 });
      g.rect(px - 14, py - 5, 28, 15).fill({ color: 0x362f28 });
      g.poly([px - 14, py - 9, px, py - 21, px + 14, py - 9])
        .fill({ color: roofCol })
        .stroke({ width: 1.2, color: 0xfef3c7 });
      if (!isNeutral) {
        g.moveTo(px + 12, py - 9).lineTo(px + 12, py - 25).stroke({ width: 1.3, color: 0xfef3c7 });
        g.poly([px + 12, py - 25, px + 22, py - 21, px + 12, py - 18]).fill({ color: fColor });
      }
    }
  } else if (base.type === 'gate') {
    // CANYON GATE FORTRESS
    g.ellipse(px + 1, py + 13, 25, 7).fill({ color: 0x000000, alpha: 0.42 });
    g.roundRect(px - 23, py - 10, 46, 22, 2)
      .fill({ color: 0x57534e })
      .stroke({ width: 2, color: 0x1c1917 });
    for (let cx = -19; cx <= 15; cx += 8) {
      g.rect(px + cx, py - 14, 5, 4).fill({ color: 0x78716c });
    }
    // Twin towers
    g.rect(px - 23, py - 16, 8, 18).fill({ color: 0x6b6762 }).stroke({ width: 1, color: 0x1c1917 });
    g.rect(px + 15, py - 16, 8, 18).fill({ color: 0x6b6762 }).stroke({ width: 1, color: 0x1c1917 });
    // Arched tunnel
    g.roundRect(px - 6, py + 1, 12, 11, 5).fill({ color: 0x0c0a09 });
    // Central command roof
    g.poly([px - 14, py - 11, px, py - 23, px + 14, py - 11])
      .fill({ color: roofCol })
      .stroke({ width: 1.4, color: 0xfef3c7 });
  } else {
    // RIVER PORT: Timber Quay + Warehouse + Moored War-Junk Sailboat!
    g.ellipse(px, py + 11, 21, 7).fill({ color: 0x000000, alpha: 0.34 });
    g.roundRect(px - 19, py - 7, 38, 16, 4)
      .fill({ color: 0x6b4a2b })
      .stroke({ width: 1.6, color: roofCol });
    for (let wx = -15; wx <= 15; wx += 7) {
      g.moveTo(px + wx, py - 6).lineTo(px + wx, py + 8).stroke({ width: 1, color: 0x3b2412 });
    }
    // Storehouse
    g.rect(px - 15, py - 13, 12, 8).fill({ color: 0xd6cbb5 });
    g.poly([px - 17, py - 13, px - 9, py - 19, px - 1, py - 13]).fill({ color: roofCol });
    // Moored War-Junk Sailboat
    g.poly([px - 2, py - 8, px + 16, py - 8, px + 13, py - 3, px + 1, py - 3]).fill({ color: 0x4a2e16 });
    g.poly([px + 6, py - 24, px + 16, py - 10, px + 6, py - 10])
      .fill({ color: 0xfef9c3 })
      .stroke({ width: 1, color: roofCol });
  }

  // Damage Smoke & Fire if HP < 50%!
  if (!isNeutral && base.hp < base.maxHp * 0.5) {
    g.circle(px + 9, py - 20, 6).fill({ color: 0x1f2937, alpha: 0.72 });
    g.circle(px + 13, py - 26, 4.5).fill({ color: 0x374151, alpha: 0.55 });
    g.poly([px + 5, py - 13, px + 9, py - 22, px + 13, py - 13]).fill({ color: 0xf97316, alpha: 0.9 });
  }
}

export function drawFacility2D(
  g: Graphics,
  fac: Facility,
  px: number,
  py: number,
  fColor: number,
  season: Season
): void {
  g.ellipse(px, py + 9, 16, 6).fill({ color: 0x000000, alpha: 0.32 });

  switch (fac.type) {
    case 'farm': {
      const cropCol = season === 'autumn' ? 0xd9a024 : season === 'winter' ? 0x94a3b8 : 0x4d8b31;
      g.roundRect(px - 16, py - 9, 32, 18, 4)
        .fill({ color: cropCol, alpha: 0.94 })
        .stroke({ width: 1.4, color: 0x785a32 });
      g.moveTo(px - 14, py).lineTo(px + 14, py).stroke({ width: 1, color: 0x5c4424 });
      g.moveTo(px, py - 8).lineTo(px, py + 8).stroke({ width: 1, color: 0x5c4424 });
      break;
    }
    case 'market': {
      g.roundRect(px - 16, py - 8, 32, 17, 4)
        .fill({ color: 0x2a2420, alpha: 0.94 })
        .stroke({ width: 1.4, color: 0xf59e0b });
      g.poly([px - 17, py - 7, px - 8, py - 14, px, py - 7]).fill({ color: 0xd97706 });
      g.poly([px, py - 7, px + 9, py - 14, px + 17, py - 7]).fill({ color: fColor });
      break;
    }
    case 'forge': {
      g.roundRect(px - 15, py - 9, 30, 18, 4)
        .fill({ color: 0x374151, alpha: 0.96 })
        .stroke({ width: 1.5, color: 0xf97316 });
      g.rect(px + 6, py - 16, 5, 9).fill({ color: 0x1f2937 });
      g.circle(px - 4, py - 1, 4.5).fill({ color: 0xf97316, alpha: 0.92 });
      break;
    }
    case 'mint': {
      g.roundRect(px - 16, py - 8, 32, 17, 4)
        .fill({ color: 0x262320, alpha: 0.94 })
        .stroke({ width: 1.6, color: 0xfacc15 });
      g.poly([px - 18, py - 8, px, py - 17, px + 18, py - 8]).fill({ color: 0xfacc15 });
      break;
    }
    case 'granary': {
      g.circle(px - 7, py - 1, 9).fill({ color: 0xd6cbb5 }).stroke({ width: 1.4, color: 0xca8a04 });
      g.circle(px + 7, py - 1, 9).fill({ color: 0xd6cbb5 }).stroke({ width: 1.4, color: 0xca8a04 });
      g.poly([px - 15, py - 5, px - 7, py - 13, px + 1, py - 5]).fill({ color: 0xca8a04 });
      g.poly([px - 1, py - 5, px + 7, py - 13, px + 15, py - 5]).fill({ color: 0xca8a04 });
      break;
    }
    case 'academy': {
      g.roundRect(px - 16, py - 8, 32, 17, 4)
        .fill({ color: 0x1e293b, alpha: 0.95 })
        .stroke({ width: 1.5, color: 0x38bdf8 });
      g.poly([px - 18, py - 8, px, py - 17, px + 18, py - 8]).fill({ color: 0x1d4ed8 });
      break;
    }
    default: {
      g.roundRect(px - 16, py - 8, 32, 17, 4)
        .fill({ color: 0x262320, alpha: 0.94 })
        .stroke({ width: 1.5, color: fColor });
      g.poly([px - 18, py - 8, px, py - 15, px + 18, py - 8]).fill({ color: fColor, alpha: 0.88 });
    }
  }
}

/**
 * Draws Authentic RTK11 2.5D Unit Silhouette (10 Land Weapon Formations + 3 Naval Ships on water!)
 * PLUS Golden Legendary Aura, Purple Confusion Halo & Low-Food Warning!
 */
export function drawUnitModel2D(
  g: Graphics,
  state: GameState,
  unit: Unit,
  px: number,
  py: number,
  fColor: number,
  alpha: number
): void {
  const tile = state.map.tiles[unit.pos.y * state.map.width + unit.pos.x];
  const onWater = tile && (tile.terrain === TerrainId.River || tile.terrain === TerrainId.Sea);
  const isLegend = unitHasLegendarySkill(state, unit);

  // Legendary commander golden aura under unit!
  if (isLegend) {
    g.ellipse(px, py + 12, 23, 9)
      .fill({ color: 0xfacc15, alpha: 0.22 * alpha })
      .stroke({ width: 1.8, color: 0xfde047, alpha: 0.85 * alpha });
  } else {
    g.ellipse(px, py + 13, 18, 6.5).fill({ color: 0x000000, alpha: 0.44 });
  }

  // Upper 2.5D Military Silhouette Crest (right above the unit shield so weapon/ship is INSTANTLY recognizable!)
  const sy = py - 21;
  if (onWater) {
    // Naval Warship Silhouette!
    const hullW = unit.shipId === ShipId.Warship ? 22 : unit.shipId === ShipId.TowerShip ? 18 : 14;
    g.poly([px - hullW, sy + 5, px + hullW, sy + 5, px + hullW - 4, sy + 10, px - hullW + 4, sy + 10])
      .fill({ color: 0x52341b, alpha })
      .stroke({ width: 1.2, color: fColor, alpha });
    if (unit.shipId === ShipId.Warship) {
      // Twin sails + prow
      g.poly([px - 9, sy - 9, px - 1, sy + 4, px - 9, sy + 4]).fill({ color: 0xfef9c3, alpha });
      g.poly([px + 2, sy - 11, px + 12, sy + 4, px + 2, sy + 4]).fill({ color: 0xfef3c7, alpha });
    } else if (unit.shipId === ShipId.TowerShip) {
      // Wooden tower + cream sail
      g.rect(px - 10, sy - 5, 9, 10).fill({ color: 0x785536, alpha });
      g.poly([px + 1, sy - 10, px + 11, sy + 4, px + 1, sy + 4]).fill({ color: 0xfef9c3, alpha });
    } else {
      g.poly([px - 1, sy - 7, px + 8, sy + 4, px - 1, sy + 4]).fill({ color: 0xfef9c3, alpha });
    }
  } else {
    // Land Weapon Silhouette!
    if (unit.weaponId === WeaponId.Cavalry) {
      // Galloping twin warhorses + slanted lances!
      for (const ox of [-7, 6]) {
        g.roundRect(px + ox - 5, sy, 11, 6, 2).fill({ color: 0x6b3e1f, alpha });
        g.rect(px + ox + 3, sy - 5, 3.5, 6).fill({ color: 0x6b3e1f, alpha });
        g.circle(px + ox, sy - 4, 3).fill({ color: fColor, alpha });
        g.moveTo(px + ox, sy - 3).lineTo(px + ox + 10, sy - 12).stroke({ width: 1.5, color: 0xe2e8f0, alpha });
      }
    } else if (unit.weaponId === WeaponId.Spear) {
      // Dense pike wall slanted forward!
      for (const ox of [-10, -4, 2, 8]) {
        g.circle(px + ox, sy + 3, 2.8).fill({ color: fColor, alpha });
        g.moveTo(px + ox, sy + 3).lineTo(px + ox + 6, sy - 10).stroke({ width: 1.6, color: 0xe2e8f0, alpha });
      }
    } else if (unit.weaponId === WeaponId.Halberd) {
      // Heavy shield wall + crescent halberds!
      for (const ox of [-9, 0, 9]) {
        g.rect(px + ox - 3, sy, 6, 7).fill({ color: fColor, alpha }).stroke({ width: 1, color: 0xfef3c7, alpha });
        g.moveTo(px + ox + 2, sy + 4).lineTo(px + ox + 2, sy - 10).stroke({ width: 1.6, color: 0xcbd5e1, alpha });
        g.rect(px + ox + 2, sy - 10, 4, 3).fill({ color: 0xe2e8f0, alpha });
      }
    } else if (unit.weaponId === WeaponId.Bow) {
      // Curved bows drawn!
      for (const ox of [-8, 0, 8]) {
        g.circle(px + ox, sy + 3, 2.8).fill({ color: fColor, alpha });
        g.arc(px + ox + 2, sy - 2, 5, -Math.PI * 0.55, Math.PI * 0.55).stroke({ width: 1.6, color: 0xfde68a, alpha });
      }
    } else if (unit.weaponId === WeaponId.Ram) {
      // Armored battering ram roof + iron-tipped log
      g.poly([px - 13, sy + 5, px, sy - 6, px + 13, sy + 5]).fill({ color: 0x5c3d22, alpha }).stroke({ width: 1.2, color: fColor, alpha });
      g.rect(px - 2, sy + 1, 18, 4).fill({ color: 0xcbd5e1, alpha });
    } else if (unit.weaponId === WeaponId.Catapult) {
      // Wheeled trebuchet arm + boulder
      g.rect(px - 11, sy + 3, 22, 4).fill({ color: 0x5c3d22, alpha });
      g.moveTo(px - 4, sy + 3).lineTo(px + 9, sy - 9).stroke({ width: 2.2, color: 0xa17242, alpha });
      g.circle(px + 10, sy - 9, 3.5).fill({ color: 0x94a3b8, alpha });
    } else if (unit.weaponId === WeaponId.Juggernaut) {
      // Crimson-gold Fire-Ox Juggernaut with flame snout!
      g.roundRect(px - 12, sy - 2, 20, 9, 3).fill({ color: 0x991b1b, alpha }).stroke({ width: 1.2, color: 0xfacc15, alpha });
      g.poly([px + 8, sy - 1, px + 17, sy + 2.5, px + 8, sy + 6]).fill({ color: 0xf97316, alpha });
    } else if (unit.weaponId === WeaponId.Transport) {
      // Golden Rice Supply Wagon!
      g.rect(px - 12, sy + 1, 24, 6).fill({ color: 0x6b4a2b, alpha });
      g.circle(px - 4, sy - 1, 5).fill({ color: 0xe5c07b, alpha });
      g.circle(px + 5, sy - 1, 5).fill({ color: 0xfacc15, alpha });
    } else if (unit.weaponId === WeaponId.Tower) {
      // Tall Siege Tower
      g.rect(px - 7, sy - 10, 14, 16).fill({ color: 0x6b4a2b, alpha }).stroke({ width: 1.2, color: fColor, alpha });
    } else {
      // Sword infantry
      for (const ox of [-7, 0, 7]) {
        g.circle(px + ox, sy + 3, 3).fill({ color: 0xcbd5e1, alpha }).stroke({ width: 1, color: fColor, alpha });
      }
    }
  }

  // Main Tactical Banner Shield Body (crisp readability!)
  g.roundRect(px - 18, py - 15, 36, 28, 7)
    .fill({ color: fColor, alpha: 0.94 * alpha })
    .stroke({
      width: unit.status === 'confused' ? 2.8 : isLegend ? 2.2 : 1.8,
      color: unit.status === 'confused' ? 0xc084fc : isLegend ? 0xfacc15 : 0xfef3c7,
      alpha,
    });

  // Confused Purple Halo ring around crest
  if (unit.status === 'confused') {
    g.ellipse(px, sy - 8, 12, 4).stroke({ width: 2, color: 0xc084fc, alpha: 0.95 });
  }
  // Low-food orange beacon dot
  if (unit.food <= 300) {
    g.circle(px + 18, py - 15, 4.5).fill({ color: 0xf97316 }).stroke({ width: 1, color: 0xfef08a });
  }
}
