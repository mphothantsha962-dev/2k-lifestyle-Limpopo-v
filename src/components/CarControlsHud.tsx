import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  DoorOpen,
  Lightbulb,
  Lock,
  LogOut,
  Navigation,
  Plane,
  Power,
  Radio,
  RotateCcw,
  SlidersHorizontal,
  Unlock,
  Volume2,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { RADIO_STATIONS } from '../game/audio';
import { ActiveRadioSegment } from '../game/radioBroadcast';
import { RADIO_STATION_META } from '../game/radioContent';
import { JET_CATALOG } from '../game/catalog';
import {
  CameraViewMode,
  CarFunctionsState,
  ControlMode,
  JetSeatView,
  WeatherType,
} from '../game/types';

interface CarControlsHudProps {
  speedKmh: number;
  weather: WeatherType;
  car: CarFunctionsState;
  cameraMode: CameraViewMode;
  controlMode: ControlMode;
  radioBars: number[];
  radioSegment?: ActiveRadioSegment | null;
  isShortLandscape: boolean;
  dockCollapsed: boolean;
  hasMinimapLeft?: boolean;
  inJetId: string | null;
  jetSeatView: JetSeatView;
  jetAutopilotDest: string | null;
  jetAltitude: number;
  onChangeControlMode: (mode: ControlMode) => void;
  onCycleCameraMode: () => void;
  onSteer: (steer: number) => void;
  onGas: (active: boolean) => void;
  onBrake: (active: boolean) => void;
  onBoost: (active: boolean) => void;
  onChangeGear: (gear: 'D' | 'N' | 'P' | 'R') => void;
  onCycleRadio: () => void;
  onOpenPhoneRadio: () => void;
  onHonkHorn: () => void;
  onExitCar: () => void;
  onToggleEngine: () => void;
  onCycleHeadlights: () => void;
  onToggleLeftSignal: () => void;
  onToggleHazards: () => void;
  onToggleRightSignal: () => void;
  onToggleWipers: () => void;
  onToggleDoors: () => void;
  onToggleLock: () => void;
  onRecenterCamera: () => void;
  onTouchFlightControl: (forward: number, turn: number) => void;
  onJetSetSeatView: (view: JetSeatView) => void;
  onJetAutopilot: (destId: string) => void;
  onJetCancelAutopilot: () => void;
  onExitJet: () => void;
}

const GEAR_SLOTS: Array<{ id: 'D' | 'N' | 'P' | 'R'; hint: string }> = [
  { id: 'D', hint: 'Drive' },
  { id: 'N', hint: 'Neutral' },
  { id: 'P', hint: 'Park' },
  { id: 'R', hint: 'Reverse' },
];

const JET_DESTINATIONS = [
  { id: 'polokwane_airport', label: 'Polokwane Airport' },
  { id: 'bela_airport', label: 'Bela-Bela Airstrip' },
  { id: 'thohoyandou_airport', label: 'Thohoyandou Airport' },
  { id: 'musina_border', label: 'Musina Border' },
  { id: 'polokwane_castle', label: 'Castle Mansion Pad' },
];

export const CarControlsHud: React.FC<CarControlsHudProps> = ({
  speedKmh,
  weather,
  car,
  cameraMode,
  controlMode,
  radioBars,
  radioSegment,
  isShortLandscape,
  dockCollapsed,
  hasMinimapLeft = false,
  inJetId,
  jetSeatView,
  jetAutopilotDest,
  jetAltitude,
  onChangeControlMode,
  onCycleCameraMode,
  onSteer,
  onGas,
  onBrake,
  onBoost,
  onChangeGear,
  onCycleRadio,
  onOpenPhoneRadio,
  onHonkHorn,
  onExitCar,
  onToggleEngine,
  onCycleHeadlights,
  onToggleLeftSignal,
  onToggleHazards,
  onToggleRightSignal,
  onToggleWipers,
  onToggleDoors,
  onToggleLock,
  onRecenterCamera,
  onTouchFlightControl,
  onJetSetSeatView,
  onJetAutopilot,
  onJetCancelAutopilot,
  onExitJet,
}) => {
  const [wheelSteer, setWheelSteer] = useState(0); // +1 = Left, -1 = Right
  const [gasHeld, setGasHeld] = useState(false);
  const [brakeHeld, setBrakeHeld] = useState(false);
  const [odometerKm, setOdometerKm] = useState(6);
  const [carMenuOpen, setCarMenuOpen] = useState(false);

  const wheelPointerIdRef = useRef<number | null>(null);
  const wheelStartXRef = useRef(0);
  const odoAccumRef = useRef(6);
  const stationDef = RADIO_STATIONS.find((s) => s.id === car.radioStation) || RADIO_STATIONS[0];
  const stationMeta = RADIO_STATION_META[car.radioStation];
  const activeSeg = radioSegment && radioSegment.stationId === car.radioStation ? radioSegment : null;
  const rpmPct = Math.min(100, Math.round((car.rpm / 7400) * 100));
  const bottomOffset = isShortLandscape ? 'bottom-3' : 'bottom-4';
  const dialTopOffset = isShortLandscape ? 'top-20' : 'top-24';

  // Accumulate realistic odometer reading while driving
  useEffect(() => {
    if (inJetId || speedKmh <= 0) return;
    const id = window.setInterval(() => {
      odoAccumRef.current += speedKmh / 3600;
      setOdometerKm(Math.floor(odoAccumRef.current));
    }, 500);
    return () => clearInterval(id);
  }, [inJetId, speedKmh]);

  // Device Tilt Steering support when controlMode === 'tilt'
  useEffect(() => {
    if (controlMode !== 'tilt' || inJetId) return;
    const handleOrientation = (ev: DeviceOrientationEvent) => {
      const tiltVal = typeof ev.gamma === 'number' ? ev.gamma : 0;
      const steer = Math.max(-1, Math.min(1, -tiltVal / 28));
      setWheelSteer(steer);
      onSteer(steer);
    };
    window.addEventListener('deviceorientation', handleOrientation);
    return () => {
      window.removeEventListener('deviceorientation', handleOrientation);
      onSteer(0);
    };
  }, [controlMode, inJetId, onSteer]);

  // PRIVATE JET FLIGHT & AUTOPILOT HUD
  if (inJetId) {
    const jetDef = JET_CATALOG.find((j) => j.id === inJetId) || JET_CATALOG[0];
    return (
      <>
        {!dockCollapsed && (
          <div className={`absolute left-3 ${hasMinimapLeft ? 'sm:left-[176px]' : ''} ${bottomOffset} z-20 flex flex-col gap-2 select-none`}>
            <div className="p-2.5 rounded-2xl bg-[#0f131b]/95 border border-cyan-500/40 shadow-xl space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-cyan-300">
                <span className="flex items-center gap-1.5">
                  <Plane className="w-3.5 h-3.5" />
                  {jetDef.name}
                </span>
                <span className="font-mono-num text-white">{jetAltitude}m ALT</span>
              </div>
              <div className="flex items-center gap-1.5">
                {(['outside', 'cabin', 'cockpit'] as JetSeatView[]).map((view) => (
                  <button
                    key={view}
                    type="button"
                    onClick={() => onJetSetSeatView(view)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase cursor-pointer whitespace-nowrap ${
                      jetSeatView === view
                        ? 'bg-cyan-400 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    {view === 'outside' ? 'Fly Outside' : view === 'cabin' ? 'Walk-In Cabin' : 'Cockpit'}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5 touch-none">
                <button
                  type="button"
                  onPointerDown={() => onTouchFlightControl(1, 1)}
                  onPointerUp={() => onTouchFlightControl(0, 0)}
                  onPointerLeave={() => onTouchFlightControl(0, 0)}
                  className="px-3 py-2 rounded-lg bg-slate-800 active:bg-cyan-400 active:text-slate-950 text-xs font-bold text-white cursor-pointer"
                >
                  ◀ Turn L
                </button>
                <button
                  type="button"
                  onPointerDown={() => onTouchFlightControl(1, 0)}
                  onPointerUp={() => onTouchFlightControl(0, 0)}
                  onPointerLeave={() => onTouchFlightControl(0, 0)}
                  className="px-3.5 py-2 rounded-lg bg-emerald-600 active:bg-emerald-400 text-xs font-extrabold text-white cursor-pointer"
                >
                  ▲ Throttle
                </button>
                <button
                  type="button"
                  onPointerDown={() => onTouchFlightControl(1, -1)}
                  onPointerUp={() => onTouchFlightControl(0, 0)}
                  onPointerLeave={() => onTouchFlightControl(0, 0)}
                  className="px-3 py-2 rounded-lg bg-slate-800 active:bg-cyan-400 active:text-slate-950 text-xs font-bold text-white cursor-pointer"
                >
                  Turn R ▶
                </button>
              </div>
              <div className="text-[10px] text-slate-400">
                W/Arrow Forward · Q/Space Climb · Z Descend · V Switch View · F Exit Jet
              </div>
            </div>
          </div>
        )}

        <div className={`absolute right-3 ${bottomOffset} z-20 flex flex-col items-end gap-2 max-w-[94vw]`}>
          <div className="p-3 rounded-2xl bg-[#0f131b]/95 border border-cyan-500/40 shadow-xl space-y-2.5 max-w-xs sm:max-w-sm">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                  {jetAutopilotDest ? `Pilot Flying -> ${jetAutopilotDest}` : 'Pilot Ready — Pick Destination'}
                </div>
                <div className="font-mono-num text-lg font-extrabold text-white">
                  {speedKmh} <span className="text-xs font-normal text-slate-400">km/h</span>
                </div>
              </div>
              <button
                type="button"
                onClick={onExitJet}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
              >
                Land & Exit (F)
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {JET_DESTINATIONS.map((dest) => (
                <button
                  key={dest.id}
                  type="button"
                  onClick={() => onJetAutopilot(dest.id)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0b0e14] border border-slate-700 hover:border-cyan-400 text-[11px] font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  <Navigation className="w-3 h-3 text-cyan-400" />
                  {dest.label}
                </button>
              ))}
              {jetAutopilotDest && (
                <button
                  type="button"
                  onClick={onJetCancelAutopilot}
                  className="px-2.5 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
                >
                  Take Manual Control
                </button>
              )}
            </div>
          </div>
        </div>
      </>
    );
  }

  const updateWheelFromDelta = (clientX: number) => {
    const dx = clientX - wheelStartXRef.current;
    const normalized = Math.max(-1, Math.min(1, -dx / 56));
    setWheelSteer(normalized);
    onSteer(normalized);
  };

  const releaseWheel = (e?: React.PointerEvent<HTMLDivElement>) => {
    if (e && wheelPointerIdRef.current !== e.pointerId) return;
    wheelPointerIdRef.current = null;
    setWheelSteer(0);
    onSteer(0);
  };

  const carHealth = Math.round(car.health ?? 100);
  const paddedSpeed = Math.min(999, Math.max(0, Math.round(speedKmh))).toString().padStart(3, '0');
  const paddedOdo = odometerKm.toString().padStart(9, '0');
  // 160-degree orange-red RPM arc on the right side of the circular speedometer
  const rpmRadius = 46;
  const rpmArcLen = 128;
  const activeRpmFill = Math.max(0.04, rpmPct / 100);

  return (
    <>
      {/* TOP-RIGHT: CAR SIMULATOR 2 WHITE-RIMMED CIRCULAR SPEEDOMETER DIAL (NO FUEL ICON/BAR) */}
      <div className={`absolute ${dialTopOffset} right-3 z-20 flex items-start gap-2 select-none pointer-events-auto`}>
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-start gap-2">
            <button
              type="button"
              onClick={onCycleCameraMode}
              title={`Camera View: ${cameraMode} (V)`}
              className="w-9 h-9 rounded-full bg-slate-900/70 border border-white/65 hover:border-amber-400 flex flex-col items-center justify-center text-white shadow-lg cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span className="text-[7px] font-extrabold uppercase leading-none mt-0.5">V</span>
            </button>

            <div
              className={`relative w-24 h-24 sm:w-28 sm:h-28 rounded-full border-[3px] bg-gradient-to-b from-slate-800/80 via-slate-900/78 to-slate-950/88 ring-2 ring-inset ring-white/20 shadow-2xl flex flex-col items-center justify-center overflow-hidden transition-colors ${
                car.boosting
                  ? 'border-cyan-300 shadow-cyan-500/35'
                  : rpmPct >= 88
                    ? 'border-rose-400 shadow-rose-500/35'
                    : 'border-white/90'
              }`}
            >
              {/* Orange-Red RPM Arc & Ticks on right edge */}
              <svg viewBox="0 0 112 112" className="absolute inset-0 w-full h-full pointer-events-none">
                <circle
                  cx="56"
                  cy="56"
                  r="51"
                  fill="none"
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="1"
                />
                <path
                  d="M 56 10 A 46 46 0 0 1 88 94"
                  fill="none"
                  stroke="rgba(255,255,255,0.18)"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                <path
                  d="M 56 10 A 46 46 0 0 1 88 94"
                  fill="none"
                  stroke={car.boosting ? '#22d3ee' : rpmPct >= 88 ? '#ef4444' : '#f97316'}
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={rpmArcLen}
                  strokeDashoffset={rpmArcLen * (1 - activeRpmFill)}
                  style={{ transition: 'stroke-dashoffset 75ms linear' }}
                />
                {[0, 1, 2, 3, 4, 5, 6, 7].map((tick) => {
                  const deg = -82 + tick * 20;
                  const rad = (deg * Math.PI) / 180;
                  const x1 = 56 + Math.cos(rad) * (rpmRadius - 4);
                  const y1 = 56 + Math.sin(rad) * (rpmRadius - 4);
                  const x2 = 56 + Math.cos(rad) * (rpmRadius + 1);
                  const y2 = 56 + Math.sin(rad) * (rpmRadius + 1);
                  return (
                    <line
                      key={tick}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={tick >= 6 ? '#ef4444' : '#fb923c'}
                      strokeWidth="1.6"
                    />
                  );
                })}
              </svg>

              <div className="relative z-10 flex flex-col items-center leading-none">
                <span className="text-[8px] font-extrabold tracking-widest text-slate-200 uppercase">
                  KM/H
                </span>
                <span className="font-mono-num text-xl sm:text-[25px] font-black text-white tracking-tight my-0.5">
                  {paddedSpeed}
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded font-mono-num text-[10px] font-black border ${
                    car.gear === 'R'
                      ? 'bg-rose-500/80 border-rose-200 text-white'
                      : car.gear === 'P'
                        ? 'bg-amber-400 border-white text-slate-950'
                        : car.gear === 'D'
                          ? 'bg-emerald-500/85 border-emerald-200 text-slate-950'
                          : 'bg-sky-500/85 border-sky-200 text-slate-950'
                  }`}
                >
                  {car.gearLabel || car.gear}
                </span>
                <span className="font-mono-num text-[8px] font-bold tracking-wider text-slate-300 mt-1">
                  {paddedOdo}
                </span>
                {(weather === 'rain' || weather === 'storm' || weather === 'fog') && (
                  <span className="text-[7px] font-bold uppercase text-sky-300 mt-0.5">{weather}</span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onRecenterCamera}
              title="Reset / Center Camera"
              className="w-9 h-9 rounded-full bg-slate-900/70 border border-white/65 hover:border-amber-400 flex items-center justify-center text-white shadow-lg cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Compact GTA SA-style Radio + Horn + Car Tools icon strip tucked under speedometer */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onCycleRadio}
              onDoubleClick={onOpenPhoneRadio}
              title={
                car.radioStation === 'off'
                  ? 'Radio Off (R to tune in)'
                  : `${stationMeta.frequency} ${stationDef.name} · ${activeSeg ? activeSeg.title : stationDef.trackTitle} (R to cycle)`
              }
              className="flex items-center gap-1.5 h-9 px-2.5 rounded-full bg-slate-900/75 border border-white/40 hover:border-amber-400 text-white shadow-lg cursor-pointer whitespace-nowrap"
            >
              <Radio className="w-3.5 h-3.5 shrink-0" style={{ color: activeSeg?.accent || stationDef.accent }} />
              <span className="text-[10px] font-extrabold max-w-[68px] truncate">
                {car.radioStation === 'off' ? 'OFF' : stationDef.shortName}
              </span>
              {car.radioStation !== 'off' && (
                <span className="hidden sm:flex items-end gap-0.5 h-2.5">
                  {radioBars.slice(0, 3).map((val, idx) => (
                    <span
                      key={idx}
                      className="w-0.5 rounded-t-sm"
                      style={{
                        height: `${Math.max(25, Math.round(val * 100))}%`,
                        backgroundColor: activeSeg?.accent || stationDef.accent,
                      }}
                    />
                  ))}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onHonkHorn}
              title="Horn (H)"
              className="w-9 h-9 rounded-full bg-slate-900/75 border border-white/40 hover:bg-amber-500 hover:text-slate-950 flex items-center justify-center text-white shadow-lg cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setCarMenuOpen((o) => !o)}
              title="Car Controls (Lights, Engine, Doors, Signals)"
              className={`w-9 h-9 rounded-full border flex items-center justify-center shadow-lg cursor-pointer ${
                carMenuOpen
                  ? 'bg-amber-400 border-white text-slate-950'
                  : 'bg-slate-900/75 border-white/40 hover:border-amber-400 text-white'
              }`}
            >
              {carMenuOpen ? <X className="w-4 h-4" /> : <SlidersHorizontal className="w-3.5 h-3.5" />}
            </button>
          </div>

          {carMenuOpen && (
            <div className="p-2 rounded-2xl bg-[#0b1018]/95 border border-white/25 shadow-2xl grid grid-cols-4 gap-1.5 w-[210px]">
              <button
                type="button"
                onClick={onToggleEngine}
                title="Engine Ignition (I)"
                className={`p-2 rounded-xl border flex flex-col items-center gap-0.5 text-[9px] font-bold cursor-pointer ${
                  car.engineOn
                    ? 'bg-emerald-500/30 border-emerald-300/70 text-emerald-200'
                    : 'bg-slate-800/80 border-white/15 text-slate-300'
                }`}
              >
                <Power className="w-3.5 h-3.5" />
                <span>Eng</span>
              </button>
              <button
                type="button"
                onClick={onCycleHeadlights}
                title={`Headlights: ${car.headlightMode} (L)`}
                className={`p-2 rounded-xl border flex flex-col items-center gap-0.5 text-[9px] font-bold cursor-pointer ${
                  car.headlightMode === 'high'
                    ? 'bg-sky-400/35 border-sky-200 text-sky-100'
                    : car.headlightsActive
                      ? 'bg-amber-400/30 border-amber-300 text-amber-200'
                      : 'bg-slate-800/80 border-white/15 text-slate-300'
                }`}
              >
                <Lightbulb className="w-3.5 h-3.5" />
                <span>Light</span>
              </button>
              <button
                type="button"
                onClick={onToggleDoors}
                title="Doors (O)"
                className={`p-2 rounded-xl border flex flex-col items-center gap-0.5 text-[9px] font-bold cursor-pointer ${
                  car.doorsOpen
                    ? 'bg-amber-400/35 border-amber-300 text-amber-200'
                    : 'bg-slate-800/80 border-white/15 text-slate-300'
                }`}
              >
                <DoorOpen className="w-3.5 h-3.5" />
                <span>Door</span>
              </button>
              <button
                type="button"
                onClick={onToggleLock}
                title="Lock (K)"
                className={`p-2 rounded-xl border flex flex-col items-center gap-0.5 text-[9px] font-bold cursor-pointer ${
                  car.locked
                    ? 'bg-rose-500/40 border-rose-300 text-rose-100'
                    : 'bg-slate-800/80 border-white/15 text-slate-300'
                }`}
              >
                {car.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                <span>Lock</span>
              </button>
              <button
                type="button"
                onClick={onToggleLeftSignal}
                title="Left Indicator (Z)"
                className={`p-2 rounded-xl border text-[10px] font-black cursor-pointer ${
                  car.leftSignal
                    ? 'bg-amber-400 border-white text-slate-950'
                    : 'bg-slate-800/80 border-white/15 text-white'
                }`}
              >
                ◀ L
              </button>
              <button
                type="button"
                onClick={onToggleHazards}
                title="Hazard Lights (X)"
                className={`p-2 rounded-xl border flex items-center justify-center cursor-pointer ${
                  car.hazards
                    ? 'bg-rose-500/80 border-white text-white'
                    : 'bg-slate-800/80 border-white/15 text-white'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onToggleRightSignal}
                title="Right Indicator (C)"
                className={`p-2 rounded-xl border text-[10px] font-black cursor-pointer ${
                  car.rightSignal
                    ? 'bg-amber-400 border-white text-slate-950'
                    : 'bg-slate-800/80 border-white/15 text-white'
                }`}
              >
                R ▶
              </button>
              <button
                type="button"
                onClick={onToggleWipers}
                title="Wipers (P)"
                className={`p-2 rounded-xl border text-[9px] font-bold cursor-pointer ${
                  car.wipersOn
                    ? 'bg-sky-500/40 border-sky-300 text-sky-100'
                    : 'bg-slate-800/80 border-white/15 text-slate-300'
                }`}
              >
                Wipe
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenPhoneRadio();
                  setCarMenuOpen(false);
                }}
                className="col-span-4 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[10px] font-extrabold cursor-pointer"
              >
                Open Full Radio Tuner
              </button>
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM-LEFT: LARGE TRANSLUCENT ROUNDED-SQUARE ◀ / ▶ STEERING BUTTONS */}
      {!dockCollapsed && (
        <div
          className={`absolute left-3 ${hasMinimapLeft ? 'sm:left-[176px]' : ''} ${bottomOffset} z-20 flex flex-col items-start gap-2 select-none`}
        >
          <div className="flex items-center gap-1 rounded-lg bg-slate-900/65 border border-white/30 p-0.5 text-[10px] font-bold">
            {(['arrows', 'wheel', 'tilt'] as ControlMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  onChangeControlMode(mode);
                  setWheelSteer(0);
                  onSteer(0);
                }}
                className={`px-2 py-0.5 rounded-md cursor-pointer whitespace-nowrap capitalize ${
                  controlMode === mode
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          {controlMode === 'wheel' ? (
            <div className="p-2 rounded-2xl bg-slate-900/65 border border-white/35 shadow-xl flex flex-col items-center">
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  wheelPointerIdRef.current = e.pointerId;
                  wheelStartXRef.current = e.clientX;
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // ignore synthetic pointer capture errors
                  }
                  setWheelSteer(0);
                  onSteer(0);
                }}
                onPointerMove={(e) => {
                  if (wheelPointerIdRef.current !== e.pointerId) return;
                  e.stopPropagation();
                  updateWheelFromDelta(e.clientX);
                }}
                onPointerUp={(e) => releaseWheel(e)}
                onPointerCancel={(e) => releaseWheel(e)}
                className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full flex items-center justify-center touch-none cursor-grab active:cursor-grabbing"
                title="Drag Left or Right to Steer"
              >
                <svg
                  viewBox="0 0 100 100"
                  className="w-full h-full transition-transform duration-75"
                  style={{ transform: `rotate(${-wheelSteer * 115}deg)` }}
                >
                  <circle cx="50" cy="50" r="42" fill="none" stroke="#1e293b" strokeWidth="12" />
                  <circle cx="50" cy="50" r="42" fill="none" stroke="#94a3b8" strokeWidth="8" />
                  <rect x="46" y="4" width="8" height="10" rx="2" fill="#f59e0b" />
                  <path d="M12 50 L40 50" stroke="#475569" strokeWidth="9" strokeLinecap="round" />
                  <path d="M60 50 L88 50" stroke="#475569" strokeWidth="9" strokeLinecap="round" />
                  <path d="M50 60 L50 88" stroke="#475569" strokeWidth="9" strokeLinecap="round" />
                  <circle cx="50" cy="50" r="14" fill="#0f172a" stroke="#f59e0b" strokeWidth="2.5" />
                  <text x="50" y="53" textAnchor="middle" fill="#f8fafc" fontSize="8.5" fontWeight="bold">
                    2K
                  </text>
                </svg>
              </div>
              <div className="flex items-center justify-between w-full px-1 text-[10px] font-bold text-slate-300">
                <span className={wheelSteer > 0.12 ? 'text-amber-400' : ''}>◀ LEFT</span>
                <span className={wheelSteer < -0.12 ? 'text-amber-400' : ''}>RIGHT ▶</span>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-1.5 touch-none">
              {controlMode === 'tilt' && (
                <div className="px-2 py-0.5 rounded bg-slate-900/65 text-[10px] font-semibold text-amber-300 text-center">
                  Tilt Device or Tap Arrows
                </div>
              )}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {
                      // ignore
                    }
                    setWheelSteer(1);
                    onSteer(1);
                  }}
                  onPointerUp={() => {
                    setWheelSteer(0);
                    onSteer(0);
                  }}
                  onPointerLeave={() => {
                    setWheelSteer(0);
                    onSteer(0);
                  }}
                  onPointerCancel={() => {
                    setWheelSteer(0);
                    onSteer(0);
                  }}
                  aria-label="Steer Left"
                  className={`w-16 h-16 sm:w-[74px] sm:h-[74px] rounded-2xl border-2 flex items-center justify-center text-2xl font-black shadow-lg touch-none cursor-pointer transition-transform ${
                    wheelSteer > 0.5
                      ? 'bg-amber-400/90 border-white text-slate-950 scale-95'
                      : 'bg-slate-200/25 border-white/65 text-white hover:bg-slate-200/35'
                  }`}
                >
                  ◀
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {
                      // ignore
                    }
                    setWheelSteer(-1);
                    onSteer(-1);
                  }}
                  onPointerUp={() => {
                    setWheelSteer(0);
                    onSteer(0);
                  }}
                  onPointerLeave={() => {
                    setWheelSteer(0);
                    onSteer(0);
                  }}
                  onPointerCancel={() => {
                    setWheelSteer(0);
                    onSteer(0);
                  }}
                  aria-label="Steer Right"
                  className={`w-16 h-16 sm:w-[74px] sm:h-[74px] rounded-2xl border-2 flex items-center justify-center text-2xl font-black shadow-lg touch-none cursor-pointer transition-transform ${
                    wheelSteer < -0.5
                      ? 'bg-amber-400/90 border-white text-slate-950 scale-95'
                      : 'bg-slate-200/25 border-white/65 text-white hover:bg-slate-200/35'
                  }`}
                >
                  ▶
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Bottom-center intentionally kept completely open (GTA San Andreas style) */}

      {/* BOTTOM-RIGHT: COMPACT D-N-P-R + BOOST + CAR HEALTH + RIBBED BRAKE & GAS PEDALS */}
      <div className={`absolute right-3 ${bottomOffset} z-20 flex flex-col items-end gap-2 max-w-[94vw] select-none`}>
        {car.gear === 'P' && gasHeld && (
          <div className="px-3 py-1 rounded-lg bg-amber-500 text-slate-950 text-[11px] font-bold shadow-lg whitespace-nowrap">
            Car is in PARK (P) — Put Gear to D to Drive or R to Reverse!
          </div>
        )}
        {car.gear === 'N' && gasHeld && (
          <div className="px-3 py-1 rounded-lg bg-sky-500 text-slate-950 text-[11px] font-bold shadow-lg whitespace-nowrap">
            NEUTRAL (N) — Shift to D (Drive) or R (Reverse)!
          </div>
        )}

        {/* Compact GTA SA-style Status, Exit Car & Gear Controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onExitCar}
            title="Exit Car (F)"
            aria-label="Exit Car"
            className="w-11 h-11 rounded-full bg-rose-600/90 hover:bg-rose-500 border-2 border-white/80 text-white shadow-xl flex flex-col items-center justify-center cursor-pointer transition-transform active:scale-95"
          >
            <LogOut className="w-4 h-4" />
            <span className="text-[7px] font-black uppercase leading-none mt-0.5">EXIT</span>
          </button>

          <div className="flex items-center gap-1.5 px-2 py-1 rounded-xl bg-slate-900/70 border border-white/25 shadow-lg">
            <div className="flex items-center gap-1">
              {GEAR_SLOTS.map((slot) => {
                const active = car.gear === slot.id;
                const activeCls =
                  slot.id === 'D'
                    ? 'bg-emerald-500 border-emerald-200 text-slate-950'
                    : slot.id === 'P'
                      ? 'bg-amber-400 border-white text-slate-950'
                      : slot.id === 'R'
                        ? 'bg-rose-500 border-rose-200 text-white'
                        : 'bg-sky-500 border-sky-200 text-slate-950';
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => onChangeGear(slot.id)}
                    title={`${slot.id} — ${slot.hint}`}
                    className={`w-7 h-7 rounded-lg border text-xs font-black cursor-pointer ${
                      active
                        ? activeCls
                        : 'bg-slate-800/80 border-white/20 text-slate-200 hover:border-white/60'
                    }`}
                  >
                    {slot.id}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onPointerDown={() => onBoost(true)}
              onPointerUp={() => onBoost(false)}
              onPointerLeave={() => onBoost(false)}
              onPointerCancel={() => onBoost(false)}
              title="Turbo Boost (Shift)"
              className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-black cursor-pointer touch-none ${
                car.boosting
                  ? 'bg-cyan-400 border-white text-slate-950'
                  : 'bg-slate-800/80 border-sky-400/50 text-sky-300'
              }`}
            >
              <Zap className="w-3 h-3" />
              <span>{car.boost}%</span>
            </button>

            <div
              title="Car Health — Fix Car at Dealership / Garage"
              className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800/80 border border-white/15 text-[10px] font-mono-num font-bold"
            >
              <Wrench className={`w-3 h-3 ${carHealth < 50 ? 'text-rose-400' : 'text-emerald-400'}`} />
              <span className={carHealth < 50 ? 'text-rose-300' : 'text-emerald-300'}>{carHealth}%</span>
            </div>
          </div>
        </div>

        {/* RIBBED PEDALS: WIDE BRAKE PEDAL (LEFT) + TALL GAS PEDAL (RIGHT) */}
        <div className="flex items-end gap-3 touch-none">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
              setBrakeHeld(true);
              onBrake(true);
            }}
            onPointerUp={() => {
              setBrakeHeld(false);
              onBrake(false);
            }}
            onPointerCancel={() => {
              setBrakeHeld(false);
              onBrake(false);
            }}
            onPointerLeave={() => {
              setBrakeHeld(false);
              onBrake(false);
            }}
            aria-label="Brake Pedal"
            title="BRAKE (Stop Car)"
            className={`w-16 h-16 sm:w-20 sm:h-18 rounded-2xl border-2 flex flex-col items-center justify-center gap-1.5 px-2.5 py-2 shadow-xl transition-transform touch-none cursor-pointer ${
              brakeHeld
                ? 'bg-rose-500/90 border-white scale-95'
                : 'bg-slate-200/35 border-white/75 hover:bg-slate-200/45'
            }`}
          >
            <div className="w-full h-1.5 rounded-full bg-slate-950/80" />
            <div className="w-4/5 h-1.5 rounded-full bg-slate-950/80" />
            <div className="w-3/5 h-1.5 rounded-full bg-slate-950/80" />
            <span className="text-[9px] font-black tracking-wider text-white">BRAKE</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
              setGasHeld(true);
              onGas(true);
            }}
            onPointerUp={() => {
              setGasHeld(false);
              onGas(false);
            }}
            onPointerCancel={() => {
              setGasHeld(false);
              onGas(false);
            }}
            onPointerLeave={() => {
              setGasHeld(false);
              onGas(false);
            }}
            aria-label="Gas Pedal"
            title="GAS (Accelerate)"
            className={`w-16 h-24 sm:w-20 sm:h-28 rounded-2xl border-2 flex flex-col items-center justify-between px-2.5 py-2.5 shadow-xl transition-transform touch-none cursor-pointer ${
              gasHeld
                ? 'bg-emerald-400 border-white scale-95'
                : 'bg-slate-100/85 border-white hover:bg-white'
            }`}
          >
            <div className="w-full space-y-1.5">
              <div className="w-full h-1.5 rounded-full bg-slate-900" />
              <div className="w-full h-1.5 rounded-full bg-slate-900" />
              <div className="w-full h-1.5 rounded-full bg-slate-900" />
              <div className="w-full h-1.5 rounded-full bg-slate-900" />
              <div className="w-full h-1.5 rounded-full bg-slate-900" />
            </div>
            <span className="text-[9px] font-black tracking-wider text-slate-900">GAS</span>
          </button>
        </div>
      </div>
    </>
  );
};
