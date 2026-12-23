import type { InputManager } from '../engine/InputManager';
import type { GameDatabase } from '../engine/types';
import type { Player } from '../entities/Player';
import type { AudioSystem } from '../systems/AudioSystem';
import type { MapManager } from '../systems/MapManager';
import type { QuestSystem } from '../systems/QuestSystem';

export interface TouchMenuCallbacks {
  onStats: () => void;
  onSkills: () => void;
  onInv: () => void;
  onQuests: () => void;
  onMap: () => void;
  onPet: () => void;
  onChars: () => void;
  onCheats: () => void;
  onToggleAuto: () => void;
  onToggleMute: () => void;
}

const DPAD_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'] as const;

export class TouchControls {
  private readonly el: HTMLElement;
  private readonly mobileHudEl: HTMLElement;
  private readonly input: InputManager;
  private readonly callbacks: TouchMenuCallbacks;
  private readonly activePointers = new Map<number, string>();
  private dpadPointerId: number | null = null;
  private dpadActiveKey: string | null = null;
  private forceVisible = false;
  private syncAccum = 0;

  constructor(
    container: HTMLElement,
    mobileHudEl: HTMLElement,
    input: InputManager,
    callbacks: TouchMenuCallbacks
  ) {
    this.el = container;
    this.mobileHudEl = mobileHudEl;
    this.input = input;
    this.callbacks = callbacks;
    this.renderStaticShell();
    this.bindEvents();
  }

  public toggleForceVisible(): boolean {
    this.forceVisible = !this.forceVisible;
    this.el.classList.toggle('force-show', this.forceVisible);
    this.mobileHudEl.classList.toggle('force-show', this.forceVisible);
    return this.forceVisible;
  }

  public sync(
    player: Player,
    db: GameDatabase,
    mapManager: MapManager,
    quests: QuestSystem,
    audio: AudioSystem,
    dt: number,
    autoEnabled = false
  ): void {
    this.syncAccum += dt;
    if (this.syncAccum < 0.08) return;
    this.syncAccum = 0;

    // 1. Update crisp Native Mobile HUD header
    const hpPct = Math.max(0, Math.min(100, (player.hp / Math.max(1, player.maxHp)) * 100));
    const mpPct = Math.max(0, Math.min(100, (player.mp / Math.max(1, player.maxMp)) * 100));
    const expPct = Math.max(0, Math.min(100, (player.exp / Math.max(1, player.maxExp)) * 100));
    const mapShort = mapManager.currentMapData.name.split(' (')[0];

    const lvEl = this.mobileHudEl.querySelector('#mh-lv');
    const nameEl = this.mobileHudEl.querySelector('#mh-name');
    const mesoEl = this.mobileHudEl.querySelector('#mh-meso');
    const mapEl = this.mobileHudEl.querySelector('#mh-map');
    const hpFill = this.mobileHudEl.querySelector<HTMLElement>('#mh-hp-fill');
    const hpTxt = this.mobileHudEl.querySelector('#mh-hp-txt');
    const mpFill = this.mobileHudEl.querySelector<HTMLElement>('#mh-mp-fill');
    const mpTxt = this.mobileHudEl.querySelector('#mh-mp-txt');
    const expFill = this.mobileHudEl.querySelector<HTMLElement>('#mh-exp-fill');
    const muteBtn = this.mobileHudEl.querySelector('#mh-mute');

    if (lvEl) lvEl.textContent = player.hasActiveCheats ? `⚡Lv.${player.level}` : `Lv.${player.level}`;
    if (nameEl) nameEl.textContent = `${player.name} • ${player.job}`;
    if (mesoEl) mesoEl.textContent = `${player.mesos.toLocaleString()}m`;
    if (mapEl) mapEl.textContent = mapShort;
    if (hpFill) hpFill.style.width = `${hpPct.toFixed(1)}%`;
    if (hpTxt) hpTxt.textContent = `HP ${player.hp}/${player.maxHp}`;
    if (mpFill) mpFill.style.width = `${mpPct.toFixed(1)}%`;
    if (mpTxt) mpTxt.textContent = `MP ${player.mp}/${player.maxMp}`;
    if (expFill) expFill.style.width = `${expPct.toFixed(1)}%`;
    if (muteBtn) muteBtn.textContent = audio.isMuted ? '🔇' : '🔊';

    // 2. Dynamic Skill Labels + Lock + Cooldowns on Touch Pad
    const cls = player.getClassData(db);
    const skillBindings: { key: string; id?: string }[] = [
      { key: 'ShiftLeft', id: cls.skillIds[0] },
      { key: 'KeyA', id: cls.skillIds[1] },
      { key: 'KeyD', id: cls.skillIds[2] },
      { key: 'KeyF', id: cls.skillIds[3] },
      { key: 'KeyV', id: cls.thirdJobSkillId },
      { key: 'KeyG', id: cls.ultimateSkillId },
    ];

    for (const bind of skillBindings) {
      const btn = this.el.querySelector<HTMLElement>(`[data-key="${bind.key}"]`);
      if (!btn || !bind.id) continue;
      const sk = db.skills[bind.id];
      if (!sk) continue;
      const lv = player.getSkillLevel(sk.id);
      const reqLv = sk.minLevelRequired ?? 1;
      const unlocked = lv > 0 && player.level >= reqLv;
      const cdMs = player.getSkillCooldownRemaining(sk.id);
      const shortName = sk.name.split(' ')[0].slice(0, 7);

      btn.classList.toggle('locked', !unlocked);
      btn.classList.toggle('on-cd', cdMs > 0);
      btn.innerHTML = !unlocked
        ? `<span class="t-sk-name">${shortName}</span><span class="t-sk-sub">${player.level < reqLv ? `Lv.${reqLv}` : 'LOCK'}</span>`
        : cdMs > 0
          ? `<span class="t-sk-name">${shortName}</span><span class="t-sk-sub">${(cdMs / 1000).toFixed(1)}s</span>`
          : `<span class="t-sk-name">${shortName}</span><span class="t-sk-sub">Lv.${lv}</span>`;
    }

    // 3. Live Notification Badges on Menu Pills (AP / SP / Job Adv / Quest Ready)
    const statsBtn = this.el.querySelector('[data-menu="stats"]');
    if (statsBtn) {
      statsBtn.innerHTML =
        player.ap > 0 ? `Stats <span class="t-badge">+${player.ap}</span>` : 'Stats';
    }
    const skillBtn = this.el.querySelector('[data-menu="skills"]');
    if (skillBtn) {
      const adv = player.canAdvanceJob(db);
      if (adv) {
        skillBtn.innerHTML = `Skill <span class="t-badge adv">ADV!</span>`;
      } else if (player.sp > 0) {
        skillBtn.innerHTML = `Skill <span class="t-badge">+${player.sp}</span>`;
      } else {
        skillBtn.textContent = 'Skill';
      }
    }
    const questBtn = this.el.querySelector('[data-menu="quests"]');
    if (questBtn) {
      const readyCount = quests.getTrackedQuests(player).filter((q) => q.status === 'ready').length;
      questBtn.innerHTML =
        readyCount > 0 ? `Quest <span class="t-badge adv">!</span>` : 'Quest';
    }
    const autoBtn = this.el.querySelector('[data-menu="auto"]');
    if (autoBtn) {
      autoBtn.classList.toggle('active', autoEnabled);
      autoBtn.textContent = autoEnabled ? '🤖ON' : '🤖AUTO';
    }

    // 4. Contextual Buttons: Revive (only when dead), Talk/Portal glow, Potion counts
    const reviveBtn = this.el.querySelector<HTMLElement>('[data-key="KeyR"]');
    if (reviveBtn) {
      reviveBtn.classList.toggle('hidden', player.isAlive);
    }

    const talkBtn = this.el.querySelector<HTMLElement>('[data-key="KeyE"]');
    if (talkBtn) {
      const nearChest = mapManager.findNearbyChest(player.body.x, player.body.y);
      const nearNpc = mapManager.findNearbyNpc(player.body.x, player.body.y);
      const nearPortal = mapManager.footholdMap.findOverlappingPortal(player.body.x, player.body.y);
      talkBtn.classList.toggle('glow', Boolean(nearChest || nearNpc || nearPortal));
      talkBtn.textContent = nearChest ? 'Open!' : nearNpc ? 'Talk!' : nearPortal ? 'Warp ↑' : 'Talk/↑';
    }

    const hpPotCount =
      player.getItemCount('red_potion') +
      player.getItemCount('orange_potion') +
      player.getItemCount('white_potion') +
      player.getItemCount('power_elixir');
    const mpPotCount =
      player.getItemCount('blue_potion') +
      player.getItemCount('mana_elixir') +
      player.getItemCount('power_elixir');
    const hpBtn = this.el.querySelector('[data-key="Digit1"]');
    const mpBtn = this.el.querySelector('[data-key="Digit2"]');
    if (hpBtn) hpBtn.textContent = `HP (${hpPotCount})`;
    if (mpBtn) mpBtn.textContent = `MP (${mpPotCount})`;
  }

  private renderStaticShell(): void {
    this.mobileHudEl.innerHTML = `
      <div class="mh-top-row">
        <span id="mh-lv" class="mh-lv">Lv.1</span>
        <span id="mh-name" class="mh-name">MapleHero</span>
        <span id="mh-meso" class="mh-meso">0m</span>
        <span id="mh-map" class="mh-map">Henesys</span>
        <button id="mh-mute" class="mh-icon-btn" type="button" aria-label="Mute">🔊</button>
        <button id="mh-fs" class="mh-icon-btn" type="button" aria-label="Fullscreen">⛶</button>
      </div>
      <div class="mh-bars">
        <div class="mh-bar hp"><div id="mh-hp-fill" class="mh-fill"></div><span id="mh-hp-txt">HP</span></div>
        <div class="mh-bar mp"><div id="mh-mp-fill" class="mh-fill"></div><span id="mh-mp-txt">MP</span></div>
      </div>
      <div class="mh-exp-track"><div id="mh-exp-fill" class="mh-exp-fill"></div></div>
    `;

    this.el.innerHTML = `
      <div class="touch-top-menus">
        <button class="t-menu-btn" data-menu="stats">Stats</button>
        <button class="t-menu-btn" data-menu="skills">Skill</button>
        <button class="t-menu-btn" data-menu="inv">Equip</button>
        <button class="t-menu-btn" data-menu="quests">Quest</button>
        <button class="t-menu-btn" data-menu="map">Map</button>
        <button class="t-menu-btn" data-menu="pet">Pet</button>
        <button class="t-menu-btn" data-menu="chars">Char</button>
        <button class="t-menu-btn auto" data-menu="auto">🤖AUTO</button>
        <button class="t-menu-btn gm" data-menu="cheats">⚡GM</button>
      </div>

      <div class="touch-bottom-row">
        <!-- Left: Smooth Swipe 4-Way D-Pad -->
        <div class="touch-dpad" id="touch-dpad">
          <button class="t-btn d-up" data-dpad="ArrowUp" aria-label="Up">▲</button>
          <button class="t-btn d-left" data-dpad="ArrowLeft" aria-label="Left">◀</button>
          <button class="t-btn d-right" data-dpad="ArrowRight" aria-label="Right">▶</button>
          <button class="t-btn d-down" data-dpad="ArrowDown" aria-label="Down">▼</button>
        </div>

        <!-- Center Quick Util -->
        <div class="touch-util-row">
          <button class="t-btn util" data-key="KeyE">Talk/↑</button>
          <button class="t-btn util" data-key="KeyZ">Loot</button>
          <button class="t-btn util hp" data-key="Digit1">HP</button>
          <button class="t-btn util mp" data-key="Digit2">MP</button>
          <button class="t-btn util revive hidden" data-key="KeyR">REVIVE!</button>
        </div>

        <!-- Right: Jump, Attack & Dynamic Class Skills -->
        <div class="touch-actions">
          <div class="touch-skill-arc">
            <button class="t-btn skill" data-key="ShiftLeft">Shift</button>
            <button class="t-btn skill" data-key="KeyA">A</button>
            <button class="t-btn skill" data-key="KeyD">D</button>
            <button class="t-btn skill" data-key="KeyF">F</button>
            <button class="t-btn skill tier3" data-key="KeyV">V</button>
            <button class="t-btn skill ult" data-key="KeyG">G</button>
          </div>
          <div class="touch-primary-row">
            <button class="t-btn jump" data-key="Space">JUMP</button>
            <button class="t-btn atk" data-key="ControlLeft">ATK</button>
          </div>
        </div>
      </div>
    `;
  }

  private setDpadDirection(nextKey: string | null): void {
    if (this.dpadActiveKey === nextKey) return;
    for (const k of DPAD_KEYS) {
      const active = k === nextKey;
      this.input.setVirtualKey(k, active);
      this.el.querySelector(`[data-dpad="${k}"]`)?.classList.toggle('pressed', active);
    }
    this.dpadActiveKey = nextKey;
  }

  private resolveDpadKeyFromPoint(clientX: number, clientY: number): string | null {
    const pad = this.el.querySelector<HTMLElement>('#touch-dpad');
    if (!pad) return null;
    const rect = pad.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    if (Math.hypot(dx, dy) < 8) return null;
    if (Math.abs(dx) > Math.abs(dy)) {
      return dx > 0 ? 'ArrowRight' : 'ArrowLeft';
    }
    return dy > 0 ? 'ArrowDown' : 'ArrowUp';
  }

  private bindEvents(): void {
    this.mobileHudEl.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (target.id === 'mh-mute') {
        this.callbacks.onToggleMute();
      } else if (target.id === 'mh-lv') {
        this.callbacks.onCheats();
      } else if (target.id === 'mh-fs') {
        if (!document.fullscreenElement) {
          void document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
          void document.exitFullscreen?.().catch(() => {});
        }
      }
    });

    const dpad = this.el.querySelector<HTMLElement>('#touch-dpad');
    if (dpad) {
      dpad.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.dpadPointerId = e.pointerId;
        const directBtn = (e.target as HTMLElement).closest<HTMLElement>('[data-dpad]');
        const directKey = directBtn?.dataset.dpad ?? null;
        this.setDpadDirection(directKey ?? this.resolveDpadKeyFromPoint(e.clientX, e.clientY));
        try {
          dpad.setPointerCapture(e.pointerId);
        } catch {
          // Ignore if browser rejects capture on child button
        }
      });
      dpad.addEventListener('pointermove', (e) => {
        if (this.dpadPointerId !== e.pointerId) return;
        e.preventDefault();
        this.setDpadDirection(this.resolveDpadKeyFromPoint(e.clientX, e.clientY));
      });
      const endDpad = (e: PointerEvent): void => {
        if (this.dpadPointerId !== e.pointerId) return;
        this.dpadPointerId = null;
        this.setDpadDirection(null);
      };
      dpad.addEventListener('pointerup', endDpad);
      dpad.addEventListener('pointercancel', endDpad);
      dpad.addEventListener('lostpointercapture', endDpad);
    }

    this.el.addEventListener('pointerdown', (e) => {
      const menuBtn = (e.target as HTMLElement).closest<HTMLElement>('[data-menu]');
      if (menuBtn) {
        e.preventDefault();
        const m = menuBtn.dataset.menu;
        if (m === 'stats') this.callbacks.onStats();
        else if (m === 'skills') this.callbacks.onSkills();
        else if (m === 'inv') this.callbacks.onInv();
        else if (m === 'quests') this.callbacks.onQuests();
        else if (m === 'map') this.callbacks.onMap();
        else if (m === 'pet') this.callbacks.onPet();
        else if (m === 'chars') this.callbacks.onChars();
        else if (m === 'auto') this.callbacks.onToggleAuto();
        else if (m === 'cheats') this.callbacks.onCheats();
        return;
      }

      const keyBtn = (e.target as HTMLElement).closest<HTMLElement>('[data-key]');
      if (!keyBtn) return;
      e.preventDefault();
      const code = keyBtn.dataset.key!;
      keyBtn.classList.add('pressed');
      keyBtn.setPointerCapture(e.pointerId);
      this.activePointers.set(e.pointerId, code);
      this.input.setVirtualKey(code, true);
      // Contextual Talk/Warp also triggers ArrowUp so Portal warp works on 1 tap!
      if (code === 'KeyE') {
        this.input.setVirtualKey('ArrowUp', true);
      }
    });

    const releasePointer = (e: PointerEvent): void => {
      const code = this.activePointers.get(e.pointerId);
      if (!code) return;
      this.activePointers.delete(e.pointerId);
      let stillHeld = false;
      for (const c of this.activePointers.values()) {
        if (c === code) stillHeld = true;
      }
      if (!stillHeld) {
        this.input.setVirtualKey(code, false);
        if (code === 'KeyE') {
          this.input.setVirtualKey('ArrowUp', false);
        }
        this.el.querySelectorAll(`[data-key="${code}"]`).forEach((b) => b.classList.remove('pressed'));
      }
    };

    this.el.addEventListener('pointerup', releasePointer);
    this.el.addEventListener('pointercancel', releasePointer);
  }
}
