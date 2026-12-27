import React from 'react';
import { Car, Home, Smartphone, X } from 'lucide-react';
import { PROTAGONISTS, formatRands } from '../game/catalog';
import { ProtagonistDef, ProtagonistId, ProtagonistRuntimeState } from '../game/types';
import { PROTAGONIST_PORTRAITS } from './protagonistPortraits';

interface CharacterSwitchWheelProps {
  open: boolean;
  onToggleOpen: () => void;
  onClose: () => void;
  activeId: ProtagonistId;
  protagonistStates: Record<ProtagonistId, ProtagonistRuntimeState>;
  isSwitching: boolean;
  onSelectProtagonist: (id: ProtagonistId) => void;
  isShortLandscape?: boolean;
}

export const CharacterSwitchWheel: React.FC<CharacterSwitchWheelProps> = ({
  open,
  onToggleOpen,
  onClose,
  activeId,
  protagonistStates,
  isSwitching,
  onSelectProtagonist,
  isShortLandscape = false,
}) => {
  const activeDef = PROTAGONISTS.find((p) => p.id === activeId) || PROTAGONISTS[0];
  const activePortrait = PROTAGONIST_PORTRAITS[activeDef.id];

  const renderSlice = (def: ProtagonistDef, slotClass: string) => {
    const isActive = def.id === activeId;
    const runtime = protagonistStates[def.id];
    const cash = runtime?.cash ?? def.starterCash;
    const portrait = PROTAGONIST_PORTRAITS[def.id];
    return (
      <button
        key={def.id}
        type="button"
        disabled={isSwitching}
        onClick={() => {
          onSelectProtagonist(def.id);
          onClose();
        }}
        className={`group relative overflow-hidden rounded-xl border text-left transition-transform duration-150 cursor-pointer hover:scale-[1.03] active:scale-[0.98] disabled:opacity-60 ${slotClass}`}
        style={{
          backgroundColor: isActive ? 'rgba(12, 18, 28, 0.96)' : 'rgba(8, 12, 19, 0.92)',
          borderColor: isActive ? def.accentHex : 'rgba(148, 163, 184, 0.28)',
          boxShadow: isActive ? `0 0 24px ${def.accentHex}44` : '0 10px 28px rgba(0,0,0,0.45)',
        }}
      >
        <div className="flex items-stretch gap-3 p-2.5">
          <div
            className="relative w-16 h-20 sm:w-20 sm:h-24 rounded-lg overflow-hidden shrink-0 border"
            style={{ borderColor: isActive ? def.accentHex : 'rgba(255,255,255,0.16)' }}
          >
            <img
              src={portrait}
              alt={`${def.name} portrait`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-top"
            />
            {isActive && (
              <div
                className="absolute bottom-0 inset-x-0 text-[9px] font-bold tracking-wider text-slate-950 text-center py-0.5"
                style={{ backgroundColor: def.accentHex }}
              >
                ACTIVE
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1 flex flex-col justify-between py-0.5">
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-display text-sm sm:text-base font-extrabold text-white truncate">
                  {def.name}
                </span>
                <span
                  className="font-mono-num text-[11px] font-bold shrink-0"
                  style={{ color: def.accentHex }}
                >
                  {def.age}y
                </span>
              </div>
              <div className="text-[11px] text-slate-300 truncate">
                {def.role} · {def.district}
              </div>
            </div>

            <div className="space-y-0.5 text-[10px] text-slate-400">
              <div className="flex items-center gap-1.5 truncate">
                <Home className="w-3 h-3 shrink-0 text-slate-400" />
                <span className="truncate">{def.homeLabel}</span>
              </div>
              <div className="flex items-center gap-1.5 truncate">
                <Car className="w-3 h-3 shrink-0 text-slate-400" />
                <span className="truncate">{def.carLabel}</span>
              </div>
              <div className="flex items-center justify-between gap-1.5 pt-0.5">
                <span className="flex items-center gap-1 truncate text-slate-300">
                  <Smartphone className="w-3 h-3 shrink-0" style={{ color: def.accentHex }} />
                  <span className="truncate">{def.phoneTier.toUpperCase()}</span>
                </span>
                <span className="font-mono-num font-bold text-emerald-400 shrink-0">
                  {formatRands(cash)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </button>
    );
  };

  return (
    <>
      {/* Compact Upper-Left Character Switcher Chip (keeps bottom viewport clean like GTA SA) */}
      <button
        type="button"
        onClick={onToggleOpen}
        disabled={isSwitching}
        title="Switch Character (Alt or click)"
        className={`fixed z-30 flex items-center gap-2 rounded-xl border bg-[#0b1018]/90 shadow-xl transition-transform duration-150 hover:scale-[1.03] active:scale-95 cursor-pointer disabled:opacity-60 ${
          isShortLandscape ? 'left-2 top-16 p-1 pr-2' : 'left-[126px] top-20 sm:left-3 sm:top-20 p-1.5 pr-2.5'
        }`}
        style={{
          borderColor: open ? activeDef.accentHex : 'rgba(148, 163, 184, 0.32)',
        }}
      >
        <div
          className={`rounded-lg overflow-hidden border shrink-0 ${
            isShortLandscape ? 'w-8 h-8' : 'w-10 h-10'
          }`}
          style={{ borderColor: activeDef.accentHex }}
        >
          <img
            src={activePortrait}
            alt={`${activeDef.name} avatar`}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-top"
          />
        </div>
        <div className="text-left leading-tight">
          <div className="text-[11px] sm:text-xs font-extrabold text-white whitespace-nowrap">
            {isSwitching ? 'Switching...' : activeDef.name}
          </div>
          <div className="text-[9px] text-slate-400 whitespace-nowrap">
            Switch · Alt
          </div>
        </div>
      </button>

      {/* Expanded GTA V 3-Character Switcher Wheel / Radial Grid */}
      {open && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(4, 7, 12, 0.62)' }}
          onClick={onClose}
        >
          <div
            className="relative w-full max-w-2xl rounded-2xl border border-slate-700/80 p-4 sm:p-5 shadow-2xl"
            style={{ backgroundColor: 'rgba(8, 12, 19, 0.96)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 pb-3 mb-3 border-b border-slate-800">
              <div>
                <h2 className="font-display text-base sm:text-lg font-extrabold text-white tracking-tight">
                  Switch Protagonist
                </h2>
                <p className="text-[11px] text-slate-400">
                  Each character keeps their own house, car, phone, clothes, cash, and Limpopo missions.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close character wheel"
                className="p-2 rounded-lg border border-slate-700/80 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Radial triangle layout inspired by GTA V */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {renderSlice(PROTAGONISTS[0], '')}
              {renderSlice(PROTAGONISTS[1], '')}
              <div className="sm:col-span-2 sm:max-w-[340px] sm:mx-auto w-full">
                {renderSlice(PROTAGONISTS[2], '')}
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 mt-3 border-t border-slate-800 text-[10px] text-slate-400">
              <span>Press 1 (Legend) · 2 (Bra T) · 3 (Naledi)</span>
              <span>Shared Bank &amp; Mission Progress</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
