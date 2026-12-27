import React from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { ActiveNpcSubtitle } from '../game/npcVoicePlayer';

interface NpcSubtitleBarProps {
  subtitle: ActiveNpcSubtitle | null;
  voicesEnabled: boolean;
  onToggleVoices: () => void;
  inVehicle: boolean;
  isShortLandscape?: boolean;
}

export const NpcSubtitleBar: React.FC<NpcSubtitleBarProps> = ({
  subtitle,
  voicesEnabled,
  onToggleVoices,
  inVehicle,
  isShortLandscape = false,
}) => {
  if (!subtitle) return null;

  const isShout =
    subtitle.category === 'shout_horn' ||
    subtitle.category === 'shout_speed' ||
    subtitle.category === 'shout_fight' ||
    subtitle.category === 'shout_police';

  const badgeColor = isShout ? '#f43f5e' : subtitle.accentHex;
  const actionTag =
    subtitle.category === 'shout_horn' || subtitle.category === 'shout_speed'
      ? 'SHOUT'
      : subtitle.category === 'shout_fight'
        ? 'FIGHT'
        : subtitle.category === 'shout_police'
          ? 'SAPS ALERT'
          : subtitle.category === 'phone'
            ? 'ON CALL'
            : subtitle.category === 'ko'
              ? 'KO'
              : subtitle.label;

  const bottomOffset = isShortLandscape
    ? inVehicle
      ? 'bottom-4'
      : 'bottom-3'
    : inVehicle
      ? 'bottom-6'
      : 'bottom-6';

  return (
    <div
      className={`absolute left-1/2 -translate-x-1/2 z-30 w-[min(92vw,600px)] pointer-events-auto transition-opacity duration-200 ${bottomOffset}`}
      role="status"
      aria-live="polite"
    >
      <div
        className="flex items-start gap-3 px-4 py-2.5 rounded-xl border shadow-2xl"
        style={{
          backgroundColor: 'rgba(7, 10, 17, 0.94)',
          borderColor: isShout ? 'rgba(244, 63, 94, 0.65)' : `${badgeColor}66`,
          boxShadow: '0 12px 32px rgba(0, 0, 0, 0.65)',
        }}
      >
        <div
          className="mt-0.5 flex items-center justify-center w-7 h-7 rounded-lg shrink-0 border"
          style={{
            backgroundColor: `${badgeColor}20`,
            borderColor: `${badgeColor}55`,
          }}
        >
          {subtitle.status === 'playing' ? (
            <div className="flex items-end gap-[2px] h-3.5">
              <span
                className="w-[3px] rounded-full animate-pulse"
                style={{ height: '65%', backgroundColor: badgeColor }}
              />
              <span
                className="w-[3px] rounded-full animate-pulse"
                style={{ height: '100%', backgroundColor: badgeColor, animationDelay: '120ms' }}
              />
              <span
                className="w-[3px] rounded-full animate-pulse"
                style={{ height: '50%', backgroundColor: badgeColor, animationDelay: '240ms' }}
              />
            </div>
          ) : subtitle.status === 'loading' ? (
            <div
              className="w-3.5 h-3.5 rounded-full border-2 border-t-transparent animate-spin"
              style={{ borderColor: badgeColor, borderTopColor: 'transparent' }}
            />
          ) : (
            <Volume2 className="w-3.5 h-3.5" style={{ color: badgeColor }} />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="font-display text-xs font-extrabold tracking-wide uppercase"
              style={{ color: badgeColor }}
            >
              {subtitle.name}
            </span>
            <span
              className="text-[9px] font-bold tracking-wider px-1.5 py-0.5 rounded uppercase"
              style={{
                backgroundColor: `${badgeColor}24`,
                color: badgeColor,
              }}
            >
              {actionTag}
            </span>
            <span className="text-[10px] text-slate-400 truncate">{subtitle.district}</span>
          </div>
          <p className="text-sm leading-snug text-slate-100 mt-0.5 font-medium">
            &ldquo;{subtitle.line}&rdquo;
          </p>
          {subtitle.errorMessage && (
            <p className="text-[10px] text-amber-300/90 mt-1">{subtitle.errorMessage}</p>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleVoices}
          title={voicesEnabled ? 'Mute NPC voices' : 'Enable NPC voices'}
          className="mt-0.5 p-1.5 rounded-lg bg-slate-900/90 border border-slate-700/80 hover:border-slate-500 text-slate-300 hover:text-white cursor-pointer shrink-0"
        >
          {voicesEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
        </button>
      </div>
    </div>
  );
};
