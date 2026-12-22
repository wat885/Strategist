import type { InputManager } from '../engine/InputManager';

export interface TouchMenuCallbacks {
  onStats: () => void;
  onSkills: () => void;
  onInv: () => void;
  onQuests: () => void;
  onMap: () => void;
  onPet: () => void;
  onChars: () => void;
}

export class TouchControls {
  private readonly el: HTMLElement;
  private readonly input: InputManager;
  private readonly callbacks: TouchMenuCallbacks;
  private readonly activePointers = new Map<number, string>();
  private forceVisible = false;

  constructor(container: HTMLElement, input: InputManager, callbacks: TouchMenuCallbacks) {
    this.el = container;
    this.input = input;
    this.callbacks = callbacks;
    this.render();
    this.bindEvents();
  }

  public toggleForceVisible(): boolean {
    this.forceVisible = !this.forceVisible;
    this.el.classList.toggle('force-show', this.forceVisible);
    return this.forceVisible;
  }

  private render(): void {
    this.el.innerHTML = `
      <div class="touch-top-menus">
        <button class="t-menu-btn" data-menu="stats">Stats</button>
        <button class="t-menu-btn" data-menu="skills">Skill</button>
        <button class="t-menu-btn" data-menu="inv">Equip</button>
        <button class="t-menu-btn" data-menu="quests">Quest</button>
        <button class="t-menu-btn" data-menu="map">Map</button>
        <button class="t-menu-btn" data-menu="pet">Pet</button>
        <button class="t-menu-btn" data-menu="chars">Char</button>
      </div>

      <div class="touch-bottom-row">
        <!-- Left: Classic 4-Way D-Pad -->
        <div class="touch-dpad">
          <button class="t-btn d-up" data-key="ArrowUp" aria-label="Up">▲</button>
          <button class="t-btn d-left" data-key="ArrowLeft" aria-label="Left">◀</button>
          <button class="t-btn d-right" data-key="ArrowRight" aria-label="Right">▶</button>
          <button class="t-btn d-down" data-key="ArrowDown" aria-label="Down">▼</button>
        </div>

        <!-- Center-Bottom Quick Util -->
        <div class="touch-util-row">
          <button class="t-btn util" data-key="KeyE">Talk/↑</button>
          <button class="t-btn util" data-key="KeyZ">Loot</button>
          <button class="t-btn util hp" data-key="Digit1">HP</button>
          <button class="t-btn util mp" data-key="Digit2">MP</button>
          <button class="t-btn util" data-key="KeyR">Revive</button>
        </div>

        <!-- Right: Jump, Attack & Skills Cluster -->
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

  private bindEvents(): void {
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
    });

    const releasePointer = (e: PointerEvent): void => {
      const code = this.activePointers.get(e.pointerId);
      if (!code) return;
      this.activePointers.delete(e.pointerId);
      // Only release key if no other finger is holding the same key
      let stillHeld = false;
      for (const c of this.activePointers.values()) {
        if (c === code) stillHeld = true;
      }
      if (!stillHeld) {
        this.input.setVirtualKey(code, false);
        this.el.querySelectorAll(`[data-key="${code}"]`).forEach((b) => b.classList.remove('pressed'));
      }
    };

    this.el.addEventListener('pointerup', releasePointer);
    this.el.addEventListener('pointercancel', releasePointer);
  }
}
