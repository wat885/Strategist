export class Camera {
  public x = 0;
  public y = 0;
  public shakeOffsetX = 0;
  public shakeOffsetY = 0;
  public readonly viewportWidth: number;
  public readonly viewportHeight: number;

  private shakeTimer = 0;
  private shakeDuration = 0.001;
  private shakeIntensity = 0;

  constructor(viewportWidth: number, viewportHeight: number) {
    this.viewportWidth = viewportWidth;
    this.viewportHeight = viewportHeight;
  }

  public shake(intensity: number, duration = 0.16): void {
    if (intensity >= this.shakeIntensity || this.shakeTimer <= 0) {
      this.shakeIntensity = intensity;
      this.shakeDuration = Math.max(0.01, duration);
      this.shakeTimer = duration;
    }
  }

  public snapTo(targetX: number, targetY: number, mapWidth: number, mapHeight: number): void {
    this.x = this.clamp(targetX - this.viewportWidth / 2, 0, Math.max(0, mapWidth - this.viewportWidth));
    this.y = this.clamp(targetY - this.viewportHeight / 2 - 30, 0, Math.max(0, mapHeight - this.viewportHeight));
  }

  public follow(targetX: number, targetY: number, mapWidth: number, mapHeight: number, dt: number): void {
    const desiredX = this.clamp(
      targetX - this.viewportWidth / 2,
      0,
      Math.max(0, mapWidth - this.viewportWidth)
    );
    const desiredY = this.clamp(
      targetY - this.viewportHeight / 2 - 35,
      0,
      Math.max(0, mapHeight - this.viewportHeight)
    );

    const smooth = 1 - Math.exp(-8.5 * dt);
    this.x += (desiredX - this.x) * smooth;
    this.y += (desiredY - this.y) * smooth;

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      const decay = this.shakeTimer / this.shakeDuration;
      const mag = this.shakeIntensity * decay;
      this.shakeOffsetX = (Math.random() * 2 - 1) * mag;
      this.shakeOffsetY = (Math.random() * 2 - 1) * mag;
    } else {
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
    }
  }

  private clamp(val: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, val));
  }
}
