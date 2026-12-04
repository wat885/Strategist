import React, { useMemo, useState } from 'react';
import { getChronicleById, tryUnlockChronicle } from './engine/chronicles';
import {
  buildInCitySlot,
  deployUnitFromCity,
  drillCityTroops,
  getCityBuildSlots,
  produceWeapon,
  recruitTroops,
} from './engine/city';
import { attackCity, attackUnit, buildFieldStructure } from './engine/combat';
import { playDebateCard, startDebate } from './engine/debate';
import {
  addFloatingEffect,
  appendLog,
  createInitialGameState,
  endPlayerTurn,
  loadGameState,
  moveUnit,
  saveGameState,
} from './engine/gameState';
import { getNeighbors, getReachableHexes, getUnitBaseMovement, hexDistance, hexKey } from './engine/hex';
import { executeStratagem, STRATAGEMS } from './engine/stratagem';
import { BUILDINGS, TERRAIN_LABELS, UNIT_TYPES } from './engine/traits';
import type { CityBuildingType, GameState, HexCoord, UnitType } from './types/game';
import { BattleLog } from './ui/BattleLog';
import { ChronicleModal } from './ui/ChronicleModal';
import { CityPanel } from './ui/CityPanel';
import { CodexModal } from './ui/CodexModal';
import { DebateModal } from './ui/DebateModal';
import { HexCanvas, type HexHighlights } from './ui/HexCanvas';
import { TopBar } from './ui/TopBar';
import { UnitPanel, type UnitActionMode } from './ui/UnitPanel';

export const App: React.FC = () => {
  const [state, setState] = useState<GameState>(() => createInitialGameState());
  const [selectedHex, setSelectedHex] = useState<HexCoord | null>(() => {
    const initial = createInitialGameState();
    return { q: initial.cities.xinye.q, r: initial.cities.xinye.r };
  });
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [actionMode, setActionMode] = useState<UnitActionMode>({ kind: 'move' });
  const [pendingBuild, setPendingBuild] = useState<{
    cityId: string;
    buildingType: CityBuildingType;
    officerId: string;
  } | null>(null);
  const [codexOpen, setCodexOpen] = useState(false);

  const selectedUnit = selectedUnitId ? state.units[selectedUnitId] ?? null : null;
  const selectedTile = selectedHex ? state.tiles[hexKey(selectedHex)] ?? null : null;
  const selectedCity = selectedTile?.cityId ? state.cities[selectedTile.cityId] ?? null : null;

  const highlights: HexHighlights = useMemo(() => {
    const move = new Set<string>();
    const attack = new Set<string>();
    const stratagem = new Set<string>();
    const buildSlot = new Set<string>();

    if (pendingBuild) {
      for (const slot of getCityBuildSlots(state, pendingBuild.cityId)) {
        buildSlot.add(hexKey(slot));
      }
      return { move, attack, stratagem, buildSlot };
    }

    if (selectedUnit && selectedUnit.factionId === 'shu' && selectedUnit.confusedTurns === 0) {
      const officer = state.officers[selectedUnit.officerId];
      const range = UNIT_TYPES[selectedUnit.unitType].range;

      if (actionMode.kind === 'move' && !selectedUnit.hasMoved) {
        const maxMove = getUnitBaseMovement(selectedUnit.unitType, officer.traitId === 'swiftCavalry');
        const citiesFaction = Object.fromEntries(
          Object.values(state.cities).map((c) => [c.id, c.factionId])
        );
        const reachable = getReachableHexes(
          selectedUnit,
          maxMove,
          selectedUnit.unitType,
          selectedUnit.factionId,
          state.tiles,
          state.units,
          citiesFaction
        );
        for (const k of reachable.keys()) move.add(k);
      }

      if ((actionMode.kind === 'attack' || actionMode.kind === 'move') && !selectedUnit.hasActed) {
        for (const other of Object.values(state.units)) {
          if (other.factionId !== selectedUnit.factionId && hexDistance(selectedUnit, other) <= range) {
            attack.add(hexKey(other));
          }
        }
        if (actionMode.kind === 'move' || !actionMode.useTactic) {
          for (const city of Object.values(state.cities)) {
            if (city.factionId !== selectedUnit.factionId && hexDistance(selectedUnit, city) <= range) {
              attack.add(hexKey(city));
            }
          }
        }
      }

      if (actionMode.kind === 'stratagem' && !selectedUnit.hasActed) {
        const sRange = STRATAGEMS[actionMode.stratagemType].range;
        for (const tile of Object.values(state.tiles)) {
          const d = hexDistance(selectedUnit, tile);
          if (d === 0 || d > sRange) continue;
          const unitOnTile = Object.values(state.units).find((u) => hexKey(u) === hexKey(tile));
          if (actionMode.stratagemType === 'fire') {
            if (unitOnTile?.factionId !== selectedUnit.factionId || tile.terrain === 'forest' || tile.building?.type === 'fireTrap') {
              stratagem.add(hexKey(tile));
            }
          } else if (actionMode.stratagemType === 'confuse') {
            if (unitOnTile && unitOnTile.factionId !== selectedUnit.factionId) {
              stratagem.add(hexKey(tile));
            }
          } else if (actionMode.stratagemType === 'rally') {
            if (unitOnTile && unitOnTile.factionId === selectedUnit.factionId) {
              stratagem.add(hexKey(tile));
            }
          }
        }
      }

      if (actionMode.kind === 'fieldBuild' && !selectedUnit.hasActed) {
        for (const n of getNeighbors(selectedUnit)) {
          const nt = state.tiles[hexKey(n)];
          if (nt && !nt.building && nt.terrain !== 'river' && nt.terrain !== 'mountain' && nt.terrain !== 'city') {
            buildSlot.add(hexKey(n));
          }
        }
      }
    }

    return { move, attack, stratagem, buildSlot };
  }, [state, pendingBuild, selectedUnit, actionMode]);

  const handleHexClick = (coord: HexCoord) => {
    const key = hexKey(coord);

    // 1. Complete pending city building placement on map
    if (pendingBuild) {
      if (highlights.buildSlot.has(key)) {
        const res = buildInCitySlot(
          state,
          pendingBuild.cityId,
          coord,
          pendingBuild.buildingType,
          pendingBuild.officerId
        );
        let next = appendLog(res.state, res.message, 'domestic');
        if (res.ok) {
          next = addFloatingEffect(next, coord, `+${BUILDINGS[pendingBuild.buildingType].shortLabel}`, '#2f6b4f');
        }
        setState(next);
        setPendingBuild(null);
      } else {
        setPendingBuild(null);
      }
      return;
    }

    // 2. Unit action execution when clicking highlighted hex
    if (selectedUnit && selectedUnit.factionId === 'shu') {
      if (actionMode.kind === 'stratagem' && highlights.stratagem.has(key)) {
        const res = executeStratagem(state, selectedUnit.id, coord, actionMode.stratagemType);
        let next = appendLog(res.state, res.message, 'stratagem');
        next = addFloatingEffect(
          next,
          coord,
          res.success ? STRATAGEMS[actionMode.stratagemType].name + '!' : res.reflected ? 'สะท้อนกล!' : 'พลาด!',
          res.success ? '#d97706' : '#a63429'
        );
        if (res.success && actionMode.stratagemType === 'fire') {
          next = tryUnlockChronicle(next, 'fire_attack');
        }
        if (res.success && actionMode.stratagemType === 'confuse') {
          next = tryUnlockChronicle(next, 'confuse_success');
        }
        setState(next);
        setActionMode({ kind: 'move' });
        return;
      }

      if (actionMode.kind === 'fieldBuild' && highlights.buildSlot.has(key)) {
        const res = buildFieldStructure(state, selectedUnit.id, coord, actionMode.buildingType);
        let next = appendLog(res.state, res.message, 'domestic');
        if (res.ok) {
          next = addFloatingEffect(next, coord, `+${BUILDINGS[actionMode.buildingType].shortLabel}`, '#2f6b4f');
        }
        setState(next);
        setActionMode({ kind: 'move' });
        return;
      }

      if (highlights.attack.has(key)) {
        const useTactic = actionMode.kind === 'attack' && actionMode.useTactic;
        const targetUnit = Object.values(state.units).find((u) => hexKey(u) === key);
        const tile = state.tiles[key];

        if (targetUnit && targetUnit.factionId !== selectedUnit.factionId) {
          const res = attackUnit(state, selectedUnit.id, targetUnit.id, useTactic);
          let next = appendLog(res.state, res.message, 'combat');
          next = addFloatingEffect(
            next,
            coord,
            `-${res.damageDealt}${res.critical ? '!' : ''}`,
            res.critical ? '#d9381e' : '#a63429'
          );
          setState(next);
          setActionMode({ kind: 'move' });
          return;
        }

        if (tile?.cityId && state.cities[tile.cityId]?.factionId !== selectedUnit.factionId) {
          const res = attackCity(state, selectedUnit.id, tile.cityId);
          let next = appendLog(res.state, res.message, 'combat');
          next = addFloatingEffect(
            next,
            coord,
            res.cityCapturedId ? 'ยึดเมืองสำเร็จ!' : `กำแพง -${res.damageDealt}`,
            res.cityCapturedId ? '#2f6b4f' : '#a63429'
          );
          if (res.cityCapturedId) {
            next = tryUnlockChronicle(next, 'city_captured', res.cityCapturedId);
          }
          if (next.winnerFactionId === 'shu') {
            next = tryUnlockChronicle(next, 'victory');
          }
          setState(next);
          setActionMode({ kind: 'move' });
          return;
        }
      }

      if (actionMode.kind === 'move' && highlights.move.has(key)) {
        const next = moveUnit(state, selectedUnit.id, coord);
        setState(next);
        setSelectedHex(coord);
        setActionMode({ kind: 'attack', useTactic: false });
        return;
      }
    }

    // 3. Otherwise select unit or tile/city at clicked hex
    const unitAtHex = Object.values(state.units).find((u) => hexKey(u) === key);
    setSelectedHex(coord);
    if (unitAtHex) {
      setSelectedUnitId(unitAtHex.id);
      setActionMode(unitAtHex.hasMoved ? { kind: 'attack', useTactic: false } : { kind: 'move' });
    } else {
      setSelectedUnitId(null);
      setActionMode({ kind: 'move' });
    }
  };

  const handleRecruit = (cityId: string, officerId: string) => {
    const res = recruitTroops(state, cityId, officerId);
    let next = appendLog(res.state, res.message, 'domestic');
    if (res.ok) {
      next = addFloatingEffect(next, state.cities[cityId], '+ทหาร', '#2f6b4f');
    }
    setState(next);
  };

  const handleProduce = (cityId: string, officerId: string, weaponType: UnitType) => {
    const res = produceWeapon(state, cityId, officerId, weaponType);
    setState(appendLog(res.state, res.message, 'domestic'));
  };

  const handleDrill = (cityId: string, officerId: string) => {
    const res = drillCityTroops(state, cityId, officerId);
    setState(appendLog(res.state, res.message, 'domestic'));
  };

  const handleDeploy = (cityId: string, officerId: string, unitType: UnitType, troops: number) => {
    const res = deployUnitFromCity(state, cityId, officerId, unitType, troops);
    let next = appendLog(res.state, res.message, 'combat');
    if (res.ok && res.unitId) {
      const deployed = next.units[res.unitId];
      next = addFloatingEffect(next, deployed, 'ยกทัพ!', '#2f6b4f');
      setSelectedUnitId(res.unitId);
      setSelectedHex({ q: deployed.q, r: deployed.r });
      setActionMode({ kind: 'move' });
    }
    setState(next);
  };

  const handleStartDebate = (cityId: string, playerOfficerId: string, targetOfficerId: string) => {
    const res = startDebate(state, playerOfficerId, targetOfficerId, cityId);
    setState(appendLog(res.state, res.message, 'stratagem'));
  };

  const handlePlayDebateCard = (cardId: string, useRageBurst: boolean) => {
    setState((prev) => playDebateCard(prev, cardId, useRageBurst));
  };

  const handleCloseDebate = () => {
    setState((prev) => {
      const won = prev.debate?.result === 'player_win';
      const targetName = prev.debate ? prev.officers[prev.debate.targetOfficerId]?.name : '';
      let next: GameState = { ...prev, debate: null };
      if (won) {
        next = appendLog(next, `โต้วาทีชนะ! ${targetName} เข้าร่วมฝ่ายเล่าปี่แล้ว`, 'chronicle');
        next = tryUnlockChronicle(next, 'debate_win');
      }
      return next;
    });
  };

  const handleEndTurn = () => {
    setPendingBuild(null);
    setActionMode({ kind: 'move' });
    setState((prev) => endPlayerTurn(prev));
  };

  const pendingChronicle = state.pendingChronicleId ? getChronicleById(state.pendingChronicleId) : null;

  const activeHint = pendingBuild
    ? `คลิกช่องสีทองรอบเมืองเพื่อสร้าง "${BUILDINGS[pendingBuild.buildingType].name}"`
    : selectedUnit && selectedUnit.factionId === 'shu' && actionMode.kind === 'stratagem'
      ? `โหมดอุบาย: ${STRATAGEMS[actionMode.stratagemType].name} — คลิกเป้าหมายในช่องสีส้ม`
      : selectedUnit && selectedUnit.factionId === 'shu' && actionMode.kind === 'fieldBuild'
        ? `คลิกช่องสีทองติดทัพเพื่อสร้าง "${BUILDINGS[actionMode.buildingType].name}"`
        : null;

  return (
    <div className="app-shell">
      <TopBar
        state={state}
        onOpenCodex={() => setCodexOpen(true)}
        onSave={() => {
          const ok = saveGameState(state);
          setState((prev) => appendLog(prev, ok ? 'บันทึกเกมลงเบราว์เซอร์เรียบร้อย' : 'บันทึกเกมไม่สำเร็จ', 'info'));
        }}
        onLoad={() => {
          const loaded = loadGameState();
          if (loaded) {
            setState(appendLog(loaded, 'โหลดเซฟเกมเรียบร้อย', 'info'));
            setSelectedUnitId(null);
            setPendingBuild(null);
          } else {
            setState((prev) => appendLog(prev, 'ไม่พบไฟล์เซฟเกมที่บันทึกไว้', 'info'));
          }
        }}
        onReset={() => {
          const fresh = createInitialGameState();
          setState(fresh);
          setSelectedUnitId(null);
          setPendingBuild(null);
          setSelectedHex({ q: fresh.cities.xinye.q, r: fresh.cities.xinye.r });
        }}
        onEndTurn={handleEndTurn}
      />

      <div className="workspace-main">
        <div className="map-wrapper">
          {activeHint && (
            <div className="map-hint-banner">
              <span>{activeHint}</span>
              <button
                className="btn btn-sm"
                onClick={() => {
                  setPendingBuild(null);
                  setActionMode({ kind: 'move' });
                }}
              >
                ยกเลิก
              </button>
            </div>
          )}
          <HexCanvas
            state={state}
            selectedHex={selectedHex}
            highlights={highlights}
            onHexClick={handleHexClick}
          />
        </div>

        <aside className="sidebar">
          <div className="sidebar-body">
            {state.winnerFactionId && (
              <div className="panel-card" style={{ borderColor: 'var(--seal-red)', background: '#fdf0ec' }}>
                <h3 style={{ margin: '0 0 6px' }}>
                  {state.winnerFactionId === 'shu'
                    ? 'ชัยชนะ! ฝ่ายเล่าปี่ครองเกงจิ๋วสำเร็จ!'
                    : 'พ่ายแพ้! ฝ่ายโจโฉยึดครองเกงจิ๋วทั้งหมด'}
                </h3>
                <div className="muted">เปิดอ่าน "ตำราสามก๊ก" เพื่อทบทวนเหตุการณ์ หรือกด "เริ่มใหม่" เพื่อแก้มือ</div>
              </div>
            )}

            {selectedUnit ? (
              <UnitPanel
                state={state}
                unit={selectedUnit}
                actionMode={actionMode}
                onChangeMode={setActionMode}
              />
            ) : selectedCity ? (
              <CityPanel
                state={state}
                city={selectedCity}
                pendingBuild={pendingBuild}
                onStartBuild={(cityId, buildingType, officerId) =>
                  setPendingBuild({ cityId, buildingType, officerId })
                }
                onCancelBuild={() => setPendingBuild(null)}
                onRecruit={handleRecruit}
                onProduce={handleProduce}
                onDrill={handleDrill}
                onDeploy={handleDeploy}
                onStartDebate={handleStartDebate}
              />
            ) : selectedTile ? (
              <div className="panel-card">
                <div className="panel-header">
                  <h3>ข้อมูลพื้นที่ ({selectedTile.col}, {selectedTile.row})</h3>
                </div>
                <p style={{ margin: '4px 0', fontSize: 13.5 }}>{TERRAIN_LABELS[selectedTile.terrain]}</p>
                {selectedTile.building && (
                  <div className="trait-box">
                    <strong>สิ่งปลูกสร้าง:</strong> {BUILDINGS[selectedTile.building.type].name} —{' '}
                    {BUILDINGS[selectedTile.building.type].description}
                  </div>
                )}
                {selectedTile.fireTurns > 0 && (
                  <div className="muted" style={{ color: 'var(--seal-red)', fontWeight: 700 }}>
                    🔥 พื้นที่กำลังลุกไหม้ (อีก {selectedTile.fireTurns} เทิร์น)
                  </div>
                )}
              </div>
            ) : (
              <div className="panel-card">
                <h3>ยินดีต้อนรับสู่ Strategist</h3>
                <p className="muted">คลิกที่เมืองซินเอี๋ยหรือกังเหล็งเพื่อพัฒนาสิ่งปลูกสร้าง ยกทัพออกศึก หรือโต้วาทีเกลี้ยกล่อมขุนพล</p>
              </div>
            )}
          </div>

          <BattleLog logs={state.logs} />
        </aside>
      </div>

      {pendingChronicle && (
        <ChronicleModal
          entry={pendingChronicle}
          onClose={() => setState((prev) => ({ ...prev, pendingChronicleId: null }))}
        />
      )}

      {state.debate?.active && (
        <DebateModal
          state={state}
          debate={state.debate}
          onPlayCard={handlePlayDebateCard}
          onClose={handleCloseDebate}
        />
      )}

      {codexOpen && <CodexModal state={state} onClose={() => setCodexOpen(false)} />}
    </div>
  );
};
