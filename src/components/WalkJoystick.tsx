import React, { useEffect, useRef, useState } from 'react';

interface WalkJoystickProps {
  canSprint: boolean;
  onMove: (x: number, y: number) => void;
}

const MAX_RADIUS = 42;

export const WalkJoystick: React.FC<WalkJoystickProps> = ({ canSprint, onMove }) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState<{ x: number; y: number; mag: number }>({
    x: 0,
    y: 0,
    mag: 0,
  });

  useEffect(() => {
    return () => {
      onMove(0, 0);
    };
  }, [onMove]);

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const rawDx = clientX - cx;
    const rawDy = clientY - cy;
    const dist = Math.hypot(rawDx, rawDy);
    const clamped = Math.min(MAX_RADIUS, dist);
    const angle = Math.atan2(rawDy, rawDx);
    const px = dist > 0.01 ? Math.cos(angle) * clamped : 0;
    const py = dist > 0.01 ? Math.sin(angle) * clamped : 0;

    const normX = px / MAX_RADIUS;
    const normY = -py / MAX_RADIUS;
    const mag = Math.min(1, clamped / MAX_RADIUS);

    setKnob({ x: px, y: py, mag });
    onMove(normX, normY);
  };

  const resetStick = (e?: React.PointerEvent<HTMLDivElement>) => {
    if (e && pointerIdRef.current !== e.pointerId) return;
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0, mag: 0 });
    onMove(0, 0);
  };

  const isRunning = canSprint && knob.mag >= 0.78;
  const isActive = knob.mag > 0.06;

  return (
    <div className="flex flex-col items-center gap-1 select-none touch-none">
      <div
        ref={padRef}
        role="slider"
        aria-label="Walk Joystick"
        aria-valuetext={isRunning ? 'Running' : isActive ? 'Walking' : 'Idle'}
        onPointerDown={(e) => {
          e.stopPropagation();
          pointerIdRef.current = e.pointerId;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore synthetic capture errors
          }
          updateFromClient(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          e.stopPropagation();
          updateFromClient(e.clientX, e.clientY);
        }}
        onPointerUp={resetStick}
        onPointerCancel={resetStick}
        className={`relative w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[#0f131b]/90 border-2 shadow-2xl flex items-center justify-center touch-none cursor-grab active:cursor-grabbing transition-colors ${
          isRunning
            ? 'border-amber-400'
            : isActive
              ? 'border-amber-500/70'
              : 'border-slate-700/90'
        }`}
      >
        {/* Outer Sprint Guide Ring */}
        <div
          aria-hidden="true"
          className="absolute inset-2.5 rounded-full border border-dashed border-slate-700/80 pointer-events-none"
        />

        {/* Subtle 4-way Directional Ticks */}
        <span className="absolute top-1.5 text-[9px] font-bold text-slate-500 pointer-events-none">
          ▲
        </span>
        <span className="absolute bottom-1.5 text-[9px] font-bold text-slate-500 pointer-events-none">
          ▼
        </span>
        <span className="absolute left-2 text-[9px] font-bold text-slate-500 pointer-events-none">
          ◀
        </span>
        <span className="absolute right-2 text-[9px] font-bold text-slate-500 pointer-events-none">
          ▶
        </span>

        {/* Draggable Thumb Knob */}
        <div
          style={{
            transform: `translate(${knob.x}px, ${knob.y}px)`,
          }}
          className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full border-2 shadow-lg flex items-center justify-center pointer-events-none transition-colors ${
            isRunning
              ? 'bg-amber-400 border-amber-100 text-slate-950'
              : isActive
                ? 'bg-amber-500 border-amber-200 text-slate-950'
                : 'bg-slate-800 border-slate-500 text-slate-200'
          }`}
        >
          <span className="text-[10px] font-extrabold tracking-wide">
            {isRunning ? 'RUN' : isActive ? 'WALK' : 'MOVE'}
          </span>
        </div>
      </div>
    </div>
  );
};
