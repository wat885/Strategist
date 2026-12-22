import type { ItemData } from '../engine/types';

const OUTLINE = '#2a1d17';
const dataUrlCache = new Map<string, string>();
const canvasCache = new Map<string, HTMLCanvasElement>();

export function getItemIconCanvas(item: ItemData): HTMLCanvasElement {
  const existing = canvasCache.get(item.id);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    drawItemIcon(ctx, item);
  }
  canvasCache.set(item.id, canvas);
  return canvas;
}

export function getItemIconDataUrl(item: ItemData): string {
  const existing = dataUrlCache.get(item.id);
  if (existing) return existing;
  const url = getItemIconCanvas(item).toDataURL('image/png');
  dataUrlCache.set(item.id, url);
  return url;
}

function drawItemIcon(ctx: CanvasRenderingContext2D, item: ItemData): void {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (item.type === 'consumable' && (item.scrollSlot || item.isReturnScroll)) {
    // Rolled MapleStory Scroll with ribbon seal!
    ctx.translate(16, 16);
    ctx.rotate(-0.35);
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-10, -6, 20, 12, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = item.color;
    ctx.fillRect(-3, -6, 6, 12);
    ctx.strokeRect(-3, -6, 6, 12);
  } else if (item.type === 'consumable') {
    const liquid = item.color;
    ctx.fillStyle = '#c2813c';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.8;
    ctx.fillRect(12.5, 4, 7, 5);
    ctx.strokeRect(12.5, 4, 7, 5);

    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(11.5, 8.5, 9, 4);
    ctx.strokeRect(11.5, 8.5, 9, 4);

    ctx.fillStyle = liquid;
    ctx.beginPath();
    ctx.arc(16, 20.5, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.arc(16, 21.5, 8, 0.2, Math.PI - 0.2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(12.3, 17.5, 2.3, 3.8, -0.45, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.slot === 'weapon') {
    drawWeaponIcon(ctx, item);
  } else if (item.slot === 'armor') {
    ctx.fillStyle = item.color;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(10, 6);
    ctx.lineTo(22, 6);
    ctx.lineTo(27, 12);
    ctx.lineTo(23, 16);
    ctx.lineTo(22, 26);
    ctx.lineTo(10, 26);
    ctx.lineTo(9, 16);
    ctx.lineTo(5, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.moveTo(12, 6);
    ctx.lineTo(16, 11);
    ctx.lineTo(20, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#78350f';
    ctx.fillRect(10, 19, 12, 3.5);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(14.5, 18.5, 3, 4.5);
  } else if (item.slot === 'hat') {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.8;
    if (item.id === 'wizard_hat') {
      ctx.fillStyle = item.color;
      ctx.beginPath();
      ctx.ellipse(16, 23, 12, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(7, 22);
      ctx.lineTo(14, 5);
      ctx.lineTo(25, 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(9, 18, 14, 3);
    } else if (item.id === 'ranger_hood') {
      ctx.fillStyle = item.color;
      ctx.beginPath();
      ctx.arc(16, 22, 10, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.ellipse(9, 12, 2.8, 7, -0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (item.id === 'mushroom_cap') {
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.ellipse(16, 20, 12, 10, 0, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(11, 15, 2.5, 0, Math.PI * 2);
      ctx.arc(20, 14, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.id === 'bronze_helm') {
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.arc(16, 21, 9.5, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.moveTo(7, 17);
      ctx.quadraticCurveTo(3, 10, 8, 7);
      ctx.lineTo(10, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(25, 17);
      ctx.quadraticCurveTo(29, 10, 24, 7);
      ctx.lineTo(22, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = item.color;
      ctx.beginPath();
      ctx.roundRect(5, 12, 22, 7, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(14, 13.5, 4, 4);
    }
  } else if (item.id === 'snail_shell') {
    ctx.fillStyle = '#60a5fa';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(16, 17, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(16, 17, 6, 0.4, Math.PI * 1.8);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.arc(12, 13, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.id === 'slime_bubble') {
    ctx.fillStyle = '#4ade80';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(16, 6);
    ctx.bezierCurveTo(25, 14, 26, 25, 16, 26);
    ctx.bezierCurveTo(6, 25, 7, 14, 16, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(12.5, 16.5, 2, 3.5, -0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.id === 'orange_mushroom_cap' || item.id === 'horny_mushroom_cap') {
    ctx.fillStyle = item.color;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(16, 22, 12, 11, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(12, 16, 2.3, 0, Math.PI * 2);
    ctx.arc(20, 15, 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.id === 'stump_firewood') {
    ctx.fillStyle = '#92400e';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.8;
    ctx.translate(16, 16);
    ctx.rotate(-0.45);
    ctx.beginPath();
    ctx.roundRect(-11, -4, 22, 8, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.ellipse(5, -7, 5, 3, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (item.id === 'mushmom_spore') {
    ctx.fillStyle = '#f472b6';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(16, 16, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(16, 16, 4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(16, 16, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawWeaponIcon(ctx: CanvasRenderingContext2D, item: ItemData): void {
  const vis = item.weaponVisual ?? 'sword';
  ctx.save();
  ctx.translate(16, 16);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.8;

  if (vis === 'knuckle') {
    ctx.fillStyle = item.color;
    ctx.beginPath();
    ctx.roundRect(-9, -6, 18, 13, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-6, -5, 12, 3.5);
    ctx.restore();
    return;
  }

  if (vis === 'gun') {
    ctx.rotate(-0.35);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-9, 1, 6, 9);
    ctx.strokeRect(-9, 1, 6, 9);
    ctx.fillStyle = item.color;
    ctx.beginPath();
    ctx.roundRect(-9, -5, 20, 7, 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (vis === 'bow') {
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-4, -11);
    ctx.lineTo(-4, 11);
    ctx.stroke();

    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(-4, 0, 11.5, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
    ctx.strokeStyle = item.color;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (vis === 'crossbow') {
    ctx.rotate(-0.4);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-2.5, -10, 5, 20);
    ctx.strokeRect(-2.5, -10, 5, 20);
    ctx.strokeStyle = item.color;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-11, -4);
    ctx.quadraticCurveTo(0, -12, 11, -4);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (vis === 'staff') {
    ctx.rotate(Math.PI * 0.22);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-2, -6, 4, 19);
    ctx.strokeRect(-2, -6, 4, 19);
    ctx.fillStyle = item.color;
    ctx.beginPath();
    ctx.arc(0, -9, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.arc(-1.8, -10.8, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (vis === 'spear') {
    ctx.rotate(Math.PI * 0.25);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-1.8, -5, 3.6, 18);
    ctx.strokeRect(-1.8, -5, 3.6, 18);
    ctx.fillStyle = item.color;
    ctx.beginPath();
    ctx.moveTo(0, -14.5);
    ctx.lineTo(5, -5);
    ctx.lineTo(0, -2.5);
    ctx.lineTo(-5, -5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (vis === 'dagger') {
    ctx.rotate(Math.PI * 0.25);
    ctx.fillStyle = item.color;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(4, -3);
    ctx.lineTo(3, 4);
    ctx.lineTo(-3, 4);
    ctx.lineTo(-4, -3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-5.5, 3.5, 11, 3);
    ctx.fillRect(-2, 6.5, 4, 5.5);
    ctx.restore();
    return;
  }

  if (vis === 'claw') {
    ctx.fillStyle = item.color;
    ctx.beginPath();
    ctx.roundRect(-7, -1, 14, 10, 3);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-4, -1);
    ctx.lineTo(-7, -10);
    ctx.moveTo(0, -1);
    ctx.lineTo(0, -12);
    ctx.moveTo(4, -1);
    ctx.lineTo(7, -10);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Default Sword icon
  ctx.rotate(Math.PI * 0.25);
  const isMaple = item.id === 'maple_sword';
  const isGreat = item.id === 'steel_claymore' || isMaple;
  const bladeW = isGreat ? 7 : 5.5;

  const grad = ctx.createLinearGradient(-bladeW / 2, -14, bladeW / 2, 4);
  if (isMaple) {
    grad.addColorStop(0, '#fef08a');
    grad.addColorStop(0.5, '#f59e0b');
    grad.addColorStop(1, '#d97706');
  } else if (item.id === 'wooden_sword') {
    grad.addColorStop(0, '#f59e0b');
    grad.addColorStop(1, '#92400e');
  } else {
    grad.addColorStop(0, '#f8fafc');
    grad.addColorStop(0.55, item.color);
    grad.addColorStop(1, '#475569');
  }

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -14.5);
  ctx.lineTo(bladeW / 2, -9.5);
  ctx.lineTo(bladeW / 2, 4);
  ctx.lineTo(-bladeW / 2, 4);
  ctx.lineTo(-bladeW / 2, -9.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(0, 2);
  ctx.stroke();

  ctx.fillStyle = isMaple ? '#ef4444' : '#d97706';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-7, 3, 14, 3.8, 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#78350f';
  ctx.fillRect(-2, 6.8, 4, 6);
  ctx.strokeRect(-2, 6.8, 4, 6);
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(0, 13.5, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
