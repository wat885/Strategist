import type { GameDatabase } from '../engine/types';
import type { Player } from '../entities/Player';

interface MapNode {
  id: string;
  label: string;
  x: number;
  y: number;
  tag: string;
  isBoss?: boolean;
  isTown?: boolean;
}

// Exact Victoria Island layout matching the classic MapleStory world map!
const WORLD_NODES: MapNode[] = [
  // North: Perion Highlands
  { id: 'perion_town', label: 'Perion', x: 255, y: 46, tag: 'Town', isTown: true },
  { id: 'perion_highlands', label: 'Wild Boar Land', x: 355, y: 92, tag: 'Lv.13-16' },

  // West: Kerning City & Swamp
  { id: 'kerning_city', label: 'Kerning City', x: 95, y: 150, tag: 'Town', isTown: true },
  { id: 'kerning_swamp', label: 'Kerning Swamp', x: 170, y: 112, tag: 'Lv.10-14' },

  // Center: Sleepywood & Deep Dungeons
  { id: 'sleepywood_town', label: 'Sleepywood', x: 270, y: 162, tag: 'Hub', isTown: true },
  { id: 'sleepywood_ant_tunnel', label: 'Ant Tunnel', x: 335, y: 192, tag: 'BOSS Lv.22', isBoss: true },
  { id: 'cursed_sanctuary', label: 'Cursed Sanctuary', x: 382, y: 235, tag: 'FINAL Lv.28', isBoss: true },

  // Southwest: Lith Harbor & Beach
  { id: 'lith_harbor', label: 'Lith Harbor', x: 96, y: 268, tag: 'Port', isTown: true },
  { id: 'lith_beach', label: 'Lith Beach', x: 158, y: 226, tag: 'BOSS Lv.8', isBoss: true },

  // South: Henesys & Hunting Grounds
  { id: 'henesys_town', label: 'Henesys', x: 258, y: 286, tag: 'Town', isTown: true },
  { id: 'henesys_hunting_ground_1', label: 'Hunting I', x: 332, y: 282, tag: 'Lv.2-6' },
  { id: 'henesys_hunting_ground_2', label: 'Hunting II', x: 396, y: 266, tag: 'Lv.9-11' },

  // East: Ellinia & Mushmom
  { id: 'ellinia_forest', label: 'Ellinia Forest', x: 460, y: 175, tag: 'Lv.14' },
  { id: 'mushmom_sanctuary', label: 'Mushmom Crypt', x: 525, y: 118, tag: 'BOSS Lv.20', isBoss: true },

  // Southeast: Nautilus & Florina Beach
  { id: 'nautilus_harbor', label: 'Nautilus', x: 468, y: 292, tag: 'Port', isTown: true },
  { id: 'florina_beach', label: 'Florina Beach', x: 562, y: 238, tag: 'BOSS Lv.21', isBoss: true },
];

const EDGES: [string, string][] = [
  ['lith_harbor', 'lith_beach'],
  ['lith_beach', 'henesys_town'],
  ['lith_beach', 'kerning_city'],
  ['kerning_city', 'kerning_swamp'],
  ['kerning_swamp', 'perion_town'],
  ['perion_town', 'perion_highlands'],
  ['perion_highlands', 'ellinia_forest'],
  ['henesys_town', 'henesys_hunting_ground_1'],
  ['henesys_hunting_ground_1', 'henesys_hunting_ground_2'],
  ['henesys_hunting_ground_2', 'ellinia_forest'],
  ['ellinia_forest', 'mushmom_sanctuary'],
  ['henesys_town', 'nautilus_harbor'],
  ['nautilus_harbor', 'florina_beach'],
  ['lith_harbor', 'florina_beach'],
  ['kerning_swamp', 'sleepywood_town'],
  ['perion_highlands', 'sleepywood_town'],
  ['ellinia_forest', 'sleepywood_town'],
  ['henesys_hunting_ground_2', 'sleepywood_town'],
  ['sleepywood_town', 'sleepywood_ant_tunnel'],
  ['sleepywood_ant_tunnel', 'cursed_sanctuary'],
];

export class WorldMapWindow {
  private readonly el: HTMLElement;
  private readonly db: GameDatabase;
  private readonly player: Player;
  private readonly onTaxiWarp: (targetMapId: string, cost: number) => void;
  private visible = false;
  private currentMapId = 'henesys_hunting_ground_1';

  constructor(
    container: HTMLElement,
    db: GameDatabase,
    player: Player,
    onTaxiWarp: (targetMapId: string, cost: number) => void
  ) {
    this.el = container;
    this.db = db;
    this.player = player;
    this.onTaxiWarp = onTaxiWarp;
    this.el.addEventListener('click', this.onClick);
  }

  public get isVisible(): boolean {
    return this.visible;
  }

  public toggle(currentMapId: string): void {
    this.currentMapId = currentMapId;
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

  public updateMap(mapId: string): void {
    this.currentMapId = mapId;
    if (this.visible) {
      this.render();
    }
  }

  private readonly onClick = (e: MouseEvent): void => {
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
    if (!target) return;
    if (target.dataset.action === 'close') {
      this.close();
      return;
    }
    if (target.dataset.action === 'taxi') {
      const mapId = target.dataset.mapId;
      const cost = Number(target.dataset.cost ?? 0);
      if (mapId && mapId !== this.currentMapId) {
        this.close();
        this.onTaxiWarp(mapId, cost);
      }
    }
  };

  private render(): void {
    const nodeById = new Map(WORLD_NODES.map((n) => [n.id, n]));
    const linesSvg = EDGES.map(([a, b]) => {
      const na = nodeById.get(a);
      const nb = nodeById.get(b);
      if (!na || !nb) return '';
      const isSea = (a === 'lith_harbor' && b === 'florina_beach') || (a === 'nautilus_harbor' && b === 'florina_beach');
      return `<line x1="${na.x}" y1="${na.y}" x2="${nb.x}" y2="${nb.y}" stroke="${isSea ? '#e0f2fe' : '#fef08a'}" stroke-width="${isSea ? 2 : 2.6}" stroke-dasharray="${isSea ? '4 4' : '6 3'}" opacity="0.82" />`;
    }).join('');

    const nodesHtml = WORLD_NODES.map((n) => {
      const isHere = n.id === this.currentMapId;
      const cls = isHere ? 'here' : n.isBoss ? 'boss' : n.isTown ? 'town' : '';
      const clickable = n.isTown && !isHere;
      const cost = n.id === 'henesys_town' ? 0 : 50;
      const attrs = clickable
        ? `data-action="taxi" data-map-id="${n.id}" data-cost="${cost}" title="Victoria Cab → ${n.label} (${cost === 0 ? 'Free' : cost + ' Mesos'})"`
        : `title="${n.label} (${n.tag})"`;

      return `
        <div class="wm-node ${cls} ${clickable ? 'clickable' : ''}" style="left:${n.x}px;top:${n.y}px;" ${attrs}>
          <div class="wm-dot"></div>
          <div class="wm-label">${n.label}</div>
          <div class="wm-tag">${isHere ? '★ YOU' : n.tag}</div>
        </div>
      `;
    }).join('');

    const curName = this.db.maps.maps[this.currentMapId]?.name ?? this.currentMapId;
    const nearestId = this.db.maps.maps[this.currentMapId]?.nearestTownId ?? 'henesys_town';
    const nearestName = this.db.maps.maps[nearestId]?.name.split(' (')[0] ?? 'Henesys';

    this.el.innerHTML = `
      <div class="stat-header">
        <span>VICTORIA ISLAND — แผนที่โลก (W) • คลิกเมืองสีฟ้าเพื่อนั่งแท็กซี่</span>
        <button class="stat-close" data-action="close" title="Close">×</button>
      </div>
      <div class="stat-body">
        <div class="wm-canvas victoria">
          <svg class="wm-svg" viewBox="0 0 640 330">
            <!-- Victoria Island Landmass -->
            <path d="M 110,95 Q 175,30 280,28 Q 395,35 455,105 Q 505,175 450,255 Q 365,305 255,308 Q 145,305 88,265 Q 65,190 110,95 Z" fill="#4ade80" stroke="#166534" stroke-width="4" />
            <!-- Perion Northern Highlands (brown arid plateau) -->
            <path d="M 145,82 Q 255,24 395,62 Q 430,108 370,132 Q 275,112 185,130 Z" fill="#d97706" opacity="0.82" />
            <!-- Sleepywood Central Dungeon Crater -->
            <ellipse cx="275" cy="170" rx="54" ry="30" fill="#1e293b" stroke="#475569" stroke-width="2.5" opacity="0.88" />
            <!-- Florina Beach Separate Island -->
            <ellipse cx="562" cy="238" rx="46" ry="36" fill="#fde047" stroke="#ca8a04" stroke-width="3" />
            <ellipse cx="562" cy="234" rx="34" ry="24" fill="#4ade80" />
            ${linesSvg}
          </svg>
          ${nodesHtml}
        </div>
        <div class="wm-footer">
          <span>อยู่ที่: <b>${curName}</b> • Mesos: <b>${this.player.mesos.toLocaleString()}</b></span>
          <button class="mini-btn claim" data-action="taxi" data-map-id="${nearestId}" data-cost="0">กลับ ${nearestName} (ฟรี)</button>
        </div>
      </div>
    `;
  }
}
