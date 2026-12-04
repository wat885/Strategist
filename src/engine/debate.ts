import type {
  DebateCard,
  DebateCardKind,
  DebateState,
  DebateTopic,
  GameState,
  Officer,
} from '../types/game';

export const DEBATE_TOPIC_LABELS: Record<DebateTopic, string> = {
  reason: 'เหตุผล (道理)',
  time: 'กาลเวลา (時事)',
  story: 'เรื่องราว (故事)',
};

export const DEBATE_CARD_LABELS: Record<DebateCardKind, string> = {
  reason: 'เหตุผล',
  time: 'กาลเวลา',
  story: 'เรื่องราว',
  shout: 'ตวาด',
  ignore: 'ลบล้าง',
  calm: 'ไตร่ตรอง',
};

const TOPICS: DebateTopic[] = ['reason', 'time', 'story'];
const POWER_LABELS: Record<1 | 2 | 3, string> = { 1: 'เล็ก', 2: 'กลาง', 3: 'ใหญ่' };

function createCard(kind: DebateCardKind, power: 1 | 2 | 3, index: number): DebateCard {
  const isSpecial = kind === 'shout' || kind === 'ignore' || kind === 'calm';
  return {
    id: `${kind}_${power}_${index}_${Math.random().toString(36).slice(2, 6)}`,
    kind,
    power,
    label: isSpecial ? DEBATE_CARD_LABELS[kind] : `${DEBATE_CARD_LABELS[kind]} (${POWER_LABELS[power]})`,
  };
}

export function drawDebateHand(officer: Officer, count = 5, rng: () => number = Math.random): DebateCard[] {
  const hand: DebateCard[] = [];
  const highIntBonus = officer.stats.int >= 90 ? 0.45 : officer.stats.int >= 75 ? 0.3 : 0.15;

  for (let i = 0; i < count; i++) {
    const roll = rng();
    if (i === count - 1 && roll < 0.75) {
      const specials: DebateCardKind[] = ['shout', 'ignore', 'calm'];
      const pick = specials[Math.floor(rng() * specials.length)];
      hand.push(createCard(pick, 2, i));
    } else {
      const topic = TOPICS[Math.floor(rng() * TOPICS.length)];
      const pRoll = rng();
      const power: 1 | 2 | 3 = pRoll < highIntBonus ? 3 : pRoll < highIntBonus + 0.4 ? 2 : 1;
      hand.push(createCard(topic, power, i));
    }
  }
  return hand;
}

export function startDebate(
  state: GameState,
  playerOfficerId: string,
  targetOfficerId: string,
  cityId: string,
  rng: () => number = Math.random
): { state: GameState; ok: boolean; message: string } {
  const playerOff = state.officers[playerOfficerId];
  const targetOff = state.officers[targetOfficerId];
  const faction = state.factions[state.activeFactionId];
  const apCost = 15;

  if (!playerOff || !targetOff || !faction) {
    return { state, ok: false, message: 'ไม่พบข้อมูลขุนพลสำหรับโต้วาที' };
  }
  if (playerOff.actedThisTurn || playerOff.status !== 'city') {
    return { state, ok: false, message: `${playerOff.name} ไม่พร้อมเข้าโต้วาทีในเทิร์นนี้` };
  }
  if (faction.ap < apCost) {
    return { state, ok: false, message: `AP ไม่พอสำหรับโต้วาทีเกลี้ยกล่อม (ต้องการ ${apCost})` };
  }

  const playerMaxHp = 80 + Math.round(playerOff.stats.int * 0.6);
  const opponentMaxHp = 80 + Math.round(targetOff.stats.int * 0.6);

  const debate: DebateState = {
    active: true,
    playerOfficerId,
    targetOfficerId,
    cityId,
    topic: TOPICS[Math.floor(rng() * TOPICS.length)],
    round: 1,
    playerHp: playerMaxHp,
    playerMaxHp,
    opponentHp: opponentMaxHp,
    opponentMaxHp,
    playerRage: playerOff.traitId === 'brilliantMind' ? 25 : 0,
    opponentRage: targetOff.traitId === 'brilliantMind' ? 25 : 0,
    playerHand: drawDebateHand(playerOff, 5, rng),
    opponentHand: drawDebateHand(targetOff, 5, rng),
    logs: [],
    result: 'ongoing',
  };

  return {
    state: {
      ...state,
      factions: { ...state.factions, [faction.id]: { ...faction, ap: faction.ap - apCost } },
      officers: { ...state.officers, [playerOfficerId]: { ...playerOff, actedThisTurn: true } },
      debate,
    },
    ok: true,
    message: `${playerOff.name} เปิดศึกโต้วาทีเกลี้ยกล่อม ${targetOff.name}!`,
  };
}

function scoreCardForTopic(card: DebateCard, topic: DebateTopic): number {
  if (card.kind === topic) return card.power * 10; // matches current ROTK 11 debate topic!
  if (card.kind === 'shout') return 25;
  if (card.kind === 'ignore') return 0; // handled specially
  if (card.kind === 'calm') return 12;
  return card.power * 3; // off-topic card is weak
}

export function playDebateCard(
  state: GameState,
  cardId: string,
  useRageBurst = false,
  rng: () => number = Math.random
): GameState {
  const debate = state.debate;
  if (!debate || debate.result !== 'ongoing') return state;

  const playerOff = state.officers[debate.playerOfficerId];
  const oppOff = state.officers[debate.targetOfficerId];
  const playerCard = debate.playerHand.find((c) => c.id === cardId);
  if (!playerCard) return state;

  // Opponent AI picks strongest card for current topic
  const oppCard = [...debate.opponentHand].sort(
    (a, b) => scoreCardForTopic(b, debate.topic) - scoreCardForTopic(a, debate.topic)
  )[0];

  let nextPlayerHp = debate.playerHp;
  let nextOppHp = debate.opponentHp;
  let nextPlayerRage = debate.playerRage;
  let nextOppRage = debate.opponentRage;
  let nextTopic = debate.topic;
  let winner: 'player' | 'opponent' | 'draw' = 'draw';
  let summary = '';

  const rageBonus = useRageBurst && nextPlayerRage >= 100 ? 18 : 0;
  if (rageBonus > 0) nextPlayerRage = 0;

  // Handle special cards first (ROTK 11 flavor!)
  if (playerCard.kind === 'ignore' || oppCard.kind === 'ignore') {
    winner = 'draw';
    summary = 'ใช้การ์ด "ลบล้าง" หักล้างวาทะของอีกฝ่ายจนเสมอกันในยกนี้!';
    nextPlayerRage = Math.min(100, nextPlayerRage + 25);
    nextOppRage = Math.min(100, nextOppRage + 25);
  } else if (playerCard.kind === 'calm' && oppCard.kind !== 'calm') {
    nextPlayerHp = Math.min(debate.playerMaxHp, nextPlayerHp + 22);
    nextPlayerRage = Math.min(100, nextPlayerRage + 30);
    winner = 'player';
    summary = `${playerOff.name} ใช้ "ไตร่ตรอง" ฟื้นพลังโต้วาที +22 และสะสมเกจโทสะ`;
  } else {
    const pScore = scoreCardForTopic(playerCard, debate.topic) + rageBonus + playerOff.stats.int * 0.12;
    const oScore = scoreCardForTopic(oppCard, debate.topic) + oppOff.stats.int * 0.12;

    if (pScore > oScore + 1) {
      winner = 'player';
      const dmg = Math.round(22 + (pScore - oScore) * 0.85 + (rageBonus > 0 ? 20 : 0));
      nextOppHp = Math.max(0, nextOppHp - dmg);
      nextOppRage = Math.min(100, nextOppRage + 35);
      nextPlayerRage = Math.min(100, nextPlayerRage + 20);
      summary = `${playerOff.name} เหนือกว่าด้วย "${playerCard.label}"${rageBonus > 0 ? ' + โต้กลับโทสะ!' : ''} ทำลายกำลังใจโต้วาที -${dmg}`;
    } else if (oScore > pScore + 1) {
      winner = 'opponent';
      const dmg = Math.round(20 + (oScore - pScore) * 0.85);
      nextPlayerHp = Math.max(0, nextPlayerHp - dmg);
      nextPlayerRage = Math.min(100, nextPlayerRage + 40);
      nextOppRage = Math.min(100, nextOppRage + 20);
      summary = `${oppOff.name} โต้กลับด้วย "${oppCard.label}" ทำลายกำลังใจโต้วาที -${dmg}`;
    } else {
      winner = 'draw';
      nextPlayerRage = Math.min(100, nextPlayerRage + 25);
      nextOppRage = Math.min(100, nextOppRage + 25);
      summary = 'วาทะสูสีกัน! ทั้งสองฝ่ายสะสมเกจโทสะ';
    }
  }

  // If either played an off-topic power 3 card, ROTK 11 switches the topic!
  if (
    (playerCard.kind === 'reason' || playerCard.kind === 'time' || playerCard.kind === 'story') &&
    playerCard.kind !== debate.topic &&
    playerCard.power === 3
  ) {
    nextTopic = playerCard.kind;
  } else if (debate.round % 2 === 0) {
    nextTopic = TOPICS[Math.floor(rng() * TOPICS.length)];
  }

  // Refill played cards
  const nextPlayerHand = [
    ...debate.playerHand.filter((c) => c.id !== playerCard.id),
    ...drawDebateHand(playerOff, 1, rng),
  ];
  const nextOppHand = [
    ...debate.opponentHand.filter((c) => c.id !== oppCard.id),
    ...drawDebateHand(oppOff, 1, rng),
  ];

  let result: DebateState['result'] = 'ongoing';
  if (nextOppHp <= 0) {
    result = 'player_win';
  } else if (nextPlayerHp <= 0) {
    result = 'opponent_win';
  } else if (debate.round >= 5) {
    result = nextPlayerHp >= nextOppHp ? 'player_win' : 'opponent_win';
  }

  const nextDebate: DebateState = {
    ...debate,
    round: debate.round + 1,
    topic: nextTopic,
    playerHp: nextPlayerHp,
    opponentHp: nextOppHp,
    playerRage: nextPlayerRage,
    opponentRage: nextOppRage,
    playerHand: nextPlayerHand,
    opponentHand: nextOppHand,
    logs: [
      ...debate.logs,
      {
        round: debate.round,
        topic: debate.topic,
        playerCard,
        opponentCard: oppCard,
        winner,
        summary,
      },
    ],
    result,
  };

  let nextOfficers = state.officers;
  if (result === 'player_win') {
    nextOfficers = {
      ...state.officers,
      [oppOff.id]: {
        ...oppOff,
        factionId: playerOff.factionId,
        status: 'city',
        cityId: debate.cityId,
        actedThisTurn: true,
      },
    };
  }

  return {
    ...state,
    officers: nextOfficers,
    debate: nextDebate,
  };
}
