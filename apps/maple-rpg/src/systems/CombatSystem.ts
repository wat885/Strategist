import type { Camera } from '../engine/Camera';
import { rectsOverlap, type GameDatabase, type SkillData } from '../engine/types';
import type { FloatingTextManager } from '../entities/FloatingText';
import type { Mob } from '../entities/Mob';
import type { ParticleSystem } from '../entities/ParticleSystem';
import type { Player } from '../entities/Player';
import type { PlayerFSM } from '../entities/PlayerFSM';
import type { ProjectileManager } from '../entities/Projectile';
import type { AudioSystem } from './AudioSystem';
import type { MapManager } from './MapManager';
import type { ProgressionSystem } from './ProgressionSystem';
import type { QuestSystem } from './QuestSystem';

export interface CombatHooks {
  onStatsChanged: () => void;
  onHitStop: (seconds: number) => void;
  onQuestProgress?: () => void;
}

export class CombatSystem {
  private readonly db: GameDatabase;
  private readonly progression: ProgressionSystem;
  private readonly quests: QuestSystem;
  private readonly audio: AudioSystem;
  private readonly particles: ParticleSystem;
  private readonly camera: Camera;

  public comboCount = 0;
  public comboTimer = 0;

  constructor(
    db: GameDatabase,
    progression: ProgressionSystem,
    quests: QuestSystem,
    audio: AudioSystem,
    particles: ParticleSystem,
    camera: Camera
  ) {
    this.db = db;
    this.progression = progression;
    this.quests = quests;
    this.audio = audio;
    this.particles = particles;
    this.camera = camera;
  }

  public updateCombo(dt: number): void {
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer <= 0) {
        this.comboCount = 0;
      }
    }
  }

  public handlePoisonTick(
    player: Player,
    mob: Mob,
    dmg: number,
    mapManager: MapManager,
    floatingText: FloatingTextManager,
    hooks: CombatHooks
  ): void {
    floatingText.spawn(
      mob.body.x + (Math.random() - 0.5) * 14,
      mob.body.y - mob.data.height - 6,
      `${dmg}`,
      'player_hit',
      0.75
    );
    const killed = mob.takeDamage(dmg, player.body.x, true);
    if (killed) {
      this.onMobKilledByPlayer(player, mob, mapManager, floatingText, hooks);
    }
  }

  public executeSkillHit(
    player: Player,
    skill: SkillData,
    mapManager: MapManager,
    projectiles: ProjectileManager,
    floatingText: FloatingTextManager,
    hooks: CombatHooks
  ): void {
    // 1. Buff skills (Iron Body, Rage, Hyper Body, Focus, Magic Guard, Haste)
    if (skill.kind === 'buff') {
      const buff = player.applyBuff(skill);
      this.audio.play('buff');
      this.particles.spawnBuffAura(player.body.x, player.body.y, skill.vfxColor);
      floatingText.spawn(player.body.x, player.body.y - 68, `${buff.name}!`, 'heal_mp', 1.25);
      hooks.onStatsChanged();
      return;
    }

    // 2. Teleport & Flash Jump mobility skills
    if (skill.kind === 'teleport' || skill.kind === 'flash_jump') {
      this.audio.play('dash');
      this.particles.spawnBuffAura(player.body.x, player.body.y, skill.vfxColor);
      return;
    }

    // 3. Ranged Projectile skills (Arrows, Crossbow Bolts, Magic Spells, Throwing Stars!)
    if (skill.kind === 'projectile') {
      const count = skill.projectileCount ?? 1;
      for (let i = 0; i < count; i++) {
        projectiles.spawn(player.body.x, player.body.y, player.body.facing, skill, i);
      }
      return;
    }

    // 4. Cleric Heal (restores HP + damages nearby monsters!)
    if (skill.kind === 'heal') {
      const lv = Math.max(1, player.getSkillLevel(skill.id));
      const healAmt = (skill.healBase ?? 55) + (lv - 1) * (skill.healPerLevel ?? 18) + Math.round(player.getEffectiveStat('int', this.db) * 1.5);
      const prevHp = player.hp;
      player.hp = Math.min(player.maxHp, player.hp + healAmt);
      const actual = player.hp - prevHp;
      this.audio.play('buff');
      this.particles.spawnBuffAura(player.body.x, player.body.y, skill.vfxColor);
      if (actual > 0) {
        floatingText.spawn(player.body.x, player.body.y - 64, `+${actual} HP`, 'heal_hp', 1.1);
      }
    }

    // 5. Melee / AoE / Dash direct hitbox check (also opens any Treasure Chests hit!)
    const hitbox = player.computeSkillHitbox(skill);
    mapManager.openChestsInRect(hitbox, player, floatingText, this.particles);
    const candidates = mapManager.mobs
      .filter((mob) => mob.isAlive && rectsOverlap(hitbox, mob.body.getRect()))
      .sort(
        (a, b) =>
          Math.abs(a.body.x - player.body.x) - Math.abs(b.body.x - player.body.x)
      );

    let hits = 0;
    let hadCrit = false;
    let hadBossHit = false;
    const hitCount = skill.hitCount ?? 1;

    for (const mob of candidates) {
      if (hits >= skill.maxTargets) break;
      hits++;
      if (mob.data.isBoss) hadBossHit = true;

      for (let h = 0; h < hitCount; h++) {
        if (!mob.isAlive) break;
        const result = this.applyHitToMob(player, mob, skill, mapManager, floatingText, hooks, h);
        if (result.isCrit) hadCrit = true;
      }
    }

    if (hits > 0) {
      this.audio.play(hadCrit ? 'crit' : 'hit');
      if (hadCrit || hadBossHit) {
        this.camera.shake(hadBossHit ? 5.5 : 3.5, 0.14);
        hooks.onHitStop(hadCrit ? 0.03 : 0.018);
      }
    }
  }

  public updateProjectiles(
    player: Player,
    projectiles: ProjectileManager,
    mapManager: MapManager,
    floatingText: FloatingTextManager,
    hooks: CombatHooks,
    dt: number
  ): void {
    projectiles.update(dt);

    const mapWidth = mapManager.currentMapData.bounds.width;
    for (const p of projectiles.items) {
      if (!p.alive) continue;
      if (p.x < 24 || p.x > mapWidth - 24) {
        p.alive = false;
        continue;
      }
      const pRect = projectiles.getRect(p);
      if (mapManager.openChestsInRect(pRect, player, floatingText, this.particles)) {
        p.alive = false;
        continue;
      }

      for (const mob of mapManager.mobs) {
        if (!mob.isAlive || p.hitMobIds.has(mob)) continue;
        if (!rectsOverlap(pRect, mob.body.getRect())) continue;

        if (p.aoeRadius > 0) {
          // Explosive AoE impact (Arrow Bomb / Fire Arrow!)
          this.particles.spawnShockwave(p.x, p.y + 12, p.aoeRadius, p.color);
          let aoeHits = 0;
          let hadCrit = false;
          for (const target of mapManager.mobs) {
            if (!target.isAlive || aoeHits >= p.skill.maxTargets) continue;
            const dist = Math.hypot(target.body.x - p.x, target.body.y - target.data.height * 0.5 - p.y);
            if (dist <= p.aoeRadius) {
              aoeHits++;
              const res = this.applyHitToMob(player, target, p.skill, mapManager, floatingText, hooks, 0);
              if (res.isCrit) hadCrit = true;
            }
          }
          this.audio.play(hadCrit ? 'crit' : 'hit');
          this.camera.shake(3.8, 0.14);
          p.alive = false;
          break;
        } else {
          // Direct or piercing projectile hit
          p.hitMobIds.add(mob);
          p.remainingHits--;
          const res = this.applyHitToMob(player, mob, p.skill, mapManager, floatingText, hooks, 0);
          this.audio.play(res.isCrit ? 'crit' : 'hit');
          if (res.isCrit || mob.data.isBoss) {
            this.camera.shake(mob.data.isBoss ? 4.5 : 2.5, 0.1);
          }
          if (p.remainingHits <= 0) {
            p.alive = false;
            break;
          }
        }
      }
    }
  }

  private applyHitToMob(
    player: Player,
    mob: Mob,
    skill: SkillData,
    mapManager: MapManager,
    floatingText: FloatingTextManager,
    hooks: CombatHooks,
    hitIndex: number
  ): { isCrit: boolean } {
    const { min, max } = player.getDamageRange(this.db);
    const skillMult = player.getSkillDamageMultiplier(skill);
    const effLuk = player.getEffectiveLuk(this.db);

    const baseRoll = min + Math.random() * (max - min);
    const critChance = Math.min(0.85, 0.14 + effLuk * 0.006 + player.getCritBonus(this.db));
    const isCrit = player.cheats.oneHitKill || Boolean(skill.guaranteedCrit) || Math.random() < critChance;
    const critMult = isCrit ? 1.55 : 1.0;
    const finalDamage = player.cheats.oneHitKill
      ? 99999
      : Math.max(1, Math.round(baseRoll * skillMult * critMult * player.getDamageBuffMultiplier()));

    // Magician MP Eater passive: absorb MP on hit!
    const mpLeech = player.getPassiveBonuses(this.db).mpLeech;
    if (mpLeech > 0 && player.mp < player.maxMp) {
      player.mp = Math.min(player.maxMp, player.mp + mpLeech);
    }

    floatingText.spawn(
      mob.body.x + (Math.random() - 0.5) * 18,
      mob.body.y - mob.data.height - 10 - hitIndex * 22,
      isCrit ? `${finalDamage}!` : `${finalDamage}`,
      isCrit ? 'crit' : 'damage',
      0.95
    );

    this.particles.spawnHitSparks(
      mob.body.x,
      mob.body.y - mob.data.height * 0.5,
      skill.vfxColor,
      isCrit
    );

    const killed = mob.takeDamage(finalDamage, player.body.x);
    this.comboCount++;
    this.comboTimer = 4.5;

    if (!killed && skill.statusEffect) {
      const poisonDmg = Math.max(6, Math.round(finalDamage * 0.22));
      mob.applyStatus(skill.statusEffect, skill.statusDurationSec ?? 1.5, poisonDmg);
    }

    if (killed) {
      this.onMobKilledByPlayer(player, mob, mapManager, floatingText, hooks);
    }

    return { isCrit };
  }

  private onMobKilledByPlayer(
    player: Player,
    mob: Mob,
    mapManager: MapManager,
    floatingText: FloatingTextManager,
    hooks: CombatHooks
  ): void {
    this.audio.play('mob_die');
    this.particles.spawnMobDeath(
      mob.body.x,
      mob.body.y - mob.data.height * 0.45,
      mob.data.color,
      mob.data.isBoss
    );
    mapManager.spawnMobLoot(mob);
    if (mob.data.isBoss) {
      mapManager.spawnBossChest(mob.body.x, mob.body.y);
    }
    const questUpdated = this.quests.onMobKilled(mob.data.id);
    if (questUpdated) {
      hooks.onQuestProgress?.();
    }
    const comboMult = this.comboCount >= 20 ? 1.3 : this.comboCount >= 10 ? 1.2 : this.comboCount >= 5 ? 1.1 : 1.0;
    const cheatMult = player.cheats.exp5x ? 5 : 1;
    const bonusExp = Math.round(mob.data.exp * comboMult * player.getExpBonusMultiplier() * cheatMult);
    this.progression.grantExp(player, bonusExp, this.db, floatingText, hooks.onStatsChanged);
  }

  public killAllMobs(
    player: Player,
    mapManager: MapManager,
    floatingText: FloatingTextManager,
    hooks: CombatHooks
  ): number {
    let killedCount = 0;
    for (const mob of mapManager.mobs) {
      if (!mob.isAlive) continue;
      floatingText.spawn(mob.body.x, mob.body.y - mob.data.height - 8, '99999!', 'crit', 0.9);
      const killed = mob.takeDamage(999999, player.body.x, true);
      if (killed) {
        killedCount++;
        this.onMobKilledByPlayer(player, mob, mapManager, floatingText, hooks);
      }
    }
    if (killedCount > 0) {
      this.camera.shake(6, 0.2);
    }
    return killedCount;
  }

  public checkMobTouchDamage(
    player: Player,
    fsm: PlayerFSM,
    mobs: Mob[],
    floatingText: FloatingTextManager
  ): void {
    for (const mob of mobs) {
      if (!mob.isAlive) continue;
      if (mob.slamJustLanded && mob.data.slamRadius && mob.data.slamDamage) {
        this.audio.play('boss_slam');
        this.camera.shake(8.5, 0.28);
        this.particles.spawnShockwave(mob.body.x, mob.body.y - 4, mob.data.slamRadius, '#f97316');

        const dx = Math.abs(player.body.x - mob.body.x);
        const dy = Math.abs(player.body.y - mob.body.y);
        if (!player.isInvulnerable && player.body.grounded && dx <= mob.data.slamRadius && dy <= 44) {
          const dmg = this.mitigateIncomingDamage(player, mob.data.slamDamage);
          fsm.applyKnockback(player, mob.body.x, dmg);
          this.audio.play('player_hit');
          floatingText.spawn(player.body.x, player.body.y - 62, `SLAM ${dmg}!`, 'player_hit', 1.1);
        }
      }
    }

    if (player.isInvulnerable) return;

    const playerHurtbox = player.getHurtbox();
    for (const mob of mobs) {
      if (!mob.isAlive) continue;
      if (rectsOverlap(playerHurtbox, mob.body.getRect())) {
        const variance = 0.85 + Math.random() * 0.3;
        const raw = mob.data.touchDamage * variance;
        const dmg = this.mitigateIncomingDamage(player, raw);
        fsm.applyKnockback(player, mob.body.x, dmg);
        this.audio.play('player_hit');
        this.camera.shake(4.0, 0.14);
        floatingText.spawn(
          player.body.x,
          player.body.y - 56,
          `${dmg}`,
          'player_hit',
          0.95
        );
        return;
      }
    }
  }

  private mitigateIncomingDamage(player: Player, rawDamage: number): number {
    const def = player.getDefense(this.db);
    const reduction = player.getDamageReduction();
    const afterDef = Math.max(1, rawDamage - def * 0.45);
    return Math.max(1, Math.round(afterDef * (1 - reduction)));
  }
}
