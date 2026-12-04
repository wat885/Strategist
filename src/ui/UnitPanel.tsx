import React from 'react';
import { getEffectiveWillCost } from '../engine/combat';
import { STRATAGEMS } from '../engine/stratagem';
import { BUILDINGS, TRAITS, UNIT_TYPES } from '../engine/traits';
import type { FieldBuildingType, GameState, StratagemType, Unit } from '../types/game';

export type UnitActionMode =
  | { kind: 'move' }
  | { kind: 'attack'; useTactic: boolean }
  | { kind: 'stratagem'; stratagemType: StratagemType }
  | { kind: 'fieldBuild'; buildingType: FieldBuildingType };

interface UnitPanelProps {
  state: GameState;
  unit: Unit;
  actionMode: UnitActionMode;
  onChangeMode: (mode: UnitActionMode) => void;
}

export const UnitPanel: React.FC<UnitPanelProps> = ({ state, unit, actionMode, onChangeMode }) => {
  const officer = state.officers[unit.officerId];
  const faction = state.factions[unit.factionId];
  const trait = TRAITS[officer.traitId];
  const unitInfo = UNIT_TYPES[unit.unitType];
  const isPlayerUnit = unit.factionId === 'shu';
  const tacticCost = getEffectiveWillCost(state, unit, unitInfo.tacticWillCost);

  const disabled = !isPlayerUnit || unit.hasActed || unit.confusedTurns > 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="panel-card">
        <div className="panel-header">
          <div>
            <h3>
              ทัพ{officer.name} <span className="muted">({officer.chineseName})</span>
            </h3>
            <div className="muted">
              {unitInfo.name} · ความถนัด <strong>{officer.aptitude[unit.unitType]}</strong> · ชนะทาง{' '}
              {UNIT_TYPES[unitInfo.strongAgainst].name}
            </div>
          </div>
          <span className="faction-tag" style={{ background: faction?.color }}>
            {faction?.shortName}
          </span>
        </div>

        <div className="stat-grid">
          <div className="stat-box">
            <span>กำลังพล</span>
            <strong>{unit.troops.toLocaleString()}</strong>
          </div>
          <div className="stat-box">
            <span>กำลังใจ (Will)</span>
            <strong>{unit.will} / 100</strong>
          </div>
          <div className="stat-box">
            <span>เสบียงทัพ</span>
            <strong>{unit.food.toLocaleString()}</strong>
          </div>
          <div className="stat-box">
            <span>สถานะ</span>
            <strong>
              {unit.confusedTurns > 0
                ? `สับสน (${unit.confusedTurns})`
                : unit.hasActed
                  ? 'สั่งการแล้ว'
                  : unit.hasMoved
                    ? 'เดินแล้ว'
                    : 'พร้อมรบ'}
            </strong>
          </div>
        </div>

        <div className="stat-5">
          <div>
            นำทัพ<strong>{officer.stats.lead}</strong>
          </div>
          <div>
            บู๊<strong>{officer.stats.war}</strong>
          </div>
          <div>
            ปัญญา<strong>{officer.stats.int}</strong>
          </div>
          <div>
            บริหาร<strong>{officer.stats.pol}</strong>
          </div>
          <div>
            เสน่ห์<strong>{officer.stats.cha}</strong>
          </div>
        </div>

        <div className="trait-box">
          <strong>สกิลติดตัว — {trait.name}:</strong> {trait.description}
        </div>
      </div>

      {isPlayerUnit && (
        <div className="panel-card">
          <div className="panel-header">
            <h3>คำสั่งกองทัพ</h3>
          </div>

          <div className="btn-grid">
            <button
              className={`btn btn-sm ${actionMode.kind === 'move' ? 'btn-active' : ''}`}
              disabled={unit.hasMoved || unit.confusedTurns > 0}
              onClick={() => onChangeMode({ kind: 'move' })}
            >
              เดินทัพ
            </button>
            <button
              className={`btn btn-sm ${actionMode.kind === 'attack' && !actionMode.useTactic ? 'btn-active' : ''}`}
              disabled={disabled}
              onClick={() => onChangeMode({ kind: 'attack', useTactic: false })}
            >
              โจมตีปกติ / ตีเมือง
            </button>
            <button
              className={`btn btn-danger btn-sm ${actionMode.kind === 'attack' && actionMode.useTactic ? 'btn-active' : ''}`}
              disabled={disabled || unit.will < tacticCost}
              onClick={() => onChangeMode({ kind: 'attack', useTactic: true })}
              title={unitInfo.tacticDesc}
            >
              ท่า: {unitInfo.tacticName} ({tacticCost}W)
            </button>
            <button
              className={`btn btn-gold btn-sm ${actionMode.kind === 'stratagem' && actionMode.stratagemType === 'fire' ? 'btn-active' : ''}`}
              disabled={disabled || unit.will < getEffectiveWillCost(state, unit, STRATAGEMS.fire.willCost)}
              onClick={() => onChangeMode({ kind: 'stratagem', stratagemType: 'fire' })}
            >
              อุบายเพลิง ({getEffectiveWillCost(state, unit, STRATAGEMS.fire.willCost)}W)
            </button>
            <button
              className={`btn btn-gold btn-sm ${actionMode.kind === 'stratagem' && actionMode.stratagemType === 'confuse' ? 'btn-active' : ''}`}
              disabled={disabled || unit.will < getEffectiveWillCost(state, unit, STRATAGEMS.confuse.willCost)}
              onClick={() => onChangeMode({ kind: 'stratagem', stratagemType: 'confuse' })}
            >
              ปั่นป่วน ({getEffectiveWillCost(state, unit, STRATAGEMS.confuse.willCost)}W)
            </button>
            <button
              className={`btn btn-primary btn-sm ${actionMode.kind === 'stratagem' && actionMode.stratagemType === 'rally' ? 'btn-active' : ''}`}
              disabled={disabled || unit.will < getEffectiveWillCost(state, unit, STRATAGEMS.rally.willCost)}
              onClick={() => onChangeMode({ kind: 'stratagem', stratagemType: 'rally' })}
            >
              ปลุกใจ ({getEffectiveWillCost(state, unit, STRATAGEMS.rally.willCost)}W)
            </button>
          </div>

          <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px dashed var(--border-ink)' }}>
            <div className="muted" style={{ marginBottom: 6 }}>
              สิ่งปลูกสร้างสนามรบ (เลือกช่องติดกองทัพ):
            </div>
            <div className="btn-grid">
              <button
                className={`btn btn-sm ${actionMode.kind === 'fieldBuild' && actionMode.buildingType === 'watchtower' ? 'btn-active' : ''}`}
                disabled={disabled}
                onClick={() => onChangeMode({ kind: 'fieldBuild', buildingType: 'watchtower' })}
              >
                สร้าง{BUILDINGS.watchtower.shortLabel} ({BUILDINGS.watchtower.goldCost}G)
              </button>
              <button
                className={`btn btn-sm ${actionMode.kind === 'fieldBuild' && actionMode.buildingType === 'fireTrap' ? 'btn-active' : ''}`}
                disabled={disabled}
                onClick={() => onChangeMode({ kind: 'fieldBuild', buildingType: 'fireTrap' })}
              >
                วาง{BUILDINGS.fireTrap.shortLabel} ({BUILDINGS.fireTrap.goldCost}G)
              </button>
            </div>
          </div>

          <div className="muted" style={{ marginTop: 8 }}>
            {actionMode.kind === 'attack' && actionMode.useTactic
              ? `ท่าไม้ตาย: ${unitInfo.tacticDesc}`
              : actionMode.kind === 'stratagem'
                ? STRATAGEMS[actionMode.stratagemType].description
                : 'คลิกช่องไฮไลต์บนแผนที่เพื่อสั่งการกองทัพ'}
          </div>
        </div>
      )}
    </div>
  );
};
