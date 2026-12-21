import type { GameDatabase, SkillData } from '../engine/types';
import type { Player } from '../entities/Player';

const DISPLAY_ORDER = ['power_strike', 'slash_blast', 'iron_body', 'rush_dash'];

export class SkillWindow {
  private readonly el: HTMLElement;
  private readonly player: Player;
  private readonly db: GameDatabase;
  private readonly onChanged?: () => void;
  private visible = false;

  constructor(container: HTMLElement, player: Player, db: GameDatabase, onChanged?: () => void) {
    this.el = container;
    this.player = player;
    this.db = db;
    this.onChanged = onChanged;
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
    if (action === 'upgrade') {
      const skillId = target.dataset.skill;
      if (skillId && this.player.upgradeSkill(skillId, this.db)) {
        this.render();
        this.onChanged?.();
      }
    }
  };

  private render(): void {
    const skills = DISPLAY_ORDER.map((id) => this.db.skills[id]).filter((s): s is SkillData => Boolean(s));

    this.el.innerHTML = `
      <div class="stat-header">
        <span>WARRIOR SKILLS (K)</span>
        <button class="stat-close" data-action="close" title="Close">×</button>
      </div>
      <div class="stat-body">
        <div class="ap-banner">
          <span>SKILL POINT (SP)</span>
          <span>${this.player.sp}</span>
        </div>

        <div class="item-list">
          ${skills.map((skill) => this.renderSkillRow(skill)).join('')}
        </div>
      </div>
    `;
  }

  private renderSkillRow(skill: SkillData): string {
    const lv = this.player.getSkillLevel(skill.id);
    const canUp = this.player.sp > 0 && lv < skill.maxLevel;
    const mpCost = this.player.getSkillMpCost(skill);

    let effectText = '';
    if (skill.kind === 'buff') {
      const nextLv = Math.max(1, lv);
      const defBonus = (skill.buffDefBonus ?? 10) + (nextLv - 1) * 3;
      const redPct = Math.round(Math.min(0.45, (skill.buffDamageReduction ?? 0.18) + (nextLv - 1) * 0.025) * 100);
      effectText = `+${defBonus} DEF, -${redPct}% dmg • ${mpCost} MP`;
    } else {
      const multPct = Math.round(this.player.getSkillDamageMultiplier(skill) * 100);
      effectText = `${multPct}% DMG • ${skill.maxTargets} targets • ${mpCost} MP`;
    }

    return `
      <div class="skill-row ${lv === 0 ? 'locked' : ''}">
        <span class="skill-badge" style="border-color:${skill.vfxColor};color:${skill.vfxColor}">${skill.hotkey}</span>
        <div class="item-meta">
          <div class="item-name">${skill.name} <span class="item-qty">Lv.${lv}/${skill.maxLevel}</span></div>
          <div class="item-desc">${effectText}</div>
          <div class="item-sub">${skill.description}</div>
        </div>
        <button class="ap-btn" data-action="upgrade" data-skill="${skill.id}" ${canUp ? '' : 'disabled'}>+</button>
      </div>
    `;
  }
}
