import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  areForcesHostile,
  breakDiplomacy,
  buildCityFacility,
  buildFieldStructure,
  computeReachableHexes,
  createConfiguredGame,
  createGameFromScenario,
  dismissPendingEvent,
  dispatchUnit,
  DispatchUnitInput,
  DistrictPolicy,
  DomesticCommand,
  DuelAction,
  DuelStance,
  endTurn,
  executeAttack,
  executeCaptive,
  executeDomesticAction,
  executeStratagem,
  FacilityType,
  finishDebate,
  finishDuel,
  fromIndex,
  GameState,
  getDerivedUnitStats,
  getHexesInRange,
  getNextNameDisplayMode,
  getTile,
  HexPos,
  HookPresetConfig,
  HookPresetId,
  IMapRenderer,
  MapOverlayState,
  moveUnit,
  NAME_MODE_LABELS,
  NameDisplayMode,
  playDebateCard,
  playDuelRound,
  proposeAlliance,
  proposeTruce,
  ransomCaptive,
  recruitOfficerDirect,
  releaseCaptive,
  relocateOfficer,
  researchTech,
  resetHookOverrides,
  resupplyUnit,
  sendDiplomaticGift,
  setBaseDistrictPolicy,
  setHookPreset,
  startDebate,
  startDuel,
  STRATAGEM_SPECS,
  TACTIC_SPECS,
  TechId,
  toIndex,
  tradeRice,
  updateHookOverrides,
} from '@san11/core';
import { createJingzhouRedCliffsScenario, createScenarioById } from '@san11/data';
import { runAiTurn, runPlayerDistrictAutomation } from '@san11/ai';
import { PixiMapRenderer } from './renderer/PixiMapRenderer.js';
import { TopBar } from './components/TopBar.js';
import { Minimap } from './components/Minimap.js';
import { InspectorPanel } from './components/InspectorPanel.js';
import { UnitCommandPanel, UnitTargetingMode } from './components/UnitCommandPanel.js';
import { BaseCommandPanel } from './components/BaseCommandPanel.js';
import { TechTreeModal } from './components/TechTreeModal.js';
import { ActionPreviewTooltip } from './components/ActionPreviewTooltip.js';
import { SaveLoadModal } from './components/SaveLoadModal.js';
import { DuelModal } from './components/DuelModal.js';
import { DebateModal } from './components/DebateModal.js';
import { DiplomacyModal } from './components/DiplomacyModal.js';
import { ModEditorModal } from './components/ModEditorModal.js';
import { CodexModal } from './components/CodexModal.js';
import { ScenarioModal, StartScenarioConfig } from './components/ScenarioModal.js';
import { EventBannerModal } from './components/EventBannerModal.js';
import { soundEngine } from './audio/soundEngine.js';
import { saveGameToSlot } from './storage/saveManager.js';

export const App: React.FC = () => {
  const [state, setState] = useState<GameState>(() =>
    createGameFromScenario(createJingzhouRedCliffsScenario(), 'san11pk_vanilla')
  );
  const [selectedPos, setSelectedPos] = useState<HexPos | null>({ x: 23, y: 28 }); // Guan Yu vanguard!
  const [hoveredPos, setHoveredPos] = useState<HexPos | null>(null);
  const [targeting, setTargeting] = useState<UnitTargetingMode>({ kind: 'idle' });
  const [rendererMode, setRendererMode] = useState<'pixi25d' | 'three3d'>('pixi25d');
  const [nameDisplayMode, setNameDisplayMode] = useState<NameDisplayMode>(() => {
    try {
      const saved = window.localStorage.getItem('san11_name_display_mode');
      if (saved === 'en_th' || saved === 'th_en' || saved === 'en' || saved === 'th') return saved;
    } catch {
      // ignore storage errors
    }
    return 'en_th';
  });
  const [showZoc, setShowZoc] = useState(true);
  const [showTerritory, setShowTerritory] = useState(false);
  const [showPassability, setShowPassability] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [showInspector, setShowInspector] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1080 : true
  );
  const [showMinimap, setShowMinimap] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth > 900 : true
  );
  const [showLog, setShowLog] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth > 900 : true
  );

  // Adapt HUD visibility smoothly when crossing desktop <-> compact tablet/mobile breakpoint
  useEffect(() => {
    let wasCompact = window.innerWidth <= 900;
    const onResize = () => {
      const isCompact = window.innerWidth <= 900;
      if (isCompact !== wasCompact) {
        wasCompact = isCompact;
        setShowMinimap(!isCompact);
        setShowLog(!isCompact);
        if (isCompact) setShowInspector(false);
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const [showTechTree, setShowTechTree] = useState(false);
  const [showDiplomacy, setShowDiplomacy] = useState(false);
  const [showCodex, setShowCodex] = useState(false);
  const [showModEditor, setShowModEditor] = useState(false);
  const [showScenarioModal, setShowScenarioModal] = useState(false);
  const [showSaveLoad, setShowSaveLoad] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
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

  // Compute Reachable, Path Preview, & Attackable Overlays for the currently selected unit
  const overlays: MapOverlayState = useMemo(() => {
    let reachableHexes = new Map<number, number>();
    let hoveredPath: HexPos[] = [];
    const attackableHexes = new Set<number>();

    if (
      selectedUnit &&
      selectedUnit.forceId === state.activeForceId &&
      !state.forces[selectedUnit.forceId]?.isAI &&
      selectedUnit.status === 'normal'
    ) {
      if (targeting.kind === 'idle' && !selectedUnit.hasMoved && !selectedUnit.actionDone) {
        const stats = getDerivedUnitStats(state, selectedUnit);
        const reachRes = computeReachableHexes(state, selectedUnit, stats.move);
        reachableHexes = reachRes.reachable;

        // Reconstruct movement path when hovering any reachable hex!
        if (hoveredPos) {
          const hIdx = toIndex(state.map, hoveredPos.x, hoveredPos.y);
          if (reachableHexes.has(hIdx)) {
            const path: HexPos[] = [];
            let cur: number | undefined = hIdx;
            let guard = 0;
            while (cur !== undefined && guard < 40) {
              path.push(fromIndex(state.map, cur));
              cur = reachRes.parent.get(cur);
              guard++;
            }
            hoveredPath = path.reverse();
          }
        }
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
      } else if (targeting.kind === 'duel') {
        for (const p of getHexesInRange(state.map, selectedUnit.pos, 1, 1)) {
          const t = getTile(state.map, p.x, p.y);
          const enemyUnit = t && t.unitId !== -1 ? state.units[t.unitId] : null;
          if (enemyUnit && areForcesHostile(state, selectedUnit.forceId, enemyUnit.forceId)) {
            attackableHexes.add(toIndex(state.map, p.x, p.y));
          }
        }
      } else if (targeting.kind === 'resupply') {
        for (const p of getHexesInRange(state.map, selectedUnit.pos, 1, 1)) {
          const t = getTile(state.map, p.x, p.y);
          const allyUnit = t && t.unitId !== -1 ? state.units[t.unitId] : null;
          if (allyUnit && allyUnit.forceId === selectedUnit.forceId && allyUnit.id !== selectedUnit.id) {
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
      hoveredPath,
      reachableHexes,
      attackableHexes,
      showZocOverlay: showZoc,
      showTerritoryOverlay: showTerritory,
      showPassabilityOverlay: showPassability,
      showGridLines: showGrid,
      nameDisplayMode,
    };
  }, [state, selectedUnit, selectedPos, hoveredPos, targeting, showZoc, showTerritory, showPassability, showGrid, nameDisplayMode]);

  // Handle Hex Click via latest refs to avoid stale closures in Pixi event listeners
  const clickHandlerRef = useRef<(pos: HexPos) => void>(() => {});
  clickHandlerRef.current = (pos: HexPos) => {
    const idx = toIndex(state.map, pos.x, pos.y);

    // 1. Active targeting command
    if (selectedUnit && targeting.kind !== 'idle') {
      if (targeting.kind === 'attack' && overlays.attackableHexes.has(idx)) {
        const res = executeAttack(state, selectedUnit.id, pos, targeting.tacticId);
        if (res.ok) {
          const hadCrit = res.state.recentFX.some((f) => f.kind === 'crit');
          const hadFire = res.state.recentFX.some((f) => f.kind === 'fire');
          if (hadFire) soundEngine.playFire();
          else soundEngine.playAttack(hadCrit);
        }
        setState(res.state);
        setTargeting({ kind: 'idle' });
        if (!res.ok) flashToast(res.message);
        return;
      }
      if (targeting.kind === 'duel' && overlays.attackableHexes.has(idx)) {
        const t = getTile(state.map, pos.x, pos.y);
        if (t && t.unitId !== -1) {
          const res = startDuel(state, selectedUnit.id, t.unitId);
          if (res.ok) soundEngine.playAttack(true);
          setState(res.state);
          setTargeting({ kind: 'idle' });
          flashToast(res.message);
          return;
        }
      }
      if (targeting.kind === 'resupply' && overlays.attackableHexes.has(idx)) {
        const t = getTile(state.map, pos.x, pos.y);
        if (t && t.unitId !== -1) {
          const res = resupplyUnit(state, selectedUnit.id, t.unitId);
          if (res.ok) soundEngine.playBuild();
          setState(res.state);
          setTargeting({ kind: 'idle' });
          flashToast(res.message);
          return;
        }
      }
      if (targeting.kind === 'stratagem' && overlays.attackableHexes.has(idx)) {
        const res = executeStratagem(state, selectedUnit.id, pos, targeting.stratagemId);
        if (res.ok) {
          if (targeting.stratagemId === 'fire') soundEngine.playFire();
          else soundEngine.playStratagem(!res.message.includes('ล้มเหลว') && !res.message.includes('สะท้อน'));
        }
        setState(res.state);
        setTargeting({ kind: 'idle' });
        if (!res.ok) flashToast(res.message);
        return;
      }
      if (targeting.kind === 'buildStructure' && overlays.attackableHexes.has(idx)) {
        const res = buildFieldStructure(state, selectedUnit.id, pos, targeting.structureType);
        if (res.ok) soundEngine.playBuild();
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
        soundEngine.playMarch();
        setState(res.state);
        setSelectedPos(res.state.units[selectedUnit.id] ? pos : null);
        return;
      }
      flashToast(res.message);
    }

    // 3. Otherwise select the clicked hex
    soundEngine.playClick();
    setSelectedPos(pos);
    setTargeting({ kind: 'idle' });
  };

  // Keep latest state/overlays in refs so hot-swapping PixiJS 2.5D <-> Three.js 3D syncs immediately
  const latestStateRef = useRef(state);
  latestStateRef.current = state;
  const latestOverlaysRef = useRef(overlays);
  latestOverlaysRef.current = overlays;

  // Mount active IMapRenderer (PixiJS v8 2.5D or lazy-loaded Three.js Full 3D) seamlessly!
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let cancelled = false;
    let activeRenderer: IMapRenderer | null = null;

    (async () => {
      const renderer: IMapRenderer =
        rendererMode === 'three3d'
          ? new (await import('./renderer/ThreeMapRenderer.js')).ThreeMapRenderer()
          : new PixiMapRenderer();
      if (cancelled) return;
      activeRenderer = renderer;
      rendererRef.current = renderer;
      await renderer.mount(host);
      if (cancelled) {
        renderer.unmount();
        return;
      }
      renderer.setOnHexClick((pos) => clickHandlerRef.current(pos));
      renderer.setOnHexHover((pos) => setHoveredPos(pos));
      renderer.syncState(latestStateRef.current, latestOverlaysRef.current);
      const focusTarget =
        latestOverlaysRef.current.selectedPos ??
        Object.values(latestStateRef.current.bases).find(
          (b) => b.forceId === latestStateRef.current.activeForceId
        )?.pos ??
        { x: 23, y: 26 };
      renderer.focusHex(focusTarget);
    })();

    return () => {
      cancelled = true;
      activeRenderer?.unmount();
      rendererRef.current = null;
    };
  }, [rendererMode]);

  // Sync state & overlays to active IMapRenderer
  useEffect(() => {
    rendererRef.current?.syncState(state, overlays);
  }, [state, overlays]);

  // End Turn + Auto-District Delegation + AI Turns for Cao Cao & Sun Quan + Auto-Save
  const handleEndTurn = () => {
    soundEngine.playTurnDrum();
    setTargeting({ kind: 'idle' });
    const afterDistricts = runPlayerDistrictAutomation(state);
    let next = endTurn(afterDistricts).state;
    let safety = 0;
    const maxAiSteps = Math.max(24, next.forceOrder.length + 2);
    while (
      next.winnerForceId === null &&
      next.forces[next.activeForceId]?.isAI &&
      safety < maxAiSteps
    ) {
      next = runAiTurn(next);
      safety++;
    }
    setState(next);
    saveGameToSlot('autosave', next);
    flashToast(`เข้าสู่เทิร์นที่ ${next.turn} (${next.forces[next.activeForceId]?.shortName}) · บันทึกอัตโนมัติแล้ว`);
  };

  const handleDispatch = (input: DispatchUnitInput) => {
    const res = dispatchUnit(state, input);
    if (res.ok) soundEngine.playMarch();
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
    if (res.ok) soundEngine.playBuild();
    setState(res.state);
    flashToast(res.message);
  };

  const handleDomestic = (baseId: number, action: DomesticCommand, officerId: number) => {
    const res = executeDomesticAction(state, baseId, action, officerId);
    if (res.ok) soundEngine.playBuild();
    setState(res.state);
    flashToast(res.message);
  };

  const handleTradeRice = (baseId: number, mode: 'buy_food' | 'sell_food', amount: number) => {
    const res = tradeRice(state, baseId, mode, amount);
    if (res.ok) soundEngine.playClick();
    setState(res.state);
    flashToast(res.message);
  };

  const handleResearch = (techId: TechId) => {
    const res = researchTech(state, state.activeForceId, techId);
    if (res.ok) soundEngine.playStratagem(true);
    setState(res.state);
    flashToast(res.message);
  };

  const handleSwitchPreset = (preset: HookPresetId) => {
    const res = setHookPreset(state, preset);
    soundEngine.playClick();
    setState(res.state);
    flashToast(`สลับสูตรคำนวณเป็น [${preset}]`);
  };

  const handleToggleMute = () => {
    const nextMuted = soundEngine.toggleMute();
    setIsMuted(nextMuted);
    flashToast(nextMuted ? 'ปิดเสียงประกอบแล้ว' : 'เปิดเสียงประกอบแล้ว');
  };

  const handleStartDebate = (baseId: number, recruiterId: number, targetOfficerId: number) => {
    const res = startDebate(state, baseId, recruiterId, targetOfficerId);
    if (res.ok) soundEngine.playStratagem(true);
    setState(res.state);
    flashToast(res.message);
  };

  const handleRecruitDirect = (baseId: number, recruiterId: number, targetOfficerId: number) => {
    const res = recruitOfficerDirect(state, baseId, recruiterId, targetOfficerId);
    if (res.ok) soundEngine.playClick();
    setState(res.state);
    flashToast(res.message);
  };

  const handleReleaseCaptive = (baseId: number, captiveId: number) => {
    const res = releaseCaptive(state, baseId, captiveId);
    if (res.ok) soundEngine.playStratagem(true);
    setState(res.state);
    flashToast(res.message);
  };

  const handleExecuteCaptive = (baseId: number, captiveId: number) => {
    const res = executeCaptive(state, baseId, captiveId);
    if (res.ok) soundEngine.playAttack(false);
    setState(res.state);
    flashToast(res.message);
  };

  const handleRelocateOfficer = (officerId: number, targetBaseId: number) => {
    const res = relocateOfficer(state, officerId, targetBaseId);
    if (res.ok) soundEngine.playMarch();
    setState(res.state);
    flashToast(res.message);
  };

  const handleDuelRound = (stance: DuelStance, action: DuelAction) => {
    const res = playDuelRound(state, stance, action);
    if (res.ok) soundEngine.playAttack(action === 'musou' || action === 'critical');
    setState(res.state);
  };

  const handleFinishDuel = () => {
    soundEngine.playTurnDrum();
    setState((cur) => finishDuel(cur));
  };

  const handlePlayDebateCard = (cardId: string) => {
    const res = playDebateCard(state, cardId);
    if (res.ok) soundEngine.playClick();
    setState(res.state);
  };

  const handleFinishDebate = () => {
    soundEngine.playStratagem(state.activeDebate?.result === 'player_win');
    setState((cur) => finishDebate(cur));
  };

  const handleSetDistrictPolicy = (baseId: number, policy: DistrictPolicy) => {
    const res = setBaseDistrictPolicy(state, baseId, policy);
    soundEngine.playClick();
    setState(res.state);
    flashToast(res.message);
  };

  const handleSendGift = (targetForceId: number, envoyId: number) => {
    const res = sendDiplomaticGift(state, targetForceId, envoyId);
    if (res.ok) soundEngine.playStratagem(true);
    setState(res.state);
    flashToast(res.message);
  };

  const handleProposeTruce = (targetForceId: number, envoyId: number) => {
    const res = proposeTruce(state, targetForceId, envoyId);
    if (res.ok) soundEngine.playStratagem(res.message.includes('สำเร็จ'));
    setState(res.state);
    flashToast(res.message);
  };

  const handleProposeAlliance = (targetForceId: number, envoyId: number) => {
    const res = proposeAlliance(state, targetForceId, envoyId);
    if (res.ok) soundEngine.playStratagem(res.message.includes('สำเร็จ'));
    setState(res.state);
    flashToast(res.message);
  };

  const handleBreakDiplomacy = (targetForceId: number) => {
    const res = breakDiplomacy(state, targetForceId);
    soundEngine.playTurnDrum();
    setState(res.state);
    flashToast(res.message);
  };

  const handleRansomCaptive = (captivePersonId: number) => {
    const res = ransomCaptive(state, captivePersonId);
    if (res.ok) soundEngine.playBuild();
    setState(res.state);
    flashToast(res.message);
  };

  const handleApplyHookOverrides = (overrides: Partial<HookPresetConfig>) => {
    const res = updateHookOverrides(state, overrides);
    soundEngine.playBuild();
    setState(res.state);
    flashToast(res.message);
  };

  const handleResetHookOverrides = () => {
    const res = resetHookOverrides(state);
    soundEngine.playClick();
    setState(res.state);
    flashToast(res.message);
  };

  const handleStartScenario = (cfg: StartScenarioConfig) => {
    const sc = createScenarioById(cfg.scenarioId);
    const fresh = createConfiguredGame(sc, {
      preset: cfg.preset,
      difficulty: cfg.difficulty,
      humanForceIds: cfg.humanForceIds,
    });
    setState(fresh);
    const firstUnit = Object.values(fresh.units).find((u) => u.forceId === fresh.activeForceId);
    const firstBase = Object.values(fresh.bases).find((b) => b.forceId === fresh.activeForceId);
    const focusPos = firstUnit?.pos ?? firstBase?.pos ?? { x: Math.floor(fresh.map.width / 2), y: Math.floor(fresh.map.height / 2) };
    setSelectedPos(focusPos);
    setTargeting({ kind: 'idle' });
    setTimeout(() => rendererRef.current?.focusHex(focusPos), 60);
    soundEngine.playTurnDrum();
    flashToast(`เปิดฉาก ${sc.title} (${fresh.map.width}×${fresh.map.height}) สำเร็จ!`);
  };

  const handleResetScenario = () => {
    const sc = createScenarioById(state.scenarioId);
    const fresh = createGameFromScenario(sc, state.hookPreset);
    setState(fresh);
    const firstBase = Object.values(fresh.bases).find((b) => b.forceId === fresh.activeForceId);
    const focusPos = firstBase?.pos ?? { x: 23, y: 26 };
    setSelectedPos(focusPos);
    setTargeting({ kind: 'idle' });
    rendererRef.current?.focusHex(focusPos);
    flashToast(`เริ่มฉาก ${sc.title} ใหม่เรียบร้อย`);
  };

  return (
    <div className="app-shell">
      <TopBar
        state={state}
        rendererMode={rendererMode}
        nameDisplayMode={nameDisplayMode}
        showZoc={showZoc}
        showTerritory={showTerritory}
        showPassability={showPassability}
        showGrid={showGrid}
        showInspector={showInspector}
        isMuted={isMuted}
        onToggleRendererMode={() => {
          soundEngine.playClick();
          setRendererMode((m) => {
            const nextMode = m === 'pixi25d' ? 'three3d' : 'pixi25d';
            flashToast(
              nextMode === 'three3d'
                ? '🏔️ สลับเป็นโหมด Three.js 3D (คลิกขวาค้าง+ลาก หรือ Q/E หมุนกล้อง 360°)'
                : '🗺️ สลับกลับเป็นโหมด PixiJS 2.5D'
            );
            return nextMode;
          });
        }}
        onCycleNameDisplayMode={() => {
          soundEngine.playClick();
          setNameDisplayMode((cur) => {
            const nextMode = getNextNameDisplayMode(cur);
            try {
              window.localStorage.setItem('san11_name_display_mode', nextMode);
            } catch {
              // ignore storage errors
            }
            flashToast(`🌐 เปลี่ยนรูปแบบชื่อตัวละครเป็น [${NAME_MODE_LABELS[nextMode]}]`);
            return nextMode;
          });
        }}
        onToggleZoc={() => setShowZoc((v) => !v)}
        onToggleTerritory={() => setShowTerritory((v) => !v)}
        onTogglePassability={() => setShowPassability((v) => !v)}
        onToggleGrid={() => setShowGrid((v) => !v)}
        onToggleInspector={() => setShowInspector((v) => !v)}
        onToggleMute={handleToggleMute}
        onSwitchPreset={handleSwitchPreset}
        onOpenTechTree={() => setShowTechTree(true)}
        onOpenDiplomacy={() => setShowDiplomacy(true)}
        onOpenCodex={() => setShowCodex(true)}
        onOpenModEditor={() => setShowModEditor(true)}
        onOpenScenario={() => setShowScenarioModal(true)}
        onOpenSaveLoad={() => setShowSaveLoad(true)}
        onEndTurn={handleEndTurn}
        onFocusCapital={() => {
          const cap = Object.values(state.bases).find((b) => b.forceId === state.activeForceId) ?? Object.values(state.bases)[0];
          if (cap) rendererRef.current?.focusHex(cap.pos);
        }}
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
                : targeting.kind === 'duel'
                  ? 'ท้าดวลตัวต่อตัว (3v3 Duel)'
                  : targeting.kind === 'resupply'
                    ? 'ถ่ายโอนเสบียง & ทหารเสริม (กองลำเลียง)'
                    : targeting.kind === 'stratagem'
                      ? STRATAGEM_SPECS[targeting.stratagemId].nameTh
                      : targeting.structureType}
            </span>
            <button className="btn" onClick={() => setTargeting({ kind: 'idle' })}>
              ยกเลิก
            </button>
          </div>
        )}

        {/* Live Pre-Action Combat / Stratagem / ZOC Preview Card */}
        <ActionPreviewTooltip
          state={state}
          nameDisplayMode={nameDisplayMode}
          selectedUnit={selectedUnit}
          hoveredPos={hoveredPos}
          targeting={targeting}
          reachableHexes={overlays.reachableHexes}
          attackableHexes={overlays.attackableHexes}
        />

        {/* Contextual Left Command Panel (Unit or Base) */}
        {selectedUnit && (
          <UnitCommandPanel
            state={state}
            unit={selectedUnit}
            nameDisplayMode={nameDisplayMode}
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
            nameDisplayMode={nameDisplayMode}
            onDispatch={handleDispatch}
            onBuildFacility={handleBuildFacility}
            onDomestic={handleDomestic}
            onTradeRice={handleTradeRice}
            onStartDebate={handleStartDebate}
            onRecruitDirect={handleRecruitDirect}
            onReleaseCaptive={handleReleaseCaptive}
            onExecuteCaptive={handleExecuteCaptive}
            onRelocateOfficer={handleRelocateOfficer}
            onSetDistrictPolicy={handleSetDistrictPolicy}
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
        {showLog && (
          <section className="hud-panel bottom-log">
            <div className="panel-header" style={{ padding: '5px 10px' }}>
              <span className="panel-title" style={{ fontSize: 12 }}>
                📜 บันทึกสมรภูมิ ({state.scenarioTitle})
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className="desktop-only-pill" style={{ fontSize: 10.5, color: '#a8a29e' }}>
                  {rendererMode === 'three3d'
                    ? 'ลากซ้ายเลื่อน · ลากขวา/Q-E หมุน 360° · ล้อเมาส์ซูม'
                    : 'ลากเมาส์เลื่อนแผนที่ · ล้อเมาส์ซูม'}
                </span>
                <button
                  className="btn mobile-menu-btn"
                  style={{ padding: '2px 7px', fontSize: 11, minHeight: 22 }}
                  onClick={() => setShowLog(false)}
                >
                  ✕
                </button>
              </div>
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
        )}

        {/* Bottom-Right Tactical Minimap */}
        {showMinimap && (
          <Minimap
            state={state}
            onFocusHex={(pos) => rendererRef.current?.focusHex(pos)}
            onClose={() => setShowMinimap(false)}
          />
        )}

        {/* Compact Tablet / Mobile Floating HUD Dock (<= 900px) */}
        <nav className="mobile-hud-dock" aria-label="แถบเครื่องมือมือถือ">
          <button
            className={`btn ${showMinimap ? 'btn-active' : ''}`}
            onClick={() => {
              setShowMinimap((v) => !v);
              setShowLog(false);
            }}
            title="เปิด/ปิดแผนที่ย่อ"
          >
            🗺️
          </button>
          <button
            className={`btn ${showLog ? 'btn-active' : ''}`}
            onClick={() => {
              setShowLog((v) => !v);
              setShowMinimap(false);
            }}
            title="เปิด/ปิดบันทึกสมรภูมิ"
          >
            📜
          </button>
          <button
            className={`btn ${showInspector ? 'btn-active' : ''}`}
            onClick={() => setShowInspector((v) => !v)}
            title="เปิด/ปิด RE Inspector"
          >
            🔍
          </button>
          <button
            className="btn"
            onClick={() => {
              const cap =
                Object.values(state.bases).find((b) => b.forceId === state.activeForceId) ??
                Object.values(state.bases)[0];
              if (cap) rendererRef.current?.focusHex(cap.pos);
            }}
            title="กลับฐานหลัก"
          >
            🧭
          </button>
        </nav>

        {toast && <div className="toast-banner">{toast}</div>}

        {showTechTree && (
          <TechTreeModal
            state={state}
            onResearch={handleResearch}
            onClose={() => setShowTechTree(false)}
          />
        )}

        {showDiplomacy && (
          <DiplomacyModal
            state={state}
            nameDisplayMode={nameDisplayMode}
            onSendGift={handleSendGift}
            onProposeTruce={handleProposeTruce}
            onProposeAlliance={handleProposeAlliance}
            onBreakDiplomacy={handleBreakDiplomacy}
            onRansomCaptive={handleRansomCaptive}
            onClose={() => setShowDiplomacy(false)}
          />
        )}

        {showCodex && (
          <CodexModal
            state={state}
            nameDisplayMode={nameDisplayMode}
            onClose={() => setShowCodex(false)}
          />
        )}

        {showModEditor && (
          <ModEditorModal
            state={state}
            onApplyOverrides={handleApplyHookOverrides}
            onResetOverrides={handleResetHookOverrides}
            onClose={() => setShowModEditor(false)}
          />
        )}

        {showScenarioModal && (
          <ScenarioModal
            currentScenarioId={state.scenarioId}
            currentPreset={state.hookPreset}
            onStartScenario={handleStartScenario}
            onClose={() => setShowScenarioModal(false)}
          />
        )}

        {state.pendingEvent && (
          <EventBannerModal
            event={state.pendingEvent}
            onDismiss={() => setState((cur) => dismissPendingEvent(cur))}
          />
        )}

        {showSaveLoad && (
          <SaveLoadModal
            state={state}
            onLoadState={(loaded, msg) => {
              setState(loaded);
              setSelectedPos(null);
              setTargeting({ kind: 'idle' });
              flashToast(msg);
            }}
            onResetScenario={handleResetScenario}
            onClose={() => setShowSaveLoad(false)}
          />
        )}

        {state.activeDuel && (
          <DuelModal
            state={state}
            duel={state.activeDuel}
            nameDisplayMode={nameDisplayMode}
            onPlayRound={handleDuelRound}
            onFinish={handleFinishDuel}
          />
        )}

        {state.activeDebate && (
          <DebateModal
            state={state}
            debate={state.activeDebate}
            nameDisplayMode={nameDisplayMode}
            onPlayCard={handlePlayDebateCard}
            onFinish={handleFinishDebate}
          />
        )}

        {state.winnerForceId !== null && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ width: 'min(460px, 90vw)', textAlign: 'center', padding: 20 }}>
              <h2 style={{ fontFamily: 'var(--font-serif)', color: 'var(--gold-bright)', marginBottom: 8 }}>
                🏆 จบศึกสมรภูมิเกงจิ๋ว–เซ็กเพ็ก!
              </h2>
              <p style={{ color: '#e2e8f0', marginBottom: 16 }}>
                ผู้พิชิต: <strong>{state.forces[state.winnerForceId]?.name}</strong> (รวม {state.turn} เทิร์น)
              </p>
              <button className="btn btn-primary" onClick={handleResetScenario}>
                🔄 เริ่มสมรภูมิใหม่
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
