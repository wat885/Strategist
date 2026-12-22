import type { Facing, MobData, MobSpawnData } from '../engine/types';
import type { FootholdMap } from '../physics/FootholdMap';
import { PhysicsBody } from '../physics/PhysicsBody';

export type MobAIState = 'IDLE' | 'PATROL' | 'AGGRO' | 'HIT' | 'SLAM' | 'DEAD';

export class Mob {
  public readonly data: MobData;
  public readonly spawn: MobSpawnData;
  public readonly body: PhysicsBody;

  public hp: number;
  public mp: number;
  public state: MobAIState = 'PATROL';
  public animTime = Math.random() * 10;

  // Boss slam event consumed by CombatSystem / MapManager
  public slamJustLanded = false;
  public slamTelegraph = 0;

  // Hit-stun, Micro-flinch & Status Effects (Phase A)
  public flinchTimer = 0;
  public freezeTimer = 0;
  public stunTimer = 0;
  public poisonTimer = 0;
  public poisonDamagePerTick = 0;
  private poisonTickAccum = 0;
  private staggerAccum = 0;

  private patrolMinX: number;
  private patrolMaxX: number;
  private stateTimer = 0;
  private aggroTimer = 0;
  private respawnTimer = 0;
  private hitFlashTimer = 0;
  public deathAnimTimer = 0;
  private jumpTimer = 0;
  private slamCooldownTimer = 3.0;
  private slamJumped = false;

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
    this.jumpTimer = ((data.jumpIntervalMs ?? 2400) / 1000) * (0.5 + Math.random() * 0.7);
  }

  public get isAlive(): boolean {
    return this.state !== 'DEAD';
  }

  public get isVisible(): boolean {
    return this.state !== 'DEAD' || this.deathAnimTimer > 0;
  }

  public get isFlashing(): boolean {
    return this.hitFlashTimer > 0;
  }

  public get isFrozen(): boolean {
    return this.freezeTimer > 0;
  }

  public get isStunned(): boolean {
    return this.stunTimer > 0;
  }

  public get isPoisoned(): boolean {
    return this.poisonTimer > 0;
  }

  public applyStatus(effect: 'freeze' | 'stun' | 'poison', durationSec: number, poisonDmg = 8): void {
    if (!this.isAlive) return;
    const dur = this.data.isBoss ? durationSec * 0.45 : durationSec;
    if (effect === 'freeze') {
      this.freezeTimer = Math.max(this.freezeTimer, dur);
      this.body.vx = 0;
    } else if (effect === 'stun') {
      this.stunTimer = Math.max(this.stunTimer, dur);
      this.body.vx = 0;
    } else if (effect === 'poison') {
      this.poisonTimer = Math.max(this.poisonTimer, durationSec);
      this.poisonDamagePerTick = Math.max(this.poisonDamagePerTick, poisonDmg);
    }
  }

  public takeDamage(damage: number, attackerX: number, fromDot = false): boolean {
    if (!this.isAlive) return false;

    this.hp = Math.max(0, this.hp - damage);
    this.hitFlashTimer = fromDot ? 0.12 : 0.24;
    this.aggroTimer = this.data.isBoss ? 12.0 : 6.5;

    if (this.hp <= 0) {
      this.state = 'DEAD';
      this.respawnTimer = this.data.respawnMs / 1000;
      this.deathAnimTimer = 0.45;
      this.body.vx = 0;
      this.slamTelegraph = 0;
      this.freezeTimer = 0;
      this.stunTimer = 0;
      this.poisonTimer = 0;
      return true;
    }

    if (fromDot || this.state === 'SLAM') {
      return false;
    }

    // Cumulative stagger so multi-hit skills & bosses still recoil realistically
    this.staggerAccum += damage;
    const triggersKb =
      damage >= this.data.kbThreshold ||
      this.staggerAccum >= this.data.kbThreshold * 1.45;

    if (triggersKb) {
      this.staggerAccum = 0;
      const knockDir: Facing = this.body.x >= attackerX ? 1 : -1;
      this.body.facing = (knockDir * -1) as Facing;
      // Classic MapleStory slide-back knockback (grounded slide with small pop)
      this.body.vx = knockDir * (this.data.isBoss ? 95 : 165);
      this.body.vy = this.data.isBoss ? -40 : -72;
      this.body.grounded = false;
      this.body.currentFoothold = null;
      this.state = 'HIT';
      this.stateTimer = this.data.isBoss ? 0.36 : 0.56;
    } else {
      // Micro-flinch: mob ALWAYS stops walking momentarily when hit!
      this.flinchTimer = Math.max(this.flinchTimer, this.data.isBoss ? 0.14 : 0.24);
      this.body.vx = 0;
      this.state = 'AGGRO';
    }

    return false;
  }

  public update(
    map: FootholdMap,
    dt: number,
    playerX: number,
    playerAlive: boolean,
    onPoisonTick?: (mob: Mob, dmg: number) => void
  ): void {
    this.animTime += dt;
    this.slamJustLanded = false;

    if (this.hitFlashTimer > 0) this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
    if (this.flinchTimer > 0) this.flinchTimer = Math.max(0, this.flinchTimer - dt);
    if (this.freezeTimer > 0) this.freezeTimer = Math.max(0, this.freezeTimer - dt);
    if (this.stunTimer > 0) this.stunTimer = Math.max(0, this.stunTimer - dt);

    if (this.state === 'DEAD') {
      if (this.deathAnimTimer > 0) {
        this.deathAnimTimer = Math.max(0, this.deathAnimTimer - dt);
      }
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) {
        this.respawn(map);
      }
      return;
    }

    // Poison DoT ticks
    if (this.poisonTimer > 0) {
      this.poisonTimer = Math.max(0, this.poisonTimer - dt);
      this.poisonTickAccum += dt;
      if (this.poisonTickAccum >= 0.75) {
        this.poisonTickAccum = 0;
        const dotDmg = Math.max(2, this.poisonDamagePerTick);
        onPoisonTick?.(this, dotDmg);
        if (!this.isAlive) return;
      }
    }

    if (this.slamCooldownTimer > 0) {
      this.slamCooldownTimer = Math.max(0, this.slamCooldownTimer - dt);
    }

    if (this.aggroTimer > 0) {
      this.aggroTimer -= dt;
      if (this.aggroTimer <= 0 && this.state === 'AGGRO') {
        this.state = 'PATROL';
        this.stateTimer = 2.0;
      }
    }

    // Frozen or Stunned: completely immobilized until timer expires!
    if (this.freezeTimer > 0 || this.stunTimer > 0) {
      this.body.vx = this.approachZero(this.body.vx, 720 * dt);
      this.body.integrate(map, dt);
      this.clampToPatrolBounds();
      return;
    }

    // Boss auto-aggro when player enters range
    if (this.data.isBoss && playerAlive && this.state !== 'SLAM' && this.state !== 'HIT') {
      if (Math.abs(playerX - this.body.x) < 440) {
        this.aggroTimer = 10.0;
        if (this.state !== 'AGGRO') {
          this.state = 'AGGRO';
        }
      }
    }

    switch (this.state) {
      case 'SLAM': {
        if (!this.slamJumped) {
          this.body.vx = 0;
          this.slamTelegraph -= dt;
          this.body.integrate(map, dt);
          if (this.slamTelegraph <= 0) {
            this.slamJumped = true;
            const diff = playerX - this.body.x;
            this.body.facing = diff >= 0 ? 1 : -1;
            this.body.vx = Math.max(-150, Math.min(150, diff * 0.45));
            this.body.vy = -590;
            this.body.grounded = false;
            this.body.currentFoothold = null;
          }
        } else {
          this.body.integrate(map, dt);
          this.clampToPatrolBounds();
          if (this.body.grounded) {
            this.slamJustLanded = true;
            this.slamJumped = false;
            this.slamCooldownTimer = (this.data.slamCooldownMs ?? 4200) / 1000;
            this.state = playerAlive ? 'AGGRO' : 'PATROL';
            this.body.vx = 0;
          }
        }
        break;
      }
      case 'HIT': {
        // Authentic MapleStory knockback: slide back with ground friction + pause in recoil!
        this.stateTimer -= dt;
        if (this.body.grounded) {
          this.body.vx = this.approachZero(this.body.vx, 680 * dt);
        }
        this.body.integrate(map, dt);
        this.clampToPatrolBounds();
        if (this.stateTimer <= 0 && this.body.grounded) {
          this.body.vx = 0;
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
        if (this.flinchTimer > 0) {
          this.body.vx = 0;
          this.body.integrate(map, dt);
          break;
        }
        this.body.vx = this.body.facing * this.data.speed;
        this.maybeHop(dt);
        this.body.integrate(map, dt);

        if (this.body.x <= this.patrolMinX) {
          this.body.x = this.patrolMinX;
          this.body.facing = 1;
        } else if (this.body.x >= this.patrolMaxX) {
          this.body.x = this.patrolMaxX;
          this.body.facing = -1;
        }

        this.stateTimer -= dt;
        if (this.stateTimer <= 0 && this.body.grounded) {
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

        // Micro-flinch pause: stops walking cleanly when hit!
        if (this.flinchTimer > 0) {
          this.body.vx = 0;
          this.body.integrate(map, dt);
          this.clampToPatrolBounds();
          break;
        }

        if (
          this.data.isBoss &&
          this.data.slamDamage &&
          this.body.grounded &&
          this.slamCooldownTimer <= 0 &&
          Math.abs(playerX - this.body.x) < 340
        ) {
          this.state = 'SLAM';
          this.slamTelegraph = 0.55;
          this.slamJumped = false;
          this.body.vx = 0;
          break;
        }

        const diff = playerX - this.body.x;
        if (Math.abs(diff) > 12) {
          this.body.facing = diff >= 0 ? 1 : -1;
          this.body.vx = this.body.facing * this.data.aggroSpeed;
        } else {
          this.body.vx = 0;
        }
        this.maybeHop(dt);
        this.body.integrate(map, dt);
        this.clampToPatrolBounds();
        break;
      }
    }
  }

  private approachZero(val: number, maxDelta: number): number {
    if (Math.abs(val) <= maxDelta) return 0;
    return val > 0 ? val - maxDelta : val + maxDelta;
  }

  private maybeHop(dt: number): void {
    if (!this.data.canJump || !this.body.grounded) return;
    this.jumpTimer -= dt;
    if (this.jumpTimer <= 0) {
      this.body.vy = this.data.isBoss ? -380 : -340;
      this.body.grounded = false;
      this.body.currentFoothold = null;
      const base = (this.data.jumpIntervalMs ?? 2200) / 1000;
      this.jumpTimer = base * (0.75 + Math.random() * 0.5);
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
    this.slamTelegraph = 0;
    this.slamJumped = false;
    this.flinchTimer = 0;
    this.freezeTimer = 0;
    this.stunTimer = 0;
    this.poisonTimer = 0;
    this.staggerAccum = 0;
    this.stateTimer = 1.5 + Math.random() * 2.0;
  }
}
