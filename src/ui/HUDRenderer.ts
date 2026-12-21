import type { GameDatabase } from '../engine/types';
import type { Player } from '../entities/Player';
import type { MapManager } from '../systems/MapManager';

export const HUD_HEIGHT = 74;

export class HUDRenderer {
  public render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    player: Player,
    mapManager: MapManager,
    db: GameDatabase
  ): void {
    const barY = height - HUD_HEIGHT;

    ctx.save();

    // Top-right current map pill
    const mapLabel = mapManager.currentMapData.name;
    ctx.font = 'bold 12px "Segoe UI", sans-serif';
    const mapW = ctx.measureText(mapLabel).width + 24;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.beginPath();
    ctx.roundRect(width - mapW - 14, 12, mapW, 26, 13);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'center';
    ctx.fillText(mapLabel, width - mapW / 2 - 14, 29);

    // Map transition banner
    if (mapManager.mapBannerTimer > 0) {
      const alpha = Math.min(1, mapManager.mapBannerTimer / 0.8);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(width / 2 - 190, 66, 380, 42);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(width / 2 - 190, 66, 380, 42);
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 18px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(mapLabel, width / 2, 93);
      ctx.restore();
    }

    // Classic bottom HUD frame
    const grad = ctx.createLinearGradient(0, barY, 0, height);
    grad.addColorStop(0, '#334155');
    grad.addColorStop(0.18, '#1e293b');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, barY, width, HUD_HEIGHT);

    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, barY);
    ctx.lineTo(width, barY);
    ctx.stroke();

    // Level badge (left)
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.roundRect(14, barY + 10, 62, 36, 6);
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#451a03';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LEVEL', 45, barY + 23);
    ctx.font = '900 17px "Trebuchet MS", sans-serif';
    ctx.fillText(`${player.level}`, 45, barY + 41);

    // Name & Job
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 13px "Segoe UI", sans-serif';
    ctx.fillText(player.name, 88, barY + 24);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px "Segoe UI", sans-serif';
    ctx.fillText(`${player.job}  •  ${player.mesos.toLocaleString()} Mesos`, 88, barY + 41);

    // HP Bar
    this.drawGauge(
      ctx,
      270,
      barY + 12,
      190,
      16,
      player.hp / player.maxHp,
      '#ef4444',
      '#991b1b',
      `HP  ${player.hp} / ${player.maxHp}`
    );

    // MP Bar
    this.drawGauge(
      ctx,
      270,
      barY + 32,
      190,
      16,
      player.mp / player.maxMp,
      '#3b82f6',
      '#1e40af',
      `MP  ${player.mp} / ${player.maxMp}`
    );

    // Quick-slots (right side)
    const psSkill = db.skills.power_strike;
    const psCd = player.getSkillCooldownRemaining('power_strike');
    const psRatio = psSkill ? psCd / psSkill.cooldownMs : 0;

    this.drawQuickSlot(ctx, 490, barY + 10, 'Ctrl', 'Swing', '#eab308', 0, '');
    this.drawQuickSlot(ctx, 552, barY + 10, 'Shift', 'Strike', '#38bdf8', psRatio, `${psSkill?.mpCost ?? 8}MP`);
    this.drawQuickSlot(
      ctx,
      614,
      barY + 10,
      '1',
      'HP Pot',
      '#ef4444',
      0,
      `x${player.getItemCount('red_potion')}`
    );
    this.drawQuickSlot(
      ctx,
      676,
      barY + 10,
      '2',
      'MP Pot',
      '#3b82f6',
      0,
      `x${player.getItemCount('blue_potion')}`
    );
    this.drawQuickSlot(
      ctx,
      738,
      barY + 10,
      'S',
      player.ap > 0 ? `+${player.ap} AP` : 'Stats',
      player.ap > 0 ? '#facc15' : '#64748b',
      0,
      player.ap > 0 ? 'NEW!' : ''
    );

    // Etc Loot Counter
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '11px "Segoe UI", sans-serif';
    const bubbles = player.getItemCount('slime_bubble');
    const shells = player.getItemCount('snail_shell');
    ctx.fillText(`Squishy Liquid: ${bubbles}`, 815, barY + 24);
    ctx.fillText(`Snail Shell: ${shells}`, 815, barY + 41);

    // Full-width classic golden EXP bar along bottom edge
    const expPct = Math.min(1, player.exp / player.maxExp);
    const expY = height - 16;
    ctx.fillStyle = '#090d16';
    ctx.fillRect(10, expY, width - 20, 12);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(10, expY, (width - 20) * expPct, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(10, expY, (width - 20) * expPct, 4);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1;
    ctx.strokeRect(10, expY, width - 20, 12);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      `EXP  ${player.exp} / ${player.maxExp}  [${(expPct * 100).toFixed(1)}%]`,
      width / 2,
      expY + 9.5
    );

    // Death modal overlay
    if (!player.isAlive) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
      ctx.fillRect(0, 0, width, barY);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '900 28px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('YOU HAVE DIED', width / 2, barY / 2 - 14);
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 15px "Segoe UI", sans-serif';
      ctx.fillText('Press [R] to respawn in Henesys Park', width / 2, barY / 2 + 18);
    }

    ctx.restore();
  }

  private drawGauge(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    ratio: number,
    fillTop: string,
    fillBottom: string,
    label: string
  ): void {
    const clamped = Math.max(0, Math.min(1, ratio));
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4);
    ctx.fill();

    if (clamped > 0) {
      const grad = ctx.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, fillTop);
      grad.addColorStop(1, fillBottom);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x + 1, y + 1, (w - 2) * clamped, h - 2, 3);
      ctx.fill();
    }

    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + 11.5);
  }

  private drawQuickSlot(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    keyLabel: string,
    name: string,
    accent: string,
    cooldownRatio: number,
    subText: string
  ): void {
    const size = 44;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(x, y, size + 10, size, 6);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Cooldown sweep
    if (cooldownRatio > 0) {
      const cdH = size * Math.min(1, cooldownRatio);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(x + 1, y + (size - cdH), size + 8, cdH);
    }

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(keyLabel, x + 4, y + 11);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 10px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(name, x + (size + 10) / 2, y + 26);

    if (subText) {
      ctx.fillStyle = accent;
      ctx.font = 'bold 9px sans-serif';
      ctx.fillText(subText, x + (size + 10) / 2, y + 38);
    }
  }
}
