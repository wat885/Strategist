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

// Exact Victoria Island layout matching the classic Pre-Big Bang MapleStory world map!
const WORLD_NODES: MapNode[] = [
  // North: Perion Highlands & Stumpy
  { id: 'perion_town', label: 'Perion', x: 245, y: 42, tag: 'Town', isTown: true },
  { id: 'perion_highlands', label: 'Wild Boar Land', x: 340, y: 74, tag: 'Lv.10-42' },
  { id: 'perion_rocky_mountain', label: 'East Rocky Mtn', x: 432, y: 44, tag: 'BOSS Lv.35', isBoss: true },

  // West: Kerning City, Swamp & Dyle
  { id: 'kerning_city', label: 'Kerning City', x: 84, y: 152, tag: 'Town', isTown: true },
  { id: 'kerning_swamp', label: 'Kerning Swamp', x: 158, y: 112, tag: 'Lv.12-35' },
  { id: 'kerning_croko_swamp', label: 'Croko Swamp', x: 102, y: 72, tag: 'BOSS Lv.65', isBoss: true },

  // Center: Sleepywood & Deep Dungeons (King Slime -> Zombie Mushmom -> Drake/Tauro -> Jr. Balrog)
  { id: 'sleepywood_town', label: 'Sleepywood', x: 248, y: 150, tag: 'Hub', isTown: true },
  { id: 'sleepywood_ant_tunnel', label: 'Ant Tunnel', x: 312, y: 168, tag: 'BOSS Lv.30', isBoss: true },
  { id: 'sleepywood_ant_tunnel_deep', label: 'Ant Tunnel Park', x: 306, y: 208, tag: 'BOSS Lv.65', isBoss: true },
  { id: 'sleepywood_drake_cave', label: 'Sanctuary Ent.', x: 368, y: 222, tag: 'Lv.50-75' },
  { id: 'cursed_sanctuary', label: 'Cursed Sanctuary', x: 390, y: 256, tag: 'FINAL Lv.80', isBoss: true },

  // Southwest: Lith Harbor & Mano
  { id: 'lith_harbor', label: 'Lith Harbor', x: 84, y: 274, tag: 'Port', isTown: true },
  { id: 'lith_beach', label: 'Lith Beach', x: 150, y: 232, tag: 'BOSS Lv.20', isBoss: true },

  // South: Henesys & Hunting Grounds
  { id: 'henesys_town', label: 'Henesys', x: 244, y: 292, tag: 'Town', isTown: true },
  { id: 'henesys_hunting_ground_1', label: 'Hunting I', x: 320, y: 292, tag: 'Lv.1-7' },
  { id: 'henesys_hunting_ground_2', label: 'Hunting II', x: 404, y: 288, tag: 'Lv.8-15' },

  // East: Ellinia, Faust & Mushmom
  { id: 'ellinia_forest', label: 'Ellinia Forest', x: 472, y: 164, tag: 'Lv.15-40' },
  { id: 'ellinia_forest_of_evil', label: 'Forest of Evil', x: 540, y: 92, tag: 'BOSS Lv.50', isBoss: true },
  { id: 'mushmom_sanctuary', label: 'Mushmom Crypt', x: 556, y: 156, tag: 'BOSS Lv.60', isBoss: true },

  // Southeast: Nautilus & Florina Beach (King Clang)
  { id: 'nautilus_harbor', label: 'Nautilus', x: 478, y: 296, tag: 'Port', isTown: true },
  { id: 'florina_beach', label: 'Florina Beach', x: 564, y: 238, tag: 'BOSS Lv.55', isBoss: true },

  // Ossyria Sky & Snow Continent (Top-Right Airship Route!)
  { id: 'orbis_airship', label: 'Airship', x: 520, y: 42, tag: 'BOSS Lv.100', isBoss: true },
  { id: 'orbis_town', label: 'Orbis', x: 590, y: 42, tag: 'Sky Hub', isTown: true },
  { id: 'el_nath_snowfield', label: 'El Nath', x: 592, y: 92, tag: 'Lv.85-95' },
  { id: 'el_nath_dead_mine', label: 'Dead Mine', x: 596, y: 140, tag: 'Lv.100-110' },
  { id: 'zakum_altar', label: 'Zakum Altar', x: 594, y: 188, tag: 'RAID Lv.120', isBoss: true },
];

const EDGES: [string, string][] = [
  ['lith_harbor', 'lith_beach'],
  ['lith_beach', 'henesys_town'],
  ['lith_beach', 'kerning_city'],
  ['kerning_city', 'kerning_swamp'],
  ['kerning_swamp', 'kerning_croko_swamp'],
  ['kerning_swamp', 'perion_town'],
  ['perion_town', 'perion_highlands'],
  ['perion_highlands', 'perion_rocky_mountain'],
  ['perion_highlands', 'ellinia_forest'],
  ['henesys_town', 'henesys_hunting_ground_1'],
  ['henesys_hunting_ground_1', 'henesys_hunting_ground_2'],
  ['henesys_hunting_ground_2', 'ellinia_forest'],
  ['ellinia_forest', 'ellinia_forest_of_evil'],
  ['ellinia_forest', 'mushmom_sanctuary'],
  ['henesys_town', 'nautilus_harbor'],
  ['nautilus_harbor', 'florina_beach'],
  ['lith_harbor', 'florina_beach'],
  ['kerning_swamp', 'sleepywood_town'],
  ['perion_highlands', 'sleepywood_town'],
  ['ellinia_forest', 'sleepywood_town'],
  ['henesys_hunting_ground_2', 'sleepywood_town'],
  ['sleepywood_town', 'sleepywood_ant_tunnel'],
  ['sleepywood_ant_tunnel', 'sleepywood_ant_tunnel_deep'],
  ['sleepywood_ant_tunnel_deep', 'sleepywood_drake_cave'],
  ['sleepywood_drake_cave', 'cursed_sanctuary'],
  ['ellinia_forest', 'orbis_airship'],
  ['orbis_airship', 'orbis_town'],
  ['orbis_town', 'el_nath_snowfield'],
  ['el_nath_snowfield', 'el_nath_dead_mine'],
  ['el_nath_dead_mine', 'zakum_altar'],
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
