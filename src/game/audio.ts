const MUTE_KEY = 'starseed_valley_muted';

export type MusicMode = 'off' | 'menu' | 'adventure';

// Gentle C-major / F-Lydian woodland notes (Hz)
const MENU_MELODY: Array<number | null> = [
  523.25, null, 659.25, 587.33, 523.25, null, 392.0, null,
  440.0, null, 523.25, 659.25, 587.33, null, null, null,
  523.25, null, 659.25, 783.99, 659.25, null, 523.25, null,
  440.0, 493.88, 523.25, null, 392.0, null, null, null,
];

const MENU_BASS: Array<number | null> = [
  130.81, null, null, null, 196.0, null, null, null,
  174.61, null, null, null, 196.0, null, null, null,
  130.81, null, null, null, 164.81, null, null, null,
  174.61, null, null, null, 196.0, null, null, null,
];

// Bouncy upbeat pentatonic forest adventure theme (Hz)
const ADVENTURE_MELODY: Array<number | null> = [
  523.25, 659.25, 783.99, null, 880.0, null, 783.99, 659.25,
  587.33, 659.25, 523.25, null, 392.0, null, 523.25, null,
  659.25, 783.99, 880.0, null, 1046.5, null, 880.0, 783.99,
  659.25, 587.33, 523.25, 587.33, 659.25, null, null, null,
];

const ADVENTURE_BASS: Array<number | null> = [
  130.81, null, 196.0, null, 130.81, null, 196.0, null,
  146.83, null, 220.0, null, 196.0, null, 146.83, null,
  164.81, null, 246.94, null, 174.61, null, 261.63, null,
  196.0, null, 146.83, null, 130.81, null, 196.0, null,
];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  private musicGain: GainNode | null = null;
  private musicMode: MusicMode = 'off';
  private musicDucked: boolean = false;
  private musicStep: number = 0;
  private nextNoteTime: number = 0;
  private schedulerId: number = 0;
  private visibilityHooked: boolean = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === 'true';
    } catch {
      this.muted = false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_KEY, String(this.muted));
    } catch {
      // Ignore storage failures
    }
    this.syncMusicGain();
    if (!this.muted) {
      this.unlock();
      this.playUiSelect();
      this.startSchedulerIfReady();
    } else {
      this.stopScheduler();
    }
    return this.muted;
  }

  public getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = this.getTargetMusicGain();
        this.musicGain.connect(this.ctx.destination);
        this.ctx.onstatechange = () => {
          if (this.ctx?.state === 'running') {
            this.syncMusicGain();
            this.startSchedulerIfReady();
          }
        };
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.visibilityHooked && typeof document !== 'undefined') {
      this.visibilityHooked = true;
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.stopScheduler();
          if (this.musicGain && this.ctx) {
            this.musicGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
          }
        } else {
          this.syncMusicGain();
          this.startSchedulerIfReady();
        }
      });
    }
    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.getAudioContext();
    if (ctx && ctx.state === 'running') {
      this.syncMusicGain();
      this.startSchedulerIfReady();
    }
  }

  public setMusicMode(mode: MusicMode): void {
    if (this.musicMode === mode) {
      this.startSchedulerIfReady();
      return;
    }
    this.musicMode = mode;
    this.musicStep = 0;
    if (mode === 'off') {
      this.stopScheduler();
    } else {
      this.syncMusicGain();
      this.startSchedulerIfReady();
    }
  }

  public setMusicDuck(ducked: boolean): void {
    if (this.musicDucked === ducked) return;
    this.musicDucked = ducked;
    this.syncMusicGain();
  }

  private getTargetMusicGain(): number {
    if (this.muted || this.musicMode === 'off') return 0;
    const base = this.musicMode === 'menu' ? 0.14 : 0.16;
    return this.musicDucked ? base * 0.25 : base;
  }

  private syncMusicGain(): void {
    if (!this.ctx || !this.musicGain) return;
    const target = this.getTargetMusicGain();
    try {
      this.musicGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    } catch {
      this.musicGain.gain.value = target;
    }
  }

  private startSchedulerIfReady(): void {
    if (
      this.muted ||
      this.musicMode === 'off' ||
      this.schedulerId !== 0 ||
      typeof window === 'undefined' ||
      (typeof document !== 'undefined' && document.hidden)
    ) {
      return;
    }
    if (!this.ctx || this.ctx.state !== 'running') return;

    this.nextNoteTime = this.ctx.currentTime + 0.06;
    this.schedulerId = window.setInterval(() => {
      this.scheduleMusicWindow();
    }, 100);
  }

  private stopScheduler(): void {
    if (this.schedulerId !== 0 && typeof window !== 'undefined') {
      window.clearInterval(this.schedulerId);
      this.schedulerId = 0;
    }
  }

  private scheduleMusicWindow(): void {
    if (!this.ctx || !this.musicGain || this.muted || this.musicMode === 'off') {
      this.stopScheduler();
      return;
    }
    if (this.ctx.state !== 'running') return;

    const stepDuration = this.musicMode === 'menu' ? 0.31 : 0.235;
    const scheduleAhead = 0.28;

    while (this.nextNoteTime < this.ctx.currentTime + scheduleAhead) {
      const idx = this.musicStep % 32;
      const melody = this.musicMode === 'menu' ? MENU_MELODY : ADVENTURE_MELODY;
      const bass = this.musicMode === 'menu' ? MENU_BASS : ADVENTURE_BASS;

      const melFreq = melody[idx];
      if (melFreq !== null) {
        this.playMusicVoice(
          melFreq,
          this.nextNoteTime,
          this.musicMode === 'menu' ? 0.42 : 0.26,
          this.musicMode === 'menu' ? 'sine' : 'triangle',
          this.musicMode === 'menu' ? 0.26 : 0.22
        );
        // Gentle shimmer octave harmonic every 4th step on menu
        if (this.musicMode === 'menu' && idx % 4 === 0) {
          this.playMusicVoice(melFreq * 2, this.nextNoteTime + 0.02, 0.25, 'sine', 0.06);
        }
      }

      const bassFreq = bass[idx];
      if (bassFreq !== null) {
        this.playMusicVoice(
          bassFreq,
          this.nextNoteTime,
          this.musicMode === 'menu' ? 0.65 : 0.32,
          'triangle',
          this.musicMode === 'menu' ? 0.24 : 0.26
        );
      }

      this.nextNoteTime += stepDuration;
      this.musicStep += 1;
    }
  }

  private playMusicVoice(
    freq: number,
    startTime: number,
    duration: number,
    type: OscillatorType,
    peakGain: number
  ): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.022);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.musicGain);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.03);
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume: number = 0.14,
    delay: number = 0,
    endFreq?: number
  ): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playHop(): void {
    this.tone(330, 0.09, 'triangle', 0.12, 0, 490);
  }

  public playBounce(): void {
    this.tone(240, 0.22, 'sine', 0.16, 0, 680);
    this.tone(360, 0.16, 'triangle', 0.08, 0.05, 760);
  }

  public playCollect(combo: number = 0): void {
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const base = pentatonic[combo % pentatonic.length];
    this.tone(base, 0.14, 'sine', 0.14, 0);
    this.tone(base * 1.5, 0.18, 'triangle', 0.09, 0.05);
  }

  public playHeart(): void {
    this.tone(523.25, 0.12, 'sine', 0.14, 0);
    this.tone(659.25, 0.14, 'sine', 0.14, 0.07);
    this.tone(783.99, 0.22, 'triangle', 0.12, 0.14);
  }

  public playBump(): void {
    this.tone(190, 0.16, 'sawtooth', 0.08, 0, 85);
    this.tone(140, 0.18, 'triangle', 0.14, 0.02, 70);
  }

  public playGateOpen(): void {
    this.tone(440, 0.14, 'triangle', 0.12, 0);
    this.tone(554.37, 0.14, 'triangle', 0.12, 0.07);
    this.tone(659.25, 0.2, 'sine', 0.14, 0.14);
    this.tone(880, 0.28, 'sine', 0.12, 0.21);
  }

  public playCorrect(): void {
    this.tone(523.25, 0.12, 'sine', 0.14, 0);
    this.tone(659.25, 0.12, 'sine', 0.14, 0.07);
    this.tone(783.99, 0.16, 'sine', 0.15, 0.14);
    this.tone(1046.5, 0.28, 'triangle', 0.12, 0.21);
  }

  public playTryAgain(): void {
    this.tone(310, 0.14, 'triangle', 0.11, 0, 240);
    this.tone(240, 0.18, 'triangle', 0.1, 0.09, 200);
  }

  public playLevelWin(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((n, idx) => {
      this.tone(n, idx === notes.length - 1 ? 0.36 : 0.13, 'triangle', 0.14, idx * 0.08);
    });
  }

  public playUiMove(): void {
    this.tone(480, 0.045, 'sine', 0.06, 0, 520);
  }

  public playUiSelect(): void {
    this.tone(587.33, 0.08, 'triangle', 0.1, 0, 720);
  }
}

export const soundEngine = new SoundEngine();
