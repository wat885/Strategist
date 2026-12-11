import React, { useEffect, useRef } from 'react';
import { GameState, HexPos, TerrainId } from '@san11/core';

interface MinimapProps {
  state: GameState;
  onFocusHex: (pos: HexPos) => void;
}

const MINI_W = 192;
const MINI_H = 192;

export const Minimap: React.FC<MinimapProps> = ({ state, onFocusHex }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height, tiles } = state.map;
    const cellW = MINI_W / width;
    const cellH = MINI_H / height;

    ctx.fillStyle = '#111519';
    ctx.fillRect(0, 0, MINI_W, MINI_H);

    for (const t of tiles) {
      let color = '#465c42';
      if (t.terrain === TerrainId.River || t.terrain === TerrainId.Sea) color = '#1e4e68';
      else if (t.terrain === TerrainId.Cliff) color = '#1c2026';
      else if (t.terrain === TerrainId.Landing || t.terrain === TerrainId.Ford) color = '#d6bd82';
      else if (t.terrain === TerrainId.Forest) color = '#27422d';
      else if (t.terrain === TerrainId.Road || t.terrain === TerrainId.Bridge) color = '#857355';
      else if (t.terrain === TerrainId.Sand) color = '#8a7a56';
      ctx.fillStyle = color;
      ctx.fillRect(t.x * cellW, t.y * cellH, Math.ceil(cellW), Math.ceil(cellH));
    }

    // Bases
    for (const b of Object.values(state.bases)) {
      const f = state.forces[b.forceId];
      const isNeutral = b.forceId === 0;
      ctx.fillStyle = isNeutral ? '#94a3b8' : f?.color ?? '#ffffff';
      const sz = b.type === 'city' ? 5.5 : 3.5;
      ctx.fillRect(b.pos.x * cellW - sz / 2, b.pos.y * cellH - sz / 2, sz, sz);
      ctx.strokeStyle = isNeutral ? '#1e293b' : '#fef3c7';
      ctx.lineWidth = 1;
      ctx.strokeRect(b.pos.x * cellW - sz / 2, b.pos.y * cellH - sz / 2, sz, sz);
    }

    // Units
    for (const u of Object.values(state.units)) {
      const f = state.forces[u.forceId];
      ctx.fillStyle = f?.accentColor ?? '#ffffff';
      ctx.beginPath();
      ctx.arc(u.pos.x * cellW + cellW / 2, u.pos.y * cellH + cellH / 2, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [state]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const ry = (e.clientY - rect.top) / rect.height;
    const x = Math.max(0, Math.min(state.map.width - 1, Math.floor(rx * state.map.width)));
    const y = Math.max(0, Math.min(state.map.height - 1, Math.floor(ry * state.map.height)));
    onFocusHex({ x, y });
  };

  return (
    <div className="hud-panel bottom-minimap">
      <div style={{ fontSize: 10.5, color: '#e5c07b', marginBottom: 4, display: 'flex', justifyContent: 'space-between' }}>
        <span>🗺️ แผนที่ยุทธศาสตร์ {state.map.width}×{state.map.height}</span>
        <span style={{ color: '#a8a29e' }}>คลิกเพื่อเลื่อนกล้อง</span>
      </div>
      <canvas
        ref={canvasRef}
        width={MINI_W}
        height={MINI_H}
        onClick={handleClick}
        style={{ display: 'block', borderRadius: 4, cursor: 'crosshair', border: '1px solid rgba(229,192,123,0.35)' }}
      />
    </div>
  );
};
