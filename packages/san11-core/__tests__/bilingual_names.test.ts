import { describe, expect, it } from 'vitest';
import {
  formatOfficerBannerLines,
  formatOfficerName,
  getNextNameDisplayMode,
  matchesOfficerQuery,
} from '../src/index.js';
import { SCENARIO_CATALOG } from '../../san11-data/src/index.js';

const CJK_REGEX = /[\u4e00-\u9fff]/;
const LATIN_NAME_REGEX = /^[A-Za-z][A-Za-z\s'-]+$/;

describe('Bilingual Officer Naming System (ENG / ไทย)', () => {
  it('formats officer names and map banners cleanly across all 4 modes with save fallback', () => {
    const caoCao = { name: 'โจโฉ', englishName: 'Cao Cao' };
    expect(formatOfficerName(caoCao, 'en_th')).toBe('Cao Cao / โจโฉ');
    expect(formatOfficerName(caoCao, 'th_en')).toBe('โจโฉ / Cao Cao');
    expect(formatOfficerName(caoCao, 'en')).toBe('Cao Cao');
    expect(formatOfficerName(caoCao, 'th')).toBe('โจโฉ');

    expect(formatOfficerBannerLines(caoCao, 'en_th')).toEqual(['Cao Cao', 'โจโฉ']);
    expect(formatOfficerBannerLines(caoCao, 'th_en')).toEqual(['โจโฉ', 'Cao Cao']);
    expect(formatOfficerBannerLines(caoCao, 'en')).toEqual(['Cao Cao', null]);
    expect(formatOfficerBannerLines(caoCao, 'th')).toEqual(['โจโฉ', null]);

    // Legacy save fallback when englishName is missing
    expect(formatOfficerName({ name: 'เล่าปี่' }, 'en_th')).toBe('เล่าปี่');
    expect(formatOfficerBannerLines({ name: 'เล่าปี่' }, 'en_th')).toEqual(['เล่าปี่', null]);

    // Mode cycling
    expect(getNextNameDisplayMode('en_th')).toBe('th_en');
    expect(getNextNameDisplayMode('th_en')).toBe('en');
    expect(getNextNameDisplayMode('en')).toBe('th');
    expect(getNextNameDisplayMode('th')).toBe('en_th');

    // Bilingual search matcher
    expect(matchesOfficerQuery(caoCao, 'cao')).toBe(true);
    expect(matchesOfficerQuery(caoCao, 'โจโฉ')).toBe(true);
    expect(matchesOfficerQuery(caoCao, 'zhuge')).toBe(false);
  });

  it('verifies EVERY officer across ALL 4 scenarios has valid ENG + Thai names and ZERO CJK characters', () => {
    let totalChecked = 0;

    for (const entry of SCENARIO_CATALOG) {
      const sc = entry.create();
      expect(sc.persons.length).toBeGreaterThan(0);

      for (const p of sc.persons) {
        totalChecked++;
        expect(p.name.trim().length, `${sc.id} officer ${p.id} missing Thai name`).toBeGreaterThan(0);
        expect(p.englishName, `${sc.id} officer ${p.id} (${p.name}) missing englishName`).toBeDefined();
        expect(
          LATIN_NAME_REGEX.test(p.englishName!),
          `${sc.id} officer ${p.id} (${p.name}) invalid englishName: "${p.englishName}"`
        ).toBe(true);
        expect(CJK_REGEX.test(p.name), `CJK in name: ${p.name}`).toBe(false);
        expect(CJK_REGEX.test(p.englishName!), `CJK in englishName: ${p.englishName}`).toBe(false);
        expect(CJK_REGEX.test(p.chineseName), `CJK in chineseName: ${p.chineseName}`).toBe(false);
        expect(CJK_REGEX.test(p.bio), `CJK in bio for ${p.name}: ${p.bio}`).toBe(false);
      }
    }

    expect(totalChecked).toBeGreaterThanOrEqual(250);
  });
});
