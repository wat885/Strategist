import type { Camera } from '../engine/Camera';
import type { Mob } from '../entities/Mob';
import type { Player } from '../entities/Player';
import type { FootholdMap } from '../physics/FootholdMap';

export class DebugRenderer {
  public enabled = false;

  public render(
    ctx: CanvasRenderingContext2D,
    camera: Camera,
    map: FootholdMap,
    player: Player,
    mobs: Mob[]
  ): void {
    if (!this.enabled) return;

    ctx.save();
    ctx.translate(-Math.round(camera.x), -Math.round(camera.y));

    // Foothold line segments
    for (const fh of map.byId.values()) {
      ctx.beginPath();
      ctx.moveTo(fh.x1, fh.y1);
      ctx.lineTo(fh.x2, fh.y2);
      ctx.lineWidth = 3;
      ctx.strokeStyle = fh.isWall
        ? '#ef4444'
        : fh.canDropThrough
          ? '#22d3ee'
          : '#22c55e';
      ctx.stroke();

      // Segment endpoints & ID
      const midX = (fh.x1 + fh.x2) / 2;
      const midY = (fh.y1 + fh.y2) / 2;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(midX - 14, midY - 16, 28, 13);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`#${fh.id}`, midX, midY - 6);
    }

    // Ladders
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.5;
    for (const ladder of map.ladders) {
      ctx.strokeRect(
        ladder.x - 18,
        ladder.topY,
        36,
        ladder.bottomY - ladder.topY
      );
    }

    // Mob hurtboxes
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 2;
    for (const mob of mobs) {
      if (!mob.isAlive) continue;
      const r = mob.body.getRect();
      ctx.strokeRect(r.x, r.y, r.width, r.height);
    }

    // Player hurtbox
    const pRect = player.getHurtbox();
    ctx.strokeStyle = '#a3e635';
    ctx.lineWidth = 2;
    ctx.strokeRect(pRect.x, pRect.y, pRect.width, pRect.height);

    // Player foot origin dot
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(player.body.x, player.body.y, 4, 0, Math.PI * 2);
    ctx.fill();

    // Active skill hitbox
    if (player.activeAttack) {
      const hb = player.activeAttack.hitbox;
      ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.fillRect(hb.x, hb.y, hb.width, hb.height);
      ctx.strokeRect(hb.x, hb.y, hb.width, hb.height);
    }

    ctx.restore();

    // Screen-space telemetry box
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.fillRect(12, 12, 245, 118);
    ctx.strokeRect(12, 12, 245, 118);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('DEBUG OVERLAY (F1)', 22, 30);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '11px monospace';
    const fhId = player.body.currentFoothold?.id ?? 'AIR';
    ctx.fillText(`FSM State : ${player.state}`, 22, 48);
    ctx.fillText(`Position  : (${Math.round(player.body.x)}, ${Math.round(player.body.y)})`, 22, 64);
    ctx.fillText(`Velocity  : (${Math.round(player.body.vx)}, ${Math.round(player.body.vy)})`, 22, 80);
    ctx.fillText(`Foothold  : #${fhId} (grounded=${player.body.grounded})`, 22, 96);
    ctx.fillText(`i-Frames  : ${player.invulnTimer.toFixed(2)}s`, 22, 112);
    ctx.restore();
  }
}
