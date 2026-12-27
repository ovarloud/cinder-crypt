import type { GameEventType } from '../game/types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;

  constructor(initialMuted = false) {
    this.muted = initialMuted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public unlock(): void {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (!this.noiseBuffer && this.ctx) {
        const len = this.ctx.sampleRate * 0.4;
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        this.noiseBuffer = buf;
      }
    } catch {
      // Ignore audio init errors in restricted browsers
    }
  }

  public play(event: GameEventType): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    switch (event) {
      case 'swing':
        this.playNoiseSweep(now, 0.09, 1400, 380, 0.08);
        break;
      case 'bow_shoot':
        this.playTone(now, 'triangle', 520, 180, 0.08, 0.11);
        this.playNoiseSweep(now, 0.07, 2600, 900, 0.06);
        break;
      case 'hit':
        this.playTone(now, 'triangle', 150, 55, 0.09, 0.14);
        this.playNoiseSweep(now, 0.05, 900, 220, 0.06);
        break;
      case 'crit':
        this.playTone(now, 'triangle', 220, 65, 0.14, 0.18);
        this.playTone(now + 0.015, 'square', 660, 880, 0.12, 0.06);
        break;
      case 'block':
        this.playTone(now, 'square', 420, 190, 0.1, 0.09);
        this.playTone(now + 0.01, 'triangle', 980, 620, 0.11, 0.09);
        break;
      case 'skill':
        this.playNoiseSweep(now, 0.34, 650, 120, 0.16);
        this.playTone(now, 'sawtooth', 140, 42, 0.32, 0.15);
        this.playTone(now + 0.05, 'triangle', 320, 110, 0.24, 0.08);
        break;
      case 'dash':
        this.playNoiseSweep(now, 0.12, 2200, 600, 0.09);
        break;
      case 'potion':
        this.playTone(now, 'sine', 340, 620, 0.14, 0.1);
        this.playTone(now + 0.08, 'sine', 520, 840, 0.16, 0.08);
        break;
      case 'gold':
        this.playTone(now, 'sine', 920, 1180, 0.07, 0.07);
        this.playTone(now + 0.055, 'sine', 1240, 1520, 0.09, 0.06);
        break;
      case 'essence':
        this.playTone(now, 'sine', 660, 990, 0.12, 0.08);
        this.playTone(now + 0.06, 'triangle', 1320, 1760, 0.14, 0.06);
        break;
      case 'enchant': {
        const notes = [440, 554.37, 659.25, 880, 1108.73];
        notes.forEach((f, idx) => {
          this.playTone(now + idx * 0.055, 'sine', f, f * 1.03, 0.28, 0.085);
        });
        break;
      }
      case 'loot_drop':
        this.playTone(now, 'triangle', 680, 460, 0.08, 0.07);
        this.playTone(now + 0.06, 'triangle', 860, 720, 0.09, 0.06);
        break;
      case 'legendary_drop':
        this.playTone(now, 'triangle', 220, 220, 0.55, 0.1);
        this.playTone(now + 0.04, 'triangle', 330, 330, 0.55, 0.08);
        this.playTone(now + 0.09, 'sine', 523.25, 523.25, 0.65, 0.09);
        this.playTone(now + 0.16, 'sine', 783.99, 783.99, 0.72, 0.08);
        break;
      case 'pickup':
        this.playTone(now, 'sine', 440, 660, 0.08, 0.08);
        break;
      case 'chest_open':
        this.playTone(now, 'sawtooth', 140, 95, 0.14, 0.06);
        this.playTone(now + 0.08, 'triangle', 440, 660, 0.18, 0.09);
        this.playTone(now + 0.16, 'sine', 660, 880, 0.22, 0.07);
        break;
      case 'level_up': {
        const notes = [330, 440, 554.37, 659.25, 880];
        notes.forEach((freq, idx) => {
          this.playTone(now + idx * 0.075, 'triangle', freq, freq * 1.02, 0.24, 0.09);
        });
        break;
      }
      case 'elite_death':
        this.playNoiseSweep(now, 0.24, 620, 90, 0.14);
        this.playTone(now, 'triangle', 293.66, 440, 0.26, 0.09);
        break;
      case 'enemy_death':
        this.playNoiseSweep(now, 0.16, 480, 90, 0.1);
        this.playTone(now, 'sawtooth', 130, 48, 0.18, 0.08);
        break;
      case 'player_hurt':
        this.playTone(now, 'sawtooth', 180, 70, 0.16, 0.14);
        this.playNoiseSweep(now, 0.09, 500, 120, 0.09);
        break;
      case 'boss_roar':
        this.playTone(now, 'sawtooth', 110, 48, 0.45, 0.14);
        this.playNoiseSweep(now, 0.4, 380, 80, 0.14);
        break;
      case 'boss_slam':
        this.playNoiseSweep(now, 0.28, 320, 60, 0.2);
        this.playTone(now, 'sawtooth', 95, 32, 0.34, 0.2);
        break;
      case 'floor_descend':
        this.playTone(now, 'triangle', 260, 140, 0.32, 0.09);
        this.playTone(now + 0.12, 'sine', 392, 523.25, 0.35, 0.07);
        break;
      case 'victory': {
        const chord = [293.66, 369.99, 440, 587.33];
        chord.forEach((freq, idx) => {
          this.playTone(now + idx * 0.12, 'triangle', freq, freq, 0.65, 0.09);
        });
        break;
      }
      case 'defeat':
        this.playTone(now, 'sawtooth', 196, 146.8, 0.45, 0.1);
        this.playTone(now + 0.22, 'sawtooth', 146.8, 82.4, 0.75, 0.11);
        break;
      default:
        break;
    }
  }

  private playTone(
    startTime: number,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    duration: number,
    volume: number
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playNoiseSweep(
    startTime: number,
    duration: number,
    startFreq: number,
    endFreq: number,
    volume: number
  ): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(startFreq, startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);
    filter.Q.value = 1.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }
}
