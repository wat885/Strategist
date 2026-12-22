import type {
  ClassData,
  GameDatabase,
  ItemData,
  MapsFile,
  MobData,
  NpcData,
  QuestData,
  SkillData,
} from './types';

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to load WZ data file: ${url} (${res.status})`);
  }
  return (await res.json()) as T;
}

export async function loadGameDatabase(): Promise<GameDatabase> {
  const [maps, mobs, skills, items, npcs, quests, classes] = await Promise.all([
    fetchJson<MapsFile>('./data/maps.json'),
    fetchJson<Record<string, MobData>>('./data/mobs.json'),
    fetchJson<Record<string, SkillData>>('./data/skills.json'),
    fetchJson<Record<string, ItemData>>('./data/items.json'),
    fetchJson<Record<string, NpcData>>('./data/npcs.json'),
    fetchJson<Record<string, QuestData>>('./data/quests.json'),
    fetchJson<Record<string, ClassData>>('./data/classes.json'),
  ]);

  return { maps, mobs, skills, items, npcs, quests, classes };
}
