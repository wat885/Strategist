import type { FloatingTextManager } from '../entities/FloatingText';
import type { Player } from '../entities/Player';

export function getExpRequiredForLevel(level: number): number {
  // Fast, satisfying classic-style curve for vertical slice testing
  return Math.round(15 + level * level * 8 + level * 7);
}

export class ProgressionSystem {
  public grantExp(
    player: Player,
    amount: number,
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

      // Classic Warrior level-up gains + 5 AP
      player.ap += 5;
      player.maxHp += 24;
      player.maxMp += 10;
      player.hp = player.maxHp;
      player.mp = player.maxMp;
      player.levelUpVfxTimer = 1.8;
      leveledUp = true;

      floatingText.spawn(
        player.body.x,
        player.body.y - 96,
        `LEVEL UP! (Lv.${player.level}) +5 AP`,
        'level_up',
        1.8
      );
    }

    if (leveledUp && onLevelUp) {
      onLevelUp();
    }
  }
}
