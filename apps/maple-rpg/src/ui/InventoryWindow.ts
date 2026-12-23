import type { EquipSlot, GameDatabase, ItemData } from '../engine/types';
import type { Player } from '../entities/Player';
import { getItemIconDataUrl } from '../render/ItemIconRenderer';

type InvTab = 'equip' | 'consumable' | 'etc';

export interface InventoryHooks {
  onUseConsumable: (itemId: string) => void;
  onChanged: () => void;
}

export class InventoryWindow {
  private readonly el: HTMLElement;
  private readonly player: Player;
  private readonly db: GameDatabase;
  private readonly hooks: InventoryHooks;
  private visible = false;
  private activeTab: InvTab = 'equip';

  constructor(container: HTMLElement, player: Player, db: GameDatabase, hooks: InventoryHooks) {
    this.el = container;
    this.player = player;
    this.db = db;
    this.hooks = hooks;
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
      const tab = target.dataset.tab as InvTab | undefined;
      if (tab) {
        this.activeTab = tab;
        this.render();
      }
      return;
    }
    if (action === 'equip') {
      const itemId = target.dataset.item;
      if (itemId && this.player.equipItem(itemId, this.db)) {
        this.render();
        this.hooks.onChanged();
      }
      return;
    }
    if (action === 'unequip') {
      const slot = target.dataset.slot as EquipSlot | undefined;
      if (slot && this.player.unequipSlot(slot, this.db)) {
        this.render();
        this.hooks.onChanged();
      }
      return;
    }
    if (action === 'use') {
      const itemId = target.dataset.item;
      if (itemId) {
        this.hooks.onUseConsumable(itemId);
        this.render();
      }
    }
  };

  private render(): void {
    const prevBodyScroll = this.el.querySelector('.stat-body')?.scrollTop ?? 0;
    const prevListScroll = this.el.querySelector('.item-list')?.scrollTop ?? 0;
    const items: { item: ItemData; qty: number }[] = [];
    for (const [id, qty] of this.player.inventory.entries()) {
      if (qty <= 0) continue;
      const item = this.db.items[id];
      if (!item || item.type !== this.activeTab) continue;
      items.push({ item, qty });
    }

    this.el.innerHTML = `
      <div class="stat-header">
        <span>INVENTORY & EQUIP (I)</span>
        <button class="stat-close" data-action="close" title="Close">×</button>
      </div>
      <div class="stat-body">
        <div class="equip-grid">
          ${this.renderEquipSlot('Weapon', 'weapon')}
          ${this.renderEquipSlot('Armor', 'armor')}
          ${this.renderEquipSlot('Hat', 'hat')}
          ${this.renderEquipSlot('Gloves', 'gloves')}
          ${this.renderEquipSlot('Cape', 'cape')}
          ${this.renderEquipSlot('Shoes', 'shoes')}
        </div>

        <div class="tab-bar">
          <button class="tab-btn ${this.activeTab === 'equip' ? 'active' : ''}" data-action="tab" data-tab="equip">Equip</button>
          <button class="tab-btn ${this.activeTab === 'consumable' ? 'active' : ''}" data-action="tab" data-tab="consumable">Use</button>
          <button class="tab-btn ${this.activeTab === 'etc' ? 'active' : ''}" data-action="tab" data-tab="etc">Etc</button>
        </div>

        <div class="item-list">
          ${
            items.length === 0
              ? `<div class="empty-note">No items in this tab.</div>`
              : items.map(({ item, qty }) => this.renderItemRow(item, qty)).join('')
          }
        </div>

        <div class="meso-bar">
          <span>Mesos</span>
          <span class="meso-val">${this.player.mesos.toLocaleString()}</span>
        </div>
      </div>
    `;
    const nextBody = this.el.querySelector('.stat-body');
    const nextList = this.el.querySelector('.item-list');
    if (nextBody) nextBody.scrollTop = prevBodyScroll;
    if (nextList) nextList.scrollTop = prevListScroll;
  }

  private renderEquipSlot(label: string, slot: EquipSlot): string {
    const id = this.player.equipment[slot];
    const item = id ? this.db.items[id] : null;
    if (!item) {
      return `
        <div class="equip-slot empty">
          <span class="equip-slot-label">${label}</span>
          <span class="equip-slot-name">Empty</span>
        </div>
      `;
    }
    const iconUrl = getItemIconDataUrl(item);
    const enh = this.player.equipEnhancements[slot] ?? 0;
    const enhBadge = enh > 0 ? `<span class="enh-badge">+${enh}</span>` : '';
    const rarity = item.rarity ?? this.inferRarity(item);
    return `
      <button class="equip-slot rarity-${rarity}" data-action="unequip" data-slot="${slot}" title="Click to unequip ${item.name}">
        <span class="equip-slot-label">${label} ${enhBadge}</span>
        <img class="equip-icon" src="${iconUrl}" alt="${item.name}" />
        <span class="equip-slot-name">${item.name}</span>
      </button>
    `;
  }

  private inferRarity(item: ItemData): 'common' | 'rare' | 'epic' | 'legendary' {
    if (item.rarity) return item.rarity;
    const p = item.price ?? 0;
    if (p >= 12000) return 'legendary';
    if (p >= 3500) return 'epic';
    if (p >= 700) return 'rare';
    return 'common';
  }

  private renderStatDiff(item: ItemData): string {
    if (item.type !== 'equip' || !item.slot || !item.stats) return '';
    const eqId = this.player.equipment[item.slot];
    const eq = eqId ? this.db.items[eqId] : null;
    const diffs: string[] = [];
    const check = (key: 'watk' | 'def' | 'str' | 'dex' | 'int' | 'luk' | 'maxHp', label: string) => {
      const a = item.stats?.[key] ?? 0;
      const b = eq?.stats?.[key] ?? 0;
      const d = a - b;
      if (d > 0) diffs.push(`<span class="diff-up">+${d} ${label} ▲</span>`);
      else if (d < 0) diffs.push(`<span class="diff-down">${d} ${label} ▼</span>`);
    };
    check('watk', 'ATK');
    check('def', 'DEF');
    check('str', 'STR');
    check('dex', 'DEX');
    check('int', 'INT');
    check('luk', 'LUK');
    if (diffs.length === 0) return '';
    return `<div class="item-diff">${diffs.slice(0, 4).join(' ')}</div>`;
  }

  private renderItemRow(item: ItemData, qty: number): string {
    const statLine = this.formatStats(item);
    const diffLine = this.renderStatDiff(item);
    const iconUrl = getItemIconDataUrl(item);
    const rarity = this.inferRarity(item);
    const reqTag = item.reqLevel ? `<span class="req-lv">Lv.${item.reqLevel}</span>` : '';
    const actionBtn =
      item.type === 'equip'
        ? `<button class="mini-btn" data-action="equip" data-item="${item.id}">Equip</button>`
        : item.type === 'consumable'
          ? `<button class="mini-btn" data-action="use" data-item="${item.id}">Use</button>`
          : `<span class="etc-price">${Math.max(1, Math.floor((item.price ?? 10) * 0.5))}m</span>`;

    return `
      <div class="item-row rarity-${rarity}">
        <span class="item-icon-box rarity-${rarity}"><img src="${iconUrl}" alt="${item.name}" /></span>
        <div class="item-meta">
          <div class="item-name">${item.name} ${reqTag} <span class="item-qty">x${qty}</span></div>
          <div class="item-desc">${statLine}</div>
          ${diffLine}
        </div>
        ${actionBtn}
      </div>
    `;
  }

  private formatStats(item: ItemData): string {
    if (item.type === 'consumable') {
      if (item.scrollSlot || item.isChaosScroll || item.isReturnScroll || item.buffAtk || item.buffSpeed || item.hpPctRestore) {
        return item.description ?? '';
      }
      const parts: string[] = [];
      if (item.hpRestore) parts.push(`+${item.hpRestore} HP`);
      if (item.mpRestore) parts.push(`+${item.mpRestore} MP`);
      return parts.join(', ');
    }
    if (item.stats) {
      const parts: string[] = [];
      if (item.stats.watk) parts.push(`ATK +${item.stats.watk}`);
      if (item.stats.def) parts.push(`DEF +${item.stats.def}`);
      if (item.stats.str) parts.push(`STR +${item.stats.str}`);
      if (item.stats.dex) parts.push(`DEX +${item.stats.dex}`);
      if (item.stats.int) parts.push(`INT +${item.stats.int}`);
      if (item.stats.luk) parts.push(`LUK +${item.stats.luk}`);
      if (item.stats.maxHp) parts.push(`HP +${item.stats.maxHp}`);
      if (item.stats.maxMp) parts.push(`MP +${item.stats.maxMp}`);
      return parts.join(' • ');
    }
    return item.description ?? '';
  }
}
