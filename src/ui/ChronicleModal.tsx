import React from 'react';
import type { ChronicleEntry } from '../types/game';

interface ChronicleModalProps {
  entry: ChronicleEntry;
  onClose: () => void;
}

export const ChronicleModal: React.FC<ChronicleModalProps> = ({ entry, onClose }) => {
  return (
    <div className="modal-backdrop">
      <div className="scroll-modal">
        <div className="scroll-modal-header">
          <div>
            <span
              className="faction-tag"
              style={{ background: entry.category === 'history' ? 'var(--seal-red)' : 'var(--indigo)' }}
            >
              {entry.category === 'history' ? 'เกร็ดประวัติศาสตร์สามก๊ก' : 'ตำราพิชัยสงครามและยุทธศาสตร์'}
            </span>
            <h2 style={{ margin: '8px 0 2px' }}>{entry.title}</h2>
            <div className="muted">{entry.subtitle}</div>
          </div>
        </div>

        <p style={{ fontSize: 15, lineHeight: 1.75, margin: '8px 0' }}>{entry.narrative}</p>

        <div className="takeaway-box">
          <strong>บทเรียนยุทธศาสตร์:</strong> {entry.strategicTakeaway}
        </div>

        <div style={{ marginTop: 18, display: 'flex', justifyContent: 'flex-end' }}>
          <button className="btn btn-primary" onClick={onClose}>
            รับทราบและเก็บลงตำราสามก๊ก
          </button>
        </div>
      </div>
    </div>
  );
};
