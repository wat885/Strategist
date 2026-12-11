import React, { useState } from 'react';
import {
  formatDateLabel,
  GameState,
  HOOK_PRESETS,
  HookPresetId,
  NAME_MODE_LABELS,
  NameDisplayMode,
} from '@san11/core';

const WIND_ARROWS = ['→ ตะวันออก', '↘ ตอ./ใต้', '↙ ตต./ใต้', '← ตะวันตก', '↖ ตต./เหนือ', '↗ ตอ./เหนือ'];

interface TopBarProps {
  state: GameState;
  rendererMode: 'pixi25d' | 'three3d';
  nameDisplayMode: NameDisplayMode;
  showZoc: boolean;
  showTerritory: boolean;
  showPassability: boolean;
  showGrid: boolean;
  showInspector: boolean;
  isMuted: boolean;
  onToggleRendererMode: () => void;
  onCycleNameDisplayMode: () => void;
  onToggleZoc: () => void;
  onToggleTerritory: () => void;
  onTogglePassability: () => void;
  onToggleGrid: () => void;
  onToggleInspector: () => void;
  onToggleMute: () => void;
  onSwitchPreset: (preset: HookPresetId) => void;
  onOpenTechTree: () => void;
  onOpenDiplomacy: () => void;
  onOpenCodex: () => void;
  onOpenModEditor: () => void;
  onOpenScenario: () => void;
  onOpenSaveLoad: () => void;
  onEndTurn: () => void;
  onFocusCapital: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  state,
  rendererMode,
  nameDisplayMode,
  showZoc,
  showTerritory,
  showPassability,
  showGrid,
  showInspector,
  isMuted,
  onToggleRendererMode,
  onCycleNameDisplayMode,
  onToggleZoc,
  onToggleTerritory,
  onTogglePassability,
  onToggleGrid,
  onToggleInspector,
  onToggleMute,
  onSwitchPreset,
  onOpenTechTree,
  onOpenDiplomacy,
  onOpenCodex,
  onOpenModEditor,
  onOpenScenario,
  onOpenSaveLoad,
  onEndTurn,
  onFocusCapital,
}) => {
  const activeForce = state.forces[state.activeForceId];
  const isPlayerTurn = activeForce && !activeForce.isAI;
  const [menuOpen, setMenuOpen] = useState(false);

  const runAndCloseMenu = (fn: () => void) => () => {
    setMenuOpen(false);
    fn();
  };

  return (
    <header className="top-bar">
      {/* Row 1: Brand, Date, Active Force, Resources, Mobile Menu & End Turn */}
      <div className="top-bar-row top-bar-primary-row">
        <div className="top-group">
          <div className="brand-badge">
            <span>สามก๊ก XI · San11-RE</span>
            <span className="brand-tag">v2.2</span>
          </div>
          <div className="pill pill-gold">📅 {formatDateLabel(state.date)}</div>
          <div className="pill desktop-only-pill">🌬️ ลม {WIND_ARROWS[state.date.windDir]}</div>
          {activeForce && (
            <div className="pill" style={{ borderColor: activeForce.color }}>
              <span
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: '50%',
                  background: activeForce.color,
                  display: 'inline-block',
                }}
              />
              <strong>{activeForce.name}</strong>
            </div>
          )}
          <div className="pill pill-gold">⚡ AP {activeForce?.ap ?? 0}/{activeForce?.maxAp ?? 255}</div>
          <div className="pill desktop-only-pill" style={{ color: '#7dd3fc' }}>
            🔬 TP {activeForce?.tp ?? 0}
          </div>
        </div>

        <div className="top-group">
          <select
            className="preset-select desktop-only-pill"
            value={state.hookPreset}
            onChange={(e) => onSwitchPreset(e.target.value as HookPresetId)}
            title="สลับ PKHookRegistry Formula Preset แบบ PK2.2 / SIRE"
          >
            {Object.values(HOOK_PRESETS).map((p) => (
              <option key={p.id} value={p.id}>
                ⚙️ {p.label}
              </option>
            ))}
          </select>

          <button
            className={`btn mobile-menu-btn ${menuOpen ? 'btn-active' : ''}`}
            onClick={() => setMenuOpen((v) => !v)}
            title="เปิด/ปิดแถบเมนูทั้งหมด"
          >
            {menuOpen ? '✕ ปิด' : '☰ เมนู'}
          </button>

          <button
            className="btn btn-primary"
            disabled={!isPlayerTurn || state.winnerForceId !== null}
            onClick={onEndTurn}
          >
            จบเทิร์น ▶
          </button>
        </div>
      </div>

      {/* Row 2: All Feature Menus, Scenario/Hot-Seat, Save/Load & View Toggles (Collapsible Drawer on <= 900px) */}
      <div className={`top-bar-row top-bar-menu-row ${menuOpen ? 'is-open' : ''}`}>
        {menuOpen && (
          <div className="top-group" style={{ justifyContent: 'space-between' }}>
            <div className="pill">🌬️ ลม {WIND_ARROWS[state.date.windDir]}</div>
            <div className="pill" style={{ color: '#7dd3fc' }}>
              🔬 TP {activeForce?.tp ?? 0}
            </div>
            <select
              className="preset-select"
              style={{ flex: 1, minWidth: 140 }}
              value={state.hookPreset}
              onChange={(e) => onSwitchPreset(e.target.value as HookPresetId)}
            >
              {Object.values(HOOK_PRESETS).map((p) => (
                <option key={p.id} value={p.id}>
                  ⚙️ {p.label}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="top-group">
          <button
            className="btn btn-jade"
            onClick={runAndCloseMenu(onOpenScenario)}
            title="เปลี่ยนฉาก (48×48 / 64×48 / 200×200) · เลือกก๊ก · โหมด Hot-Seat"
          >
            🗺️ เปลี่ยนฉาก / Hot-Seat
          </button>
          <button className="btn" onClick={runAndCloseMenu(onOpenTechTree)} title="วิจัยเทคโนโลยี">
            📜 วิจัย Tech
          </button>
          <button
            className="btn"
            onClick={runAndCloseMenu(onOpenDiplomacy)}
            title="หอการทูต: พันธมิตร สงบศึก ส่งบรรณาการ ไถ่เชลย"
          >
            🕊️ การทูต
          </button>
          <button
            className="btn"
            onClick={runAndCloseMenu(onOpenCodex)}
            title="สารานุกรมขุนพล สกิล และประวัติสมรภูมิ"
          >
            📖 ขุนพล
          </button>
          <button
            className="btn"
            onClick={runAndCloseMenu(onOpenModEditor)}
            title="PKHook Mod Editor ปรับแก้สูตร San11PK สด ๆ"
          >
            🛠️ Mod สูตร
          </button>
          <button
            className="btn"
            onClick={runAndCloseMenu(onOpenSaveLoad)}
            title="บันทึก/โหลดเกม หรือส่งออก JSON Snapshot"
          >
            💾 เซฟ / โหลด
          </button>
          <button className="btn" onClick={runAndCloseMenu(onFocusCapital)} title="กลับไปยังฐานหลัก">
            🧭 ฐานหลัก
          </button>
          <button className="btn" onClick={onToggleMute} title={isMuted ? 'เปิดเสียงประกอบ' : 'ปิดเสียงประกอบ'}>
            {isMuted ? '🔇' : '🔊'}
          </button>
        </div>

        <div className="top-group">
          <button
            className="btn"
            onClick={onCycleNameDisplayMode}
            title="สลับภาษาชื่อตัวละคร/ขุนพล (ENG/ไทย · ไทย/ENG · ENG · ไทย)"
          >
            🌐 {NAME_MODE_LABELS[nameDisplayMode]}
          </button>
          <button
            className={`btn ${rendererMode === 'three3d' ? 'btn-active' : ''}`}
            onClick={onToggleRendererMode}
            title="สลับ Renderer ระหว่าง PixiJS 2.5D กับ Three.js 3D หมุนกล้อง 360° (ผ่าน IMapRenderer)"
          >
            {rendererMode === 'three3d' ? '🏔️ โหมด 3D (360°)' : '🗺️ โหมด 2.5D'}
          </button>
          <button className={`btn ${showZoc ? 'btn-active' : ''}`} onClick={onToggleZoc}>
            ZOC
          </button>
          <button className={`btn ${showTerritory ? 'btn-active' : ''}`} onClick={onToggleTerritory}>
            เขตแดน
          </button>
          <button
            className={`btn ${showPassability ? 'btn-active' : ''}`}
            onClick={onTogglePassability}
            title="ไฮไลต์หน้าผาเดินไม่ได้ (แดง), จุดลงน้ำ/ท่าเรือ (ฟ้า), และด่านคอขวด (ทอง)"
          >
            ⛰️ ทางผ่าน
          </button>
          <button className={`btn ${showGrid ? 'btn-active' : ''}`} onClick={onToggleGrid}>
            Grid
          </button>
          <button className={`btn ${showInspector ? 'btn-active' : ''}`} onClick={runAndCloseMenu(onToggleInspector)}>
            🔍 RE Inspector
          </button>
        </div>
      </div>
    </header>
  );
};
