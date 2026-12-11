import React, { useMemo, useState } from 'react';
import {
  formatOfficerName,
  GameState,
  getDiplomacyLabel,
  getDiplomacyRelation,
  NameDisplayMode,
} from '@san11/core';

interface DiplomacyModalProps {
  state: GameState;
  nameDisplayMode: NameDisplayMode;
  onSendGift: (targetForceId: number, envoyId: number) => void;
  onProposeTruce: (targetForceId: number, envoyId: number) => void;
  onProposeAlliance: (targetForceId: number, envoyId: number) => void;
  onBreakDiplomacy: (targetForceId: number) => void;
  onRansomCaptive: (captivePersonId: number) => void;
  onClose: () => void;
}

export const DiplomacyModal: React.FC<DiplomacyModalProps> = ({
  state,
  nameDisplayMode,
  onSendGift,
  onProposeTruce,
  onProposeAlliance,
  onBreakDiplomacy,
  onRansomCaptive,
  onClose,
}) => {
  const myForce = state.forces[state.activeForceId];

  const readyEnvoys = useMemo(
    () =>
      Object.values(state.persons)
        .filter((p) => p.forceId === myForce?.id && p.status === 'active' && !p.actionDone)
        .sort((a, b) => b.stats.cha + b.stats.pol - (a.stats.cha + a.stats.pol)),
    [state.persons, myForce?.id]
  );

  const [selectedEnvoyId, setSelectedEnvoyId] = useState<number>(readyEnvoys[0]?.id ?? 0);
  const envoyId = selectedEnvoyId || readyEnvoys[0]?.id || 0;

  if (!myForce) return null;

  const otherForces = Object.values(state.forces)
    .filter((f) => f.id !== myForce.id)
    .filter(
      (f) =>
        Object.values(state.bases).some((b) => b.forceId === f.id) ||
        Object.values(state.units).some((u) => u.forceId === f.id)
    )
    .sort((a, b) => {
      const ra = getDiplomacyRelation(state, myForce.id, a.id)?.friendliness ?? 0;
      const rb = getDiplomacyRelation(state, myForce.id, b.id)?.friendliness ?? 0;
      return rb - ra;
    });
  const myCapturedOfficers = Object.values(state.persons).filter(
    (p) => p.forceId === myForce.id && p.status === 'captive'
  );

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ width: 'min(740px, 94vw)' }} onClick={(e) => e.stopPropagation()}>
        <div className="panel-header">
          <span className="panel-title">
            🕊️ หอการทูตสามก๊ก ({myForce.name} · AP {myForce.ap}/{myForce.maxAp})
          </span>
          <button className="btn" onClick={onClose}>
            ✕ ปิด
          </button>
        </div>

        <div className="panel-body" style={{ gap: 10, maxHeight: '72vh', overflowY: 'auto' }}>
          {/* Envoy Picker */}
          <div className="form-row" style={{ background: 'rgba(255,255,255,0.04)', padding: '7px 10px', borderRadius: 7 }}>
            <span>เลือกทูตเจรจา (ใช้ค่าเสน่ห์ CHA):</span>
            {readyEnvoys.length === 0 ? (
              <span style={{ color: '#f87171' }}>ไม่มีขุนพลว่างในเทิร์นนี้</span>
            ) : (
              <select
                className="form-select"
                value={envoyId}
                onChange={(e) => setSelectedEnvoyId(Number(e.target.value))}
              >
                {readyEnvoys.map((e) => (
                  <option key={e.id} value={e.id}>
                    {formatOfficerName(e, nameDisplayMode)} (เสน่ห์ {e.stats.cha} · ปกครอง {e.stats.pol})
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Force Relations */}
          {otherForces.map((target) => {
            const rel = getDiplomacyRelation(state, myForce.id, target.id);
            const relState = rel?.state ?? 'hostile';
            const friend = rel?.friendliness ?? 0;
            const baseCount = Object.values(state.bases).filter((b) => b.forceId === target.id).length;
            const totalTroops =
              Object.values(state.bases)
                .filter((b) => b.forceId === target.id)
                .reduce((s, b) => s + b.troops, 0) +
              Object.values(state.units)
                .filter((u) => u.forceId === target.id)
                .reduce((s, u) => s + u.troops, 0);

            const badgeColor =
              relState === 'allied'
                ? '#4ade80'
                : relState === 'truce'
                  ? '#38bdf8'
                  : relState === 'neutral'
                    ? '#facc15'
                    : '#f87171';

            return (
              <div key={target.id} className="trace-card" style={{ borderColor: target.color, gap: 7 }}>
                <div className="trace-title">
                  <span style={{ color: target.accentColor, fontSize: 13.5 }}>
                    🚩 {target.name} (ฐาน {baseCount} แห่ง · ทหารรวม {totalTroops.toLocaleString()})
                  </span>
                  <span className="skill-badge" style={{ color: badgeColor, borderColor: badgeColor }}>
                    {getDiplomacyLabel(relState)}
                    {relState === 'truce' && rel ? ` (${rel.truceTurns} เทิร์น)` : ''} · มิตรภาพ {friend}/100
                  </span>
                </div>

                <div className="duel-bar">
                  <div className="duel-bar-fill" style={{ width: `${friend}%`, background: badgeColor }} />
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
                  <button
                    className="btn"
                    disabled={!envoyId || myForce.ap < 20}
                    onClick={() => onSendGift(target.id, envoyId)}
                  >
                    🎁 ส่งบรรณาการ (-500 ทอง, 20 AP)
                  </button>
                  <button
                    className="btn"
                    disabled={!envoyId || myForce.ap < 30 || relState === 'allied'}
                    onClick={() => onProposeTruce(target.id, envoyId)}
                  >
                    🕊️ ขอสงบศึก 12 เทิร์น (-400 ทอง, 30 AP)
                  </button>
                  <button
                    className="btn btn-jade"
                    disabled={!envoyId || myForce.ap < 30 || relState === 'allied' || friend < 55}
                    onClick={() => onProposeAlliance(target.id, envoyId)}
                    title={friend < 55 ? 'ต้องมีค่ามิตรภาพอย่างน้อย 55 ก่อน' : ''}
                  >
                    🤝 ผูกพันธมิตร (-600 ทอง, มิตรภาพ ≥55)
                  </button>
                  {(relState === 'allied' || relState === 'truce') && (
                    <button className="btn btn-danger" onClick={() => onBreakDiplomacy(target.id)}>
                      ⚔️ ฉีกสัญญา/ประกาศศึก
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {/* Ransom Our Captured Officers */}
          <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: 8 }}>
            <div style={{ fontSize: 12, color: '#e5c07b', fontWeight: 600, marginBottom: 5 }}>
              ⛓️ ขุนพลฝ่ายเราที่ถูกจับเป็นเชลย ({myCapturedOfficers.length})
            </div>
            {myCapturedOfficers.length === 0 ? (
              <div style={{ fontSize: 11.5, color: '#a8a29e' }}>
                ไม่มีขุนพลฝ่ายเราถูกคุมขังในขณะนี้
              </div>
            ) : (
              myCapturedOfficers.map((cap) => {
                const jailBase = cap.baseId ? state.bases[cap.baseId] : null;
                return (
                  <div key={cap.id} className="officer-chip" style={{ marginBottom: 4 }}>
                    <div>
                      <strong>{formatOfficerName(cap, nameDisplayMode)}</strong>{' '}
                      <span style={{ fontSize: 11, color: '#a8a29e' }}>
                        ถูกคุมขังที่ {jailBase?.name ?? 'ค่ายศัตรู'}
                      </span>
                    </div>
                    <button
                      className="btn btn-primary"
                      disabled={myForce.ap < 20}
                      onClick={() => onRansomCaptive(cap.id)}
                    >
                      💰 ไถ่ตัว (-500 ทอง, 20 AP)
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
