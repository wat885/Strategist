import type { GameDatabase, QuestData, QuestObjective } from '../engine/types';
import type { FloatingTextManager } from '../entities/FloatingText';
import type { Player } from '../entities/Player';
import type { ProgressionSystem } from './ProgressionSystem';

export type QuestStatus = 'locked' | 'available' | 'active' | 'ready' | 'completed';

export interface QuestSaveData {
  activeIds: string[];
  completedIds: string[];
  killCounts: Record<string, Record<string, number>>;
}

export class QuestSystem {
  private readonly db: GameDatabase;
  public readonly activeIds = new Set<string>();
  public readonly completedIds = new Set<string>();
  // questId -> mobId -> count
  private readonly killCounts = new Map<string, Map<string, number>>();

  constructor(db: GameDatabase) {
    this.db = db;
  }

  public getStatus(questId: string, player: Player): QuestStatus {
    const quest = this.db.quests[questId];
    if (!quest) return 'locked';
    if (this.completedIds.has(questId)) return 'completed';
    if (this.activeIds.has(questId)) {
      return this.areObjectivesMet(quest, player) ? 'ready' : 'active';
    }
    if (quest.prereqQuestId && !this.completedIds.has(quest.prereqQuestId)) {
      return 'locked';
    }
    if (player.level < quest.minLevel) {
      return 'locked';
    }
    return 'available';
  }

  public getNpcQuestMarker(npcId: string, player: Player): 'ready' | 'available' | 'active' | null {
    const npc = this.db.npcs[npcId];
    if (!npc?.questIds) return null;
    let hasAvailable = false;
    let hasActive = false;
    for (const qid of npc.questIds) {
      const status = this.getStatus(qid, player);
      if (status === 'ready') return 'ready';
      if (status === 'available') hasAvailable = true;
      if (status === 'active') hasActive = true;
    }
    if (hasAvailable) return 'available';
    if (hasActive) return 'active';
    return null;
  }

  public getObjectiveProgress(questId: string, obj: QuestObjective, player: Player): number {
    if (obj.type === 'collect') {
      return Math.min(obj.required, player.getItemCount(obj.targetId));
    }
    const map = this.killCounts.get(questId);
    return Math.min(obj.required, map?.get(obj.targetId) ?? 0);
  }

  public areObjectivesMet(quest: QuestData, player: Player): boolean {
    for (const obj of quest.objectives) {
      if (this.getObjectiveProgress(quest.id, obj, player) < obj.required) {
        return false;
      }
    }
    return true;
  }

  public acceptQuest(questId: string, player: Player): boolean {
    if (this.getStatus(questId, player) !== 'available') return false;
    this.activeIds.add(questId);
    if (!this.killCounts.has(questId)) {
      this.killCounts.set(questId, new Map());
    }
    return true;
  }

  public onMobKilled(mobId: string): boolean {
    let updated = false;
    for (const qid of this.activeIds) {
      const quest = this.db.quests[qid];
      if (!quest) continue;
      for (const obj of quest.objectives) {
        if (obj.type === 'kill' && obj.targetId === mobId) {
          let map = this.killCounts.get(qid);
          if (!map) {
            map = new Map();
            this.killCounts.set(qid, map);
          }
          const cur = map.get(mobId) ?? 0;
          if (cur < obj.required) {
            map.set(mobId, cur + 1);
            updated = true;
          }
        }
      }
    }
    return updated;
  }

  public completeQuest(
    questId: string,
    player: Player,
    progression: ProgressionSystem,
    floatingText: FloatingTextManager,
    onStatsChanged?: () => void
  ): boolean {
    const quest = this.db.quests[questId];
    if (!quest || this.getStatus(questId, player) !== 'ready') return false;

    // Consume collected items
    for (const obj of quest.objectives) {
      if (obj.type === 'collect') {
        player.removeItem(obj.targetId, obj.required);
      }
    }

    this.activeIds.delete(questId);
    this.completedIds.add(questId);

    // Grant rewards
    if (quest.rewards.mesos > 0) {
      player.addItem('meso', quest.rewards.mesos);
    }
    if (quest.rewards.items) {
      for (const itemReward of quest.rewards.items) {
        player.addItem(itemReward.itemId, itemReward.quantity);
      }
    }
    floatingText.spawn(player.body.x, player.body.y - 86, `QUEST CLEAR: ${quest.title}!`, 'level_up', 1.6);
    if (quest.rewards.exp > 0) {
      progression.grantExp(player, quest.rewards.exp, this.db, floatingText, onStatsChanged);
    } else if (onStatsChanged) {
      onStatsChanged();
    }
    return true;
  }

  public getTrackedQuests(player: Player): { quest: QuestData; status: QuestStatus }[] {
    const list: { quest: QuestData; status: QuestStatus }[] = [];
    for (const qid of this.activeIds) {
      const quest = this.db.quests[qid];
      if (!quest) continue;
      list.push({ quest, status: this.getStatus(qid, player) });
    }
    return list;
  }

  public toSaveData(): QuestSaveData {
    const killObj: Record<string, Record<string, number>> = {};
    for (const [qid, map] of this.killCounts.entries()) {
      killObj[qid] = Object.fromEntries(map.entries());
    }
    return {
      activeIds: Array.from(this.activeIds),
      completedIds: Array.from(this.completedIds),
      killCounts: killObj,
    };
  }

  public loadSaveData(data: QuestSaveData): void {
    this.activeIds.clear();
    this.completedIds.clear();
    this.killCounts.clear();

    for (const id of data.activeIds ?? []) {
      if (this.db.quests[id]) this.activeIds.add(id);
    }
    for (const id of data.completedIds ?? []) {
      if (this.db.quests[id]) this.completedIds.add(id);
    }
    for (const [qid, kills] of Object.entries(data.killCounts ?? {})) {
      const map = new Map<string, number>();
      for (const [mobId, count] of Object.entries(kills)) {
        map.set(mobId, count);
      }
      this.killCounts.set(qid, map);
    }
  }
}
