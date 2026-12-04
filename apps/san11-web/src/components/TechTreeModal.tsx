import React from 'react';
import { GameState, TECH_TREE, TechId } from '@san11/core';

interface TechTreeModalProps {
  state: GameState;
  onResearch: (techId: TechId) => void;
  onClose: () => void;
}

export const TechTreeModal: React.FC<TechTreeModalProps> = ({
  state,
  onResearch,
  onClose,
}) => {
  const force = state.forces[state.activeForceId];
  if (!force) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="panel-header">
          <span className="panel-title">
            🔬 สายวิจัยเทคโนโลยี San11PK ({force.name} · TP: {force.tp} · AP: {force.ap})
          </span>
          <button className="btn" onClick={onClose}>
            ✕ ปิด
          </button>
        </div>
        <div className="panel-body">
          <div className="tech-grid">
            {TECH_TREE.map((t) => {
              const done = force.researchedTechs.includes(t.id);
              const prereqMet = !t.prerequisite || force.researchedTechs.includes(t.prerequisite);
              const canAfford = force.tp >= t.tpCost && force.ap >= 30 && prereqMet && !done && !force.isAI;

              return (
                <div key={t.id} className={`tech-node ${done ? 'researched' : ''}`}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ color: done ? '#4ade80' : '#e5c07b', fontSize: 12.5 }}>
                      {t.nameTh}
                    </strong>
                    <span style={{ fontSize: 10, color: '#94a3b8' }}>Lv.{t.tier}</span>
                  </div>
                  <div style={{ fontSize: 11, color: '#cbd5e1', minHeight: 30 }}>{t.summary}</div>
                  <div style={{ fontSize: 10.5, color: '#7dd3fc' }}>
                    TP {t.tpCost} · ทอง {t.goldCost} · AP 30
                  </div>
                  {done ? (
                    <span style={{ fontSize: 11, color: '#4ade80', fontWeight: 700 }}>✓ วิจัยแล้ว</span>
                  ) : (
                    <button
                      className="btn btn-primary"
                      disabled={!canAfford}
                      onClick={() => onResearch(t.id)}
                      style={{ marginTop: 2, padding: '3px 6px', fontSize: 11 }}
                    >
                      {prereqMet ? 'วิจัยเลย' : 'ต้องปลดขั้นก่อน'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
