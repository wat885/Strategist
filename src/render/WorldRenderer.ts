import type { Camera } from '../engine/Camera';
import type { FloatingTextItem } from '../entities/FloatingText';
import type { LootDrop } from '../entities/LootDrop';
import type { Mob } from '../entities/Mob';
import { PRONE_HEIGHT, STAND_HEIGHT, type Player } from '../entities/Player';
import type { FootholdMap } from '../physics/FootholdMap';

export class WorldRenderer {
  private time = 0;

  public render(
    ctx: CanvasRenderingContext2D,
    camera: Camera,
    map: FootholdMap,
    player: Player,
    mobs: Mob[],
    lootDrops: LootDrop[],
    floatingTexts: FloatingTextItem[],
    dt: number
  ): void {
    this.time += dt;
    const w = camera.viewportWidth;
    const h = camera.viewportHeight;

    // 1. Sky & parallax backdrop
    this.drawBackdrop(ctx, camera, map.mapData.theme, w, h);

    ctx.save();
    ctx.translate(-Math.round(camera.x), -Math.round(camera.y));

    // 2. Footholds (platforms, ground, slopes)
    this.drawFootholds(ctx, map);

    // 3. Ladders & Ropes
    this.drawLadders(ctx, map);

    // 4. Portals
    this.drawPortals(ctx, map);

    // 5. Loot drops
    for (const drop of lootDrops) {
      this.drawLootDrop(ctx, drop);
    }

    // 6. Monsters
    for (const mob of mobs) {
      if (mob.isAlive) {
        this.drawMob(ctx, mob);
      }
    }

    // 7. Player + Attack VFX + Level-Up Beam
    this.drawPlayer(ctx, player);

    // 8. Floating damage numbers / EXP / pickup notices
    this.drawFloatingTexts(ctx, floatingTexts);

    ctx.restore();
  }

  private drawBackdrop(
    ctx: CanvasRenderingContext2D,
    camera: Camera,
    theme: 'henesys_field' | 'henesys_town',
    w: number,
    h: number
  ): void {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    if (theme === 'henesys_town') {
      sky.addColorStop(0, '#60a5fa');
      sky.addColorStop(0.6, '#bae6fd');
      sky.addColorStop(1, '#fef9c3');
    } else {
      sky.addColorStop(0, '#38bdf8');
      sky.addColorStop(0.55, '#a5f3fc');
      sky.addColorStop(1, '#dcfce7');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Soft drifting clouds (parallax 0.15)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    for (let i = 0; i < 6; i++) {
      const cx = ((i * 280 - camera.x * 0.15 + this.time * 8) % (w + 260)) - 130;
      const cy = 62 + (i % 3) * 44;
      this.drawCloud(ctx, cx, cy, 42 + (i % 2) * 14);
    }

    // Distant rolling hills (parallax 0.25)
    ctx.fillStyle = theme === 'henesys_town' ? '#86efac' : '#6ee7b7';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 32) {
      const worldX = x + camera.x * 0.25;
      const hillY = h - 200 + Math.sin(worldX * 0.0045) * 42 + Math.cos(worldX * 0.009) * 18;
      ctx.lineTo(x, hillY);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Closer hills (parallax 0.45)
    ctx.fillStyle = theme === 'henesys_town' ? '#4ade80' : '#34d399';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 28) {
      const worldX = x + camera.x * 0.45;
      const hillY = h - 135 + Math.sin(worldX * 0.007 + 1.4) * 32;
      ctx.lineTo(x, hillY);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }

  private drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
    ctx.beginPath();
    ctx.arc(x, y, r * 0.65, 0, Math.PI * 2);
    ctx.arc(x + r * 0.55, y - r * 0.2, r * 0.75, 0, Math.PI * 2);
    ctx.arc(x + r * 1.15, y, r * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawFootholds(ctx: CanvasRenderingContext2D, map: FootholdMap): void {
    for (const fh of map.floors) {
      const thickness = fh.canDropThrough ? 24 : 180;

      // Dirt body beneath foothold segment
      ctx.beginPath();
      ctx.moveTo(fh.x1, fh.y1);
      ctx.lineTo(fh.x2, fh.y2);
      ctx.lineTo(fh.x2, fh.y2 + thickness);
      ctx.lineTo(fh.x1, fh.y1 + thickness);
      ctx.closePath();
      ctx.fillStyle = fh.canDropThrough ? '#92400e' : '#78350f';
      ctx.fill();

      // Subtle soil border
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Lush Henesys grass top ribbon
      ctx.beginPath();
      ctx.moveTo(fh.x1, fh.y1);
      ctx.lineTo(fh.x2, fh.y2);
      ctx.lineTo(fh.x2, fh.y2 + 9);
      ctx.lineTo(fh.x1, fh.y1 + 9);
      ctx.closePath();
      ctx.fillStyle = fh.canDropThrough ? '#4ade80' : '#22c55e';
      ctx.fill();

      // Bright top highlight
      ctx.beginPath();
      ctx.moveTo(fh.x1, fh.y1 + 1);
      ctx.lineTo(fh.x2, fh.y2 + 1);
      ctx.strokeStyle = '#bbf7d0';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  private drawLadders(ctx: CanvasRenderingContext2D, map: FootholdMap): void {
    for (const ladder of map.ladders) {
      if (ladder.type === 'rope') {
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(ladder.x, ladder.topY);
        ctx.lineTo(ladder.x, ladder.bottomY);
        ctx.stroke();

        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(ladder.x, ladder.topY);
        ctx.lineTo(ladder.x, ladder.bottomY);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        // Wooden ladder
        const half = 11;
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(ladder.x - half, ladder.topY);
        ctx.lineTo(ladder.x - half, ladder.bottomY);
        ctx.moveTo(ladder.x + half, ladder.topY);
        ctx.lineTo(ladder.x + half, ladder.bottomY);
        ctx.stroke();

        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 3;
        for (let y = ladder.topY + 12; y < ladder.bottomY - 6; y += 18) {
          ctx.beginPath();
          ctx.moveTo(ladder.x - half, y);
          ctx.lineTo(ladder.x + half, y);
          ctx.stroke();
        }
      }
    }
  }

  private drawPortals(ctx: CanvasRenderingContext2D, map: FootholdMap): void {
    for (const portal of map.portals) {
      const pulse = 0.88 + Math.sin(this.time * 5) * 0.12;
      const grad = ctx.createRadialGradient(
        portal.x,
        portal.y - 34,
        4,
        portal.x,
        portal.y - 34,
        36 * pulse
      );
      grad.addColorStop(0, 'rgba(224, 242, 254, 0.95)');
      grad.addColorStop(0.5, 'rgba(56, 189, 248, 0.72)');
      grad.addColorStop(1, 'rgba(37, 99, 235, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(portal.x, portal.y - 34, 26 * pulse, 40 * pulse, 0, 0, Math.PI * 2);
      ctx.fill();

      // Portal base ring
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(portal.x, portal.y - 4, 22, 6, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Label pill
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      const label = `↑ ${portal.label}`;
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
      ctx.fillRect(portal.x - tw / 2 - 6, portal.y - 92, tw + 12, 18);
      ctx.fillStyle = '#e0f2fe';
      ctx.textAlign = 'center';
      ctx.fillText(label, portal.x, portal.y - 79);
    }
  }

  private drawLootDrop(ctx: CanvasRenderingContext2D, drop: LootDrop): void {
    const x = drop.body.x;
    const y = drop.getVisualY();

    ctx.save();
    if (drop.item.id === 'meso') {
      // Classic spinning gold Meso coin
      const scaleX = Math.max(0.25, Math.abs(Math.cos(drop.age * 5.5)));
      ctx.translate(x, y - 10);
      ctx.scale(scaleX, 1);
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#a16207';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#854d0e';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('M', 0, 3.5);
    } else if (drop.item.type === 'consumable') {
      // Potion bottle
      ctx.fillStyle = drop.item.color;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(x, y - 8, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(x - 3, y - 19, 6, 4);
    } else {
      // Etc drop orb/shell
      ctx.fillStyle = drop.item.color;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(x - 8, y - 16, 16, 14, 5);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawMob(ctx: CanvasRenderingContext2D, mob: Mob): void {
    const x = mob.body.x;
    const y = mob.body.y;
    const w = mob.data.width;
    const h = mob.data.height;
    const bounce = mob.body.grounded ? Math.abs(Math.sin(mob.animTime * 6)) * 4 : 0;

    ctx.save();
    ctx.translate(x, y);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.45, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Body
    ctx.fillStyle = mob.isFlashing ? '#ffffff' : mob.data.color;
    ctx.strokeStyle = mob.data.outlineColor;
    ctx.lineWidth = 2.5;

    if (mob.data.id === 'green_slime') {
      // Classic bouncy Slime dome
      ctx.beginPath();
      ctx.ellipse(0, -h * 0.45 - bounce, w * 0.5, h * 0.48 + bounce * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Slime antenna curl
      ctx.beginPath();
      ctx.arc(0, -h - bounce - 2, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Blue Snail shell + body
      ctx.beginPath();
      ctx.roundRect(-w * 0.5, -h * 0.45, w, h * 0.45, 6);
      ctx.fillStyle = mob.isFlashing ? '#ffffff' : '#fde68a';
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = mob.isFlashing ? '#ffffff' : mob.data.color;
      ctx.beginPath();
      ctx.arc(-mob.body.facing * 4, -h * 0.62, h * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Cute eyes facing movement direction
    const eyeX = mob.body.facing * 6;
    const eyeY = -h * 0.5 - bounce;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(eyeX - 4, eyeY, 2.3, 0, Math.PI * 2);
    ctx.arc(eyeX + 4, eyeY, 2.3, 0, Math.PI * 2);
    ctx.fill();

    // HP bar above damaged or aggro mob
    if (mob.hp < mob.data.maxHp || mob.state === 'AGGRO') {
      const barW = 42;
      const barH = 5;
      const ratio = mob.hp / mob.data.maxHp;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-barW / 2 - 1, -h - 18, barW + 2, barH + 2);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(-barW / 2, -h - 17, barW * ratio, barH);
    }

    // Classic nameplate underneath
    ctx.font = 'bold 10px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    const tag = `Lv.${mob.data.level} ${mob.data.name}`;
    const tw = ctx.measureText(tag).width;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.68)';
    ctx.fillRect(-tw / 2 - 4, 6, tw + 8, 14);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(tag, 0, 16);

    ctx.restore();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, player: Player): void {
    const x = player.body.x;
    const y = player.body.y;

    // Level-Up golden pillar VFX
    if (player.levelUpVfxTimer > 0) {
      const alpha = Math.min(1, player.levelUpVfxTimer / 1.2);
      const beamGrad = ctx.createLinearGradient(x, y - 260, x, y);
      beamGrad.addColorStop(0, `rgba(253, 224, 71, 0)`);
      beamGrad.addColorStop(0.5, `rgba(253, 224, 71, ${0.42 * alpha})`);
      beamGrad.addColorStop(1, `rgba(250, 204, 21, ${0.75 * alpha})`);
      ctx.fillStyle = beamGrad;
      ctx.fillRect(x - 36, y - 260, 72, 260);
    }

    // Blink during invulnerability frames
    if (player.invulnTimer > 0 && Math.floor(player.invulnTimer * 16) % 2 === 0) {
      ctx.save();
      ctx.globalAlpha = 0.4;
      this.drawPlayerSprite(ctx, player);
      ctx.restore();
    } else {
      this.drawPlayerSprite(ctx, player);
    }

    // Attack slash VFX arc
    if (player.activeAttack) {
      const atk = player.activeAttack;
      const progress = Math.min(1, atk.elapsedMs / atk.skill.castDurationMs);
      const hb = atk.hitbox;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - progress * 0.85);
      ctx.fillStyle = atk.skill.vfxColor;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;

      const cx = hb.x + hb.width * 0.5;
      const cy = hb.y + hb.height * 0.5;
      ctx.beginPath();
      if (player.body.facing === 1) {
        ctx.arc(cx - hb.width * 0.25, cy, hb.height * 0.62, -Math.PI * 0.45, Math.PI * 0.42);
      } else {
        ctx.arc(cx + hb.width * 0.25, cy, hb.height * 0.62, Math.PI * 0.58, Math.PI * 1.45);
      }
      ctx.lineWidth = atk.skill.id === 'power_strike' ? 14 : 7;
      ctx.strokeStyle = atk.skill.vfxColor;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawPlayerSprite(ctx: CanvasRenderingContext2D, player: Player): void {
    const x = player.body.x;
    const y = player.body.y;
    const isProne = player.state === 'PRONE';
    const isDead = player.state === 'DEAD';
    const h = isProne ? PRONE_HEIGHT : STAND_HEIGHT;

    ctx.save();
    ctx.translate(x, y);

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isDead) {
      // Classic MapleStory gravestone!
      ctx.fillStyle = '#94a3b8';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-16, -38, 32, 38, [14, 14, 2, 2]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1e293b';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('RIP', 0, -16);
      ctx.restore();
      return;
    }

    const walkBob =
      player.state === 'WALK' ? Math.abs(Math.sin(player.animTime * 14)) * 3 : 0;

    if (isProne) {
      // Prone (ducking) horizontal pose
      ctx.fillStyle = '#3b82f6';
      ctx.strokeStyle = '#1e3a8a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-20, -16, 40, 14, 6);
      ctx.fill();
      ctx.stroke();

      // Head
      ctx.fillStyle = '#fed7aa';
      ctx.beginPath();
      ctx.arc(player.body.facing * 14, -18, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Torso (blue adventurer tunic)
      ctx.fillStyle = '#3b82f6';
      ctx.strokeStyle = '#1e3a8a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-12, -32 - walkBob, 24, 26, 6);
      ctx.fill();
      ctx.stroke();

      // Legs
      const legOffset = player.state === 'WALK' ? Math.sin(player.animTime * 14) * 4 : 0;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-9 + legOffset, -8, 6, 8);
      ctx.fillRect(3 - legOffset, -8, 6, 8);

      // Head (chibi MapleStory proportion)
      ctx.fillStyle = '#fed7aa';
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -42 - walkBob, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Red Warrior headband
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-13, -50 - walkBob, 26, 5);

      // Eyes (hidden when climbing back-view)
      if (player.state !== 'CLIMB') {
        const ex = player.body.facing * 4;
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(ex - 3, -41 - walkBob, 2, 0, Math.PI * 2);
        ctx.arc(ex + 3, -41 - walkBob, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Wooden Sword held in hand
      const swingAngle =
        player.state === 'ATTACK'
          ? player.body.facing * 1.15
          : player.body.facing * -0.35;
      ctx.save();
      ctx.translate(player.body.facing * 10, -22 - walkBob);
      ctx.rotate(swingAngle);
      ctx.fillStyle = '#d97706';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.6;
      ctx.fillRect(-3, -24, 6, 24);
      ctx.strokeRect(-3, -24, 6, 24);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(-6, -4, 12, 4);
      ctx.restore();
    }

    // Classic blue player name tag below feet
    ctx.font = 'bold 11px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    const tw = ctx.measureText(player.name).width;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(-tw / 2 - 5, 7, tw + 10, 15);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(player.name, 0, 18);

    // Subtle state indicator if climbing/prone
    void h;
    ctx.restore();
  }

  private drawFloatingTexts(
    ctx: CanvasRenderingContext2D,
    items: FloatingTextItem[]
  ): void {
    ctx.save();
    ctx.textAlign = 'center';
    for (const item of items) {
      const progress = item.age / item.duration;
      const alpha = progress < 0.7 ? 1 : Math.max(0, 1 - (progress - 0.7) / 0.3);
      ctx.globalAlpha = alpha;

      let font = 'bold 22px "Trebuchet MS", sans-serif';
      let fill = '#fb923c';
      let stroke = '#7c2d12';

      switch (item.style) {
        case 'crit':
          font = '900 28px "Trebuchet MS", sans-serif';
          fill = '#fde047';
          stroke = '#b91c1c';
          break;
        case 'player_hit':
          font = 'bold 21px "Trebuchet MS", sans-serif';
          fill = '#c084fc';
          stroke = '#4c1d95';
          break;
        case 'heal_hp':
          font = 'bold 16px "Segoe UI", sans-serif';
          fill = '#4ade80';
          stroke = '#14532d';
          break;
        case 'heal_mp':
          font = 'bold 16px "Segoe UI", sans-serif';
          fill = '#60a5fa';
          stroke = '#1e3a8a';
          break;
        case 'exp':
          font = 'bold 13px "Segoe UI", sans-serif';
          fill = '#fef08a';
          stroke = '#422006';
          break;
        case 'level_up':
          font = '900 22px "Trebuchet MS", sans-serif';
          fill = '#facc15';
          stroke = '#713f12';
          break;
        case 'pickup':
          font = 'bold 12px "Segoe UI", sans-serif';
          fill = '#e0f2fe';
          stroke = '#0f172a';
          break;
      }

      ctx.font = font;
      ctx.lineWidth = 4;
      ctx.strokeStyle = stroke;
      ctx.strokeText(item.text, item.x, item.y);
      ctx.fillStyle = fill;
      ctx.fillText(item.text, item.x, item.y);
    }
    ctx.restore();
  }
}
