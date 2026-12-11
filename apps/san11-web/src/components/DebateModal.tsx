import React from 'react';
import {
  DEBATE_TOPIC_LABELS,
  DebateState,
  formatOfficerName,
  GameState,
  NameDisplayMode,
} from '@san11/core';

interface DebateModalProps {
  state: GameState;
  debate: DebateState;
  nameDisplayMode: NameDisplayMode;
  onPlayCard: (cardId: string) => void;
  onFinish: () => void;
}

export const DebateModal: React.FC<DebateModalProps> = ({
  state,
  debate,
  nameDisplayMode,
  onPlayCard,
  onFinish,
}) => {
  const playerOff = state.persons[debate.playerOfficerId];
  const oppOff = state.persons[debate.targetOfficerId];
  const playerName = formatOfficerName(playerOff, nameDisplayMode);
  const oppName = formatOfficerName(oppOff, nameDisplayMode);

  return (
    <div className="modal-backdrop">
      <div className="modal-card" style={{ width: 'min(760px, 95vw)' }}>
        <div className="panel-header" style={{ background: 'rgba(109, 40, 217, 0.25)' }}>
          <span className="panel-title">
            🗣️ โต๊ะโต้วาทีเกลี้ยกล่อม (San11 Card Debate) · รอบที่ {debate.round}
          </span>
          <span className="skill-badge" style={{ color: '#facc15', borderColor: '#facc15' }}>
            หัวข้อปัจจุบัน: {DEBATE_TOPIC_LABELS[debate.topic]}
          </span>
        </div>

        <div className="panel-body" style={{ gap: 12 }}>
          {/* Debaters HP & Rage */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 12, alignItems: 'center' }}>
            <div className="trace-card" style={{ borderColor: '#38bdf8' }}>
              <div className="trace-title" style={{ color: '#7dd3fc' }}>
                <span>🎓 {playerName}</span>
                <span>INT {playerOff?.stats.int}</span>
              </div>
              <div style={{ fontSize: 11.5 }}>
                กำลังใจโต้วาที: <strong>{debate.playerHp} / {debate.playerMaxHp}</strong>
              </div>
              <div className="duel-bar">
                <div
                  className="duel-bar-fill"
                  style={{ width: `${(debate.playerHp / debate.playerMaxHp) * 100}%`, background: '#38bdf8' }}
                />
              </div>
              <div style={{ fontSize: 11, color: '#fb923c', marginTop: 4 }}>
                {debate.playerRageTurns > 0
                  ? `🔥 โหมดพิโรธทำงาน! (เหลือ ${debate.playerRageTurns} รอบ · ดาเมจ ×1.75)`
                  : `เกจโทสะ: ${debate.playerRage}/100`}
              </div>
              <div className="duel-bar">
                <div
                  className="duel-bar-fill"
                  style={{
                    width: `${debate.playerRageTurns > 0 ? 100 : debate.playerRage}%`,
                    background: debate.playerRageTurns > 0 ? '#f97316' : '#f59e0b',
                  }}
                />
              </div>
            </div>

            <div style={{ fontFamily: 'var(--font-serif)', fontSize: 20, color: '#c084fc', fontWeight: 700 }}>
              VS
            </div>

            <div className="trace-card" style={{ borderColor: '#c084fc' }}>
              <div className="trace-title" style={{ color: '#e9d5ff' }}>
                <span>🎯 {oppName}</span>
                <span>INT {oppOff?.stats.int}</span>
              </div>
              <div style={{ fontSize: 11.5 }}>
                กำลังใจโต้วาที: <strong>{debate.opponentHp} / {debate.opponentMaxHp}</strong>
              </div>
              <div className="duel-bar">
                <div
                  className="duel-bar-fill"
                  style={{ width: `${(debate.opponentHp / debate.opponentMaxHp) * 100}%`, background: '#c084fc' }}
                />
              </div>
              <div style={{ fontSize: 11, color: '#fb923c', marginTop: 4 }}>
                {debate.opponentRageTurns > 0
                  ? `🔥 คู่แข่งเข้าโหมดพิโรธ! (${debate.opponentRageTurns} รอบ)`
                  : `เกจโทสะคู่แข่ง: ${debate.opponentRage}/100`}
              </div>
              <div className="duel-bar">
                <div
                  className="duel-bar-fill"
                  style={{
                    width: `${debate.opponentRageTurns > 0 ? 100 : debate.opponentRage}%`,
                    background: '#f43f5e',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Player Hand of 5 Cards */}
          {debate.result === 'ongoing' ? (
            <div>
              <div style={{ fontSize: 11.5, color: '#e5c07b', marginBottom: 6 }}>
                เลือกการ์ดในมือ (การ์ดที่ตรงหัวข้อ <strong>[{DEBATE_TOPIC_LABELS[debate.topic]}]</strong> จะได้เปรียบมหาศาล!):
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 7 }}>
                {debate.playerHand.map((card) => {
                  const matchesTopic = card.kind === debate.topic;
                  const isSpecial = card.kind !== 'reason' && card.kind !== 'time' && card.kind !== 'story';
                  return (
                    <button
                      key={card.id}
                      className="btn"
                      style={{
                        flexDirection: 'column',
                        padding: '10px 6px',
                        minHeight: 74,
                        borderColor: matchesTopic ? '#facc15' : isSpecial ? '#c084fc' : undefined,
                        background: matchesTopic
                          ? 'rgba(250, 204, 21, 0.16)'
                          : isSpecial
                            ? 'rgba(192, 132, 252, 0.16)'
                            : undefined,
                      }}
                      onClick={() => onPlayCard(card.id)}
                    >
                      <strong style={{ fontSize: 12, color: matchesTopic ? '#fde047' : '#f1efe9' }}>
                        {card.label}
                      </strong>
                      <span style={{ fontSize: 10, color: '#a8a29e' }}>
                        {matchesTopic ? '★ ตรงหัวข้อ!' : isSpecial ? '✨ การ์ดพิเศษ' : 'นอกหัวข้อ'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '8px 0' }}>
              <button className="btn btn-primary" style={{ padding: '9px 22px', fontSize: 13.5 }} onClick={onFinish}>
                {debate.result === 'player_win'
                  ? `🎉 ชนะโต้วาที! รับตัว ${oppName} เข้าทัพ (+80 TP)`
                  : `จบการโต้วาที (${oppName} ยังไม่ยอมสวามิภักดิ์)`}
              </button>
            </div>
          )}

          {/* Logs */}
          <div style={{ maxHeight: 130, overflowY: 'auto', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: 6 }}>
            {debate.logs.length === 0 ? (
              <div style={{ fontSize: 11.5, color: '#a8a29e' }}>
                ลงการ์ดให้ตรงหัวข้อ หรือใช้ [เปลี่ยนประเด็น] พลิกเกม และสะสมโทสะให้เต็ม 100 เพื่อเข้าโหมดพิโรธ!
              </div>
            ) : (
              debate.logs.map((l) => (
                <div key={l.round} className="log-entry log-stratagem">
                  [รอบ {l.round} · {DEBATE_TOPIC_LABELS[l.topic]}] {l.summary}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
