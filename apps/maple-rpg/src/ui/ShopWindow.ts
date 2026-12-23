import type { GameDatabase, ItemData, NpcData } from '../engine/types';
import type { Player } from '../entities/Player';
import { getItemIconDataUrl } from '../render/ItemIconRenderer';
import type { AudioSystem } from '../systems/AudioSystem';

type ShopTab = 'buy' | 'sell';

export class ShopWindow {
  private readonly el: HTMLElement;
  private readonly player: Player;
  private readonly db: GameDatabase;
  private readonly audio: AudioSystem;
  private readonly onChanged: () => void;

  private visible = false;
  private activeNpc: NpcData | null = null;
  private activeTab: ShopTab = 'buy';

  constructor(
    container: HTMLElement,
    player: Player,
    db: GameDatabase,
    audio: AudioSystem,
    onChanged: () => void
  ) {
    this.el = container;
    this.player = player;
    this.db = db;
    this.audio = audio;
    this.onChanged = onChanged;
    this.el.addEventListener('click', this.onClick);
  }

  public get isVisible(): boolean {
    return this.visible;
  }

  public open(npc: NpcData): void {
    this.activeNpc = npc;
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
    if (action === 'tab') {
      const tab = target.dataset.tab as ShopTab | undefined;
      if (tab) {
        this.activeTab = tab;
        this.render();
      }
      return;
    }
    if (action === 'buy') {
      const itemId = target.dataset.item;
      const item = itemId ? this.db.items[itemId] : undefined;
      if (!item || !item.price) return;
      if (this.player.mesos < item.price) return;
      this.player.mesos -= item.price;
      this.player.addItem(item.id, 1);
      this.audio.play('buy');
      this.render();
      this.onChanged();
      return;
    }
    if (action === 'sell') {
      const itemId = target.dataset.item;
      const item = itemId ? this.db.items[itemId] : undefined;
      if (!item || this.player.getItemCount(item.id) <= 0) return;
      const sellPrice = this.getSellPrice(item);
      this.player.removeItem(item.id, 1);
      this.player.mesos += sellPrice;
      this.audio.play('buy');
      this.render();
      this.onChanged();
      return;
    }
    if (action === 'sell_all_etc') {
      let earned = 0;
      for (const [id, qty] of Array.from(this.player.inventory.entries())) {
        const item = this.db.items[id];
        if (item && item.type === 'etc' && qty > 0) {
          earned += this.getSellPrice(item) * qty;
          this.player.removeItem(id, qty);
        }
      }
      if (earned > 0) {
        this.player.mesos += earned;
        this.audio.play('buy');
        this.render();
        this.onChanged();
      }
    }
  };

  private getSellPrice(item: ItemData): number {
    return Math.max(1, Math.floor((item.price ?? 10) * 0.5));
  }

  private render(): void {
    const npc = this.activeNpc;
    if (!npc) return;
    const prevBodyScroll = this.el.querySelector('.stat-body')?.scrollTop ?? 0;
    const prevListScroll = this.el.querySelector('.item-list')?.scrollTop ?? 0;

    const shopIds = npc.shopItems ?? [];
    const buyRows = shopIds
      .map((id) => this.db.items[id])
      .filter((item): item is ItemData => Boolean(item));

    const sellRows: { item: ItemData; qty: number }[] = [];
    for (const [id, qty] of this.player.inventory.entries()) {
      const item = this.db.items[id];
      if (item && qty > 0 && item.type !== 'meso') {
        sellRows.push({ item, qty });
      }
    }

    this.el.innerHTML = `
      <div class="stat-header">
        <span>${npc.name} — ${npc.title}</span>
        <button class="stat-close" data-action="close" title="Close">×</button>
      </div>
      <div class="stat-body">
        <div class="npc-quote">"${npc.greeting}"</div>

        <div class="tab-bar">
          <button class="tab-btn ${this.activeTab === 'buy' ? 'active' : ''}" data-action="tab" data-tab="buy">Buy</button>
          <button class="tab-btn ${this.activeTab === 'sell' ? 'active' : ''}" data-action="tab" data-tab="sell">Sell</button>
        </div>

        ${
          this.activeTab === 'sell'
            ? `<button class="sell-all-btn" data-action="sell_all_etc">Sell All Etc Loot</button>`
            : ''
        }

        <div class="item-list">
          ${
            this.activeTab === 'buy'
              ? buyRows.map((item) => this.renderBuyRow(item)).join('')
              : sellRows.length === 0
                ? `<div class="empty-note">Your inventory is empty.</div>`
                : sellRows.map(({ item, qty }) => this.renderSellRow(item, qty)).join('')
          }
        </div>

        <div class="meso-bar">
          <span>Your Mesos</span>
          <span class="meso-val">${this.player.mesos.toLocaleString()}</span>
        </div>
      </div>
    `;
    const nextBody = this.el.querySelector('.stat-body');
    const nextList = this.el.querySelector('.item-list');
    if (nextBody) nextBody.scrollTop = prevBodyScroll;
    if (nextList) nextList.scrollTop = prevListScroll;
  }

  private renderBuyRow(item: ItemData): string {
    const price = item.price ?? 0;
    const canAfford = this.player.mesos >= price;
    const iconUrl = getItemIconDataUrl(item);
    return `
      <div class="item-row">
        <span class="item-icon-box"><img src="${iconUrl}" alt="${item.name}" /></span>
        <div class="item-meta">
          <div class="item-name">${item.name}</div>
          <div class="item-desc">${this.formatSummary(item)}</div>
        </div>
        <button class="mini-btn" data-action="buy" data-item="${item.id}" ${canAfford ? '' : 'disabled'}>${price}m</button>
      </div>
    `;
  }

  private renderSellRow(item: ItemData, qty: number): string {
    const sellPrice = this.getSellPrice(item);
    const iconUrl = getItemIconDataUrl(item);
    return `
      <div class="item-row">
        <span class="item-icon-box"><img src="${iconUrl}" alt="${item.name}" /></span>
        <div class="item-meta">
          <div class="item-name">${item.name} <span class="item-qty">x${qty}</span></div>
          <div class="item-desc">Sell for ${sellPrice} Mesos each</div>
        </div>
        <button class="mini-btn sell" data-action="sell" data-item="${item.id}">+${sellPrice}m</button>
      </div>
    `;
  }

  private formatSummary(item: ItemData): string {
    if (item.type === 'consumable') {
      if (item.hpRestore) return `Restores ${item.hpRestore} HP`;
      if (item.mpRestore) return `Restores ${item.mpRestore} MP`;
    }
    if (item.stats) {
      const p: string[] = [];
      if (item.stats.watk) p.push(`ATK+${item.stats.watk}`);
      if (item.stats.def) p.push(`DEF+${item.stats.def}`);
      if (item.stats.str) p.push(`STR+${item.stats.str}`);
      if (item.stats.maxHp) p.push(`HP+${item.stats.maxHp}`);
      return p.join(' ');
    }
    return item.description ?? '';
  }
}
