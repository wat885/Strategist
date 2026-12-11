import React, { useMemo, useState } from 'react';
import { HOOK_PRESETS, HookPresetId } from '@san11/core';
import { createScenarioById, SCENARIO_CATALOG } from '@san11/data';

export interface StartScenarioConfig {
  scenarioId: string;
  humanForceIds: number[];
  difficulty: 'normal' | 'hard' | 'super';
  preset: HookPresetId;
}

interface ScenarioModalProps {
  currentScenarioId: string;
  currentPreset: HookPresetId;
  onStartScenario: (cfg: StartScenarioConfig) => void;
  onClose: () => void;
}

export const ScenarioModal: React.FC<ScenarioModalProps> = ({
  currentScenarioId,
  currentPreset,
  onStartScenario,
  onClose,
}) => {
  const [scenarioId, setScenarioId] = useState(currentScenarioId);
  const [difficulty, setDifficulty] = useState<'normal' | 'hard' | 'super'>('normal');
  const [preset, setPreset] = useState<HookPresetId>(currentPreset);

  const previewScenario = useMemo(() => createScenarioById(scenarioId), [scenarioId]);
  const [humanForces, setHumanForces] = useState<number[]>(() => [previewScenario.forces[0].id]);

  const handleSelectScenario = (id: string) => {
    setScenarioId(id);
    const sc = createScenarioById(id);
    setHumanForces([sc.forces[0].id]);
  };

  const toggleHumanForce = (fid: number) => {
    setHumanForces((prev) => {
      if (prev.includes(fid)) {
        if (prev.length === 1) return prev; // Keep at least 1 human player
        return prev.filter((x) => x !== fid);
      }
      return [...prev, fid];
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ width: 'min(780px, 95vw)' }} onClick={(e) => e.stopPropagation()}>
        <div className="panel-header">
          <span className="panel-title">🗺️ เลือกสมรภูมิ · เลือกก๊ก (รองรับเล่นหลายคน Hot-Seat!)</span>
          <button className="btn" onClick={onClose}>
            ✕ ปิด
          </button>
        </div>

        <div className="panel-body" style={{ gap: 11 }}>
          {/* Scenario Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
            {SCENARIO_CATALOG.map((sc) => {
              const active = sc.id === scenarioId;
              return (
                <button
                  key={sc.id}
                  className={`action-card ${active ? 'selected' : ''}`}
                  style={{ flexDirection: 'column', alignItems: 'flex-start', padding: 10, gap: 5 }}
                  onClick={() => handleSelectScenario(sc.id)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center', gap: 6 }}>
                    <strong style={{ color: '#facc15', fontSize: 13 }}>{sc.title}</strong>
                    <span className="skill-badge">{sc.sizeLabel}</span>
                  </div>
                  <div style={{ fontSize: 11, color: '#cbd5e1', lineHeight: 1.4 }}>{sc.subtitle}</div>
                </button>
              );
            })}
          </div>

          {/* Faction / Hot-Seat Selector */}
          <div>
            <div style={{ fontSize: 12, color: '#e5c07b', fontWeight: 600, marginBottom: 5, display: 'flex', justifyContent: 'space-between' }}>
              <span>เลือกก๊กที่ผู้เล่นควบคุม (ติ๊กได้มากกว่า 1 ก๊กสำหรับโหมด Hot-Seat!):</span>
              <span style={{ color: '#94a3b8', fontWeight: 400 }}>
                ทั้งหมด {previewScenario.forces.length} ก๊ก · เมืองว่าง {previewScenario.bases.filter((b) => b.type === 'city' && b.forceId === 0).length} เมือง
              </span>
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(215px, 1fr))',
                gap: 6,
                maxHeight: 235,
                overflowY: 'auto',
                paddingRight: 4,
              }}
            >
              {previewScenario.forces.map((f) => {
                const isHuman = humanForces.includes(f.id);
                const cityCount = previewScenario.bases.filter((b) => b.forceId === f.id && b.type === 'city').length;
                const officerCount = previewScenario.persons.filter((p) => p.forceId === f.id).length;
                const stars =
                  cityCount >= 3 ? '★' : cityCount === 2 ? '★★' : officerCount >= 8 ? '★★★' : officerCount >= 4 ? '★★★★' : '★★★★★';
                return (
                  <button
                    key={f.id}
                    className={`action-card ${isHuman ? 'selected' : ''}`}
                    style={{ borderColor: isHuman ? f.color : undefined, padding: '7px 9px' }}
                    onClick={() => toggleHumanForce(f.id)}
                  >
                    <div style={{ textAlign: 'left' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <span
                          style={{
                            width: 9,
                            height: 9,
                            borderRadius: '50%',
                            background: f.color,
                            display: 'inline-block',
                            flexShrink: 0,
                          }}
                        />
                        <strong style={{ color: f.accentColor, fontSize: 12 }}>
                          {isHuman ? '👤 ' : ''}
                          {f.name}
                        </strong>
                      </div>
                      <div style={{ fontSize: 10.5, color: '#a8a29e', marginTop: 2 }}>
                        {cityCount} เมือง · ขุนพล {officerCount} นาย · ความยาก {stars}
                      </div>
                    </div>
                    <span className="skill-badge" style={{ flexShrink: 0 }}>{isHuman ? 'ผู้เล่น' : 'AI'}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Difficulty & Preset */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="form-row">
              <span>ระดับความยาก:</span>
              <select
                className="form-select"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as 'normal' | 'hard' | 'super')}
              >
                <option value="normal">ปกติ (Normal)</option>
                <option value="hard">ยาก (Hard)</option>
                <option value="super">สุดโหด (Super — AI ตีแรงขึ้น 1.15×)</option>
              </select>
            </div>
            <div className="form-row">
              <span>ชุดสูตรคำนวณ:</span>
              <select
                className="form-select"
                value={preset}
                onChange={(e) => setPreset(e.target.value as HookPresetId)}
              >
                {Object.values(HOOK_PRESETS).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 4 }}>
            <button className="btn" onClick={onClose}>
              ยกเลิก
            </button>
            <button
              className="btn btn-primary"
              style={{ padding: '7px 18px', fontSize: 13 }}
              onClick={() => {
                onStartScenario({ scenarioId, humanForceIds: humanForces, difficulty, preset });
                onClose();
              }}
            >
              🚩 เปิดฉากสมรภูมินี้เลย!
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
