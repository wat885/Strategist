import type { GameDatabase, StatKey } from '../engine/types';
import type { Player } from '../entities/Player';

export class StatWindow {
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
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-action], [data-stat]');
    if (!target) return;
    if (target.dataset.action === 'close') {
      this.close();
      return;
    }
    if (target.dataset.action === 'auto_ap') {
      const primary = this.player.getClassData(this.db).primaryStat;
      let changed = false;
      while (this.player.allocateStat(primary)) {
        changed = true;
      }
      if (changed) {
        this.render();
        this.onChanged?.();
      }
      return;
    }
    const stat = target.dataset.stat as StatKey | undefined;
    if (stat && this.player.allocateStat(stat)) {
      this.render();
      this.onChanged?.();
    }
  };

  private render(): void {
    const cls = this.player.getClassData(this.db);
    const dmg = this.player.getDamageRange(this.db);
    const watk = this.player.getWeaponAttack(this.db);
    const def = this.player.getDefense(this.db);
    const critPct = Math.round(
      Math.min(0.75, 0.14 + this.player.getEffectiveLuk(this.db) * 0.006 + this.player.getCritBonus()) * 100
    );
    const weaponId = this.player.equipment.weapon;
    const weaponName = weaponId ? (this.db.items[weaponId]?.name ?? 'None') : 'Unarmed';
    const disabled = this.player.ap <= 0 ? 'disabled' : '';

    this.el.innerHTML = `
      <div class="stat-header">
        <span>CHARACTER STAT (S)</span>
        <button class="stat-close" data-action="close" title="Close">×</button>
      </div>
      <div class="stat-body">
        <div class="stat-section">
          <div class="stat-row"><span class="stat-label">Name</span><span class="stat-value">${this.player.name}</span></div>
          <div class="stat-row"><span class="stat-label">Job</span><span class="stat-value">${this.player.job}</span></div>
          <div class="stat-row"><span class="stat-label">Level</span><span class="stat-value">${this.player.level}</span></div>
          <div class="stat-row"><span class="stat-label">HP / MP</span><span class="stat-value">${this.player.maxHp} / ${this.player.maxMp}</span></div>
          <div class="stat-row"><span class="stat-label">Damage</span><span class="stat-value">${dmg.min} ~ ${dmg.max}</span></div>
          <div class="stat-row"><span class="stat-label">Weapon ATK</span><span class="stat-value">${watk} (${weaponName})</span></div>
          <div class="stat-row"><span class="stat-label">DEF / Crit</span><span class="stat-value">${def} / ${critPct}%</span></div>
        </div>

        <div class="ap-banner">
          <span>AP: ${this.player.ap}</span>
          <button class="mini-btn" data-action="auto_ap" ${disabled}>Auto → ${cls.primaryStat.toUpperCase()}</button>
        </div>

        <div class="stat-section">
          ${this.renderStatRow('STR', 'str', this.player.str, this.player.getEquipStatBonus('str', this.db), disabled, cls.primaryStat === 'str')}
          ${this.renderStatRow('DEX', 'dex', this.player.dex, this.player.getEquipStatBonus('dex', this.db), disabled, cls.primaryStat === 'dex')}
          ${this.renderStatRow('INT', 'int', this.player.int, this.player.getEquipStatBonus('int', this.db), disabled, cls.primaryStat === 'int')}
          ${this.renderStatRow('LUK', 'luk', this.player.luk, this.player.getEquipStatBonus('luk', this.db), disabled, cls.primaryStat === 'luk')}
        </div>
      </div>
    `;
  }

  private renderStatRow(
    label: string,
    key: StatKey,
    base: number,
    bonus: number,
    disabled: string,
    isPrimary: boolean
  ): string {
    const bonusText = bonus > 0 ? `<span class="stat-bonus"> (+${bonus})</span>` : '';
    const star = isPrimary ? ' ★' : '';
    return `
      <div class="stat-row">
        <span class="stat-label">${label}${star}</span>
        <span style="display:flex;align-items:center;gap:8px;">
          <span class="stat-value">${base}${bonusText}</span>
          <button class="ap-btn" data-stat="${key}" ${disabled}>+</button>
        </span>
      </div>
    `;
  }
}
