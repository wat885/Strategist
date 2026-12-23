import type { AuraStyle, WingStyle } from '../engine/types';
import { PET_CATALOG, type Pet, type PetType } from '../entities/Pet';
import type { Player } from '../entities/Player';

const HP_THRESHOLDS = [
  { label: 'OFF', value: 0 },
  { label: '35%', value: 0.35 },
  { label: '55%', value: 0.55 },
  { label: '75%', value: 0.75 },
];

const MP_THRESHOLDS = [
  { label: 'OFF', value: 0 },
  { label: '25%', value: 0.25 },
  { label: '40%', value: 0.4 },
  { label: '60%', value: 0.6 },
];

const WING_OPTIONS: { id: WingStyle; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'angel', label: '👼 Angel' },
  { id: 'demon', label: '🦇 Demon' },
  { id: 'fairy', label: '🧚 Fairy' },
];

const AURA_OPTIONS: { id: AuraStyle; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'gold', label: '✨ Gold' },
  { id: 'flame', label: '🔥 Flame' },
  { id: 'frost', label: '❄️ Frost' },
  { id: 'void', label: '🌀 Void' },
];

export class PetWindow {
  private readonly el: HTMLElement;
  private readonly pet: Pet;
  private readonly player: Player;
  private readonly onChanged: () => void;
  private visible = false;

  constructor(container: HTMLElement, pet: Pet, player: Player, onChanged: () => void) {
    this.el = container;
    this.pet = pet;
    this.player = player;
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
    if (action === 'toggle_enabled') {
      this.pet.enabled = !this.pet.enabled;
      this.render();
      this.onChanged();
      return;
    }
    if (action === 'toggle_loot') {
      this.pet.autoLoot = !this.pet.autoLoot;
      this.render();
      this.onChanged();
      return;
    }
    if (action === 'pet_type') {
      const t = target.dataset.type as PetType | undefined;
      if (t && t in PET_CATALOG) {
        this.pet.petType = t;
        this.pet.say('Meow!');
        this.render();
        this.onChanged();
      }
      return;
    }
    if (action === 'hp_pct') {
      this.pet.autoHpPct = Number(target.dataset.val ?? 0);
      this.render();
      this.onChanged();
      return;
    }
    if (action === 'mp_pct') {
      this.pet.autoMpPct = Number(target.dataset.val ?? 0);
      this.render();
      this.onChanged();
      return;
    }
    if (action === 'wing_style') {
      const w = target.dataset.val as WingStyle | undefined;
      if (w) {
        this.player.wingStyle = w;
        this.render();
        this.onChanged();
      }
      return;
    }
    if (action === 'aura_style') {
      const a = target.dataset.val as AuraStyle | undefined;
      if (a) {
        this.player.auraStyle = a;
        this.render();
        this.onChanged();
      }
    }
  };

  private render(): void {
    const petTypes = Object.entries(PET_CATALOG) as [PetType, (typeof PET_CATALOG)[PetType]][];

    this.el.innerHTML = `
      <div class="stat-header">
        <span>PET & STYLE — สัตว์เลี้ยงและแฟชั่น (P)</span>
        <button class="stat-close" data-action="close" title="Close">×</button>
      </div>
      <div class="stat-body">
        <div class="stat-section">
          <div class="stat-row">
            <span class="stat-label">เรียกสัตว์เลี้ยง (Summon)</span>
            <button class="mini-btn ${this.pet.enabled ? 'claim' : ''}" data-action="toggle_enabled">
              ${this.pet.enabled ? 'ON' : 'OFF'}
            </button>
          </div>
          <div class="stat-row">
            <span class="stat-label">เก็บของอัตโนมัติ (Auto-Loot)</span>
            <button class="mini-btn ${this.pet.autoLoot ? 'claim' : ''}" data-action="toggle_loot">
              ${this.pet.autoLoot ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        <div class="stat-section">
          <div class="stat-label">เลือกสัตว์เลี้ยง (6 Pet Skins)</div>
          <div class="tab-bar" style="flex-wrap:wrap;">
            ${petTypes
              .map(
                ([key, info]) => `
                  <button class="tab-btn ${this.pet.petType === key ? 'active' : ''}" data-action="pet_type" data-type="${key}">
                    ${info.thai}
                  </button>
                `
              )
              .join('')}
          </div>
        </div>

        <div class="stat-section">
          <div class="stat-label">แฟชั่นปีก (Style Wings)</div>
          <div class="tab-bar">
            ${WING_OPTIONS.map(
              (opt) => `
                <button class="tab-btn ${this.player.wingStyle === opt.id ? 'active' : ''}" data-action="wing_style" data-val="${opt.id}">
                  ${opt.label}
                </button>
              `
            ).join('')}
          </div>
        </div>

        <div class="stat-section">
          <div class="stat-label">ออร่าตัวละคร (Style Aura)</div>
          <div class="tab-bar" style="flex-wrap:wrap;">
            ${AURA_OPTIONS.map(
              (opt) => `
                <button class="tab-btn ${this.player.auraStyle === opt.id ? 'active' : ''}" data-action="aura_style" data-val="${opt.id}">
                  ${opt.label}
                </button>
              `
            ).join('')}
          </div>
        </div>

        <div class="stat-section">
          <div class="stat-label">ปั๊ม HP อัตโนมัติ (เมื่อ HP ต่ำกว่า)</div>
          <div class="tab-bar">
            ${HP_THRESHOLDS.map(
              (opt) => `
                <button class="tab-btn ${Math.abs(this.pet.autoHpPct - opt.value) < 0.01 ? 'active' : ''}" data-action="hp_pct" data-val="${opt.value}">
                  ${opt.label}
                </button>
              `
            ).join('')}
          </div>
        </div>

        <div class="stat-section">
          <div class="stat-label">ปั๊ม MP อัตโนมัติ (เมื่อ MP ต่ำกว่า)</div>
          <div class="tab-bar">
            ${MP_THRESHOLDS.map(
              (opt) => `
                <button class="tab-btn ${Math.abs(this.pet.autoMpPct - opt.value) < 0.01 ? 'active' : ''}" data-action="mp_pct" data-val="${opt.value}">
                  ${opt.label}
                </button>
              `
            ).join('')}
          </div>
        </div>
      </div>
    `;
  }
}
