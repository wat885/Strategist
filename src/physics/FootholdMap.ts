import type { LadderData, MapData, PortalData } from '../engine/types';
import { Foothold } from './Foothold';

export interface GroundStepResult {
  x: number;
  y: number;
  foothold: Foothold | null;
  hitWall: boolean;
}

export class FootholdMap {
  public readonly mapData: MapData;
  public readonly byId = new Map<number, Foothold>();
  public readonly floors: Foothold[] = [];
  public readonly walls: Foothold[] = [];
  public readonly ladders: LadderData[];
  public readonly portals: PortalData[];

  constructor(mapData: MapData) {
    this.mapData = mapData;
    this.ladders = mapData.ladders;
    this.portals = mapData.portals;

    for (const fhData of mapData.footholds) {
      const fh = new Foothold(fhData);
      this.byId.set(fh.id, fh);
      if (fh.isWall) {
        this.walls.push(fh);
      } else if (fh.isFloor) {
        this.floors.push(fh);
      }
    }
  }

  public getById(id: number): Foothold | undefined {
    return this.byId.get(id);
  }

  /**
   * Swept landing check for a falling entity whose feet move from prevY -> nextY at x.
   */
  public findLandingFoothold(
    x: number,
    prevY: number,
    nextY: number,
    ignoreFootholdId = 0
  ): { foothold: Foothold; y: number } | null {
    let bestFh: Foothold | null = null;
    let bestY = Number.POSITIVE_INFINITY;

    for (const fh of this.floors) {
      if (fh.id === ignoreFootholdId) continue;
      if (!fh.containsX(x)) continue;

      const surfaceY = fh.getYAtX(x);
      if (prevY <= surfaceY + 6 && nextY >= surfaceY - 1) {
        if (surfaceY < bestY) {
          bestY = surfaceY;
          bestFh = fh;
        }
      }
    }

    return bestFh ? { foothold: bestFh, y: bestY } : null;
  }

  /**
   * Finds the closest floor directly below (x, y). Used for drop-down checks and spawning.
   */
  public findFootholdBelow(
    x: number,
    y: number,
    ignoreFootholdId = 0
  ): { foothold: Foothold; y: number } | null {
    let bestFh: Foothold | null = null;
    let bestY = Number.POSITIVE_INFINITY;

    for (const fh of this.floors) {
      if (fh.id === ignoreFootholdId) continue;
      if (!fh.containsX(x)) continue;
      const surfaceY = fh.getYAtX(x);
      if (surfaceY >= y - 2 && surfaceY < bestY) {
        bestY = surfaceY;
        bestFh = fh;
      }
    }

    return bestFh ? { foothold: bestFh, y: bestY } : null;
  }

  /**
   * Walks horizontally along a connected chain of footholds, handling slopes, ledges, and walls.
   */
  public stepGroundedHorizontal(
    startFh: Foothold,
    startX: number,
    dx: number,
    halfWidth: number
  ): GroundStepResult {
    let current = startFh;
    let x = startX + dx;
    let hitWall = false;

    // Traverse right across connected segments
    let guard = 0;
    while (x > current.x2 && guard++ < 16) {
      const next = current.next ? this.byId.get(current.next) : undefined;
      if (!next) {
        return { x, y: current.getYAtX(current.x2), foothold: null, hitWall: false };
      }
      if (next.isWall) {
        x = Math.min(x, next.x1 - halfWidth);
        hitWall = true;
        break;
      }
      current = next;
    }

    // Traverse left across connected segments
    guard = 0;
    while (x < current.x1 && guard++ < 16) {
      const prev = current.prev ? this.byId.get(current.prev) : undefined;
      if (!prev) {
        return { x, y: current.getYAtX(current.x1), foothold: null, hitWall: false };
      }
      if (prev.isWall) {
        x = Math.max(x, prev.x1 + halfWidth);
        hitWall = true;
        break;
      }
      current = prev;
    }

    // Clamp against adjacent walls even if center hasn't crossed x1/x2 yet
    if (current.prev) {
      const prev = this.byId.get(current.prev);
      if (prev?.isWall && x - halfWidth < prev.x1) {
        x = prev.x1 + halfWidth;
        hitWall = true;
      }
    }
    if (current.next) {
      const next = this.byId.get(current.next);
      if (next?.isWall && x + halfWidth > next.x1) {
        x = next.x1 - halfWidth;
        hitWall = true;
      }
    }

    return {
      x,
      y: current.getYAtX(x),
      foothold: current,
      hitWall,
    };
  }

  /**
   * Resolves horizontal collision against vertical walls while airborne or knocked back.
   */
  public resolveWallCollision(
    prevX: number,
    nextX: number,
    bodyTopY: number,
    bodyBottomY: number,
    halfWidth: number
  ): { x: number; hitWall: boolean } {
    let resolvedX = nextX;
    let hitWall = false;

    for (const wall of this.walls) {
      if (bodyBottomY <= wall.minY || bodyTopY >= wall.maxY) continue;

      // Moving right into wall
      if (nextX > prevX && prevX + halfWidth <= wall.x1 + 2 && resolvedX + halfWidth > wall.x1) {
        resolvedX = wall.x1 - halfWidth;
        hitWall = true;
      }
      // Moving left into wall
      if (nextX < prevX && prevX - halfWidth >= wall.x1 - 2 && resolvedX - halfWidth < wall.x1) {
        resolvedX = wall.x1 + halfWidth;
        hitWall = true;
      }
    }

    // Safety clamp to map bounds
    const minBound = halfWidth;
    const maxBound = this.mapData.bounds.width - halfWidth;
    if (resolvedX < minBound) {
      resolvedX = minBound;
      hitWall = true;
    } else if (resolvedX > maxBound) {
      resolvedX = maxBound;
      hitWall = true;
    }

    return { x: resolvedX, hitWall };
  }

  /**
   * Computes the horizontal patrol range of a connected chain of floor footholds.
   */
  public getChainBounds(footholdId: number): { minX: number; maxX: number } {
    const start = this.byId.get(footholdId);
    if (!start || !start.isFloor) {
      return { minX: 40, maxX: this.mapData.bounds.width - 40 };
    }

    let left = start;
    let guard = 0;
    while (left.prev && guard++ < 32) {
      const prev = this.byId.get(left.prev);
      if (!prev || prev.isWall) break;
      left = prev;
    }

    let right = start;
    guard = 0;
    while (right.next && guard++ < 32) {
      const next = this.byId.get(right.next);
      if (!next || next.isWall) break;
      right = next;
    }

    return { minX: left.x1, maxX: right.x2 };
  }

  public findOverlappingLadder(x: number, footY: number, bodyHeight: number): LadderData | null {
    const centerY = footY - bodyHeight * 0.5;
    for (const ladder of this.ladders) {
      if (Math.abs(x - ladder.x) <= 22) {
        if (centerY >= ladder.topY - 12 && footY <= ladder.bottomY + 14) {
          return ladder;
        }
      }
    }
    return null;
  }

  public findLadderBelowFoot(x: number, footY: number): LadderData | null {
    for (const ladder of this.ladders) {
      if (Math.abs(x - ladder.x) <= 22) {
        if (Math.abs(footY - ladder.topY) <= 18) {
          return ladder;
        }
      }
    }
    return null;
  }

  public findOverlappingPortal(x: number, footY: number): PortalData | null {
    for (const portal of this.portals) {
      if (Math.abs(x - portal.x) <= 34 && Math.abs(footY - portal.y) <= 44) {
        return portal;
      }
    }
    return null;
  }
}
