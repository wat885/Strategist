export class Camera {
  public x = 0;
  public y = 0;
  public readonly viewportWidth: number;
  public readonly viewportHeight: number;

  constructor(viewportWidth: number, viewportHeight: number) {
    this.viewportWidth = viewportWidth;
    this.viewportHeight = viewportHeight;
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
  }

  private clamp(val: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, val));
  }
}
