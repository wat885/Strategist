import type { ItemData } from '../engine/types';
import type { FootholdMap } from '../physics/FootholdMap';
import { PhysicsBody } from '../physics/PhysicsBody';

export class LootDrop {
  public readonly item: ItemData;
  public readonly quantity: number;
  public readonly body: PhysicsBody;

  public age = 0;
  public readonly maxLifetime = 45;
  public collected = false;
  public pickingUp = false;
  public pickupTimer = 0;

  private pickupStartX = 0;
  private pickupStartY = 0;

  constructor(item: ItemData, quantity: number, x: number, y: number, spreadVx: number) {
    this.item = item;
    this.quantity = quantity;
    this.body = new PhysicsBody(x, y - 16, 20, 20);
    // Classic MapleStory parabolic drop toss
    this.body.vx = spreadVx;
    this.body.vy = -340 - Math.random() * 80;
    this.body.grounded = false;
  }

  public startPickup(): void {
    if (this.pickingUp || this.collected) return;
    this.pickingUp = true;
    this.pickupTimer = 0;
    this.pickupStartX = this.body.x;
    this.pickupStartY = this.body.y;
  }

  public update(map: FootholdMap, dt: number, playerX: number, playerY: number): boolean {
    this.age += dt;
    if (this.age >= this.maxLifetime && !this.pickingUp) {
      this.collected = true;
      return false;
    }

    if (this.pickingUp) {
      this.pickupTimer += dt;
      const t = Math.min(1, this.pickupTimer / 0.18);
      const ease = 1 - Math.pow(1 - t, 3);
      this.body.x = this.pickupStartX + (playerX - this.pickupStartX) * ease;
      this.body.y = this.pickupStartY + (playerY - 24 - this.pickupStartY) * ease;
      if (t >= 1) {
        this.collected = true;
        return true; // Ready to grant item to player
      }
      return false;
    }

    if (this.body.grounded) {
      this.body.vx = 0;
    } else {
      this.body.integrate(map, dt, 1300);
      if (this.body.grounded) {
        this.body.vx = 0;
      }
    }
    return false;
  }

  public getVisualY(): number {
    if (!this.body.grounded || this.pickingUp) return this.body.y;
    return this.body.y + Math.sin(this.age * 5) * 3 - 2;
  }
}
