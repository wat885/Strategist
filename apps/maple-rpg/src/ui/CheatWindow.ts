import type { GameDatabase } from '../engine/types';
import type { FloatingTextManager } from '../entities/FloatingText';
import type { ParticleSystem } from '../entities/ParticleSystem';
import type { Player } from '../entities/Player';
import { CLASS_DRAGON_WEAPON, CLASS_MAPLE_WEAPON, type ChestTier } from '../entities/TreasureChest';
import type { AudioSystem } from '../systems/AudioSystem';
import type { CombatHooks, CombatSystem } from '../systems/CombatSystem';
import type { MapManager } from '../systems/MapManager';
import { getExpRequiredForLevel } from '../systems/ProgressionSystem';

export interface CheatWindowCallbacks {
  onMutated: () => void;
  onWarpMap: (mapId: string) => void;
  onToast: (msg: string) => void;
  getCombatHooks: () => CombatHooks;
}

const BOSS_SPAWNS = [
  { id: 'mano', label: 'Mano (Lv.20)' },
  { id: 'king_slime', label: 'King Slime (Lv.30)' },
  { id: 'stumpy', label: 'Stumpy (Lv.35)' },
  { id: 'faust', label: 'Faust (Lv.50)' },
  { id: 'king_clang', label: 'King Clang (Lv.55)' },
  { id: 'mushmom', label: 'Mushmom (Lv.60)' },
  { id: 'dyle', label: 'Dyle (Lv.65)' },
  { id: 'zombie_mushmom', label: 'Z.Mushmom (Lv.65)' },
  { id: 'jr_balrog', label: 'Jr. Balrog (Lv.80)' },
  { id: 'crimson_balrog', label: 'Crimson Balrog (Lv.100)' },
  { id: 'zakum', label: 'Zakum (Lv.120)' },
];

export class CheatWindow {
  private readonly el: HTMLElement;
  private readonly player: Player;
  private readonly db: GameDatabase;
  private readonly mapManager: MapManager;
  private readonly combat: CombatSystem;
  private readonly floatingText: FloatingTextManager;
  private readonly particles: ParticleSystem;
  private readonly audio: AudioSystem;
  private readonly callbacks: CheatWindowCallbacks;
  public isOpen = false;

  constructor(
    container: HTMLElement,
    player: Player,
    db: GameDatabase,
    mapManager: MapManager,
    combat: CombatSystem,
    floatingText: FloatingTextManager,
    particles: ParticleSystem,
    audio: AudioSystem,
    callbacks: CheatWindowCallbacks
  ) {
    this.el = container;
    this.player = player;
    this.db = db;
    this.mapManager = mapManager;
    this.combat = combat;
    this.floatingText = floatingText;
    this.particles = particles;
    this.audio = audio;
    this.callbacks = callbacks;

    this.el.addEventListener('click', (e) => this.handleClick(e));
  }

  public toggle(): void {
    this.isOpen = !this.isOpen;
    this.el.classList.toggle('hidden', !this.isOpen);
    if (this.isOpen) {
      this.render();
    }
  }

  public close(): void {
    this.isOpen = false;
    this.el.classList.add('hidden');
  }

  public refresh(): void {
    if (this.isOpen) {
      this.render();
    }
  }

  private addLevels(levelsToAdd: number): void {
    const cls = this.player.getClassData(this.db);
    for (let i = 0; i < levelsToAdd; i++) {
      this.player.level += 1;
      this.player.exp = 0;
      this.player.maxExp = getExpRequiredForLevel(this.player.level);
      this.player.ap += 5;
      this.player.sp += 3;
      this.player.baseMaxHp += cls.levelGains.hp;
      this.player.baseMaxMp += cls.levelGains.mp;
    }
    this.player.recalcDerivedStats(this.db);
    this.player.hp = this.player.maxHp;
    this.player.mp = this.player.maxMp;
    this.player.levelUpVfxTimer = 1.6;
    this.audio.play('level_up');
    this.particles.spawnLevelUp(this.player.body.x, this.player.body.y);
    this.floatingText.spawn(
      this.player.body.x,
      this.player.body.y - 88,
      `GM LEVEL UP -> Lv.${this.player.level}!`,
      'level_up',
      1.8
    );
    this.callbacks.onMutated();
    this.callbacks.onToast(`Lv.${this.player.level} (+${levelsToAdd * 5} AP / +${levelsToAdd * 3} SP)`);
  }

  private setTargetLevel(targetLv: number): void {
    if (this.player.level >= targetLv) {
      this.callbacks.onToast(`Already Lv.${this.player.level} (>= Lv.${targetLv})`);
      return;
    }
    this.addLevels(targetLv - this.player.level);
  }

  private maxAllSkills(): void {
    const cls = this.player.getClassData(this.db);
    const ids = [
      cls.basicSkillId,
      ...cls.skillIds,
      ...(cls.passiveSkillId ? [cls.passiveSkillId] : []),
      ...(cls.thirdJobSkillId ? [cls.thirdJobSkillId] : []),
      ...(cls.ultimateSkillId ? [cls.ultimateSkillId] : []),
    ];
    for (const id of ids) {
      const sk = this.db.skills[id];
      if (!sk) continue;
      this.player.skillLevels.set(id, sk.maxLevel);
    }
    this.audio.play('quest');
    this.callbacks.onMutated();
    this.callbacks.onToast('Maxed all skills for current class!');
  }

  private handleClick(e: MouseEvent): void {
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-cheat]');
    if (!target) return;
    const action = target.dataset.cheat;
    if (!action) return;

    if (action === 'close') {
      this.close();
      return;
    }

    switch (action) {
      case 'lv1':
        this.addLevels(1);
        break;
      case 'lv10':
        this.addLevels(10);
        break;
      case 'setlv30':
        this.setTargetLevel(30);
        break;
      case 'setlv70':
        this.setTargetLevel(70);
        break;
      case 'setlv120':
        this.setTargetLevel(120);
        break;
      case 'ap20':
        this.player.ap += 20;
        this.callbacks.onMutated();
        this.callbacks.onToast('+20 AP!');
        break;
      case 'sp10':
        this.player.sp += 10;
        this.callbacks.onMutated();
        this.callbacks.onToast('+10 SP!');
        break;
      case 'maxskills':
        this.maxAllSkills();
        break;
      case 'fullheal':
        if (!this.player.isAlive) {
          this.player.state = 'IDLE';
        }
        this.player.hp = this.player.maxHp;
        this.player.mp = this.player.maxMp;
        this.player.skillCooldowns.clear();
        this.audio.play('potion');
        this.particles.spawnBuffAura(this.player.body.x, this.player.body.y, '#4ade80');
        this.callbacks.onMutated();
        this.callbacks.onToast('Full HP/MP & Cooldowns Reset!');
        break;
      case 'meso10k':
        this.player.mesos += 10000;
        this.audio.play('pickup');
        this.callbacks.onMutated();
        this.callbacks.onToast('+10,000 Mesos!');
        break;
      case 'meso100k':
        this.player.mesos += 100000;
        this.audio.play('pickup');
        this.callbacks.onMutated();
        this.callbacks.onToast('+100,000 Mesos!');
        break;
      case 'meso1m':
        this.player.mesos += 1000000;
        this.audio.play('level_up');
        this.callbacks.onMutated();
        this.callbacks.onToast('+1,000,000 Mesos!');
        break;
      case 'pots':
        this.player.addItem('white_potion', 50);
        this.player.addItem('power_elixir', 30);
        this.player.addItem('mana_elixir', 50);
        this.player.addItem('return_scroll', 10);
        this.audio.play('pickup');
        this.callbacks.onMutated();
        this.callbacks.onToast('+50 White Pots, +30 Power Elixirs, +10 Scrolls!');
        break;
      case 'maple_weapon': {
        const wepId = CLASS_MAPLE_WEAPON[this.player.classId] ?? 'maple_sword';
        const item = this.db.items[wepId];
        if (item) {
          this.player.addItem(wepId, 1);
          this.player.equipItem(wepId, this.db);
          this.audio.play('level_up');
          this.callbacks.onMutated();
          this.callbacks.onToast(`Equipped ${item.name}!`);
        }
        break;
      }
      case 'dragon_gear': {
        const wepId = CLASS_DRAGON_WEAPON[this.player.classId] ?? 'dragon_claymore';
        for (const id of [wepId, 'dragon_armor', 'zakum_helmet', 'stormcaster_gloves', 'balrog_wings_cape', 'facestompers']) {
          if (this.db.items[id]) {
            this.player.addItem(id, 1);
            this.player.equipItem(id, this.db);
          }
        }
        this.player.addItem('onyx_apple', 10);
        this.player.addItem('ginger_ale', 30);
        this.player.addItem('chaos_scroll_60', 5);
        this.player.addItem('scroll_gloves_att_60', 5);
        this.audio.play('level_up');
        this.callbacks.onMutated();
        this.callbacks.onToast('Equipped Full Lv.110 Dragon + Zakum Set & Onyx Apples!');
        break;
      }
      case 'chest_wooden':
      case 'chest_silver':
      case 'chest_golden': {
        const tier = action.replace('chest_', '') as ChestTier;
        const cx = this.player.body.x + this.player.body.facing * 54;
        this.mapManager.spawnChestAt(cx, this.player.body.y, tier);
        this.audio.play('quest');
        this.callbacks.onToast(`Spawned ${tier.toUpperCase()} Chest!`);
        break;
      }
      case 'toggle_god':
        this.player.cheats.godMode = !this.player.cheats.godMode;
        this.callbacks.onToast(`God Mode: ${this.player.cheats.godMode ? 'ON' : 'OFF'}`);
        break;
      case 'toggle_1hit':
        this.player.cheats.oneHitKill = !this.player.cheats.oneHitKill;
        this.callbacks.onToast(`One-Hit Kill: ${this.player.cheats.oneHitKill ? 'ON' : 'OFF'}`);
        break;
      case 'toggle_infmp':
        this.player.cheats.infiniteMpNoCd = !this.player.cheats.infiniteMpNoCd;
        if (this.player.cheats.infiniteMpNoCd) {
          this.player.skillCooldowns.clear();
        }
        this.callbacks.onToast(`Infinite MP & No CD: ${this.player.cheats.infiniteMpNoCd ? 'ON' : 'OFF'}`);
        break;
      case 'toggle_exp5x':
        this.player.cheats.exp5x = !this.player.cheats.exp5x;
        this.callbacks.onToast(`EXP x5: ${this.player.cheats.exp5x ? 'ON' : 'OFF'}`);
        break;
      case 'kill_all': {
        const count = this.combat.killAllMobs(
          this.player,
          this.mapManager,
          this.floatingText,
          this.callbacks.getCombatHooks()
        );
        this.callbacks.onToast(count > 0 ? `Eliminated ${count} mobs!` : 'No living mobs on map');
        break;
      }
      case 'warp': {
        const sel = this.el.querySelector<HTMLSelectElement>('#gm-map-select');
        if (sel && sel.value) {
          this.callbacks.onWarpMap(sel.value);
          this.close();
        }
        break;
      }
      default:
        if (action.startsWith('boss_')) {
          const bossId = action.replace('boss_', '');
          const bx = this.player.body.x + this.player.body.facing * 120;
          if (this.mapManager.spawnMobById(bossId, bx, this.player.body.y)) {
            this.audio.play('boss_slam');
            this.callbacks.onToast(`Spawned Boss: ${this.db.mobs[bossId]?.name ?? bossId}!`);
          }
        }
        break;
    }

    this.render();
  }

  private render(): void {
    const prevBodyScroll = this.el.querySelector('.stat-body')?.scrollTop ?? 0;
    const c = this.player.cheats;
    const mapOptions = Object.values(this.db.maps.maps)
      .map(
        (m) =>
          `<option value="${m.id}" ${m.id === this.mapManager.currentMapData.id ? 'selected' : ''}>${m.name}</option>`
      )
      .join('');

    const bossButtons = BOSS_SPAWNS.map(
      (b) => `<button class="gm-btn boss" data-cheat="boss_${b.id}">${b.label}</button>`
    ).join('');

    this.el.innerHTML = `
      <div class="stat-header gm-header">
        <span>⚡ GM / CHEATS MODE (F9)</span>
        <button class="stat-close" data-cheat="close" type="button">×</button>
      </div>
      <div class="stat-body gm-body">
        <div class="gm-status">
          <span><b>${this.player.name}</b> • Lv.${this.player.level} ${this.player.job}</span>
          <span class="meso-val">${this.player.mesos.toLocaleString()} Mesos</span>
        </div>

        <div class="gm-section">
          <div class="gm-title">⬆️ Level, Job & Skills</div>
          <div class="gm-grid">
            <button class="gm-btn" data-cheat="lv1">+1 Lv</button>
            <button class="gm-btn" data-cheat="lv10">+10 Lv</button>
            <button class="gm-btn accent" data-cheat="setlv30">Lv.30 (2nd)</button>
            <button class="gm-btn accent" data-cheat="setlv70">Lv.70 (3rd)</button>
            <button class="gm-btn accent" data-cheat="setlv120">Lv.120 (4th)</button>
            <button class="gm-btn" data-cheat="ap20">+20 AP</button>
            <button class="gm-btn" data-cheat="sp10">+10 SP</button>
            <button class="gm-btn green" data-cheat="maxskills">Max Skills</button>
            <button class="gm-btn green" data-cheat="fullheal">Full HP/MP & CD</button>
          </div>
        </div>

        <div class="gm-section">
          <div class="gm-title">💰 Mesos, Items & Chests</div>
          <div class="gm-grid">
            <button class="gm-btn gold" data-cheat="meso10k">+10k Mesos</button>
            <button class="gm-btn gold" data-cheat="meso100k">+100k Mesos</button>
            <button class="gm-btn gold" data-cheat="meso1m">+1M Mesos</button>
            <button class="gm-btn" data-cheat="pots">+50 Pots & Scrolls</button>
            <button class="gm-btn accent" data-cheat="maple_weapon">Maple Weapon</button>
            <button class="gm-btn gold" data-cheat="dragon_gear">🐉 Dragon+Zakum Set</button>
            <button class="gm-btn" data-cheat="chest_wooden">📦 Wooden Chest</button>
            <button class="gm-btn" data-cheat="chest_silver">💠 Silver Chest</button>
            <button class="gm-btn gold" data-cheat="chest_golden">👑 Boss Chest</button>
          </div>
        </div>

        <div class="gm-section">
          <div class="gm-title">🛡️ Combat Toggles</div>
          <div class="gm-grid">
            <button class="gm-toggle ${c.godMode ? 'on' : ''}" data-cheat="toggle_god">God Mode: ${c.godMode ? 'ON' : 'OFF'}</button>
            <button class="gm-toggle ${c.oneHitKill ? 'on' : ''}" data-cheat="toggle_1hit">One-Hit Kill: ${c.oneHitKill ? 'ON' : 'OFF'}</button>
            <button class="gm-toggle ${c.infiniteMpNoCd ? 'on' : ''}" data-cheat="toggle_infmp">Inf MP / No CD: ${c.infiniteMpNoCd ? 'ON' : 'OFF'}</button>
            <button class="gm-toggle ${c.exp5x ? 'on' : ''}" data-cheat="toggle_exp5x">EXP x5: ${c.exp5x ? 'ON' : 'OFF'}</button>
            <button class="gm-btn danger" data-cheat="kill_all">💀 Kill All Mobs</button>
          </div>
        </div>

        <div class="gm-section">
          <div class="gm-title">🗺️ Instant Warp & Boss Spawner</div>
          <div class="gm-warp-row">
            <select id="gm-map-select" class="gm-select">${mapOptions}</select>
            <button class="gm-btn accent" data-cheat="warp">Warp!</button>
          </div>
          <div class="gm-grid">${bossButtons}</div>
        </div>
      </div>
    `;
    const nextBody = this.el.querySelector('.stat-body');
    if (nextBody) nextBody.scrollTop = prevBodyScroll;
  }
}
