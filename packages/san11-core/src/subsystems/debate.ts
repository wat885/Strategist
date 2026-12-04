import {
  DebateCard,
  DebateCardKind,
  DebateState,
  DebateTopic,
  GameState,
  Person,
  RngState,
} from '../schema/entities.js';
import { nextInt } from '../rng.js';

export const DEBATE_TOPIC_LABELS: Record<DebateTopic, string> = {
  reason: 'เหตุผล',
  time: 'กาลเวลา',
  story: 'เรื่องราว',
};

const TOPICS: DebateTopic[] = ['reason', 'time', 'story'];
const POWER_LABELS: Record<1 | 2 | 3, string> = { 1: 'เล็ก', 2: 'กลาง', 3: 'ใหญ่' };

function drawCard(rng: RngState, officerInt: number, seq: number, forceHigh = false): DebateCard {
  const specialRoll = nextInt(rng, 1, 100);
  if (!forceHigh && specialRoll <= 26) {
    const specials: Array<{ kind: DebateCardKind; label: string }> = [
      { kind: 'shout', label: 'ตะโกนข่ม' },
      { kind: 'ignore', label: 'เพิกเฉย' },
      { kind: 'calm', label: 'สงบใจ (+HP)' },
      { kind: 'shift', label: 'เปลี่ยนประเด็น' },
    ];
    const pick = specials[nextInt(rng, 0, specials.length - 1)];
    return { id: `dc_${seq}_${nextInt(rng, 100, 999)}`, kind: pick.kind, power: 2, label: pick.label };
  }

  const topic = TOPICS[nextInt(rng, 0, 2)];
  const highBias = forceHigh ? 95 : Math.min(82, Math.max(20, officerInt - 18));
  const r = nextInt(rng, 1, 100);
  const power: 1 | 2 | 3 = r <= highBias * 0.45 ? 3 : r <= highBias ? 2 : 1;
  return {
    id: `dc_${seq}_${nextInt(rng, 100, 999)}`,
    kind: topic,
    power,
    label: `${DEBATE_TOPIC_LABELS[topic]} (${POWER_LABELS[power]})`,
  };
}

function drawHand(rng: RngState, officerInt: number, count: number, seedSeq: number, forceHigh = false): DebateCard[] {
  const cards: DebateCard[] = [];
  for (let i = 0; i < count; i++) {
    cards.push(drawCard(rng, officerInt, seedSeq + i, forceHigh));
  }
  return cards;
}

/**
 * Start a San11 Card Debate to persuade a Free Officer or Captive Prisoner to join!
 */
export function startDebate(
  state: GameState,
  baseId: number,
  playerOfficerId: number,
  targetOfficerId: number
): { ok: boolean; message: string; state: GameState } {
  const next = structuredClone(state);
  const base = next.bases[baseId];
  const playerOff = next.persons[playerOfficerId];
  const targetOff = next.persons[targetOfficerId];
  if (!base || !playerOff || !targetOff) {
    return { ok: false, message: 'ไม่พบข้อมูลขุนพลสำหรับโต้วาที', state };
  }
  const force = next.forces[base.forceId];
  if (!force || force.id !== next.activeForceId || force.ap < 20) {
    return { ok: false, message: 'ต้องการ 20 AP เพื่อเปิดโต๊ะโต้วาทีเกลี้ยกล่อม', state };
  }
  if (playerOff.baseId !== base.id || playerOff.status !== 'active' || playerOff.actionDone) {
    return { ok: false, message: `${playerOff.name} ไม่พร้อมปฏิบัติงาน`, state };
  }
  if (targetOff.status !== 'free' && targetOff.status !== 'captive') {
    return { ok: false, message: 'เป้าหมายต้องเป็นขุนพลอิสระหรือเชลยศึก', state };
  }

  force.ap -= 20;
  playerOff.actionDone = true;

  const pMax = Math.floor(80 + playerOff.stats.int * 0.45);
  const oMax = Math.floor(80 + targetOff.stats.int * 0.45);
  const topic = TOPICS[nextInt(next.rng, 0, 2)];

  const debate: DebateState = {
    active: true,
    baseId,
    playerOfficerId,
    targetOfficerId,
    purpose: targetOff.status === 'captive' ? 'recruit_captive' : 'recruit_free',
    topic,
    round: 1,
    playerHp: pMax,
    playerMaxHp: pMax,
    opponentHp: oMax,
    opponentMaxHp: oMax,
    playerRage: 0,
    opponentRage: 0,
    playerRageTurns: 0,
    opponentRageTurns: 0,
    playerHand: drawHand(next.rng, playerOff.stats.int, 5, next.nextId),
    opponentHand: drawHand(next.rng, targetOff.stats.int, 5, next.nextId + 10),
    logs: [],
    result: 'ongoing',
  };
  next.nextId += 25;
  next.activeDebate = debate;

  return {
    ok: true,
    message: `${playerOff.name} เปิดโต๊ะโต้วาทีเกลี้ยกล่อม ${targetOff.name}!`,
    state: next,
  };
}

function isTopicCard(kind: DebateCardKind): kind is DebateTopic {
  return kind === 'reason' || kind === 'time' || kind === 'story';
}

function cardStrength(card: DebateCard, currentTopic: DebateTopic, inRage: boolean): number {
  if (card.kind === 'shout') return inRage ? 95 : 75;
  if (isTopicCard(card.kind)) {
    const topicBonus = card.kind === currentTopic ? 40 : 0;
    const base = topicBonus + card.power * 12;
    return inRage ? Math.floor(base * 1.4) : base;
  }
  return 0;
}

/**
 * Play one card in the active San11 Card Debate (supports Topic Shift & 3-turn Rage Mode!).
 */
export function playDebateCard(
  state: GameState,
  cardId: string
): { ok: boolean; message: string; state: GameState } {
  const next = structuredClone(state);
  const d = next.activeDebate;
  if (!d || !d.active || d.result !== 'ongoing') {
    return { ok: false, message: 'ไม่มีการโต้วาทีที่กำลังดำเนินอยู่', state };
  }

  const pIdx = d.playerHand.findIndex((c) => c.id === cardId);
  if (pIdx === -1) return { ok: false, message: 'ไม่พบการ์ดใบนี้ในมือ', state };

  const playerOff: Person = next.persons[d.playerOfficerId];
  const oppOff: Person = next.persons[d.targetOfficerId];
  const pCard = d.playerHand.splice(pIdx, 1)[0];

  // Opponent AI picks best card matching topic or special card
  let bestOppIdx = 0;
  let bestOppScore = -1;
  d.opponentHand.forEach((c, idx) => {
    let sc = cardStrength(c, d.topic, d.opponentRageTurns > 0);
    if (c.kind === 'calm' && d.opponentHp < d.opponentMaxHp * 0.5) sc = 80;
    if (c.kind === 'ignore') sc = 32;
    if (c.kind === 'shift') sc = 38;
    if (sc > bestOppScore) {
      bestOppScore = sc;
      bestOppIdx = idx;
    }
  });
  const oCard = d.opponentHand.splice(bestOppIdx, 1)[0];

  const currentTopic = d.topic;
  let winner: 'player' | 'opponent' | 'draw' = 'draw';
  let damage = 0;
  let summary = '';

  // Handle Special Cards first
  if (pCard.kind === 'shift' || oCard.kind === 'shift') {
    const others = TOPICS.filter((t) => t !== d.topic);
    d.topic = others[nextInt(next.rng, 0, others.length - 1)];
    summary = `เปลี่ยนหัวข้อโต้วาทีเป็น [${DEBATE_TOPIC_LABELS[d.topic]}]!`;
  }

  if (pCard.kind === 'calm') {
    d.playerHp = Math.min(d.playerMaxHp, d.playerHp + 18);
    d.opponentRage = Math.max(0, d.opponentRage - 25);
    summary = `${playerOff.name} สงบจิตใจ ฟื้น HP +18 และลดโทสะคู่แข่ง!`;
  } else if (oCard.kind === 'calm') {
    d.opponentHp = Math.min(d.opponentMaxHp, d.opponentHp + 18);
    d.playerRage = Math.max(0, d.playerRage - 25);
    summary = `${oppOff.name} สงบจิตใจ ฟื้น HP +18!`;
  } else if (pCard.kind === 'ignore' || oCard.kind === 'ignore') {
    summary = `ใช้การ์ด [เพิกเฉย] ยกเลิกการโจมตีในรอบนี้!`;
  } else if (pCard.kind !== 'shift' || oCard.kind !== 'shift') {
    const pScore = cardStrength(pCard, currentTopic, d.playerRageTurns > 0) + Math.floor(playerOff.stats.int * 0.25);
    const oScore = cardStrength(oCard, currentTopic, d.opponentRageTurns > 0) + Math.floor(oppOff.stats.int * 0.25);

    if (pScore > oScore) {
      winner = 'player';
      const rageMult = d.playerRageTurns > 0 ? 1.75 : 1.0;
      damage = Math.max(12, Math.floor((16 + (pScore - oScore) * 0.35 + pCard.power * 4) * rageMult));
      d.opponentHp = Math.max(0, d.opponentHp - damage);
      d.opponentRage = Math.min(100, d.opponentRage + 32 + (pCard.kind === 'shout' ? 20 : 0));
      d.playerRage = Math.min(100, d.playerRage + 14);
      summary = `${playerOff.name} กดดันด้วย [${pCard.label}] สร้างความเสียหาย -${damage}${d.playerRageTurns > 0 ? ' (โหมดพิโรธ!)' : ''}`;
    } else if (oScore > pScore) {
      winner = 'opponent';
      const rageMult = d.opponentRageTurns > 0 ? 1.75 : 1.0;
      damage = Math.max(12, Math.floor((16 + (oScore - pScore) * 0.35 + oCard.power * 4) * rageMult));
      d.playerHp = Math.max(0, d.playerHp - damage);
      d.playerRage = Math.min(100, d.playerRage + 34 + (oCard.kind === 'shout' ? 20 : 0));
      d.opponentRage = Math.min(100, d.opponentRage + 14);
      summary = `${oppOff.name} โต้กลับด้วย [${oCard.label}] เสียหาย -${damage}`;
    } else {
      summary = `ปะทะคารมเสมอกัน! (${pCard.label} vs ${oCard.label})`;
    }
  }

  // Decrement existing rage turns, or trigger new 3-turn Rage Mode!
  if (d.playerRageTurns > 0) d.playerRageTurns -= 1;
  if (d.opponentRageTurns > 0) d.opponentRageTurns -= 1;

  let pDrawHigh = false;
  let oDrawHigh = false;
  if (d.playerRage >= 100 && d.playerRageTurns === 0) {
    d.playerRage = 0;
    d.playerRageTurns = 3;
    pDrawHigh = true;
    summary += ` 🔥 ${playerOff.name} เข้าสู่โหมดพิโรธ (3 รอบ ดาเมจ ×1.75)!`;
  }
  if (d.opponentRage >= 100 && d.opponentRageTurns === 0) {
    d.opponentRage = 0;
    d.opponentRageTurns = 3;
    oDrawHigh = true;
    summary += ` 🔥 ${oppOff.name} เข้าสู่โหมดพิโรธ!`;
  }

  // Refill hands to 5 cards
  d.playerHand.push(drawCard(next.rng, playerOff.stats.int, next.nextId++, pDrawHigh));
  d.opponentHand.push(drawCard(next.rng, oppOff.stats.int, next.nextId++, oDrawHigh));

  d.logs.unshift({
    round: d.round,
    topic: currentTopic,
    playerCard: pCard,
    opponentCard: oCard,
    winner,
    damage,
    summary,
  });

  if (d.opponentHp <= 0) d.result = 'player_win';
  else if (d.playerHp <= 0) d.result = 'opponent_win';
  d.round += 1;

  return { ok: true, message: 'จบรอบโต้วาที', state: next };
}

/**
 * Finalize Debate outcome: winning persuades the captive/free officer to join our force!
 */
export function finishDebate(state: GameState): GameState {
  const next = structuredClone(state);
  const d = next.activeDebate;
  if (!d) return next;

  const base = next.bases[d.baseId];
  const playerOff = next.persons[d.playerOfficerId];
  const targetOff = next.persons[d.targetOfficerId];
  const force = base ? next.forces[base.forceId] : null;

  if (d.result === 'player_win' && base && force && targetOff) {
    targetOff.forceId = force.id;
    targetOff.baseId = base.id;
    targetOff.status = 'active';
    targetOff.loyalty = 88;
    targetOff.actionDone = true;
    force.tp += 80;

    next.recentFX.push({
      id: `fx_${next.nextId++}`,
      pos: { ...base.pos },
      text: `ได้ตัว ${targetOff.name}!`,
      color: '#4ade80',
      kind: 'capture',
    });
    next.logs.unshift({
      id: `log_${next.nextId++}`,
      turn: next.turn,
      dateLabel: `ค.ศ. ${next.date.year} เดือน ${next.date.month}`,
      kind: 'domestic',
      text: `🗣️ ${playerOff?.name} โต้วาทีชนะ! ขุนพล ${targetOff.name} ยอมสวามิภักดิ์เข้าร่วม ${force.name} ที่ ${base.name} (+80 TP)`,
    });
  } else if (targetOff) {
    next.logs.unshift({
      id: `log_${next.nextId++}`,
      turn: next.turn,
      dateLabel: `ค.ศ. ${next.date.year} เดือน ${next.date.month}`,
      kind: 'domestic',
      text: `🗣️ ${playerOff?.name} โต้วาทีเกลี้ยกล่อม ${targetOff.name} ไม่สำเร็จ`,
    });
  }

  next.activeDebate = null;
  return next;
}
