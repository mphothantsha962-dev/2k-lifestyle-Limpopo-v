import React from 'react';
import { Megaphone, Mic, Radio, SkipForward } from 'lucide-react';
import { ActiveRadioSegment } from '../game/radioBroadcast';

interface RadioBroadcastBarProps {
  segment: ActiveRadioSegment | null;
  hidden?: boolean;
  isShortLandscape?: boolean;
  onSkip: () => void;
}

export const RadioBroadcastBar: React.FC<RadioBroadcastBarProps> = ({
  segment,
  hidden = false,
  isShortLandscape = false,
  onSkip,
}) => {
  if (hidden || !segment || segment.kind === 'music' || !segment.line) {
    return null;
  }

  const isAd = segment.kind === 'ad';
  const topClass = isShortLandscape ? 'top-14' : 'top-16';

  return (
    <div
      className={`absolute left-1/2 -translate-x-1/2 ${topClass} z-20 w-[min(94vw,520px)] pointer-events-auto select-none`}
    >
      <div
        className="flex items-start gap-2.5 px-3 py-2 rounded-2xl bg-[#0b0f18]/92 border text-white shadow-xl"
        style={{ borderColor: `${segment.accent}88` }}
      >
        <div
          className="mt-0.5 w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
          style={{ backgroundColor: `${segment.accent}24`, color: segment.accent }}
        >
          {isAd ? <Megaphone className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 leading-none">
            <span
              className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider text-slate-950"
              style={{ backgroundColor: segment.accent }}
            >
              {isAd ? 'LOCAL AD' : 'TALK SHOW'}
            </span>
            <span className="flex items-center gap-1 text-[10px] font-bold text-slate-300">
              <Radio className="w-3 h-3" style={{ color: segment.accent }} />
              {segment.frequency}
            </span>
            <span className="text-[11px] font-extrabold text-white truncate">
              {segment.title}
            </span>
            {segment.voiceStatus === 'loading' && (
              <span className="text-[9px] font-semibold uppercase text-slate-400">
                Tuning…
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-200 leading-snug mt-1 line-clamp-2">
            {segment.line}
          </p>
        </div>

        <button
          type="button"
          onClick={onSkip}
          title="Skip to next track"
          className="shrink-0 p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 border border-white/15 text-slate-200 hover:text-white cursor-pointer"
        >
          <SkipForward className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
