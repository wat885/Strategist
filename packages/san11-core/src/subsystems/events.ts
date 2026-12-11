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

  // 2B. Historical Events for 194 AD Rival Warlords!
  if (state.scenarioId === 'rival_warlords_194') {
    // (a) Tao Qian cedes Xu Province (Xiapi) to Liu Bei (Oct 194, Xun 1)
    if (
      state.date.year === 194 &&
      state.date.month === 10 &&
      state.date.xun === 1 &&
      !state.triggeredEventIds.includes('evt_tao_qian_legacy_194')
    ) {
      const taoBases = Object.values(state.bases).filter((b) => b.forceId === 12);
      const liuBases = Object.values(state.bases).filter((b) => b.forceId === 11);
      if (taoBases.length > 0 && liuBases.length > 0) {
        state.triggeredEventIds.push('evt_tao_qian_legacy_194');
        for (const tb of taoBases) {
          tb.forceId = 11;
          tb.districtId = 11;
        }
        for (const p of Object.values(state.persons)) {
          if (p.forceId === 12 && p.status !== 'dead') {
            p.forceId = 11;
            p.loyalty = Math.min(100, p.loyalty + 10);
          }
        }
        for (const u of Object.values(state.units)) {
          if (u.forceId === 12) u.forceId = 11;
        }
        if (state.forces[11]) state.forces[11].tp += 200;
        return {
          id: 'evt_tao_qian_legacy_194',
          title: '📜 เหตุการณ์ประวัติศาสตร์: โตเกี๋ยมยกมณฑลสวีโจวให้เล่าปี่!',
          subtitle: 'ค.ศ. 194 เดือน 10 · เมืองเซี่ยพี',
          kind: 'historical',
          description:
            'โตเกี๋ยมล้มป่วยหนักก่อนสิ้นใจได้ยกตำแหน่งเจ้าเมืองสวีโจวพร้อมเมืองเซี่ยพี ขุนพล และเสบียงทั้งหมดมอบให้แก่เล่าปี่ผู้เปี่ยมคุณธรรม!',
          effectSummary: 'เล่าปี่ได้รับเมืองเซี่ยพี ขุนพลโตเกี๋ยมทั้งหมด และ +200 TP!',
        };
      }
    }

    // (b) Cao Cao welcomes Emperor Xian to Xuchang (when Cao Cao holds Xuchang or Luoyang)
    if (!state.triggeredEventIds.includes('evt_cao_emperor_194')) {
      const xuchangOrLuoyang = Object.values(state.bases).some(
        (b) => b.forceId === 8 && (b.name === 'สวี่ชาง' || b.name === 'ลั่วหยาง')
      );
      if (xuchangOrLuoyang && state.forces[8]) {
        state.triggeredEventIds.push('evt_cao_emperor_194');
        state.forces[8].tp += 400;
        for (const b of Object.values(state.bases)) {
          if (b.forceId === 8) b.order = Math.min(100, b.order + 15);
        }
        return {
          id: 'evt_cao_emperor_194',
          title: '👑 เหตุการณ์ประวัติศาสตร์: โจโฉอัญเชิญพระเจ้าเหี้ยนเต้สู่สวี่ชาง!',
          subtitle: 'ค.ศ. ' + state.date.year + ' · ชูธงราชสำนักบัญชาขุนศึกทั่วหล้า',
          kind: 'historical',
          description:
            'โจโฉอัญเชิญพระเจ้าเหี้ยนเต้เสด็จมาประทับ ณ เมืองสวี่ชาง ชูคำขวัญ "อิงองค์ฮ่องเต้บัญชาขุนศึกทั่วหล้า" สร้างความชอบธรรมเหนือคู่แข่งทั้งแผ่นดิน!',
          effectSummary: 'ก๊กโจโฉได้รับ +400 TP และความสงบทุกเมือง +15',
        };
      }
    }

    // (c) Sun Ce Conquers Jiangdong (when Sun Ce holds Jianye)
    if (!state.triggeredEventIds.includes('evt_sun_ce_jiangdong_194')) {
      const holdsJianye = Object.values(state.bases).some(
        (b) => b.forceId === 9 && b.name === 'เจี้ยนเย่'
      );
      if (holdsJianye && state.forces[9]) {
        state.triggeredEventIds.push('evt_sun_ce_jiangdong_194');
        state.forces[9].tp += 300;
        for (const b of Object.values(state.bases)) {
          if (b.forceId === 9) b.will = Math.min(100, b.will + 15);
        }
        return {
          id: 'evt_sun_ce_jiangdong_194',
          title: '⚔️ เหตุการณ์ประวัติศาสตร์: ปาอ๋องน้อยซุนเซ็กพิชิตกังตั๋ง!',
          subtitle: 'ค.ศ. ' + state.date.year + ' · เจี้ยนเย่',
          kind: 'historical',
          description:
            'ซุนเซ็กและจิวยี่นำทัพข้ามแม่น้ำแยงซียึดเมืองเจี้ยนเย่ได้สำเร็จ วางรากฐานอาณาจักรง่อก๊กอันยิ่งใหญ่ทางฝั่งตะวันออกเฉียงใต้!',
          effectSummary: 'ก๊กซุนเซ็กได้รับ +300 TP และขวัญกำลังใจทุกฐาน +15',
        };
      }
    }

    // (d) Yuan Shu declares himself Emperor (June 195, Xun 1) -> All factions turn hostile!
    if (
      state.date.year === 195 &&
      state.date.month === 6 &&
      state.date.xun === 1 &&
      !state.triggeredEventIds.includes('evt_yuan_shu_emperor_195')
    ) {
      const yuanShuHasShouchun = Object.values(state.bases).some(
        (b) => b.forceId === 4 && b.name === 'โซ่วชุน'
      );
      if (yuanShuHasShouchun) {
        state.triggeredEventIds.push('evt_yuan_shu_emperor_195');
        for (const rel of state.diplomacy) {
          if (rel.forceA === 4 || rel.forceB === 4) {
            rel.friendliness = Math.max(0, rel.friendliness - 45);
            if (rel.state === 'allied' || rel.state === 'truce') {
              rel.state = 'hostile';
              rel.truceTurns = 0;
            }
          }
        }
        return {
          id: 'evt_yuan_shu_emperor_195',
          title: '🔥 เหตุการณ์ประวัติศาสตร์: อ้วนสุดตั้งตนเป็นจักรพรรดิ ณ โซ่วชุน!',
          subtitle: 'ค.ศ. 195 เดือน 6 · ราชวงศ์จ้ง (จอมปลอม)',
          kind: 'coalition',
          description:
            'อ้วนสุดหลงระเริงในตราหยกแผ่นดิน ประกาศสถาปนาตนเองเป็นฮ่องเต้! สร้างความโกรธแค้นไปทั่วแผ่นดิน ซุนเซ็กตัดขาดพันธมิตร และทุกก๊กต่างยกทัพรุมปราบกบฏ!',
          effectSummary: 'ความสัมพันธ์อ้วนสุดกับทุกก๊กลดลง -45 และพันธมิตรทั้งหมดถูกยกเลิก!',
        };
      }
    }
  }

  // 3. Anti-Hegemon Coalition Check (when 1 force controls > 55% of all occupied bases & >= 3 forces survive)
  const allBases = Object.values(state.bases).filter((b) => b.forceId > 0);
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
    const cities = Object.values(state.bases).filter((b) => b.type === 'city' && b.forceId > 0);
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
