export class GameLoop {
  private readonly fixedDt = 1 / 60;
  private accumulator = 0;
  private lastTimestamp = 0;
  private rafId = 0;
  private running = false;

  private readonly onUpdate: (dt: number) => void;
  private readonly onRender: () => void;

  constructor(onUpdate: (dt: number) => void, onRender: () => void) {
    this.onUpdate = onUpdate;
    this.onRender = onRender;
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  public stop(): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
  }

  private readonly tick = (timestamp: number): void => {
    if (!this.running) return;

    const frameTime = Math.min((timestamp - this.lastTimestamp) / 1000, 0.1);
    this.lastTimestamp = timestamp;
    this.accumulator += frameTime;

    while (this.accumulator >= this.fixedDt) {
      this.onUpdate(this.fixedDt);
      this.accumulator -= this.fixedDt;
    }

    this.onRender();
    this.rafId = requestAnimationFrame(this.tick);
  };
}
