import type { Camera } from '../engine/Camera';
import { rectsOverlap, type GameDatabase, type SkillData } from '../engine/types';
import type { FloatingTextManager } from '../entities/FloatingText';
import type { Mob } from '../entities/Mob';
import type { ParticleSystem } from '../entities/ParticleSystem';
import type { Player } from '../entities/Player';
import type { PlayerFSM } from '../entities/PlayerFSM';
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

  public executeSkillHit(
    player: Player,
    skill: SkillData,
    mapManager: MapManager,
    floatingText: FloatingTextManager,
    hooks: CombatHooks
  ): void {
    // Buff skill (e.g. Iron Body)
    if (skill.kind === 'buff') {
      const buff = player.applyBuff(skill);
      this.audio.play('buff');
      this.particles.spawnBuffAura(player.body.x, player.body.y, skill.vfxColor);
      floatingText.spawn(
        player.body.x,
        player.body.y - 68,
        `${buff.name}! +${buff.defBonus} DEF`,
        'heal_mp',
        1.25
      );
      hooks.onStatsChanged();
      return;
    }

    const hitbox = player.computeSkillHitbox(skill);
    const { min, max } = player.getDamageRange(this.db);
    const skillMult = player.getSkillDamageMultiplier(skill);
    const effLuk = player.getEffectiveLuk(this.db);

    // Sort mobs by proximity to player so single-target skills hit closest mob
    const candidates = mapManager.mobs
      .filter((mob) => mob.isAlive && rectsOverlap(hitbox, mob.body.getRect()))
      .sort(
        (a, b) =>
          Math.abs(a.body.x - player.body.x) - Math.abs(b.body.x - player.body.x)
      );

    let hits = 0;
    let hadCrit = false;
    let hadBossHit = false;

    for (const mob of candidates) {
      if (hits >= skill.maxTargets) break;
      hits++;

      const baseRoll = min + Math.random() * (max - min);
      const isCrit = Math.random() < 0.14 + effLuk * 0.005;
      const critMult = isCrit ? 1.55 : 1.0;
      const finalDamage = Math.max(1, Math.round(baseRoll * skillMult * critMult));

      if (isCrit) hadCrit = true;
      if (mob.data.isBoss) hadBossHit = true;

      floatingText.spawn(
        mob.body.x + (Math.random() - 0.5) * 16,
        mob.body.y - mob.data.height - 10,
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
      if (killed) {
        this.audio.play('mob_die');
        this.particles.spawnMobDeath(
          mob.body.x,
          mob.body.y - mob.data.height * 0.45,
          mob.data.color,
          mob.data.isBoss
        );
        mapManager.spawnMobLoot(mob);
        const questUpdated = this.quests.onMobKilled(mob.data.id);
        if (questUpdated) {
          hooks.onQuestProgress?.();
        }
        this.progression.grantExp(player, mob.data.exp, this.db, floatingText, hooks.onStatsChanged);
      }
    }

    if (hits > 0) {
      this.audio.play(hadCrit ? 'crit' : 'hit');
      if (hadCrit || hadBossHit) {
        this.camera.shake(hadBossHit ? 5.5 : 3.5, 0.14);
        hooks.onHitStop(hadCrit ? 0.032 : 0.02);
      }
    }
  }

  public checkMobTouchDamage(
    player: Player,
    fsm: PlayerFSM,
    mobs: Mob[],
    floatingText: FloatingTextManager
  ): void {
    // Check boss slam shockwaves first (even if not touching boss body)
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
