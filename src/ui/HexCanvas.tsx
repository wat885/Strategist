import React, { useEffect, useRef, useState } from 'react';
import { hexKey, hexToPixel, pixelToHex } from '../engine/hex';
import { BUILDINGS, TERRAIN_LABELS, UNIT_TYPES } from '../engine/traits';
import type { GameState, HexCoord, TerrainType, Tile } from '../types/game';

export interface HexHighlights {
  move: Set<string>;
  attack: Set<string>;
  stratagem: Set<string>;
  buildSlot: Set<string>;
}

interface HexCanvasProps {
  state: GameState;
  selectedHex: HexCoord | null;
  highlights: HexHighlights;
  onHexClick: (coord: HexCoord) => void;
}

const HEX_SIZE = 34;

function terrainFill(terrain: TerrainType): string {
  switch (terrain) {
    case 'plain':
      return '#ebe0c5';
    case 'forest':
      return '#c6d6b8';
    case 'mountain':
      return '#cfc4b1';
    case 'river':
      return '#8eb0c4';
    case 'bridge':
      return '#c6a777';
    case 'road':
      return '#dfd0ab';
    case 'city':
      return '#e6d4b3';
    case 'buildSlot':
      return '#f0e4c8';
    default:
      return '#ebe0c5';
  }
}

function drawHexPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    const px = cx + size * Math.cos(angle);
    const py = cy + size * Math.sin(angle);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawTerrainArtwork(ctx: CanvasRenderingContext2D, tile: Tile, cx: number, cy: number): void {
  if (tile.terrain === 'forest') {
    // Ink-wash trees
    ctx.fillStyle = '#53734a';
    const offsets = [
      [-9, 3],
      [0, -6],
      [9, 4],
    ];
    for (const [ox, oy] of offsets) {
      ctx.beginPath();
      ctx.arc(cx + ox, cy + oy, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(35, 50, 32, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
  } else if (tile.terrain === 'mountain') {
    // Chinese brush mountain peaks
    ctx.fillStyle = '#8b7f6e';
    ctx.beginPath();
    ctx.moveTo(cx - 17, cy + 12);
    ctx.lineTo(cx - 4, cy - 12);
    ctx.lineTo(cx + 8, cy + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6c6152';
    ctx.beginPath();
    ctx.moveTo(cx - 2, cy + 12);
    ctx.lineTo(cx + 9, cy - 8);
    ctx.lineTo(cx + 18, cy + 12);
    ctx.closePath();
    ctx.fill();
  } else if (tile.terrain === 'river') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy - 3);
    ctx.quadraticCurveTo(cx, cy - 8, cx + 12, cy - 3);
    ctx.moveTo(cx - 10, cy + 6);
    ctx.quadraticCurveTo(cx, cy + 2, cx + 10, cy + 6);
    ctx.stroke();
  } else if (tile.terrain === 'bridge') {
    ctx.fillStyle = '#8e6234';
    ctx.fillRect(cx - 14, cy - 5, 28, 10);
    ctx.strokeStyle = '#4e3214';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(cx - 14, cy - 5, 28, 10);
  } else if (tile.terrain === 'road') {
    ctx.fillStyle = 'rgba(150, 120, 74, 0.35)';
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (tile.terrain === 'buildSlot' && !tile.building) {
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = 'rgba(155, 115, 45, 0.55)';
    ctx.lineWidth = 1.2;
    drawHexPath(ctx, cx, cy, HEX_SIZE * 0.7);
    ctx.stroke();
    ctx.restore();
  }
}

export const HexCanvas: React.FC<HexCanvasProps> = ({
  state,
  selectedHex,
  highlights,
  onHexClick,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const hasAutoFittedRef = useRef(false);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [camera, setCamera] = useState({ x: 46, y: 42, zoom: 1 });
  const [hovered, setHovered] = useState<HexCoord | null>(null);
  const dragRef = useRef<{ dragging: boolean; moved: boolean; startX: number; startY: number; origX: number; origY: number }>({
    dragging: false,
    moved: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const computeFitCamera = (viewW: number, viewH: number) => {
    const tiles = Object.values(state.tiles);
    if (tiles.length === 0 || viewW <= 0 || viewH <= 0) {
      return { x: 46, y: 42, zoom: 1 };
    }
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const tile of tiles) {
      const { x, y } = hexToPixel(tile, HEX_SIZE);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const padHex = HEX_SIZE * 1.15;
    minX -= padHex;
    maxX += padHex;
    minY -= padHex;
    maxY += padHex;

    const mapW = maxX - minX;
    const mapH = maxY - minY;
    const margin = 24;
    const zoom = Math.max(
      0.55,
      Math.min(2.2, Math.min((viewW - margin * 2) / mapW, (viewH - margin * 2) / mapH))
    );
    const x = (viewW - mapW * zoom) / 2 - minX * zoom;
    const y = (viewH - mapH * zoom) / 2 - minY * zoom;
    return { x, y, zoom };
  };

  // Track container size reliably via ResizeObserver (handles window resize, DevTools, layout shifts)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.floor(rect.width);
      const h = Math.floor(rect.height);
      if (w <= 0 || h <= 0) return;

      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = window.devicePixelRatio || 1;
        const targetW = Math.floor(w * dpr);
        const targetH = Math.floor(h * dpr);
        if (canvas.width !== targetW) canvas.width = targetW;
        if (canvas.height !== targetH) canvas.height = targetH;
      }

      setViewport({ width: w, height: h });
      if (!hasAutoFittedRef.current) {
        hasAutoFittedRef.current = true;
        setCamera(computeFitCamera(w, h));
      }
    };

    syncSize();
    const observer = new ResizeObserver(syncSize);
    observer.observe(container);
    window.addEventListener('resize', syncSize);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', syncSize);
    };
  }, []);

  // Main render loop (also animates fire & floating damage text)
  useEffect(() => {
    let rafId = 0;

    const render = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;

      const dpr = window.devicePixelRatio || 1;
      const cw = Math.floor(container.clientWidth);
      const ch = Math.floor(container.clientHeight);
      if (cw > 0 && ch > 0) {
        const expectedW = Math.floor(cw * dpr);
        const expectedH = Math.floor(ch * dpr);
        if (canvas.width !== expectedW) canvas.width = expectedW;
        if (canvas.height !== expectedH) canvas.height = expectedH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const width = canvas.width / dpr;
      const height = canvas.height / dpr;
      const now = Date.now();

      ctx.save();
      ctx.scale(dpr, dpr);

      // Rice-paper backdrop
      ctx.fillStyle = '#e7dbc2';
      ctx.fillRect(0, 0, width, height);

      ctx.translate(camera.x, camera.y);
      ctx.scale(camera.zoom, camera.zoom);

      // 1. Draw tiles
      for (const tile of Object.values(state.tiles)) {
        const key = hexKey(tile);
        const { x, y } = hexToPixel(tile, HEX_SIZE);

        drawHexPath(ctx, x, y, HEX_SIZE);
        ctx.fillStyle = terrainFill(tile.terrain);
        ctx.fill();
        ctx.strokeStyle = 'rgba(65, 53, 38, 0.28)';
        ctx.lineWidth = 1;
        ctx.stroke();

        drawTerrainArtwork(ctx, tile, x, y);

        // Highlights
        if (highlights.move.has(key)) {
          drawHexPath(ctx, x, y, HEX_SIZE - 1);
          ctx.fillStyle = 'rgba(47, 107, 79, 0.3)';
          ctx.fill();
          ctx.strokeStyle = '#2f6b4f';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        if (highlights.buildSlot.has(key)) {
          drawHexPath(ctx, x, y, HEX_SIZE - 1);
          ctx.fillStyle = 'rgba(184, 135, 40, 0.34)';
          ctx.fill();
          ctx.strokeStyle = '#b88728';
          ctx.lineWidth = 2.2;
          ctx.stroke();
        }
        if (highlights.attack.has(key)) {
          drawHexPath(ctx, x, y, HEX_SIZE - 1);
          ctx.fillStyle = 'rgba(166, 52, 41, 0.34)';
          ctx.fill();
          ctx.strokeStyle = '#a63429';
          ctx.lineWidth = 2.4;
          ctx.stroke();
        }
        if (highlights.stratagem.has(key)) {
          drawHexPath(ctx, x, y, HEX_SIZE - 1);
          ctx.fillStyle = 'rgba(218, 132, 28, 0.35)';
          ctx.fill();
          ctx.strokeStyle = '#c26d10';
          ctx.lineWidth = 2.2;
          ctx.stroke();
        }

        // Building icon on tile
        if (tile.building) {
          const bInfo = BUILDINGS[tile.building.type];
          const fac = state.factions[tile.building.factionId];
          ctx.fillStyle = fac?.color ?? '#555';
          ctx.beginPath();
          ctx.roundRect(x - 19, y - 10, 38, 20, 5);
          ctx.fill();
          ctx.strokeStyle = '#f9eed7';
          ctx.lineWidth = 1.2;
          ctx.stroke();

          ctx.fillStyle = '#fff9ec';
          ctx.font = 'bold 10.5px Sarabun, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(bInfo.shortLabel, x, y);
        }

        // Burning fire animation
        if (tile.fireTurns > 0) {
          const flicker = Math.sin(now / 120 + tile.q * 2 + tile.r) * 3;
          ctx.fillStyle = 'rgba(235, 92, 24, 0.72)';
          ctx.beginPath();
          ctx.arc(x, y - 2, 14 + flicker * 0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255, 214, 70, 0.85)';
          ctx.beginPath();
          ctx.arc(x, y + 1, 7 + flicker * 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 2. Draw Cities
      for (const city of Object.values(state.cities)) {
        const { x, y } = hexToPixel(city, HEX_SIZE);
        const faction = state.factions[city.factionId];

        // Pagoda / Castle walls
        ctx.fillStyle = '#40382e';
        ctx.fillRect(x - 18, y - 10, 36, 20);
        ctx.fillStyle = faction?.color ?? '#444';
        ctx.beginPath();
        ctx.moveTo(x - 22, y - 8);
        ctx.lineTo(x, y - 24);
        ctx.lineTo(x + 22, y - 8);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#f8ecd4';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // City name plate
        ctx.fillStyle = 'rgba(28, 24, 19, 0.9)';
        ctx.beginPath();
        ctx.roundRect(x - 26, y + 8, 52, 16, 4);
        ctx.fill();
        ctx.fillStyle = '#f9e6ba';
        ctx.font = 'bold 11px "Noto Serif Thai", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(city.name, x, y + 16);

        // City HP bar
        const hpRatio = Math.max(0, city.hp / city.maxHp);
        ctx.fillStyle = '#332c24';
        ctx.fillRect(x - 18, y - 29, 36, 4);
        ctx.fillStyle = hpRatio > 0.4 ? '#e6b84c' : '#d64535';
        ctx.fillRect(x - 18, y - 29, 36 * hpRatio, 4);
      }

      // 3. Draw Deployed Units
      for (const unit of Object.values(state.units)) {
        const { x, y } = hexToPixel(unit, HEX_SIZE);
        const faction = state.factions[unit.factionId];
        const officer = state.officers[unit.officerId];
        const uInfo = UNIT_TYPES[unit.unitType];

        // Unit seal circle
        ctx.fillStyle = faction?.color ?? '#444';
        ctx.beginPath();
        ctx.arc(x, y - 2, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = unit.hasActed ? 1.5 : 2.8;
        ctx.strokeStyle = unit.confusedTurns > 0 ? '#f4b41a' : unit.hasActed ? '#999' : '#fff8e7';
        ctx.stroke();

        // Officer name + weapon short
        ctx.fillStyle = '#fff9ec';
        ctx.font = 'bold 10.5px "Noto Serif Thai", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(officer?.name.slice(0, 5) ?? '', x, y - 6);

        ctx.fillStyle = '#f7df9d';
        ctx.font = 'bold 9.5px Sarabun, sans-serif';
        ctx.fillText(uInfo.shortName, x, y + 6);

        // Troops badge below unit
        ctx.fillStyle = 'rgba(20, 18, 15, 0.88)';
        ctx.beginPath();
        ctx.roundRect(x - 20, y + 15, 40, 12, 3);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '10px Sarabun, sans-serif';
        ctx.fillText(String(unit.troops), x, y + 21);

        if (unit.confusedTurns > 0) {
          ctx.fillStyle = '#ffcf40';
          ctx.font = 'bold 12px sans-serif';
          ctx.fillText('สับสน!', x, y - 24);
        }
      }

      // 4. Selection & Hover outlines
      if (selectedHex) {
        const { x, y } = hexToPixel(selectedHex, HEX_SIZE);
        drawHexPath(ctx, x, y, HEX_SIZE - 1);
        ctx.strokeStyle = '#a63429';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      if (hovered) {
        const { x, y } = hexToPixel(hovered, HEX_SIZE);
        drawHexPath(ctx, x, y, HEX_SIZE - 2);
        ctx.strokeStyle = 'rgba(31, 28, 24, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      // 5. Floating combat/stratagem text effects
      for (const fx of state.effects) {
        const age = now - fx.createdAt;
        if (age > 2400) continue;
        const { x, y } = hexToPixel(fx, HEX_SIZE);
        const alpha = Math.max(0, 1 - age / 2400);
        const lift = (age / 2400) * 28;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = 'bold 13px "Noto Serif Thai", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#1a1612';
        ctx.fillText(fx.text, x + 1, y - 20 - lift + 1);
        ctx.fillStyle = fx.color;
        ctx.fillText(fx.text, x, y - 20 - lift);
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [state, selectedHex, highlights, camera, hovered, viewport]);

  const screenToHex = (clientX: number, clientY: number): HexCoord | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const worldX = (clientX - rect.left - camera.x) / camera.zoom;
    const worldY = (clientY - rect.top - camera.y) / camera.zoom;
    const coord = pixelToHex(worldX, worldY, HEX_SIZE);
    return state.tiles[hexKey(coord)] ? coord : null;
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    dragRef.current = {
      dragging: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origX: camera.x,
      origY: camera.y,
    };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (dragRef.current.dragging) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragRef.current.moved = true;
      setCamera((c) => ({ ...c, x: dragRef.current.origX + dx, y: dragRef.current.origY + dy }));
      return;
    }
    setHovered(screenToHex(e.clientX, e.clientY));
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    const wasDrag = dragRef.current.moved;
    dragRef.current.dragging = false;
    if (!wasDrag) {
      const coord = screenToHex(e.clientX, e.clientY);
      if (coord) onHexClick(coord);
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    setCamera((c) => ({ ...c, zoom: Math.max(0.55, Math.min(2.4, c.zoom * factor)) }));
  };

  const hoveredTile = hovered ? state.tiles[hexKey(hovered)] : null;

  return (
    <div ref={containerRef} className="map-stage">
      <canvas
        ref={canvasRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => {
          dragRef.current.dragging = false;
          setHovered(null);
        }}
        onWheel={handleWheel}
        style={{ cursor: dragRef.current.dragging ? 'grabbing' : 'pointer' }}
      />

      <div className="map-legend">
        <div className="legend-row">
          <span className="legend-dot" style={{ background: '#2f6b4f' }} /> ฝ่ายเล่าปี่ (ผู้เล่น)
        </div>
        <div className="legend-row">
          <span className="legend-dot" style={{ background: '#2d4c7a' }} /> ฝ่ายโจโฉ (AI)
        </div>
        <div className="legend-row">
          <span className="legend-dot" style={{ background: '#c6d6b8' }} /> ป่าทึบ (วางเพลิงลามได้)
        </div>
        {hoveredTile && (
          <div style={{ marginTop: 4, borderTop: '1px solid rgba(0,0,0,0.12)', paddingTop: 4 }}>
            <strong>พิกัด ({hoveredTile.col},{hoveredTile.row}):</strong> {TERRAIN_LABELS[hoveredTile.terrain]}
          </div>
        )}
      </div>

      <div className="map-controls">
        <button className="btn btn-sm" onClick={() => setCamera((c) => ({ ...c, zoom: Math.min(2.4, c.zoom + 0.15) }))}>
          + ซูม
        </button>
        <button className="btn btn-sm" onClick={() => setCamera((c) => ({ ...c, zoom: Math.max(0.55, c.zoom - 0.15) }))}>
          - ย่อ
        </button>
        <button
          className="btn btn-sm"
          onClick={() => {
            const container = containerRef.current;
            const w = container?.clientWidth || viewport.width;
            const h = container?.clientHeight || viewport.height;
            setCamera(computeFitCamera(w, h));
          }}
        >
          เต็มจอ / จัดกึ่งกลาง
        </button>
      </div>
    </div>
  );
};
