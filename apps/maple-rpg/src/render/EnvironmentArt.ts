import type { Camera } from '../engine/Camera';
import type { MapTheme } from '../engine/types';
import type { FootholdMap } from '../physics/FootholdMap';
import { assets } from './AssetManager';

const INK = '#2a1d17';

export function drawMapleBackdrop(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  theme: MapTheme,
  w: number,
  h: number,
  time: number
): void {
  // Layer 1: Painted Sky Gradient
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  if (theme === 'henesys_town') {
    sky.addColorStop(0, '#38bdf8');
    sky.addColorStop(0.45, '#93c5fd');
    sky.addColorStop(0.82, '#fef08a');
    sky.addColorStop(1, '#dcfce7');
  } else if (theme === 'ellinia_forest') {
    sky.addColorStop(0, '#092629');
    sky.addColorStop(0.5, '#114242');
    sky.addColorStop(1, '#1e3a34');
  } else if (theme === 'mushmom_sanctuary') {
    sky.addColorStop(0, '#1e0b36');
    sky.addColorStop(0.48, '#4c1d95');
    sky.addColorStop(0.85, '#9a3412');
    sky.addColorStop(1, '#431407');
  } else if (theme === 'sleepywood_dungeon') {
    sky.addColorStop(0, '#0f172a');
    sky.addColorStop(0.55, '#1e293b');
    sky.addColorStop(1, '#1e3a5f');
  } else if (theme === 'cursed_sanctuary') {
    sky.addColorStop(0, '#18050a');
    sky.addColorStop(0.5, '#450a0a');
    sky.addColorStop(1, '#7f1d1d');
  } else if (theme === 'lith_coast' || theme === 'nautilus_port' || theme === 'florina_beach') {
    sky.addColorStop(0, '#0284c7');
    sky.addColorStop(0.55, '#7dd3fc');
    sky.addColorStop(0.86, '#fef08a');
    sky.addColorStop(1, '#38bdf8');
  } else if (theme === 'perion_canyon') {
    sky.addColorStop(0, '#c2410c');
    sky.addColorStop(0.45, '#fb923c');
    sky.addColorStop(0.85, '#fed7aa');
    sky.addColorStop(1, '#d97706');
  } else if (theme === 'kerning_urban') {
    sky.addColorStop(0, '#1e1b4b');
    sky.addColorStop(0.55, '#312e81');
    sky.addColorStop(1, '#475569');
  } else if (theme === 'kerning_swamp') {
    sky.addColorStop(0, '#1e293b');
    sky.addColorStop(0.55, '#334155');
    sky.addColorStop(1, '#14532d');
  } else if (theme === 'orbis_sky') {
    sky.addColorStop(0, '#0284c7');
    sky.addColorStop(0.45, '#7dd3fc');
    sky.addColorStop(0.85, '#e0f2fe');
    sky.addColorStop(1, '#f8fafc');
  } else if (theme === 'el_nath_snow') {
    sky.addColorStop(0, '#1e3a8a');
    sky.addColorStop(0.5, '#60a5fa');
    sky.addColorStop(0.85, '#dbeafe');
    sky.addColorStop(1, '#f8fafc');
  } else if (theme === 'dead_mine') {
    sky.addColorStop(0, '#1c1917');
    sky.addColorStop(0.55, '#44403c');
    sky.addColorStop(1, '#7c2d12');
  } else if (theme === 'zakum_altar') {
    sky.addColorStop(0, '#1a0605');
    sky.addColorStop(0.45, '#7c2d12');
    sky.addColorStop(0.82, '#ea580c');
    sky.addColorStop(1, '#facc15');
  } else {
    sky.addColorStop(0, '#2596ff');
    sky.addColorStop(0.52, '#7dd3fc');
    sky.addColorStop(0.85, '#d9f99d');
    sky.addColorStop(1, '#bbf7d0');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // If a hand-painted Original Backdrop PNG is loaded for this theme, draw it with smooth parallax!
  const paintedBg = assets.getBackdrop(theme);
  if (paintedBg && paintedBg.naturalWidth > 0) {
    const scale = Math.max(w / paintedBg.naturalWidth, h / paintedBg.naturalHeight) * 1.12;
    const drawW = paintedBg.naturalWidth * scale;
    const drawH = paintedBg.naturalHeight * scale;
    const shiftX = -((camera.x * 0.14) % Math.max(1, drawW - w));
    ctx.drawImage(paintedBg, shiftX, h - drawH, drawW, drawH);
    return;
  }

  // Layer 2: Sun / Moon + Volumetric God Rays + Clouds (parallax 0.12)
  if (theme === 'henesys_town' || theme === 'henesys_field') {
    // Warm sunlit glow
    const sunX = w * 0.78 - camera.x * 0.04;
    const sunY = 92;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 150);
    sunGlow.addColorStop(0, 'rgba(255, 253, 224, 0.92)');
    sunGlow.addColorStop(0.35, 'rgba(254, 240, 138, 0.35)');
    sunGlow.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 150, 0, Math.PI * 2);
    ctx.fill();

    // Soft diagonal sunbeams
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 230, 0.07)';
    for (let i = 0; i < 4; i++) {
      const rx = 140 + i * 240 - (camera.x * 0.08) % 240;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx + 90, 0);
      ctx.lineTo(rx - 120, h);
      ctx.lineTo(rx - 210, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Fluffy shaded Maple cumulus clouds
    for (let i = 0; i < 7; i++) {
      const cx =
        (((i * 250 - camera.x * 0.12 + time * 6.5) % (w + 300)) + (w + 300)) % (w + 300) - 150;
      const cy = 58 + (i % 3) * 42;
      drawShadedCloud(ctx, cx, cy, 38 + (i % 2) * 14);
    }
  } else if (theme === 'ellinia_forest') {
    // Mystical Ellinia giant distant trunks (parallax 0.16)
    ctx.fillStyle = 'rgba(7, 26, 28, 0.58)';
    for (let i = 0; i < 8; i++) {
      const tx = (((i * 200 - camera.x * 0.16) % (w + 260)) + (w + 260)) % (w + 260) - 80;
      ctx.fillRect(tx, 0, 54 + (i % 2) * 20, h);
      // Warm fairy window inside distant tree
      ctx.fillStyle = 'rgba(253, 224, 71, 0.45)';
      ctx.beginPath();
      ctx.arc(tx + 28, 170 + (i % 3) * 70, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(7, 26, 28, 0.58)';
    }
  } else {
    // Mushmom Sanctuary twilight moon & ancient ruined pillars
    const moonX = w * 0.72;
    const moonGrad = ctx.createRadialGradient(moonX, 96, 16, moonX, 96, 120);
    moonGrad.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
    moonGrad.addColorStop(0.4, 'rgba(251, 146, 60, 0.3)');
    moonGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = moonGrad;
    ctx.beginPath();
    ctx.arc(moonX, 96, 120, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(24, 10, 42, 0.58)';
    for (let i = 0; i < 6; i++) {
      const px = (((i * 240 - camera.x * 0.18) % (w + 260)) + (w + 260)) % (w + 260) - 60;
      ctx.fillRect(px, 110 + (i % 2) * 35, 58, h - 110);
      ctx.fillRect(px - 8, 105 + (i % 2) * 35, 74, 16);
    }
  }

  // Layer 3: Distant Blue-Mist Mountain Ridge (parallax 0.22)
  ctx.fillStyle =
    theme === 'ellinia_forest'
      ? '#0d3b32'
      : theme === 'mushmom_sanctuary'
        ? '#3b0764'
        : 'rgba(125, 178, 220, 0.62)';
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 28) {
    const wx = x + camera.x * 0.22;
    const my = h - 255 + Math.sin(wx * 0.0038) * 58 + Math.cos(wx * 0.0085) * 24;
    ctx.lineTo(x, my);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Layer 4: Mid-ground Rolling Hills (parallax 0.34)
  ctx.fillStyle =
    theme === 'ellinia_forest'
      ? '#115e40'
      : theme === 'mushmom_sanctuary'
        ? '#581c87'
        : theme === 'henesys_town'
          ? '#86efac'
          : '#6ee7b7';
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 24) {
    const wx = x + camera.x * 0.34;
    const hy = h - 195 + Math.sin(wx * 0.0048) * 38 + Math.cos(wx * 0.01) * 14;
    ctx.lineTo(x, hy);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Layer 5: Closer Foreground Hills + Distant Trees / Town Silhouette (parallax 0.48)
  ctx.fillStyle =
    theme === 'ellinia_forest'
      ? '#14532d'
      : theme === 'mushmom_sanctuary'
        ? '#431407'
        : '#4ade80';
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 24) {
    const wx = x + camera.x * 0.48;
    const hy = h - 132 + Math.sin(wx * 0.0072 + 1.2) * 28;
    ctx.lineTo(x, hy);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Ambient floating petals / fireflies / spores
  if (theme === 'ellinia_forest') {
    ctx.fillStyle = 'rgba(167, 243, 208, 0.8)';
    for (let i = 0; i < 20; i++) {
      const fx = (((i * 97 + Math.sin(time * 0.9 + i) * 36 - camera.x * 0.35) % w) + w) % w;
      const fy = 90 + ((i * 53 + Math.cos(time + i) * 20) % (h - 200));
      ctx.beginPath();
      ctx.arc(fx, fy, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme === 'el_nath_snow') {
    // Shimmering Aurora Borealis + Falling El Nath Snowflakes!
    const auroraGrad = ctx.createLinearGradient(0, 40, w, 180);
    auroraGrad.addColorStop(0, 'rgba(52, 211, 153, 0.08)');
    auroraGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.22)');
    auroraGrad.addColorStop(1, 'rgba(192, 132, 252, 0.14)');
    ctx.fillStyle = auroraGrad;
    ctx.beginPath();
    ctx.moveTo(0, 120);
    for (let x = 0; x <= w; x += 48) {
      ctx.lineTo(x, 95 + Math.sin(x * 0.008 + time * 0.8) * 28);
    }
    ctx.lineTo(w, 190);
    ctx.lineTo(0, 190);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    for (let i = 0; i < 36; i++) {
      const sx = (((i * 73 + Math.sin(time * 1.1 + i) * 22 - camera.x * 0.25) % w) + w) % w;
      const sy = (((i * 41 + time * (26 + (i % 4) * 8)) % h) + h) % h;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.8 + (i % 3) * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme === 'mushmom_sanctuary') {
    ctx.fillStyle = 'rgba(251, 146, 60, 0.65)';
    for (let i = 0; i < 22; i++) {
      const sx = (((i * 89 + Math.sin(time * 0.9 + i) * 40) % w) + w) % w;
      const sy = ((h - ((time * 24 + i * 47) % h)) + h) % h;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Drifting sunlit dandelion petals
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    for (let i = 0; i < 12; i++) {
      const px = (((i * 115 + time * 18 - camera.x * 0.3) % w) + w) % w;
      const py = (((i * 63 + time * 12 + Math.sin(time * 2 + i) * 14) % (h - 120)) + (h - 120)) % (h - 120);
      ctx.beginPath();
      ctx.ellipse(px, py, 3, 1.5, time + i, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawShadedCloud(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  // Soft warm underside shadow
  ctx.fillStyle = 'rgba(203, 226, 250, 0.85)';
  ctx.beginPath();
  ctx.arc(x, y + 4, r * 0.62, 0, Math.PI * 2);
  ctx.arc(x + r * 0.55, y - r * 0.14, r * 0.72, 0, Math.PI * 2);
  ctx.arc(x + r * 1.15, y + 4, r * 0.58, 0, Math.PI * 2);
  ctx.fill();

  // Bright fluffy top
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.6, 0, Math.PI * 2);
  ctx.arc(x + r * 0.55, y - r * 0.22, r * 0.72, 0, Math.PI * 2);
  ctx.arc(x + r * 1.12, y, r * 0.56, 0, Math.PI * 2);
  ctx.fill();
}

export function drawMapleMapProps(
  ctx: CanvasRenderingContext2D,
  map: FootholdMap,
  time: number
): void {
  const theme = map.mapData.theme;
  const mapId = map.mapData.id;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (mapId === 'henesys_town') {
    // Iconic Henesys Mushroom Houses behind NPCs!
    drawMushroomHouse(ctx, 185, 620, 1.0, '#f97316', time);
    drawMushroomHouse(ctx, 560, 602, 0.85, '#ef4444', time);
    drawMushroomHouse(ctx, 915, 620, 0.95, '#fb923c', time);
    drawWoodenFence(ctx, 355, 620, 110);
    drawWoodenFence(ctx, 815, 620, 95);
    drawStreetLamp(ctx, 445, 620, time);
    drawStreetLamp(ctx, 995, 620, time);
    drawSignpost(ctx, 1020, 620, 'HUNT →');
  } else if (theme === 'henesys_field') {
    // Rustic Henesys Hunting Ground props
    drawSignpost(ctx, 165, mapId === 'henesys_hunting_ground_1' ? 760 : 770, '← TOWN');
    drawWoodenFence(ctx, 250, mapId === 'henesys_hunting_ground_1' ? 760 : 770, 130);
    drawBerryBush(ctx, 520, mapId === 'henesys_hunting_ground_1' ? 760 : 770);
    drawBerryBush(ctx, 1040, mapId === 'henesys_hunting_ground_1' ? 710 : 720);
    drawHayBale(ctx, 1490, mapId === 'henesys_hunting_ground_1' ? 760 : 770);
    drawMushroomHouse(ctx, 895, mapId === 'henesys_hunting_ground_1' ? 710 : 720, 0.62, '#fb923c', time);
  } else if (theme === 'ellinia_forest') {
    // Mystical Ellinia props
    for (const bx of [260, 640, 1120, 1520]) {
      const y = bx < 720 ? 770 : 730;
      drawGlowingForestMushroom(ctx, bx, y, time);
    }
    drawSignpost(ctx, 1590, 730, 'BOSS →');
  } else if (theme === 'mushmom_sanctuary' || theme === 'cursed_sanctuary') {
    // Ancient Stone Braziers & Ruined Columns
    for (const bx of [260, 560, 860, 1160]) {
      drawStoneBrazier(ctx, bx, theme === 'cursed_sanctuary' ? 670 : 660, time);
    }
  } else if (theme === 'lith_coast') {
    // Iconic Lith Harbor blue-domed port buildings!
    for (const hx of [280, 760]) {
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.fillRect(hx - 40, 535, 80, 85);
      ctx.strokeRect(hx - 40, 535, 80, 85);
      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.arc(hx, 535, 42, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (theme === 'perion_canyon') {
    // Perion Highland Warrior Teepees & Carved Totem Poles!
    for (const tx of [300, 880]) {
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(tx - 46, 600);
      ctx.lineTo(tx, 500);
      ctx.lineTo(tx + 46, 600);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(tx - 16, 600);
      ctx.lineTo(tx, 565);
      ctx.lineTo(tx + 16, 600);
      ctx.closePath();
      ctx.fill();
    }
    for (const px of [180, 620, 1140]) {
      drawPerionTotem(ctx, px, 600);
    }
  } else if (theme === 'kerning_urban') {
    // Kerning City urban buildings & neon signs
    for (const bx of [220, 480, 860]) {
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.fillRect(bx - 42, 470, 84, 150);
      ctx.strokeRect(bx - 42, 470, 84, 150);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(bx - 24, 495, 16, 20);
      ctx.fillRect(bx + 8, 495, 16, 20);
      ctx.fillRect(bx - 24, 535, 16, 20);
    }
  } else if (theme === 'nautilus_port') {
    // Giant Whale Submarine Nautilus in background!
    ctx.fillStyle = '#3b82f6';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(660, 540, 145, 72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(570, 525, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (theme === 'florina_beach') {
    // Tropical Palm Trees!
    for (const px of [240, 740, 1340]) {
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(px, 700);
      ctx.quadraticCurveTo(px - 18, 610, px + 8, 540);
      ctx.stroke();
      ctx.fillStyle = '#16a34a';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI + i * 0.55;
        ctx.beginPath();
        ctx.ellipse(px + 8 + Math.cos(a) * 28, 540 + Math.sin(a) * 14, 28, 9, a, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  } else if (theme === 'orbis_sky') {
    if (mapId === 'orbis_airship') {
      // Orbis Airship wooden deck railing & billowing sky sail mast!
      drawWoodenFence(ctx, 180, 660, 260);
      drawWoodenFence(ctx, 980, 660, 280);
      // Giant Airship Mast & Billowing Sail
      const mx = 750;
      const sway = Math.sin(time * 2.2) * 8;
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.fillRect(mx - 10, 340, 20, 320);
      ctx.strokeRect(mx - 10, 340, 20, 320);
      // Crossbeam
      ctx.fillStyle = '#92400e';
      ctx.fillRect(mx - 120, 385, 240, 12);
      ctx.strokeRect(mx - 120, 385, 240, 12);
      // Billowing Cream Sail
      ctx.fillStyle = '#fefce8';
      ctx.beginPath();
      ctx.moveTo(mx - 105, 397);
      ctx.lineTo(mx + 105, 397);
      ctx.quadraticCurveTo(mx + 125 + sway, 485, mx + 95, 565);
      ctx.quadraticCurveTo(mx, 548, mx - 95, 565);
      ctx.quadraticCurveTo(mx - 85 + sway * 0.5, 485, mx - 105, 397);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Golden Sky Emblem on sail
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(mx + sway * 0.35, 478, 28, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // Orbis Cloud Park: Fluted Ivory Marble Columns & Sky Lamps!
      for (const cx of [240, 620, 1020, 1320]) {
        drawOrbisMarbleColumn(ctx, cx, 660, cx === 620 || cx === 1020 ? 155 : 125);
      }
      drawStreetLamp(ctx, 410, 660, time);
      drawStreetLamp(ctx, 840, 660, time);
    }
  } else if (theme === 'el_nath_snow') {
    // El Nath Ice Valley: Snow-capped Pine Trees & Glowing Ice Crystals!
    for (const px of [220, 560, 1040, 1480]) {
      drawSnowPineTree(ctx, px, 720, px === 560 ? 1.15 : 0.92);
    }
    for (const cx of [380, 820, 1260, 1580]) {
      drawIceCrystalCluster(ctx, cx, 720, time);
    }
  } else if (theme === 'dead_mine' || theme === 'zakum_altar') {
    const floorY = theme === 'zakum_altar' ? 690 : 720;
    const pillars = theme === 'zakum_altar' ? [220, 520, 1120, 1380] : [260, 680, 1140, 1500];
    for (const px of pillars) {
      drawAztecVolcanicPillar(ctx, px, floorY, time);
    }
    const braziers = theme === 'zakum_altar' ? [360, 620, 1020, 1260] : [420, 920, 1340];
    for (const bx of braziers) {
      drawStoneBrazier(ctx, bx, floorY, time);
    }
  }

  ctx.restore();
}

function drawMushroomHouse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  capColor: string,
  time: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;

  // Puffing chimney
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(28, -112, 16, 28);
  ctx.strokeRect(28, -112, 16, 28);
  for (let i = 0; i < 3; i++) {
    const p = ((time * 0.45 + i * 0.33) % 1);
    ctx.fillStyle = `rgba(255, 255, 255, ${(1 - p) * 0.55})`;
    ctx.beginPath();
    ctx.arc(36 + Math.sin(time * 2 + i) * 6, -118 - p * 34, 6 + p * 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cream stem wall
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.roundRect(-48, -68, 96, 68, [10, 10, 0, 0]);
  ctx.fill();
  ctx.stroke();

  // Arched wooden door
  ctx.fillStyle = '#92400e';
  ctx.beginPath();
  ctx.roundRect(-14, -44, 28, 44, [14, 14, 0, 0]);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(7, -20, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Warm glowing round window
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(-30, -34, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-40, -34);
  ctx.lineTo(-20, -34);
  ctx.moveTo(-30, -44);
  ctx.lineTo(-30, -24);
  ctx.stroke();

  // Big spotted Mushroom Roof
  ctx.fillStyle = capColor;
  ctx.beginPath();
  ctx.ellipse(0, -64, 72, 54, 0, Math.PI, 0);
  ctx.quadraticCurveTo(0, -54, -72, -64);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Iconic white/cream roof spots
  ctx.fillStyle = '#fffbeb';
  ctx.beginPath();
  ctx.ellipse(-34, -84, 12, 9, -0.3, 0, Math.PI * 2);
  ctx.ellipse(26, -88, 14, 10, 0.25, 0, Math.PI * 2);
  ctx.ellipse(-4, -104, 11, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawWoodenFence(ctx: CanvasRenderingContext2D, x: number, y: number, width: number): void {
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.fillStyle = '#b45309';
  ctx.fillRect(x, y - 22, width, 6);
  ctx.strokeRect(x, y - 22, width, 6);
  ctx.fillRect(x, y - 11, width, 5);
  ctx.strokeRect(x, y - 11, width, 5);

  ctx.fillStyle = '#d97706';
  for (let px = x + 6; px < x + width; px += 22) {
    ctx.beginPath();
    ctx.roundRect(px, y - 30, 8, 30, [4, 4, 0, 0]);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawStreetLamp(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.fillStyle = '#334155';
  ctx.fillRect(x - 3, y - 78, 6, 78);
  ctx.strokeRect(x - 3, y - 78, 6, 78);

  const glow = 0.8 + Math.sin(time * 4 + x) * 0.12;
  const rad = ctx.createRadialGradient(x, y - 84, 3, x, y - 84, 34 * glow);
  rad.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
  rad.addColorStop(1, 'rgba(254, 240, 138, 0)');
  ctx.fillStyle = rad;
  ctx.beginPath();
  ctx.arc(x, y - 84, 34 * glow, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(x, y - 84, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawSignpost(ctx: CanvasRenderingContext2D, x: number, y: number, text: string): void {
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.fillStyle = '#78350f';
  ctx.fillRect(x - 3, y - 48, 6, 48);
  ctx.strokeRect(x - 3, y - 48, 6, 48);

  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.roundRect(x - 28, y - 54, 56, 20, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#451a03';
  ctx.font = 'bold 9.5px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y - 41);
  ctx.restore();
}

function drawBerryBush(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.fillStyle = '#16a34a';
  ctx.beginPath();
  ctx.arc(x - 14, y - 10, 14, Math.PI, 0);
  ctx.arc(x + 2, y - 14, 17, Math.PI, 0);
  ctx.arc(x + 16, y - 10, 13, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f43f5e';
  for (const [bx, by] of [[-12, -14], [4, -20], [12, -11]]) {
    ctx.beginPath();
    ctx.arc(x + bx, y + by, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHayBale(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.fillStyle = '#eab308';
  ctx.beginPath();
  ctx.roundRect(x - 22, y - 24, 44, 24, 6);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#a16207';
  ctx.beginPath();
  ctx.moveTo(x - 10, y - 24);
  ctx.lineTo(x - 10, y);
  ctx.moveTo(x + 10, y - 24);
  ctx.lineTo(x + 10, y);
  ctx.stroke();
  ctx.restore();
}

function drawGlowingForestMushroom(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  const glow = 0.75 + Math.sin(time * 3.5 + x) * 0.2;
  const rad = ctx.createRadialGradient(x, y - 24, 4, x, y - 24, 34 * glow);
  rad.addColorStop(0, 'rgba(52, 211, 153, 0.55)');
  rad.addColorStop(1, 'rgba(52, 211, 153, 0)');
  ctx.fillStyle = rad;
  ctx.beginPath();
  ctx.arc(x, y - 24, 34 * glow, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(x - 5, y - 22, 10, 22);
  ctx.strokeRect(x - 5, y - 22, 10, 22);
  ctx.fillStyle = '#10b981';
  ctx.beginPath();
  ctx.ellipse(x, y - 22, 18, 12, 0, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawStoneBrazier(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.roundRect(x - 14, y - 34, 28, 34, 4);
  ctx.fill();
  ctx.stroke();

  const flicker = Math.sin(time * 16 + x) * 3;
  const rad = ctx.createRadialGradient(x, y - 42, 4, x, y - 42, 42);
  rad.addColorStop(0, 'rgba(251, 146, 60, 0.75)');
  rad.addColorStop(1, 'rgba(251, 146, 60, 0)');
  ctx.fillStyle = rad;
  ctx.beginPath();
  ctx.arc(x, y - 42, 42, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.moveTo(x - 10, y - 34);
  ctx.quadraticCurveTo(x, y - 58 + flicker, x + 10, y - 34);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.moveTo(x - 5, y - 34);
  ctx.quadraticCurveTo(x, y - 48 + flicker * 0.6, x + 5, y - 34);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPerionTotem(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.fillStyle = '#92400e';
  ctx.beginPath();
  ctx.roundRect(x - 13, y - 92, 26, 92, 4);
  ctx.fill();
  ctx.stroke();
  // Carved wing arms
  ctx.fillStyle = '#b45309';
  ctx.fillRect(x - 32, y - 74, 64, 12);
  ctx.strokeRect(x - 32, y - 74, 64, 12);
  // Painted tribal eyes
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(x - 8, y - 82, 5, 5);
  ctx.fillRect(x + 3, y - 82, 5, 5);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(x - 7, y - 52, 14, 7);
  ctx.restore();
}

function drawOrbisMarbleColumn(ctx: CanvasRenderingContext2D, x: number, y: number, h: number): void {
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  // Base plinth
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(x - 22, y - 14, 44, 14);
  ctx.strokeRect(x - 22, y - 14, 44, 14);
  // Fluted ivory shaft
  const shaftGrad = ctx.createLinearGradient(x - 15, y - h, x + 15, y - h);
  shaftGrad.addColorStop(0, '#f8fafc');
  shaftGrad.addColorStop(0.55, '#e2e8f0');
  shaftGrad.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = shaftGrad;
  ctx.fillRect(x - 15, y - h + 14, 30, h - 28);
  ctx.strokeRect(x - 15, y - h + 14, 30, h - 28);
  // Vertical flutes
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.45)';
  ctx.lineWidth = 1.4;
  for (const fx of [-6, 0, 6]) {
    ctx.beginPath();
    ctx.moveTo(x + fx, y - h + 18);
    ctx.lineTo(x + fx, y - 18);
    ctx.stroke();
  }
  // Golden Greek capital
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.roundRect(x - 24, y - h, 48, 16, 4);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawSnowPineTree(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  // Trunk
  ctx.fillStyle = '#78350f';
  ctx.fillRect(-9, -30, 18, 30);
  ctx.strokeRect(-9, -30, 18, 30);
  // 3 snow-dusted evergreen tiers
  const tiers = [
    { ty: -24, w: 54, h: 48 },
    { ty: -56, w: 44, h: 44 },
    { ty: -86, w: 32, h: 40 },
  ];
  for (const t of tiers) {
    ctx.fillStyle = '#0f766e';
    ctx.beginPath();
    ctx.moveTo(-t.w, t.ty);
    ctx.lineTo(0, t.ty - t.h);
    ctx.lineTo(t.w, t.ty);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Fluffy snow cap on top half of tier
    ctx.fillStyle = '#f0f9ff';
    ctx.beginPath();
    ctx.moveTo(-t.w * 0.56, t.ty - t.h * 0.42);
    ctx.lineTo(0, t.ty - t.h);
    ctx.lineTo(t.w * 0.56, t.ty - t.h * 0.42);
    ctx.quadraticCurveTo(0, t.ty - t.h * 0.25, -t.w * 0.56, t.ty - t.h * 0.42);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawIceCrystalCluster(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
  const pulse = 0.72 + Math.sin(time * 3.5 + x * 0.02) * 0.28;
  ctx.save();
  // Soft cyan glow
  const glow = ctx.createRadialGradient(x, y - 22, 4, x, y - 22, 38);
  glow.addColorStop(0, `rgba(56, 189, 248, ${0.42 * pulse})`);
  glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y - 22, 38, 0, Math.PI * 2);
  ctx.fill();

  const shards = [
    { dx: -12, h: 32, w: 9, lean: -6 },
    { dx: 0, h: 46, w: 11, lean: 0 },
    { dx: 13, h: 28, w: 8, lean: 7 },
  ];
  ctx.strokeStyle = '#0369a1';
  ctx.lineWidth = 2;
  for (const s of shards) {
    ctx.fillStyle = 'rgba(186, 230, 253, 0.88)';
    ctx.beginPath();
    ctx.moveTo(x + s.dx - s.w, y);
    ctx.lineTo(x + s.dx + s.lean, y - s.h);
    ctx.lineTo(x + s.dx + s.w, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawAztecVolcanicPillar(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
  const pulse = 0.65 + Math.sin(time * 4.5 + x * 0.03) * 0.35;
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.fillStyle = '#44403c';
  ctx.fillRect(x - 20, y - 135, 40, 135);
  ctx.strokeRect(x - 20, y - 135, 40, 135);
  // Stepped Aztec crown
  ctx.fillStyle = '#57534e';
  ctx.fillRect(x - 28, y - 148, 56, 15);
  ctx.strokeRect(x - 28, y - 148, 56, 15);
  // Glowing molten runes
  ctx.strokeStyle = `rgba(251, 146, 60, ${0.9 * pulse})`;
  ctx.lineWidth = 2.5;
  for (const ry of [y - 110, y - 75, y - 40]) {
    ctx.beginPath();
    ctx.moveTo(x, ry - 9);
    ctx.lineTo(x + 9, ry);
    ctx.lineTo(x, ry + 9);
    ctx.lineTo(x - 9, ry);
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}

export function drawMapleFootholds(ctx: CanvasRenderingContext2D, map: FootholdMap): void {
  const theme = map.mapData.theme;
  const mapId = map.mapData.id;
  const isCrypt = theme === 'mushmom_sanctuary' || theme === 'cursed_sanctuary' || theme === 'sleepywood_dungeon';
  const isForest = theme === 'ellinia_forest' || theme === 'kerning_swamp';
  const isDesert = theme === 'perion_canyon' || theme === 'florina_beach';
  const isOrbis = theme === 'orbis_sky';
  const isAirship = mapId === 'orbis_airship';
  const isSnow = theme === 'el_nath_snow';
  const isVolcanic = theme === 'dead_mine' || theme === 'zakum_altar';

  const dirtTop = isAirship
    ? '#b45309'
    : isOrbis
      ? '#e2e8f0'
      : isSnow
        ? '#475569'
        : isVolcanic
          ? theme === 'zakum_altar'
            ? '#44403c'
            : '#334155'
          : isCrypt
            ? '#475569'
            : isDesert
              ? '#c27834'
              : isForest
                ? '#5c402c'
                : '#a15b24';
  const dirtBot = isAirship
    ? '#78350f'
    : isOrbis
      ? '#94a3b8'
      : isSnow
        ? '#1e3a5f'
        : isVolcanic
          ? '#0f172a'
          : isCrypt
            ? '#1e293b'
            : isDesert
              ? '#7c2d12'
              : isForest
                ? '#362317'
                : '#6b3610';
  const grassMain = isAirship
    ? '#d97706'
    : isOrbis
      ? '#f8fafc'
      : isSnow
        ? '#f0f9ff'
        : theme === 'zakum_altar'
          ? '#d97706'
          : theme === 'dead_mine'
            ? '#ea580c'
            : theme === 'cursed_sanctuary'
              ? '#dc2626'
              : theme === 'perion_canyon'
                ? '#d97706'
                : theme === 'florina_beach'
                  ? '#fde047'
                  : theme === 'kerning_urban'
                    ? '#64748b'
                    : isCrypt
                      ? '#a855f7'
                      : isForest
                        ? '#10b981'
                        : '#34c759';
  const grassLight = isAirship
    ? '#fde68a'
    : isOrbis
      ? '#fde047'
      : isSnow
        ? '#bae6fd'
        : theme === 'zakum_altar'
          ? '#fef08a'
          : theme === 'dead_mine'
            ? '#fdba74'
            : theme === 'florina_beach'
              ? '#fef9c3'
              : isCrypt
                ? '#e9d5ff'
                : isForest
                  ? '#6ee7b7'
                  : '#a3e635';

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  for (const fh of map.floors) {
    const isPlatform = fh.canDropThrough;
    const thickness = isPlatform ? 22 : 190;
    const dx = fh.x2 - fh.x1;
    const dy = fh.y2 - fh.y1;
    const len = Math.hypot(dx, dy);

    // 1. Soil / Marble / Snow Rock / Volcanic / Wooden Plank Body
    const bodyGrad = ctx.createLinearGradient(0, fh.y1, 0, fh.y1 + thickness);
    if (isPlatform && !isCrypt && !isOrbis && !isSnow && !isVolcanic) {
      bodyGrad.addColorStop(0, '#c27834');
      bodyGrad.addColorStop(1, '#7c4314');
    } else {
      bodyGrad.addColorStop(0, dirtTop);
      bodyGrad.addColorStop(1, dirtBot);
    }

    ctx.beginPath();
    ctx.moveTo(fh.x1, fh.y1);
    ctx.lineTo(fh.x2, fh.y2);
    ctx.lineTo(fh.x2, fh.y2 + thickness);
    ctx.lineTo(fh.x1, fh.y1 + thickness);
    ctx.closePath();
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Regional surface texture details
    if (isOrbis && !isAirship) {
      // Ivory marble block seams
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.38)';
      ctx.lineWidth = 1.5;
      const blocks = Math.max(2, Math.floor(len / 64));
      for (let i = 1; i < blocks; i++) {
        const t = i / blocks;
        const px = fh.x1 + dx * t;
        const py = fh.y1 + dy * t;
        ctx.beginPath();
        ctx.moveTo(px, py + 10);
        ctx.lineTo(px, py + thickness);
        ctx.stroke();
      }
    } else if (isVolcanic) {
      // Glowing magma fissures / Aztec carved diamonds
      ctx.strokeStyle = theme === 'zakum_altar' ? 'rgba(251, 191, 36, 0.45)' : 'rgba(249, 115, 22, 0.55)';
      ctx.lineWidth = 2;
      const count = Math.floor(len / 70);
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / Math.max(1, count);
        const px = fh.x1 + dx * t;
        const py = fh.y1 + dy * t + (isPlatform ? 14 : 36 + (i % 2) * 20);
        ctx.beginPath();
        ctx.moveTo(px - 8, py);
        ctx.lineTo(px, py - 5);
        ctx.lineTo(px + 8, py);
        ctx.lineTo(px, py + 5);
        ctx.closePath();
        ctx.stroke();
      }
    } else if ((isPlatform && !isCrypt && !isSnow) || isAirship) {
      ctx.strokeStyle = '#5c2e0a';
      ctx.lineWidth = 1.5;
      const planks = Math.max(2, Math.floor(len / 56));
      for (let i = 1; i < planks; i++) {
        const t = i / planks;
        const px = fh.x1 + dx * t;
        const py = fh.y1 + dy * t;
        ctx.beginPath();
        ctx.moveTo(px, py + 8);
        ctx.lineTo(px, py + thickness);
        ctx.stroke();
      }
    } else {
      // Deterministic pebbles / frost rocks inside soil
      ctx.fillStyle = isSnow ? 'rgba(186, 230, 253, 0.2)' : 'rgba(0, 0, 0, 0.16)';
      const count = Math.floor(len / 52);
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / Math.max(1, count);
        const px = fh.x1 + dx * t + ((fh.id * 17 + i * 31) % 14) - 7;
        const py = fh.y1 + dy * t + 26 + ((fh.id * 13 + i * 23) % 44);
        ctx.beginPath();
        ctx.ellipse(px, py, 7 + (i % 3) * 2, 4.5, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Hanging icicles underneath El Nath floating platforms!
    if (isSnow && isPlatform) {
      ctx.fillStyle = '#bae6fd';
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1.4;
      const icicles = Math.floor(len / 44);
      for (let i = 0; i < icicles; i++) {
        const t = (i + 0.4) / Math.max(1, icicles);
        const ix = fh.x1 + dx * t;
        const iy = fh.y1 + dy * t + thickness;
        const ih = 10 + ((i + fh.id) % 3) * 5;
        ctx.beginPath();
        ctx.moveTo(ix - 4, iy);
        ctx.lineTo(ix, iy + ih);
        ctx.lineTo(ix + 4, iy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // 2. Scalloped Overhanging Maple Grass / Snow / Cloud / Magma Rim
    ctx.fillStyle = grassMain;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(fh.x1, fh.y1);
    ctx.lineTo(fh.x2, fh.y2);
    const scallops = Math.max(3, Math.floor(len / 24));
    for (let i = scallops; i >= 0; i--) {
      const t = i / scallops;
      const sx = fh.x1 + dx * t;
      const sy = fh.y1 + dy * t;
      const overhang = 9 + ((i + fh.id) % 2) * 5;
      if (i === scallops) {
        ctx.lineTo(sx, sy + overhang);
      } else {
        const prevT = (i + 0.5) / scallops;
        const cx = fh.x1 + dx * prevT;
        const cy = fh.y1 + dy * prevT + overhang + 5;
        ctx.quadraticCurveTo(cx, cy, sx, sy + 8);
      }
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 3. Bright Top Rim Highlight
    ctx.strokeStyle = grassLight;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(fh.x1 + 2, fh.y1 + 2.5);
    ctx.lineTo(fh.x2 - 2, fh.y2 + 2.5);
    ctx.stroke();

    // 4. Tiny Wildflowers & Grass Tufts on top edge (skip snow/volcanic/crypt/airship)
    if (!isCrypt && !isSnow && !isVolcanic && !isAirship && !isOrbis) {
      const tuftCount = Math.floor(len / 75);
      for (let i = 0; i < tuftCount; i++) {
        const t = (i + 0.4) / Math.max(1, tuftCount);
        const gx = fh.x1 + dx * t;
        const gy = fh.y1 + dy * t;
        if ((i + fh.id) % 2 === 0) {
          ctx.fillStyle = (i + fh.id) % 4 === 0 ? '#fef08a' : '#f472b6';
          ctx.beginPath();
          ctx.arc(gx, gy - 4, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  ctx.restore();
}

export function drawMapleLadders(ctx: CanvasRenderingContext2D, map: FootholdMap): void {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  for (const ladder of map.ladders) {
    if (ladder.type === 'rope') {
      // Wooden anchor peg at top
      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(ladder.x - 10, ladder.topY - 4, 20, 8, 3);
      ctx.fill();
      ctx.stroke();

      // Braided Maple rope
      ctx.strokeStyle = INK;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(ladder.x, ladder.topY + 3);
      ctx.lineTo(ladder.x, ladder.bottomY);
      ctx.stroke();

      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 5.5;
      ctx.stroke();

      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      const half = 12;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(ladder.x - half, ladder.topY);
      ctx.lineTo(ladder.x - half, ladder.bottomY);
      ctx.moveTo(ladder.x + half, ladder.topY);
      ctx.lineTo(ladder.x + half, ladder.bottomY);
      ctx.stroke();

      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 3.8;
      ctx.stroke();

      for (let y = ladder.topY + 12; y < ladder.bottomY - 6; y += 18) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(ladder.x - half, y);
        ctx.lineTo(ladder.x + half, y);
        ctx.stroke();
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 2.8;
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

export function drawMaplePortals(
  ctx: CanvasRenderingContext2D,
  map: FootholdMap,
  time: number
): void {
  for (const portal of map.portals) {
    const pulse = 0.9 + Math.sin(time * 5) * 0.1;

    ctx.save();
    // Vertical radiant beam
    const beamGrad = ctx.createLinearGradient(portal.x, portal.y - 105, portal.x, portal.y);
    beamGrad.addColorStop(0, 'rgba(186, 230, 253, 0)');
    beamGrad.addColorStop(0.55, 'rgba(56, 189, 248, 0.42)');
    beamGrad.addColorStop(1, 'rgba(224, 242, 254, 0.92)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.ellipse(portal.x, portal.y - 44, 28 * pulse, 52 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();

    // Inner bright core
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.ellipse(portal.x, portal.y - 32, 13 * pulse, 28 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ascending glowing rune rings
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const p = (time * 0.9 + i * 0.33) % 1;
      ctx.globalAlpha = 1 - p;
      ctx.beginPath();
      ctx.ellipse(portal.x, portal.y - 6 - p * 68, 24 * (1 - p * 0.35), 6.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Label pill
    ctx.font = 'bold 11px "Segoe UI", sans-serif';
    const label = `↑ ${portal.label}`;
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.beginPath();
    ctx.roundRect(portal.x - tw / 2 - 8, portal.y - 102, tw + 16, 20, 10);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.textAlign = 'center';
    ctx.fillText(label, portal.x, portal.y - 88.5);
    ctx.restore();
  }
}
