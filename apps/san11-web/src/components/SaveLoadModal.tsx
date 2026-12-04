import React, { useRef, useState } from 'react';
import { GameState } from '@san11/core';
import {
  deleteSaveSlot,
  exportStateAsJson,
  listSaveSlots,
  loadGameFromSlot,
  parseImportedState,
  saveGameToSlot,
} from '../storage/saveManager.js';

interface SaveLoadModalProps {
  state: GameState;
  onLoadState: (next: GameState, message: string) => void;
  onResetScenario: () => void;
  onClose: () => void;
}

export const SaveLoadModal: React.FC<SaveLoadModalProps> = ({
  state,
  onLoadState,
  onResetScenario,
  onClose,
}) => {
  const [slots, setSlots] = useState(() => listSaveSlots());
  const fileRef = useRef<HTMLInputElement | null>(null);

  const refresh = () => setSlots(listSaveSlots());

  const handleSave = (slotKey: string) => {
    saveGameToSlot(slotKey, state);
    refresh();
  };

  const handleLoad = (slotKey: string) => {
    const loaded = loadGameFromSlot(slotKey);
    if (loaded) {
      onLoadState(loaded, `โหลดเกมจาก ${slotKey} (เทิร์น ${loaded.turn}) สำเร็จ`);
      onClose();
    }
  };

  const handleDelete = (slotKey: string) => {
    deleteSaveSlot(slotKey);
    refresh();
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseImportedState(String(reader.result ?? ''));
      if (parsed) {
        onLoadState(parsed, `นำเข้าไฟล์ Snapshot (เทิร์น ${parsed.turn}) สำเร็จ`);
        onClose();
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ width: 'min(620px, 92vw)' }} onClick={(e) => e.stopPropagation()}>
        <div className="panel-header">
          <span className="panel-title">💾 บันทึก / โหลดเกม & ส่งออก Snapshot (Deterministic State)</span>
          <button className="btn" onClick={onClose}>
            ✕ ปิด
          </button>
        </div>

        <div className="panel-body">
          {slots.map((slot) => (
            <div key={slot.key} className="officer-chip" style={{ padding: '8px 10px' }}>
              <div>
                <strong style={{ color: '#e5c07b' }}>{slot.label}</strong>
                {slot.meta ? (
                  <div style={{ fontSize: 11, color: '#cbd5e1', marginTop: 2 }}>
                    เทิร์น {slot.meta.turn} · {slot.meta.dateLabel} · {slot.meta.activeForceName} ({slot.meta.preset})
                    <div style={{ fontSize: 10, color: '#94a3b8' }}>บันทึกเมื่อ {slot.meta.savedAt}</div>
                  </div>
                ) : (
                  <div style={{ fontSize: 11, color: '#78716c', marginTop: 2 }}>ยังว่าง</div>
                )}
              </div>

              <div style={{ display: 'flex', gap: 5 }}>
                {slot.key !== 'autosave' && (
                  <button className="btn btn-primary" onClick={() => handleSave(slot.key)}>
                    บันทึก
                  </button>
                )}
                <button className="btn btn-jade" disabled={!slot.meta} onClick={() => handleLoad(slot.key)}>
                  โหลด
                </button>
                {slot.meta && (
                  <button className="btn btn-danger" onClick={() => handleDelete(slot.key)}>
                    ลบ
                  </button>
                )}
              </div>
            </div>
          ))}

          <div
            style={{
              borderTop: '1px solid rgba(255,255,255,0.1)',
              paddingTop: 10,
              display: 'flex',
              justifyContent: 'space-between',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="btn" onClick={() => exportStateAsJson(state)}>
                📤 ส่งออก JSON Snapshot
              </button>
              <button className="btn" onClick={() => fileRef.current?.click()}>
                📥 นำเข้า JSON
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".json"
                style={{ display: 'none' }}
                onChange={handleImportFile}
              />
            </div>

            <button
              className="btn btn-danger"
              onClick={() => {
                onResetScenario();
                onClose();
              }}
            >
              🔄 เริ่มฉากใหม่
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
