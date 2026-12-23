import type { GameDatabase, SkillData } from '../engine/types';
import type { Player } from '../entities/Player';

export class SkillWindow {
  private readonly el: HTMLElement;
  private readonly player: Player;
  private readonly db: GameDatabase;
  private readonly onChanged?: () => void;
  private readonly onAdvanceJob?: (tier: 3 | 4, jobName: string) => void;
  private visible = false;
  private activeTab: 'all' | '2' | '3' | '4' = 'all';

  constructor(
    container: HTMLElement,
    player: Player,
    db: GameDatabase,
    onChanged?: () => void,
    onAdvanceJob?: (tier: 3 | 4, jobName: string) => void
  ) {
    this.el = container;
    this.player = player;
    this.db = db;
    this.onChanged = onChanged;
    this.onAdvanceJob = onAdvanceJob;
    this.el.addEventListener('click', this.onClick);
    this.render();
  }

  public get isVisible(): boolean {
    return this.visible;
  }

  public toggle(): void {
    this.visible = !this.visible;
    this.el.classList.toggle('hidden', !this.visible);
    if (this.visible) {
      this.render();
    }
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
    if (action === 'tab') {
      const next = target.dataset.tab as 'all' | '2' | '3' | '4' | undefined;
      if (next) {
        this.activeTab = next;
        this.render();
      }
      return;
    }
    if (action === 'advance_job') {
      const res = this.player.advanceJob(this.db);
      if (res) {
        this.render();
        this.onAdvanceJob?.(res.tier, res.jobName);
      }
      return;
    }
    if (action === 'upgrade') {
      const skillId = target.dataset.skill;
      if (skillId && this.player.upgradeSkill(skillId, this.db)) {
        this.render();
        this.onChanged?.();
      }
    }
  };

  private render(): void {
    const prevBodyScroll = this.el.querySelector('.stat-body')?.scrollTop ?? 0;
    const prevListScroll = this.el.querySelector('.item-list')?.scrollTop ?? 0;
    const cls = this.player.getClassData(this.db);
    const ids = [
      ...cls.skillIds,
      ...(cls.passiveSkillId ? [cls.passiveSkillId] : []),
      ...(cls.thirdJobSkillId ? [cls.thirdJobSkillId] : []),
      ...(cls.ultimateSkillId ? [cls.ultimateSkillId] : []),
    ];
    const allSkills = ids
      .map((id) => this.db.skills[id])
      .filter((s): s is SkillData => Boolean(s));
    const skills =
      this.activeTab === 'all'
        ? allSkills
        : allSkills.filter((s) => String(s.jobTier ?? 2) === this.activeTab);
    const adv = this.player.canAdvanceJob(this.db);

    this.el.innerHTML = `
      <div class="stat-header">
        <span>${this.player.job.toUpperCase()} SKILLS (K) • ${this.player.jobTier}th/rd Job</span>
        <button class="stat-close" data-action="close" title="Close">×</button>
      </div>
      <div class="stat-body">
        ${
          adv
            ? `<button class="sell-all-btn" data-action="advance_job">★ เปลี่ยนอาชีพขั้น ${adv.nextTier} → ${adv.nextJobName}! (+${adv.nextTier === 4 ? 15 : 10} AP / +${adv.nextTier === 4 ? 15 : 10} SP)</button>`
            : this.player.jobTier === 2
              ? `<div class="item-sub" style="text-align:center;">3rd Job Advancement unlocks at Lv.70</div>`
              : this.player.jobTier === 3
                ? `<div class="item-sub" style="text-align:center;">4th Job Advancement unlocks at Lv.120</div>`
                : ''
        }
        <div class="ap-banner">
          <span>SKILL POINT (SP)</span>
          <span>${this.player.sp}</span>
        </div>

        <div class="tab-bar">
          <button class="tab-btn ${this.activeTab === 'all' ? 'active' : ''}" data-action="tab" data-tab="all">All</button>
          <button class="tab-btn ${this.activeTab === '2' ? 'active' : ''}" data-action="tab" data-tab="2">2nd</button>
          <button class="tab-btn ${this.activeTab === '3' ? 'active' : ''}" data-action="tab" data-tab="3">3rd (70)</button>
          <button class="tab-btn ${this.activeTab === '4' ? 'active' : ''}" data-action="tab" data-tab="4">4th (120)</button>
        </div>

        <div class="item-list">
          ${skills.map((skill) => this.renderSkillRow(skill)).join('')}
        </div>
      </div>
    `;
    const nextBody = this.el.querySelector('.stat-body');
    const nextList = this.el.querySelector('.item-list');
    if (nextBody) nextBody.scrollTop = prevBodyScroll;
    if (nextList) nextList.scrollTop = prevListScroll;
  }

  private renderSkillRow(skill: SkillData): string {
    const lv = this.player.getSkillLevel(skill.id);
    const reqLv = skill.minLevelRequired ?? 1;
    const lockedByLevel = this.player.level < reqLv;
    const canUp = !lockedByLevel && this.player.sp > 0 && lv < skill.maxLevel;
    const mpCost = this.player.getSkillMpCost(skill);

    let effectText = '';
    if (skill.kind === 'passive') {
      const parts: string[] = [];
      if (skill.passiveAtkBonus) parts.push(`+${skill.passiveAtkBonus * lv} ATK`);
      if (skill.passiveMasteryBonus) parts.push(`+${Math.round(skill.passiveMasteryBonus * lv * 100)}% Mastery`);
      if (skill.passiveCritBonus) parts.push(`+${Math.round(skill.passiveCritBonus * lv * 100)}% Crit`);
      if (skill.passiveSpeedBonus) parts.push(`+${skill.passiveSpeedBonus * lv} SPD`);
      if (skill.passiveMpLeech) parts.push(`+${skill.passiveMpLeech * lv} MP/Hit`);
      effectText = `Passive: ${parts.join(' • ') || 'Always Active'}`;
    } else if (skill.kind === 'buff') {
      const parts: string[] = [];
      if (skill.buffDefBonus) parts.push(`+DEF`);
      if (skill.buffAtkBonus) parts.push(`+ATK`);
      if (skill.buffSpeedBonus) parts.push(`+SPD`);
      if (skill.buffCritBonus) parts.push(`+CRIT`);
      if (skill.buffExpBonus) parts.push(`+${Math.round(skill.buffExpBonus * 100)}% EXP`);
      if (skill.buffDamageBonus) parts.push(`+${Math.round(skill.buffDamageBonus * 100)}% DMG`);
      effectText = `${parts.join('/')} Buff • ${mpCost} MP`;
    } else if (skill.kind === 'teleport' || skill.kind === 'flash_jump') {
      effectText = `Mobility • ${mpCost} MP`;
    } else if (skill.kind === 'heal') {
      effectText = `Heal + AoE • ${mpCost} MP`;
    } else {
      const multPct = Math.round(this.player.getSkillDamageMultiplier(skill) * 100);
      const hitsLabel = skill.hitCount && skill.hitCount > 1 ? ` x${skill.hitCount}` : skill.projectileCount && skill.projectileCount > 1 ? ` x${skill.projectileCount}` : '';
      const critLabel = skill.guaranteedCrit ? ' [100% CRIT]' : '';
      effectText = `${multPct}%${hitsLabel}${critLabel} DMG • ${skill.maxTargets} tgt • ${mpCost} MP`;
    }

    return `
      <div class="skill-row ${lv === 0 || lockedByLevel ? 'locked' : ''}">
        <span class="skill-badge" style="border-color:${skill.vfxColor};color:${skill.vfxColor}">${skill.hotkey}</span>
        <div class="item-meta">
          <div class="item-name">${skill.name} <span class="item-qty">${lockedByLevel ? `Unlock Lv.${reqLv}` : `Lv.${lv}/${skill.maxLevel}`}</span></div>
          <div class="item-desc">${effectText}</div>
          <div class="item-sub">${skill.description}</div>
        </div>
        <button class="ap-btn" data-action="upgrade" data-skill="${skill.id}" ${canUp ? '' : 'disabled'}>+</button>
      </div>
    `;
  }
}
