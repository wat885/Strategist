import type { Facing, ProjectileStyle, Rect, SkillData } from '../engine/types';

export interface Projectile {
  x: number;
  y: number;
  vx: number;
  facing: Facing;
  traveled: number;
  maxRange: number;
  style: ProjectileStyle;
  color: string;
  skill: SkillData;
  remainingHits: number;
  hitMobIds: Set<object>;
  aoeRadius: number;
  age: number;
  alive: boolean;
}

export class ProjectileManager {
  public readonly items: Projectile[] = [];

  public spawn(
    x: number,
    y: number,
    facing: Facing,
    skill: SkillData,
    index = 0
  ): void {
    const speed = skill.projectileSpeed ?? 620;
    const range = skill.projectileRange ?? 380;
    const style = skill.projectileStyle ?? 'arrow';
    const offsetX = 18 - index * 20;
    const offsetY = index === 0 ? -30 : -36;
    this.items.push({
      x: x + facing * offsetX,
      y: y + offsetY,
      vx: facing * speed,
      facing,
      traveled: 0,
      maxRange: range,
      style,
      color: skill.vfxColor,
      skill,
      remainingHits: Math.max(1, skill.maxTargets),
      hitMobIds: new Set(),
      aoeRadius: skill.projectileAoeRadius ?? 0,
      age: 0,
      alive: true,
    });
  }

  public getRect(p: Projectile): Rect {
    const w = p.style === 'shuriken' ? 38 : 26;
    const h = p.style === 'shuriken' ? 32 : 18;
    return {
      x: p.x - w * 0.5,
      y: p.y - h * 0.5,
      width: w,
      height: h,
    };
  }

  public update(dt: number): void {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      p.age += dt;
      const dx = p.vx * dt;
      p.x += dx;
      p.traveled += Math.abs(dx);
      if (!p.alive || p.traveled >= p.maxRange) {
        this.items.splice(i, 1);
      }
    }
  }

  public clear(): void {
    this.items.length = 0;
  }
}
