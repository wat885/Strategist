const PREVENT_DEFAULT_CODES = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Space',
  'AltLeft',
  'AltRight',
  'F1',
]);

export class InputManager {
  private readonly held = new Set<string>();
  private readonly pressedThisFrame = new Set<string>();
  private readonly releasedThisFrame = new Set<string>();

  constructor() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (PREVENT_DEFAULT_CODES.has(e.code)) {
      e.preventDefault();
    }
    if (!this.held.has(e.code)) {
      this.pressedThisFrame.add(e.code);
    }
    this.held.add(e.code);
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    if (this.held.has(e.code)) {
      this.releasedThisFrame.add(e.code);
    }
    this.held.delete(e.code);
  };

  private readonly onBlur = (): void => {
    this.held.clear();
    this.pressedThisFrame.clear();
    this.releasedThisFrame.clear();
  };

  public setVirtualKey(code: string, down: boolean): void {
    if (down) {
      if (!this.held.has(code)) {
        this.pressedThisFrame.add(code);
      }
      this.held.add(code);
    } else {
      if (this.held.has(code)) {
        this.releasedThisFrame.add(code);
      }
      this.held.delete(code);
    }
  }

  public isDown(...codes: string[]): boolean {
    for (const c of codes) {
      if (this.held.has(c)) return true;
    }
    return false;
  }

  public wasPressed(...codes: string[]): boolean {
    for (const c of codes) {
      if (this.pressedThisFrame.has(c)) return true;
    }
    return false;
  }

  public wasReleased(...codes: string[]): boolean {
    for (const c of codes) {
      if (this.releasedThisFrame.has(c)) return true;
    }
    return false;
  }

  public endFrame(): void {
    this.pressedThisFrame.clear();
    this.releasedThisFrame.clear();
  }

  public destroy(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }
}
