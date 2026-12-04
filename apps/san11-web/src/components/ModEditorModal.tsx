import React, { useRef, useState } from 'react';
import { GameState, getPresetConfig, HookPresetConfig } from '@san11/core';

interface ModEditorModalProps {
  state: GameState;
  onApplyOverrides: (overrides: Partial<HookPresetConfig>) => void;
  onResetOverrides: () => void;
  onClose: () => void;
}

export const ModEditorModal: React.FC<ModEditorModalProps> = ({
  state,
  onApplyOverrides,
  onResetOverrides,
  onClose,
}) => {
  const effective = getPresetConfig(state.hookPreset, state.customHookOverrides);
  const [draft, setDraft] = useState<HookPresetConfig>(() => ({ ...effective }));
  const fileRef = useRef<HTMLInputElement | null>(null);

  const setNum = (key: keyof HookPresetConfig, val: number) => {
    setDraft((prev) => ({ ...prev, [key]: val }));
  };

  const handleSave = () => {
    onApplyOverrides({
      critMultiplier: draft.critMultiplier,
      atkSqDivisor: draft.atkSqDivisor,
      defFloor: draft.defFloor,
      advantageMultiplier: draft.advantageMultiplier,
      disadvantageMultiplier: draft.disadvantageMultiplier,
      globalDamageScale: draft.globalDamageScale,
      divineStrategyGuaranteed: draft.divineStrategyGuaranteed,
      divineStrategyCap: draft.divineStrategyCap,
      stratagemIntSlope: draft.stratagemIntSlope,
      foodPer1000Troops: draft.foodPer1000Troops,
      baseCaptureChance: draft.baseCaptureChance,
      baseFireDamage: draft.baseFireDamage,
    });
    onClose();
  };

  const handleExportMod = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `san11-re-modpack-${state.hookPreset}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportMod = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? '')) as Partial<HookPresetConfig>;
        setDraft((prev) => ({ ...prev, ...parsed }));
      } catch {
        // ignore invalid json
      }
    };
    reader.readAsText(file);
  };

  const sliders: Array<{
    key: keyof HookPresetConfig;
    label: string;
    hook: string;
    min: number;
    max: number;
    step: number;
  }> = [
    { key: 'critMultiplier', label: 'ตัวคูณคริติคอล (Crit Multiplier)', hook: 'FUNC_209', min: 1.0, max: 2.0, step: 0.05 },
    { key: 'atkSqDivisor', label: 'ตัวหาร Atk²−Def² (ค่าน้อย=ตีแรง)', hook: 'FUNC_209', min: 150, max: 450, step: 10 },
    { key: 'defFloor', label: 'ค่าป้องกันขั้นต่ำ (Def Floor)', hook: 'FUNC_209', min: 20, max: 70, step: 5 },
    { key: 'advantageMultiplier', label: 'โบนัสชนะทางเหล่าทัพ', hook: 'FUNC_209', min: 1.0, max: 1.5, step: 0.05 },
    { key: 'globalDamageScale', label: 'ตัวคูณความเสียหายรวมทั้งเกม', hook: 'FUNC_209', min: 0.5, max: 2.0, step: 0.05 },
    { key: 'divineStrategyCap', label: 'เพดานโอกาสสกิลเทพหยั่งรู้ (%)', hook: 'FUNC_206', min: 60, max: 100, step: 2 },
    { key: 'stratagemIntSlope', label: 'ความชันผลต่าง INT อุบาย', hook: 'FUNC_206', min: 0.8, max: 3.0, step: 0.1 },
    { key: 'foodPer1000Troops', label: 'เสบียงที่ใช้ต่อ 1,000 ทหาร/เทิร์น', hook: 'FUNC_152', min: 10, max: 60, step: 5 },
    { key: 'baseCaptureChance', label: 'โอกาสจับกุมเชลยพื้นฐาน (%)', hook: 'FUNC_211', min: 5, max: 80, step: 5 },
    { key: 'baseFireDamage', label: 'ความเสียหายเพลิงพื้นฐาน', hook: 'FUNC_212', min: 250, max: 1400, step: 50 },
  ];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ width: 'min(760px, 94vw)' }} onClick={(e) => e.stopPropagation()}>
        <div className="panel-header">
          <span className="panel-title">🛠️ PKHook Mod Editor (ปรับแต่งสูตรคำนวณ San11PK สด ๆ สไตล์ SIRE)</span>
          <button className="btn" onClick={onClose}>
            ✕ ปิด
          </button>
        </div>

        <div className="panel-body" style={{ gap: 9 }}>
          <div style={{ fontSize: 11.5, color: '#cbd5e1' }}>
            ค่าที่ปรับแต่งจะมีผลกับทุกสมการทันที (แสดงผลใน RE Formula Inspector) และบันทึกติดไปกับ Save/JSON Snapshot ด้วย
          </div>

          <div className="form-row" style={{ background: 'rgba(255,255,255,0.04)', padding: '6px 10px', borderRadius: 6 }}>
            <span>FUNC_206 สกิลเทพหยั่งรู้การันตี 100% + คริติคอล:</span>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={draft.divineStrategyGuaranteed}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, divineStrategyGuaranteed: e.target.checked }))
                }
              />
              <strong>{draft.divineStrategyGuaranteed ? 'เปิด (Vanilla 100%)' : 'ปิด (ใช้ค่าเพดาน Cap)'}</strong>
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {sliders.map((s) => {
              const val = Number(draft[s.key]);
              return (
                <div key={String(s.key)} className="trace-card" style={{ gap: 4 }}>
                  <div className="trace-title">
                    <span style={{ fontSize: 11.5 }}>{s.label}</span>
                    <span style={{ color: '#facc15' }}>{val}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 10, color: '#94a3b8' }}>{s.hook}</span>
                    <input
                      type="range"
                      style={{ flex: 1 }}
                      min={s.min}
                      max={s.max}
                      step={s.step}
                      value={val}
                      onChange={(e) => setNum(s.key, Number(e.target.value))}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div
            style={{
              borderTop: '1px solid rgba(255,255,255,0.1)',
              paddingTop: 10,
              display: 'flex',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="btn" onClick={handleExportMod}>
                📤 ส่งออก Mod Pack JSON
              </button>
              <button className="btn" onClick={() => fileRef.current?.click()}>
                📥 นำเข้า Mod Pack
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".json"
                style={{ display: 'none' }}
                onChange={handleImportMod}
              />
              <button
                className="btn btn-danger"
                onClick={() => {
                  onResetOverrides();
                  onClose();
                }}
              >
                ♻️ รีเซ็ตเป็นค่า Preset
              </button>
            </div>

            <button className="btn btn-primary" onClick={handleSave}>
              ✓ บันทึกและใช้งานสูตรทันที
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
