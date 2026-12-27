import React, { useEffect, useRef, useState } from 'react';
import { NPC_HOUSE_CATALOG, PROTAGONISTS } from '../game/catalog';
import { ActiveMission, ProtagonistId, ProtagonistRuntimeState, RemotePlayerState } from '../game/types';
import { ROAD_SEGMENTS, WORLD_BOUND, WORLD_POIS } from '../game/worldData';

interface MinimapProps {
  playerX: number;
  playerZ: number;
  playerRotY: number;
  mission: ActiveMission | null;
  remotePlayers: RemotePlayerState[];
  fleetPositions: Array<{ id: string; x: number; z: number; plate: string }>;
  ownedHouses?: string[];
  activeProtagonistId?: ProtagonistId;
  protagonistStates?: Record<ProtagonistId, ProtagonistRuntimeState>;
  waypoint?: { x: number; z: number; label: string } | null;
  compact?: boolean;
  onQuickMapClick: () => void;
}

const ZOOM_LEVELS = [
  { span: WORLD_BOUND * 2, label: 'ALL' },
  { span: 480, label: '2x' },
  { span: 260, label: '4x' },
  { span: 140, label: '6x' },
];

export const Minimap: React.FC<MinimapProps> = ({
  playerX,
  playerZ,
  playerRotY,
  mission,
  remotePlayers,
  fleetPositions,
  ownedHouses = [],
  activeProtagonistId,
  protagonistStates,
  waypoint = null,
  compact = false,
  onQuickMapClick,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [zoomIdx, setZoomIdx] = useState(1); // Default 2x street-district radar
  const size = compact ? 108 : 156;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(size * dpr) || canvas.height !== Math.round(size * dpr)) {
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const half = size / 2;
    const zoomCfg = ZOOM_LEVELS[zoomIdx] || ZOOM_LEVELS[0];
    const worldSpan = zoomCfg.span;
    const scale = size / worldSpan;
    const isFullView = zoomIdx === 0;
    const originX = isFullView ? 0 : playerX;
    const originZ = isFullView ? 0 : playerZ;

    const toMapX = (wx: number) => half + (wx - originX) * scale;
    const toMapY = (wz: number) => half + (wz - originZ) * scale;

    ctx.clearRect(0, 0, size, size);

    // Background Limpopo Bushveld terrain
    ctx.fillStyle = '#0f1621';
    ctx.fillRect(0, 0, size, size);

    // Subtle tactical coordinate grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 0.75;
    for (let g = 1; g < 4; g++) {
      const pos = (size / 4) * g;
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, size);
      ctx.moveTo(0, pos);
      ctx.lineTo(size, pos);
      ctx.stroke();
    }

    // 5 Limpopo District Shading
    ctx.fillStyle = 'rgba(168, 85, 247, 0.14)'; // Vhembe (North)
    ctx.fillRect(toMapX(-425), toMapY(-425), 850 * scale, 185 * scale);

    ctx.fillStyle = 'rgba(16, 185, 129, 0.14)'; // Mopani & Kruger (East)
    ctx.fillRect(toMapX(165), toMapY(-240), 260 * scale, 415 * scale);

    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)'; // Waterberg (West)
    ctx.fillRect(toMapX(-425), toMapY(-240), 260 * scale, 665 * scale);

    ctx.fillStyle = 'rgba(249, 115, 22, 0.14)'; // Sekhukhune (South-East)
    ctx.fillRect(toMapX(-165), toMapY(175), 590 * scale, 250 * scale);

    ctx.fillStyle = 'rgba(250, 204, 21, 0.12)'; // Capricorn Heart
    ctx.fillRect(toMapX(-165), toMapY(-240), 330 * scale, 415 * scale);

    // Golden Coast Sand Beach & Turquoise Indian Ocean (East Coast)
    ctx.fillStyle = 'rgba(230, 200, 138, 0.65)';
    ctx.fillRect(toMapX(351), toMapY(26), 34 * scale, 300 * scale);
    ctx.fillStyle = 'rgba(13, 148, 178, 0.72)';
    ctx.fillRect(toMapX(385), toMapY(24), 120 * scale, 306 * scale);
    // Wooden Pier
    ctx.fillStyle = '#92400e';
    ctx.fillRect(toMapX(382), toMapY(159), 42 * scale, Math.max(2, 6 * scale));

    // Kyalami Raceway Oval Circuit (-257, -145)
    ctx.save();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = Math.max(3, 10.5 * scale);
    ctx.beginPath();
    ctx.roundRect(
      toMapX(-311),
      toMapY(-165),
      108 * scale,
      40 * scale,
      20 * scale
    );
    ctx.stroke();
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.6)';
    ctx.lineWidth = Math.max(1, 2 * scale);
    ctx.stroke();
    ctx.restore();

    // Letaba River running across Mopani & Kruger
    ctx.strokeStyle = 'rgba(14, 165, 233, 0.65)';
    ctx.lineWidth = Math.max(2.5, 14 * scale);
    ctx.beginPath();
    ctx.moveTo(toMapX(170), toMapY(18));
    ctx.quadraticCurveTo(toMapX(245), toMapY(4), toMapX(310), toMapY(25));
    ctx.lineTo(toMapX(455), toMapY(20));
    ctx.stroke();

    // Zimbabwe Border strip
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 2]);
    ctx.beginPath();
    ctx.moveTo(toMapX(-425), toMapY(-378));
    ctx.lineTo(toMapX(425), toMapY(-378));
    ctx.stroke();
    ctx.setLineDash([]);

    // Road casing for crisp contrast
    ctx.fillStyle = '#090d14';
    for (const r of ROAD_SEGMENTS) {
      const rx = toMapX(r.x - r.width / 2);
      const ry = toMapY(r.z - r.depth / 2);
      ctx.fillRect(rx - 0.5, ry - 0.5, Math.max(2.4, r.width * scale + 1), Math.max(2.4, r.depth * scale + 1));
    }

    // Roads
    ctx.fillStyle = '#475569';
    for (const r of ROAD_SEGMENTS) {
      const rx = toMapX(r.x - r.width / 2);
      const ry = toMapY(r.z - r.depth / 2);
      ctx.fillRect(rx, ry, Math.max(1.4, r.width * scale), Math.max(1.4, r.depth * scale));
    }

    // NPC Houses (subtle warm dots so every neighbour house is visible)
    ctx.fillStyle = 'rgba(251, 191, 36, 0.65)';
    for (const nh of NPC_HOUSE_CATALOG) {
      const mx = toMapX(nh.position[0]);
      const my = toMapY(nh.position[2]);
      if (mx < -6 || mx > size + 6 || my < -6 || my > size + 6) continue;
      ctx.fillRect(mx - 1.3, my - 1.3, 2.6, 2.6);
    }

    // EVERY POI (including Houses, Dealerships, Airports, Hotels, Mall, Petrol Stations, Raceway, Beach)
    for (const poi of WORLD_POIS) {
      const mx = toMapX(poi.x);
      const my = toMapY(poi.z);
      if (mx < -6 || mx > size + 6 || my < -6 || my > size + 6) continue;

      if (poi.type === 'house') {
        const owned = Boolean(poi.refId && ownedHouses.includes(poi.refId));
        ctx.fillStyle = owned ? '#10b981' : '#94a3b8';
        ctx.fillRect(mx - (owned ? 2.2 : 1.4), my - (owned ? 2.2 : 1.4), owned ? 4.4 : 2.8, owned ? 4.4 : 2.8);
        continue;
      }

      const isPetrol = poi.id.startsWith('poi_petrol_');
      ctx.fillStyle = isPetrol
        ? '#f97316'
        : poi.type === 'airport' || poi.type === 'jet_dealership'
          ? '#22d3ee'
          : poi.type === 'hotel'
            ? '#c084fc'
            : poi.type === 'mall'
              ? '#f59e0b'
              : poi.type === 'dealership'
                ? '#38bdf8'
                : poi.type === 'job_rank'
                  ? '#facc15'
                  : poi.type === 'food'
                    ? '#fb7185'
                    : '#10b981';
      ctx.beginPath();
      ctx.arc(
        mx,
        my,
        isPetrol || poi.type === 'airport' || poi.type === 'jet_dealership' || poi.type === 'hotel' || poi.type === 'mall'
          ? 2.8
          : 2.0,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    // Other 2 Playable Protagonists live dots
    if (activeProtagonistId && protagonistStates) {
      for (const p of PROTAGONISTS) {
        if (p.id === activeProtagonistId) continue;
        const st = protagonistStates[p.id];
        if (!st) continue;
        ctx.fillStyle = p.accentHex;
        ctx.beginPath();
        ctx.arc(toMapX(st.x), toMapY(st.z), 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Active NPC Fleet Taxis
    ctx.fillStyle = '#fef08a';
    for (const ft of fleetPositions) {
      ctx.fillRect(toMapX(ft.x) - 1.8, toMapY(ft.z) - 1.8, 3.6, 3.6);
    }

    // Remote Multiplayer Players
    ctx.fillStyle = '#38bdf8';
    for (const rp of remotePlayers) {
      ctx.beginPath();
      ctx.arc(toMapX(rp.x), toMapY(rp.z), 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    const drawRouteAndPin = (tx: number, tz: number, color: string) => {
      const mx = toMapX(tx);
      const my = toMapY(tz);
      const px = toMapX(playerX);
      const py = toMapY(playerZ);
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(mx, my);
      ctx.stroke();
      ctx.restore();

      const pad = 8;
      const clampedX = Math.max(pad, Math.min(size - pad, mx));
      const clampedY = Math.max(pad, Math.min(size - pad, my));
      ctx.strokeStyle = color;
      ctx.fillStyle = color === '#22d3ee' ? 'rgba(34,211,238,0.28)' : 'rgba(250,204,21,0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(clampedX, clampedY, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    };

    // Custom GPS Waypoint Pin
    if (waypoint) {
      drawRouteAndPin(waypoint.x, waypoint.z, '#22d3ee');
    }

    // Active Mission GPS Line & Yellow Checkpoint Marker
    if (mission) {
      const cp = mission.checkpoints[mission.checkpointIndex];
      if (cp) {
        drawRouteAndPin(cp.x, cp.z, '#facc15');
      }
    }

    // Local Player Arrow with crisp white/dark outline
    const px = toMapX(playerX);
    const py = toMapY(playerZ);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-playerRotY + Math.PI);
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(0, -6.4);
    ctx.lineTo(4.7, 4.7);
    ctx.lineTo(0, 2.1);
    ctx.lineTo(-4.7, 4.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Subtle North compass badge
    ctx.fillStyle = 'rgba(9, 13, 20, 0.88)';
    ctx.fillRect(size - 20, 5, 15, 15);
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
    ctx.lineWidth = 1;
    ctx.strokeRect(size - 20, 5, 15, 15);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', size - 12.5, 12.8);
  }, [playerX, playerZ, playerRotY, mission, remotePlayers, fleetPositions, ownedHouses, activeProtagonistId, protagonistStates, waypoint, zoomIdx, size]);

  const wpDist = waypoint ? Math.round(Math.hypot(waypoint.x - playerX, waypoint.z - playerZ)) : null;
  const currentZoomLabel = ZOOM_LEVELS[zoomIdx]?.label || 'ALL';

  return (
    <div className="relative rounded-xl overflow-hidden border border-slate-600/80 ring-1 ring-white/10 bg-[#0b0f17]/95 shadow-xl">
      <button
        type="button"
        onClick={onQuickMapClick}
        title="Open Full 2K Lifestyle World Map"
        className="block cursor-pointer hover:brightness-110 transition-all"
      >
        <canvas
          ref={canvasRef}
          width={size}
          height={size}
          style={{ width: size, height: size }}
          className="block"
        />
      </button>

      {/* Multi-step Radar Zoom Controls (- / label / +) */}
      <div className="absolute top-1.5 left-1.5 flex items-center gap-0.5 rounded bg-[#090d14]/92 border border-slate-600/90 p-0.5 shadow">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setZoomIdx((z) => Math.max(0, z - 1));
          }}
          disabled={zoomIdx === 0}
          aria-label="Zoom out minimap"
          title="Zoom out map"
          className="w-4 h-4 flex items-center justify-center rounded bg-slate-800/90 hover:bg-slate-700 disabled:opacity-35 text-[11px] font-black text-white leading-none cursor-pointer"
        >
          −
        </button>
        <span className="px-1 text-[8px] font-extrabold text-amber-300 tracking-tight select-none">
          {currentZoomLabel}
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setZoomIdx((z) => Math.min(ZOOM_LEVELS.length - 1, z + 1));
          }}
          disabled={zoomIdx === ZOOM_LEVELS.length - 1}
          aria-label="Zoom in minimap"
          title="Zoom in map"
          className="w-4 h-4 flex items-center justify-center rounded bg-slate-800/90 hover:bg-slate-700 disabled:opacity-35 text-[11px] font-black text-white leading-none cursor-pointer"
        >
          +
        </button>
      </div>

      <button
        type="button"
        onClick={onQuickMapClick}
        className="w-full flex items-center justify-between px-2 py-1 bg-[#090d14] border-t border-slate-800 text-[9px] sm:text-[10px] text-slate-300 cursor-pointer hover:text-white"
      >
        <span className="font-semibold tracking-tight truncate">
          {waypoint && wpDist !== null ? `GPS ${wpDist}m` : compact ? 'Map' : 'World Map (M)'}
        </span>
        <span className="font-mono-num text-amber-400 shrink-0 ml-1">
          {Math.round(playerX)},{Math.round(playerZ)}
        </span>
      </button>
    </div>
  );
};
