import type { InputManager } from '../engine/InputManager';
import type { Facing, GameDatabase, SkillData } from '../engine/types';
import type { FootholdMap } from '../physics/FootholdMap';
import type { Player } from './Player';

const MAX_WALK_SPEED = 212;
const GROUND_ACCEL = 2050;
const GROUND_DECEL = 2300;
const AIR_ACCEL = 640;
const JUMP_VELOCITY = -675;
const CLIMB_SPEED = 148;

export interface PlayerFSMCallbacks {
  onSkillStart?: (skill: SkillData) => void;
  onSkillHitFrame: (skill: SkillData) => void;
  onRespawn: () => void;
}

export class PlayerFSM {
  public update(
    player: Player,
    input: InputManager,
    map: FootholdMap,
    db: GameDatabase,
    dt: number,
    callbacks: PlayerFSMCallbacks
  ): void {
    player.updateTimers(dt);

    const left = input.isDown('ArrowLeft');
    const right = input.isDown('ArrowRight');
    const up = input.isDown('ArrowUp');
    const down = input.isDown('ArrowDown');
    const jumpPressed = input.wasPressed('AltLeft', 'AltRight', 'Space');
    const basicAttackPressed = input.wasPressed('ControlLeft', 'ControlRight');
    const powerStrikePressed = input.wasPressed('ShiftLeft', 'ShiftRight');
    const slashBlastPressed = input.wasPressed('KeyA');
    const ironBodyPressed = input.wasPressed('KeyD');
    const rushDashPressed = input.wasPressed('KeyF');

    const moveDir: -1 | 0 | 1 = left && !right ? -1 : right && !left ? 1 : 0;

    // DEAD state: press R to respawn
    if (player.state === 'DEAD') {
      player.body.vx = 0;
      player.body.integrate(map, dt);
      if (input.wasPressed('KeyR')) {
        callbacks.onRespawn();
      }
      return;
    }

    // HIT state: knockback arc & brief hit-stun
    if (player.state === 'HIT') {
      player.body.integrate(map, dt);
      if (player.body.grounded) {
        this.applyGroundFriction(player, dt);
      }
      if (player.hitStunTimer <= 0) {
        player.state = player.body.grounded ? 'IDLE' : 'JUMP';
      }
      return;
    }

    // CLIMB state: locked to ladder/rope X, no gravity
    if (player.state === 'CLIMB') {
      const ladder = player.activeLadder;
      if (!ladder) {
        player.state = 'JUMP';
        return;
      }

      player.body.x = ladder.x;
      player.body.vx = 0;
      player.body.vy = 0;
      player.body.grounded = false;
      player.body.currentFoothold = null;

      if (up && !down) {
        player.body.y -= CLIMB_SPEED * dt;
      } else if (down && !up) {
        player.body.y += CLIMB_SPEED * dt;
      }

      // Jump off ladder/rope with direction (classic Maple mechanic)
      if (jumpPressed && moveDir !== 0) {
        player.activeLadder = null;
        player.body.facing = moveDir;
        player.body.vx = moveDir * MAX_WALK_SPEED * 0.92;
        player.body.vy = JUMP_VELOCITY * 0.72;
        player.state = 'JUMP';
        return;
      }

      // Reached top of ladder -> step onto platform
      if (player.body.y <= ladder.topY) {
        player.body.y = ladder.topY;
        player.activeLadder = null;
        player.body.snapToGround(map);
        player.state = player.body.grounded ? 'IDLE' : 'JUMP';
        return;
      }

      // Reached bottom of ladder -> dismount
      if (player.body.y >= ladder.bottomY) {
        player.body.y = ladder.bottomY;
        player.activeLadder = null;
        player.body.snapToGround(map);
        player.state = player.body.grounded ? 'IDLE' : 'JUMP';
        return;
      }
      return;
    }

    // ATTACK state: play swing duration, fire hitbox at hitFrameMs
    if (player.state === 'ATTACK' && player.activeAttack) {
      const atk = player.activeAttack;
      atk.elapsedMs += dt * 1000;
      atk.hitbox = player.computeSkillHitbox(atk.skill);

      if (!atk.hasHit && atk.elapsedMs >= atk.skill.hitFrameMs) {
        atk.hasHit = true;
        callbacks.onSkillHitFrame(atk.skill);
      }

      if (atk.skill.kind === 'dash') {
        const dashSpeed = ((atk.skill.dashDistance ?? 170) / (atk.skill.castDurationMs / 1000)) * 1.05;
        player.body.vx = player.body.facing * dashSpeed * (1 - (atk.elapsedMs / atk.skill.castDurationMs) * 0.45);
      } else if (player.body.grounded) {
        this.applyGroundFriction(player, dt);
      } else if (moveDir !== 0) {
        player.body.vx = this.approach(
          player.body.vx,
          moveDir * MAX_WALK_SPEED,
          AIR_ACCEL * 0.5 * dt
        );
      }
      player.body.integrate(map, dt);

      if (atk.elapsedMs >= atk.skill.castDurationMs) {
        player.activeAttack = null;
        player.state = player.body.grounded ? 'IDLE' : 'JUMP';
      }
      return;
    }

    // Check ladder/rope grab (Up while overlapping ladder, or Down at top of ladder)
    if (up) {
      const ladder = map.findOverlappingLadder(player.body.x, player.body.y, player.body.height);
      if (ladder && player.body.y > ladder.topY + 4) {
        player.activeLadder = ladder;
        player.body.x = ladder.x;
        player.body.vx = 0;
        player.body.vy = 0;
        player.body.grounded = false;
        player.body.currentFoothold = null;
        player.state = 'CLIMB';
        return;
      }
    } else if (down && player.body.grounded) {
      const ladderBelow = map.findLadderBelowFoot(player.body.x, player.body.y);
      if (ladderBelow) {
        player.activeLadder = ladderBelow;
        player.body.x = ladderBelow.x;
        player.body.y = ladderBelow.topY + 10;
        player.body.vx = 0;
        player.body.vy = 0;
        player.body.grounded = false;
        player.body.currentFoothold = null;
        player.state = 'CLIMB';
        return;
      }
    }

    // Check skill & attack triggers
    if (ironBodyPressed && this.tryStartSkill(player, db.skills.iron_body, callbacks)) {
      return;
    }
    if (rushDashPressed && this.tryStartSkill(player, db.skills.rush_dash, callbacks)) {
      return;
    }
    if (slashBlastPressed && this.tryStartSkill(player, db.skills.slash_blast, callbacks)) {
      return;
    }
    if (powerStrikePressed && this.tryStartSkill(player, db.skills.power_strike, callbacks)) {
      return;
    }
    if (basicAttackPressed && this.tryStartSkill(player, db.skills.basic_attack, callbacks)) {
      return;
    }

    // Grounded states: IDLE, WALK, PRONE
    if (player.body.grounded) {
      if (down) {
        player.state = 'PRONE';
        this.applyGroundFriction(player, dt);

        // Down + Jump -> drop down through one-way platform
        if (jumpPressed && player.body.startDropThrough()) {
          player.state = 'JUMP';
        }
        player.body.integrate(map, dt);
        return;
      }

      if (moveDir !== 0) {
        player.body.facing = moveDir;
        player.body.vx = this.approach(
          player.body.vx,
          moveDir * MAX_WALK_SPEED,
          GROUND_ACCEL * dt
        );
        player.state = 'WALK';
      } else {
        this.applyGroundFriction(player, dt);
        player.state = Math.abs(player.body.vx) > 5 ? 'WALK' : 'IDLE';
      }

      if (jumpPressed) {
        player.body.vy = JUMP_VELOCITY;
        player.body.grounded = false;
        player.body.currentFoothold = null;
        player.state = 'JUMP';
      }

      player.body.integrate(map, dt);
      if (!player.body.grounded) {
        player.state = 'JUMP';
      }
    } else {
      // Airborne JUMP state
      player.state = 'JUMP';
      if (moveDir !== 0) {
        player.body.facing = moveDir;
        player.body.vx = this.approach(
          player.body.vx,
          moveDir * MAX_WALK_SPEED,
          AIR_ACCEL * dt
        );
      }
      player.body.integrate(map, dt);
      if (player.body.grounded) {
        player.state = Math.abs(player.body.vx) > 5 ? 'WALK' : 'IDLE';
      }
    }
  }

  public applyKnockback(player: Player, sourceX: number, damage: number): void {
    if (player.isInvulnerable) return;

    player.hp = Math.max(0, player.hp - damage);
    player.activeAttack = null;
    player.activeLadder = null;

    if (player.hp <= 0) {
      player.state = 'DEAD';
      player.body.vx = 0;
      player.body.vy = -240;
      player.body.grounded = false;
      player.body.currentFoothold = null;
      return;
    }

    const dir: Facing = player.body.x >= sourceX ? 1 : -1;
    player.body.vx = dir * 215;
    player.body.vy = -285;
    player.body.grounded = false;
    player.body.currentFoothold = null;

    player.state = 'HIT';
    player.hitStunTimer = 0.28;
    player.invulnTimer = 1.5;
  }

  private tryStartSkill(
    player: Player,
    skill: SkillData | undefined,
    callbacks: PlayerFSMCallbacks
  ): boolean {
    if (!skill) return false;
    if (player.getSkillLevel(skill.id) <= 0) return false;
    if (player.getSkillCooldownRemaining(skill.id) > 0) return false;

    const mpCost = player.getSkillMpCost(skill);
    if (player.mp < mpCost) return false;

    player.mp -= mpCost;
    player.skillCooldowns.set(skill.id, skill.cooldownMs);
    player.activeAttack = {
      skill,
      elapsedMs: 0,
      hasHit: false,
      hitbox: player.computeSkillHitbox(skill),
    };
    player.state = 'ATTACK';
    callbacks.onSkillStart?.(skill);
    return true;
  }

  private applyGroundFriction(player: Player, dt: number): void {
    player.body.vx = this.approach(player.body.vx, 0, GROUND_DECEL * dt);
  }

  private approach(current: number, target: number, maxDelta: number): number {
    if (current < target) return Math.min(target, current + maxDelta);
    if (current > target) return Math.max(target, current - maxDelta);
    return target;
  }
}
