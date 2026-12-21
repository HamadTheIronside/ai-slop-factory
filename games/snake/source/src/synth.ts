// Tiny retro beep synth built on Web Audio. No audio files, no dependencies.
// The AudioContext is created lazily on the first user gesture so autoplay
// policies never block or break the game.

type ToneShape = OscillatorType;

export class Synth {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private muted: boolean;

  constructor(muted = false) {
    this.muted = muted;
  }

  unlock(): void {
    if (!this.ctx) {
      const w = window as unknown as {
        AudioContext?: typeof AudioContext;
        webkitAudioContext?: typeof AudioContext;
      };
      const Ctor = w.AudioContext ?? w.webkitAudioContext;
      if (!Ctor) return;
      try {
        this.ctx = new Ctor();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.16;
        this.master.connect(this.ctx.destination);
      } catch {
        this.ctx = null;
        this.master = null;
        return;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.master) {
      try {
        this.master.gain.setTargetAtTime(muted ? 0 : 0.16, this.ctx.currentTime, 0.012);
      } catch {
        this.master.gain.value = muted ? 0 : 0.16;
      }
    }
  }

  get isMuted(): boolean {
    return this.muted;
  }

  private tone(
    freq: number,
    duration: number,
    delay = 0,
    type: ToneShape = 'square',
    volume = 0.4,
    slideTo?: number
  ): void {
    if (!this.ctx || !this.master || this.muted) return;
    try {
      const t0 = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(30, freq), t0);
      if (slideTo !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + duration);
      }
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(volume, t0 + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + duration + 0.03);
      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {
          // already disconnected
        }
      };
    } catch {
      // Audio is a nicety; never let it interfere with gameplay.
    }
  }

  uiMove(): void {
    this.tone(620, 0.035, 0, 'square', 0.2);
  }

  uiConfirm(): void {
    this.tone(784, 0.045, 0, 'square', 0.22);
    this.tone(1046, 0.07, 0.045, 'square', 0.22);
  }

  start(): void {
    this.tone(392, 0.06, 0, 'square', 0.28);
    this.tone(523, 0.06, 0.065, 'square', 0.28);
    this.tone(659, 0.06, 0.13, 'square', 0.28);
    this.tone(784, 0.13, 0.195, 'square', 0.3);
  }

  eat(): void {
    this.tone(880, 0.045, 0, 'square', 0.3);
    this.tone(1320, 0.065, 0.045, 'square', 0.28);
  }

  levelUp(): void {
    this.tone(659, 0.055, 0, 'square', 0.26);
    this.tone(880, 0.055, 0.06, 'square', 0.26);
    this.tone(1109, 0.055, 0.12, 'square', 0.26);
    this.tone(1319, 0.14, 0.18, 'square', 0.28);
  }

  pause(): void {
    this.tone(494, 0.06, 0, 'square', 0.22);
    this.tone(392, 0.09, 0.065, 'square', 0.22);
  }

  resume(): void {
    this.tone(392, 0.06, 0, 'square', 0.22);
    this.tone(494, 0.085, 0.065, 'square', 0.22);
  }

  death(): void {
    this.tone(311, 0.13, 0, 'square', 0.3, 294);
    this.tone(247, 0.13, 0.11, 'square', 0.3, 220);
    this.tone(185, 0.15, 0.22, 'square', 0.3, 165);
    this.tone(131, 0.3, 0.36, 'square', 0.32, 82);
  }

  highScore(): void {
    this.tone(784, 0.07, 0.72, 'square', 0.26);
    this.tone(988, 0.07, 0.8, 'square', 0.26);
    this.tone(1175, 0.07, 0.88, 'square', 0.26);
    this.tone(1568, 0.22, 0.96, 'square', 0.28);
  }
}
