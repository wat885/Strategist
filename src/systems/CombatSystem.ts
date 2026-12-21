import { rectsOverlap, type GameDatabase, type SkillData } from '../engine/types';
import type { FloatingTextManager } from '../entities/FloatingText';
import type { Mob } from '../entities/Mob';
import type { Player } from '../entities/Player';
import type { PlayerFSM } from '../entities/PlayerFSM';
import type { MapManager } from './MapManager';
import type { ProgressionSystem } from './ProgressionSystem';

export class CombatSystem {
  private readonly db: GameDatabase;
  private readonly progression: ProgressionSystem;

  constructor(db: GameDatabase, progression: ProgressionSystem) {
    this.db = db;
    this.progression = progression;
  }

  public executeSkillHit(
    player: Player,
    skill: SkillData,
    mapManager: MapManager,
    floatingText: FloatingTextManager,
    onStatsChanged: () => void
  ): void {
    const hitbox = player.computeSkillHitbox(skill);
    const { min, max } = player.getDamageRange(this.db);

    // Sort mobs by proximity to player so single-target skills hit closest mob
    const candidates = mapManager.mobs
      .filter((mob) => mob.isAlive && rectsOverlap(hitbox, mob.body.getRect()))
      .sort(
        (a, b) =>
          Math.abs(a.body.x - player.body.x) - Math.abs(b.body.x - player.body.x)
      );

    let hits = 0;
    for (const mob of candidates) {
      if (hits >= skill.maxTargets) break;
      hits++;

      const baseRoll = min + Math.random() * (max - min);
      const isCrit = Math.random() < 0.12 + player.luk * 0.004;
      const critMult = isCrit ? 1.5 : 1.0;
      const finalDamage = Math.max(
        1,
        Math.round(baseRoll * skill.damageMultiplier * critMult)
      );

      floatingText.spawn(
        mob.body.x + (Math.random() - 0.5) * 14,
        mob.body.y - mob.data.height - 10,
        isCrit ? `${finalDamage}!` : `${finalDamage}`,
        isCrit ? 'crit' : 'damage',
        0.95
      );

      const killed = mob.takeDamage(finalDamage, player.body.x);
      if (killed) {
        mapManager.spawnMobLoot(mob);
        this.progression.grantExp(player, mob.data.exp, floatingText, onStatsChanged);
      }
    }
  }

  public checkMobTouchDamage(
    player: Player,
    fsm: PlayerFSM,
    mobs: Mob[],
    floatingText: FloatingTextManager
  ): void {
    if (player.isInvulnerable) return;

    const playerHurtbox = player.getHurtbox();
    for (const mob of mobs) {
      if (!mob.isAlive) continue;
      if (rectsOverlap(playerHurtbox, mob.body.getRect())) {
        const variance = 0.85 + Math.random() * 0.3;
        const dmg = Math.max(1, Math.round(mob.data.touchDamage * variance));
        fsm.applyKnockback(player, mob.body.x, dmg);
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
}
