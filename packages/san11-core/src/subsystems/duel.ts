import {
  DuelAction,
  DuelFighter,
  DuelStance,
  DuelState,
  FormulaTrace,
  GameState,
  Person,
} from '../schema/entities.js';
import { HookId, WeaponId } from '../schema/enums.js';
import { areForcesHostile, hexDistance } from '../map/hexGrid.js';
import { getRelationshipDivisor } from '../formulas/unitStats.js';
import { nextInt, rollPercent } from '../rng.js';

export const DUEL_STANCE_SPECS: Record<
  DuelStance,
  { label: string; atkMult: number; defTakenMult: number; spiritGain: number; desc: string }
> = {
  balanced: {
    label: 'สมดุล',
    atkMult: 1.0,
    defTakenMult: 1.0,
    spiritGain: 35,
    desc: 'รุกและรับสมดุล · Spirit +35',
  },
  aggressive: {
    label: 'บุกทะลวง',
    atkMult: 1.35,
    defTakenMult: 1.25,
    spiritGain: 45,
    desc: 'โจมตีแรง 1.35× แต่รับดาเมจ 1.25× · Spirit +45',
  },
  defensive: {
    label: 'ตั้งรับมั่น',
    atkMult: 0.65,
    defTakenMult: 0.55,
    spiritGain: 30,
    desc: 'ลดดาเมจที่ได้รับ 45% · Spirit +30',
  },
  focus: {
    label: 'สะสมพลัง',
    atkMult: 0.55,
    defTakenMult: 0.9,
    spiritGain: 75,
    desc: 'เร่งเกจ Spirit +75 เพื่อปล่อยท่าไม้ตาย!',
  },
};

export const DUEL_ACTION_SPECS: Record<
  DuelAction,
  { label: string; spiritCost: number; mult: number; desc: string }
> = {
  normal: { label: 'ปะทะปกติ', spiritCost: 0, mult: 1.0, desc: 'โจมตีตามกระบวนท่าที่เลือก' },
  critical: { label: 'กระบวนท่าไม้ตาย', spiritCost: 100, mult: 1.85, desc: 'โจมตีหนัก 1.85× + ตัด Spirit ศัตรู -30' },
  guardBreak: { label: 'ทำลายการ์ด', spiritCost: 100, mult: 1.65, desc: 'เจาะทะลุท่าตั้งรับมั่น 2.2×!' },
  musou: { label: 'ไม้ตายไร้เทียมทาน', spiritCost: 200, mult: 2.65, desc: 'ปลดปล่อยพลังสุดยอด 2.65×!' },
  tagOut: { label: 'สลับรองแม่ทัพลงสู้', spiritCost: 0, mult: 1.0, desc: 'เปลี่ยนตัวรองแม่ทัพ (พี่น้องสาบาน/คู่สมรสตีประสานฟรี!)' },
};

function makeFighter(p: Person): DuelFighter {
  const maxHp = Math.floor(80 + p.stats.war * 0.45);
  return {
    personId: p.id,
    name: p.name,
    war: p.stats.war,
    hp: maxHp,
    maxHp,
    knockedOut: false,
  };
}

/**
 * Evaluate whether enemy leader accepts a battlefield duel challenge (San11 personality + WAR logic).
 */
export function evaluateDuelAcceptance(
  challenger: Person,
  defender: Person
): { chance: number; reason: string } {
  const gap = challenger.stats.war - defender.stats.war;
  let base = 75;
  if (defender.personality === 'reckless') base = 100;
  else if (defender.personality === 'bold') base = 85;
  else if (defender.personality === 'calm') base = 60;
  else base = 35; // timid

  const chance = Math.max(15, Math.min(100, base - Math.max(0, gap) * 2));
  return {
    chance,
    reason: `WAR ${challenger.stats.war} vs ${defender.stats.war} (นิสัย: ${defender.personality})`,
  };
}

export function startDuel(
  state: GameState,
  attackerUnitId: number,
  defenderUnitId: number
): { ok: boolean; message: string; state: GameState; trace?: FormulaTrace } {
  const next = structuredClone(state);
  const atk = next.units[attackerUnitId];
  const def = next.units[defenderUnitId];
  if (!atk || !def) return { ok: false, message: 'ไม่พบกองทัพที่จะท้าดวล', state };
  if (atk.forceId !== next.activeForceId || atk.actionDone || atk.status !== 'normal') {
    return { ok: false, message: 'ทัพนี้ไม่พร้อมท้าดวลในเทิร์นนี้', state };
  }
  if (!areForcesHostile(next, atk.forceId, def.forceId)) {
    return { ok: false, message: 'ไม่สามารถท้าดวลพันธมิตรได้', state };
  }
  if (hexDistance(atk.pos, def.pos) !== 1) {
    return { ok: false, message: 'ต้องอยู่ประชิดศัตรู (ระยะ 1 ช่อง) จึงจะท้าดวลได้', state };
  }
  if (atk.weaponId === WeaponId.Transport) {
    return { ok: false, message: 'กองลำเลียงไม่สามารถท้าดวลได้', state };
  }

  const pTeam = atk.officerIds
    .map((id) => next.persons[id])
    .filter((p): p is Person => Boolean(p))
    .map(makeFighter);
  const eTeam = def.officerIds
    .map((id) => next.persons[id])
    .filter((p): p is Person => Boolean(p))
    .map(makeFighter);

  const accept = evaluateDuelAcceptance(
    next.persons[pTeam[0].personId],
    next.persons[eTeam[0].personId]
  );

  const trace: FormulaTrace = {
    id: `trace_duel_acc_${next.nextId++}`,
    turn: next.turn,
    hookId: HookId.FUNC_209_ATTACK_DAMAGE,
    preset: next.hookPreset,
    title: `ท้าดวลตัวต่อตัว: ${pTeam[0].name} → ${eTeam[0].name}`,
    summary: `โอกาสรับคำท้า ${accept.chance}%`,
    steps: [
      { label: 'การประเมินคำท้า', expression: accept.reason, value: `${accept.chance}%` },
    ],
    finalValue: `${accept.chance}%`,
  };
  next.traces.unshift(trace);

  if (!rollPercent(next.rng, accept.chance)) {
    def.will = Math.max(0, def.will - 6);
    atk.actionDone = true;
    atk.hasMoved = true;
    next.logs.unshift({
      id: `log_${next.nextId++}`,
      turn: next.turn,
      dateLabel: `ค.ศ. ${next.date.year} เดือน ${next.date.month}`,
      kind: 'combat',
      text: `⚔️ ${eTeam[0].name} ปฏิเสธคำท้าดวลของ ${pTeam[0].name}! (กำลังใจศัตรู -6)`,
      traceId: trace.id,
    });
    next.recentFX.push({
      id: `fx_${next.nextId++}`,
      pos: { ...def.pos },
      text: 'หนีดวล! Will -6',
      color: '#fbbf24',
      kind: 'stratagem',
    });
    return { ok: true, message: `${eTeam[0].name} ปฏิเสธคำท้าดวล (กำลังใจศัตรู -6)`, state: next, trace };
  }

  const duel: DuelState = {
    active: true,
    attackerUnitId,
    defenderUnitId,
    round: 1,
    maxRounds: 15,
    playerTeam: pTeam,
    enemyTeam: eTeam,
    playerActiveIdx: 0,
    enemyActiveIdx: 0,
    playerSpirit: 50,
    enemySpirit: 50,
    logs: [],
    result: 'ongoing',
  };
  next.activeDuel = duel;

  return { ok: true, message: `${eTeam[0].name} รับคำท้าดวลแล้ว!`, state: next, trace };
}

/**
 * Execute 1 round of the 3v3 Tag-Team Duel.
 */
export function playDuelRound(
  state: GameState,
  playerStance: DuelStance,
  playerAction: DuelAction,
  tagTargetIdx?: number
): { ok: boolean; message: string; state: GameState } {
  const next = structuredClone(state);
  const duel = next.activeDuel;
  if (!duel || !duel.active || duel.result !== 'ongoing') {
    return { ok: false, message: 'ไม่มีการดวลที่กำลังดำเนินอยู่', state };
  }

  let pFighter = duel.playerTeam[duel.playerActiveIdx];
  let eFighter = duel.enemyTeam[duel.enemyActiveIdx];

  // Validate spirit cost
  const pActSpec = DUEL_ACTION_SPECS[playerAction];
  if (duel.playerSpirit < pActSpec.spiritCost) {
    return { ok: false, message: `Spirit ไม่พอ (ต้องการ ${pActSpec.spiritCost})`, state };
  }

  // Handle Tag-Out (Switch to deputy + Sworn/Spouse Combo Attack!)
  let comboBonusDmg = 0;
  let tagSummary = '';
  if (playerAction === 'tagOut') {
    const nextIdx =
      tagTargetIdx !== undefined &&
      duel.playerTeam[tagTargetIdx] &&
      !duel.playerTeam[tagTargetIdx].knockedOut &&
      tagTargetIdx !== duel.playerActiveIdx
        ? tagTargetIdx
        : duel.playerTeam.findIndex((f, i) => i !== duel.playerActiveIdx && !f.knockedOut);

    if (nextIdx === -1) {
      return { ok: false, message: 'ไม่มีรองแม่ทัพให้สลับตัวลงสู้', state };
    }

    const oldPerson = next.persons[pFighter.personId];
    const newPerson = next.persons[duel.playerTeam[nextIdx].personId];
    const rel = oldPerson && newPerson ? getRelationshipDivisor(oldPerson, newPerson) : null;
    if (rel && rel.divisor === 1) {
      comboBonusDmg = Math.floor(14 + (oldPerson.stats.war + newPerson.stats.war) * 0.08);
      tagSummary = ` [ประสานพี่น้อง/คู่สมรส +${comboBonusDmg}!]`;
    } else {
      tagSummary = ` [สลับตัว ${newPerson?.name ?? ''}]`;
    }
    duel.playerActiveIdx = nextIdx;
    pFighter = duel.playerTeam[duel.playerActiveIdx];
  }

  // Enemy AI picks stance & action
  const enemyStances: DuelStance[] = ['balanced', 'aggressive', 'defensive', 'focus'];
  let enemyStance: DuelStance = enemyStances[nextInt(next.rng, 0, enemyStances.length - 1)];
  let enemyAction: DuelAction = 'normal';
  if (duel.enemySpirit >= 200) {
    enemyAction = 'musou';
    enemyStance = 'aggressive';
  } else if (duel.enemySpirit >= 100 && rollPercent(next.rng, 65)) {
    enemyAction = playerStance === 'defensive' ? 'guardBreak' : 'critical';
  } else if (eFighter.hp < eFighter.maxHp * 0.35) {
    const aliveDeputy = duel.enemyTeam.findIndex((f, i) => i !== duel.enemyActiveIdx && !f.knockedOut);
    if (aliveDeputy !== -1 && rollPercent(next.rng, 70)) {
      duel.enemyActiveIdx = aliveDeputy;
      eFighter = duel.enemyTeam[duel.enemyActiveIdx];
      enemyAction = 'tagOut';
    } else {
      enemyStance = 'defensive';
    }
  }

  // Spend Spirit
  duel.playerSpirit -= pActSpec.spiritCost;
  duel.enemySpirit -= DUEL_ACTION_SPECS[enemyAction].spiritCost;

  const pStanceSpec = DUEL_STANCE_SPECS[playerStance];
  const eStanceSpec = DUEL_STANCE_SPECS[enemyStance];

  // Damage Formula based on WAR difference, Stance, and Special Move
  const calcHit = (
    atkWar: number,
    defWar: number,
    atkStance: typeof pStanceSpec,
    defStance: typeof eStanceSpec,
    act: DuelAction,
    defStanceKey: DuelStance
  ): number => {
    const base = 10 + Math.max(0, atkWar - defWar) * 0.42 + atkWar * 0.08;
    let actMult = DUEL_ACTION_SPECS[act].mult;
    if (act === 'guardBreak' && defStanceKey === 'defensive') {
      actMult = 2.25;
    }
    const variance = 0.9 + nextInt(next.rng, 0, 20) / 100;
    const raw = base * atkStance.atkMult * defStance.defTakenMult * actMult * variance;
    return Math.max(3, Math.floor(raw));
  };

  const dmgToEnemy =
    (playerAction === 'tagOut' ? Math.floor(comboBonusDmg) : calcHit(pFighter.war, eFighter.war, pStanceSpec, eStanceSpec, playerAction, enemyStance));
  const dmgToPlayer =
    enemyAction === 'tagOut'
      ? 4
      : calcHit(eFighter.war, pFighter.war, eStanceSpec, pStanceSpec, enemyAction, playerStance);

  eFighter.hp = Math.max(0, eFighter.hp - dmgToEnemy);
  if (playerAction === 'critical') duel.enemySpirit = Math.max(0, duel.enemySpirit - 30);

  // If enemy didn't get KO'd immediately, they strike back
  let actualDmgToPlayer = 0;
  if (eFighter.hp > 0) {
    actualDmgToPlayer = dmgToPlayer;
    pFighter.hp = Math.max(0, pFighter.hp - actualDmgToPlayer);
    if (enemyAction === 'critical') duel.playerSpirit = Math.max(0, duel.playerSpirit - 30);
  }

  // Gain Spirit
  duel.playerSpirit = Math.min(300, duel.playerSpirit + pStanceSpec.spiritGain);
  duel.enemySpirit = Math.min(300, duel.enemySpirit + eStanceSpec.spiritGain);

  let extraNote = tagSummary;

  // Check KOs and auto-tag remaining team members
  if (eFighter.hp <= 0) {
    eFighter.knockedOut = true;
    extraNote += ` 💥 ${eFighter.name} พ่ายแพ้ตกจากหลังม้า!`;
    const nextEnemy = duel.enemyTeam.findIndex((f) => !f.knockedOut);
    if (nextEnemy !== -1) {
      duel.enemyActiveIdx = nextEnemy;
      extraNote += ` ${duel.enemyTeam[nextEnemy].name} ควบม้าออกมารับมือแทน!`;
    } else {
      duel.result = 'player_win';
    }
  }

  if (duel.result === 'ongoing' && pFighter.hp <= 0) {
    pFighter.knockedOut = true;
    extraNote += ` ⚠️ ${pFighter.name} บาดเจ็บถอยฉาก!`;
    const nextPlayer = duel.playerTeam.findIndex((f) => !f.knockedOut);
    if (nextPlayer !== -1) {
      duel.playerActiveIdx = nextPlayer;
      extraNote += ` ${duel.playerTeam[nextPlayer].name} ควบม้าลงสู้แทน!`;
    } else {
      duel.result = 'enemy_win';
    }
  }

  if (duel.result === 'ongoing' && duel.round >= duel.maxRounds) {
    const pTotal = duel.playerTeam.reduce((s, f) => s + f.hp, 0);
    const eTotal = duel.enemyTeam.reduce((s, f) => s + f.hp, 0);
    duel.result = pTotal > eTotal ? 'player_win' : eTotal > pTotal ? 'enemy_win' : 'draw';
  }

  duel.logs.unshift({
    round: duel.round,
    playerFighter: pFighter.name,
    enemyFighter: eFighter.name,
    playerStance,
    playerAction,
    enemyStance,
    enemyAction,
    damageToEnemy: dmgToEnemy,
    damageToPlayer: actualDmgToPlayer,
    summary: `ยก ${duel.round}: ${pFighter.name} (${DUEL_ACTION_SPECS[playerAction].label}) ฟัน -${dmgToEnemy} | ${eFighter.name} โต้ -${actualDmgToPlayer}${extraNote}`,
  });

  duel.round += 1;
  return { ok: true, message: 'จบยกดวล', state: next };
}

/**
 * Apply battlefield aftermath when Duel closes!
 */
export function finishDuel(state: GameState): GameState {
  const next = structuredClone(state);
  const duel = next.activeDuel;
  if (!duel) return next;

  const atk = next.units[duel.attackerUnitId];
  const def = next.units[duel.defenderUnitId];

  if (atk) {
    atk.actionDone = true;
    atk.hasMoved = true;
  }

  if (atk && def) {
    const atkForce = next.forces[atk.forceId];
    const defForce = next.forces[def.forceId];
    const atkLeader = next.persons[atk.officerIds[0]];
    const defLeader = next.persons[def.officerIds[0]];

    if (duel.result === 'player_win') {
      const cap = atkForce?.researchedTechs.includes('train_1') ? 120 : 100;
      atk.will = Math.min(cap, atk.will + 20);
      if (atkForce) atkForce.tp += 100;

      const troopLoss = Math.floor(def.troops * 0.28);
      def.troops = Math.max(0, def.troops - troopLoss);
      def.will = Math.max(0, def.will - 30);
      def.status = 'confused';
      def.statusTurns = 1;

      next.recentFX.push({
        id: `fx_${next.nextId++}`,
        pos: { ...def.pos },
        text: `ชนะดวล! -${troopLoss}`,
        color: '#facc15',
        kind: 'capture',
      });

      // If defeated army collapses or high roll => Capture defeated enemy leader!
      const playerBase = Object.values(next.bases).find((b) => b.forceId === atk.forceId);
      if (def.troops <= 500 || (playerBase && rollPercent(next.rng, 40))) {
        if (def.troops <= 500) {
          const t = next.map.tiles[def.pos.y * next.map.width + def.pos.x];
          if (t) t.unitId = -1;
          for (const pid of def.officerIds) {
            const p = next.persons[pid];
            if (p && playerBase) {
              p.status = 'captive';
              p.baseId = playerBase.id;
              p.unitId = null;
            }
          }
          delete next.units[def.id];
          next.logs.unshift({
            id: `log_${next.nextId++}`,
            turn: next.turn,
            dateLabel: `ค.ศ. ${next.date.year} เดือน ${next.date.month}`,
            kind: 'combat',
            text: `🏆 ${atkLeader?.name} ชนะดวลเด็ดขาด! ทัพ ${defLeader?.name} แตกพ่ายและถูกจับเป็นเชลยเข้า ${playerBase?.name}! (+100 TP)`,
          });
        } else {
          next.logs.unshift({
            id: `log_${next.nextId++}`,
            turn: next.turn,
            dateLabel: `ค.ศ. ${next.date.year} เดือน ${next.date.month}`,
            kind: 'combat',
            text: `🏆 ${atkLeader?.name} ชนะดวล ${defLeader?.name}! ศัตรูเสียทหาร -${troopLoss.toLocaleString()}, กำลังใจ -30 และสับสน (+100 TP)`,
          });
        }
      } else {
        next.logs.unshift({
          id: `log_${next.nextId++}`,
          turn: next.turn,
          dateLabel: `ค.ศ. ${next.date.year} เดือน ${next.date.month}`,
          kind: 'combat',
          text: `🏆 ${atkLeader?.name} ชนะดวล ${defLeader?.name}! ศัตรูเสียทหาร -${troopLoss.toLocaleString()}, กำลังใจ -30 และสับสน (+100 TP)`,
        });
      }
    } else if (duel.result === 'enemy_win') {
      const cap = defForce?.researchedTechs.includes('train_1') ? 120 : 100;
      def.will = Math.min(cap, def.will + 20);
      const troopLoss = Math.floor(atk.troops * 0.25);
      atk.troops = Math.max(200, atk.troops - troopLoss);
      atk.will = Math.max(0, atk.will - 25);
      atk.status = 'confused';
      atk.statusTurns = 1;
      next.recentFX.push({
        id: `fx_${next.nextId++}`,
        pos: { ...atk.pos },
        text: `พ่ายดวล -${troopLoss}`,
        color: '#ef4444',
        kind: 'damage',
      });
      next.logs.unshift({
        id: `log_${next.nextId++}`,
        turn: next.turn,
        dateLabel: `ค.ศ. ${next.date.year} เดือน ${next.date.month}`,
        kind: 'combat',
        text: `💥 ${atkLeader?.name} พ่ายดวลแก่ ${defLeader?.name}! ทัพเราเสียทหาร -${troopLoss.toLocaleString()} และสับสน`,
      });
    } else {
      next.logs.unshift({
        id: `log_${next.nextId++}`,
        turn: next.turn,
        dateLabel: `ค.ศ. ${next.date.year} เดือน ${next.date.month}`,
        kind: 'combat',
        text: `⚔️ ${atkLeader?.name} เสมอกับ ${defLeader?.name} อย่างดุเดือด!`,
      });
    }
  }

  next.activeDuel = null;
  return next;
}
