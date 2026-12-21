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
    const target = e.target as HTMLElement;
    if (target.dataset.action === 'close') {
      this.close();
      return;
    }
    const stat = target.dataset.stat as StatKey | undefined;
    if (stat && this.player.allocateStat(stat)) {
      this.render();
      this.onChanged?.();
    }
  };

  private render(): void {
    const dmg = this.player.getDamageRange(this.db);
    const watk = this.player.getWeaponAttack(this.db);
    const def = this.player.getDefense(this.db);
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
          <div class="stat-row"><span class="stat-label">Defense</span><span class="stat-value">${def}</span></div>
        </div>

        <div class="ap-banner">
          <span>ABILITY POINT (AP)</span>
          <span>${this.player.ap}</span>
        </div>

        <div class="stat-section">
          ${this.renderStatRow('STR', 'str', this.player.str, this.player.getEquipStatBonus('str', this.db), disabled)}
          ${this.renderStatRow('DEX', 'dex', this.player.dex, this.player.getEquipStatBonus('dex', this.db), disabled)}
          ${this.renderStatRow('INT', 'int', this.player.int, this.player.getEquipStatBonus('int', this.db), disabled)}
          ${this.renderStatRow('LUK', 'luk', this.player.luk, this.player.getEquipStatBonus('luk', this.db), disabled)}
        </div>
      </div>
    `;
  }

  private renderStatRow(label: string, key: StatKey, base: number, bonus: number, disabled: string): string {
    const bonusText = bonus > 0 ? `<span class="stat-bonus"> (+${bonus})</span>` : '';
    return `
      <div class="stat-row">
        <span class="stat-label">${label}</span>
        <span style="display:flex;align-items:center;gap:8px;">
          <span class="stat-value">${base}${bonusText}</span>
          <button class="ap-btn" data-stat="${key}" ${disabled}>+</button>
        </span>
      </div>
    `;
  }
}
