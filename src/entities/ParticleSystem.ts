export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  age: number;
  duration: number;
  gravity: number;
  kind: 'dot' | 'ring';
  maxRadius?: number;
}

export class ParticleSystem {
  public readonly items: Particle[] = [];

  public spawnHitSparks(x: number, y: number, color: string, isCrit: boolean): void {
    const count = isCrit ? 14 : 7;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (isCrit ? 110 : 75) + Math.random() * (isCrit ? 160 : 95);
      this.items.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        size: isCrit ? 4 + Math.random() * 3 : 2.5 + Math.random() * 2.5,
        color: isCrit && i % 2 === 0 ? '#fde047' : color,
        age: 0,
        duration: 0.28 + Math.random() * 0.2,
        gravity: 480,
        kind: 'dot',
      });
    }
  }

  public spawnMobDeath(x: number, y: number, color: string, isBoss = false): void {
    const count = isBoss ? 28 : 12;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 55 + Math.random() * (isBoss ? 210 : 120);
      this.items.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 70,
        size: (isBoss ? 6 : 4) + Math.random() * 4,
        color: i % 3 === 0 ? '#ffffff' : color,
        age: 0,
        duration: 0.45 + Math.random() * 0.3,
        gravity: 340,
        kind: 'dot',
      });
    }
  }

  public spawnShockwave(x: number, y: number, maxRadius: number, color = '#fb923c'): void {
    this.items.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: 6,
      color,
      age: 0,
      duration: 0.45,
      gravity: 0,
      kind: 'ring',
      maxRadius,
    });
  }

  public spawnLevelUp(x: number, y: number): void {
    for (let i = 0; i < 24; i++) {
      const angle = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.4;
      const speed = 90 + Math.random() * 190;
      this.items.push({
        x: x + (Math.random() - 0.5) * 32,
        y: y - 10,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 3 + Math.random() * 3.5,
        color: i % 2 === 0 ? '#fde047' : '#ffffff',
        age: 0,
        duration: 0.7 + Math.random() * 0.45,
        gravity: 160,
        kind: 'dot',
      });
    }
  }

  public spawnBuffAura(x: number, y: number, color: string): void {
    this.spawnShockwave(x, y - 24, 58, color);
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      this.items.push({
        x: x + Math.cos(angle) * 20,
        y: y - 24 + Math.sin(angle) * 20,
        vx: Math.cos(angle) * 40,
        vy: -70 - Math.random() * 40,
        size: 3.5,
        color,
        age: 0,
        duration: 0.5,
        gravity: 0,
        kind: 'dot',
      });
    }
  }

  public update(dt: number): void {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      p.age += dt;
      if (p.age >= p.duration) {
        this.items.splice(i, 1);
        continue;
      }
      if (p.kind === 'dot') {
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }
  }

  public clear(): void {
    this.items.length = 0;
  }
}
