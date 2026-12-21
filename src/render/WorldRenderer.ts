import type { Camera } from '../engine/Camera';
import type { GameDatabase, MapTheme, NpcData } from '../engine/types';
import type { FloatingTextItem } from '../entities/FloatingText';
import type { LootDrop } from '../entities/LootDrop';
import type { Mob } from '../entities/Mob';
import type { Particle } from '../entities/ParticleSystem';
import { PRONE_HEIGHT, STAND_HEIGHT, type Player } from '../entities/Player';
import type { FootholdMap } from '../physics/FootholdMap';
import type { QuestSystem } from '../systems/QuestSystem';

export class WorldRenderer {
  private time = 0;

  public render(
    ctx: CanvasRenderingContext2D,
    camera: Camera,
    map: FootholdMap,
    player: Player,
    mobs: Mob[],
    npcs: NpcData[],
    lootDrops: LootDrop[],
    particles: Particle[],
    floatingTexts: FloatingTextItem[],
    db: GameDatabase,
    quests: QuestSystem,
    dt: number
  ): void {
    this.time += dt;
    const w = camera.viewportWidth;
    const h = camera.viewportHeight;

    // 1. Sky & parallax backdrop
    this.drawBackdrop(ctx, camera, map.mapData.theme, w, h);

    ctx.save();
    ctx.translate(
      -Math.round(camera.x + camera.shakeOffsetX),
      -Math.round(camera.y + camera.shakeOffsetY)
    );

    // 2. Footholds (platforms, ground, slopes)
    this.drawFootholds(ctx, map);

    // 3. Ladders & Ropes
    this.drawLadders(ctx, map);

    // 4. Portals
    this.drawPortals(ctx, map);

    // 5. NPCs
    for (const npc of npcs) {
      this.drawNpc(ctx, npc, player, quests);
    }

    // 6. Loot drops
    for (const drop of lootDrops) {
      this.drawLootDrop(ctx, drop);
    }

    // 7. Monsters
    for (const mob of mobs) {
      if (mob.isAlive) {
        this.drawMob(ctx, mob);
      }
    }

    // 8. Player + Attack VFX + Level-Up Beam + Buff Aura
    this.drawPlayer(ctx, player, db);

    // 9. Particles
    this.drawParticles(ctx, particles);

    // 10. Floating damage numbers / EXP / pickup notices
    this.drawFloatingTexts(ctx, floatingTexts);

    ctx.restore();
  }

  private drawBackdrop(
    ctx: CanvasRenderingContext2D,
    camera: Camera,
    theme: MapTheme,
    w: number,
    h: number
  ): void {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    if (theme === 'henesys_town') {
      sky.addColorStop(0, '#60a5fa');
      sky.addColorStop(0.6, '#bae6fd');
      sky.addColorStop(1, '#fef9c3');
    } else if (theme === 'ellinia_forest') {
      sky.addColorStop(0, '#0f3d3e');
      sky.addColorStop(0.55, '#134e4a');
      sky.addColorStop(1, '#1e293b');
    } else if (theme === 'mushmom_sanctuary') {
      sky.addColorStop(0, '#2e1065');
      sky.addColorStop(0.55, '#581c87');
      sky.addColorStop(1, '#7c2d12');
    } else {
      sky.addColorStop(0, '#38bdf8');
      sky.addColorStop(0.55, '#a5f3fc');
      sky.addColorStop(1, '#dcfce7');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    if (theme === 'ellinia_forest') {
      // Giant Ellinia tree silhouettes (parallax 0.25)
      ctx.fillStyle = 'rgba(6, 30, 32, 0.55)';
      for (let i = 0; i < 8; i++) {
        const tx = ((i * 210 - camera.x * 0.25) % (w + 260) + (w + 260)) % (w + 260) - 80;
        ctx.fillRect(tx, 0, 44 + (i % 2) * 18, h);
      }
      // Drifting glowing fireflies
      ctx.fillStyle = 'rgba(167, 243, 208, 0.75)';
      for (let i = 0; i < 18; i++) {
        const fx = ((i * 97 + Math.sin(this.time * 0.8 + i) * 35 - camera.x * 0.3) % w + w) % w;
        const fy = 80 + ((i * 53 + Math.cos(this.time + i) * 20) % (h - 200));
        ctx.beginPath();
        ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (theme === 'mushmom_sanctuary') {
      // Ancient stone monoliths
      ctx.fillStyle = 'rgba(24, 10, 42, 0.52)';
      for (let i = 0; i < 6; i++) {
        const px = ((i * 240 - camera.x * 0.22) % (w + 260) + (w + 260)) % (w + 260) - 60;
        ctx.fillRect(px, 110 + (i % 2) * 40, 56, h - 110);
      }
      // Glowing floating spores
      ctx.fillStyle = 'rgba(251, 146, 60, 0.6)';
      for (let i = 0; i < 20; i++) {
        const sx = ((i * 89 + Math.sin(this.time * 0.9 + i) * 40) % w + w) % w;
        const sy = ((h - ((this.time * 22 + i * 47) % h)) + h) % h;
        ctx.beginPath();
        ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Soft drifting clouds (parallax 0.15)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      for (let i = 0; i < 6; i++) {
        const cx = (((i * 280 - camera.x * 0.15 + this.time * 8) % (w + 260)) + (w + 260)) % (w + 260) - 130;
        const cy = 62 + (i % 3) * 44;
        this.drawCloud(ctx, cx, cy, 42 + (i % 2) * 14);
      }
    }

    // Distant rolling hills (parallax 0.25)
    ctx.fillStyle =
      theme === 'ellinia_forest'
        ? '#0f5132'
        : theme === 'mushmom_sanctuary'
          ? '#431407'
          : theme === 'henesys_town'
            ? '#86efac'
            : '#6ee7b7';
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
    ctx.fillStyle =
      theme === 'ellinia_forest'
        ? '#14532d'
        : theme === 'mushmom_sanctuary'
          ? '#3b0764'
          : theme === 'henesys_town'
            ? '#4ade80'
            : '#34d399';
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

    // Cozy Mushroom House silhouettes in Henesys Town
    if (theme === 'henesys_town') {
      ctx.save();
      for (const hx of [210, 620, 960]) {
        const sx = hx - camera.x * 0.45;
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(sx - 28, h - 190, 56, 60);
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(sx, h - 190, 44, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(sx - 10, h - 166, 20, 22);
      }
      ctx.restore();
    }
  }

  private drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
    ctx.beginPath();
    ctx.arc(x, y, r * 0.65, 0, Math.PI * 2);
    ctx.arc(x + r * 0.55, y - r * 0.2, r * 0.75, 0, Math.PI * 2);
    ctx.arc(x + r * 1.15, y, r * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawFootholds(ctx: CanvasRenderingContext2D, map: FootholdMap): void {
    const theme = map.mapData.theme;
    const dirtMain =
      theme === 'ellinia_forest'
        ? '#3f2e21'
        : theme === 'mushmom_sanctuary'
          ? '#334155'
          : '#78350f';
    const dirtPlat =
      theme === 'ellinia_forest'
        ? '#523a28'
        : theme === 'mushmom_sanctuary'
          ? '#475569'
          : '#92400e';
    const grassMain =
      theme === 'ellinia_forest'
        ? '#10b981'
        : theme === 'mushmom_sanctuary'
          ? '#a855f7'
          : '#22c55e';
    const grassPlat =
      theme === 'ellinia_forest'
        ? '#34d399'
        : theme === 'mushmom_sanctuary'
          ? '#c084fc'
          : '#4ade80';
    const highlight =
      theme === 'mushmom_sanctuary' ? '#f3e8ff' : '#bbf7d0';

    for (const fh of map.floors) {
      const thickness = fh.canDropThrough ? 24 : 180;

      ctx.beginPath();
      ctx.moveTo(fh.x1, fh.y1);
      ctx.lineTo(fh.x2, fh.y2);
      ctx.lineTo(fh.x2, fh.y2 + thickness);
      ctx.lineTo(fh.x1, fh.y1 + thickness);
      ctx.closePath();
      ctx.fillStyle = fh.canDropThrough ? dirtPlat : dirtMain;
      ctx.fill();

      ctx.strokeStyle = theme === 'mushmom_sanctuary' ? '#1e293b' : '#451a03';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(fh.x1, fh.y1);
      ctx.lineTo(fh.x2, fh.y2);
      ctx.lineTo(fh.x2, fh.y2 + 9);
      ctx.lineTo(fh.x1, fh.y1 + 9);
      ctx.closePath();
      ctx.fillStyle = fh.canDropThrough ? grassPlat : grassMain;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(fh.x1, fh.y1 + 1);
      ctx.lineTo(fh.x2, fh.y2 + 1);
      ctx.strokeStyle = highlight;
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

      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(portal.x, portal.y - 4, 22, 6, 0, 0, Math.PI * 2);
      ctx.stroke();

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

  private drawNpc(
    ctx: CanvasRenderingContext2D,
    npc: NpcData,
    player: Player,
    quests: QuestSystem
  ): void {
    const bob = Math.sin(this.time * 3 + npc.x * 0.01) * 1.5;
    const isNear = Math.hypot(player.body.x - npc.x, player.body.y - npc.y) <= 78;

    ctx.save();
    ctx.translate(npc.x, npc.y);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Robe / Body
    ctx.fillStyle = npc.color;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-13, -34 + bob, 26, 30, 7);
    ctx.fill();
    ctx.stroke();

    // Head
    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.arc(0, -45 + bob, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hat
    ctx.fillStyle = npc.hatColor;
    ctx.beginPath();
    ctx.arc(0, -51 + bob, 14, Math.PI, 0);
    ctx.fill();
    ctx.stroke();

    // Eyes
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-4, -44 + bob, 2, 0, Math.PI * 2);
    ctx.arc(4, -44 + bob, 2, 0, Math.PI * 2);
    ctx.fill();

    // Quest or Shop marker overhead
    const marker = npc.role === 'quest' ? quests.getNpcQuestMarker(npc.id, player) : null;
    const bounce = Math.sin(this.time * 6) * 3;
    if (marker === 'ready' || marker === 'available') {
      ctx.fillStyle = marker === 'ready' ? '#22c55e' : '#facc15';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -76 + bounce, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.font = '900 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(marker === 'ready' ? '?' : '!', 0, -71 + bounce);
    } else if (npc.role === 'shop') {
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-22, -84 + bounce * 0.5, 44, 16, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SHOP', 0, -73 + bounce * 0.5);
    }

    // Interact prompt when player is nearby
    if (isNear) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.beginPath();
      ctx.roundRect(-42, -108, 84, 18, 6);
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 10px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('[E / ↑] Talk', 0, -96);
    }

    // Nameplate
    ctx.font = 'bold 11px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    const label = `${npc.name}`;
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
    ctx.fillRect(-tw / 2 - 5, 6, tw + 10, 15);
    ctx.fillStyle = '#fde047';
    ctx.fillText(label, 0, 17);

    ctx.restore();
  }

  private drawLootDrop(ctx: CanvasRenderingContext2D, drop: LootDrop): void {
    const x = drop.body.x;
    const y = drop.getVisualY();

    ctx.save();
    if (drop.item.id === 'meso') {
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
      ctx.fillStyle = drop.item.color;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(x, y - 8, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(x - 3, y - 19, 6, 4);
    } else if (drop.item.type === 'equip') {
      // Glowing equipment drop box
      ctx.fillStyle = drop.item.color;
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x - 9, y - 18, 18, 16, 4);
      ctx.fill();
      ctx.stroke();
    } else {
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

    // Boss slam warning telegraph on ground
    if (mob.state === 'SLAM' && mob.slamTelegraph > 0 && mob.data.slamRadius) {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 28);
      ctx.fillStyle = `rgba(239, 68, 68, ${0.18 + pulse * 0.22})`;
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, mob.data.slamRadius, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.45, mob.data.isBoss ? 9 : 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = mob.data.outlineColor;
    ctx.lineWidth = mob.data.isBoss ? 3.5 : 2.4;

    if (mob.data.id === 'green_slime') {
      ctx.fillStyle = mob.isFlashing ? '#ffffff' : mob.data.color;
      ctx.beginPath();
      ctx.ellipse(0, -h * 0.45 - bounce, w * 0.5, h * 0.48 + bounce * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -h - bounce - 2, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (mob.data.id === 'orange_mushroom' || mob.data.id === 'horny_mushroom' || mob.data.id === 'mushmom') {
      // Classic Maple Mushroom stem + dome cap!
      ctx.fillStyle = mob.isFlashing ? '#ffffff' : '#fef3c7';
      ctx.beginPath();
      ctx.roundRect(-w * 0.34, -h * 0.48 - bounce, w * 0.68, h * 0.48, 8);
      ctx.fill();
      ctx.stroke();

      // Cap
      ctx.fillStyle = mob.isFlashing ? '#ffffff' : mob.data.color;
      ctx.beginPath();
      ctx.ellipse(0, -h * 0.58 - bounce, w * 0.54, h * 0.4, 0, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Spots on cap
      ctx.fillStyle = mob.data.id === 'horny_mushroom' ? '#44403c' : '#fed7aa';
      ctx.beginPath();
      ctx.arc(-w * 0.2, -h * 0.74 - bounce, w * 0.08, 0, Math.PI * 2);
      ctx.arc(w * 0.18, -h * 0.72 - bounce, w * 0.09, 0, Math.PI * 2);
      ctx.fill();

      // Boss crown for Mushmom
      if (mob.data.isBoss) {
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#713f12';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-18, -h * 0.96 - bounce);
        ctx.lineTo(-12, -h * 1.16 - bounce);
        ctx.lineTo(0, -h * 1.02 - bounce);
        ctx.lineTo(12, -h * 1.16 - bounce);
        ctx.lineTo(18, -h * 0.96 - bounce);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (mob.data.id === 'stump') {
      // Wooden Stump body
      ctx.fillStyle = mob.isFlashing ? '#ffffff' : mob.data.color;
      ctx.beginPath();
      ctx.roundRect(-w * 0.44, -h * 0.88 - bounce * 0.5, w * 0.88, h * 0.88, 6);
      ctx.fill();
      ctx.stroke();

      // Leaf sprout on top
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.ellipse(6, -h - bounce * 0.5, 9, 5, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Blue Snail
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

    // Eyes
    const eyeX = mob.body.facing * (mob.data.isBoss ? 12 : 6);
    const eyeY = -h * (mob.data.id === 'mushmom' || mob.data.id === 'orange_mushroom' || mob.data.id === 'horny_mushroom' ? 0.3 : 0.5) - bounce;
    ctx.fillStyle = '#0f172a';
    const eyeR = mob.data.isBoss ? 4.2 : 2.3;
    ctx.beginPath();
    ctx.arc(eyeX - (mob.data.isBoss ? 9 : 4), eyeY, eyeR, 0, Math.PI * 2);
    ctx.arc(eyeX + (mob.data.isBoss ? 9 : 4), eyeY, eyeR, 0, Math.PI * 2);
    ctx.fill();

    // HP bar above damaged or aggro non-boss mob
    if (!mob.data.isBoss && (mob.hp < mob.data.maxHp || mob.state === 'AGGRO')) {
      const barW = 44;
      const barH = 5;
      const ratio = mob.hp / mob.data.maxHp;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-barW / 2 - 1, -h - 18, barW + 2, barH + 2);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(-barW / 2, -h - 17, barW * ratio, barH);
    }

    // Classic nameplate underneath
    ctx.font = mob.data.isBoss ? 'bold 12px "Segoe UI", sans-serif' : 'bold 10px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    const tag = mob.data.isBoss
      ? `★ BOSS Lv.${mob.data.level} ${mob.data.name}`
      : `Lv.${mob.data.level} ${mob.data.name}`;
    const tw = ctx.measureText(tag).width;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(-tw / 2 - 5, 6, tw + 10, 15);
    ctx.fillStyle = mob.data.isBoss ? '#fde047' : '#f8fafc';
    ctx.fillText(tag, 0, 17);

    ctx.restore();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, player: Player, db: GameDatabase): void {
    const x = player.body.x;
    const y = player.body.y;

    // Level-Up golden pillar VFX
    if (player.levelUpVfxTimer > 0) {
      const alpha = Math.min(1, player.levelUpVfxTimer / 1.2);
      const beamGrad = ctx.createLinearGradient(x, y - 260, x, y);
      beamGrad.addColorStop(0, 'rgba(253, 224, 71, 0)');
      beamGrad.addColorStop(0.5, `rgba(253, 224, 71, ${0.42 * alpha})`);
      beamGrad.addColorStop(1, `rgba(250, 204, 21, ${0.75 * alpha})`);
      ctx.fillStyle = beamGrad;
      ctx.fillRect(x - 36, y - 260, 72, 260);
    }

    // Iron Body golden shield aura
    if (player.buffs.has('iron_body') && player.isAlive) {
      const pulse = 0.85 + Math.sin(this.time * 6) * 0.15;
      ctx.save();
      ctx.strokeStyle = `rgba(251, 191, 36, ${0.55 * pulse})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(x, y - 28, 22 * pulse, 32 * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Blink during invulnerability frames
    if (player.invulnTimer > 0 && Math.floor(player.invulnTimer * 16) % 2 === 0) {
      ctx.save();
      ctx.globalAlpha = 0.4;
      this.drawPlayerSprite(ctx, player, db);
      ctx.restore();
    } else {
      this.drawPlayerSprite(ctx, player, db);
    }

    // Attack / Skill VFX
    if (player.activeAttack) {
      const atk = player.activeAttack;
      const progress = Math.min(1, atk.elapsedMs / atk.skill.castDurationMs);
      const hb = atk.hitbox;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - progress * 0.82);

      const cx = hb.x + hb.width * 0.5;
      const cy = hb.y + hb.height * 0.5;

      if (atk.skill.kind === 'aoe') {
        // Slash Blast 360 whirlwind ring
        ctx.strokeStyle = atk.skill.vfxColor;
        ctx.lineWidth = 10 * (1 - progress * 0.5);
        ctx.beginPath();
        ctx.ellipse(cx, cy, hb.width * 0.48 * (0.65 + progress * 0.35), hb.height * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (atk.skill.kind === 'dash') {
        // Warrior Rush piercing trail
        ctx.strokeStyle = atk.skill.vfxColor;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(x - player.body.facing * 55, y - 34);
        ctx.lineTo(x + player.body.facing * 45, y - 34);
        ctx.moveTo(x - player.body.facing * 42, y - 20);
        ctx.lineTo(x + player.body.facing * 52, y - 20);
        ctx.stroke();
      } else if (atk.skill.kind === 'buff') {
        ctx.strokeStyle = atk.skill.vfxColor;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(x, y - 28, 22 + progress * 28, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.beginPath();
        if (player.body.facing === 1) {
          ctx.arc(cx - hb.width * 0.25, cy, hb.height * 0.62, -Math.PI * 0.45, Math.PI * 0.42);
        } else {
          ctx.arc(cx + hb.width * 0.25, cy, hb.height * 0.62, Math.PI * 0.58, Math.PI * 1.45);
        }
        ctx.lineWidth = atk.skill.id === 'power_strike' ? 14 : 7;
        ctx.strokeStyle = atk.skill.vfxColor;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawPlayerSprite(ctx: CanvasRenderingContext2D, player: Player, db: GameDatabase): void {
    const x = player.body.x;
    const y = player.body.y;
    const isProne = player.state === 'PRONE';
    const isDead = player.state === 'DEAD';
    const h = isProne ? PRONE_HEIGHT : STAND_HEIGHT;

    const armorItem = player.equipment.armor ? db.items[player.equipment.armor] : null;
    const hatItem = player.equipment.hat ? db.items[player.equipment.hat] : null;
    const weaponItem = player.equipment.weapon ? db.items[player.equipment.weapon] : null;

    const tunicColor = armorItem?.color ?? '#3b82f6';
    const hatColor = hatItem?.color ?? null;
    const weaponColor = weaponItem?.color ?? '#d97706';

    ctx.save();
    ctx.translate(x, y);

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isDead) {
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
      ctx.fillStyle = tunicColor;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-20, -16, 40, 14, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fed7aa';
      ctx.beginPath();
      ctx.arc(player.body.facing * 14, -18, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Torso
      ctx.fillStyle = tunicColor;
      ctx.strokeStyle = '#0f172a';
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

      // Head
      ctx.fillStyle = '#fed7aa';
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -42 - walkBob, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Equipped Hat / Headband
      if (hatColor) {
        if (player.equipment.hat === 'mushroom_cap') {
          ctx.fillStyle = hatColor;
          ctx.beginPath();
          ctx.ellipse(0, -52 - walkBob, 16, 10, 0, Math.PI, 0);
          ctx.fill();
          ctx.stroke();
        } else if (player.equipment.hat === 'bronze_helm') {
          ctx.fillStyle = hatColor;
          ctx.beginPath();
          ctx.arc(0, -46 - walkBob, 14, Math.PI, 0);
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = hatColor;
          ctx.fillRect(-13, -50 - walkBob, 26, 5);
        }
      }

      // Eyes
      if (player.state !== 'CLIMB') {
        const ex = player.body.facing * 4;
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(ex - 3, -41 - walkBob, 2, 0, Math.PI * 2);
        ctx.arc(ex + 3, -41 - walkBob, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Equipped Weapon
      if (weaponItem) {
        const isGreat = player.equipment.weapon === 'steel_claymore' || player.equipment.weapon === 'maple_sword';
        const bladeLen = isGreat ? 30 : 24;
        const swingAngle =
          player.state === 'ATTACK'
            ? player.body.facing * 1.2
            : player.body.facing * -0.35;
        ctx.save();
        ctx.translate(player.body.facing * 10, -22 - walkBob);
        ctx.rotate(swingAngle);
        ctx.fillStyle = weaponColor;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.6;
        ctx.fillRect(-3, -bladeLen, isGreat ? 7 : 6, bladeLen);
        ctx.strokeRect(-3, -bladeLen, isGreat ? 7 : 6, bladeLen);
        ctx.fillStyle = '#92400e';
        ctx.fillRect(-6, -4, 13, 4);
        ctx.restore();
      }
    }

    // Player name tag
    ctx.font = 'bold 11px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    const tw = ctx.measureText(player.name).width;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(-tw / 2 - 5, 7, tw + 10, 15);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(player.name, 0, 18);

    void h;
    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
    ctx.save();
    for (const p of particles) {
      const progress = p.age / p.duration;
      const alpha = Math.max(0, 1 - progress);
      ctx.globalAlpha = alpha;
      if (p.kind === 'ring') {
        const radius = (p.maxRadius ?? 80) * progress;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.5, p.size * (1 - progress));
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, radius, Math.min(28, radius * 0.25), 0, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 - progress * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }
    }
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
