import type { InputManager } from '../engine/InputManager';
import type { GameDatabase } from '../engine/types';
import type { FloatingTextManager } from '../entities/FloatingText';
import type { Mob } from '../entities/Mob';
import type { Player } from '../entities/Player';
import type { AudioSystem } from './AudioSystem';
import type { MapManager } from './MapManager';

const MANAGED_KEYS = [
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Space',
  'ControlLeft',
  'ShiftLeft',
  'KeyA',
  'KeyD',
  'KeyF',
  'KeyV',
  'KeyG',
  'KeyZ',
] as const;

type ManagedKey = (typeof MANAGED_KEYS)[number];

export class AutoBattleSystem {
  public enabled = false;
  private readonly heldByAi = new Set<ManagedKey>();
  private potCooldown = 0;
  private dropPulseTimer = 0;
  private jumpPulseTimer = 0;
  private patrolDir: -1 | 1 = 1;
  private patrolTimer = 0;
  private climbDir: 'up' | 'down' = 'up';

  public toggle(input: InputManager): boolean {
    this.enabled = !this.enabled;
    if (!this.enabled) {
      this.releaseAll(input);
    }
    return this.enabled;
  }

  public setEnabled(next: boolean, input: InputManager): void {
    if (this.enabled === next) return;
    this.enabled = next;
    if (!this.enabled) {
      this.releaseAll(input);
    }
  }

  public releaseAll(input: InputManager): void {
    for (const k of this.heldByAi) {
      input.setVirtualKey(k, false);
    }
    this.heldByAi.clear();
  }

  private setKey(input: InputManager, key: ManagedKey, down: boolean): void {
    if (down) {
      if (!this.heldByAi.has(key)) {
        this.heldByAi.add(key);
      }
      input.setVirtualKey(key, true);
    } else if (this.heldByAi.has(key)) {
      this.heldByAi.delete(key);
      input.setVirtualKey(key, false);
    }
  }

  private clearFrameKeys(input: InputManager, keep: Set<ManagedKey>): void {
    for (const k of Array.from(this.heldByAi)) {
      if (!keep.has(k)) {
        this.heldByAi.delete(k);
        input.setVirtualKey(k, false);
      }
    }
  }

  public update(
    player: Player,
    mapManager: MapManager,
    input: InputManager,
    db: GameDatabase,
    audio: AudioSystem,
    floatingText: FloatingTextManager,
    dt: number,
    onStatsChanged: () => void
  ): void {
    if (!this.enabled) return;

    if (!player.isAlive) {
      this.releaseAll(input);
      return;
    }

    if (this.potCooldown > 0) this.potCooldown = Math.max(0, this.potCooldown - dt);
    if (this.dropPulseTimer > 0) this.dropPulseTimer = Math.max(0, this.dropPulseTimer - dt);
    if (this.jumpPulseTimer > 0) this.jumpPulseTimer = Math.max(0, this.jumpPulseTimer - dt);

    // 1. Emergency Auto-Potion (HP < 50%, MP < 30%)
    if (this.potCooldown <= 0) {
      if (player.hp / Math.max(1, player.maxHp) < 0.5) {
        const healed = player.useQuickPotion('hp', db);
        if (healed && healed.hpHealed > 0) {
          this.potCooldown = 0.8;
          audio.play('potion');
          floatingText.spawn(player.body.x, player.body.y - 54, `+${healed.hpHealed} HP (Auto)`, 'heal_hp');
          onStatsChanged();
        }
      } else if (player.mp / Math.max(1, player.maxMp) < 0.3) {
        const healed = player.useQuickPotion('mp', db);
        if (healed && healed.mpHealed > 0) {
          this.potCooldown = 0.8;
          audio.play('potion');
          floatingText.spawn(player.body.x, player.body.y - 54, `+${healed.mpHealed} MP (Auto)`, 'heal_mp');
          onStatsChanged();
        }
      }
    }

    const desired = new Set<ManagedKey>();
    const cls = player.getClassData(db);
    const isRanged =
      cls.archetype === 'archer' ||
      cls.archetype === 'mage' ||
      cls.id === 'assassin' ||
      cls.id === 'gunslinger';
    const attackRange = isRanged ? 255 : 88;

    // 2. Auto-Loot any nearby grounded drops
    const nearbyDrop = mapManager.lootDrops.find(
      (d) => !d.collected && !d.pickingUp && d.body.grounded && Math.hypot(d.body.x - player.body.x, d.body.y - player.body.y) <= 64
    );
    if (nearbyDrop) {
      desired.add('KeyZ');
    }

    // 3. Auto-Buff & Cleric Heal check (when grounded & not climbing)
    if (player.body.grounded && player.state !== 'CLIMB') {
      const buffKey = this.pickReadyBuffKey(player, db);
      if (buffKey) {
        desired.add(buffKey);
        this.applyDesiredKeys(input, desired);
        return;
      }
      if (cls.id === 'cleric' && player.hp / Math.max(1, player.maxHp) < 0.65) {
        if (this.canCastSkill(player, db, cls.skillIds[1])) {
          desired.add('KeyA');
          this.applyDesiredKeys(input, desired);
          return;
        }
      }
    }

    // 4. Pick Best Target Mob (prefer same floor, then closest overall)
    const target = this.pickTargetMob(player, mapManager);

    if (!target) {
      // No living mobs: walk toward nearest loot drop or gently patrol
      const drop = mapManager.lootDrops.find(
        (d) => !d.collected && !d.pickingUp && d.body.grounded && Math.abs(d.body.y - player.body.y) < 40
      );
      if (drop) {
        if (drop.body.x < player.body.x - 18) desired.add('ArrowLeft');
        else if (drop.body.x > player.body.x + 18) desired.add('ArrowRight');
        desired.add('KeyZ');
      } else {
        this.patrolTimer -= dt;
        const mapW = mapManager.currentMapData.bounds.width;
        if (this.patrolTimer <= 0 || player.body.x < 120 || player.body.x > mapW - 120) {
          this.patrolDir = player.body.x < 140 ? 1 : player.body.x > mapW - 140 ? -1 : this.patrolDir === 1 ? -1 : 1;
          this.patrolTimer = 2.4;
        }
        desired.add(this.patrolDir === 1 ? 'ArrowRight' : 'ArrowLeft');
      }
      this.applyDesiredKeys(input, desired);
      return;
    }

    // 5. If currently climbing a ladder, commit all the way past topY or bottomY so we never oscillate on the top rung!
    if (player.state === 'CLIMB' && player.activeLadder) {
      const l = player.activeLadder;
      if (target.body.y <= l.topY + 40) {
        this.climbDir = 'up';
      } else if (target.body.y >= l.bottomY - 25) {
        this.climbDir = 'down';
      }
      desired.add(this.climbDir === 'up' ? 'ArrowUp' : 'ArrowDown');
      this.applyDesiredKeys(input, desired);
      return;
    }

    const dx = target.body.x - player.body.x;
    const dy = target.body.y - player.body.y;
    const absDx = Math.abs(dx);

    // 6. Vertical Navigation (climb up ladder/rope or drop down platform)
    if (dy < -85) {
      const ladder = this.findClimbableLadder(player, mapManager);
      if (ladder) {
        if (Math.abs(ladder.x - player.body.x) <= 22) {
          this.climbDir = 'up';
          desired.add('ArrowUp');
        } else {
          desired.add(ladder.x < player.body.x ? 'ArrowLeft' : 'ArrowRight');
        }
        this.applyDesiredKeys(input, desired);
        return;
      }
    } else if (dy > 90 && player.body.grounded && player.body.currentFoothold?.canDropThrough) {
      if (this.dropPulseTimer <= 0) {
        desired.add('ArrowDown');
        desired.add('Space');
        this.dropPulseTimer = 0.55;
        this.applyDesiredKeys(input, desired);
        return;
      }
    }

    // 7. Horizontal Approach / Spacing & Attack Rotation!
    if (absDx > attackRange || Math.abs(dy) > 95) {
      desired.add(dx < 0 ? 'ArrowLeft' : 'ArrowRight');
      // Hop over small height ledges occasionally if stuck on same X
      if (player.body.grounded && dy < -30 && dy >= -85 && this.jumpPulseTimer <= 0) {
        desired.add('Space');
        this.jumpPulseTimer = 0.9;
      }
    } else {
      // Face target before attacking
      if ((dx < -8 && player.body.facing !== -1) || (dx > 8 && player.body.facing !== 1)) {
        desired.add(dx < 0 ? 'ArrowLeft' : 'ArrowRight');
      }
      const atkKey = this.pickBestAttackKey(player, db);
      desired.add(atkKey);
    }

    this.applyDesiredKeys(input, desired);
  }

  private applyDesiredKeys(input: InputManager, desired: Set<ManagedKey>): void {
    this.clearFrameKeys(input, desired);
    for (const k of desired) {
      this.setKey(input, k, true);
    }
  }

  private pickTargetMob(player: Player, mapManager: MapManager): Mob | null {
    let best: Mob | null = null;
    let bestScore = Number.POSITIVE_INFINITY;
    for (const mob of mapManager.mobs) {
      if (!mob.isAlive) continue;
      const dx = Math.abs(mob.body.x - player.body.x);
      const dy = Math.abs(mob.body.y - player.body.y);
      // Strongly prefer mobs on the same vertical level
      const score = dx + (dy > 80 ? dy * 3.2 : dy * 0.5) - (mob.data.isBoss ? 120 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = mob;
      }
    }
    return best;
  }

  private findClimbableLadder(player: Player, mapManager: MapManager) {
    let best = null;
    let bestDist = Number.POSITIVE_INFINITY;
    for (const l of mapManager.footholdMap.ladders) {
      if (l.topY >= player.body.y - 36) continue;
      if (Math.abs(l.bottomY - player.body.y) > 95) continue;
      const d = Math.abs(l.x - player.body.x);
      if (d < bestDist) {
        bestDist = d;
        best = l;
      }
    }
    return best;
  }

  private canCastSkill(player: Player, db: GameDatabase, skillId?: string): boolean {
    if (!skillId) return false;
    const sk = db.skills[skillId];
    if (!sk || sk.kind === 'passive') return false;
    if (sk.minLevelRequired && player.level < sk.minLevelRequired) return false;
    if (player.getSkillLevel(sk.id) <= 0) return false;
    if (!player.cheats.infiniteMpNoCd && player.getSkillCooldownRemaining(sk.id) > 0) return false;
    const mpCost = player.cheats.infiniteMpNoCd ? 0 : player.getSkillMpCost(sk);
    return player.mp >= mpCost;
  }

  private pickReadyBuffKey(player: Player, db: GameDatabase): ManagedKey | null {
    const cls = player.getClassData(db);
    // Check 3rd job buff first (Holy Symbol / Shadow Partner)
    if (cls.thirdJobSkillId) {
      const sk = db.skills[cls.thirdJobSkillId];
      if (sk?.kind === 'buff' && !player.buffs.has(sk.id) && this.canCastSkill(player, db, sk.id)) {
        return 'KeyV';
      }
    }
    // Check 2nd job class buff (slot 2 -> KeyD)
    const buffId = cls.skillIds[2];
    if (buffId) {
      const sk = db.skills[buffId];
      if (sk?.kind === 'buff' && !player.buffs.has(sk.id) && this.canCastSkill(player, db, sk.id)) {
        return 'KeyD';
      }
    }
    return null;
  }

  private pickBestAttackKey(player: Player, db: GameDatabase): ManagedKey {
    const cls = player.getClassData(db);
    if (cls.ultimateSkillId && this.canCastSkill(player, db, cls.ultimateSkillId)) {
      const sk = db.skills[cls.ultimateSkillId];
      if (sk && sk.kind !== 'buff') return 'KeyG';
    }
    if (cls.thirdJobSkillId && this.canCastSkill(player, db, cls.thirdJobSkillId)) {
      const sk = db.skills[cls.thirdJobSkillId];
      if (sk && sk.kind !== 'buff') return 'KeyV';
    }
    if (this.canCastSkill(player, db, cls.skillIds[1])) {
      const sk = db.skills[cls.skillIds[1]];
      if (sk && sk.kind !== 'buff' && sk.kind !== 'heal') return 'KeyA';
    }
    if (this.canCastSkill(player, db, cls.skillIds[0])) {
      return 'ShiftLeft';
    }
    return 'ControlLeft';
  }
}
