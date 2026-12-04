import React, { useState } from 'react';
import { ALL_CHRONICLES } from '../engine/chronicles';
import { TRAITS } from '../engine/traits';
import type { GameState } from '../types/game';

interface CodexModalProps {
  state: GameState;
  onClose: () => void;
}

export const CodexModal: React.FC<CodexModalProps> = ({ state, onClose }) => {
  const [tab, setTab] = useState<'chronicles' | 'officers'>('chronicles');

  return (
    <div className="modal-backdrop">
      <div className="scroll-modal" style={{ width: 'min(760px, 96vw)' }}>
        <div className="scroll-modal-header">
          <div>
            <h2 style={{ margin: 0 }}>ตำราสามก๊กและยุทธศาสตร์ (Codex)</h2>
            <div className="muted">
              รวมบันทึกประวัติศาสตร์สามก๊ก หลักพิชัยสงคราม และประวัติขุนพลในศึกชิงเกงจิ๋ว
            </div>
          </div>
          <button className="btn btn-sm" onClick={onClose}>
            ปิด
          </button>
        </div>

        <div className="tab-row">
          <button
            className={`btn btn-sm ${tab === 'chronicles' ? 'btn-primary' : ''}`}
            onClick={() => setTab('chronicles')}
          >
            บันทึกประวัติศาสตร์และยุทธศาสตร์ ({state.unlockedChronicles.length}/{ALL_CHRONICLES.length})
          </button>
          <button
            className={`btn btn-sm ${tab === 'officers' ? 'btn-primary' : ''}`}
            onClick={() => setTab('officers')}
          >
            ทำเนียบขุนพล ({Object.keys(state.officers).length} นาย)
          </button>
        </div>

        {tab === 'chronicles' ? (
          <div>
            {ALL_CHRONICLES.map((entry) => {
              const unlocked = state.unlockedChronicles.includes(entry.id);
              return (
                <div key={entry.id} className="codex-item" style={{ opacity: unlocked ? 1 : 0.6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong className="serif" style={{ fontSize: 15 }}>
                      {unlocked ? entry.title : '🔒 [ยังไม่ปลดล็อก — เล่นศึกต่อเพื่อค้นพบ]'}
                    </strong>
                    <span
                      className="faction-tag"
                      style={{ background: entry.category === 'history' ? 'var(--seal-red)' : 'var(--indigo)' }}
                    >
                      {entry.category === 'history' ? 'ประวัติศาสตร์' : 'ยุทธศาสตร์'}
                    </span>
                  </div>
                  {unlocked && (
                    <>
                      <p style={{ fontSize: 13.5, lineHeight: 1.6, margin: '8px 0 6px' }}>{entry.narrative}</p>
                      <div className="takeaway-box" style={{ marginTop: 6, fontSize: 13 }}>
                        {entry.strategicTakeaway}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div>
            {Object.values(state.officers).map((off) => {
              const trait = TRAITS[off.traitId];
              const fac = off.factionId ? state.factions[off.factionId] : null;
              return (
                <div key={off.id} className="codex-item">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <strong className="serif" style={{ fontSize: 15 }}>
                        {off.name} ({off.chineseName})
                      </strong>{' '}
                      <span className="muted">
                        · นำ {off.stats.lead} / บู๊ {off.stats.war} / ปัญญา {off.stats.int} / บริหาร {off.stats.pol} / เสน่ห์ {off.stats.cha}
                      </span>
                    </div>
                    <span className="faction-tag" style={{ background: fac?.color ?? '#777' }}>
                      {fac ? fac.shortName : 'อิสระ'}
                    </span>
                  </div>
                  <p style={{ fontSize: 13.5, lineHeight: 1.55, margin: '6px 0' }}>{off.bio}</p>
                  <div className="trait-box" style={{ marginBottom: 0 }}>
                    <strong>สกิลติดตัว — {trait.name}:</strong> {trait.description}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
