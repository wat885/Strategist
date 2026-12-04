import {
  DiplomacyRelation,
  FormulaTrace,
  GameState,
} from '../schema/entities.js';
import { HookId } from '../schema/enums.js';
import { affinityDistance } from '../formulas/unitStats.js';
import { rollPercent } from '../rng.js';

export function getDiplomacyRelation(
  state: GameState,
  forceA: number,
  forceB: number
): DiplomacyRelation | undefined {
  return state.diplomacy.find(
    (r) => (r.forceA === forceA && r.forceB === forceB) || (r.forceA === forceB && r.forceB === forceA)
  );
}

function ensureRelation(state: GameState, forceA: number, forceB: number): DiplomacyRelation {
  let rel = getDiplomacyRelation(state, forceA, forceB);
  if (!rel) {
    rel = { forceA, forceB, friendliness: 30, state: 'neutral', truceTurns: 0 };
    state.diplomacy.push(rel);
  }
  return rel;
}

export function getDiplomacyLabel(stateKey: DiplomacyRelation['state']): string {
  switch (stateKey) {
    case 'allied':
      return 'พันธมิตร';
    case 'truce':
      return 'สงบศึก';
    case 'neutral':
      return 'เป็นกลาง';
    case 'hostile':
      return 'ศัตรู';
  }
}

export interface DiplomacyResult {
  ok: boolean;
  message: string;
  state: GameState;
  trace?: FormulaTrace;
}

/**
 * Send Diplomatic Gift (500 Gold, 20 AP) to boost friendliness.
 */
export function sendDiplomaticGift(
  state: GameState,
  targetForceId: number,
  envoyId: number
): DiplomacyResult {
  const next = structuredClone(state);
  const myForce = next.forces[next.activeForceId];
  const targetForce = next.forces[targetForceId];
  const envoy = next.persons[envoyId];
  if (!myForce || !targetForce || !envoy || myForce.id === targetForceId) {
    return { ok: false, message: 'ข้อมูลการทูตไม่ถูกต้อง', state };
  }
  if (myForce.ap < 20) return { ok: false, message: 'AP ไม่พอ (ต้องการ 20 AP)', state };
  const capital = Object.values(next.bases).find((b) => b.forceId === myForce.id && b.gold >= 500);
  if (!capital) return { ok: false, message: 'ไม่มีฐานที่มีทองพอส่งบรรณาการ (500 ทอง)', state };

  const rel = ensureRelation(next, myForce.id, targetForceId);
  const myLeader = next.persons[myForce.leaderId];
  const targetLeader = next.persons[targetForce.leaderId];
  const affDist = myLeader && targetLeader ? affinityDistance(myLeader.affinity, targetLeader.affinity) : 35;

  const gain = Math.max(12, Math.floor(14 + envoy.stats.cha * 0.14 - affDist * 0.08));
  capital.gold -= 500;
  myForce.ap -= 20;
  envoy.actionDone = true;
  rel.friendliness = Math.min(100, rel.friendliness + gain);
  if (rel.state === 'hostile' && rel.friendliness >= 40) rel.state = 'neutral';

  const targetCap = Object.values(next.bases).find((b) => b.forceId === targetForceId);
  if (targetCap) targetCap.gold += 500;

  const trace: FormulaTrace = {
    id: `trace_dip_${next.nextId++}`,
    turn: next.turn,
    hookId: HookId.FUNC_206_STRATAGEM_CHANCE,
    preset: next.hookPreset,
    title: `การทูต: ส่งบรรณาการให้ ${targetForce.shortName}`,
    summary: `มิตรภาพ +${gain} (รวม ${rel.friendliness}/100)`,
    steps: [
      { label: 'เสน่ห์ทูต & ระยะ Affinity', expression: `ทูต ${envoy.name} (CHA ${envoy.stats.cha}), dist=${affDist}`, value: `+${gain}` },
    ],
    finalValue: `${rel.friendliness}/100`,
  };
  next.traces.unshift(trace);
  next.logs.unshift({
    id: `log_${next.nextId++}`,
    turn: next.turn,
    dateLabel: `ค.ศ. ${next.date.year} เดือน ${next.date.month}`,
    kind: 'domestic',
    text: `🎁 ${envoy.name} นำบรรณาการ 500 ทองมอบให้ ${targetForce.name} (มิตรภาพ +${gain} → ${rel.friendliness}/100)`,
    traceId: trace.id,
  });

  return { ok: true, message: `ส่งบรรณาการสำเร็จ มิตรภาพ +${gain}`, state: next, trace };
}

/**
 * Propose 12-turn Truce (400 Gold, 30 AP).
 */
export function proposeTruce(
  state: GameState,
  targetForceId: number,
  envoyId: number
): DiplomacyResult {
  const next = structuredClone(state);
  const myForce = next.forces[next.activeForceId];
  const targetForce = next.forces[targetForceId];
  const envoy = next.persons[envoyId];
  if (!myForce || !targetForce || !envoy) return { ok: false, message: 'ข้อมูลการทูตไม่ถูกต้อง', state };
  if (myForce.ap < 30) return { ok: false, message: 'AP ไม่พอ (ต้องการ 30 AP)', state };
  const capital = Object.values(next.bases).find((b) => b.forceId === myForce.id && b.gold >= 400);
  if (!capital) return { ok: false, message: 'ทองไม่พอเจรจาสงบศึก (400 ทอง)', state };

  const rel = ensureRelation(next, myForce.id, targetForceId);
  if (rel.state === 'allied') return { ok: false, message: 'เป็นพันธมิตรกันอยู่แล้ว', state };

  const chance = Math.max(15, Math.min(95, Math.floor(20 + rel.friendliness * 0.75 + envoy.stats.cha * 0.25)));
  capital.gold -= 400;
  myForce.ap -= 30;
  envoy.actionDone = true;

  const trace: FormulaTrace = {
    id: `trace_truce_${next.nextId++}`,
    turn: next.turn,
    hookId: HookId.FUNC_206_STRATAGEM_CHANCE,
    preset: next.hookPreset,
    title: `การทูต: เจรจาสงบศึกกับ ${targetForce.shortName}`,
    summary: `โอกาสสำเร็จ ${chance}%`,
    steps: [
      { label: 'สูตรโอกาสสงบศึก', expression: `20 + มิตรภาพ(${rel.friendliness})×0.75 + CHA(${envoy.stats.cha})×0.25`, value: `${chance}%` },
    ],
    finalValue: `${chance}%`,
  };
  next.traces.unshift(trace);

  if (rollPercent(next.rng, chance)) {
    rel.state = 'truce';
    rel.truceTurns = 12;
    rel.friendliness = Math.min(100, rel.friendliness + 10);
    myForce.tp += 40;
    next.logs.unshift({
      id: `log_${next.nextId++}`,
      turn: next.turn,
      dateLabel: `ค.ศ. ${next.date.year} เดือน ${next.date.month}`,
      kind: 'domestic',
      text: `🕊️ ${envoy.name} เจรจาสงบศึกกับ ${targetForce.name} สำเร็จเป็นเวลา 12 เทิร์น! (+40 TP)`,
      traceId: trace.id,
    });
    return { ok: true, message: `สงบศึกกับ ${targetForce.shortName} สำเร็จ 12 เทิร์น!`, state: next, trace };
  }

  next.logs.unshift({
    id: `log_${next.nextId++}`,
    turn: next.turn,
    dateLabel: `ค.ศ. ${next.date.year} เดือน ${next.date.month}`,
    kind: 'domestic',
    text: `❌ ${targetForce.name} ปฏิเสธข้อเสนอสงบศึกของ ${envoy.name} (โอกาส ${chance}%)`,
    traceId: trace.id,
  });
  return { ok: true, message: `${targetForce.shortName} ปฏิเสธข้อเสนอสงบศึก`, state: next, trace };
}

/**
 * Propose Full Alliance (600 Gold, 30 AP, requires friendliness >= 55).
 */
export function proposeAlliance(
  state: GameState,
  targetForceId: number,
  envoyId: number
): DiplomacyResult {
  const next = structuredClone(state);
  const myForce = next.forces[next.activeForceId];
  const targetForce = next.forces[targetForceId];
  const envoy = next.persons[envoyId];
  if (!myForce || !targetForce || !envoy) return { ok: false, message: 'ข้อมูลการทูตไม่ถูกต้อง', state };
  if (myForce.ap < 30) return { ok: false, message: 'AP ไม่พอ (ต้องการ 30 AP)', state };
  const capital = Object.values(next.bases).find((b) => b.forceId === myForce.id && b.gold >= 600);
  if (!capital) return { ok: false, message: 'ทองไม่พอผูกพันธมิตร (600 ทอง)', state };

  const rel = ensureRelation(next, myForce.id, targetForceId);
  if (rel.state === 'allied') return { ok: false, message: 'เป็นพันธมิตรกันอยู่แล้ว', state };
  if (rel.friendliness < 55) {
    return { ok: false, message: `มิตรภาพต้องถึง 55 ขึ้นไป (ปัจจุบัน ${rel.friendliness}) — ส่งบรรณาการก่อน`, state };
  }

  const chance = Math.max(25, Math.min(98, Math.floor(rel.friendliness * 0.8 + envoy.stats.cha * 0.25)));
  capital.gold -= 600;
  myForce.ap -= 30;
  envoy.actionDone = true;

  if (rollPercent(next.rng, chance)) {
    rel.state = 'allied';
    rel.truceTurns = 0;
    rel.friendliness = Math.min(100, rel.friendliness + 15);
    myForce.tp += 80;
    next.logs.unshift({
      id: `log_${next.nextId++}`,
      turn: next.turn,
      dateLabel: `ค.ศ. ${next.date.year} เดือน ${next.date.month}`,
      kind: 'domestic',
      text: `🤝 ${myForce.name} ผูกพันธมิตรกับ ${targetForce.name} สำเร็จ! (+80 TP)`,
    });
    return { ok: true, message: `ผูกพันธมิตรกับ ${targetForce.shortName} สำเร็จ!`, state: next };
  }

  next.logs.unshift({
    id: `log_${next.nextId++}`,
    turn: next.turn,
    dateLabel: `ค.ศ. ${next.date.year} เดือน ${next.date.month}`,
    kind: 'domestic',
    text: `❌ ${targetForce.name} ปฏิเสธการผูกพันธมิตร (โอกาส ${chance}%)`,
  });
  return { ok: true, message: `${targetForce.shortName} ปฏิเสธการผูกพันธมิตร`, state: next };
}

/**
 * Break Alliance / Truce and declare war!
 */
export function breakDiplomacy(state: GameState, targetForceId: number): DiplomacyResult {
  const next = structuredClone(state);
  const myForce = next.forces[next.activeForceId];
  const targetForce = next.forces[targetForceId];
  if (!myForce || !targetForce) return { ok: false, message: 'ไม่พบฝ่ายเป้าหมาย', state };

  const rel = ensureRelation(next, myForce.id, targetForceId);
  rel.state = 'hostile';
  rel.truceTurns = 0;
  rel.friendliness = 0;

  next.logs.unshift({
    id: `log_${next.nextId++}`,
    turn: next.turn,
    dateLabel: `ค.ศ. ${next.date.year} เดือน ${next.date.month}`,
    kind: 'combat',
    text: `⚔️ ${myForce.name} ฉีกสัญญาและประกาศศึกกับ ${targetForce.name}!`,
  });
  return { ok: true, message: `ประกาศศึกกับ ${targetForce.shortName} แล้ว!`, state: next };
}

/**
 * Ransom one of our captured officers held by another force (500 Gold, 20 AP).
 */
export function ransomCaptive(
  state: GameState,
  captivePersonId: number
): DiplomacyResult {
  const next = structuredClone(state);
  const myForce = next.forces[next.activeForceId];
  const captive = next.persons[captivePersonId];
  if (!myForce || !captive || captive.forceId !== myForce.id || captive.status !== 'captive') {
    return { ok: false, message: 'ไม่พบเชลยฝ่ายเราที่จะไถ่ตัว', state };
  }
  if (myForce.ap < 20) return { ok: false, message: 'AP ไม่พอ (ต้องการ 20 AP)', state };

  const myBase = Object.values(next.bases).find((b) => b.forceId === myForce.id && b.gold >= 500);
  if (!myBase) return { ok: false, message: 'ทองไม่พอไถ่ตัวเชลย (500 ทอง)', state };

  const captorBase = captive.baseId ? next.bases[captive.baseId] : null;
  myBase.gold -= 500;
  if (captorBase) captorBase.gold += 500;
  myForce.ap -= 20;

  captive.status = 'active';
  captive.baseId = myBase.id;
  captive.actionDone = true;

  next.logs.unshift({
    id: `log_${next.nextId++}`,
    turn: next.turn,
    dateLabel: `ค.ศ. ${next.date.year} เดือน ${next.date.month}`,
    kind: 'domestic',
    text: `💰 ไถ่ตัวขุนพล ${captive.name} กลับคืนสู่ ${myBase.name} สำเร็จ (-500 ทอง)`,
  });
  return { ok: true, message: `ไถ่ตัว ${captive.name} กลับคืนสู่ ${myBase.name} สำเร็จ!`, state: next };
}
