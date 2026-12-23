import type { FloatingTextItem } from '../entities/FloatingText';
import type { Player } from '../entities/Player';
import type { Projectile } from '../entities/Projectile';

export function drawMapleProjectiles(
  ctx: CanvasRenderingContext2D,
  projectiles: Projectile[]
): void {
  for (const p of projectiles) {
    if (!p.alive) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (p.style === 'star' || p.style === 'shuriken') {
      const r = p.style === 'shuriken' ? 17 : 8.5;
      ctx.rotate(p.age * 24 * p.facing);
      ctx.fillStyle = p.style === 'shuriken' ? '#e879f9' : '#e2e8f0';
      ctx.strokeStyle = p.style === 'shuriken' ? '#581c87' : '#312e81';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const rad = i % 2 === 0 ? r : r * 0.36;
        const a = (i * Math.PI) / 4;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.style === 'bullet' || p.style === 'cannon') {
      ctx.scale(p.facing, 1);
      const isCannon = p.style === 'cannon';
      ctx.fillStyle = isCannon ? '#1e293b' : '#facc15';
      ctx.strokeStyle = isCannon ? '#38bdf8' : '#78350f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, isCannon ? 10 : 7, isCannon ? 8 : 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (p.style === 'fireball' || p.style === 'energy' || p.style === 'ice' || p.style === 'holy') {
      ctx.scale(p.facing, 1);
      // Glowing magic trail
      const trail = ctx.createLinearGradient(-28, 0, 12, 0);
      trail.addColorStop(0, 'rgba(255,255,255,0)');
      trail.addColorStop(1, p.color);
      ctx.fillStyle = trail;
      ctx.beginPath();
      ctx.ellipse(-8, 0, 20, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Magic core
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(6, 0, p.style === 'fireball' ? 8 : 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Arrow / Crossbow Bolt
      ctx.scale(p.facing, 1);
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = p.style === 'bolt' ? 3.5 : 2.5;
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(12, 0);
      ctx.stroke();

      // Tip
      ctx.fillStyle = p.color;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(8, -4.5);
      ctx.lineTo(8, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Feather fletching
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(-18, -4);
      ctx.moveTo(-14, 0);
      ctx.lineTo(-18, 4);
      ctx.stroke();
    }

    ctx.restore();
  }
}

export function drawMapleSkillVfx(
  ctx: CanvasRenderingContext2D,
  player: Player,
  time: number
): void {
  const x = player.body.x;
  const y = player.body.y;

  // 1. Classic Giant Golden LEVEL UP! Beam & Banner
  if (player.levelUpVfxTimer > 0) {
    const alpha = Math.min(1, player.levelUpVfxTimer / 1.1);
    const rise = (2.0 - player.levelUpVfxTimer) * 24;
    ctx.save();
    ctx.globalAlpha = alpha;

    // Golden pillar of light
    const beamGrad = ctx.createLinearGradient(x, y - 300, x, y);
    beamGrad.addColorStop(0, 'rgba(253, 224, 71, 0)');
    beamGrad.addColorStop(0.45, 'rgba(253, 224, 71, 0.45)');
    beamGrad.addColorStop(1, 'rgba(250, 204, 21, 0.85)');
    ctx.fillStyle = beamGrad;
    ctx.fillRect(x - 42, y - 300, 84, 300);

    // Ascending twin spiral ribbons
    ctx.strokeStyle = '#fef9c3';
    ctx.lineWidth = 3.5;
    for (let s = 0; s < 2; s++) {
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const ry = y - i * 10;
        const rx = x + Math.sin(i * 0.45 + time * 10 + s * Math.PI) * 34;
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.stroke();
    }

    // Classic golden LEVEL UP! emblem
    ctx.font = '900 28px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#713f12';
    ctx.strokeText('LEVEL UP!', x, y - 110 - rise * 0.35);
    const txtGrad = ctx.createLinearGradient(0, y - 135, 0, y - 105);
    txtGrad.addColorStop(0, '#fef9c3');
    txtGrad.addColorStop(0.5, '#facc15');
    txtGrad.addColorStop(1, '#ea580c');
    ctx.fillStyle = txtGrad;
    ctx.fillText('LEVEL UP!', x, y - 110 - rise * 0.35);
    ctx.restore();
  }

  // 2. Iron Body Active Buff Shield Emblem & Golden Sheen
  if (player.buffs.has('iron_body') && player.isAlive) {
    const pulse = 0.88 + Math.sin(time * 6) * 0.12;
    ctx.save();
    ctx.strokeStyle = `rgba(251, 191, 36, ${0.55 * pulse})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(x, y - 28, 22 * pulse, 33 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Small floating golden shield crest over shoulder
    const sy = y - 74 + Math.sin(time * 5) * 3;
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - 7, sy - 6);
    ctx.lineTo(x + 7, sy - 6);
    ctx.lineTo(x + 6, sy + 2);
    ctx.lineTo(x, sy + 7);
    ctx.lineTo(x - 6, sy + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 2b. 3rd/4th Job Mastery Orbiting Orbs (iconic Crusader/Hero/Endgame aura!)
  if (player.jobTier >= 3 && player.isAlive) {
    const orbCount = player.jobTier === 4 ? 5 : 3;
    const orbColor = player.jobTier === 4 ? '#facc15' : '#ef4444';
    ctx.save();
    for (let i = 0; i < orbCount; i++) {
      const a = time * 3.4 + (i * Math.PI * 2) / orbCount;
      const ox = x + Math.cos(a) * 28;
      const oy = y - 34 + Math.sin(a) * 10;
      ctx.fillStyle = orbColor;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(ox, oy, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Active Skill VFX
  if (!player.activeAttack) return;
  const atk = player.activeAttack;
  const progress = Math.min(1, atk.elapsedMs / atk.skill.castDurationMs);
  const hb = atk.hitbox;
  const cx = hb.x + hb.width * 0.5;
  const cy = hb.y + hb.height * 0.5;

  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - progress * 0.82);

  // Kinetic Starburst Impact Ring for 4th-Job Ultimates (hotkey 'G' / 'ult_*')
  if ((atk.skill.hotkey === 'G' || atk.skill.id.startsWith('ult_')) && progress < 0.42) {
    const burst = progress / 0.42;
    ctx.save();
    ctx.globalAlpha = (1 - burst) * 0.85;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4 * (1 - burst);
    const rays = 12;
    for (let i = 0; i < rays; i++) {
      const a = (i * Math.PI * 2) / rays + burst * 0.25;
      const rIn = 18 + burst * 28;
      const rOut = 58 + burst * 120;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * rIn, y - 30 + Math.sin(a) * rIn);
      ctx.lineTo(x + Math.cos(a) * rOut, y - 30 + Math.sin(a) * rOut);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (atk.skill.id === 'ult_brandish' || atk.skill.id === 'ult_dragon_strike' || atk.skill.id === 'dragon_roar') {
    // Colossal Golden/Crimson Ultimate Shockwave!
    const rX = hb.width * 0.5 * (0.55 + progress * 0.45);
    const rY = hb.height * 0.46;
    ctx.strokeStyle = atk.skill.vfxColor;
    ctx.lineWidth = 18 * (1 - progress * 0.45);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rX, rY, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x - 160, y - 110);
    ctx.lineTo(x + 160, y + 10);
    ctx.moveTo(x + 160, y - 110);
    ctx.lineTo(x - 160, y + 10);
    ctx.stroke();
  } else if (atk.skill.id === 'ult_arrow_rain' || atk.skill.id === 'ult_battleship' || atk.skill.id === 'blizzard_storm') {
    // Sky-falling storm of arrows / cannonballs / ice shards!
    ctx.strokeStyle = atk.skill.vfxColor;
    ctx.lineWidth = atk.skill.id === 'ult_battleship' ? 7 : 4;
    for (let i = 0; i < 12; i++) {
      const ax = x - 220 + i * 40;
      const ay = y - 190 + progress * 170 + (i % 3) * 18;
      ctx.beginPath();
      ctx.moveTo(ax - 12, ay - 26);
      ctx.lineTo(ax, ay);
      ctx.stroke();
    }
  } else if (atk.skill.id === 'ult_heavens_hammer') {
    // Colossal Golden Heaven's Hammer dropping from the sky!
    const hy = y - 220 + Math.min(1, progress * 1.45) * 185;
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(x - 64, hy - 54, 128, 64, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#92400e';
    ctx.fillRect(x - 10, hy - 140, 20, 88);
    ctx.strokeRect(x - 10, hy - 140, 20, 88);
    if (progress > 0.5) {
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 5 * (1 - progress);
      ctx.beginPath();
      ctx.ellipse(x, y - 4, 240 * progress, 36 * progress, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (atk.skill.id === 'ult_genesis') {
    // Radiant Bishop Genesis Golden Light Pillars across the map!
    for (const dx of [-220, -110, 0, 110, 220]) {
      const gx = x + dx;
      const gGrad = ctx.createLinearGradient(gx - 28, y - 240, gx + 28, y);
      gGrad.addColorStop(0, 'rgba(254, 249, 195, 0)');
      gGrad.addColorStop(0.5, `rgba(254, 240, 138, ${0.85 * (1 - progress * 0.45)})`);
      gGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = gGrad;
      ctx.fillRect(gx - 28, y - 240, 56, 240);
    }
  } else if (atk.skill.id === 'ult_blizzard') {
    // Map-wide I/L Arch Mage Blizzard ice shards & snowstorm!
    for (let i = 0; i < 16; i++) {
      const bx = x - 260 + i * 35;
      const by = y - 210 + progress * 200 + (i % 3) * 20;
      ctx.fillStyle = '#bae6fd';
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx, by + 22);
      ctx.lineTo(bx - 10, by - 14);
      ctx.lineTo(bx + 10, by - 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (atk.skill.id === 'ult_boomerang_step' || atk.skill.id === 'band_of_thieves') {
    // High-speed Shadower / Chief Bandit pink-purple shadow slashes!
    ctx.strokeStyle = atk.skill.vfxColor;
    ctx.lineWidth = 6 * (1 - progress * 0.4);
    for (let i = -2; i <= 2; i++) {
      const sx = x + i * 48;
      ctx.beginPath();
      ctx.moveTo(sx - 34, y - 62);
      ctx.lineTo(sx + 34, y - 10);
      ctx.moveTo(sx + 34, y - 62);
      ctx.lineTo(sx - 34, y - 10);
      ctx.stroke();
    }
  } else if (atk.skill.id === 'ult_meteor' || atk.skill.id === 'fp_explosion') {
    // Giant Arcane Meteors crashing down!
    for (const dx of [-180, -60, 60, 180]) {
      const mx = x + dx;
      const my = y - 210 + progress * 195;
      const grad = ctx.createRadialGradient(mx, my, 4, mx, my, 36);
      grad.addColorStop(0, '#fef9c3');
      grad.addColorStop(0.5, '#f97316');
      grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(mx, my, 36, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (atk.skill.id === 'ult_shadow_storm') {
    // Whirling vortex of 10 glowing shurikens!
    for (let i = 0; i < 10; i++) {
      const a = progress * 9 + (i * Math.PI * 2) / 10;
      const sx = x + Math.cos(a) * (60 + progress * 140);
      const sy = y - 34 + Math.sin(a) * 48;
      ctx.fillStyle = '#e879f9';
      ctx.beginPath();
      ctx.arc(sx, sy, 9, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (atk.skill.id === 'thunder_bolt') {
    // Cracking sky-to-ground MapleStory Thunder Bolts!
    for (const dx of [-88, -32, 32, 88]) {
      const bx = x + dx;
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = 7 * (1 - progress * 0.5);
      ctx.beginPath();
      ctx.moveTo(bx, y - 160);
      ctx.lineTo(bx - 12, y - 110);
      ctx.lineTo(bx + 10, y - 62);
      ctx.lineTo(bx - 6, y - 4);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  } else if (atk.skill.id === 'poison_breath') {
    // Bubbling emerald Poison Mist clouds
    for (let i = 0; i < 6; i++) {
      const px = cx + (i - 2.5) * 38;
      const py = cy + Math.sin(i * 1.7 + progress * 5) * 14 - progress * 16;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(74, 222, 128, 0.55)' : 'rgba(134, 239, 172, 0.45)';
      ctx.beginPath();
      ctx.arc(px, py, 24 + progress * 16, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (atk.skill.id === 'cleric_heal') {
    // Radiant golden holy light pillars & floating crosses
    const grad = ctx.createRadialGradient(x, y - 30, 8, x, y - 30, 110);
    grad.addColorStop(0, 'rgba(254, 249, 195, 0.78)');
    grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y - 30, 110 * (0.65 + progress * 0.35), 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 4;
    for (const dx of [-58, 0, 58]) {
      const cyCross = y - 44 - progress * 34;
      ctx.beginPath();
      ctx.moveTo(x + dx, cyCross - 10);
      ctx.lineTo(x + dx, cyCross + 10);
      ctx.moveTo(x + dx - 8, cyCross);
      ctx.lineTo(x + dx + 8, cyCross);
      ctx.stroke();
    }
  } else if (atk.skill.id === 'savage_blow' || atk.skill.id === 'double_stab') {
    // Rapid crisscross Bandit dagger slashes!
    ctx.strokeStyle = atk.skill.vfxColor;
    ctx.lineWidth = 4.5;
    const slashes = atk.skill.id === 'savage_blow' ? 4 : 2;
    for (let i = 0; i < slashes; i++) {
      const sx = cx + (i - (slashes - 1) / 2) * 14 * player.body.facing;
      const dir = i % 2 === 0 ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(sx - 24, cy - 22 * dir);
      ctx.lineTo(sx + 24, cy + 22 * dir);
      ctx.stroke();
    }
  } else if (atk.skill.kind === 'aoe' || atk.skill.kind === 'heal') {
    // AoE radial burst ring (Slash Blast, Flame Charge, Dragon Fury)
    const rX = hb.width * 0.48 * (0.65 + progress * 0.35);
    const rY = hb.height * 0.42;
    ctx.strokeStyle = atk.skill.vfxColor;
    ctx.lineWidth = 12 * (1 - progress * 0.5);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rX, rY, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 4 * (1 - progress * 0.5);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rX * 0.86, rY * 0.82, 0, progress * 4, progress * 4 + Math.PI * 1.45);
    ctx.stroke();
  } else if (atk.skill.kind === 'projectile') {
    // Subtle muzzle flash on ranged cast
    ctx.fillStyle = atk.skill.vfxColor;
    ctx.beginPath();
    ctx.arc(x + player.body.facing * 20, y - 30, 12 * (1 - progress), 0, Math.PI * 2);
    ctx.fill();
  } else if (atk.skill.kind === 'dash' || atk.skill.kind === 'flash_jump' || atk.skill.kind === 'teleport') {
    // Warrior Rush: 3 translucent violet-cyan afterimage silhouettes + speed lines
    for (let i = 1; i <= 3; i++) {
      ctx.globalAlpha = Math.max(0, (0.42 - i * 0.1) * (1 - progress * 0.6));
      ctx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#a855f7';
      ctx.beginPath();
      ctx.roundRect(x - player.body.facing * i * 24 - 11, y - 52, 22, 48, 8);
      ctx.fill();
    }
    ctx.globalAlpha = Math.max(0, 0.9 - progress * 0.7);
    ctx.strokeStyle = '#e9d5ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - player.body.facing * 72, y - 34);
    ctx.lineTo(x + player.body.facing * 42, y - 34);
    ctx.moveTo(x - player.body.facing * 56, y - 18);
    ctx.lineTo(x + player.body.facing * 50, y - 18);
    ctx.stroke();
  } else if (atk.skill.kind === 'buff') {
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y - 28, 22 + progress * 34, 0, Math.PI * 2);
    ctx.stroke();
  } else if (atk.skill.id === 'power_strike') {
    // Power Strike: Glowing blue-white twin crescent + star bursts
    const startA = player.body.facing === 1 ? -Math.PI * 0.52 : Math.PI * 0.52;
    const endA = player.body.facing === 1 ? Math.PI * 0.48 : Math.PI * 1.52;
    const ax = player.body.facing === 1 ? cx - hb.width * 0.25 : cx + hb.width * 0.25;

    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 20 * (1 - progress * 0.45);
    ctx.beginPath();
    ctx.arc(ax, cy, hb.height * 0.65, startA, endA);
    ctx.stroke();

    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 11 * (1 - progress * 0.45);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.stroke();
  } else {
    // Basic Swing: Clean golden-white blade smear
    const startA = player.body.facing === 1 ? -Math.PI * 0.45 : Math.PI * 0.55;
    const endA = player.body.facing === 1 ? Math.PI * 0.42 : Math.PI * 1.45;
    const ax = player.body.facing === 1 ? cx - hb.width * 0.24 : cx + hb.width * 0.24;

    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 9 * (1 - progress * 0.5);
    ctx.beginPath();
    ctx.arc(ax, cy, hb.height * 0.58, startA, endA);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  ctx.restore();
}

export function drawMapleFloatingTexts(
  ctx: CanvasRenderingContext2D,
  items: FloatingTextItem[]
): void {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  for (const item of items) {
    const progress = item.age / item.duration;
    const alpha = progress < 0.7 ? 1 : Math.max(0, 1 - (progress - 0.7) / 0.3);
    // Snappy pop-in scale on first 80ms
    const popScale = progress < 0.1 ? 0.75 + (progress / 0.1) * 0.35 : 1.0;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(item.x, item.y);
    ctx.scale(popScale, popScale);

    if (item.style === 'damage' || item.style === 'crit' || item.style === 'player_hit') {
      const isCrit = item.style === 'crit';
      const isPlayerHit = item.style === 'player_hit';
      const cleanText = item.text.replace('!', '');
      const fontSize = isCrit ? 30 : isPlayerHit ? 22 : 24;
      ctx.font = `900 ${fontSize}px "Trebuchet MS", "Arial Black", sans-serif`;

      // Red-gold Maple Critical Hit Starburst behind numbers!
      if (isCrit) {
        drawCritStarburst(ctx, -cleanText.length * 7 - 6, -10, 18);
      }

      // Draw each character with classic MapleStory vertical stagger!
      const chars = Array.from(cleanText);
      const spacing = fontSize * 0.64;
      const startX = -((chars.length - 1) * spacing) / 2;

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (let i = 0; i < chars.length; i++) {
        const ch = chars[i];
        const cx = startX + i * spacing;
        const cy = (i % 2 === 0 ? -2.8 : 2.8);

        // Outer thick dark outline
        ctx.lineWidth = isCrit ? 6.5 : 5.5;
        ctx.strokeStyle = isPlayerHit ? '#3b0764' : isCrit ? '#7f1d1d' : '#5c2208';
        ctx.strokeText(ch, cx, cy);

        // Crisp white inner rim
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = '#ffffff';
        ctx.strokeText(ch, cx, cy);

        // Classic vertical Maple gradient fill
        const grad = ctx.createLinearGradient(0, cy - fontSize * 0.5, 0, cy + fontSize * 0.5);
        if (isPlayerHit) {
          grad.addColorStop(0, '#f5d0fe');
          grad.addColorStop(0.5, '#c084fc');
          grad.addColorStop(1, '#7e22ce');
        } else if (isCrit) {
          grad.addColorStop(0, '#fef9c3');
          grad.addColorStop(0.45, '#facc15');
          grad.addColorStop(1, '#ef4444');
        } else {
          grad.addColorStop(0, '#fef08a');
          grad.addColorStop(0.5, '#fb923c');
          grad.addColorStop(1, '#ea580c');
        }
        ctx.fillStyle = grad;
        ctx.fillText(ch, cx, cy);
      }
    } else {
      ctx.textAlign = 'center';
      let font = 'bold 14px "Segoe UI", sans-serif';
      let fill = '#e0f2fe';
      let stroke = '#0f172a';

      if (item.style === 'heal_hp') {
        font = 'bold 16px "Segoe UI", sans-serif';
        fill = '#4ade80';
        stroke = '#14532d';
      } else if (item.style === 'heal_mp') {
        font = 'bold 16px "Segoe UI", sans-serif';
        fill = '#60a5fa';
        stroke = '#1e3a8a';
      } else if (item.style === 'exp') {
        font = 'bold 13px "Segoe UI", sans-serif';
        fill = '#fef08a';
        stroke = '#422006';
      } else if (item.style === 'level_up') {
        font = '900 18px "Trebuchet MS", sans-serif';
        fill = '#fde047';
        stroke = '#713f12';
      }

      ctx.font = font;
      ctx.lineWidth = 4;
      ctx.strokeStyle = stroke;
      ctx.strokeText(item.text, 0, 0);
      ctx.fillStyle = fill;
      ctx.fillText(item.text, 0, 0);
    }

    ctx.restore();
  }

  ctx.restore();
}

function drawCritStarburst(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#ef4444';
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const spikes = 8;
  for (let i = 0; i < spikes * 2; i++) {
    const rad = i % 2 === 0 ? r : r * 0.48;
    const angle = (i * Math.PI) / spikes - Math.PI / 2;
    const px = Math.cos(angle) * rad;
    const py = Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
