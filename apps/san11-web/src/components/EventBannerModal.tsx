import React from 'react';
import { HistoricalEvent } from '@san11/core';

interface EventBannerModalProps {
  event: HistoricalEvent;
  onDismiss: () => void;
}

export const EventBannerModal: React.FC<EventBannerModalProps> = ({ event, onDismiss }) => {
  const accent =
    event.kind === 'historical'
      ? '#facc15'
      : event.kind === 'coalition'
        ? '#f97316'
        : event.kind === 'season_good'
          ? '#4ade80'
          : '#f87171';

  return (
    <div className="modal-backdrop" onClick={onDismiss}>
      <div
        className="modal-card"
        style={{ width: 'min(520px, 92vw)', borderColor: accent }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="panel-header" style={{ background: 'rgba(229, 192, 123, 0.12)' }}>
          <div>
            <div className="panel-title" style={{ color: accent }}>
              {event.title}
            </div>
            <div style={{ fontSize: 11, color: '#a8a29e' }}>{event.subtitle}</div>
          </div>
        </div>
        <div className="panel-body" style={{ gap: 10 }}>
          <p style={{ lineHeight: 1.6, fontSize: 13, color: '#f1efe9' }}>{event.description}</p>
          <div className="trace-card" style={{ borderColor: accent }}>
            <strong style={{ color: accent, fontSize: 12 }}>ผลกระทบต่อสมรภูมิ:</strong>
            <div style={{ fontSize: 12, color: '#e2e8f0' }}>{event.effectSummary}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <button className="btn btn-primary" onClick={onDismiss}>
              รับทราบคำบัญชา ▶
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
