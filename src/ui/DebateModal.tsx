import React, { useState } from 'react';
import { DEBATE_TOPIC_LABELS } from '../engine/debate';
import type { DebateState, GameState } from '../types/game';

interface DebateModalProps {
  state: GameState;
  debate: DebateState;
  onPlayCard: (cardId: string, useRageBurst: boolean) => void;
  onClose: () => void;
}

export const DebateModal: React.FC<DebateModalProps> = ({
  state,
  debate,
  onPlayCard,
  onClose,
}) => {
  const [useRage, setUseRage] = useState(false);
  const playerOff = state.officers[debate.playerOfficerId];
  const oppOff = state.officers[debate.targetOfficerId];
  const rageReady = debate.playerRage >= 100;

  return (
    <div className="modal-backdrop">
      <div className="scroll-modal">
        <div className="scroll-modal-header">
          <div>
            <h2 style={{ margin: 0 }}>ศึกโต้วาทีขุนพล (Debate — แบบ ROTK 11)</h2>
            <div className="muted">
              เลือกการ์ดให้ตรงกับ "หัวข้อโต้วาที" เพื่อพลังสูงสุด · การ์ดพิเศษช่วยหักล้างหรือฟื้นกำลังใจ
            </div>
          </div>
          <span className="faction-tag" style={{ background: 'var(--seal-red)' }}>
            ยกที่ {Math.min(5, debate.round)} / 5
          </span>
        </div>

        <div className="debate-arena">
          <div className="panel-card">
            <strong>{playerOff.name}</strong> <span className="muted">(INT {playerOff.stats.int})</span>
            <div className="muted">กำลังใจโต้วาที: {debate.playerHp}/{debate.playerMaxHp}</div>
            <div className="hp-bar">
              <div
                className="hp-fill"
                style={{ width: `${(debate.playerHp / debate.playerMaxHp) * 100}%`, background: 'var(--jade)' }}
              />
            </div>
            <div className="muted" style={{ marginTop: 6 }}>เกจโทสะ: {debate.playerRage}%</div>
            <div className="hp-bar">
              <div
                className="hp-fill"
                style={{ width: `${debate.playerRage}%`, background: 'var(--gold)' }}
              />
            </div>
          </div>

          <div style={{ textAlign: 'center' }}>
            <div className="muted">หัวข้อโต้วาทีปัจจุบัน</div>
            <div
              className="serif"
              style={{
                marginTop: 4,
                padding: '6px 12px',
                borderRadius: 8,
                background: '#2b241c',
                color: '#f8df9c',
                fontWeight: 700,
              }}
            >
              {DEBATE_TOPIC_LABELS[debate.topic]}
            </div>
          </div>

          <div className="panel-card">
            <strong>{oppOff.name}</strong> <span className="muted">(INT {oppOff.stats.int})</span>
            <div className="muted">กำลังใจโต้วาที: {debate.opponentHp}/{debate.opponentMaxHp}</div>
            <div className="hp-bar">
              <div
                className="hp-fill"
                style={{ width: `${(debate.opponentHp / debate.opponentMaxHp) * 100}%`, background: 'var(--indigo)' }}
              />
            </div>
            <div className="muted" style={{ marginTop: 6 }}>เกจโทสะ: {debate.opponentRage}%</div>
            <div className="hp-bar">
              <div
                className="hp-fill"
                style={{ width: `${debate.opponentRage}%`, background: 'var(--seal-red)' }}
              />
            </div>
          </div>
        </div>

        {debate.result === 'ongoing' ? (
          <div>
            {rageReady && (
              <div style={{ marginBottom: 8 }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, color: 'var(--seal-red)' }}>
                  <input type="checkbox" checked={useRage} onChange={(e) => setUseRage(e.target.checked)} />
                  ปลดปล่อย "โต้กลับโทสะ" (Rage Burst +พลังโต้วาทีมหาศาล!)
                </label>
              </div>
            )}
            <div className="muted">เลือกการ์ดวาทะบนมือ (กรอบสีเขียว = ตรงหัวข้อปัจจุบัน):</div>
            <div className="debate-cards">
              {debate.playerHand.map((card) => {
                const match = card.kind === debate.topic;
                return (
                  <button
                    key={card.id}
                    className={`debate-card ${match ? 'match-topic' : ''}`}
                    onClick={() => {
                      onPlayCard(card.id, useRage && rageReady);
                      setUseRage(false);
                    }}
                  >
                    <div className="serif" style={{ fontWeight: 700, fontSize: 13 }}>
                      {card.label}
                    </div>
                    <div className="muted" style={{ fontSize: 11, marginTop: 4 }}>
                      {match ? 'ตรงหัวข้อ!' : card.kind === 'shout' ? 'ข่มขวัญ' : card.kind === 'ignore' ? 'หักล้าง' : card.kind === 'calm' ? 'ฟื้นพลัง' : 'ต่างหัวข้อ'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div
            className="takeaway-box"
            style={{
              background: debate.result === 'player_win' ? '#e0efe6' : '#f7e1de',
              borderLeftColor: debate.result === 'player_win' ? 'var(--jade)' : 'var(--seal-red)',
            }}
          >
            <strong>
              {debate.result === 'player_win'
                ? `ชัยชนะ! ${oppOff.name} ยอมรับในสติปัญญาและเข้าร่วมกองทัพเล่าปี่แล้ว!`
                : `พ่ายแพ้ในการโต้วาที! ${oppOff.name} ยังไม่ยอมเข้าร่วมในครั้งนี้`}
            </strong>
            <div style={{ marginTop: 10 }}>
              <button className="btn btn-primary" onClick={onClose}>
                กลับสู่สมรภูมิ
              </button>
            </div>
          </div>
        )}

        {debate.logs.length > 0 && (
          <div style={{ marginTop: 14 }}>
            <strong style={{ fontSize: 13 }}>บันทึกการโต้วาที:</strong>
            <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12.5 }}>
              {debate.logs.map((l) => (
                <div key={l.round} className="codex-item" style={{ padding: '6px 10px', marginBottom: 0 }}>
                  <strong>ยก {l.round}:</strong> {l.summary}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
