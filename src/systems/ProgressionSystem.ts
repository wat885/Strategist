import type { GameDatabase } from '../engine/types';
import type { FloatingTextManager } from '../entities/FloatingText';
import type { ParticleSystem } from '../entities/ParticleSystem';
import type { Player } from '../entities/Player';
import type { AudioSystem } from './AudioSystem';

export function getExpRequiredForLevel(level: number): number {
  // Fast, satisfying classic-style curve
  return Math.round(15 + level * level * 9 + level * 8);
}

export class ProgressionSystem {
  private readonly audio?: AudioSystem;
  private readonly particles?: ParticleSystem;

  constructor(audio?: AudioSystem, particles?: ParticleSystem) {
    this.audio = audio;
    this.particles = particles;
  }

  public grantExp(
    player: Player,
    amount: number,
    db: GameDatabase,
    floatingText: FloatingTextManager,
    onLevelUp?: () => void
  ): void {
    if (!player.isAlive || amount <= 0) return;

    player.exp += amount;
    floatingText.spawn(player.body.x, player.body.y - 64, `+${amount} EXP`, 'exp', 1.1);

    let leveledUp = false;
    while (player.exp >= player.maxExp) {
      player.exp -= player.maxExp;
      player.level += 1;
      player.maxExp = getExpRequiredForLevel(player.level);

      // Classic Warrior level-up gains +5 AP +3 SP
      player.ap += 5;
      player.sp += 3;
      player.baseMaxHp += 26;
      player.baseMaxMp += 12;
      player.recalcDerivedStats(db);
      player.hp = player.maxHp;
      player.mp = player.maxMp;
      player.levelUpVfxTimer = 2.0;
      leveledUp = true;

      floatingText.spawn(
        player.body.x,
        player.body.y - 96,
        `LEVEL UP! (Lv.${player.level}) +5 AP / +3 SP`,
        'level_up',
        2.0
      );
      this.audio?.play('level_up');
      this.particles?.spawnLevelUp(player.body.x, player.body.y);
    }

    if (leveledUp && onLevelUp) {
      onLevelUp();
    }
  }
}
