export type FloatingTextStyle =
  | 'damage'
  | 'crit'
  | 'player_hit'
  | 'heal_hp'
  | 'heal_mp'
  | 'exp'
  | 'level_up'
  | 'pickup';

export interface FloatingTextItem {
  x: number;
  y: number;
  vy: number;
  text: string;
  style: FloatingTextStyle;
  age: number;
  duration: number;
}

export class FloatingTextManager {
  public readonly items: FloatingTextItem[] = [];

  public spawn(
    x: number,
    y: number,
    text: string,
    style: FloatingTextStyle,
    duration = 0.9
  ): void {
    const vy = style === 'level_up' ? -45 : style === 'pickup' ? -38 : -64;
    this.items.push({
      x,
      y,
      vy,
      text,
      style,
      age: 0,
      duration,
    });
  }

  public update(dt: number): void {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      item.age += dt;
      item.y += item.vy * dt;
      item.vy *= Math.pow(0.25, dt);
      if (item.age >= item.duration) {
        this.items.splice(i, 1);
      }
    }
  }

  public clear(): void {
    this.items.length = 0;
  }
}
