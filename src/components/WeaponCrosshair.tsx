import React from 'react';
import { WeaponHudState } from '../game/types';

interface WeaponCrosshairProps {
  weapon?: WeaponHudState;
  inVehicle: boolean;
}

export const WeaponCrosshair: React.FC<WeaponCrosshairProps> = ({ weapon, inVehicle }) => {
  if (!weapon?.equippedId) return null;
  if (inVehicle && !weapon.canDriveBy) return null;

  const isScoped = weapon.isScoped;
  const isAiming = weapon.isAiming;
  const locked = weapon.targetLocked;
  const spreadPx = Math.round((isAiming ? 6 : 12) + weapon.crosshairSpread * 18);
  const strokeColor = locked ? '#fb7185' : isAiming ? '#ffffff' : 'rgba(255,255,255,0.88)';
  const hitColor =
    weapon.hitMarker === 'kill'
      ? '#ef4444'
      : weapon.hitMarker === 'headshot'
        ? '#facc15'
        : '#ffffff';

  const reloadDash = 2 * Math.PI * 18;
  const reloadOffset = reloadDash * (1 - weapon.reloadProgress);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center">
      {/* Full Sniper Scope Overlay when aiming Waterberg Marksman Sniper */}
      {isScoped && (
        <div
          className="fixed inset-0 flex items-center justify-center"
          style={{
            background:
              'radial-gradient(circle at center, transparent 0%, transparent 28%, rgba(2, 6, 12, 0.98) 31%, #020409 100%)',
          }}
        >
          <div
            className="relative rounded-full border border-slate-400/50"
            style={{ width: '58vmin', height: '58vmin' }}
          >
            {/* Scope Crosshairs */}
            <div className="absolute inset-x-0 top-1/2 h-px bg-black/80" />
            <div className="absolute inset-y-0 left-1/2 w-px bg-black/80" />
            {/* Rangefinder Mil-Dots */}
            {[-3, -2, -1, 1, 2, 3].map((i) => (
              <React.Fragment key={i}>
                <div
                  className="absolute top-1/2 -translate-y-1/2 w-px h-2.5 bg-slate-950/90"
                  style={{ left: `${50 + i * 6.5}%` }}
                />
                <div
                  className="absolute left-1/2 -translate-x-1/2 h-px w-2.5 bg-slate-950/90"
                  style={{ top: `${50 + i * 6.5}%` }}
                />
              </React.Fragment>
            ))}
            <div className="absolute bottom-4 inset-x-0 text-center text-[10px] font-mono-num font-bold tracking-widest text-emerald-300/80">
              WATERBERG 6X · OPTIC LOCK
            </div>
          </div>
        </div>
      )}

      {/* Dynamic Center Reticle */}
      <div className="relative w-20 h-20 flex items-center justify-center">
        {/* Reload Circular Arc */}
        {weapon.reloading && (
          <svg className="absolute w-12 h-12 -rotate-90" viewBox="0 0 44 44">
            <circle
              cx="22"
              cy="22"
              r="18"
              fill="none"
              stroke="rgba(15,23,42,0.75)"
              strokeWidth="3"
            />
            <circle
              cx="22"
              cy="22"
              r="18"
              fill="none"
              stroke="#fbbf24"
              strokeWidth="3"
              strokeDasharray={reloadDash}
              strokeDashoffset={reloadOffset}
              strokeLinecap="round"
            />
          </svg>
        )}

        {/* Center Dot */}
        <div
          className="rounded-full transition-transform duration-75"
          style={{
            width: isScoped ? 4 : isAiming ? 3.5 : 4,
            height: isScoped ? 4 : isAiming ? 3.5 : 4,
            backgroundColor: locked ? '#fb7185' : isScoped ? '#ef4444' : '#ffffff',
            boxShadow: '0 0 4px rgba(0,0,0,0.9)',
          }}
        />

        {/* Dynamic Crosshair Ticks (hidden while scoped) */}
        {!isScoped && !weapon.reloading && (
          <>
            <div
              className="absolute w-[2px] h-2 rounded-full transition-all duration-75"
              style={{
                backgroundColor: strokeColor,
                transform: `translateY(-${spreadPx}px)`,
                boxShadow: '0 0 3px rgba(0,0,0,0.85)',
              }}
            />
            <div
              className="absolute w-[2px] h-2 rounded-full transition-all duration-75"
              style={{
                backgroundColor: strokeColor,
                transform: `translateY(${spreadPx}px)`,
                boxShadow: '0 0 3px rgba(0,0,0,0.85)',
              }}
            />
            <div
              className="absolute h-[2px] w-2 rounded-full transition-all duration-75"
              style={{
                backgroundColor: strokeColor,
                transform: `translateX(-${spreadPx}px)`,
                boxShadow: '0 0 3px rgba(0,0,0,0.85)',
              }}
            />
            <div
              className="absolute h-[2px] w-2 rounded-full transition-all duration-75"
              style={{
                backgroundColor: strokeColor,
                transform: `translateX(${spreadPx}px)`,
                boxShadow: '0 0 3px rgba(0,0,0,0.85)',
              }}
            />
          </>
        )}

        {/* GTA V Hitmarker Flash (no CSS filter pass — crisp dark stroke underlay) */}
        {weapon.hitMarker !== 'none' && (
          <svg className="absolute w-10 h-10" viewBox="0 0 40 40">
            <line x1="9" y1="9" x2="15" y2="15" stroke="rgba(0,0,0,0.85)" strokeWidth={weapon.hitMarker === 'kill' ? 5 : 4.2} strokeLinecap="round" />
            <line x1="31" y1="9" x2="25" y2="15" stroke="rgba(0,0,0,0.85)" strokeWidth={weapon.hitMarker === 'kill' ? 5 : 4.2} strokeLinecap="round" />
            <line x1="9" y1="31" x2="15" y2="25" stroke="rgba(0,0,0,0.85)" strokeWidth={weapon.hitMarker === 'kill' ? 5 : 4.2} strokeLinecap="round" />
            <line x1="31" y1="31" x2="25" y2="25" stroke="rgba(0,0,0,0.85)" strokeWidth={weapon.hitMarker === 'kill' ? 5 : 4.2} strokeLinecap="round" />
            <line x1="9" y1="9" x2="15" y2="15" stroke={hitColor} strokeWidth={weapon.hitMarker === 'kill' ? 3 : 2.2} strokeLinecap="round" />
            <line x1="31" y1="9" x2="25" y2="15" stroke={hitColor} strokeWidth={weapon.hitMarker === 'kill' ? 3 : 2.2} strokeLinecap="round" />
            <line x1="9" y1="31" x2="15" y2="25" stroke={hitColor} strokeWidth={weapon.hitMarker === 'kill' ? 3 : 2.2} strokeLinecap="round" />
            <line x1="31" y1="31" x2="25" y2="25" stroke={hitColor} strokeWidth={weapon.hitMarker === 'kill' ? 3 : 2.2} strokeLinecap="round" />
          </svg>
        )}

        {/* Subtle Reload Label */}
        {weapon.reloading && (
          <span className="absolute -bottom-3 text-[9px] font-bold tracking-widest uppercase text-amber-300">
            RELOADING
          </span>
        )}
      </div>
    </div>
  );
};
