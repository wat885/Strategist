import { Person } from './entities.js';

export type NameDisplayMode = 'en_th' | 'th_en' | 'en' | 'th';

export const NAME_DISPLAY_MODES: NameDisplayMode[] = ['en_th', 'th_en', 'en', 'th'];

export const NAME_MODE_LABELS: Record<NameDisplayMode, string> = {
  en_th: 'ENG/ไทย',
  th_en: 'ไทย/ENG',
  en: 'ENG',
  th: 'ไทย',
};

export function getNextNameDisplayMode(current: NameDisplayMode): NameDisplayMode {
  const idx = NAME_DISPLAY_MODES.indexOf(current);
  return NAME_DISPLAY_MODES[(idx + 1) % NAME_DISPLAY_MODES.length];
}

/**
 * Format an officer's display name according to the active bilingual NameDisplayMode.
 * Gracefully falls back to Thai `name` if an older saved game lacks `englishName`.
 */
export function formatOfficerName(
  person: Pick<Person, 'name' | 'englishName'> | null | undefined,
  mode: NameDisplayMode = 'en_th'
): string {
  if (!person) return '';
  const th = person.name;
  const en = person.englishName?.trim();
  if (!en) return th;

  switch (mode) {
    case 'en_th':
      return `${en} / ${th}`;
    case 'th_en':
      return `${th} / ${en}`;
    case 'en':
      return en;
    case 'th':
      return th;
  }
}

/**
 * Returns `[primaryLine, secondaryLine]` for compact 2.5D / 3D map unit banners.
 */
export function formatOfficerBannerLines(
  person: Pick<Person, 'name' | 'englishName'> | null | undefined,
  mode: NameDisplayMode = 'en_th'
): [string, string | null] {
  if (!person) return ['?', null];
  const th = person.name;
  const en = person.englishName?.trim();
  if (!en) return [th, null];

  switch (mode) {
    case 'en_th':
      return [en, th];
    case 'th_en':
      return [th, en];
    case 'en':
      return [en, null];
    case 'th':
      return [th, null];
  }
}

/**
 * Bilingual case-insensitive search matcher for Codex & Officer Pickers.
 */
export function matchesOfficerQuery(
  person: Pick<Person, 'name' | 'englishName'>,
  rawQuery: string
): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  if (person.name.toLowerCase().includes(q)) return true;
  if (person.englishName && person.englishName.toLowerCase().includes(q)) return true;
  return false;
}
