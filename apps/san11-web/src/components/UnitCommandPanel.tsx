import React, { useState } from 'react';
import {
  computeUnitFoodConsumption,
  FIELD_STRUCTURE_SPECS,
  FieldStructureType,
  formatOfficerName,
  GameState,
  getAvailableTactics,
  getDerivedUnitStats,
  NameDisplayMode,
  STRATAGEM_SPECS,
  StratagemId,
  TACTIC_SPECS,
  TacticId,
  Unit,
  WEAPON_SPECS,
  WeaponId,
} from '@san11/core';
import { SKILL_CATALOG } from '@san11/data';

export type UnitTargetingMode =
  | { kind: 'idle' }
  | { kind: 'attack'; tacticId: TacticId }
  | { kind: 'duel' }
  | { kind: 'resupply' }
  | { kind: 'stratagem'; stratagemId: StratagemId }
  | { kind: 'buildStructure'; structureType: FieldStructureType };

interface UnitCommandPanelProps {
  state: GameState;
  unit: Unit;
  nameDisplayMode: NameDisplayMode;
  targeting: UnitTargetingMode;
  onSelectTargeting: (mode: UnitTargetingMode) => void;
  onClose: () => void;
}

export const UnitCommandPanel: React.FC<UnitCommandPanelProps> = ({
  state,
  unit,
  nameDisplayMode,
  targeting,
  onSelectTargeting,
  onClose,
}) => {
  const [tab, setTab] = useState<'combat' | 'stratagem' | 'build'>('combat');
  const force = state.forces[unit.forceId];
  const isControllable =
    unit.forceId === state.activeForceId && !force?.isAI && !unit.actionDone && unit.status === 'normal';

  const derived = getDerivedUnitStats(state, unit);
  const foodPerTurn = computeUnitFoodConsumption(state, unit);
  const turnsOfFood = Math.floor(unit.food / Math.max(1, foodPerTurn));
  const tactics = getAvailableTactics(state, unit);

  return (
    <section className="hud-panel left-panel">
      <div className="panel-header">
        <div>
          <div className="panel-title">
            ⚔️ {formatOfficerName(state.persons[unit.officerIds[0]], nameDisplayMode)} · {WEAPON_SPECS[unit.weaponId].nameTh}
          </div>
          <div style={{ fontSize: 11, color: '#a8a29e' }}>
            {force?.name} · พิกัด ({unit.pos.x}, {unit.pos.y})
            {unit.status !== 'normal' && (
              <span style={{ color: '#c084fc', marginLeft: 6 }}>[{unit.status.toUpperCase()}]</span>
            )}
          </div>
        </div>
        <button className="btn" onClick={onClose}>
          ✕
        </button>
      </div>

      <div className="panel-body">
        {/* Core Unit Metrics */}
        <div className="stat-grid">
          <div className="stat-box">
            <div className="stat-label">ทหาร</div>
            <div className="stat-val" style={{ color: '#4ade80' }}>
              {unit.troops.toLocaleString()}
            </div>
          </div>
          <div className="stat-box">
            <div className="stat-label">ATK / DEF</div>
            <div className="stat-val" style={{ color: '#facc15' }}>
              {derived.atk}/{derived.def}
            </div>
          </div>
          <div className="stat-box">
            <div className="stat-label">INT / Apt</div>
            <div className="stat-val" style={{ color: '#7dd3fc' }}>
              {derived.unitInt} ({derived.unitAptitude})
            </div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Will / Move</div>
            <div className="stat-val">
              {unit.will} / {derived.move}
            </div>
          </div>
        </div>

        {/* Supply Countdown */}
        <div
          className="pill"
          style={{
            justifyContent: 'space-between',
            borderColor: turnsOfFood <= 3 ? '#ef4444' : 'rgba(255,255,255,0.1)',
          }}
        >
          <span>🌾 เสบียง {unit.food.toLocaleString()} (-{foodPerTurn}/เทิร์น)</span>
          <strong style={{ color: turnsOfFood <= 3 ? '#f87171' : '#86efac' }}>
            อยู่ได้ {turnsOfFood} เทิร์น
          </strong>
        </div>

        {/* 1..3 Officers & Stacking Skills */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {unit.officerIds.map((pid, i) => {
            const p = state.persons[pid];
            if (!p) return null;
            const sk = SKILL_CATALOG[p.skillId];
            return (
              <div key={pid} className="officer-chip">
                <div>
                  <strong style={{ fontSize: 12 }}>
                    {i === 0 ? '👑' : '↳'} {formatOfficerName(p, nameDisplayMode)}
                  </strong>
                  <div style={{ fontSize: 10.5, color: '#a8a29e' }}>
                    นำ {p.stats.lead} · รบ {p.stats.war} · ปัญญา {p.stats.int}
                  </div>
                </div>
                {p.skillId !== 'none' && (
                  <span className="skill-badge" title={sk.summary}>
                    {sk.nameTh}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Action Controls (Only for Player's Active Ready Unit) */}
        {isControllable ? (
          <>
            <div style={{ fontSize: 11, color: '#86efac' }}>
              {!unit.hasMoved
                ? '💡 คลิกช่องสีเขียว (เดินอิสระ) หรือสีอำพัน (ติด ZOC หยุดเดิน) บนแผนที่เพื่อเคลื่อนทัพ'
                : '✓ เดินทัพแล้ว — เลือกโจมตี ใช้อุบาย หรือก่อสร้างด้านล่าง'}
            </div>

            <div className="tab-row">
              <button
                className={`btn ${tab === 'combat' ? 'btn-active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setTab('combat')}
              >
                ⚔️ ท่าศึก
              </button>
              <button
                className={`btn ${tab === 'stratagem' ? 'btn-active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setTab('stratagem')}
              >
                🔥 อุบาย
              </button>
              <button
                className={`btn ${tab === 'build' ? 'btn-active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setTab('build')}
              >
                🏗️ ก่อสร้าง
              </button>
            </div>

            {tab === 'combat' && (
              <div className="action-list">
                {unit.weaponId === WeaponId.Transport ? (
                  <button
                    className={`action-card ${targeting.kind === 'resupply' ? 'selected' : ''}`}
                    style={{ borderColor: 'rgba(34, 197, 94, 0.65)' }}
                    onClick={() =>
                      onSelectTargeting(targeting.kind === 'resupply' ? { kind: 'idle' } : { kind: 'resupply' })
                    }
                  >
                    <div>
                      <div style={{ fontWeight: 700, color: '#4ade80' }}>📦 ถ่ายเสบียง & เติมทหารให้ทัพพันธมิตร</div>
                      <div style={{ fontSize: 10.5, color: '#a8a29e' }}>
                        ระยะประชิด 1 ช่อง · แบ่งเสบียง (สูงสุด 6,000) และกำลังเสริมให้ทัพแนวหน้าทันที!
                      </div>
                    </div>
                    <span className="skill-badge">ส่งเสบียง</span>
                  </button>
                ) : (
                  <>
                    {tactics.map((tid) => {
                      const spec = TACTIC_SPECS[tid];
                      const active = targeting.kind === 'attack' && targeting.tacticId === tid;
                      return (
                        <button
                          key={tid}
                          className={`action-card ${active ? 'selected' : ''}`}
                          onClick={() =>
                            onSelectTargeting(active ? { kind: 'idle' } : { kind: 'attack', tacticId: tid })
                          }
                        >
                          <div>
                            <div style={{ fontWeight: 600 }}>{spec.nameTh}</div>
                            <div style={{ fontSize: 10.5, color: '#a8a29e' }}>
                              DmgCoeff={spec.dmgCoeff} · ระยะ {spec.minRange}–{spec.maxRange}
                              {spec.isAoE ? ' · AoE' : ''}
                              {spec.ignitesTile ? ' · จุดไฟ/ลูกโซ่' : ''}
                            </div>
                          </div>
                          <span className="skill-badge">Will -{spec.willCost}</span>
                        </button>
                      );
                    })}

                    <button
                      className={`action-card ${targeting.kind === 'duel' ? 'selected' : ''}`}
                      style={{ borderColor: 'rgba(250, 204, 21, 0.5)' }}
                      onClick={() =>
                        onSelectTargeting(targeting.kind === 'duel' ? { kind: 'idle' } : { kind: 'duel' })
                      }
                    >
                      <div>
                        <div style={{ fontWeight: 700, color: '#facc15' }}>⚔️ ท้าดวลตัวต่อตัว (3v3 Tag-Team)</div>
                        <div style={{ fontSize: 10.5, color: '#a8a29e' }}>
                          ระยะประชิด 1 ช่อง · ชนะดวลได้ +100 TP, ลดทหารและทำให้ศัตรูสับสน/จับเชลย!
                        </div>
                      </div>
                      <span className="skill-badge">Duel</span>
                    </button>
                  </>
                )}
              </div>
            )}

            {tab === 'stratagem' && (
              <div className="action-list">
                {(Object.keys(STRATAGEM_SPECS) as StratagemId[]).map((sid) => {
                  const spec = STRATAGEM_SPECS[sid];
                  const cost = derived.skills.includes('hundredOuts') ? 1 : spec.willCost;
                  const active = targeting.kind === 'stratagem' && targeting.stratagemId === sid;
                  return (
                    <button
                      key={sid}
                      disabled={unit.will < cost}
                      className={`action-card ${active ? 'selected' : ''}`}
                      onClick={() =>
                        onSelectTargeting(
                          active ? { kind: 'idle' } : { kind: 'stratagem', stratagemId: sid }
                        )
                      }
                    >
                      <div>
                        <div style={{ fontWeight: 600 }}>{spec.nameTh}</div>
                        <div style={{ fontSize: 10.5, color: '#a8a29e' }}>
                          ระยะ 1–{spec.range} · พื้นฐาน {spec.baseSuccess}%
                        </div>
                      </div>
                      <span className="skill-badge">Will -{cost}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {tab === 'build' && (
              <div className="action-list">
                {(Object.keys(FIELD_STRUCTURE_SPECS) as FieldStructureType[]).map((st) => {
                  const spec = FIELD_STRUCTURE_SPECS[st];
                  const active =
                    targeting.kind === 'buildStructure' && targeting.structureType === st;
                  return (
                    <button
                      key={st}
                      className={`action-card ${active ? 'selected' : ''}`}
                      onClick={() =>
                        onSelectTargeting(
                          active ? { kind: 'idle' } : { kind: 'buildStructure', structureType: st }
                        )
                      }
                    >
                      <div>
                        <div style={{ fontWeight: 600 }}>{spec.nameTh}</div>
                        <div style={{ fontSize: 10.5, color: '#a8a29e' }}>{spec.description}</div>
                      </div>
                      <span className="skill-badge">{spec.goldCost} ทอง</span>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <div style={{ fontSize: 11.5, color: '#a8a29e', paddingTop: 4 }}>
            {unit.forceId !== state.activeForceId
              ? 'กำลังดูข้อมูลทัพฝ่ายอื่น'
              : unit.status !== 'normal'
                ? 'ทัพนี้ติดสถานะสับสน ไม่สามารถออกคำสั่งในเทิร์นนี้ได้'
                : 'ทัพนี้ปฏิบัติการครบแล้วในเทิร์นนี้'}
          </div>
        )}
      </div>
    </section>
  );
};
