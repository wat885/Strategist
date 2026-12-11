import React, { useMemo, useState } from 'react';
import {
  formatOfficerName,
  GameState,
  matchesOfficerQuery,
  NameDisplayMode,
} from '@san11/core';
import { SKILL_CATALOG } from '@san11/data';

interface CodexModalProps {
  state: GameState;
  nameDisplayMode: NameDisplayMode;
  onClose: () => void;
}

export const CodexModal: React.FC<CodexModalProps> = ({ state, nameDisplayMode, onClose }) => {
  const [tab, setTab] = useState<'officers' | 'skills' | 'replay'>('officers');
  const [query, setQuery] = useState('');
  const [forceFilter, setForceFilter] = useState<string>('all');

  const officers = useMemo(() => {
    return Object.values(state.persons)
      .filter((p) => {
        if (forceFilter !== 'all') {
          if (forceFilter === 'free' && p.forceId !== null) return false;
          if (forceFilter !== 'free' && String(p.forceId) !== forceFilter) return false;
        }
        if (query.trim()) {
          const q = query.trim().toLowerCase();
          return (
            matchesOfficerQuery(p, q) ||
            SKILL_CATALOG[p.skillId].nameTh.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.stats.lead + b.stats.war + b.stats.int - (a.stats.lead + a.stats.war + a.stats.int));
  }, [state.persons, query, forceFilter]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ width: 'min(900px, 95vw)' }} onClick={(e) => e.stopPropagation()}>
        <div className="panel-header">
          <span className="panel-title">📖 สารานุกรมสามก๊ก (ขุนพล · สกิล · ประวัติคำสั่ง)</span>
          <button className="btn" onClick={onClose}>
            ✕ ปิด
          </button>
        </div>

        <div className="panel-body" style={{ gap: 10 }}>
          <div className="tab-row">
            <button
              className={`btn ${tab === 'officers' ? 'btn-active' : ''}`}
              onClick={() => setTab('officers')}
            >
              ⚔️ ทำเนียบขุนพล ({Object.keys(state.persons).length})
            </button>
            <button
              className={`btn ${tab === 'skills' ? 'btn-active' : ''}`}
              onClick={() => setTab('skills')}
            >
              ✨ ตำราสกิลติดตัว ({Object.keys(SKILL_CATALOG).length - 1})
            </button>
            <button
              className={`btn ${tab === 'replay' ? 'btn-active' : ''}`}
              onClick={() => setTab('replay')}
            >
              📜 บันทึกสมรภูมิ ({state.logs.length})
            </button>
          </div>

          {tab === 'officers' && (
            <>
              <div className="form-row" style={{ gap: 8 }}>
                <input
                  className="form-select"
                  style={{ flex: 1 }}
                  placeholder="ค้นหาชื่อขุนพล (ENG / ไทย) หรือชื่อสกิล..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <select
                  className="form-select"
                  value={forceFilter}
                  onChange={(e) => setForceFilter(e.target.value)}
                >
                  <option value="all">ทุกฝ่าย</option>
                  {Object.values(state.forces).map((f) => (
                    <option key={f.id} value={String(f.id)}>
                      {f.name}
                    </option>
                  ))}
                  <option value="free">ขุนพลอิสระ</option>
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7, maxHeight: '55vh', overflowY: 'auto' }}>
                {officers.map((p) => {
                  const force = p.forceId ? state.forces[p.forceId] : null;
                  const sk = SKILL_CATALOG[p.skillId];
                  const loc = p.unitId
                    ? 'ออกศึกในสนาม'
                    : p.baseId
                      ? state.bases[p.baseId]?.name ?? ''
                      : p.status;
                  return (
                    <div key={p.id} className="trace-card" style={{ borderColor: force?.color ?? 'rgba(255,255,255,0.15)' }}>
                      <div className="trace-title">
                        <span style={{ color: force?.accentColor ?? '#fde047' }}>
                          {formatOfficerName(p, nameDisplayMode)} ({force?.shortName ?? 'อิสระ'} · {loc})
                        </span>
                        <span className="skill-badge">{sk.nameTh}</span>
                      </div>
                      <div style={{ fontSize: 11, color: '#e2e8f0' }}>
                        นำ <strong>{p.stats.lead}</strong> · รบ <strong>{p.stats.war}</strong> · ปัญญา{' '}
                        <strong>{p.stats.int}</strong> · ปกครอง {p.stats.pol} · เสน่ห์ {p.stats.cha} · Aff {p.affinity}
                      </div>
                      <div style={{ fontSize: 10.5, color: '#94a3b8' }}>
                        หอก {p.aptitudes.spear} / ง้าว {p.aptitudes.halberd} / ธนู {p.aptitudes.bow} / ม้า{' '}
                        {p.aptitudes.cavalry} / ตีเมือง {p.aptitudes.siege} / เรือ {p.aptitudes.navy} · เพดาน{' '}
                        {p.rankCommandCap.toLocaleString()}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'skills' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7, maxHeight: '58vh', overflowY: 'auto' }}>
              {Object.values(SKILL_CATALOG)
                .filter((s) => s.id !== 'none')
                .map((sk) => (
                  <div key={sk.id} className="trace-card">
                    <div className="trace-title">
                      <span>{sk.nameTh}</span>
                      <span className="skill-badge">{sk.category}</span>
                    </div>
                    <div style={{ fontSize: 11.5, color: '#cbd5e1' }}>{sk.summary}</div>
                  </div>
                ))}
            </div>
          )}

          {tab === 'replay' && (
            <div style={{ maxHeight: '58vh', overflowY: 'auto' }}>
              <div style={{ fontSize: 11.5, color: '#e5c07b', marginBottom: 6 }}>
                Deterministic RNG Seed State: [{state.rng.s0}, {state.rng.s1}] · เทิร์นปัจจุบัน: {state.turn}
              </div>
              {state.logs.map((l) => (
                <div key={l.id} className={`log-entry log-${l.kind}`}>
                  <span style={{ color: '#78716c', marginRight: 6 }}>[T{l.turn}]</span>
                  {l.text}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
