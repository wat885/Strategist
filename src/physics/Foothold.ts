import type { FootholdData } from '../engine/types';

export class Foothold {
  public readonly id: number;
  public readonly x1: number;
  public readonly y1: number;
  public readonly x2: number;
  public readonly y2: number;
  public readonly prev: number;
  public readonly next: number;
  public readonly canDropThrough: boolean;

  public readonly isWall: boolean;
  public readonly minX: number;
  public readonly maxX: number;
  public readonly minY: number;
  public readonly maxY: number;

  constructor(data: FootholdData) {
    this.id = data.id;
    this.x1 = data.x1;
    this.y1 = data.y1;
    this.x2 = data.x2;
    this.y2 = data.y2;
    this.prev = data.prev;
    this.next = data.next;
    this.canDropThrough = data.canDropThrough;

    this.isWall = this.x1 === this.x2;
    this.minX = Math.min(this.x1, this.x2);
    this.maxX = Math.max(this.x1, this.x2);
    this.minY = Math.min(this.y1, this.y2);
    this.maxY = Math.max(this.y1, this.y2);
  }

  public get isFloor(): boolean {
    return !this.isWall && this.x1 < this.x2;
  }

  public containsX(x: number): boolean {
    return x >= this.minX && x <= this.maxX;
  }

  public getYAtX(x: number): number {
    if (this.isWall) return this.minY;
    const clampedX = Math.max(this.x1, Math.min(this.x2, x));
    const t = (clampedX - this.x1) / (this.x2 - this.x1);
    return this.y1 + t * (this.y2 - this.y1);
  }

  public getSlope(): number {
    if (this.isWall) return 0;
    return (this.y2 - this.y1) / (this.x2 - this.x1);
  }
}
