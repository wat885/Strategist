import type { Facing, Rect } from '../engine/types';
import type { Foothold } from './Foothold';
import type { FootholdMap } from './FootholdMap';

export const CLASSIC_GRAVITY = 1550;
export const MAX_FALL_SPEED = 740;

export class PhysicsBody {
  /** Bottom-center X (classic MapleStory origin) */
  public x: number;
  /** Bottom-center Y (feet position) */
  public y: number;
  public vx = 0;
  public vy = 0;

  public width: number;
  public height: number;
  public facing: Facing = 1;

  public grounded = false;
  public currentFoothold: Foothold | null = null;

  public dropThroughFhId = 0;
  public dropThroughTimer = 0;

  constructor(x: number, y: number, width: number, height: number) {
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
  }

  public get halfWidth(): number {
    return this.width / 2;
  }

  public getRect(heightOverride?: number): Rect {
    const h = heightOverride ?? this.height;
    return {
      x: this.x - this.halfWidth,
      y: this.y - h,
      width: this.width,
      height: h,
    };
  }

  public snapToGround(map: FootholdMap): void {
    const hit = map.findFootholdBelow(this.x, this.y - 4);
    if (hit) {
      this.y = hit.y;
      this.currentFoothold = hit.foothold;
      this.grounded = true;
      this.vy = 0;
    } else {
      this.grounded = false;
      this.currentFoothold = null;
    }
  }

  public startDropThrough(): boolean {
    if (!this.grounded || !this.currentFoothold || !this.currentFoothold.canDropThrough) {
      return false;
    }
    this.dropThroughFhId = this.currentFoothold.id;
    this.dropThroughTimer = 0.22;
    this.grounded = false;
    this.currentFoothold = null;
    this.y += 4;
    this.vy = 110;
    return true;
  }

  public integrate(map: FootholdMap, dt: number, gravity = CLASSIC_GRAVITY): void {
    if (this.dropThroughTimer > 0) {
      this.dropThroughTimer -= dt;
      if (this.dropThroughTimer <= 0) {
        this.dropThroughFhId = 0;
      }
    }

    if (this.grounded && this.currentFoothold) {
      const dx = this.vx * dt;
      const step = map.stepGroundedHorizontal(
        this.currentFoothold,
        this.x,
        dx,
        this.halfWidth
      );
      this.x = step.x;
      this.y = step.y;
      this.currentFoothold = step.foothold;
      if (step.hitWall) {
        this.vx = 0;
      }
      if (!step.foothold) {
        this.grounded = false;
      }
    } else {
      const prevX = this.x;
      const prevY = this.y;

      this.vy = Math.min(MAX_FALL_SPEED, this.vy + gravity * dt);
      const nextX = prevX + this.vx * dt;
      const nextY = prevY + this.vy * dt;

      const wallCheck = map.resolveWallCollision(
        prevX,
        nextX,
        nextY - this.height,
        nextY,
        this.halfWidth
      );
      this.x = wallCheck.x;
      if (wallCheck.hitWall) {
        this.vx = 0;
      }

      if (this.vy >= 0) {
        const landing = map.findLandingFoothold(
          this.x,
          prevY,
          nextY,
          this.dropThroughFhId
        );
        if (landing) {
          this.y = landing.y;
          this.vy = 0;
          this.grounded = true;
          this.currentFoothold = landing.foothold;
          this.dropThroughFhId = 0;
          this.dropThroughTimer = 0;
          return;
        }
      }

      this.y = nextY;

      // Fallback safety net if somehow fallen past bottom of map
      if (this.y > map.mapData.bounds.height + 100) {
        this.x = map.mapData.defaultSpawn.x;
        this.y = map.mapData.defaultSpawn.y;
        this.vx = 0;
        this.vy = 0;
        this.snapToGround(map);
      }
    }
  }
}
