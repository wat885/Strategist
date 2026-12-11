import React from 'react';
import {
  areForcesHostile,
  computeCombatDamage,
  computeCounterDamage,
  computeSiegeBaseDamage,
  evaluateCritTrigger,
  evaluateDuelAcceptance,
  evaluateStratagem,
  formatOfficerName,
  GameState,
  getAssistAttackChance,
  getDerivedUnitStats,
  getNeighbors,
  getTile,
  HexPos,
  hexDistance,
  NameDisplayMode,
  STRATAGEM_SPECS,
  TACTIC_SPECS,
  toIndex,
  Unit,
} from '@san11/core';
import { UnitTargetingMode } from './UnitCommandPanel.js';

interface ActionPreviewTooltipProps {
  state: GameState;
  nameDisplayMode: NameDisplayMode;
  selectedUnit: Unit | null;
  hoveredPos: HexPos | null;
  targeting: UnitTargetingMode;
  reachableHexes: Map<number, number>;
  attackableHexes: Set<number>;
}

/**
 * San11-style Live Tactical Preview Card:
 * Shows exact predicted damage (Normal / CRIT), counter-attack, assist attack allies,
 * stratagem success %, or ZOC halt status BEFORE clicking!
 */
export const ActionPreviewTooltip: React.FC<ActionPreviewTooltipProps> = ({
  state,
  nameDisplayMode,
  selectedUnit,
  hoveredPos,
  targeting,
  reachableHexes,
  attackableHexes,
}) => {
  if (!selectedUnit || !hoveredPos) return null;
  const idx = toIndex(state.map, hoveredPos.x, hoveredPos.y);
  const tile = getTile(state.map, hoveredPos.x, hoveredPos.y);
  if (!tile) return null;

  // 1. Movement / ZOC Preview
  if (targeting.kind === 'idle' && reachableHexes.has(idx)) {
    const rem = reachableHexes.get(idx) ?? 0;
    const isBase = tile.baseId !== -1 && state.bases[tile.baseId]?.forceId === selectedUnit.forceId;
    return (
      <div className="preview-card">
        <div className="preview-header">
          <span>{isBase ? `🏯 เข้าประจำการ ${state.bases[tile.baseId].name}` : `🧭 เคลื่อนทัพไป (${hoveredPos.x}, ${hoveredPos.y})`}</span>
          <span style={{ color: rem === 0 && !isBase ? '#fbbf24' : '#4ade80' }}>
            {isBase ? 'ส่งมอบเสบียง/ทหาร' : rem === 0 ? '⚠️ ติด ZOC หยุดเดิน' : `เหลือ Move ${rem}`}
          </span>
        </div>
      </div>
    );
  }

  // 2. Attack / Tactic Preview
  if (targeting.kind === 'attack' && attackableHexes.has(idx)) {
    const tactic = TACTIC_SPECS[targeting.tacticId];
    const atkName = formatOfficerName(state.persons[selectedUnit.officerIds[0]], nameDisplayMode) || 'ทัพเรา';

    // Target = Enemy Base
    if (tile.baseId !== -1) {
      const base = state.bases[tile.baseId];
      if (base && areForcesHostile(state, selectedUnit.forceId, base.forceId)) {
        const normal = computeSiegeBaseDamage(state, selectedUnit, base, targeting.tacticId, false);
        const crit = computeSiegeBaseDamage(state, selectedUnit, base, targeting.tacticId, true);
        return (
          <div className="preview-card preview-combat">
            <div className="preview-header">
              <span>⚔️ {atkName} → {base.name} ({tactic.nameTh})</span>
              <span className="skill-badge">HP {base.hp}/{base.maxHp}</span>
            </div>
            <div className="preview-grid">
              <div>
                <span className="preview-label">ดาเมจกำแพง:</span>{' '}
                <strong style={{ color: '#f87171' }}>-{normal.baseHpDamage}</strong>{' '}
                <span style={{ color: '#facc15', fontSize: 11 }}>(CRIT -{crit.baseHpDamage})</span>
              </div>
              <div>
                <span className="preview-label">ทหารในฐาน:</span>{' '}
                <strong style={{ color: '#fca5a5' }}>-{normal.troopDamage}</strong>
              </div>
            </div>
          </div>
        );
      }
    }

    // Target = Enemy Unit
    if (tile.unitId !== -1) {
      const defender = state.units[tile.unitId];
      if (defender && areForcesHostile(state, selectedUnit.forceId, defender.forceId)) {
        const atkStats = getDerivedUnitStats(state, selectedUnit);
        const defStats = getDerivedUnitStats(state, defender);
        const critEval = evaluateCritTrigger(atkStats, defStats, selectedUnit.weaponId, targeting.tacticId);
        const normalRes = computeCombatDamage(state, selectedUnit, defender, targeting.tacticId, false);
        const critRes = computeCombatDamage(state, selectedUnit, defender, targeting.tacticId, true);
        const counterDmg =
          !tactic.isRanged && hexDistance(selectedUnit.pos, defender.pos) === 1
            ? computeCounterDamage(state, defender, selectedUnit)
            : 0;

        // Check Assist Attack allies adjacent to defender
        const assistAllies = getNeighbors(state.map, defender.pos)
          .map((p) => getTile(state.map, p.x, p.y)?.unitId ?? -1)
          .map((id) => state.units[id])
          .filter((u): u is Unit => Boolean(u && u.id !== selectedUnit.id && u.forceId === selectedUnit.forceId))
          .map((ally) => ({
            name: formatOfficerName(state.persons[ally.officerIds[0]], nameDisplayMode) || 'พันธมิตร',
            chance: getAssistAttackChance(state, selectedUnit, ally, defender),
          }))
          .filter((a) => a.chance > 0);

        const defName = formatOfficerName(state.persons[defender.officerIds[0]], nameDisplayMode) || 'ศัตรู';
        const counterTag =
          normalRes.counterMultiplier > 1
            ? 'ชนะทาง ×' + normalRes.counterMultiplier
            : normalRes.counterMultiplier < 1
              ? 'แพ้ทาง ×' + normalRes.counterMultiplier
              : 'เสมอทาง ×1.0';

        return (
          <div className="preview-card preview-combat">
            <div className="preview-header">
              <span>⚔️ {atkName} → {defName} ({tactic.nameTh})</span>
              <span
                className="skill-badge"
                style={{
                  color: normalRes.counterMultiplier > 1 ? '#4ade80' : normalRes.counterMultiplier < 1 ? '#f87171' : '#e5c07b',
                }}
              >
                {counterTag}
              </span>
            </div>
            <div className="preview-grid">
              <div>
                <span className="preview-label">คาดการณ์เสียหาย:</span>{' '}
                <strong style={{ color: '#f87171', fontSize: 14 }}>
                  -{critEval.guaranteedCrit ? critRes.troopDamage.toLocaleString() : normalRes.troopDamage.toLocaleString()}
                </strong>
                {!critEval.guaranteedCrit && (
                  <span style={{ color: '#facc15', fontSize: 11, marginLeft: 5 }}>
                    (CRIT -{critRes.troopDamage.toLocaleString()})
                  </span>
                )}
              </div>
              <div>
                <span className="preview-label">โอกาสคริติคอล:</span>{' '}
                <strong style={{ color: critEval.guaranteedCrit ? '#facc15' : '#e2e8f0' }}>
                  {critEval.critChance}%
                </strong>{' '}
                <span style={{ fontSize: 10.5, color: '#94a3b8' }}>({critEval.reason})</span>
              </div>
              <div>
                <span className="preview-label">ศัตรูตีโต้กลับ:</span>{' '}
                <strong style={{ color: counterDmg > 0 ? '#fb923c' : '#4ade80' }}>
                  {counterDmg > 0 ? `-${counterDmg.toLocaleString()}` : 'ไม่โดนตีโต้'}
                </strong>
              </div>
              {assistAllies.length > 0 && (
                <div>
                  <span className="preview-label">ตีประสาน:</span>{' '}
                  <strong style={{ color: '#38bdf8' }}>
                    {assistAllies[0].name} ({assistAllies[0].chance}%)
                  </strong>
                </div>
              )}
            </div>
          </div>
        );
      }
    }
  }

  // 2.5 Duel Challenge Preview
  if (targeting.kind === 'duel' && attackableHexes.has(idx) && tile.unitId !== -1) {
    const defender = state.units[tile.unitId];
    if (defender && areForcesHostile(state, selectedUnit.forceId, defender.forceId)) {
      const pLeader = state.persons[selectedUnit.officerIds[0]];
      const eLeader = state.persons[defender.officerIds[0]];
      if (pLeader && eLeader) {
        const acc = evaluateDuelAcceptance(pLeader, eLeader);
        return (
          <div className="preview-card preview-combat">
            <div className="preview-header">
              <span>⚔️ ท้าดวลตัวต่อตัว: {formatOfficerName(pLeader, nameDisplayMode)} vs {formatOfficerName(eLeader, nameDisplayMode)}</span>
              <span className="skill-badge">รับคำท้า {acc.chance}%</span>
            </div>
            <div className="preview-grid">
              <div>
                <span className="preview-label">พลังบู๊ (WAR):</span>{' '}
                <strong style={{ color: '#4ade80' }}>{pLeader.stats.war}</strong> vs{' '}
                <strong style={{ color: '#f87171' }}>{eLeader.stats.war}</strong>
              </div>
              <div>
                <span className="preview-label">ทีมดวล:</span>{' '}
                <strong>{selectedUnit.officerIds.length}v{defender.officerIds.length} Tag-Team</strong>
              </div>
            </div>
          </div>
        );
      }
    }
  }

  // 2.6 Transport Convoy Resupply Preview
  if (targeting.kind === 'resupply' && attackableHexes.has(idx) && tile.unitId !== -1) {
    const ally = state.units[tile.unitId];
    if (ally && ally.forceId === selectedUnit.forceId && ally.id !== selectedUnit.id) {
      const foodTransfer = Math.max(0, Math.min(6000, selectedUnit.food - 400));
      const troopTransfer = Math.max(0, Math.min(ally.maxTroops - ally.troops, selectedUnit.troops - 500));
      const allyName = formatOfficerName(state.persons[ally.officerIds[0]], nameDisplayMode) || 'ทัพพันธมิตร';
      return (
        <div className="preview-card" style={{ borderColor: '#4ade80' }}>
          <div className="preview-header" style={{ color: '#4ade80' }}>
            <span>📦 เติมกำลังบำรุงให้ทัพ {allyName}</span>
            <span className="skill-badge">กองลำเลียง</span>
          </div>
          <div className="preview-grid">
            <div>
              <span className="preview-label">ถ่ายโอนเสบียง:</span>{' '}
              <strong style={{ color: '#fde047' }}>+{foodTransfer.toLocaleString()}</strong>
            </div>
            <div>
              <span className="preview-label">ทหารเสริม:</span>{' '}
              <strong style={{ color: '#4ade80' }}>+{troopTransfer.toLocaleString()}</strong>
            </div>
          </div>
        </div>
      );
    }
  }

  // 3. Stratagem Preview
  if (targeting.kind === 'stratagem' && attackableHexes.has(idx)) {
    const spec = STRATAGEM_SPECS[targeting.stratagemId];
    const targetUnit = tile.unitId !== -1 ? state.units[tile.unitId] : null;
    const evalRes = evaluateStratagem(state, selectedUnit, targetUnit, targeting.stratagemId);
    const targetLabel = targetUnit
      ? formatOfficerName(state.persons[targetUnit.officerIds[0]], nameDisplayMode) || 'เป้าหมาย'
      : `พื้นที่ (${hoveredPos.x}, ${hoveredPos.y})`;

    return (
      <div className="preview-card preview-stratagem">
        <div className="preview-header">
          <span>🔥 อุบาย [{spec.nameTh}] → {targetLabel}</span>
          <span className="skill-badge">Will -{evalRes.willCost}</span>
        </div>
        <div className="preview-grid">
          <div>
            <span className="preview-label">โอกาสสำเร็จ:</span>{' '}
            <strong
              style={{
                fontSize: 14,
                color: evalRes.successChance >= 80 ? '#4ade80' : evalRes.successChance === 0 ? '#f87171' : '#facc15',
              }}
            >
              {evalRes.successChance}%
            </strong>
          </div>
          <div>
            <span className="preview-label">โอกาสคริติคอล:</span>{' '}
            <strong style={{ color: '#d8b4fe' }}>{evalRes.critChance}%</strong>
          </div>
          {evalRes.canReflect && (
            <div style={{ color: '#f87171', fontWeight: 700, gridColumn: '1 / -1' }}>
              ⚠️ ระวัง! เป้าหมายมีสกิล [สะท้อนกล] หากพลาดจะโดนย้อนศร!
            </div>
          )}
          {evalRes.canChain && (
            <div style={{ color: '#38bdf8', fontSize: 11 }}>
              🔗 สกิลกลลูกโซ่ทำงาน: ชิ่งใส่ศัตรูติดกัน
            </div>
          )}
          {evalRes.fireDamageMultiplier > 1 && targeting.stratagemId === 'fire' && (
            <div style={{ color: '#fb923c', fontSize: 11 }}>
              🔥 สกิลเทพอัคคี: ดาเมจไฟ ×{evalRes.fireDamageMultiplier}
            </div>
          )}
        </div>
      </div>
    );
  }

  return null;
};
