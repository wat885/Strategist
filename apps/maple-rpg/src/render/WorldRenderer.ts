import type { Camera } from '../engine/Camera';
import type { GameDatabase, NpcData } from '../engine/types';
import type { FloatingTextItem } from '../entities/FloatingText';
import type { LootDrop } from '../entities/LootDrop';
import type { Mob } from '../entities/Mob';
import type { Particle } from '../entities/ParticleSystem';
import type { Pet } from '../entities/Pet';
import type { Player } from '../entities/Player';
import type { Projectile } from '../entities/Projectile';
import type { TreasureChest } from '../entities/TreasureChest';
import type { FootholdMap } from '../physics/FootholdMap';
import type { QuestSystem } from '../systems/QuestSystem';
import {
  drawMapleBackdrop,
  drawMapleFootholds,
  drawMapleLadders,
  drawMapleMapProps,
  drawMaplePortals,
} from './EnvironmentArt';
import { getItemIconCanvas } from './ItemIconRenderer';
import { drawMapleChest, drawMapleMob, drawMapleNpc, drawMaplePet, drawMaplePlayer } from './SpriteArt';
import { drawMapleFloatingTexts, drawMapleProjectiles, drawMapleSkillVfx } from './VfxArt';

interface PlayerAfterimage {
  x: number;
  y: number;
  facing: 1 | -1;
  color: string;
  age: number;
  duration: number;
}

export class WorldRenderer {
  private time = 0;
  private afterimages: PlayerAfterimage[] = [];
  private afterimageSpawnCooldown = 0;

  public render(
    ctx: CanvasRenderingContext2D,
    camera: Camera,
    map: FootholdMap,
    player: Player,
    pet: Pet,
    mobs: Mob[],
    npcs: NpcData[],
    chests: TreasureChest[],
    lootDrops: LootDrop[],
    projectiles: Projectile[],
    particles: Particle[],
    floatingTexts: FloatingTextItem[],
    db: GameDatabase,
    quests: QuestSystem,
    dt: number
  ): void {
    this.time += dt;
    const w = camera.viewportWidth;
    const h = camera.viewportHeight;

    // 1. 5-layer Painted MapleStory Parallax Backdrop
    drawMapleBackdrop(ctx, camera, map.mapData.theme, w, h, this.time);

    ctx.save();
    ctx.translate(
      -Math.round(camera.x + camera.shakeOffsetX),
      -Math.round(camera.y + camera.shakeOffsetY)
    );

    // 2. Background Map Props (Mushroom Houses, Fences, Lamps, Braziers)
    drawMapleMapProps(ctx, map, this.time);

    // 3. Organic Layered Footholds (Scalloped Grass, Soil, Wooden Scaffolds)
    drawMapleFootholds(ctx, map);

    // 4. Braided Ropes & Shaded Ladders
    drawMapleLadders(ctx, map);

    // 5. Swirling Radiant Portals
    drawMaplePortals(ctx, map, this.time);

    // 6. Chibi NPCs & Treasure Chests
    for (const npc of npcs) {
      drawMapleNpc(ctx, npc, player, quests, this.time);
    }
    for (const chest of chests) {
      drawMapleChest(ctx, chest, player, this.time);
    }

    // 7. Crisp Item-Icon Loot Drops
    for (const drop of lootDrops) {
      this.drawLootDrop(ctx, drop);
    }

    // 8. Cel-Shaded Expressive Monsters (including dying fade-out!)
    for (const mob of mobs) {
      if (mob.isVisible) {
        drawMapleMob(ctx, mob, this.time);
      }
    }

    // 9. Pet Companion, Motion Afterimages, Shadow Partner Clone & Chibi Layered Player Rig
    drawMaplePet(ctx, pet, this.time);

    // Update & spawn translucent afterimage trails during Dash / Flash Jump / Teleport / High-speed bursts
    this.afterimageSpawnCooldown = Math.max(0, this.afterimageSpawnCooldown - dt);
    const atkKind = player.activeAttack?.skill.kind;
    const isMobilityBurst =
      player.isAlive &&
      (atkKind === 'dash' ||
        atkKind === 'flash_jump' ||
        atkKind === 'teleport' ||
        Math.abs(player.body.vx) > 295);
    if (isMobilityBurst && this.afterimageSpawnCooldown <= 0) {
      this.afterimages.push({
        x: player.body.x,
        y: player.body.y,
        facing: player.body.facing,
        color: player.activeAttack?.skill.vfxColor ?? '#38bdf8',
        age: 0,
        duration: 0.24,
      });
      if (this.afterimages.length > 6) this.afterimages.shift();
      this.afterimageSpawnCooldown = 0.045;
    }
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const ghost = this.afterimages[i];
      ghost.age += dt;
      if (ghost.age >= ghost.duration) {
        this.afterimages.splice(i, 1);
        continue;
      }
      const alpha = (1 - ghost.age / ghost.duration) * 0.36;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(ghost.x, ghost.y);
      ctx.scale(ghost.facing, 1);
      // Translucent Chibi motion silhouette
      ctx.fillStyle = ghost.color;
      ctx.beginPath();
      ctx.arc(0, -44, 15, 0, Math.PI * 2);
      ctx.roundRect(-11, -30, 22, 22, 7);
      ctx.fill();
      ctx.restore();
    }

    if (player.isAlive && player.buffs.has('shadow_partner')) {
      ctx.save();
      ctx.globalAlpha = 0.42;
      ctx.translate(-player.body.facing * 24, -4 + Math.sin(this.time * 6) * 3);
      ctx.filter = 'hue-rotate(240deg) saturate(2.5) brightness(0.65)';
      drawMaplePlayer(ctx, player, db, this.time);
      ctx.restore();
    }
    if (player.invulnTimer > 0 && Math.floor(player.invulnTimer * 16) % 2 === 0) {
      ctx.save();
      ctx.globalAlpha = 0.45;
      drawMaplePlayer(ctx, player, db, this.time);
      ctx.restore();
    } else {
      drawMaplePlayer(ctx, player, db, this.time);
    }
    drawMapleSkillVfx(ctx, player, this.time);

    // 10. Ranged Projectiles (Arrows, Bolts, Magic, Throwing Stars)
    drawMapleProjectiles(ctx, projectiles);

    // 11. Particles
    this.drawParticles(ctx, particles);

    // 11. Staggered MapleStory Damage Numbers & Popups
    drawMapleFloatingTexts(ctx, floatingTexts);

    ctx.restore();

    // 12. Screen-space Impact Flash on 4th-Job Ultimates!
    if (
      player.activeAttack &&
      (player.activeAttack.skill.hotkey === 'G' || player.activeAttack.skill.id.startsWith('ult_')) &&
      player.activeAttack.elapsedMs < 140
    ) {
      const flashAlpha = (1 - player.activeAttack.elapsedMs / 140) * 0.28;
      ctx.save();
      ctx.fillStyle = player.activeAttack.skill.vfxColor;
      ctx.globalAlpha = flashAlpha;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  private drawLootDrop(ctx: CanvasRenderingContext2D, drop: LootDrop): void {
    const x = drop.body.x;
    const y = drop.getVisualY();

    ctx.save();
    // Subtle ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.ellipse(x, drop.body.y + 1, 10, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (drop.item.id === 'meso') {
      const scaleX = Math.max(0.25, Math.abs(Math.cos(drop.age * 5.5)));
      ctx.translate(x, y - 11);
      ctx.scale(scaleX, 1);
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#92400e';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('M', 0, 3.5);
    } else {
      const icon = getItemIconCanvas(drop.item);
      if (drop.item.type === 'equip') {
        // Golden sparkle halo for rare equip drops
        const glow = 0.6 + Math.sin(this.time * 7) * 0.3;
        ctx.fillStyle = `rgba(250, 204, 21, ${0.35 * glow})`;
        ctx.beginPath();
        ctx.arc(x, y - 13, 16, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.drawImage(icon, x - 14, y - 26, 28, 28);
    }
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
}
