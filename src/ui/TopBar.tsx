import React from 'react';
import { ALL_CHRONICLES } from '../engine/chronicles';
import { formatGameDate } from '../engine/city';
import type { GameState } from '../types/game';

interface TopBarProps {
  state: GameState;
  onOpenCodex: () => void;
  onSave: () => void;
  onLoad: () => void;
  onReset: () => void;
  onEndTurn: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  state,
  onOpenCodex,
  onSave,
  onLoad,
  onReset,
  onEndTurn,
}) => {
  const playerFaction = state.factions.shu;
  const shuCities = Object.values(state.cities).filter((c) => c.factionId === 'shu').length;
  const weiCities = Object.values(state.cities).filter((c) => c.factionId === 'wei').length;

  return (
    <header className="top-bar">
      <div className="brand-block">
        <div className="seal-stamp">策</div>
        <div>
          <h1 className="brand-title">Strategist — ศึกชิงเกงจิ๋ว</h1>
          <div className="brand-sub">{formatGameDate(state.date)} · เทิร์นที่ {state.turn}</div>
        </div>
      </div>

      <div className="status-pills">
        <div className="pill">
          AP: <strong>{playerFaction.ap} / {playerFaction.maxAp}</strong>
        </div>
        <div className="pill">
          เมืองเล่าปี่: <strong>{shuCities}</strong> | โจโฉ: <strong>{weiCities}</strong>
        </div>
      </div>

      <div className="top-actions">
        <button className="btn btn-gold btn-sm" onClick={onOpenCodex}>
          ตำราสามก๊ก ({state.unlockedChronicles.length}/{ALL_CHRONICLES.length})
        </button>
        <button className="btn btn-sm" onClick={onSave}>
          บันทึก
        </button>
        <button className="btn btn-sm" onClick={onLoad}>
          โหลด
        </button>
        <button className="btn btn-sm" onClick={onReset}>
          เริ่มใหม่
        </button>
        <button className="btn btn-danger" onClick={onEndTurn} disabled={Boolean(state.winnerFactionId)}>
          จบเทิร์น (10 วัน) →
        </button>
      </div>
    </header>
  );
};
