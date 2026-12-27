import { soundEngine } from './audio';
import { NpcSpeechCategory, NpcSpeechEvent } from './npcVoices';

export interface ActiveNpcSubtitle {
  npcId: string;
  name: string;
  label: string;
  accentHex: string;
  district: string;
  line: string;
  category: NpcSpeechCategory;
  status: 'loading' | 'playing' | 'error';
  errorMessage?: string;
}

type SubtitleListener = (sub: ActiveNpcSubtitle | null) => void;

const PRIORITY: Record<NpcSpeechCategory, number> = {
  pass_by: 1,
  chatter: 1,
  phone: 1,
  shout_horn: 2,
  shout_speed: 2,
  greet: 3,
  shout_fight: 3,
  shout_police: 3,
  ko: 3,
};

function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const binary = window.atob(b64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

class NpcVoicePlayer {
  private ctx: AudioContext | null = null;
  private activeSource: AudioBufferSourceNode | null = null;
  private activeGain: GainNode | null = null;
  private activePriority = 0;
  private isSpeaking = false;
  private isLoading = false;
  private requestSeq = 0;
  private hideTimer: number | null = null;
  private cache = new Map<string, AudioBuffer>();
  private inFlight = new Map<string, Promise<AudioBuffer | null>>();
  private listeners = new Set<SubtitleListener>();
  private enabled = true;
  private lastErrorToastAt = 0;
  private currentSubtitle: ActiveNpcSubtitle | null = null;

  public subscribe(listener: SubtitleListener): () => void {
    this.listeners.add(listener);
    listener(this.currentSubtitle);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) {
      this.stop();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public isBusy(): boolean {
    return this.isSpeaking || this.isLoading;
  }

  private emit(sub: ActiveNpcSubtitle | null) {
    this.currentSubtitle = sub;
    for (const l of this.listeners) {
      l(sub);
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private clearHideTimer() {
    if (this.hideTimer !== null) {
      window.clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }
  }

  public stop() {
    this.clearHideTimer();
    this.requestSeq++;
    if (this.activeSource) {
      try {
        this.activeSource.stop();
      } catch {
        // already stopped
      }
      this.activeSource.disconnect();
      this.activeSource = null;
    }
    if (this.activeGain) {
      this.activeGain.disconnect();
      this.activeGain = null;
    }
    this.isSpeaking = false;
    this.isLoading = false;
    this.activePriority = 0;
    soundEngine.setVoiceDucking(false);
    this.emit(null);
  }

  private async fetchVoiceBuffer(
    voice: string,
    style: string,
    text: string
  ): Promise<AudioBuffer | null> {
    const key = `${voice}|${style}|${text}`;
    const cached = this.cache.get(key);
    if (cached) {
      // Refresh LRU order
      this.cache.delete(key);
      this.cache.set(key, cached);
      return cached;
    }

    const existing = this.inFlight.get(key);
    if (existing) return existing;

    const promise = (async () => {
      try {
        const res = await fetch('/api/npc-voice', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ voice, style, text }),
        });
        if (!res.ok) {
          let errMsg = `Voice unavailable (${res.status})`;
          try {
            const payload = (await res.json()) as { error?: string };
            if (payload?.error) errMsg = payload.error;
          } catch {
            // ignore non-JSON error
          }
          throw new Error(errMsg);
        }
        const data = (await res.json()) as { audioBase64?: string };
        if (!data.audioBase64) {
          throw new Error('Empty audio response from voice service');
        }
        const ctx = this.ensureContext();
        if (!ctx) return null;
        const arrayBuf = base64ToArrayBuffer(data.audioBase64);
        const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
        this.cache.set(key, decoded);
        if (this.cache.size > 90) {
          const oldest = this.cache.keys().next().value;
          if (oldest) this.cache.delete(oldest);
        }
        return decoded;
      } finally {
        this.inFlight.delete(key);
      }
    })();

    this.inFlight.set(key, promise);
    return promise;
  }

  public async speak(event: NpcSpeechEvent): Promise<void> {
    if (!this.enabled) return;

    const prio = PRIORITY[event.category] ?? 1;
    if ((this.isSpeaking || this.isLoading) && !event.interrupt && prio <= this.activePriority) {
      return;
    }

    // Respect muted state: still show the readable GTA V subtitle cleanly without audio request
    if (soundEngine.isMuted()) {
      this.clearHideTimer();
      this.emit({
        npcId: event.id,
        name: event.name,
        label: event.label,
        accentHex: event.accentHex,
        district: event.district,
        line: event.line,
        category: event.category,
        status: 'playing',
      });
      this.hideTimer = window.setTimeout(() => {
        this.emit(null);
      }, 3600);
      return;
    }

    // Stop any lower-priority active playback before starting this one
    if (this.activeSource) {
      try {
        this.activeSource.stop();
      } catch {
        // ignore
      }
      this.activeSource.disconnect();
      this.activeSource = null;
    }
    this.clearHideTimer();

    const seq = ++this.requestSeq;
    this.activePriority = prio;
    this.isLoading = true;
    this.isSpeaking = false;

    const baseSub: ActiveNpcSubtitle = {
      npcId: event.id,
      name: event.name,
      label: event.label,
      accentHex: event.accentHex,
      district: event.district,
      line: event.line,
      category: event.category,
      status: 'loading',
    };
    this.emit(baseSub);

    let buffer: AudioBuffer | null = null;
    try {
      buffer = await this.fetchVoiceBuffer(event.voice, event.style, event.line);
    } catch (err) {
      if (seq !== this.requestSeq) return;
      this.isLoading = false;
      this.activePriority = 0;
      soundEngine.setVoiceDucking(false);

      const now = performance.now();
      const errorMsg = err instanceof Error ? err.message : 'Voice generation failed';
      this.emit({
        ...baseSub,
        status: 'error',
        errorMessage: now - this.lastErrorToastAt > 15000 ? errorMsg : undefined,
      });
      this.lastErrorToastAt = now;
      this.hideTimer = window.setTimeout(() => {
        if (seq === this.requestSeq) this.emit(null);
      }, 3800);
      return;
    }

    if (seq !== this.requestSeq || !buffer) {
      if (seq === this.requestSeq) {
        this.isLoading = false;
        this.activePriority = 0;
      }
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) {
      this.isLoading = false;
      this.activePriority = 0;
      return;
    }

    this.isLoading = false;
    this.isSpeaking = true;

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = Math.max(0.88, Math.min(1.14, event.playbackRate));

    const gain = ctx.createGain();
    // Distance attenuation so nearby greetings/shouts sound rich and distant chatter softer
    const distAtten =
      event.category === 'greet' || event.category === 'shout_police' || event.category === 'shout_fight'
        ? 0.92
        : Math.max(0.32, Math.min(0.92, 1 - Math.max(0, event.distance - 3) / 18));
    const shoutBoost =
      event.category === 'shout_horn' ||
      event.category === 'shout_speed' ||
      event.category === 'shout_fight' ||
      event.category === 'shout_police'
        ? 1.08
        : 0.95;
    gain.gain.value = Math.min(1.1, distAtten * shoutBoost);

    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.82, Math.min(0.82, event.pan));
      source.connect(panner);
      panner.connect(gain);
    } else {
      source.connect(gain);
    }
    gain.connect(ctx.destination);

    this.activeSource = source;
    this.activeGain = gain;
    soundEngine.setVoiceDucking(true);
    this.emit({ ...baseSub, status: 'playing' });

    source.onended = () => {
      if (seq !== this.requestSeq) return;
      this.activeSource = null;
      this.activeGain = null;
      this.isSpeaking = false;
      this.activePriority = 0;
      soundEngine.setVoiceDucking(false);
      this.hideTimer = window.setTimeout(() => {
        if (seq === this.requestSeq) this.emit(null);
      }, 900);
    };

    try {
      source.start();
    } catch {
      this.isSpeaking = false;
      this.activePriority = 0;
      soundEngine.setVoiceDucking(false);
      this.emit(null);
    }
  }
}

export const npcVoicePlayer = new NpcVoicePlayer();
