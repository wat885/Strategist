import type { GameDatabase, NpcData, QuestData } from '../engine/types';
import type { FloatingTextManager } from '../entities/FloatingText';
import type { Player } from '../entities/Player';
import type { AudioSystem } from '../systems/AudioSystem';
import type { ProgressionSystem } from '../systems/ProgressionSystem';
import type { QuestSystem } from '../systems/QuestSystem';

export class QuestWindow {
  private readonly el: HTMLElement;
  private readonly player: Player;
  private readonly db: GameDatabase;
  private readonly quests: QuestSystem;
  private readonly progression: ProgressionSystem;
  private readonly floatingText: FloatingTextManager;
  private readonly audio: AudioSystem;
  private readonly onChanged: () => void;

  private visible = false;
  private speakerNpc: NpcData | null = null;

  constructor(
    container: HTMLElement,
    player: Player,
    db: GameDatabase,
    quests: QuestSystem,
    progression: ProgressionSystem,
    floatingText: FloatingTextManager,
    audio: AudioSystem,
    onChanged: () => void
  ) {
    this.el = container;
    this.player = player;
    this.db = db;
    this.quests = quests;
    this.progression = progression;
    this.floatingText = floatingText;
    this.audio = audio;
    this.onChanged = onChanged;
    this.el.addEventListener('click', this.onClick);
  }

  public get isVisible(): boolean {
    return this.visible;
  }

  public toggle(): void {
    this.speakerNpc = null;
    this.visible = !this.visible;
    this.el.classList.toggle('hidden', !this.visible);
    if (this.visible) {
      this.render();
    }
  }

  public openForNpc(npc: NpcData): void {
    this.speakerNpc = npc;
    this.visible = true;
    this.el.classList.remove('hidden');
    this.render();
  }

  public close(): void {
    this.visible = false;
    this.el.classList.add('hidden');
  }

  public refresh(): void {
    if (this.visible) {
      this.render();
    }
  }

  private readonly onClick = (e: MouseEvent): void => {
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
    if (!target) return;
    const action = target.dataset.action;

    if (action === 'close') {
      this.close();
      return;
    }
    if (action === 'accept') {
      const qid = target.dataset.quest;
      if (qid && this.quests.acceptQuest(qid, this.player)) {
        this.audio.play('quest');
        this.render();
        this.onChanged();
      }
      return;
    }
    if (action === 'complete') {
      const qid = target.dataset.quest;
      if (
        qid &&
        this.quests.completeQuest(
          qid,
          this.player,
          this.progression,
          this.floatingText,
          this.onChanged
        )
      ) {
        this.audio.play('quest');
        this.render();
        this.onChanged();
      }
    }
  };

  private render(): void {
    const allQuests = Object.values(this.db.quests);
    const title = this.speakerNpc
      ? `${this.speakerNpc.name} — Quests`
      : 'QUEST LOG (Q)';

    this.el.innerHTML = `
      <div class="stat-header">
        <span>${title}</span>
        <button class="stat-close" data-action="close" title="Close">×</button>
      </div>
      <div class="stat-body">
        ${this.speakerNpc ? `<div class="npc-quote">"${this.speakerNpc.greeting}"</div>` : ''}
        <div class="item-list quest-list">
          ${allQuests.map((q) => this.renderQuestCard(q)).join('')}
        </div>
      </div>
    `;
  }

  private renderQuestCard(quest: QuestData): string {
    const status = this.quests.getStatus(quest.id, this.player);
    const badgeLabel =
      status === 'ready'
        ? 'COMPLETE!'
        : status === 'active'
          ? 'IN PROGRESS'
          : status === 'available'
            ? 'AVAILABLE'
            : status === 'completed'
              ? 'DONE'
              : `Lv.${quest.minLevel}+`;

    const objectivesHtml = quest.objectives
      .map((obj) => {
        const cur =
          status === 'completed'
            ? obj.required
            : this.quests.getObjectiveProgress(quest.id, obj, this.player);
        const done = cur >= obj.required;
        return `<div class="quest-obj ${done ? 'done' : ''}">• ${obj.label}: ${cur}/${obj.required}</div>`;
      })
      .join('');

    const rewardParts: string[] = [];
    if (quest.rewards.exp > 0) rewardParts.push(`${quest.rewards.exp} EXP`);
    if (quest.rewards.mesos > 0) rewardParts.push(`${quest.rewards.mesos} Mesos`);
    for (const r of quest.rewards.items ?? []) {
      const itemName = this.db.items[r.itemId]?.name ?? r.itemId;
      rewardParts.push(`${itemName} x${r.quantity}`);
    }

    let actionBtn = '';
    if (status === 'available') {
      actionBtn = `<button class="mini-btn" data-action="accept" data-quest="${quest.id}">Accept</button>`;
    } else if (status === 'ready') {
      actionBtn = `<button class="mini-btn claim" data-action="complete" data-quest="${quest.id}">Claim Reward</button>`;
    }

    return `
      <div class="quest-card status-${status}">
        <div class="quest-head">
          <span class="quest-title">${quest.title}</span>
          <span class="quest-badge ${status}">${badgeLabel}</span>
        </div>
        <div class="quest-desc">${quest.description}</div>
        <div class="quest-objs">${objectivesHtml}</div>
        <div class="quest-foot">
          <span class="quest-reward">Reward: ${rewardParts.join(', ')}</span>
          ${actionBtn}
        </div>
      </div>
    `;
  }
}
