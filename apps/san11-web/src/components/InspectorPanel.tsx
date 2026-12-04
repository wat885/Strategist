import React from 'react';
import {
  GameState,
  getPresetConfig,
  getTile,
  HexPos,
  isTileInEnemyZOC,
  TerrainId,
} from '@san11/core';

const TERRAIN_NAMES: Record<TerrainId, string> = {
  [TerrainId.Grass]: 'ทุ่งหญ้า (Grass)',
  [TerrainId.Earth]: 'พื้นดิน (Earth)',
  [TerrainId.Sand]: 'ทราย (Sand)',
  [TerrainId.Wetland]: 'หนองน้ำ (Wetland)',
  [TerrainId.Poison]: 'บึงพิษ (Poison)',
  [TerrainId.Forest]: 'ป่าทึบ (Forest)',
  [TerrainId.MountainPath]: 'ทางเขา (Mountain)',
  [TerrainId.Highland]: 'ที่ราบสูง (Highland)',
  [TerrainId.Ford]: 'หาดตื้น (Ford)',
  [TerrainId.Road]: 'ถนนหลวง (Road)',
  [TerrainId.Cliff]: 'หน้าผา (Impassable)',
  [TerrainId.River]: 'แม่น้ำ (River)',
  [TerrainId.Sea]: 'น่านน้ำลึก (Sea)',
  [TerrainId.Bridge]: 'สะพาน (Bridge)',
  [TerrainId.BaseTile]: 'ฐานที่มั่น (Base)',
  [TerrainId.DevSlot]: 'พื้นที่พัฒนา (DevSlot)',
  [TerrainId.Landing]: 'หาดลงเรือ (Landing · ขึ้น-ลงน้ำได้)',
};

interface InspectorPanelProps {
  state: GameState;
  hoveredPos: HexPos | null;
  onClose: () => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  state,
  hoveredPos,
  onClose,
}) => {
  const cfg = getPresetConfig(state.hookPreset, state.customHookOverrides);
  const hoveredTile = hoveredPos ? getTile(state.map, hoveredPos.x, hoveredPos.y) : null;
  const inZoc = hoveredPos ? isTileInEnemyZOC(state, hoveredPos, state.activeForceId) : false;
  const areaBase = hoveredTile && hoveredTile.areaId !== -1 ? state.bases[hoveredTile.areaId] : null;

  return (
    <aside className="hud-panel right-inspector">
      <div className="panel-header">
        <span className="panel-title">🔍 RE Formula Inspector (PK2.2 Hooks)</span>
        <button className="btn" onClick={onClose}>
          ✕
        </button>
      </div>

      <div className="panel-body">
        {/* Active Hook Preset Parameters */}
        <div className="trace-card">
          <div className="trace-title">
            <span>⚙️ Preset: {cfg.label}</span>
          </div>
          <div style={{ fontSize: 11, color: '#cbd5e1' }}>{cfg.description}</div>
          <div className="trace-step">
            <span className="trace-expr">FUNC_209 Crit / Atk² Div / Counter</span>
            <span className="trace-val">
              {cfg.critMultiplier}× / ÷{cfg.atkSqDivisor} / {cfg.advantageMultiplier}×
            </span>
          </div>
          <div className="trace-step">
            <span className="trace-expr">FUNC_206 เทพหยั่งรู้ Cap / FUNC_152 เสบียง</span>
            <span className="trace-val">
              {cfg.divineStrategyCap}% / {cfg.foodPer1000Troops} per 1k
            </span>
          </div>
        </div>

        {/* Live Hovered Hex Struct */}
        {hoveredTile && (
          <div className="trace-card" style={{ borderColor: 'rgba(229,192,123,0.4)' }}>
            <div className="trace-title" style={{ color: '#e5c07b' }}>
              <span>
                📍 Hex ({hoveredTile.x}, {hoveredTile.y}) · {TERRAIN_NAMES[hoveredTile.terrain]}
              </span>
            </div>
            <div className="trace-step">
              <span className="trace-expr">
                areaId={hoveredTile.areaId} ({areaBase?.name ?? 'อิสระ'}) · elev={hoveredTile.elevation}
              </span>
              <span className="trace-val" style={{ color: inZoc ? '#f87171' : '#4ade80' }}>
                {inZoc ? '⚠️ Enemy ZOC' : 'ZOC Free'}
              </span>
            </div>
          </div>
        )}

        {/* Recent Formula Traces */}
        <div style={{ fontSize: 11.5, fontWeight: 600, color: '#e5c07b', marginTop: 2 }}>
          สมการคำนวณล่าสุด ({state.traces.length})
        </div>
        {state.traces.length === 0 ? (
          <div style={{ color: '#a8a29e', fontSize: 12 }}>
            สั่งโจมตี, ใช้อุบาย, ออกศึก หรือจบเทิร์น เพื่อดูสมการคำนวณ Reverse Engineering แบบทีละบรรทัด
          </div>
        ) : (
          state.traces.slice(0, 8).map((tr) => (
            <div key={tr.id} className="trace-card">
              <div className="trace-title">
                <span>{tr.title}</span>
                <span style={{ color: '#facc15' }}>{tr.finalValue}</span>
              </div>
              <div style={{ fontSize: 11, color: '#94a3b8' }}>{tr.summary}</div>
              {tr.steps.map((st, idx) => (
                <div key={idx} className="trace-step">
                  <div>
                    <div style={{ fontSize: 11, color: '#e2e8f0' }}>{st.label}</div>
                    <div className="trace-expr">{st.expression}</div>
                  </div>
                  <span className="trace-val">{st.value}</span>
                </div>
              ))}
            </div>
          ))
        )}
      </div>
    </aside>
  );
};
