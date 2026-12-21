import type { Facing, MobData, MobSpawnData } from '../engine/types';
import type { FootholdMap } from '../physics/FootholdMap';
import { PhysicsBody } from '../physics/PhysicsBody';

export type MobAIState = 'IDLE' | 'PATROL' | 'AGGRO' | 'HIT' | 'DEAD';

export class Mob {
  public readonly data: MobData;
  public readonly spawn: MobSpawnData;
  public readonly body: PhysicsBody;

  public hp: number;
  public mp: number;
  public state: MobAIState = 'PATROL';
  public animTime = Math.random() * 10;

  private patrolMinX: number;
  private patrolMaxX: number;
  private stateTimer = 0;
  private aggroTimer = 0;
  private respawnTimer = 0;
  private hitFlashTimer = 0;

  constructor(data: MobData, spawn: MobSpawnData, map: FootholdMap) {
    this.data = data;
    this.spawn = spawn;
    this.hp = data.maxHp;
    this.mp = data.maxMp;
    this.body = new PhysicsBody(spawn.x, spawn.y, data.width, data.height);
    this.body.facing = Math.random() < 0.5 ? 1 : -1;
    this.body.snapToGround(map);

    const bounds = map.getChainBounds(spawn.footholdId);
    this.patrolMinX = bounds.minX + data.width * 0.5 + 8;
    this.patrolMaxX = bounds.maxX - data.width * 0.5 - 8;
    this.stateTimer = 1.5 + Math.random() * 2.5;
  }

  public get isAlive(): boolean {
    return this.state !== 'DEAD';
  }

  public get isFlashing(): boolean {
    return this.hitFlashTimer > 0;
  }

  public takeDamage(damage: number, attackerX: number): boolean {
    if (!this.isAlive) return false;

    this.hp = Math.max(0, this.hp - damage);
    this.hitFlashTimer = 0.22;
    this.aggroTimer = 6.0;

    if (this.hp <= 0) {
      this.state = 'DEAD';
      this.respawnTimer = this.data.respawnMs / 1000;
      this.body.vx = 0;
      return true; // Killed
    }

    // Apply classic knockback if damage meets threshold
    if (damage >= this.data.kbThreshold) {
      const knockDir: Facing = this.body.x >= attackerX ? 1 : -1;
      this.body.facing = (knockDir * -1) as Facing;
      this.body.vx = knockDir * 145;
      this.body.vy = -125;
      this.body.grounded = false;
      this.body.currentFoothold = null;
      this.state = 'HIT';
      this.stateTimer = 0.28;
    } else {
      this.state = 'AGGRO';
    }

    return false;
  }

  public update(map: FootholdMap, dt: number, playerX: number, playerAlive: boolean): void {
    this.animTime += dt;
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
    }

    if (this.state === 'DEAD') {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) {
        this.respawn(map);
      }
      return;
    }

    if (this.aggroTimer > 0) {
      this.aggroTimer -= dt;
      if (this.aggroTimer <= 0 && this.state === 'AGGRO') {
        this.state = 'PATROL';
        this.stateTimer = 2.0;
      }
    }

    switch (this.state) {
      case 'HIT': {
        this.stateTimer -= dt;
        this.body.integrate(map, dt);
        this.clampToPatrolBounds();
        if (this.stateTimer <= 0 && this.body.grounded) {
          this.state = playerAlive && this.aggroTimer > 0 ? 'AGGRO' : 'PATROL';
          this.stateTimer = 1.5;
        }
        break;
      }
      case 'IDLE': {
        this.body.vx = 0;
        this.body.integrate(map, dt);
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.state = 'PATROL';
          this.body.facing = Math.random() < 0.5 ? 1 : -1;
          this.stateTimer = 1.6 + Math.random() * 2.4;
        }
        break;
      }
      case 'PATROL': {
        this.body.vx = this.body.facing * this.data.speed;
        this.body.integrate(map, dt);

        if (this.body.x <= this.patrolMinX) {
          this.body.x = this.patrolMinX;
          this.body.facing = 1;
        } else if (this.body.x >= this.patrolMaxX) {
          this.body.x = this.patrolMaxX;
          this.body.facing = -1;
        }

        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.state = 'IDLE';
          this.stateTimer = 0.8 + Math.random() * 1.4;
        }
        break;
      }
      case 'AGGRO': {
        if (!playerAlive) {
          this.state = 'PATROL';
          break;
        }
        const diff = playerX - this.body.x;
        if (Math.abs(diff) > 10) {
          this.body.facing = diff >= 0 ? 1 : -1;
          this.body.vx = this.body.facing * this.data.aggroSpeed;
        } else {
          this.body.vx = 0;
        }
        this.body.integrate(map, dt);
        this.clampToPatrolBounds();
        break;
      }
    }
  }

  private clampToPatrolBounds(): void {
    if (this.body.x < this.patrolMinX) {
      this.body.x = this.patrolMinX;
      this.body.vx = 0;
    } else if (this.body.x > this.patrolMaxX) {
      this.body.x = this.patrolMaxX;
      this.body.vx = 0;
    }
  }

  private respawn(map: FootholdMap): void {
    this.hp = this.data.maxHp;
    this.mp = this.data.maxMp;
    this.body.x = this.spawn.x;
    this.body.y = this.spawn.y;
    this.body.vx = 0;
    this.body.vy = 0;
    this.body.snapToGround(map);
    this.state = 'PATROL';
    this.aggroTimer = 0;
    this.stateTimer = 1.5 + Math.random() * 2.0;
  }
}
