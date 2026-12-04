import React from 'react';
import type { BattleLogEntry } from '../types/game';

interface BattleLogProps {
  logs: BattleLogEntry[];
}

export const BattleLog: React.FC<BattleLogProps> = ({ logs }) => {
  return (
    <div className="battle-log">
      <div className="battle-log-title">บันทึกเหตุการณ์ศึก (Battle Log)</div>
      <div className="battle-log-list">
        {logs.map((entry) => (
          <div key={entry.id} className={`log-item log-${entry.kind}`}>
            <span style={{ opacity: 0.65 }}>[T{entry.turn}]</span> {entry.text}
          </div>
        ))}
      </div>
    </div>
  );
};
