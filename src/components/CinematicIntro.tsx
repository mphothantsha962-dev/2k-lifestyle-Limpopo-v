import React, { useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, SkipForward, Volume2, VolumeX } from 'lucide-react';
import { IntroController, IntroStateUpdate, mountCinematicIntro } from '../game/introScene';

interface CinematicIntroProps {
  onEnterGame: () => void;
}

class IntroAudioSynth {
  private ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  private oscs: OscillatorNode[] = [];
  private active = false;

  public start() {
    if (this.active) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') void ctx.resume();
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.001, ctx.currentTime);
      master.gain.exponentialRampToValueAtTime(0.11, ctx.currentTime + 2.2);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420, ctx.currentTime);
      lp.frequency.exponentialRampToValueAtTime(1450, ctx.currentTime + 6.5);
      lp.frequency.exponentialRampToValueAtTime(760, ctx.currentTime + 13.5);

      master.connect(lp);
      lp.connect(ctx.destination);

      // Deep warm GTA-inspired golden-hour cinema chord (Cmin9 / EbMaj feel)
      const freqs = [65.41, 130.81, 155.56, 196.0, 233.08];
      const types: OscillatorType[] = ['sawtooth', 'triangle', 'sine', 'triangle', 'sine'];
      const oscs = freqs.map((f, i) => {
        const osc = ctx.createOscillator();
        const og = ctx.createGain();
        osc.type = types[i];
        osc.frequency.setValueAtTime(f, ctx.currentTime);
        og.gain.value = i === 0 ? 0.35 : 0.16;
        osc.connect(og);
        og.connect(master);
        osc.start();
        return osc;
      });

      this.ctx = ctx;
      this.gain = master;
      this.oscs = oscs;
      this.active = true;
    } catch {
      // Audio unavailable
    }
  }

  public stop() {
    if (!this.active) return;
    this.active = false;
    try {
      const ctx = this.ctx;
      const gain = this.gain;
      if (ctx && gain) {
        gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.18);
      }
      const oscs = this.oscs;
      window.setTimeout(() => {
        oscs.forEach((o) => {
          try {
            o.stop();
            o.disconnect();
          } catch {
            // already stopped
          }
        });
        ctx?.close().catch(() => {});
      }, 320);
    } catch {
      // ignore
    }
    this.ctx = null;
    this.gain = null;
    this.oscs = [];
  }
}

export const CinematicIntro: React.FC<CinematicIntroProps> = ({ onEnterGame }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<IntroController | null>(null);
  const audioRef = useRef<IntroAudioSynth | null>(null);

  const [introState, setIntroState] = useState<IntroStateUpdate>({
    progress: 0,
    time: 0,
    phase: 'black',
    finished: false,
  });
  const [soundOn, setSoundOn] = useState(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const synth = new IntroAudioSynth();
    audioRef.current = synth;

    const controller = mountCinematicIntro(el, (state) => {
      setIntroState(state);
    });
    controllerRef.current = controller;

    return () => {
      synth.stop();
      controller.dispose();
      controllerRef.current = null;
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (introState.finished) onEnterGame();
        else controllerRef.current?.skipToEnd();
      } else if (e.key === 'Escape') {
        controllerRef.current?.skipToEnd();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [introState.finished, onEnterGame]);

  const toggleSound = () => {
    setSoundOn((prev) => {
      const next = !prev;
      if (next) audioRef.current?.start();
      else audioRef.current?.stop();
      return next;
    });
  };

  const handleReplay = () => {
    controllerRef.current?.replay();
    if (soundOn) {
      audioRef.current?.stop();
      audioRef.current?.start();
    }
  };

  const handleSkip = () => {
    controllerRef.current?.skipToEnd();
  };

  const showLetterbox = !introState.finished && introState.phase !== 'black';

  return (
    <div className="fixed inset-0 z-50 bg-[#030408] text-white overflow-hidden select-none">
      {/* Isolated Fullscreen WebGL 3D Canvas Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Subtle Cinema Letterbox Bars (smooth height transition, zero blur) */}
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 bg-black transition-[height] duration-700 z-10 ${
          showLetterbox ? 'h-8 sm:h-12' : 'h-0'
        }`}
      />
      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 bg-black transition-[height] duration-700 z-10 ${
          showLetterbox ? 'h-8 sm:h-12' : 'h-0'
        }`}
      />

      {/* Top-Right Compact Audio Toggle */}
      <div className="absolute top-3 right-3 sm:top-5 sm:right-5 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={toggleSound}
          aria-label={soundOn ? 'Mute intro music' : 'Play intro music'}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0b0e16]/85 border border-amber-500/35 text-[11px] font-bold text-amber-200 hover:border-amber-400 cursor-pointer"
        >
          {soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">{soundOn ? 'Sound On' : 'Sound'}</span>
        </button>
      </div>

      {/* Subtle Bottom Label / Actions */}
      <div className="absolute inset-x-0 bottom-5 sm:bottom-8 z-20 flex flex-col items-center gap-3 px-4 pointer-events-none">
        {introState.finished ? (
          <div className="flex flex-col items-center gap-3 pointer-events-auto">
            <div className="px-3.5 py-1 rounded-full bg-[#080b12]/80 border border-amber-400/35 text-[11px] sm:text-xs font-extrabold tracking-[0.22em] text-amber-300 uppercase">
              South Africa · Limpopo Edition
            </div>
            <div className="flex items-center gap-2.5 flex-wrap justify-center">
              <button
                type="button"
                onClick={onEnterGame}
                className="min-h-[46px] px-8 py-2.5 rounded-full bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 font-display text-sm sm:text-base font-black tracking-wider flex items-center gap-2 shadow-xl shadow-amber-500/25 cursor-pointer transition-transform"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>PLAY NOW</span>
              </button>
              <button
                type="button"
                onClick={handleReplay}
                className="min-h-[46px] px-4 py-2.5 rounded-full bg-[#0c1018]/90 hover:bg-slate-800 border border-amber-400/40 text-amber-200 text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Replay</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="w-full max-w-md flex items-center justify-between gap-3 pointer-events-auto">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.18em] text-amber-200/90">
              {introState.phase === 'black' || introState.phase === 'logo'
                ? '2K LIFESTYLE'
                : introState.phase === 'reveal'
                  ? 'South Africa Awaits'
                  : introState.phase === 'street'
                    ? 'Luxury · Cars · People'
                    : 'Limpopo Open World'}
            </span>
            <button
              type="button"
              onClick={handleSkip}
              className="px-3.5 py-1.5 rounded-full bg-[#0b0e16]/85 hover:bg-amber-400 hover:text-slate-950 border border-amber-400/45 text-[11px] font-extrabold text-amber-300 flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Skip</span>
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Ultra-slim bottom golden progress line */}
      {!introState.finished && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-slate-900/70 z-30">
          <div
            className="h-full bg-gradient-to-r from-amber-600 via-yellow-400 to-amber-200 transition-[width] duration-300"
            style={{ width: `${Math.round(introState.progress * 100)}%` }}
          />
        </div>
      )}
    </div>
  );
};
