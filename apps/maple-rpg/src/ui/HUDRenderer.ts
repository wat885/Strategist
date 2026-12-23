import type { GameDatabase } from '../engine/types';
import type { Player } from '../entities/Player';
import { getItemIconCanvas } from '../render/ItemIconRenderer';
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
    audio: AudioSystem,
    comboCount = 0,
    autoEnabled = false
  ): void {
    const isMobile =
      typeof window !== 'undefined' &&
      window.matchMedia('(max-width: 1024px), (pointer: coarse)').matches;
    const barY = isMobile ? height : height - HUD_HEIGHT;

    ctx.save();

    // 1. Minimap (top-left)
    this.drawMinimap(ctx, mapManager, player);

    // 1b. Classic MapleStory Combo Counter Orb (left side)
    if (comboCount >= 3) {
      this.drawComboBadge(ctx, comboCount);
    }

    // 1c. Ultimate Skill (G) & Job Advancement Indicator
    const cls = player.getClassData(db);
    if (cls.ultimateSkillId && db.skills[cls.ultimateSkillId]) {
      this.drawUltimateBadge(ctx, player, db.skills[cls.ultimateSkillId]);
    }
    const jobAdv = player.canAdvanceJob(db);
    if (jobAdv) {
      const label = `★ JOB ADV: ${jobAdv.nextJobName} (Press K!)`;
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      const jw = ctx.measureText(label).width + 20;
      ctx.fillStyle = 'rgba(120, 53, 15, 0.92)';
      ctx.beginPath();
      ctx.roundRect(12, 210, jw, 24, 12);
      ctx.fill();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.textAlign = 'left';
      ctx.fillText(label, 22, 225.5);
    }

    // 2. Boss HP Bar (top-center when Boss is present)
    const boss = mapManager.getActiveBoss();
    if (boss) {
      this.drawBossBar(ctx, width, boss.data.name, boss.data.level, boss.hp, boss.data.maxHp);
    }

    // 2b. Pulsing AUTO-FARMING status indicator
    if (autoEnabled) {
      const ay = boss ? 54 : 14;
      const label = '🤖 AUTO-FARMING (T)';
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      const aw = ctx.measureText(label).width + 20;
      ctx.fillStyle = 'rgba(20, 83, 45, 0.9)';
      ctx.beginPath();
      ctx.roundRect(width / 2 - aw / 2, ay, aw, 22, 11);
      ctx.fill();
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#bbf7d0';
      ctx.textAlign = 'center';
      ctx.fillText(label, width / 2, ay + 15);
    }

    // 3. Top-right current map pill & Mute status (desktop only — mobile uses #mobile-hud)
    const mapLabel = mapManager.currentMapData.name;
    if (!isMobile) {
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

      // Mute pill + Key Guide pill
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

      const helpLabel = '⌨ ปุ่มกด (H)';
      const hw = ctx.measureText(helpLabel).width + 16;
      const hx = width - mw - hw - 20;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
      ctx.beginPath();
      ctx.roundRect(hx, 44, hw, 20, 10);
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.textAlign = 'center';
      ctx.fillText(helpLabel, hx + hw / 2, 57.5);
    }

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

    // 7. Classic MapleStory v62-v83 Metallic-Silver & Glossy Slate Bottom HUD (desktop only)
    if (!isMobile) {
    const grad = ctx.createLinearGradient(0, barY, 0, height);
    grad.addColorStop(0, '#5a6b82');
    grad.addColorStop(0.08, '#38485e');
    grad.addColorStop(0.5, '#1e293b');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, barY, width, HUD_HEIGHT);

    // Glossy metallic top bevel
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(0, barY, width, 2);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, barY);
    ctx.lineTo(width, barY);
    ctx.stroke();

    // Level badge (classic golden-orange curved Maple crest)
    const lvGrad = ctx.createLinearGradient(12, barY + 10, 12, barY + 48);
    lvGrad.addColorStop(0, '#fde047');
    lvGrad.addColorStop(0.5, '#f59e0b');
    lvGrad.addColorStop(1, '#b45309');
    ctx.fillStyle = lvGrad;
    ctx.beginPath();
    ctx.roundRect(12, barY + 10, 56, 38, 8);
    ctx.fill();
    ctx.strokeStyle = '#fef9c3';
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
    ctx.fillStyle = player.hasActiveCheats ? '#fde047' : '#f8fafc';
    ctx.font = 'bold 12px "Segoe UI", sans-serif';
    ctx.fillText(player.hasActiveCheats ? `[GM] ${player.name}` : player.name, 78, barY + 23);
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

    // Quick-slots (dynamically driven by current class!)
    const basicSkill = db.skills[cls.basicSkillId];
    const classSkills = cls.skillIds.map((id) => db.skills[id]);

    const hpPotCount =
      player.getItemCount('red_potion') +
      player.getItemCount('orange_potion') +
      player.getItemCount('white_potion') +
      player.getItemCount('power_elixir');
    const mpPotCount =
      player.getItemCount('blue_potion') +
      player.getItemCount('mana_elixir') +
      player.getItemCount('power_elixir');

    let sx = 382;
    const step = 56;
    this.drawQuickSlot(
      ctx,
      sx,
      barY + 9,
      'Ctrl',
      (basicSkill?.name ?? 'Attack').split(' ')[0],
      basicSkill?.vfxColor ?? '#eab308',
      0,
      '',
      true
    );
    const slotKeys = ['Shift', 'A', 'D', 'F'];
    for (let i = 0; i < 4; i++) {
      sx += step;
      const sk = classSkills[i];
      const lv = sk ? player.getSkillLevel(sk.id) : 0;
      const cd = sk ? player.getSkillCooldownRemaining(sk.id) / sk.cooldownMs : 0;
      const shortName = sk ? sk.name.split(' ')[0].slice(0, 7) : '-';
      this.drawQuickSlot(
        ctx,
        sx,
        barY + 9,
        slotKeys[i],
        shortName,
        sk?.vfxColor ?? '#38bdf8',
        cd,
        lv > 0 ? `Lv.${lv}` : 'LOCK',
        lv > 0
      );
    }
    sx += step;
    const hpPotIcon = db.items.red_potion ? getItemIconCanvas(db.items.red_potion) : undefined;
    const mpPotIcon = db.items.blue_potion ? getItemIconCanvas(db.items.blue_potion) : undefined;
    this.drawQuickSlot(ctx, sx, barY + 9, '1', 'HP', '#ef4444', 0, `x${hpPotCount}`, hpPotCount > 0, hpPotIcon);
    sx += step;
    this.drawQuickSlot(ctx, sx, barY + 9, '2', 'MP', '#3b82f6', 0, `x${mpPotCount}`, mpPotCount > 0, mpPotIcon);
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

    // Full-width classic golden-lime Maple EXP bar with 10% tick dividers
    const expPct = Math.min(1, player.exp / player.maxExp);
    const expY = height - 16;
    const expW = width - 20;
    ctx.fillStyle = '#090d16';
    ctx.fillRect(10, expY, expW, 12);
    const expGrad = ctx.createLinearGradient(10, expY, 10, expY + 12);
    expGrad.addColorStop(0, '#fef08a');
    expGrad.addColorStop(0.45, '#eab308');
    expGrad.addColorStop(1, '#a16207');
    ctx.fillStyle = expGrad;
    ctx.fillRect(10, expY, expW * expPct, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.34)';
    ctx.fillRect(10, expY, expW * expPct, 4);

    // 10% classic Maple EXP segment ticks
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 10; i++) {
      const tx = 10 + (expW * i) / 10;
      ctx.beginPath();
      ctx.moveTo(tx, expY);
      ctx.lineTo(tx, expY + 12);
      ctx.stroke();
    }
    ctx.strokeStyle = '#64748b';
    ctx.strokeRect(10, expY, expW, 12);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      `EXP  ${player.exp} / ${player.maxExp}  [${(expPct * 100).toFixed(1)}%]`,
      width / 2,
      expY + 9.5
    );
    }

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

  private drawComboBadge(ctx: CanvasRenderingContext2D, combo: number): void {
    const bonusText = combo >= 20 ? '+30% EXP' : combo >= 10 ? '+20% EXP' : combo >= 5 ? '+10% EXP' : 'COMBO';
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.beginPath();
    ctx.roundRect(12, 130, 118, 44, 10);
    ctx.fill();
    ctx.strokeStyle = combo >= 10 ? '#f97316' : '#facc15';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.font = '900 18px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${combo} HIT!`, 22, 152);

    ctx.fillStyle = '#fb923c';
    ctx.font = 'bold 10px "Segoe UI", sans-serif';
    ctx.fillText(bonusText, 22, 166);
    ctx.restore();
  }

  private drawUltimateBadge(
    ctx: CanvasRenderingContext2D,
    player: Player,
    ult: import('../engine/types').SkillData
  ): void {
    const req = ult.minLevelRequired ?? 5;
    const unlocked = player.level >= req;
    const cdSec = Math.ceil(player.getSkillCooldownRemaining(ult.id) / 1000);
    const label = !unlocked
      ? `[G] ${ult.name} (Lv.${req})`
      : cdSec > 0
        ? `[G] ${ult.name} (${cdSec}s)`
        : `[G] ${ult.name} READY!`;

    ctx.save();
    ctx.font = 'bold 10px "Segoe UI", sans-serif';
    const w = ctx.measureText(label).width + 18;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.beginPath();
    ctx.roundRect(12, 182, w, 22, 11);
    ctx.fill();
    ctx.strokeStyle = !unlocked ? '#64748b' : cdSec > 0 ? '#94a3b8' : ult.vfxColor;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = !unlocked ? '#94a3b8' : cdSec > 0 ? '#cbd5e1' : ult.vfxColor;
    ctx.textAlign = 'left';
    ctx.fillText(label, 21, 196.5);
    ctx.restore();
  }

  private drawMinimap(ctx: CanvasRenderingContext2D, mapManager: MapManager, player: Player): void {
    const x = 12;
    const y = 12;
    const w = 160;
    const h = 84;
    const headerH = 16;
    const bounds = mapManager.currentMapData.bounds;
    const sx = (w - 14) / bounds.width;
    const sy = (h - headerH - 12) / bounds.height;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Classic Maple Minimap Header Strip
    const headGrad = ctx.createLinearGradient(x, y, x, y + headerH);
    headGrad.addColorStop(0, '#60a5fa');
    headGrad.addColorStop(1, '#2563eb');
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.roundRect(x + 1, y + 1, w - 2, headerH, [7, 7, 0, 0]);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 9px "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('MINI MAP', x + 7, y + 12);

    const mapY = y + headerH + 4;

    // Foothold lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.65)';
    ctx.lineWidth = 1.6;
    for (const fh of mapManager.footholdMap.floors) {
      ctx.beginPath();
      ctx.moveTo(x + 7 + fh.x1 * sx, mapY + fh.y1 * sy);
      ctx.lineTo(x + 7 + fh.x2 * sx, mapY + fh.y2 * sy);
      ctx.stroke();
    }

    // Portals (cyan)
    ctx.fillStyle = '#38bdf8';
    for (const p of mapManager.footholdMap.portals) {
      ctx.beginPath();
      ctx.arc(x + 7 + p.x * sx, mapY + p.y * sy - 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // NPCs (gold)
    ctx.fillStyle = '#facc15';
    for (const npc of mapManager.npcs) {
      ctx.beginPath();
      ctx.arc(x + 7 + npc.x * sx, mapY + npc.y * sy - 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Unopened Treasure Chests (bright gold squares on minimap!)
    for (const chest of mapManager.chests) {
      if (!chest.isClosed) continue;
      ctx.fillStyle = chest.tier === 'golden' ? '#fde047' : chest.tier === 'silver' ? '#38bdf8' : '#fb923c';
      ctx.fillRect(x + 4.5 + chest.x * sx, mapY + chest.y * sy - 5, 5, 5);
    }

    // Mobs (red / boss orange)
    for (const mob of mapManager.mobs) {
      if (!mob.isAlive) continue;
      ctx.fillStyle = mob.data.isBoss ? '#f97316' : '#ef4444';
      ctx.beginPath();
      ctx.arc(x + 7 + mob.body.x * sx, mapY + mob.body.y * sy - 2, mob.data.isBoss ? 4.2 : 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player (bright green)
    ctx.fillStyle = '#4ade80';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x + 7 + player.body.x * sx, mapY + player.body.y * sy - 2, 3.2, 0, Math.PI * 2);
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

      // Glossy glass top reflection
      ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 2, Math.max(0, (w - 4) * clamped), (h - 4) * 0.42, 2);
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
    enabled: boolean,
    icon?: HTMLCanvasElement
  ): void {
    const w = 50;
    const h = 44;
    ctx.save();
    if (!enabled) ctx.globalAlpha = 0.5;
    const slotGrad = ctx.createLinearGradient(x, y, x, y + h);
    slotGrad.addColorStop(0, '#1e293b');
    slotGrad.addColorStop(1, '#090d16');
    ctx.fillStyle = slotGrad;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 7);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (icon) {
      ctx.drawImage(icon, x + (w - 22) / 2, y + 9, 22, 22);
    }

    if (cooldownRatio > 0) {
      const cdH = h * Math.min(1, cooldownRatio);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(x + 1, y + (h - cdH), w - 2, cdH);
    }

    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 8.5px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(keyLabel, x + 4, y + 10);

    if (!icon) {
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 9.5px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(name, x + w / 2, y + 25);
    }

    if (subText) {
      ctx.fillStyle = accent;
      ctx.font = 'bold 8.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(subText, x + w / 2, y + 39);
    }
    ctx.restore();
  }
}
