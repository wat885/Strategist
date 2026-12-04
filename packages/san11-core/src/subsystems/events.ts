import { GameState, HistoricalEvent } from '../schema/entities.js';
import { nextInt, rollPercent } from '../rng.js';

/**
 * Evaluate Seasonal, Historical, and Anti-Hegemon Coalition Events on calendar ticks!
 */
export function evaluateCalendarEvents(state: GameState): HistoricalEvent | null {
  // 1. Historical Event: East Wind of Red Cliffs (July Xun 2, 208 in Jingzhou/Red Cliffs)
  if (
    state.scenarioId === 'jingzhou_red_cliffs_208' &&
    state.date.year === 208 &&
    state.date.month === 7 &&
    state.date.xun === 2 &&
    !state.triggeredEventIds.includes('evt_east_wind_208')
  ) {
    state.triggeredEventIds.push('evt_east_wind_208');
    state.date.windDir = 0; // Strong East Wind!
    for (const u of Object.values(state.units)) {
      if (u.forceId === 1 || u.forceId === 3) {
        u.will = Math.min(100, u.will + 12);
      }
    }
    return {
      id: 'evt_east_wind_208',
      title: '🌬️ เหตุการณ์ประวัติศาสตร์: ขงเบ้งเรียกลมตะวันออก!',
      subtitle: 'ศึกเซ็กเพ็ก ค.ศ. 208 · แม่น้ำแยงซี',
      kind: 'historical',
      description:
        'ลมตะวันออกเฉียงใต้พัดกระหน่ำขึ้นกลางแม่น้ำแยงซีอย่างน่าอัศจรรย์ จิวยี่และขงเบ้งสั่งเตรียมกองเรือเพลิงบุกค่ายอูหลินของโจโฉ!',
      effectSummary: 'ทิศลมเปลี่ยนเป็นตะวันออก · ทัพพันธมิตรเล่าปี่และซุนกวนได้รับกำลังใจ Will +12',
    };
  }

  // 2. Historical Event: Wuchao Supply Raid Intel (Guandu 200, Month 5 Xun 1)
  if (
    state.scenarioId === 'guandu_200' &&
    state.date.year === 200 &&
    state.date.month === 5 &&
    state.date.xun === 1 &&
    !state.triggeredEventIds.includes('evt_wuchao_intel_200')
  ) {
    state.triggeredEventIds.push('evt_wuchao_intel_200');
    const caoForce = state.forces[1];
    if (caoForce) caoForce.tp += 150;
    return {
      id: 'evt_wuchao_intel_200',
      title: '🔥 เหตุการณ์ประวัติศาสตร์: สวี่โยวแปรพักตร์ชี้เป้าคลังอูเฉา!',
      subtitle: 'ศึกกัวต๋อ ค.ศ. 200',
      kind: 'historical',
      description:
        'กุนซือสวี่โยวลอบเข้าค่ายโจโฉแจ้งข่าวลับว่าเสบียงทัพใหญ่อ้วนเสี้ยวทั้งหมดเก็บไว้ที่คลังอูเฉา หากลอบจุดไฟเผาได้ ทัพเหอเป่ยจะพังทลายทันที!',
      effectSummary: 'ฝ่ายโจโฉได้รับ +150 TP · คลังเสบียงอูเฉากลายเป็นเป้าหมายยุทธศาสตร์',
    };
  }

  // 3. Anti-Hegemon Coalition Check (when 1 force controls > 55% of all bases & >= 3 forces survive)
  const allBases = Object.values(state.bases);
  const counts = new Map<number, number>();
  for (const b of allBases) counts.set(b.forceId, (counts.get(b.forceId) ?? 0) + 1);
  const surviving = Array.from(counts.keys());

  if (surviving.length >= 3 && !state.triggeredEventIds.includes('evt_coalition')) {
    for (const [hegemonId, cnt] of counts.entries()) {
      if (cnt / allBases.length >= 0.55) {
        state.triggeredEventIds.push('evt_coalition');
        const others = surviving.filter((id) => id !== hegemonId);
        // Forge alliance among all other surviving forces against the hegemon!
        for (let i = 0; i < others.length; i++) {
          for (let j = i + 1; j < others.length; j++) {
            const a = others[i];
            const b = others[j];
            const rel = state.diplomacy.find(
              (r) => (r.forceA === a && r.forceB === b) || (r.forceA === b && r.forceB === a)
            );
            if (rel) {
              rel.state = 'allied';
              rel.friendliness = 85;
              rel.truceTurns = 0;
            } else {
              state.diplomacy.push({ forceA: a, forceB: b, friendliness: 85, state: 'allied', truceTurns: 0 });
            }
          }
        }
        const hegName = state.forces[hegemonId]?.name ?? 'เจ้าผู้ครองแผ่นดิน';
        const coalitionNames = others.map((id) => state.forces[id]?.shortName).join(' + ');
        return {
          id: 'evt_coalition',
          title: '🤝 แนวร่วมต่อต้านเจ้าผู้ครองแผ่นดิน (Coalition)!',
          subtitle: `ต่อต้านการขยายอำนาจของ ${hegName}`,
          kind: 'coalition',
          description: `เนื่องจาก ${hegName} ขยายอำนาจยึดครองฐานที่มั่นเกินครึ่งแผ่นดิน ก๊กที่เหลือ (${coalitionNames}) จึงจับมือเป็นพันธมิตรร่วมต้านศึก!`,
          effectSummary: `${coalitionNames} ผูกพันธมิตรต่อต้าน ${hegName}`,
        };
      }
    }
  }

  // 4. Random Seasonal Events (1st of Month only, ~24% chance)
  if (state.date.xun === 1 && state.turn > 2 && rollPercent(state.rng, 24)) {
    const cities = Object.values(state.bases).filter((b) => b.type === 'city');
    if (cities.length === 0) return null;
    const targetCity = cities[nextInt(state.rng, 0, cities.length - 1)];

    if (state.date.season === 'autumn' || state.date.season === 'spring') {
      const bonusFood = Math.floor(targetCity.food * 0.2 + 3500);
      targetCity.food += bonusFood;
      targetCity.order = Math.min(100, targetCity.order + 5);
      return {
        id: `evt_bountiful_${state.turn}`,
        title: `🌾 ปีทองแห่งความอุดมสมบูรณ์ที่ ${targetCity.name}!`,
        subtitle: `เหตุการณ์ประจำฤดูกาล · ค.ศ. ${state.date.year}`,
        kind: 'season_good',
        description: `ฝนฟ้าตกต้องตามฤดูกาล พืชผลรอบเมือง ${targetCity.name} เจริญงอกงามเกินคาด ราษฎรแซ่ซ้องสรรเสริญ`,
        effectSummary: `${targetCity.name} ได้รับเสบียงเพิ่ม +${bonusFood.toLocaleString()}, ความสงบ +5`,
      };
    } else {
      const foodLost = Math.min(targetCity.food, Math.floor(targetCity.food * 0.12 + 1200));
      targetCity.food -= foodLost;
      targetCity.order = Math.max(30, targetCity.order - 8);
      const crisisName = state.date.season === 'summer' ? 'ฝูงตั๊กแตนลงนาข้าว' : 'พายุหิมะและไข้หนาว';
      return {
        id: `evt_crisis_${state.turn}`,
        title: `⚠️ ภัยพิบัติฤดูกาล: ${crisisName} ที่ ${targetCity.name}`,
        subtitle: `เหตุการณ์ประจำฤดูกาล · ค.ศ. ${state.date.year}`,
        kind: 'season_bad',
        description: `เกิด ${crisisName} ในเขตปกครอง ${targetCity.name} ส่งผลให้คลังเสบียงเสียหายและความสงบราษฎรลดลง`,
        effectSummary: `${targetCity.name} เสียเสบียง -${foodLost.toLocaleString()}, ความสงบ -8`,
      };
    }
  }

  return null;
}
