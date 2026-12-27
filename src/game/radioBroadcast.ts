import { soundEngine } from './audio';
import { npcVoicePlayer } from './npcVoicePlayer';
import { LOCAL_LIMPOPO_ADS, RADIO_STATION_META } from './radioContent';
import { RadioStationId } from './types';

export type RadioSegmentKind = 'music' | 'talk' | 'ad';

export interface ActiveRadioSegment {
  kind: RadioSegmentKind;
  stationId: RadioStationId;
  frequency: string;
  djName: string;
  title: string;
  subtitle: string;
  speaker?: string;
  line?: string;
  accent: string;
  voiceStatus?: 'idle' | 'loading' | 'playing';
}

type RadioBroadcastListener = (seg: ActiveRadioSegment | null) => void;

const STATION_ACCENTS: Record<RadioStationId, string> = {
  off: '#64748b',
  amapiano: '#f59e0b',
  kwaito: '#10b981',
  gqom: '#f43f5e',
  hiphop: '#38bdf8',
  gospel: '#eab308',
  venda: '#a855f7',
  pedi: '#fb923c',
  tsonga: '#22d3ee',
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

class RadioBroadcastManager {
  private station: RadioStationId = 'amapiano';
  private activeInCar = false;
  private enabled = true;
  private current: ActiveRadioSegment | null = null;
  private listeners = new Set<RadioBroadcastListener>();

  private trackCursor = new Map<RadioStationId, number>();
  private talkCursor = new Map<RadioStationId, number>();
  private adCursor = 0;
  private stepInRotation = 0; // 0=music, 1=talk, 2=music, 3=ad

  private timer: number | null = null;
  private ctx: AudioContext | null = null;
  private activeSource: AudioBufferSourceNode | null = null;
  private activeGain: GainNode | null = null;
  private cache = new Map<string, AudioBuffer>();
  private inFlight = new Map<string, Promise<AudioBuffer | null>>();
  private requestSeq = 0;

  public subscribe(listener: RadioBroadcastListener): () => void {
    this.listeners.add(listener);
    listener(this.current);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getActiveSegment(): ActiveRadioSegment | null {
    return this.current;
  }

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) {
      this.stopVoiceOnly();
    }
  }

  private emit(seg: ActiveRadioSegment | null) {
    this.current = seg;
    for (const l of this.listeners) {
      l(seg);
    }
  }

  private clearTimer() {
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private stopVoiceOnly() {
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
    if (!npcVoicePlayer.isBusy()) {
      soundEngine.setVoiceDucking(false);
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

  public setState(station: RadioStationId, activeInCar: boolean) {
    const changed = this.station !== station || this.activeInCar !== activeInCar;
    this.station = station;
    this.activeInCar = activeInCar;

    if (!activeInCar || station === 'off') {
      this.clearTimer();
      this.stopVoiceOnly();
      if (this.current !== null) {
        this.emit(null);
      }
      return;
    }

    if (changed || !this.current) {
      this.clearTimer();
      this.stopVoiceOnly();
      this.stepInRotation = 0;
      this.playMusicTrack(false);
    }
  }

  public triggerBreak(kind: RadioSegmentKind) {
    if (this.station === 'off') return;
    this.clearTimer();
    this.stopVoiceOnly();
    if (kind === 'music') {
      this.stepInRotation = 0;
      this.playMusicTrack(true);
    } else if (kind === 'talk') {
      this.stepInRotation = 1;
      void this.playTalkSegment();
    } else {
      this.stepInRotation = 3;
      void this.playAdSegment();
    }
  }

  private scheduleNext(ms: number) {
    this.clearTimer();
    if (!this.activeInCar || this.station === 'off') return;
    this.timer = window.setTimeout(() => {
      if (!this.activeInCar || this.station === 'off') return;
      this.stepInRotation = (this.stepInRotation + 1) % 4;
      if (this.stepInRotation === 0 || this.stepInRotation === 2) {
        this.playMusicTrack(true);
      } else if (this.stepInRotation === 1) {
        void this.playTalkSegment();
      } else {
        void this.playAdSegment();
      }
    }, ms);
  }

  private playMusicTrack(advance: boolean) {
    const meta = RADIO_STATION_META[this.station];
    if (!meta || meta.tracks.length === 0) return;

    let idx = this.trackCursor.get(this.station) ?? 0;
    if (advance) {
      idx = (idx + 1) % meta.tracks.length;
      this.trackCursor.set(this.station, idx);
    }
    const track = meta.tracks[idx];
    soundEngine.setRadioTrackVariant(track.variant);

    this.emit({
      kind: 'music',
      stationId: this.station,
      frequency: meta.frequency,
      djName: meta.djName,
      title: track.title,
      subtitle: track.artist,
      accent: STATION_ACCENTS[this.station],
      voiceStatus: 'idle',
    });

    this.scheduleNext(22000 + Math.round(Math.random() * 6000));
  }

  private async fetchVoiceBuffer(
    voice: string,
    style: string,
    text: string
  ): Promise<AudioBuffer | null> {
    const key = `${voice}|${style}|${text}`;
    const cached = this.cache.get(key);
    if (cached) {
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
        if (!res.ok) return null;
        const data = (await res.json()) as { audioBase64?: string };
        if (!data.audioBase64) return null;
        const ctx = this.ensureContext();
        if (!ctx) return null;
        const decoded = await ctx.decodeAudioData(base64ToArrayBuffer(data.audioBase64).slice(0));
        this.cache.set(key, decoded);
        if (this.cache.size > 40) {
          const oldest = this.cache.keys().next().value;
          if (oldest) this.cache.delete(oldest);
        }
        return decoded;
      } catch {
        return null;
      } finally {
        this.inFlight.delete(key);
      }
    })();

    this.inFlight.set(key, promise);
    return promise;
  }

  private async playSpokenSegment(
    segBase: Omit<ActiveRadioSegment, 'voiceStatus'>,
    voice: string,
    style: string,
    line: string
  ) {
    const mySeq = ++this.requestSeq;
    const approxReadMs = Math.max(6000, Math.min(11500, line.length * 60));

    // Skip TTS audio request if muted, disabled, or an NPC is actively speaking — keep clean subtitle
    if (!this.enabled || soundEngine.isMuted() || npcVoicePlayer.isBusy()) {
      this.emit({ ...segBase, voiceStatus: 'playing' });
      this.scheduleNext(approxReadMs);
      return;
    }

    this.emit({ ...segBase, voiceStatus: 'loading' });
    soundEngine.setVoiceDucking(true);

    const buffer = await this.fetchVoiceBuffer(voice, style, line);
    if (mySeq !== this.requestSeq || !this.activeInCar || this.station === 'off') {
      if (!npcVoicePlayer.isBusy()) soundEngine.setVoiceDucking(false);
      return;
    }

    if (!buffer || soundEngine.isMuted() || !this.enabled || npcVoicePlayer.isBusy()) {
      if (!npcVoicePlayer.isBusy()) soundEngine.setVoiceDucking(false);
      this.emit({ ...segBase, voiceStatus: 'playing' });
      this.scheduleNext(approxReadMs);
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) {
      soundEngine.setVoiceDucking(false);
      this.emit({ ...segBase, voiceStatus: 'playing' });
      this.scheduleNext(approxReadMs);
      return;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = 0.88;
    source.connect(gain);
    gain.connect(ctx.destination);

    this.activeSource = source;
    this.activeGain = gain;
    this.emit({ ...segBase, voiceStatus: 'playing' });

    source.onended = () => {
      if (this.activeSource === source) {
        this.activeSource = null;
        this.activeGain = null;
      }
      source.disconnect();
      gain.disconnect();
      if (mySeq === this.requestSeq) {
        if (!npcVoicePlayer.isBusy()) {
          soundEngine.setVoiceDucking(false);
        }
        this.scheduleNext(900);
      }
    };

    try {
      source.start(0);
    } catch {
      soundEngine.setVoiceDucking(false);
      this.scheduleNext(approxReadMs);
    }
  }

  private async playTalkSegment() {
    const meta = RADIO_STATION_META[this.station];
    if (!meta || meta.talkSegments.length === 0) {
      this.playMusicTrack(true);
      return;
    }
    const idx = this.talkCursor.get(this.station) ?? 0;
    const talk = meta.talkSegments[idx % meta.talkSegments.length];
    this.talkCursor.set(this.station, (idx + 1) % meta.talkSegments.length);

    await this.playSpokenSegment(
      {
        kind: 'talk',
        stationId: this.station,
        frequency: meta.frequency,
        djName: meta.djName,
        title: talk.showTitle,
        subtitle: `With ${meta.djName}`,
        speaker: meta.djName,
        line: talk.line,
        accent: STATION_ACCENTS[this.station],
      },
      meta.djVoice,
      meta.djStyle,
      talk.line
    );
  }

  private async playAdSegment() {
    const meta = RADIO_STATION_META[this.station];
    const ad = LOCAL_LIMPOPO_ADS[this.adCursor % LOCAL_LIMPOPO_ADS.length];
    this.adCursor = (this.adCursor + 1) % LOCAL_LIMPOPO_ADS.length;

    await this.playSpokenSegment(
      {
        kind: 'ad',
        stationId: this.station,
        frequency: meta.frequency,
        djName: meta.djName,
        title: ad.business,
        subtitle: ad.headline,
        speaker: ad.business,
        line: ad.line,
        accent: ad.accent,
      },
      ad.voice,
      ad.style,
      ad.line
    );
  }
}

export const radioBroadcast = new RadioBroadcastManager();
