import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  absorbCityFacilities,
  areForcesHostile,
  buildCityFacility,
  buildFieldStructure,
  computeReachableHexes,
  createGameFromScenario,
  dispatchUnit,
  DispatchUnitInput,
  DomesticCommand,
  endTurn,
  executeAttack,
  executeDomesticAction,
  executeStratagem,
  FacilityType,
  GameState,
  getDerivedUnitStats,
  getHexesInRange,
  getTile,
  HexPos,
  HookPresetId,
  IMapRenderer,
  MapOverlayState,
  moveUnit,
  researchTech,
  setHookPreset,
  STRATAGEM_SPECS,
  TACTIC_SPECS,
  TechId,
  toIndex,
  tradeRice,
} from '@san11/core';
import { createJingzhouRedCliffsScenario } from '@san11/data';
import { runAiTurn } from '@san11/ai';
import { PixiMapRenderer } from './renderer/PixiMapRenderer.js';
import { TopBar } from './components/TopBar.js';
import { Minimap } from './components/Minimap.js';
import { InspectorPanel } from './components/InspectorPanel.js';
import { UnitCommandPanel, UnitTargetingMode } from './components/UnitCommandPanel.js';
import { BaseCommandPanel } from './components/BaseCommandPanel.js';
import { TechTreeModal } from './components/TechTreeModal.js';

export const App: React.FC = () => {
  const [state, setState] = useState<GameState>(() =>
    createGameFromScenario(createJingzhouRedCliffsScenario(), 'san11pk_vanilla')
  );
  const [selectedPos, setSelectedPos] = useState<HexPos | null>({ x: 23, y: 29 }); // Guan Yu vanguard!
  const [hoveredPos, setHoveredPos] = useState<HexPos | null>(null);
  const [targeting, setTargeting] = useState<UnitTargetingMode>({ kind: 'idle' });
  const [showZoc, setShowZoc] = useState(true);
  const [showTerritory, setShowTerritory] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [showInspector, setShowInspector] = useState(true);
  const [showTechTree, setShowTechTree] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const hostRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<IMapRenderer | null>(null);

  const flashToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 2600);
  }, []);

  const selectedTile = selectedPos ? getTile(state.map, selectedPos.x, selectedPos.y) : null;
  const selectedUnit =
    selectedTile && selectedTile.unitId !== -1 ? state.units[selectedTile.unitId] ?? null : null;
  const selectedBase =
    !selectedUnit && selectedTile && selectedTile.baseId !== -1
      ? state.bases[selectedTile.baseId] ?? null
      : null;

  // Compute Reachable & Attackable Overlays for the currently selected unit
  const overlays: MapOverlayState = useMemo(() => {
    let reachableHexes = new Map<number, number>();
    const attackableHexes = new Set<number>();

    if (
      selectedUnit &&
      selectedUnit.forceId === state.activeForceId &&
      !state.forces[selectedUnit.forceId]?.isAI &&
      selectedUnit.status === 'normal'
    ) {
      if (targeting.kind === 'idle' && !selectedUnit.hasMoved && !selectedUnit.actionDone) {
        const stats = getDerivedUnitStats(state, selectedUnit);
        reachableHexes = computeReachableHexes(state, selectedUnit, stats.move).reachable;
      } else if (targeting.kind === 'attack') {
        const spec = TACTIC_SPECS[targeting.tacticId];
        for (const p of getHexesInRange(state.map, selectedUnit.pos, spec.minRange, spec.maxRange)) {
          const t = getTile(state.map, p.x, p.y);
          if (!t) continue;
          const enemyUnit = t.unitId !== -1 ? state.units[t.unitId] : null;
          const enemyBase = t.baseId !== -1 ? state.bases[t.baseId] : null;
          if (
            (enemyUnit && areForcesHostile(state, selectedUnit.forceId, enemyUnit.forceId)) ||
            (enemyBase && areForcesHostile(state, selectedUnit.forceId, enemyBase.forceId)) ||
            spec.ignitesTile
          ) {
            attackableHexes.add(toIndex(state.map, p.x, p.y));
          }
        }
      } else if (targeting.kind === 'stratagem') {
        const spec = STRATAGEM_SPECS[targeting.stratagemId];
        for (const p of getHexesInRange(state.map, selectedUnit.pos, 0, spec.range)) {
          attackableHexes.add(toIndex(state.map, p.x, p.y));
        }
      } else if (targeting.kind === 'buildStructure') {
        for (const p of getHexesInRange(state.map, selectedUnit.pos, 1, 1)) {
          const t = getTile(state.map, p.x, p.y);
          if (t && t.unitId === -1 && t.baseId === -1 && t.structureId === -1) {
            attackableHexes.add(toIndex(state.map, p.x, p.y));
          }
        }
      }
    }

    return {
      selectedPos,
      hoveredPos,
      reachableHexes,
      attackableHexes,
      showZocOverlay: showZoc,
      showTerritoryOverlay: showTerritory,
      showGridLines: showGrid,
    };
  }, [state, selectedUnit, selectedPos, hoveredPos, targeting, showZoc, showTerritory, showGrid]);

  // Handle Hex Click via latest refs to avoid stale closures in Pixi event listeners
  const clickHandlerRef = useRef<(pos: HexPos) => void>(() => {});
  clickHandlerRef.current = (pos: HexPos) => {
    const idx = toIndex(state.map, pos.x, pos.y);

    // 1. Active targeting command
    if (selectedUnit && targeting.kind !== 'idle') {
      if (targeting.kind === 'attack' && overlays.attackableHexes.has(idx)) {
        const res = executeAttack(state, selectedUnit.id, pos, targeting.tacticId);
        setState(res.state);
        setTargeting({ kind: 'idle' });
        if (!res.ok) flashToast(res.message);
        return;
      }
      if (targeting.kind === 'stratagem' && overlays.attackableHexes.has(idx)) {
        const res = executeStratagem(state, selectedUnit.id, pos, targeting.stratagemId);
        setState(res.state);
        setTargeting({ kind: 'idle' });
        if (!res.ok) flashToast(res.message);
        return;
      }
      if (targeting.kind === 'buildStructure' && overlays.attackableHexes.has(idx)) {
        const res = buildFieldStructure(state, selectedUnit.id, pos, targeting.structureType);
        setState(res.state);
        setTargeting({ kind: 'idle' });
        flashToast(res.message);
        return;
      }
      setTargeting({ kind: 'idle' });
    }

    // 2. Click a reachable hex while a player unit is selected -> Move!
    if (selectedUnit && targeting.kind === 'idle' && overlays.reachableHexes.has(idx)) {
      const res = moveUnit(state, selectedUnit.id, pos);
      if (res.ok) {
        setState(res.state);
        setSelectedPos(res.state.units[selectedUnit.id] ? pos : null);
        return;
      }
      flashToast(res.message);
    }

    // 3. Otherwise select the clicked hex
    setSelectedPos(pos);
    setTargeting({ kind: 'idle' });
  };

  // Mount PixiJS v8 Renderer once via IMapRenderer interface
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const renderer = new PixiMapRenderer();
    rendererRef.current = renderer;

    let cancelled = false;
    renderer.mount(host).then(() => {
      if (cancelled) return;
      renderer.setOnHexClick((pos) => clickHandlerRef.current(pos));
      renderer.setOnHexHover((pos) => setHoveredPos(pos));
      // Focus camera on Red Cliffs / Yangtze frontline!
      renderer.focusHex({ x: 23, y: 26 });
    });

    return () => {
      cancelled = true;
      renderer.unmount();
      rendererRef.current = null;
    };
  }, []);

  // Sync state & overlays to active IMapRenderer
  useEffect(() => {
    rendererRef.current?.syncState(state, overlays);
  }, [state, overlays]);

  // End Turn + Automated AI Turns for Cao Cao & Sun Quan
  const handleEndTurn = () => {
    setTargeting({ kind: 'idle' });
    let next = endTurn(state).state;
    let safety = 0;
    while (
      next.winnerForceId === null &&
      next.forces[next.activeForceId]?.isAI &&
      safety < 8
    ) {
      next = runAiTurn(next);
      safety++;
    }
    setState(next);
    flashToast(`เข้าสู่เทิร์นที่ ${next.turn} (${next.forces[next.activeForceId]?.shortName})`);
  };

  const handleDispatch = (input: DispatchUnitInput) => {
    const res = dispatchUnit(state, input);
    setState(res.state);
    flashToast(res.message);
  };

  const handleBuildFacility = (baseId: number, facilityType: FacilityType) => {
    const base = state.bases[baseId];
    const freeSlot = base?.devSlots.find((pos) => {
      const t = getTile(state.map, pos.x, pos.y);
      return t && t.facilityId === -1;
    });
    if (!freeSlot) {
      flashToast('ไม่มีช่องพัฒนาว่างรอบเมืองนี้');
      return;
    }
    const res = buildCityFacility(state, baseId, freeSlot, facilityType);
    setState(res.state);
    flashToast(res.message);
  };

  const handleAbsorb = (baseId: number, targetId: number, sacrificeId: number) => {
    const res = absorbCityFacilities(state, baseId, targetId, sacrificeId);
    setState(res.state);
    flashToast(res.message);
  };

  const handleDomestic = (baseId: number, action: DomesticCommand, officerId: number) => {
    const res = executeDomesticAction(state, baseId, action, officerId);
    setState(res.state);
    flashToast(res.message);
  };

  const handleTradeRice = (baseId: number, mode: 'buy_food' | 'sell_food', amount: number) => {
    const res = tradeRice(state, baseId, mode, amount);
    setState(res.state);
    flashToast(res.message);
  };

  const handleResearch = (techId: TechId) => {
    const res = researchTech(state, state.activeForceId, techId);
    setState(res.state);
    flashToast(res.message);
  };

  const handleSwitchPreset = (preset: HookPresetId) => {
    const res = setHookPreset(state, preset);
    setState(res.state);
    flashToast(`สลับสูตรคำนวณเป็น [${preset}]`);
  };

  return (
    <div className="app-shell">
      <TopBar
        state={state}
        showZoc={showZoc}
        showTerritory={showTerritory}
        showGrid={showGrid}
        showInspector={showInspector}
        onToggleZoc={() => setShowZoc((v) => !v)}
        onToggleTerritory={() => setShowTerritory((v) => !v)}
        onToggleGrid={() => setShowGrid((v) => !v)}
        onToggleInspector={() => setShowInspector((v) => !v)}
        onSwitchPreset={handleSwitchPreset}
        onOpenTechTree={() => setShowTechTree(true)}
        onEndTurn={handleEndTurn}
        onFocusCapital={() => rendererRef.current?.focusHex(state.bases[1].pos)}
      />

      <main className="main-viewport">
        {/* PixiJS v8 WebGL 2.5D Hex Map Host */}
        <div ref={hostRef} className="pixi-host" />

        {/* Active Targeting Mode Prompt */}
        {targeting.kind !== 'idle' && (
          <div className="mode-banner">
            <span>
              🎯 เลือกช่องสีแดงบนแผนที่เพื่อดำเนินการ:{' '}
              {targeting.kind === 'attack'
                ? TACTIC_SPECS[targeting.tacticId].nameTh
                : targeting.kind === 'stratagem'
                  ? STRATAGEM_SPECS[targeting.stratagemId].nameTh
                  : targeting.structureType}
            </span>
            <button className="btn" onClick={() => setTargeting({ kind: 'idle' })}>
              ยกเลิก
            </button>
          </div>
        )}

        {/* Contextual Left Command Panel (Unit or Base) */}
        {selectedUnit && (
          <UnitCommandPanel
            state={state}
            unit={selectedUnit}
            targeting={targeting}
            onSelectTargeting={setTargeting}
            onClose={() => {
              setSelectedPos(null);
              setTargeting({ kind: 'idle' });
            }}
          />
        )}

        {selectedBase && (
          <BaseCommandPanel
            state={state}
            base={selectedBase}
            onDispatch={handleDispatch}
            onBuildFacility={handleBuildFacility}
            onAbsorbFacilities={handleAbsorb}
            onDomestic={handleDomestic}
            onTradeRice={handleTradeRice}
            onClose={() => setSelectedPos(null)}
          />
        )}

        {/* Reverse Engineering Formula Inspector */}
        {showInspector && (
          <InspectorPanel
            state={state}
            hoveredPos={hoveredPos}
            onClose={() => setShowInspector(false)}
          />
        )}

        {/* Bottom-Left Battle & Chronicle Log */}
        <section className="hud-panel bottom-log">
          <div className="panel-header" style={{ padding: '5px 10px' }}>
            <span className="panel-title" style={{ fontSize: 12 }}>
              📜 บันทึกสมรภูมิ ({state.scenarioTitle})
            </span>
            <span style={{ fontSize: 10.5, color: '#a8a29e' }}>
              ลากเมาส์เลื่อนแผนที่ · ล้อเมาส์ซูม
            </span>
          </div>
          <div className="panel-body" style={{ padding: '6px 10px', gap: 2 }}>
            {state.logs.slice(0, 30).map((log) => (
              <div key={log.id} className={`log-entry log-${log.kind}`}>
                <span style={{ color: '#78716c', marginRight: 6 }}>[T{log.turn}]</span>
                {log.text}
              </div>
            ))}
          </div>
        </section>

        {/* Bottom-Right Tactical Minimap */}
        <Minimap
          state={state}
          onFocusHex={(pos) => rendererRef.current?.focusHex(pos)}
        />

        {toast && <div className="toast-banner">{toast}</div>}

        {showTechTree && (
          <TechTreeModal
            state={state}
            onResearch={handleResearch}
            onClose={() => setShowTechTree(false)}
          />
        )}
      </main>
    </div>
  );
};
