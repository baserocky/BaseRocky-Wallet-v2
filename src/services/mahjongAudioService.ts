// Procedural Web Audio API synthesizer for Mahjong Fortune 2
// Recreates crisp ivory tile clacks, pentatonic guzheng BGM, ceramic cascade shatters,
// gold-to-wild shimmers, scatter temple gongs, anticipation drums, and coin-shower win fanfares.

export type MahjongWinTier = 'big' | 'mega' | 'super' | 'max';

class MahjongAudioService {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private musicEnabled = true;
  private isFreeSpinsMode = false;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private anticipationTimer: number | null = null;
  private coinShowerTimer: number | null = null;

  // D-major / B-minor Chinese pentatonic scale (Hz)
  private readonly PENTA_BASE = [
    293.66, // D4
    329.63, // E4
    369.99, // F#4
    440.0,  // A4
    493.88, // B4
    587.33, // D5
    659.25, // E5
    739.99, // F#5
    880.0,  // A5
    987.77, // B5
    1174.66 // D6
  ];

  // Relaxing imperial courtyard melody pattern (indices into PENTA_BASE)
  private readonly BASE_MELODY = [
    5, 4, 3, 5, 6, 5, 4, 3,
    2, 3, 4, 3, 1, 2, 0, -1,
    3, 5, 7, 6, 5, 4, 3, 2,
    3, 4, 5, 4, 3, 1, 0, -1
  ];

  // Bright, uplifting Free Spins melody pattern
  private readonly FS_MELODY = [
    7, 8, 9, 7, 8, 10, 9, 7,
    6, 7, 8, 6, 5, 6, 7, 5,
    7, 8, 9, 10, 9, 8, 7, 6,
    5, 7, 8, 9, 10, -1, 10, 8
  ];

  // Gentle bass ostinato (Hz)
  private readonly BASE_BASS = [146.83, 110.0, 123.47, 110.0]; // D3, A2, B2, A2

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) return null;
        this.ctx = new Ctx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.85;
        this.masterGain.connect(this.ctx.destination);

        this.bgmGain = this.ctx.createGain();
        this.bgmGain.gain.value = this.musicEnabled ? 0.34 : 0;
        this.bgmGain.connect(this.masterGain);

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = 0.88;
        this.sfxGain.connect(this.masterGain);

        this.createNoiseBuffer();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * 0.6);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.85, this.ctx.currentTime, 0.04);
    }
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(enabled ? 0.34 : 0, this.ctx.currentTime, 0.08);
    }
    if (!enabled) {
      this.stopBgm();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isMusicOn(): boolean {
    return this.musicEnabled;
  }

  public startBgm(freeSpins = false): void {
    this.isFreeSpinsMode = freeSpins;
    if (!this.musicEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.stopBgm();

    const stepMs = freeSpins ? 215 : 295;
    this.bgmStep = 0;

    const tick = () => {
      if (!this.ctx || !this.bgmGain || !this.musicEnabled || this.muted) return;
      const now = this.ctx.currentTime;
      const pattern = this.isFreeSpinsMode ? this.FS_MELODY : this.BASE_MELODY;
      const noteIdx = pattern[this.bgmStep % pattern.length];

      // Plucked Guzheng note
      if (noteIdx >= 0) {
        const freq = this.PENTA_BASE[noteIdx];
        this.playGuzhengPluck(freq, now, this.isFreeSpinsMode ? 0.16 : 0.13, this.isFreeSpinsMode ? 0.55 : 0.72);
        // Subtle octave shimmer on accented beats
        if (this.bgmStep % 4 === 0) {
          this.playGuzhengPluck(freq * 0.5, now, 0.075, 0.9);
        }
        if (this.isFreeSpinsMode && this.bgmStep % 2 === 0) {
          this.playGuzhengPluck(freq * 1.5, now + 0.05, 0.035, 0.25);
        }
      }

      // Soft wooden drum & bass drone every 8 steps
      if (this.bgmStep % 8 === 0) {
        const bassFreq = this.BASE_BASS[Math.floor(this.bgmStep / 8) % this.BASE_BASS.length];
        this.playWarmPad(bassFreq, now, this.isFreeSpinsMode ? 1.5 : 2.1, this.isFreeSpinsMode ? 0.09 : 0.075);
      }

      // Subtle woodblock/taiko pulse in Free Spins
      if (this.isFreeSpinsMode) {
        if (this.bgmStep % 4 === 0) {
          this.playSoftDrum(now, 108, 0.18, 0.18);
        } else if (this.bgmStep % 4 === 2) {
          this.playWoodblock(now, 680, 0.06);
        }
      } else if (this.bgmStep % 8 === 4) {
        this.playWoodblock(now, 590, 0.03);
      }

      this.bgmStep++;
    };

    tick();
    this.bgmTimer = window.setInterval(tick, stepMs);
  }

  public stopBgm(): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private playGuzhengPluck(freq: number, startTime: number, volume: number, duration: number): void {
    if (!this.ctx || !this.bgmGain) return;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(6200, freq * 6.5), startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(320, freq * 1.4), startTime + duration);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(volume, startTime + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    // Rich triangle + faint sawtooth for plucked silk-string timbre
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, startTime);
    osc1.frequency.exponentialRampToValueAtTime(freq * 0.997, startTime + duration);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sawtooth';
    osc2.frequency.setValueAtTime(freq * 2, startTime);
    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.value = 0.16;

    osc1.connect(filter);
    osc2.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(env);
    env.connect(this.bgmGain);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + duration + 0.04);
    osc2.stop(startTime + duration + 0.04);
  }

  private playWarmPad(freq: number, startTime: number, duration: number, volume: number): void {
    if (!this.ctx || !this.bgmGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(volume, startTime + 0.25);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(env);
    env.connect(this.bgmGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  private playWoodblock(startTime: number, freq: number, volume: number): void {
    if (!this.ctx || !this.bgmGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.62, startTime + 0.045);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(volume, startTime + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.06);

    osc.connect(env);
    env.connect(this.bgmGain);
    osc.start(startTime);
    osc.stop(startTime + 0.07);
  }

  private playSoftDrum(startTime: number, freq: number, duration: number, volume: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    osc.frequency.exponentialRampToValueAtTime(42, startTime + duration);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(volume, startTime + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.03);
  }

  private playTone(
    type: OscillatorType,
    fStart: number,
    fEnd: number,
    startTime: number,
    duration: number,
    volume: number
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(fStart, startTime);
    if (fEnd > 0 && fEnd !== fStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, fEnd), startTime + duration);
    }

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(volume, startTime + 0.007);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.03);
  }

  public playClick(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone('triangle', 680, 420, now, 0.045, 0.1);
  }

  public playSpinStart(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    // Soft silk/bamboo swoosh
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420, now);
      bp.frequency.exponentialRampToValueAtTime(1600, now + 0.18);
      bp.Q.value = 1.6;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.11, now + 0.04);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      src.connect(bp);
      bp.connect(env);
      env.connect(this.sfxGain);
      src.start(now);
      src.stop(now + 0.24);
    }

    // Crisp jade button chime
    this.playTone('sine', 440, 660, now, 0.09, 0.1);
  }

  // Authentic ceramic/ivory mahjong tile click on each reel stop
  public playTileStop(reelIndex: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const pitchBoost = 1 + reelIndex * 0.06;

    // High ceramic snap noise burst
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2650 * pitchBoost, now);
      bp.Q.value = 3.2;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.24, now + 0.002);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);
      src.connect(bp);
      bp.connect(env);
      env.connect(this.sfxGain);
      src.start(now);
      src.stop(now + 0.05);
    }

    // Hollow ivory resonant body click
    this.playTone('triangle', 890 * pitchBoost, 410 * pitchBoost, now, 0.055, 0.14);
    this.playTone('sine', 195 * pitchBoost, 110 * pitchBoost, now, 0.065, 0.1);
  }

  public playWinMatch(cascadeStep: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    const baseIdx = Math.min(5, Math.max(0, cascadeStep - 1));
    const notes = [
      this.PENTA_BASE[baseIdx + 2],
      this.PENTA_BASE[baseIdx + 4],
      this.PENTA_BASE[Math.min(this.PENTA_BASE.length - 1, baseIdx + 5)]
    ];
    notes.forEach((f, i) => {
      this.playTone('triangle', f, f * 1.006, now + i * 0.05, 0.24, 0.14);
      this.playTone('sine', f * 2, f * 2.01, now + i * 0.05, 0.18, 0.05);
    });

    // Subtle crisp tile shatter sparkle
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(3600, now);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.09, now + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      src.connect(hp);
      hp.connect(env);
      env.connect(this.sfxGain);
      src.start(now);
      src.stop(now + 0.2);
    }
  }

  // Shimmering molten gold -> WILD ingot transform chime
  public playGoldToWild(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const chord = [880, 1174.66, 1479.98, 1760];
    chord.forEach((f, i) => {
      this.playTone('sine', f, f * 1.015, now + i * 0.042, 0.34, 0.1);
      this.playTone('triangle', f * 0.5, f * 0.5, now + i * 0.042, 0.26, 0.05);
    });
  }

  // Escalating multiplier rail highlight chime
  public playMultiplierUp(multValue: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const ratio = multValue >= 10 ? 1.5 : multValue >= 6 ? 1.35 : multValue >= 5 ? 1.28 : multValue >= 4 ? 1.2 : multValue >= 3 ? 1.12 : 1;
    this.playTone('triangle', 587.33 * ratio, 880 * ratio, now, 0.22, 0.12);
    this.playTone('sine', 1174.66 * ratio, 1318.5 * ratio, now + 0.04, 0.26, 0.08);
  }

  // Scatter ("胡") bell chime + anticipation roll on 2 scatters
  public playScatterLand(totalCount: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const bellFreq = 587.33 + Math.min(4, totalCount) * 115;
    this.playTone('sine', bellFreq, bellFreq * 0.996, now, 0.55, 0.18);
    this.playTone('triangle', bellFreq * 2.02, bellFreq * 1.99, now, 0.36, 0.11);
    this.playTone('sine', bellFreq * 2.98, bellFreq * 2.95, now, 0.22, 0.06);

    if (totalCount === 2) {
      this.startAnticipationDrum();
    } else if (totalCount >= 3) {
      this.stopAnticipationDrum();
    }
  }

  public startAnticipationDrum(): void {
    this.stopAnticipationDrum();
    if (this.muted) return;
    let step = 0;
    this.anticipationTimer = window.setInterval(() => {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      this.playSoftDrum(now, 125 + (step % 2) * 28, 0.11, 0.18);
      if (step % 2 === 0) {
        this.playTone('sine', 880 + step * 18, 920 + step * 18, now, 0.08, 0.045);
      }
      step++;
      if (step > 18) this.stopAnticipationDrum();
    }, 105);
  }

  public stopAnticipationDrum(): void {
    if (this.anticipationTimer !== null) {
      window.clearInterval(this.anticipationTimer);
      this.anticipationTimer = null;
    }
  }

  // Deep imperial bronze temple gong
  public playGong(volume = 0.26): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const partials = [
      { f: 110, dur: 1.8, v: volume },
      { f: 164.8, dur: 1.5, v: volume * 0.55 },
      { f: 229, dur: 1.2, v: volume * 0.38 },
      { f: 342, dur: 0.9, v: volume * 0.22 }
    ];
    partials.forEach(p => {
      this.playTone('sine', p.f, p.f * 0.985, now, p.dur, p.v);
    });
  }

  public playFreeSpinsTrigger(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.stopAnticipationDrum();
    const now = ctx.currentTime;
    this.playGong(0.28);
    const fanfare = [587.33, 659.25, 739.99, 880, 987.77, 1174.66];
    fanfare.forEach((f, i) => {
      this.playTone('triangle', f, f * 1.005, now + 0.14 + i * 0.08, 0.45, 0.14);
      this.playTone('sine', f * 2, f * 2, now + 0.14 + i * 0.08, 0.3, 0.06);
    });
  }

  public playBigWinCelebration(tier: MahjongWinTier): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.stopCoinShower();

    this.playGong(tier === 'max' || tier === 'super' ? 0.32 : 0.24);
    const motif =
      tier === 'max'
        ? [587.33, 739.99, 880, 1174.66, 987.77, 1174.66, 1479.98, 1760]
        : tier === 'super'
        ? [587.33, 739.99, 880, 1174.66, 1479.98, 1174.66, 1479.98]
        : tier === 'mega'
        ? [493.88, 587.33, 739.99, 880, 1174.66, 987.77]
        : [440, 587.33, 659.25, 880, 1174.66];

    motif.forEach((f, i) => {
      this.playTone('triangle', f, f * 1.006, now + i * 0.095, 0.38, 0.15);
      this.playTone('sine', f * 2, f * 2.01, now + i * 0.095, 0.25, 0.06);
    });

    // Gold coin shower tings while celebration overlay is open
    const maxTicks = tier === 'max' || tier === 'super' ? 28 : tier === 'mega' ? 20 : 14;
    let tick = 0;
    this.coinShowerTimer = window.setInterval(() => {
      if (this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      const f = 1400 + Math.random() * 1800;
      this.playTone('sine', f, f * 1.06, t, 0.09, 0.065);
      tick++;
      if (tick >= maxTicks) this.stopCoinShower();
    }, 95);
  }

  public stopCoinShower(): void {
    if (this.coinShowerTimer !== null) {
      window.clearInterval(this.coinShowerTimer);
      this.coinShowerTimer = null;
    }
  }

  public playFreeSpinsSummary(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playGong(0.24);
    const now = ctx.currentTime;
    [587.33, 880, 987.77, 1174.66, 1479.98].forEach((f, i) => {
      this.playTone('triangle', f, f, now + 0.12 + i * 0.1, 0.42, 0.13);
    });
  }

  public stopAll(): void {
    this.stopBgm();
    this.stopAnticipationDrum();
    this.stopCoinShower();
  }
}

export const mahjongAudioService = new MahjongAudioService();
