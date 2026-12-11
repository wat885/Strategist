import React, { useState } from 'react';
import {
  DUEL_ACTION_SPECS,
  DUEL_STANCE_SPECS,
  DuelAction,
  DuelStance,
  DuelState,
  formatOfficerName,
  GameState,
  NameDisplayMode,
} from '@san11/core';

interface DuelModalProps {
  state: GameState;
  duel: DuelState;
  nameDisplayMode: NameDisplayMode;
  onPlayRound: (stance: DuelStance, action: DuelAction) => void;
  onFinish: () => void;
}

export const DuelModal: React.FC<DuelModalProps> = ({
  state,
  duel,
  nameDisplayMode,
  onPlayRound,
  onFinish,
}) => {
  const [stance, setStance] = useState<DuelStance>('balanced');
  const pActive = duel.playerTeam[duel.playerActiveIdx];
  const eActive = duel.enemyTeam[duel.enemyActiveIdx];
  const hasStandbyDeputy = duel.playerTeam.some((f, i) => i !== duel.playerActiveIdx && !f.knockedOut);
  const labelFor = (personId: number, fallback: string) =>
    state.persons[personId] ? formatOfficerName(state.persons[personId], nameDisplayMode) : fallback;

  return (
    <div className="modal-backdrop">
      <div className="modal-card" style={{ width: 'min(760px, 95vw)' }}>
        <div className="panel-header" style={{ background: 'rgba(185, 28, 28, 0.25)' }}>
          <span className="panel-title">
            ⚔️ สนามดวลตัวต่อตัว (3v3 Tag-Team Duel) · ยกที่ {Math.min(duel.round, duel.maxRounds)}/{duel.maxRounds}
          </span>
          <span className="skill-badge">
            {duel.result === 'ongoing'
              ? 'กำลังปะทะ'
              : duel.result === 'player_win'
                ? '🏆 ฝ่ายเราชนะดวล!'
                : duel.result === 'enemy_win'
                  ? '💥 ฝ่ายเราพ่ายดวล'
                  : 'เสมอ'}
          </span>
        </div>

        <div className="panel-body" style={{ gap: 12 }}>
          {/* Arena: Player Fighter vs Enemy Fighter */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 12, alignItems: 'center' }}>
            {/* Player Side */}
            <div className="trace-card" style={{ borderColor: '#22c55e' }}>
              <div className="trace-title" style={{ color: '#4ade80' }}>
                <span>🛡️ {labelFor(pActive.personId, pActive.name)}</span>
                <span>WAR {pActive.war}</span>
              </div>
              <div style={{ fontSize: 11.5 }}>
                HP: <strong>{pActive.hp} / {pActive.maxHp}</strong>
              </div>
              <div className="duel-bar">
                <div
                  className="duel-bar-fill"
                  style={{
                    width: `${(pActive.hp / pActive.maxHp) * 100}%`,
                    background: '#22c55e',
                  }}
                />
              </div>
              <div style={{ fontSize: 11, color: '#facc15', marginTop: 4 }}>
                ⚡ Spirit: <strong>{duel.playerSpirit} / 300</strong>
              </div>
              <div className="duel-bar">
                <div
                  className="duel-bar-fill"
                  style={{
                    width: `${(duel.playerSpirit / 300) * 100}%`,
                    background: duel.playerSpirit >= 200 ? '#f59e0b' : '#38bdf8',
                  }}
                />
              </div>
              {/* Team Roster */}
              <div style={{ display: 'flex', gap: 4, marginTop: 6, flexWrap: 'wrap' }}>
                {duel.playerTeam.map((f, i) => (
                  <span
                    key={f.personId}
                    className="skill-badge"
                    style={{
                      opacity: f.knockedOut ? 0.35 : 1,
                      borderColor: i === duel.playerActiveIdx ? '#4ade80' : undefined,
                      color: i === duel.playerActiveIdx ? '#4ade80' : '#cbd5e1',
                    }}
                  >
                    {f.knockedOut ? '✖ ' : i === duel.playerActiveIdx ? '▶ ' : ''}
                    {labelFor(f.personId, f.name)} ({f.hp})
                  </span>
                ))}
              </div>
            </div>

            <div style={{ fontFamily: 'var(--font-serif)', fontSize: 22, color: '#facc15', fontWeight: 700 }}>
              VS
            </div>

            {/* Enemy Side */}
            <div className="trace-card" style={{ borderColor: '#ef4444' }}>
              <div className="trace-title" style={{ color: '#f87171' }}>
                <span>⚔️ {labelFor(eActive.personId, eActive.name)}</span>
                <span>WAR {eActive.war}</span>
              </div>
              <div style={{ fontSize: 11.5 }}>
                HP: <strong>{eActive.hp} / {eActive.maxHp}</strong>
              </div>
              <div className="duel-bar">
                <div
                  className="duel-bar-fill"
                  style={{
                    width: `${(eActive.hp / eActive.maxHp) * 100}%`,
                    background: '#ef4444',
                  }}
                />
              </div>
              <div style={{ fontSize: 11, color: '#fb923c', marginTop: 4 }}>
                ⚡ Spirit: <strong>{duel.enemySpirit} / 300</strong>
              </div>
              <div className="duel-bar">
                <div
                  className="duel-bar-fill"
                  style={{
                    width: `${(duel.enemySpirit / 300) * 100}%`,
                    background: '#fb923c',
                  }}
                />
              </div>
              {/* Enemy Team Roster */}
              <div style={{ display: 'flex', gap: 4, marginTop: 6, flexWrap: 'wrap' }}>
                {duel.enemyTeam.map((f, i) => (
                  <span
                    key={f.personId}
                    className="skill-badge"
                    style={{
                      opacity: f.knockedOut ? 0.35 : 1,
                      borderColor: i === duel.enemyActiveIdx ? '#f87171' : undefined,
                      color: i === duel.enemyActiveIdx ? '#fca5a5' : '#cbd5e1',
                    }}
                  >
                    {f.knockedOut ? '✖ ' : i === duel.enemyActiveIdx ? '▶ ' : ''}
                    {labelFor(f.personId, f.name)} ({f.hp})
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Controls */}
          {duel.result === 'ongoing' ? (
            <>
              <div>
                <div style={{ fontSize: 11.5, color: '#e5c07b', marginBottom: 5 }}>
                  1. เลือกกระบวนท่า (Stance):
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                  {(Object.keys(DUEL_STANCE_SPECS) as DuelStance[]).map((st) => {
                    const spec = DUEL_STANCE_SPECS[st];
                    return (
                      <button
                        key={st}
                        className={`btn ${stance === st ? 'btn-active' : ''}`}
                        style={{ flexDirection: 'column', alignItems: 'flex-start', padding: '6px 8px' }}
                        onClick={() => setStance(st)}
                      >
                        <strong>{spec.label}</strong>
                        <span style={{ fontSize: 10, color: '#a8a29e', textAlign: 'left' }}>{spec.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div style={{ fontSize: 11.5, color: '#e5c07b', marginBottom: 5 }}>
                  2. สั่งลงมือในยกนี้:
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                  {(['normal', 'critical', 'guardBreak', 'musou', 'tagOut'] as DuelAction[]).map((act) => {
                    const spec = DUEL_ACTION_SPECS[act];
                    const disabled =
                      duel.playerSpirit < spec.spiritCost ||
                      (act === 'tagOut' && !hasStandbyDeputy);
                    return (
                      <button
                        key={act}
                        disabled={disabled}
                        className={`btn ${act === 'musou' ? 'btn-primary' : act === 'tagOut' ? 'btn-jade' : ''}`}
                        style={{ flexDirection: 'column', alignItems: 'flex-start', padding: '7px 9px' }}
                        onClick={() => onPlayRound(stance, act)}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                          <strong>{spec.label}</strong>
                          {spec.spiritCost > 0 && <span style={{ color: '#facc15' }}>{spec.spiritCost} SP</span>}
                        </div>
                        <span style={{ fontSize: 10, color: '#cbd5e1', textAlign: 'left' }}>{spec.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div style={{ textAlign: 'center', padding: '8px 0' }}>
              <button className="btn btn-primary" style={{ padding: '9px 22px', fontSize: 13.5 }} onClick={onFinish}>
                {duel.result === 'player_win'
                  ? '🏆 รับชัยชนะและกลับสู่สมรภูมิ!'
                  : 'กลับสู่สมรภูมิ'}
              </button>
            </div>
          )}

          {/* Round Log */}
          <div style={{ maxHeight: 130, overflowY: 'auto', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: 6 }}>
            {duel.logs.length === 0 ? (
              <div style={{ fontSize: 11.5, color: '#a8a29e' }}>
                เลือกกระบวนท่าแล้วกดปะทะ — สะสม Spirit 100/200 เพื่อปล่อยท่าไม้ตาย หรือสลับรองแม่ทัพลงมาประสานศึก!
              </div>
            ) : (
              duel.logs.map((l) => (
                <div key={l.round} className="log-entry log-combat">
                  {l.summary}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
