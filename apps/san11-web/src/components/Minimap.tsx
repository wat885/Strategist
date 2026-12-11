import React, { useEffect, useMemo, useRef } from 'react';
import { GameState, HexPos, TerrainId } from '@san11/core';
import { fbm2d, getSeasonalTerrainRGB, isHugeChinaScenario } from '../renderer/terrainArt.js';

interface MinimapProps {
  state: GameState;
  onFocusHex: (pos: HexPos) => void;
  onClose?: () => void;
}

const MINI_W = 200;
const MINI_H = 200;

export const Minimap: React.FC<MinimapProps> = ({ state, onFocusHex, onClose }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Cache seasonal terrain layer on offscreen canvas so moving units is instant!
  const terrainBackdrop = useMemo(() => {
    const off = document.createElement('canvas');
    off.width = MINI_W;
    off.height = MINI_H;
    const ctx = off.getContext('2d');
    if (!ctx) return off;

    const { width, height, tiles } = state.map;
    const isHuge = isHugeChinaScenario(state);
    const season = state.date.season;
    const img = ctx.createImageData(MINI_W, MINI_H);
    const data = img.data;

    for (let py = 0; py < MINI_H; py++) {
      const ty = Math.min(height - 1, Math.floor((py / MINI_H) * height));
      const latRatio = ty / Math.max(1, height - 1);
      for (let px = 0; px < MINI_W; px++) {
        const tx = Math.min(width - 1, Math.floor((px / MINI_W) * width));
        const tile = tiles[ty * width + tx];
        const n = fbm2d(tx * 0.14 + 3.1, ty * 0.14 + 7.4, 2);
        let [r, g, b] = getSeasonalTerrainRGB(tile.terrain, season, latRatio, n, isHuge);

        // Emphasize mountain ridges & roads subtly on minimap for instant strategic readability
        if (tile.terrain === TerrainId.Cliff) {
          r = Math.max(0, r - 18);
          g = Math.max(0, g - 16);
          b = Math.max(0, b - 14);
        } else if (tile.terrain === TerrainId.Road || tile.terrain === TerrainId.Bridge) {
          r = Math.min(255, r + 24);
          g = Math.min(255, g + 18);
          b = Math.min(255, b + 8);
        }

        const i = (py * MINI_W + px) * 4;
        data[i] = r;
        data[i + 1] = g;
        data[i + 2] = b;
        data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return off;
  }, [state.scenarioId, state.map.width, state.map.height, state.date.season]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height } = state.map;
    const cellW = MINI_W / width;
    const cellH = MINI_H / height;

    ctx.drawImage(terrainBackdrop, 0, 0);

    // Bases
    for (const b of Object.values(state.bases)) {
      const f = state.forces[b.forceId];
      const isNeutral = b.forceId === 0;
      ctx.fillStyle = isNeutral ? '#cbd5e1' : f?.color ?? '#ffffff';
      const sz = b.type === 'city' ? 6 : 3.8;
      ctx.fillRect(b.pos.x * cellW - sz / 2, b.pos.y * cellH - sz / 2, sz, sz);
      ctx.strokeStyle = isNeutral ? '#0f172a' : '#fef3c7';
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
      ctx.strokeStyle = '#090b0f';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }, [state, terrainBackdrop]);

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
      <div
        style={{
          fontSize: 10.5,
          color: '#e5c07b',
          marginBottom: 4,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 6,
        }}
      >
        <span>🗺️ {state.map.width}×{state.map.height}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <span className="desktop-only-pill" style={{ color: '#a8a29e' }}>
            คลิกเลื่อนกล้อง
          </span>
          {onClose && (
            <button
              className="btn mobile-menu-btn"
              style={{ padding: '1px 6px', fontSize: 10, minHeight: 20 }}
              onClick={onClose}
            >
              ✕
            </button>
          )}
        </div>
      </div>
      <canvas
        ref={canvasRef}
        width={MINI_W}
        height={MINI_H}
        onClick={handleClick}
        className="minimap-canvas"
      />
    </div>
  );
};
