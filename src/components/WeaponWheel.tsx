import React, { useMemo, useState } from 'react';
import { Crosshair, Hand, Lock, ShieldAlert, ShoppingCart, X } from 'lucide-react';
import { WEAPON_CATALOG, formatRands } from '../game/catalog';
import { WeaponDef } from '../game/types';

interface WeaponWheelProps {
  open: boolean;
  onClose: () => void;
  ownedWeapons: string[];
  equippedWeaponId: string | null;
  ammoByWeapon: Record<string, { mag: number; reserve: number }>;
  gunsUnlocked: boolean;
  missionDoneCount: number;
  cash: number;
  onSelectWeapon: (weaponId: string | null) => void;
  onBuyOrEquipWeapon: (weaponId: string) => void;
  onBuyAmmo: (weaponId: string) => void;
}

interface WheelSlot {
  id: string | null;
  label: string;
  subLabel: string;
  def?: WeaponDef;
}

export const WeaponWheel: React.FC<WeaponWheelProps> = ({
  open,
  onClose,
  ownedWeapons,
  equippedWeaponId,
  ammoByWeapon,
  gunsUnlocked,
  missionDoneCount,
  cash,
  onSelectWeapon,
  onBuyOrEquipWeapon,
  onBuyAmmo,
}) => {
  const slots = useMemo<WheelSlot[]>(() => {
    const list: WheelSlot[] = [
      { id: null, label: 'Fists', subLabel: 'UNARMED' },
      ...WEAPON_CATALOG.map((w) => ({
        id: w.id,
        label: w.category === 'sniper' ? 'Sniper' : w.category.toUpperCase(),
        subLabel: w.name,
        def: w,
      })),
    ];
    return list;
  }, []);

  const [hoveredIdx, setHoveredIdx] = useState<number>(() => {
    const idx = slots.findIndex((s) => s.id === equippedWeaponId);
    return idx >= 0 ? idx : 0;
  });

  if (!open) return null;

  const focused = slots[hoveredIdx] || slots[0];
  const focusedOwned = focused.id === null || ownedWeapons.includes(focused.id);
  const focusedAmmo = focused.def
    ? ammoByWeapon[focused.def.id] || {
        mag: focused.def.magSize,
        reserve: focused.def.reserveDefault,
      }
    : null;

  const count = slots.length;
  const radius = 152;

  const statRow = (label: string, pct: number, color: string) => (
    <div className="flex items-center gap-2 text-[10px]">
      <span className="w-12 text-slate-400 uppercase font-semibold">{label}</span>
      <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-150"
          style={{ width: `${Math.max(4, Math.min(100, pct))}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(4, 7, 13, 0.72)' }}
      onClick={onClose}
    >
      <div
        className="relative flex items-center justify-center w-[420px] h-[420px] max-w-[94vw] max-h-[94vw]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close weapon wheel"
          className="absolute -top-2 -right-2 z-30 p-2 rounded-full border border-slate-700 bg-[#0b1018] text-slate-300 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Radial Ring Backdrop */}
        <div
          className="absolute inset-0 rounded-full border border-slate-700/70"
          style={{
            background:
              'radial-gradient(circle, rgba(11,16,24,0.92) 34%, rgba(15,23,42,0.72) 36%, rgba(8,12,20,0.88) 72%, rgba(4,7,13,0.4) 100%)',
          }}
        />

        {/* Center GTA V Weapon Stats Panel */}
        <div className="relative z-10 w-[184px] h-[184px] rounded-full border border-slate-700/80 bg-[#080d15]/95 flex flex-col items-center justify-center text-center px-4 shadow-2xl">
          <div className="text-[9px] uppercase tracking-widest text-amber-400 font-bold mb-0.5">
            {focused.def ? focused.def.category : 'MELEE'}
          </div>
          <div className="font-display text-xs font-extrabold text-white leading-tight line-clamp-2">
            {focused.def ? focused.def.name : 'Unarmed (Fists)'}
          </div>

          {focused.def ? (
            <div className="w-full mt-2 space-y-1">
              {statRow('DMG', ((focused.def.damage * focused.def.pellets) / 140) * 100, '#fb7185')}
              {statRow('RATE', Math.max(12, 100 - focused.def.fireRateMs / 11), '#fbbf24')}
              {statRow('RANGE', (focused.def.range / 120) * 100, '#38bdf8')}
              {statRow('MAG', (focused.def.magSize / 32) * 100, '#34d399')}

              {focusedOwned && focusedAmmo ? (
                <div className="pt-1 flex items-center justify-between gap-1 text-[10px]">
                  <span className="font-mono-num font-bold text-white">
                    {focusedAmmo.mag}/{focusedAmmo.reserve}
                  </span>
                  <button
                    type="button"
                    onClick={() => onBuyAmmo(focused.def!.id)}
                    disabled={cash < focused.def.ammoPackPrice}
                    className="px-2 py-0.5 rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-slate-950 font-bold text-[9px] cursor-pointer whitespace-nowrap"
                  >
                    +{focused.def.ammoPackSize} · {formatRands(focused.def.ammoPackPrice)}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onBuyOrEquipWeapon(focused.def!.id)}
                  disabled={cash < focused.def.price}
                  className="mt-1 w-full py-1 rounded bg-rose-500 hover:bg-rose-400 disabled:opacity-45 text-white text-[10px] font-bold cursor-pointer flex items-center justify-center gap-1"
                >
                  <ShoppingCart className="w-3 h-3" />
                  Buy {formatRands(focused.def.price)}
                </button>
              )}
            </div>
          ) : (
            <p className="text-[10px] text-slate-400 mt-2">
              Street brawl combo. Press J to fight up close.
            </p>
          )}
        </div>

        {/* Radial Weapon Slices */}
        {slots.map((slot, idx) => {
          const angle = (idx / count) * Math.PI * 2 - Math.PI / 2;
          const x = Math.cos(angle) * radius;
          const y = Math.sin(angle) * radius;
          const isEquipped = slot.id === equippedWeaponId;
          const isOwned = slot.id === null || ownedWeapons.includes(slot.id);
          const isHovered = idx === hoveredIdx;
          const ammo = slot.def
            ? ammoByWeapon[slot.def.id] || {
                mag: slot.def.magSize,
                reserve: slot.def.reserveDefault,
              }
            : null;

          return (
            <button
              key={slot.id ?? 'unarmed'}
              type="button"
              onMouseEnter={() => setHoveredIdx(idx)}
              onFocus={() => setHoveredIdx(idx)}
              onClick={() => {
                setHoveredIdx(idx);
                if (slot.id === null) {
                  onSelectWeapon(null);
                  onClose();
                } else if (isOwned) {
                  onSelectWeapon(slot.id);
                  onClose();
                } else if (gunsUnlocked) {
                  onBuyOrEquipWeapon(slot.id);
                }
              }}
              className={`absolute z-20 w-[92px] h-[64px] -translate-x-1/2 -translate-y-1/2 rounded-xl border px-2 py-1.5 flex flex-col items-center justify-center text-center transition-all duration-100 cursor-pointer ${
                isEquipped
                  ? 'bg-amber-500/20 border-amber-400 text-white shadow-[0_0_18px_rgba(251,191,36,0.35)]'
                  : isHovered
                    ? 'bg-slate-800/95 border-white/80 text-white scale-105'
                    : isOwned
                      ? 'bg-[#0c121c]/92 border-slate-700/80 text-slate-200 hover:border-slate-500'
                      : 'bg-[#090d14]/88 border-slate-800 text-slate-500'
              }`}
              style={{
                left: `calc(50% + ${x}px)`,
                top: `calc(50% + ${y}px)`,
              }}
            >
              <div className="flex items-center gap-1">
                {slot.id === null ? (
                  <Hand className="w-3.5 h-3.5 text-amber-300" />
                ) : isOwned ? (
                  <Crosshair className={`w-3.5 h-3.5 ${isEquipped ? 'text-amber-300' : 'text-rose-400'}`} />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-slate-500" />
                )}
                <span className="text-[10px] font-extrabold tracking-wide uppercase truncate max-w-[60px]">
                  {slot.label}
                </span>
              </div>
              {slot.def ? (
                isOwned && ammo ? (
                  <span className="font-mono-num text-[10px] font-bold text-emerald-300 mt-0.5">
                    {ammo.mag}/{ammo.reserve}
                  </span>
                ) : (
                  <span className="text-[9px] text-slate-400 mt-0.5">
                    {gunsUnlocked ? formatRands(slot.def.price) : 'M25'}
                  </span>
                )
              ) : (
                <span className="text-[9px] text-slate-400 mt-0.5">Melee</span>
              )}
            </button>
          );
        })}

        {/* Bottom Hint */}
        <div className="absolute -bottom-8 inset-x-0 text-center text-[10px] text-slate-300 tracking-wide">
          Slow-Mo Active · Right-Click Aim · Left-Click/G Fire · R Reload · Tab/Q Wheel
        </div>
      </div>
    </div>
  );
};
