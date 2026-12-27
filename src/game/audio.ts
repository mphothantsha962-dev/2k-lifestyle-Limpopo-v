import { RadioStationId } from './types';

export interface RadioStationDef {
  id: RadioStationId;
  name: string;
  shortName: string;
  genre: string;
  bpm: number;
  trackTitle: string;
  accent: string;
}

export const RADIO_STATIONS: RadioStationDef[] = [
  {
    id: 'off',
    name: 'Radio Off',
    shortName: 'OFF',
    genre: 'Muted',
    bpm: 0,
    trackTitle: 'Engine & Road Ambience',
    accent: '#64748b',
  },
  {
    id: 'amapiano',
    name: 'Amapiano FM',
    shortName: 'PIANO',
    genre: 'Amapiano',
    bpm: 112,
    trackTitle: 'Tibane Log-Drum Sunset (feat. Mzansi Keys)',
    accent: '#f59e0b',
  },
  {
    id: 'kwaito',
    name: 'Kwaito Classics',
    shortName: 'KWAITO',
    genre: 'Kwaito',
    bpm: 104,
    trackTitle: 'Jozi 99 Township Bounce',
    accent: '#10b981',
  },
  {
    id: 'gqom',
    name: 'Gqom Underground',
    shortName: 'GQOM',
    genre: 'Gqom',
    bpm: 127,
    trackTitle: 'Durban Harbour Midnight Bass',
    accent: '#f43f5e',
  },
  {
    id: 'hiphop',
    name: 'SA Hip-Hop',
    shortName: 'HIPHOP',
    genre: 'Hip-Hop',
    bpm: 92,
    trackTitle: 'Limpopo Hustle 808s',
    accent: '#38bdf8',
  },
  {
    id: 'gospel',
    name: 'Limpopo Gospel',
    shortName: 'GOSPEL',
    genre: 'Gospel',
    bpm: 96,
    trackTitle: 'Morning Grace Over Polokwane',
    accent: '#eab308',
  },
  {
    id: 'venda',
    name: 'Venda FM',
    shortName: 'VENDA',
    genre: 'Tshivenda',
    bpm: 118,
    trackTitle: 'Thohoyandou Mbila Groove',
    accent: '#a855f7',
  },
  {
    id: 'pedi',
    name: 'Pedi Kiba FM',
    shortName: 'PEDI',
    genre: 'Sepedi',
    bpm: 124,
    trackTitle: 'Capricorn Dinaka Celebration',
    accent: '#fb923c',
  },
  {
    id: 'tsonga',
    name: 'Tsonga Disco',
    shortName: 'TSONGA',
    genre: 'Xitsonga',
    bpm: 130,
    trackTitle: 'Giyani Xibelani Express',
    accent: '#22d3ee',
  },
];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private masterVolume = 1.0;
  private musicEnabled = true;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private screechSource: AudioBufferSourceNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;
  private screechGain: GainNode | null = null;
  private windSource: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private lastFootstepAt = 0;

  // South African Radio Synth + Analyser
  private radioStation: RadioStationId = 'amapiano';
  private radioPlaying = false;
  private radioTimer: number | null = null;
  private radioStep = 0;
  private radioTrackVariant = 0;
  private radioGain: GainNode | null = null;
  private radioAnalyser: AnalyserNode | null = null;
  private spectrumData: Uint8Array<ArrayBuffer> | null = null;
  private radioNoiseBuffer: AudioBuffer | null = null;
  private syntheticBeatPulse = 0;
  private voiceDucked = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (!this.masterGain && this.ctx) {
      const mg = this.ctx.createGain();
      mg.gain.value = this.muted ? 0 : this.masterVolume;
      mg.connect(this.ctx.destination);
      this.masterGain = mg;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getOut(ctx: AudioContext): AudioNode {
    return this.masterGain || ctx.destination;
  }

  private ensureRadioBus(ctx: AudioContext) {
    if (!this.radioGain || !this.radioAnalyser) {
      const gain = ctx.createGain();
      gain.gain.value = 0.24 * this.masterVolume;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 32;
      analyser.smoothingTimeConstant = 0.68;
      gain.connect(analyser);
      analyser.connect(this.getOut(ctx));
      this.radioGain = gain;
      this.radioAnalyser = analyser;
      this.spectrumData = new Uint8Array(analyser.frequencyBinCount) as Uint8Array<ArrayBuffer>;
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.masterVolume, this.ctx.currentTime, 0.05);
    }
    if (muted && this.ctx) {
      if (this.engineGain) {
        this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      }
      if (this.screechGain) {
        this.screechGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      }
      if (this.windGain) {
        this.windGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      }
      if (this.rainGain) {
        this.rainGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
      if (this.radioGain) {
        this.radioGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
      }
    } else if (!muted && this.ctx && this.radioGain && this.radioPlaying && this.musicEnabled && this.radioStation !== 'off') {
      this.radioGain.gain.setTargetAtTime(0.24 * this.masterVolume, this.ctx.currentTime, 0.08);
    }
  }

  public setVolumeMode(mode: 'loud' | 'quiet') {
    this.masterVolume = mode === 'quiet' ? 0.34 : 1.0;
    if (this.ctx && this.masterGain && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.06);
    }
    if (this.ctx && this.radioGain && !this.muted && this.radioPlaying && this.musicEnabled) {
      const duck = this.voiceDucked ? 0.28 : 1.0;
      this.radioGain.gain.setTargetAtTime(0.24 * this.masterVolume * duck, this.ctx.currentTime, 0.06);
    }
  }

  public setVoiceDucking(ducked: boolean) {
    this.voiceDucked = ducked;
    if (this.ctx && this.radioGain && !this.muted && this.radioPlaying && this.musicEnabled && this.radioStation !== 'off') {
      const duck = ducked ? 0.28 : 1.0;
      this.radioGain.gain.setTargetAtTime(0.24 * this.masterVolume * duck, this.ctx.currentTime, 0.1);
    }
  }

  public setMusicEnabled(enabled: boolean) {
    this.musicEnabled = enabled;
    if (!enabled) {
      if (this.radioTimer !== null) {
        clearInterval(this.radioTimer);
        this.radioTimer = null;
      }
      if (this.radioGain && this.ctx) {
        this.radioGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
      }
    } else if (this.radioPlaying && this.radioStation !== 'off') {
      this.startRadioSequencer();
    }
  }

  public isMuted() {
    return this.muted;
  }

  public getRadioStation(): RadioStationId {
    return this.radioStation;
  }

  private ensureRadioNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.radioNoiseBuffer && this.radioNoiseBuffer.sampleRate === ctx.sampleRate) {
      return this.radioNoiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.4);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    this.radioNoiseBuffer = buf;
    return buf;
  }

  public playRadioStaticBurst() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.ensureRadioNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1650, now);
    bp.frequency.exponentialRampToValueAtTime(2400, now + 0.14);
    bp.Q.value = 1.4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11 * this.masterVolume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.getOut(ctx));
    src.start(now);
    src.stop(now + 0.17);
  }

  public setRadioTrackVariant(variant: number) {
    this.radioTrackVariant = ((Math.floor(variant) % 3) + 3) % 3;
  }

  public setRadioState(station: RadioStationId, activeInCar: boolean) {
    const stationSwitched = this.radioStation !== station && activeInCar && station !== 'off';
    const changed = this.radioStation !== station || this.radioPlaying !== activeInCar;
    this.radioStation = station;
    this.radioPlaying = activeInCar && station !== 'off' && this.musicEnabled;

    if (!this.radioPlaying) {
      if (this.radioTimer !== null) {
        clearInterval(this.radioTimer);
        this.radioTimer = null;
      }
      if (this.radioGain && this.ctx) {
        this.radioGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
      }
      return;
    }

    if (stationSwitched) {
      this.playRadioStaticBurst();
    }
    if (changed) {
      this.startRadioSequencer();
    }
  }

  private startRadioSequencer() {
    if (this.radioTimer !== null) {
      clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
    const def = RADIO_STATIONS.find((s) => s.id === this.radioStation);
    if (!def || def.bpm <= 0) return;

    const ctx = this.ensureContext();
    if (ctx) {
      this.ensureRadioBus(ctx);
      if (this.radioGain && !this.muted) {
        const duck = this.voiceDucked ? 0.28 : 1.0;
        this.radioGain.gain.setTargetAtTime(0.25 * this.masterVolume * duck, ctx.currentTime, 0.06);
      }
    }

    this.radioStep = 0;
    const stepMs = Math.round((60 / def.bpm / 4) * 1000); // 16th-note groove
    this.radioTimer = window.setInterval(() => {
      if (!this.radioPlaying || this.muted || this.radioStation === 'off') return;
      const audioCtx = this.ensureContext();
      if (!audioCtx || audioCtx.state !== 'running') return;
      this.ensureRadioBus(audioCtx);
      this.triggerRadioStep(audioCtx, this.radioStation, this.radioStep);
      this.radioStep = (this.radioStep + 1) % 64; // 4-bar cycling groove
    }, stepMs);
  }

  private triggerRadioStep(ctx: AudioContext, station: RadioStationId, globalStep: number) {
    if (!this.radioGain) return;
    const now = ctx.currentTime;
    const step = globalStep % 16;
    const bar = Math.floor(globalStep / 16) % 4;
    const v = this.radioTrackVariant;

    const playKick = (punchFreq: number, tailFreq: number, dur: number, vol: number) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(punchFreq, now);
      osc.frequency.exponentialRampToValueAtTime(tailFreq, now + dur);
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(g);
      g.connect(this.radioGain!);
      osc.start(now);
      osc.stop(now + dur + 0.02);
      this.syntheticBeatPulse = 1;
    };

    const playTone = (
      freq: number,
      type: OscillatorType,
      dur: number,
      vol: number,
      slideTo?: number,
      cutoff?: number
    ) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
      filter.type = 'lowpass';
      filter.frequency.value = cutoff ?? (type === 'sawtooth' ? 1300 : 2100);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(vol, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.radioGain!);
      osc.start(now);
      osc.stop(now + dur + 0.025);
    };

    const playNoiseHit = (hpFreq: number, dur: number, vol: number) => {
      const src = ctx.createBufferSource();
      src.buffer = this.ensureRadioNoiseBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = hpFreq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.radioGain!);
      src.start(now, Math.random() * 0.12, dur + 0.01);
    };

    const playChord = (freqs: number[], type: OscillatorType, dur: number, vol: number, cutoff = 1250) => {
      freqs.forEach((f) => playTone(f, type, dur, vol, undefined, cutoff));
    };

    if (station === 'amapiano') {
      // Soft house kick with bar-4 bounce
      if (step % 4 === 0) playKick(114, 42, 0.2, 0.36);
      if (bar === 3 && step === 14) playKick(102, 46, 0.14, 0.22);

      // Authentic Amapiano shaker groove (16th-note pulse + accented off-beats)
      if (step % 2 === 0) playNoiseHit(5200, 0.04, step % 4 === 2 ? 0.07 : 0.032);
      if (step % 4 === 3) playNoiseHit(6800, 0.03, 0.025);
      // Rimshot / woodblock
      if (step === 3 || step === 10 || (bar % 2 === 1 && step === 14)) {
        playTone(620 + v * 60, 'triangle', 0.045, 0.075, 420);
      }

      // Signature syncopated log drum bassline (3 distinct track riffs + 4-bar turnarounds)
      const logPatterns: number[][][] = [
        [
          [98, 0, 0, 110, 0, 0, 87.31, 0, 98, 0, 116.54, 0, 82.41, 0, 98, 0],
          [98, 0, 130.81, 0, 110, 0, 87.31, 0, 73.42, 0, 0, 98, 110, 0, 87.31, 0],
        ],
        [
          [87.31, 0, 0, 87.31, 0, 103.83, 0, 0, 98, 0, 0, 116.54, 0, 87.31, 0, 73.42],
          [87.31, 0, 130.81, 0, 116.54, 0, 98, 0, 87.31, 0, 116.54, 0, 130.81, 0, 98, 0],
        ],
        [
          [110, 0, 0, 98, 0, 0, 110, 0, 130.81, 0, 0, 110, 98, 0, 82.41, 0],
          [110, 0, 146.83, 0, 130.81, 0, 110, 0, 98, 0, 82.41, 0, 98, 0, 110, 0],
        ],
      ];
      const logRow = logPatterns[v][bar >= 2 ? 1 : 0];
      const logFreq = logRow[step];
      if (logFreq > 0) {
        playTone(logFreq, 'triangle', 0.24, 0.36, logFreq * 0.56, 780);
        playTone(logFreq * 2, 'sine', 0.08, 0.1, logFreq * 1.15, 1100); // woody click transient
      }

      // Warm jazzy Rhodes 7th chords evolving across 4 bars
      const pianoChords: number[][][] = [
        [
          [261.63, 311.13, 392.0, 466.16], // Cm7
          [233.08, 293.66, 349.23, 440.0], // BbMaj7
          [207.65, 261.63, 311.13, 392.0], // AbMaj7
          [220.0, 261.63, 329.63, 392.0],  // Am7 / turnaround
        ],
        [
          [293.66, 349.23, 440.0, 523.25], // Dm7
          [261.63, 329.63, 392.0, 493.88], // CMaj7
          [233.08, 293.66, 349.23, 440.0], // BbMaj7
          [220.0, 277.18, 329.63, 392.0],  // A7
        ],
        [
          [246.94, 293.66, 369.99, 440.0], // Bm7
          [220.0, 277.18, 329.63, 415.3],  // AMaj7
          [196.0, 246.94, 293.66, 369.99], // GMaj7
          [220.0, 261.63, 329.63, 392.0],  // Am7
        ],
      ];
      if (step === 0 || step === 10) {
        playChord(pianoChords[v][bar], 'sine', step === 0 ? 0.68 : 0.42, 0.068, 1200);
      }
      // Subtle soulful lead motif on bars 2 & 4
      if ((bar === 1 || bar === 3) && (step === 6 || step === 12)) {
        const chord = pianoChords[v][bar];
        playTone(chord[2] * 2, 'triangle', 0.16, 0.045, undefined, 1600);
      }
    } else if (station === 'kwaito') {
      // Slow bouncy 104 BPM township kick
      if (step % 4 === 0 || (bar === 3 && step === 14)) playKick(108, 44, 0.22, 0.4);
      // Crisp clap on 2 & 4
      if (step === 4 || step === 12) playNoiseHit(1600, 0.11, 0.12);
      // Swung hi-hat + bright cowbell/clave
      if (step % 2 === 1) playNoiseHit(6200, 0.035, 0.04);
      if (step === 3 || step === 7 || step === 11 || step === 15) {
        playTone(740, 'square', 0.04, 0.035, 680, 1800);
      }

      // Heavy bouncy Kwaito bassline per track variant
      const bassLines: number[][][] = [
        [
          [82.41, 0, 82.41, 0, 98, 0, 73.42, 0, 82.41, 0, 0, 98, 110, 0, 98, 0],
          [73.42, 0, 73.42, 0, 82.41, 0, 98, 0, 110, 0, 98, 0, 82.41, 0, 73.42, 0],
        ],
        [
          [73.42, 0, 0, 73.42, 87.31, 0, 98, 0, 73.42, 0, 110, 0, 98, 0, 87.31, 0],
          [87.31, 0, 87.31, 0, 98, 0, 110, 0, 98, 0, 87.31, 0, 73.42, 0, 82.41, 0],
        ],
        [
          [98, 0, 98, 0, 0, 82.41, 98, 0, 110, 0, 0, 98, 82.41, 0, 73.42, 0],
          [82.41, 0, 98, 0, 110, 0, 130.81, 0, 110, 0, 98, 0, 82.41, 0, 98, 0],
        ],
      ];
      const bf = bassLines[v][bar % 2][step];
      if (bf > 0) playTone(bf, 'sawtooth', 0.22, 0.21, bf * 0.96, 620);

      // Classic house-organ stabs on off-beats
      if (step === 2 || step === 10 || (bar === 1 && step === 6)) {
        const stabBase = bar >= 2 ? 392.0 : 329.63;
        playChord([stabBase, stabBase * 1.189, stabBase * 1.498], 'triangle', 0.14, 0.068, 1500);
      }
    } else if (station === 'gqom') {
      const kickHits =
        bar % 2 === 0
          ? step === 0 || step === 3 || step === 6 || step === 10 || step === 13
          : step === 0 || step === 3 || step === 6 || step === 9 || step === 12 || step === 14;
      if (kickHits) playKick(138, 36, 0.19, 0.45);
      if (step === 4 || step === 12) playNoiseHit(2000, 0.09, 0.11);
      if (step % 2 === 1) playNoiseHit(6600, 0.025, 0.032);
      if (step === 0 || step === 8) {
        const root = [55, 55, 51.91, 61.74][bar];
        playTone(root, 'sawtooth', 0.3, 0.22, root * 0.92, 480);
      }
      if (step === 7 || step === 15 || (v === 1 && step === 11)) {
        playTone(220 + v * 35, 'square', 0.085, 0.08, 196, 1200);
      }
    } else if (station === 'hiphop') {
      if (step === 0 || step === 6 || step === 10 || (bar === 3 && step === 14)) {
        playKick(122, 38, 0.26, 0.42);
      }
      if (step === 4 || step === 12) playNoiseHit(1800, 0.11, 0.13);
      // Trap hi-hat rolls on bar transitions
      const roll = bar === 3 && step >= 12;
      if (step % 2 === 1 || roll) playNoiseHit(7200, 0.03, roll ? 0.045 : 0.03);
      const lead =
        v === 0
          ? [0, 0, 261.63, 0, 0, 293.66, 0, 246.94, 0, 0, 261.63, 0, 329.63, 0, 293.66, 0]
          : v === 1
            ? [293.66, 0, 0, 349.23, 0, 0, 329.63, 0, 261.63, 0, 0, 293.66, 0, 246.94, 0, 0]
            : [329.63, 0, 329.63, 0, 293.66, 0, 261.63, 0, 293.66, 0, 0, 246.94, 220, 0, 0, 0];
      if (lead[step] > 0) playTone(lead[step], 'triangle', 0.2, 0.11, undefined, 1600);
      if (step === 0) playTone([55, 49, 43.65, 51.91][bar], 'sine', 0.52, 0.28, undefined, 320);
    } else if (station === 'gospel') {
      if (step % 4 === 0) playKick(98, 48, 0.18, 0.24);
      if (step % 2 === 0) playNoiseHit(5800, 0.03, 0.025);
      const prog = [
        [261.63, 329.63, 392.0], // C
        [196.0, 246.94, 293.66], // G
        [220.0, 261.63, 329.63], // Am
        [174.61, 220.0, 261.63], // F
      ];
      if (step === 0 || step === 8) {
        playChord(prog[bar], 'sine', 0.85, 0.075, 1100);
      }
      if (step === 4 || step === 12) {
        playTone(prog[bar][step === 4 ? 1 : 2] * 2, 'triangle', 0.26, 0.048, undefined, 1800);
      }
    } else {
      // Venda / Pedi / Tsonga Limpopo grooves with 4-bar riffs
      if (step % 4 === 0) playKick(118, 45, 0.17, 0.34);
      if (step % 2 === 1) playNoiseHit(5600, 0.04, 0.05);
      if (step === 4 || step === 12) playNoiseHit(2100, 0.08, 0.075);
      const scale =
        station === 'venda'
          ? [392, 440, 523.25, 587.33, 659.25]
          : station === 'pedi'
            ? [349.23, 392, 466.16, 523.25, 587.33]
            : [440, 493.88, 554.37, 659.25, 739.99];
      const idx = (step * 3 + bar + v + (station === 'tsonga' ? 1 : 0)) % scale.length;
      if (step % 2 === 0 || step === 11 || (bar === 3 && step === 15)) {
        playTone(scale[idx], 'triangle', 0.15, 0.14, undefined, 2000);
      }
      if (step === 0 || step === 8 || step === 12) {
        playTone(scale[(bar % 2 === 0 ? 0 : 2)] * 0.25, 'sine', 0.22, 0.26, undefined, 500);
      }
    }
  }

  public getRadioSpectrum(outBars: number[]): boolean {
    if (!this.radioPlaying || this.muted || this.radioStation === 'off') {
      for (let i = 0; i < outBars.length; i++) {
        outBars[i] *= 0.72;
      }
      return false;
    }

    this.syntheticBeatPulse *= 0.86;
    if (this.radioAnalyser && this.spectrumData) {
      this.radioAnalyser.getByteFrequencyData(this.spectrumData);
      for (let i = 0; i < outBars.length; i++) {
        const bin = this.spectrumData[Math.min(this.spectrumData.length - 1, i)] || 0;
        const val = Math.min(1, bin / 185 + this.syntheticBeatPulse * (i < 3 ? 0.35 : 0.18));
        outBars[i] = outBars[i] * 0.35 + val * 0.65;
      }
    } else {
      const t = performance.now() * 0.008;
      for (let i = 0; i < outBars.length; i++) {
        outBars[i] = 0.25 + 0.55 * Math.abs(Math.sin(t + i * 0.7));
      }
    }
    return true;
  }

  public playHorn(isTaxi: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const triggerBlast = (startOffset: number, duration: number, freq1: number, freq2: number) => {
      const now = ctx.currentTime + startOffset;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq1, now);
      osc2.frequency.setValueAtTime(freq2, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1600, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.02);
      gain.gain.setValueAtTime(0.14, now + duration - 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(this.getOut(ctx));

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + duration + 0.02);
      osc2.stop(now + duration + 0.02);
    };

    if (isTaxi) {
      triggerBlast(0, 0.14, 349.23, 440);
      triggerBlast(0.18, 0.24, 349.23, 466.16);
    } else {
      triggerBlast(0, 0.25, 311.13, 392);
    }
  }

  public playCashEarned() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const now = ctx.currentTime + idx * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(this.getOut(ctx));
      osc.start(now);
      osc.stop(now + 0.26);
    });
  }

  public playPurchase() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [440, 554.37, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.04);
      gain.gain.setValueAtTime(0.08, now + i * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.connect(gain);
      gain.connect(this.getOut(ctx));
      osc.start(now + i * 0.04);
      osc.stop(now + 0.38);
    });
  }

  public playEat() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [392, 493.88, 587.33].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      gain.gain.setValueAtTime(0.001, now + i * 0.055);
      gain.gain.linearRampToValueAtTime(0.08, now + i * 0.055 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.18);
      osc.connect(gain);
      gain.connect(this.getOut(ctx));
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.2);
    });
  }

  public playSleep() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.12);
      gain.gain.setValueAtTime(0.001, now + i * 0.12);
      gain.gain.linearRampToValueAtTime(0.075, now + i * 0.12 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.55);
      osc.connect(gain);
      gain.connect(this.getOut(ctx));
      osc.start(now + i * 0.12);
      osc.stop(now + i * 0.12 + 0.6);
    });
  }

  public playStarter() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(75 + i * 18, t);
      osc.frequency.linearRampToValueAtTime(115 + i * 24, t + 0.08);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.075, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
      osc.connect(gain);
      gain.connect(this.getOut(ctx));
      osc.start(t);
      osc.stop(t + 0.1);
    }
  }

  public playIndicatorClick(on: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(on ? 920 : 680, now);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    osc.connect(gain);
    gain.connect(this.getOut(ctx));
    osc.start(now);
    osc.stop(now + 0.032);
  }

  public playLockChirp(locked: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const blasts = locked ? [0] : [0, 0.11];
    blasts.forEach((offset) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(locked ? 1480 : 1240, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.075, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      osc.connect(gain);
      gain.connect(this.getOut(ctx));
      osc.start(t);
      osc.stop(t + 0.08);
    });
  }

  public playRefuel() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [330, 440, 587.33, 659.25].forEach((freq, i) => {
      const t = now + i * 0.07;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.07, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(this.getOut(ctx));
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  public playThunder() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(68, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.9);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
    osc.connect(g);
    g.connect(this.getOut(ctx));
    osc.start(now);
    osc.stop(now + 1.1);
  }

  public updateRain(intensity: number) {
    if (this.muted || intensity <= 0.02) {
      if (this.rainGain && this.ctx) {
        this.rainGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
      }
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || ctx.state === 'suspended') return;

    if (!this.rainSource || !this.rainGain) {
      const length = Math.floor(ctx.sampleRate * 2);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.06 * white) / 1.06;
        data[i] = white * 0.45 + last * 1.4;
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.value = 1150;
      bandpass.Q.value = 0.55;

      const gain = ctx.createGain();
      gain.gain.value = 0;

      source.connect(bandpass);
      bandpass.connect(gain);
      gain.connect(this.getOut(ctx));
      source.start();

      this.rainSource = source;
      this.rainGain = gain;
    }

    const clamped = Math.max(0, Math.min(1, intensity));
    this.rainGain.gain.setTargetAtTime(clamped * 0.04, ctx.currentTime, 0.25);
  }

  public updateEngine(driving: boolean, speedRatio: number, rpmRatio = speedRatio, boosting = false) {
    if (this.muted || !driving) {
      if (this.engineGain && this.ctx) {
        this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.07);
      }
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    if (!this.engineOsc || !this.engineSubOsc || !this.engineFilter || !this.engineGain) {
      const osc = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.value = 55;
      sub.type = 'triangle';
      sub.frequency.value = 27.5;
      subGain.gain.value = 0.72;

      filter.type = 'lowpass';
      filter.frequency.value = 260;
      filter.Q.value = 2.2;
      gain.gain.value = 0;

      osc.connect(filter);
      sub.connect(subGain);
      subGain.connect(filter);
      filter.connect(gain);
      gain.connect(this.getOut(ctx));

      osc.start();
      sub.start();
      this.engineOsc = osc;
      this.engineSubOsc = sub;
      this.engineFilter = filter;
      this.engineGain = gain;
    }

    const clampedSpeed = Math.max(0, Math.min(1.2, speedRatio));
    const clampedRpm = Math.max(0, Math.min(1.1, rpmRatio));
    const targetFreq = 44 + clampedRpm * 124 + clampedSpeed * 18 + (boosting ? 22 : 0);
    const targetCutoff = 220 + clampedRpm * 760 + (boosting ? 420 : 0);
    const targetVol = 0.016 + clampedRpm * 0.028 + (boosting ? 0.01 : 0);
    this.engineOsc.frequency.setTargetAtTime(targetFreq, ctx.currentTime, 0.06);
    this.engineSubOsc.frequency.setTargetAtTime(targetFreq * 0.5, ctx.currentTime, 0.06);
    this.engineFilter.frequency.setTargetAtTime(targetCutoff, ctx.currentTime, 0.08);
    this.engineGain.gain.setTargetAtTime(targetVol, ctx.currentTime, 0.06);
  }

  public updateTireScreech(intensity: number) {
    if (this.muted || intensity <= 0.04) {
      if (this.screechGain && this.ctx) {
        this.screechGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
      }
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || ctx.state === 'suspended') return;

    if (!this.screechSource || !this.screechFilter || !this.screechGain) {
      const length = Math.floor(ctx.sampleRate * 1.2);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1850;
      filter.Q.value = 5.5;

      const gain = ctx.createGain();
      gain.gain.value = 0;

      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.getOut(ctx));
      source.start();

      this.screechSource = source;
      this.screechFilter = filter;
      this.screechGain = gain;
    }
    const clamped = Math.max(0, Math.min(1, intensity));
    this.screechFilter.frequency.setTargetAtTime(1600 + clamped * 650, ctx.currentTime, 0.05);
    this.screechGain.gain.setTargetAtTime(clamped * 0.032, ctx.currentTime, 0.05);
  }

  public updateWind(speedRatio: number) {
    if (this.muted || speedRatio <= 0.25) {
      if (this.windGain && this.ctx) {
        this.windGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
      }
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || ctx.state === 'suspended') return;

    if (!this.windSource || !this.windFilter || !this.windGain) {
      const length = Math.floor(ctx.sampleRate * 1.5);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.04 * w) / 1.04;
        data[i] = last * 1.8;
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;

      const gain = ctx.createGain();
      gain.gain.value = 0;

      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.getOut(ctx));
      source.start();

      this.windSource = source;
      this.windFilter = filter;
      this.windGain = gain;
    }
    const factor = Math.max(0, Math.min(1, (speedRatio - 0.25) / 0.85));
    this.windFilter.frequency.setTargetAtTime(340 + factor * 620, ctx.currentTime, 0.12);
    this.windGain.gain.setTargetAtTime(factor * 0.025, ctx.currentTime, 0.12);
  }

  public playFootstep(sprinting: boolean) {
    const nowMs = performance.now();
    const interval = sprinting ? 290 : 430;
    if (nowMs - this.lastFootstepAt < interval) return;
    this.lastFootstepAt = nowMs;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(sprinting ? 135 : 105, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.055);
    gain.gain.setValueAtTime(sprinting ? 0.032 : 0.022, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(gain);
    gain.connect(this.getOut(ctx));
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playGunshot(category: 'pistol' | 'smg' | 'shotgun' | 'rifle' | 'sniper' = 'pistol') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur =
      category === 'sniper'
        ? 0.48
        : category === 'shotgun'
          ? 0.3
          : category === 'rifle'
            ? 0.2
            : category === 'smg'
              ? 0.1
              : 0.14;

    // White-noise crack
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * (category === 'sniper' ? 0.3 : 0.22)));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value =
      category === 'sniper'
        ? 640
        : category === 'shotgun'
          ? 740
          : category === 'smg'
            ? 1750
            : category === 'rifle'
              ? 1120
              : 1280;
    filter.Q.value = category === 'sniper' ? 0.65 : 0.85;

    const gain = ctx.createGain();
    const vol =
      category === 'sniper'
        ? 0.32
        : category === 'shotgun'
          ? 0.28
          : category === 'rifle'
            ? 0.21
            : category === 'smg'
              ? 0.14
              : 0.16;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.getOut(ctx));
    noise.start(now);

    // Low-end muzzle thump
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(category === 'sniper' ? 135 : category === 'shotgun' ? 160 : 220, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + (category === 'sniper' ? 0.16 : 0.085));
    oscGain.gain.setValueAtTime(vol * 0.88, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + (category === 'sniper' ? 0.18 : 0.095));
    osc.connect(oscGain);
    oscGain.connect(this.getOut(ctx));
    osc.start(now);
    osc.stop(now + (category === 'sniper' ? 0.2 : 0.11));
  }

  public playReload(stage: 'start' | 'finish') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    if (stage === 'start') {
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.06);
      g.gain.setValueAtTime(0.07, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.connect(g);
      g.connect(this.getOut(ctx));
      osc.start(now);
      osc.stop(now + 0.08);
    } else {
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.setValueAtTime(690, now + 0.055);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.12);
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(g);
      g.connect(this.getOut(ctx));
      osc.start(now);
      osc.stop(now + 0.14);
    }
  }

  public playEmptyClick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.03);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(g);
    g.connect(this.getOut(ctx));
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playHitMarker(headshot = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = headshot ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(headshot ? 1650 : 1120, now);
    osc.frequency.exponentialRampToValueAtTime(headshot ? 680 : 420, now + 0.055);
    g.gain.setValueAtTime(headshot ? 0.11 : 0.075, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(g);
    g.connect(this.getOut(ctx));
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playWeaponSwitch() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.045);
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(g);
    g.connect(this.getOut(ctx));
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playPunch(landed: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Punch whoosh / snap
    const dur = landed ? 0.13 : 0.08;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = landed ? 420 : 900;
    filter.Q.value = 0.9;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(landed ? 0.18 : 0.07, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.getOut(ctx));
    noise.start(now);

    if (landed) {
      const osc = ctx.createOscillator();
      const oGain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.09);
      oGain.gain.setValueAtTime(0.24, now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(oGain);
      oGain.connect(this.getOut(ctx));
      osc.start(now);
      osc.stop(now + 0.12);
    }
  }

  public playVictorySting() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const t = now + i * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.09, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.getOut(ctx));
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playRomanceChime(grand = false) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = grand ? [523.25, 659.25, 783.99, 987.77, 1046.5] : [587.33, 739.99, 880, 1174.66];
    notes.forEach((freq, i) => {
      const t = now + i * 0.08;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.09, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      osc.connect(gain);
      gain.connect(this.getOut(ctx));
      osc.start(t);
      osc.stop(t + 0.4);
    });
  }

  public playKissPop() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.07);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.getOut(ctx));
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playBabyGiggle() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [660, 820, 740, 920].forEach((freq, i) => {
      const t = now + i * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.16, t + 0.05);
      gain.gain.setValueAtTime(0.065, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      osc.connect(gain);
      gain.connect(this.getOut(ctx));
      osc.start(t);
      osc.stop(t + 0.08);
    });
  }

  public playWaterSplash() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.28);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1100, now);
    bp.Q.value = 0.7;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.getOut(ctx));
    src.start(now);
  }

  public dispose() {
    if (this.radioTimer !== null) {
      clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
    for (const src of [this.engineOsc, this.engineSubOsc, this.screechSource, this.windSource, this.rainSource]) {
      if (src) {
        try {
          src.stop();
        } catch {
          // ignore
        }
      }
    }
    this.engineOsc = null;
    this.engineSubOsc = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.screechSource = null;
    this.screechFilter = null;
    this.screechGain = null;
    this.windSource = null;
    this.windFilter = null;
    this.windGain = null;
    this.rainSource = null;
    this.rainGain = null;
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const soundEngine = new SoundEngine();
