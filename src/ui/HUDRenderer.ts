import type { GameDatabase } from '../engine/types';
import type { Player } from '../entities/Player';
import type { AudioSystem } from '../systems/AudioSystem';
import type { MapManager } from '../systems/MapManager';
import type { QuestSystem } from '../systems/QuestSystem';

export const HUD_HEIGHT = 76;

export class HUDRenderer {
  public render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    player: Player,
    mapManager: MapManager,
    db: GameDatabase,
    quests: QuestSystem,
    audio: AudioSystem
  ): void {
    const barY = height - HUD_HEIGHT;

    ctx.save();

    // 1. Minimap (top-left)
    this.drawMinimap(ctx, mapManager, player);

    // 2. Boss HP Bar (top-center when Boss is present)
    const boss = mapManager.getActiveBoss();
    if (boss) {
      this.drawBossBar(ctx, width, boss.data.name, boss.data.level, boss.hp, boss.data.maxHp);
    }

    // 3. Top-right current map pill & Mute status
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

    // Mute pill
    const muteLabel = audio.isMuted ? '🔇 Muted (M)' : '🔊 Audio (M)';
    ctx.font = 'bold 10px "Segoe UI", sans-serif';
    const mw = ctx.measureText(muteLabel).width + 16;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.beginPath();
    ctx.roundRect(width - mw - 14, 44, mw, 20, 10);
    ctx.fill();
    ctx.fillStyle = audio.isMuted ? '#94a3b8' : '#86efac';
    ctx.textAlign = 'center';
    ctx.fillText(muteLabel, width - mw / 2 - 14, 57.5);

    // 4. Compact Quest Tracker (top-right)
    this.drawQuestTracker(ctx, width, player, quests);

    // 5. Active Buff Bar (below minimap)
    this.drawBuffBar(ctx, player);

    // 6. Map transition banner
    if (mapManager.mapBannerTimer > 0) {
      const alpha = Math.min(1, mapManager.mapBannerTimer / 0.8);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(width / 2 - 190, 74, 380, 42);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(width / 2 - 190, 74, 380, 42);
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 18px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(mapLabel, width / 2, 101);
      ctx.restore();
    }

    // 7. Classic bottom HUD frame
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
    ctx.roundRect(12, barY + 10, 56, 38, 6);
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#451a03';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LEVEL', 40, barY + 22);
    ctx.font = '900 17px "Trebuchet MS", sans-serif';
    ctx.fillText(`${player.level}`, 40, barY + 41);

    // Name, Job, Mesos
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px "Segoe UI", sans-serif';
    ctx.fillText(player.name, 78, barY + 23);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 11px "Segoe UI", sans-serif';
    ctx.fillText(`${player.mesos.toLocaleString()} Mesos`, 78, barY + 41);

    // HP & MP Bars
    this.drawGauge(
      ctx,
      194,
      barY + 11,
      172,
      16,
      player.hp / player.maxHp,
      '#ef4444',
      '#991b1b',
      `HP  ${player.hp} / ${player.maxHp}`
    );
    this.drawGauge(
      ctx,
      194,
      barY + 32,
      172,
      16,
      player.mp / player.maxMp,
      '#3b82f6',
      '#1e40af',
      `MP  ${player.mp} / ${player.maxMp}`
    );

    // Quick-slots
    const psSkill = db.skills.power_strike;
    const sbSkill = db.skills.slash_blast;
    const ibSkill = db.skills.iron_body;
    const rdSkill = db.skills.rush_dash;

    const hpPotCount = player.getItemCount('red_potion') + player.getItemCount('orange_potion');
    const mpPotCount = player.getItemCount('blue_potion') + player.getItemCount('mana_elixir');

    let sx = 382;
    const step = 56;
    this.drawQuickSlot(ctx, sx, barY + 9, 'Ctrl', 'Swing', '#eab308', 0, '', true);
    sx += step;
    this.drawQuickSlot(
      ctx,
      sx,
      barY + 9,
      'Shift',
      'Strike',
      '#38bdf8',
      psSkill ? player.getSkillCooldownRemaining('power_strike') / psSkill.cooldownMs : 0,
      `Lv.${player.getSkillLevel('power_strike')}`,
      player.getSkillLevel('power_strike') > 0
    );
    sx += step;
    this.drawQuickSlot(
      ctx,
      sx,
      barY + 9,
      'A',
      'Slash',
      '#f43f5e',
      sbSkill ? player.getSkillCooldownRemaining('slash_blast') / sbSkill.cooldownMs : 0,
      player.getSkillLevel('slash_blast') > 0 ? `Lv.${player.getSkillLevel('slash_blast')}` : 'LOCK',
      player.getSkillLevel('slash_blast') > 0
    );
    sx += step;
    this.drawQuickSlot(
      ctx,
      sx,
      barY + 9,
      'D',
      'Iron',
      '#fbbf24',
      ibSkill ? player.getSkillCooldownRemaining('iron_body') / ibSkill.cooldownMs : 0,
      player.getSkillLevel('iron_body') > 0 ? `Lv.${player.getSkillLevel('iron_body')}` : 'LOCK',
      player.getSkillLevel('iron_body') > 0
    );
    sx += step;
    this.drawQuickSlot(
      ctx,
      sx,
      barY + 9,
      'F',
      'Rush',
      '#a855f7',
      rdSkill ? player.getSkillCooldownRemaining('rush_dash') / rdSkill.cooldownMs : 0,
      player.getSkillLevel('rush_dash') > 0 ? `Lv.${player.getSkillLevel('rush_dash')}` : 'LOCK',
      player.getSkillLevel('rush_dash') > 0
    );
    sx += step;
    this.drawQuickSlot(ctx, sx, barY + 9, '1', 'HP Pot', '#ef4444', 0, `x${hpPotCount}`, hpPotCount > 0);
    sx += step;
    this.drawQuickSlot(ctx, sx, barY + 9, '2', 'MP Pot', '#3b82f6', 0, `x${mpPotCount}`, mpPotCount > 0);
    sx += step + 8;

    // Window shortcut badges
    this.drawQuickSlot(
      ctx,
      sx,
      barY + 9,
      'S',
      player.ap > 0 ? `+${player.ap} AP` : 'Stats',
      player.ap > 0 ? '#facc15' : '#64748b',
      0,
      player.ap > 0 ? 'NEW!' : '',
      true
    );
    sx += step;
    this.drawQuickSlot(
      ctx,
      sx,
      barY + 9,
      'K',
      player.sp > 0 ? `+${player.sp} SP` : 'Skill',
      player.sp > 0 ? '#38bdf8' : '#64748b',
      0,
      player.sp > 0 ? 'NEW!' : '',
      true
    );
    sx += step;
    this.drawQuickSlot(ctx, sx, barY + 9, 'I', 'Equip', '#94a3b8', 0, 'Inv', true);
    sx += step;
    this.drawQuickSlot(ctx, sx, barY + 9, 'Q', 'Quest', '#a78bfa', 0, `${quests.activeIds.size} act`, true);

    // Full-width classic golden EXP bar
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

  private drawMinimap(ctx: CanvasRenderingContext2D, mapManager: MapManager, player: Player): void {
    const x = 12;
    const y = 12;
    const w = 156;
    const h = 76;
    const bounds = mapManager.currentMapData.bounds;
    const sx = (w - 12) / bounds.width;
    const sy = (h - 12) / bounds.height;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Foothold lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.lineWidth = 1.5;
    for (const fh of mapManager.footholdMap.floors) {
      ctx.beginPath();
      ctx.moveTo(x + 6 + fh.x1 * sx, y + 6 + fh.y1 * sy);
      ctx.lineTo(x + 6 + fh.x2 * sx, y + 6 + fh.y2 * sy);
      ctx.stroke();
    }

    // Portals (cyan)
    ctx.fillStyle = '#38bdf8';
    for (const p of mapManager.footholdMap.portals) {
      ctx.beginPath();
      ctx.arc(x + 6 + p.x * sx, y + 6 + p.y * sy - 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // NPCs (gold)
    ctx.fillStyle = '#facc15';
    for (const npc of mapManager.npcs) {
      ctx.beginPath();
      ctx.arc(x + 6 + npc.x * sx, y + 6 + npc.y * sy - 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mobs (red / boss orange)
    for (const mob of mapManager.mobs) {
      if (!mob.isAlive) continue;
      ctx.fillStyle = mob.data.isBoss ? '#f97316' : '#ef4444';
      ctx.beginPath();
      ctx.arc(x + 6 + mob.body.x * sx, y + 6 + mob.body.y * sy - 2, mob.data.isBoss ? 4.2 : 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player (bright green)
    ctx.fillStyle = '#4ade80';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x + 6 + player.body.x * sx, y + 6 + player.body.y * sy - 2, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  private drawBossBar(
    ctx: CanvasRenderingContext2D,
    width: number,
    name: string,
    level: number,
    hp: number,
    maxHp: number
  ): void {
    const barW = 360;
    const barH = 16;
    const x = (width - barW) / 2;
    const y = 16;
    const ratio = Math.max(0, Math.min(1, hp / maxHp));

    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.beginPath();
    ctx.roundRect(x - 10, y - 6, barW + 20, 42, 8);
    ctx.fill();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 11px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`★ BOSS Lv.${level} ${name} (${hp} / ${maxHp})`, width / 2, y + 7);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x, y + 14, barW, barH);
    const grad = ctx.createLinearGradient(x, y + 14, x + barW, y + 14);
    grad.addColorStop(0, '#ef4444');
    grad.addColorStop(1, '#f97316');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y + 14, barW * ratio, barH);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y + 14, barW, barH);
  }

  private drawBuffBar(ctx: CanvasRenderingContext2D, player: Player): void {
    let bx = 12;
    const by = 96;
    for (const buff of player.buffs.values()) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      ctx.beginPath();
      ctx.roundRect(bx, by, 92, 24, 6);
      ctx.fill();
      ctx.strokeStyle = buff.color;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = buff.color;
      ctx.font = 'bold 10px "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${buff.name} ${Math.ceil(buff.remainingSec)}s`, bx + 7, by + 15);
      bx += 98;
    }
  }

  private drawQuestTracker(
    ctx: CanvasRenderingContext2D,
    width: number,
    player: Player,
    quests: QuestSystem
  ): void {
    const tracked = quests.getTrackedQuests(player);
    if (tracked.length === 0) return;

    const panelW = 205;
    const x = width - panelW - 14;
    let y = 72;

    for (const { quest, status } of tracked.slice(0, 2)) {
      const boxH = 24 + quest.objectives.length * 14 + 8;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
      ctx.beginPath();
      ctx.roundRect(x, y, panelW, boxH, 7);
      ctx.fill();
      ctx.strokeStyle = status === 'ready' ? '#22c55e' : 'rgba(148, 163, 184, 0.4)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = status === 'ready' ? '#4ade80' : '#fde047';
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.fillText(
        status === 'ready' ? `✓ ${quest.title} (Claim!)` : `• ${quest.title}`,
        x + 8,
        y + 16
      );

      ctx.font = '10px "Segoe UI", sans-serif';
      let oy = y + 30;
      for (const obj of quest.objectives) {
        const cur = quests.getObjectiveProgress(quest.id, obj, player);
        ctx.fillStyle = cur >= obj.required ? '#86efac' : '#cbd5e1';
        ctx.fillText(`  ${obj.label}: ${cur}/${obj.required}`, x + 8, oy);
        oy += 14;
      }
      y += boxH + 8;
    }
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
    subText: string,
    enabled: boolean
  ): void {
    const w = 50;
    const h = 44;
    ctx.save();
    if (!enabled) ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 6);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (cooldownRatio > 0) {
      const cdH = h * Math.min(1, cooldownRatio);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(x + 1, y + (h - cdH), w - 2, cdH);
    }

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 8.5px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(keyLabel, x + 4, y + 10);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 9.5px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(name, x + w / 2, y + 25);

    if (subText) {
      ctx.fillStyle = accent;
      ctx.font = 'bold 8.5px sans-serif';
      ctx.fillText(subText, x + w / 2, y + 37);
    }
    ctx.restore();
  }
}
