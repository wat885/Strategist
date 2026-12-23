import type { MapTheme } from '../engine/types';

type SfxName =
  | 'swing'
  | 'power_strike'
  | 'slash_blast'
  | 'dash'
  | 'buff'
  | 'hit'
  | 'crit'
  | 'mob_die'
  | 'player_hit'
  | 'pickup'
  | 'potion'
  | 'level_up'
  | 'portal'
  | 'quest'
  | 'buy'
  | 'boss_slam';

const BGM_THEMES: Record<MapTheme, { tempoMs: number; notes: number[] }> = {
  henesys_town: {
    tempoMs: 360,
    notes: [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.0, 698.46, 523.25, 659.25, 783.99, 1046.5, 783.99, 659.25, 587.33, 0],
  },
  henesys_field: {
    tempoMs: 300,
    notes: [523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 392.0, 440.0, 523.25, 659.25, 587.33, 523.25, 0, 392.0, 493.88],
  },
  ellinia_forest: {
    tempoMs: 380,
    notes: [329.63, 392.0, 493.88, 659.25, 587.33, 493.88, 392.0, 329.63, 293.66, 392.0, 440.0, 587.33, 493.88, 392.0, 329.63, 0],
  },
  mushmom_sanctuary: {
    tempoMs: 220,
    notes: [220.0, 261.63, 293.66, 329.63, 293.66, 261.63, 220.0, 196.0, 220.0, 329.63, 311.13, 293.66, 261.63, 246.94, 220.0, 164.81],
  },
  sleepywood_dungeon: {
    tempoMs: 340,
    notes: [246.94, 293.66, 329.63, 369.99, 329.63, 293.66, 246.94, 220.0, 246.94, 329.63, 392.0, 369.99, 329.63, 293.66, 246.94, 0],
  },
  cursed_sanctuary: {
    tempoMs: 195,
    notes: [196.0, 233.08, 261.63, 293.66, 261.63, 233.08, 196.0, 174.61, 196.0, 293.66, 277.18, 261.63, 233.08, 220.0, 196.0, 146.83],
  },
  lith_coast: {
    tempoMs: 320,
    notes: [523.25, 659.25, 783.99, 880.0, 783.99, 659.25, 587.33, 659.25, 523.25, 0, 587.33, 659.25, 783.99, 659.25, 523.25, 0],
  },
  kerning_urban: {
    tempoMs: 260,
    notes: [261.63, 311.13, 349.23, 392.0, 349.23, 311.13, 261.63, 0, 233.08, 261.63, 311.13, 392.0, 466.16, 392.0, 311.13, 0],
  },
  kerning_swamp: {
    tempoMs: 310,
    notes: [220.0, 261.63, 329.63, 293.66, 261.63, 220.0, 196.0, 220.0, 261.63, 329.63, 349.23, 329.63, 261.63, 220.0, 196.0, 0],
  },
  perion_canyon: {
    tempoMs: 280,
    notes: [293.66, 349.23, 440.0, 440.0, 392.0, 349.23, 329.63, 293.66, 293.66, 440.0, 523.25, 440.0, 392.0, 349.23, 293.66, 0],
  },
  nautilus_port: {
    tempoMs: 300,
    notes: [392.0, 493.88, 587.33, 783.99, 659.25, 587.33, 493.88, 392.0, 440.0, 523.25, 659.25, 587.33, 493.88, 392.0, 0, 0],
  },
  florina_beach: {
    tempoMs: 270,
    notes: [587.33, 659.25, 783.99, 880.0, 1046.5, 880.0, 783.99, 659.25, 587.33, 783.99, 880.0, 783.99, 659.25, 587.33, 523.25, 0],
  },
  orbis_sky: {
    tempoMs: 360,
    notes: [523.25, 659.25, 783.99, 987.77, 1046.5, 987.77, 783.99, 659.25, 587.33, 698.46, 880.0, 1046.5, 880.0, 698.46, 587.33, 0],
  },
  el_nath_snow: {
    tempoMs: 390,
    notes: [440.0, 523.25, 659.25, 587.33, 523.25, 493.88, 440.0, 392.0, 440.0, 523.25, 659.25, 783.99, 659.25, 523.25, 440.0, 0],
  },
  dead_mine: {
    tempoMs: 250,
    notes: [196.0, 220.0, 233.08, 293.66, 233.08, 220.0, 196.0, 174.61, 196.0, 261.63, 293.66, 311.13, 293.66, 233.08, 196.0, 0],
  },
  zakum_altar: {
    tempoMs: 185,
    notes: [164.81, 196.0, 220.0, 246.94, 293.66, 246.94, 220.0, 196.0, 164.81, 246.94, 293.66, 329.63, 311.13, 293.66, 246.94, 164.81],
  },
};

export class AudioSystem {
  private ctx: AudioContext | null = null;
  private muted = false;
  private currentTheme: MapTheme = 'henesys_field';
  private bgmStep = 0;
  private bgmTimer: number | null = null;

  public get isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.startBgmLoop();
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  public setTheme(theme: MapTheme): void {
    if (this.currentTheme === theme) return;
    this.currentTheme = theme;
    this.bgmStep = 0;
    if (this.bgmTimer !== null) {
      this.startBgmLoop();
    }
  }

  public play(name: SfxName): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    switch (name) {
      case 'swing':
        this.tone(360, 150, 0.09, 'triangle', 0.11, now);
        break;
      case 'power_strike':
        this.tone(240, 540, 0.12, 'sawtooth', 0.12, now);
        this.tone(540, 180, 0.14, 'square', 0.09, now + 0.07);
        break;
      case 'slash_blast':
        this.tone(420, 140, 0.18, 'sawtooth', 0.13, now);
        this.tone(620, 220, 0.16, 'triangle', 0.1, now + 0.05);
        break;
      case 'dash':
        this.tone(280, 760, 0.12, 'sine', 0.11, now);
        break;
      case 'buff':
        this.tone(440, 660, 0.12, 'sine', 0.11, now);
        this.tone(660, 880, 0.18, 'triangle', 0.11, now + 0.1);
        break;
      case 'hit':
        this.tone(180, 70, 0.08, 'square', 0.12, now);
        break;
      case 'crit':
        this.tone(520, 140, 0.1, 'sawtooth', 0.14, now);
        this.tone(880, 1180, 0.09, 'triangle', 0.1, now + 0.03);
        break;
      case 'mob_die':
        this.tone(320, 90, 0.16, 'triangle', 0.11, now);
        break;
      case 'player_hit':
        this.tone(150, 65, 0.14, 'sawtooth', 0.14, now);
        break;
      case 'pickup':
        this.tone(660, 990, 0.09, 'sine', 0.1, now);
        break;
      case 'potion':
        this.tone(520, 780, 0.1, 'sine', 0.1, now);
        this.tone(780, 1040, 0.1, 'sine', 0.08, now + 0.08);
        break;
      case 'level_up':
        this.tone(523.25, 523.25, 0.1, 'triangle', 0.13, now);
        this.tone(659.25, 659.25, 0.1, 'triangle', 0.13, now + 0.1);
        this.tone(783.99, 783.99, 0.12, 'triangle', 0.13, now + 0.2);
        this.tone(1046.5, 1046.5, 0.3, 'triangle', 0.15, now + 0.32);
        break;
      case 'portal':
        this.tone(320, 960, 0.22, 'sine', 0.11, now);
        break;
      case 'quest':
        this.tone(587.33, 880, 0.12, 'triangle', 0.12, now);
        this.tone(880, 1174.66, 0.2, 'triangle', 0.12, now + 0.11);
        break;
      case 'buy':
        this.tone(740, 987, 0.08, 'sine', 0.1, now);
        break;
      case 'boss_slam':
        this.tone(110, 38, 0.28, 'sawtooth', 0.18, now);
        break;
    }
  }

  private startBgmLoop(): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
    }
    const cfg = BGM_THEMES[this.currentTheme];
    this.bgmTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const freq = cfg.notes[this.bgmStep % cfg.notes.length];
      this.bgmStep++;
      if (freq > 0) {
        this.tone(freq, freq, cfg.tempoMs / 1200, 'sine', 0.032, this.ctx.currentTime);
      }
    }, cfg.tempoMs);
  }

  private tone(
    startFreq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    startTime: number
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }

    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }
}
