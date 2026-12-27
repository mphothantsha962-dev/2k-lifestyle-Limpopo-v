import React, { useMemo, useRef, useState } from 'react';
import {
  Building2,
  Car,
  Crosshair,
  Home,
  Hotel,
  MapPin,
  Minus,
  Navigation,
  Plane,
  Plus,
  RotateCcw,
  Search,
  Store,
  Users,
  X,
} from 'lucide-react';
import {
  AIRPORT_CATALOG,
  DEALERSHIP_CATALOG,
  HOTEL_CATALOG,
  HOUSE_CATALOG,
  NPC_HOUSE_CATALOG,
  PROTAGONISTS,
} from '../game/catalog';
import {
  ActiveMission,
  ProtagonistId,
  ProtagonistRuntimeState,
  RemotePlayerState,
} from '../game/types';
import { CASTLE_HILL_CENTER_X, CASTLE_HILL_CENTER_Z, ROAD_SEGMENTS, WORLD_BOUND, WORLD_POIS } from '../game/worldData';

export interface MapWaypoint {
  x: number;
  z: number;
  label: string;
}

export type MapCategory =
  | 'all'
  | 'town'
  | 'house'
  | 'npc_house'
  | 'shop_biz'
  | 'vehicle'
  | 'civic'
  | 'hotel';

export type MapDistrictFilter =
  | 'all'
  | 'capricorn'
  | 'vhembe'
  | 'mopani'
  | 'sekhukhune'
  | 'waterberg';

interface MapPlace {
  id: string;
  label: string;
  subtitle: string;
  district: string;
  districtKey: Exclude<MapDistrictFilter, 'all'>;
  category: Exclude<MapCategory, 'all'>;
  x: number;
  z: number;
  color: string;
  owned?: boolean;
  refId?: string;
}

interface LimpopoWorldMapProps {
  playerX: number;
  playerZ: number;
  playerRotY: number;
  ownedHouses: string[];
  activeProtagonistId: ProtagonistId;
  protagonistStates: Record<ProtagonistId, ProtagonistRuntimeState>;
  activeMission: ActiveMission | null;
  remotePlayers: RemotePlayerState[];
  fleetPositions: Array<{ id: string; x: number; z: number; plate: string }>;
  waypoint: MapWaypoint | null;
  onSetWaypoint: (wp: MapWaypoint | null) => void;
  onFastTravel: (x: number, z: number, label: string) => void;
  onClose: () => void;
}

const TOWN_LANDMARKS: Array<{
  id: string;
  label: string;
  subtitle: string;
  district: string;
  districtKey: Exclude<MapDistrictFilter, 'all'>;
  x: number;
  z: number;
}> = [
  { id: 'town_polokwane', label: 'Polokwane City', subtitle: 'Provincial capital, CBD towers & Mall of the North', district: 'Polokwane · Capricorn', districtKey: 'capricorn', x: 8, z: -6 },
  { id: 'town_tibane', label: 'Tibane Village', subtitle: 'Home village, corner spaza, taxi rank & stadium', district: 'Tibane · Capricorn', districtKey: 'capricorn', x: -135, z: 102 },
  { id: 'town_seshego', label: 'Seshego Township', subtitle: 'Car wash, shisanyama, taxi routes & family homes', district: 'Seshego · Capricorn', districtKey: 'capricorn', x: -68, z: 58 },
  { id: 'town_gamatlala', label: 'Ga-Matlala Village', subtitle: 'Farming village, dirt trails & roaming livestock', district: 'Ga-Matlala · Capricorn', districtKey: 'capricorn', x: -140, z: -58 },
  { id: 'town_lebowakgomo', label: 'Lebowakgomo', subtitle: 'Southern Capricorn residential & civic town', district: 'Lebowakgomo · Capricorn', districtKey: 'capricorn', x: 65, z: 122 },
  { id: 'town_musina', label: 'Musina & Beitbridge', subtitle: 'Northern border town, baobabs & Zimbabwe crossing', district: 'Musina · Vhembe', districtKey: 'vhembe', x: 0, z: -332 },
  { id: 'town_thohoyandou', label: 'Thohoyandou', subtitle: 'Vhembe cultural capital, UniVen & Vhembe Airport', district: 'Thohoyandou · Vhembe', districtKey: 'vhembe', x: 185, z: -330 },
  { id: 'town_makhado', label: 'Makhado', subtitle: 'Soutpansberg mountain town & scenic pass', district: 'Makhado · Vhembe', districtKey: 'vhembe', x: -185, z: -330 },
  { id: 'town_malamulele', label: 'Malamulele', subtitle: 'Eastern Vhembe village & highway corridor', district: 'Malamulele · Vhembe', districtKey: 'vhembe', x: 315, z: -330 },
  { id: 'town_phalaborwa', label: 'Phalaborwa', subtitle: 'Kruger National Park Gate & Mopani bushveld', district: 'Phalaborwa · Mopani', districtKey: 'mopani', x: 265, z: -205 },
  { id: 'town_giyani', label: 'Giyani', subtitle: 'Xitsonga heritage town & street markets', district: 'Giyani · Mopani', districtKey: 'mopani', x: 250, z: -182 },
  { id: 'town_tzaneen', label: 'Tzaneen', subtitle: 'Banana farms, mountain hotel & lush valley', district: 'Tzaneen · Mopani', districtKey: 'mopani', x: 255, z: -98 },
  { id: 'town_letaba', label: 'Letaba River', subtitle: 'Scenic river bridge crossing & wildlife trails', district: 'Letaba · Mopani', districtKey: 'mopani', x: 260, z: 22 },
  { id: 'town_burgersfort', label: 'Burgersfort', subtitle: 'Sekhukhune platinum mining hub & dealership', district: 'Burgersfort · Sekhukhune', districtKey: 'sekhukhune', x: 285, z: 242 },
  { id: 'town_steelpoort', label: 'Steelpoort', subtitle: 'Mining valley corridor & industrial haulage', district: 'Steelpoort · Sekhukhune', districtKey: 'sekhukhune', x: 182, z: 270 },
  { id: 'town_janefurse', label: 'Jane Furse', subtitle: 'Central Sekhukhune town along southern belt', district: 'Jane Furse · Sekhukhune', districtKey: 'sekhukhune', x: 45, z: 215 },
  { id: 'town_groblersdal', label: 'Groblersdal', subtitle: 'Southern farming hub & highway junction', district: 'Groblersdal · Sekhukhune', districtKey: 'sekhukhune', x: -75, z: 295 },
  { id: 'town_mokopane', label: 'Mokopane', subtitle: 'Waterberg platinum gateway on N1 West', district: 'Mokopane · Waterberg', districtKey: 'waterberg', x: -245, z: 0 },
  { id: 'town_lephalale', label: 'Lephalale', subtitle: 'Medupi Power Station & coal haulage corridor', district: 'Lephalale · Waterberg', districtKey: 'waterberg', x: -280, z: -245 },
  { id: 'town_thabazimbi', label: 'Thabazimbi', subtitle: 'Iron-ore mountains & western bushveld road', district: 'Thabazimbi · Waterberg', districtKey: 'waterberg', x: -315, z: -102 },
  { id: 'town_modimolle', label: 'Modimolle', subtitle: 'Heart of Waterberg farms & warm slopes', district: 'Modimolle · Waterberg', districtKey: 'waterberg', x: -255, z: 168 },
  { id: 'town_belabela', label: 'Bela-Bela', subtitle: 'Warm Baths Resort, hotel & private airstrip', district: 'Bela-Bela · Waterberg', districtKey: 'waterberg', x: -240, z: 282 },
  { id: 'town_golden_beach', label: 'Golden Coast Beach', subtitle: 'Ocean boardwalk, wooden pier, yachts & swimming waves', district: 'Golden Coast · East Ocean', districtKey: 'mopani', x: 368, z: 162 },
  { id: 'town_kyalami_raceway', label: 'Kyalami Raceway', subtitle: 'Asphalt oval speedway circuit, pit gantry & grandstands', district: 'Kyalami · Waterberg', districtKey: 'waterberg', x: -257, z: -120 },
];

const HIGHWAY_SHIELDS: Array<{ label: string; x: number; z: number }> = [
  { label: 'N1', x: -12, z: -255 },
  { label: 'N1', x: -12, z: 145 },
  { label: 'N11', x: -330, z: 58 },
  { label: 'R71', x: 148, z: -105 },
  { label: 'R81', x: 138, z: -185 },
  { label: 'R567', x: -100, z: -18 },
];

const MOUNTAIN_PEAKS: Array<{ label: string; x: number; z: number }> = [
  { label: 'Soutpansberg', x: -245, z: -380 },
  { label: 'Wolkberg', x: 375, z: -115 },
  { label: 'Waterberg', x: -385, z: 85 },
  { label: 'Leolo Mts', x: 360, z: 335 },
];

function inferDistrictKey(district: string): Exclude<MapDistrictFilter, 'all'> {
  const d = district.toLowerCase();
  if (d.includes('vhembe') || d.includes('musina') || d.includes('thohoyandou') || d.includes('makhado') || d.includes('malamulele')) {
    return 'vhembe';
  }
  if (d.includes('mopani') || d.includes('tzaneen') || d.includes('phalaborwa') || d.includes('giyani') || d.includes('letaba') || d.includes('kruger')) {
    return 'mopani';
  }
  if (d.includes('sekhukhune') || d.includes('burgersfort') || d.includes('steelpoort') || d.includes('jane furse') || d.includes('groblersdal')) {
    return 'sekhukhune';
  }
  if (d.includes('waterberg') || d.includes('lephalale') || d.includes('mokopane') || d.includes('bela') || d.includes('modimolle') || d.includes('thabazimbi')) {
    return 'waterberg';
  }
  return 'capricorn';
}

const CATEGORY_TABS: Array<{ id: MapCategory; label: string; icon: React.ReactNode }> = [
  { id: 'all', label: 'All Places', icon: <MapPin className="w-3 h-3" /> },
  { id: 'town', label: 'Towns', icon: <Building2 className="w-3 h-3" /> },
  { id: 'house', label: 'Houses', icon: <Home className="w-3 h-3" /> },
  { id: 'npc_house', label: 'NPC Homes', icon: <Users className="w-3 h-3" /> },
  { id: 'shop_biz', label: 'Shops & Biz', icon: <Store className="w-3 h-3" /> },
  { id: 'vehicle', label: 'Cars & Jets', icon: <Car className="w-3 h-3" /> },
  { id: 'civic', label: 'Civic & Fun', icon: <Crosshair className="w-3 h-3" /> },
  { id: 'hotel', label: 'Hotels', icon: <Hotel className="w-3 h-3" /> },
];

const DISTRICT_TABS: Array<{ id: MapDistrictFilter; label: string; color: string }> = [
  { id: 'all', label: 'All Limpopo', color: '#f59e0b' },
  { id: 'capricorn', label: 'Capricorn', color: '#facc15' },
  { id: 'vhembe', label: 'Vhembe', color: '#c084fc' },
  { id: 'mopani', label: 'Mopani', color: '#34d399' },
  { id: 'sekhukhune', label: 'Sekhukhune', color: '#fb923c' },
  { id: 'waterberg', label: 'Waterberg', color: '#38bdf8' },
];

const MAP_VIEW_SIZE = 560;

export const LimpopoWorldMap: React.FC<LimpopoWorldMapProps> = ({
  playerX,
  playerZ,
  playerRotY,
  ownedHouses,
  activeProtagonistId,
  protagonistStates,
  activeMission,
  remotePlayers,
  fleetPositions,
  waypoint,
  onSetWaypoint,
  onFastTravel,
  onClose,
}) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<MapCategory>('all');
  const [districtFilter, setDistrictFilter] = useState<MapDistrictFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Interactive Pan & Zoom state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; moved: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });
  const svgRef = useRef<SVGSVGElement | null>(null);

  const toSvg = (v: number) => ((v + WORLD_BOUND) / (WORLD_BOUND * 2)) * MAP_VIEW_SIZE;
  const fromSvg = (s: number) => (s / MAP_VIEW_SIZE) * (WORLD_BOUND * 2) - WORLD_BOUND;

  // Build unified index of EVERY place in Limpopo
  const allPlaces = useMemo<MapPlace[]>(() => {
    const list: MapPlace[] = [];

    for (const t of TOWN_LANDMARKS) {
      list.push({
        id: t.id,
        label: t.label,
        subtitle: t.subtitle,
        district: t.district,
        districtKey: t.districtKey,
        category: 'town',
        x: t.x,
        z: t.z,
        color: '#f8fafc',
      });
    }

    for (const poi of WORLD_POIS) {
      if (poi.type === 'house' || poi.type === 'hotel' || poi.type === 'airport' || poi.type === 'jet_dealership' || poi.type === 'dealership') {
        continue; // added with richer metadata below
      }
      const isPetrol = poi.id.startsWith('poi_petrol_');
      const isShopOrBiz = poi.type === 'mall' || poi.type === 'business' || poi.type === 'realestate' || poi.type === 'food';
      list.push({
        id: poi.id,
        label: poi.label,
        subtitle: poi.subtitle,
        district: poi.district,
        districtKey: inferDistrictKey(poi.district),
        category: isPetrol ? 'vehicle' : isShopOrBiz ? 'shop_biz' : 'civic',
        x: poi.x,
        z: poi.z,
        color: isPetrol
          ? '#f97316'
          : poi.type === 'mall'
            ? '#f59e0b'
            : poi.type === 'business'
              ? '#10b981'
              : poi.type === 'realestate'
                ? '#facc15'
                : poi.type === 'food'
                  ? '#fb7185'
                  : '#60a5fa',
        refId: poi.refId,
      });
    }

    // Extra iconic street spots
    list.push(
      {
        id: 'spot_spaza',
        label: 'Tibane Corner Spaza',
        subtitle: 'Walk-up township spaza shop for snacks, airtime & local chats',
        district: 'Tibane · Capricorn',
        districtKey: 'capricorn',
        category: 'shop_biz',
        x: -145,
        z: 52,
        color: '#ec4899',
      },
      {
        id: 'spot_shisanyama',
        label: 'Seshego Car Wash & Shisanyama',
        subtitle: 'Braai meat, music vibes & township hangout spot',
        district: 'Seshego · Capricorn',
        districtKey: 'capricorn',
        category: 'shop_biz',
        x: -69,
        z: 52,
        color: '#f97316',
      }
    );

    for (const d of DEALERSHIP_CATALOG) {
      list.push({
        id: `dl_${d.id}`,
        label: d.name,
        subtitle: `Car Dealership · ${d.specialty} · Buy, Sell, Paint & Fix`,
        district: d.district,
        districtKey: inferDistrictKey(d.district),
        category: 'vehicle',
        x: d.entrancePoint[0],
        z: d.entrancePoint[2],
        color: '#38bdf8',
        refId: d.id,
      });
    }

    for (const ap of AIRPORT_CATALOG) {
      list.push({
        id: `ap_${ap.id}`,
        label: ap.name,
        subtitle: ap.hasDealership
          ? 'Buy Small Jet, Big Jet or LEGEND JET & fly across Limpopo'
          : 'Private jet runway & terminal',
        district: ap.district,
        districtKey: inferDistrictKey(ap.district),
        category: 'vehicle',
        x: ap.position[0],
        z: ap.position[2],
        color: '#22d3ee',
        refId: ap.id,
      });
    }

    for (const h of HOTEL_CATALOG) {
      list.push({
        id: `ht_${h.id}`,
        label: `${h.hotelName} · ${h.roomName}`,
        subtitle: 'Regional hotel suite · rest & room service',
        district: h.district,
        districtKey: inferDistrictKey(h.district),
        category: 'hotel',
        x: h.id === 'hotel_sandton' ? 68 : h.spawnPoint[0],
        z: h.id === 'hotel_sandton' ? -135 : h.spawnPoint[2],
        color: '#c084fc',
        refId: h.id,
      });
    }

    for (const house of HOUSE_CATALOG) {
      const owned = ownedHouses.includes(house.id);
      list.push({
        id: `house_${house.id}`,
        label: house.name,
        subtitle: owned
          ? 'YOUR HOME · Walk inside, sleep, watch TV & save'
          : `${house.district} · Enterable home for sale`,
        district: house.district,
        districtKey: inferDistrictKey(house.district),
        category: 'house',
        x: house.spawnPoint[0],
        z: house.spawnPoint[2],
        color: owned ? '#10b981' : '#94a3b8',
        owned,
        refId: house.id,
      });
    }

    for (const nh of NPC_HOUSE_CATALOG) {
      list.push({
        id: `npc_house_${nh.id}`,
        label: nh.houseName,
        subtitle: `Home of ${nh.ownerName} · Knock on the door to visit`,
        district: nh.district,
        districtKey: inferDistrictKey(nh.district),
        category: 'npc_house',
        x: nh.position[0],
        z: nh.position[2] - nh.footprint.hd - 3,
        color: '#fbbf24',
        refId: nh.id,
      });
    }

    return list;
  }, [ownedHouses]);

  const filteredPlaces = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allPlaces.filter((p) => {
      if (category !== 'all' && p.category !== category) return false;
      if (districtFilter !== 'all' && p.districtKey !== districtFilter) return false;
      if (q) {
        return (
          p.label.toLowerCase().includes(q) ||
          p.district.toLowerCase().includes(q) ||
          p.subtitle.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allPlaces, category, districtFilter, search]);

  const selectedPlace = useMemo(
    () => allPlaces.find((p) => p.id === selectedId) || null,
    [allPlaces, selectedId]
  );

  const clampPan = (nx: number, ny: number, z: number) => {
    const maxShift = (MAP_VIEW_SIZE * (z - 1)) / 2;
    return {
      x: Math.max(-maxShift, Math.min(maxShift, nx)),
      y: Math.max(-maxShift, Math.min(maxShift, ny)),
    };
  };

  const adjustZoom = (delta: number) => {
    setZoom((prev) => {
      const next = Math.max(1, Math.min(4.5, +(prev + delta).toFixed(2)));
      setPan((p) => clampPan(p.x, p.y, next));
      return next;
    });
  };

  const centerOnCoords = (wx: number, wz: number, targetZoom?: number) => {
    const z = targetZoom ?? Math.max(zoom, 2.2);
    const sx = toSvg(wx) - MAP_VIEW_SIZE / 2;
    const sy = toSvg(wz) - MAP_VIEW_SIZE / 2;
    setZoom(z);
    setPan(clampPan(-sx * z, -sy * z, z));
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current.active) return;
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const dxPx = e.clientX - dragRef.current.startX;
    const dyPx = e.clientY - dragRef.current.startY;
    if (Math.hypot(dxPx, dyPx) > 4) {
      dragRef.current.moved = true;
    }
    const scaleToView = MAP_VIEW_SIZE / rect.width;
    setPan(clampPan(dragRef.current.origX + dxPx * scaleToView, dragRef.current.origY + dyPx * scaleToView, zoom));
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    // Click on open terrain drops a custom GPS waypoint pin!
    if (!wasMoved && svgRef.current && e.target === e.currentTarget) {
      const rect = svgRef.current.getBoundingClientRect();
      const vx = ((e.clientX - rect.left) / rect.width) * MAP_VIEW_SIZE;
      const vy = ((e.clientY - rect.top) / rect.height) * MAP_VIEW_SIZE;
      const contentX = (vx - MAP_VIEW_SIZE / 2 - pan.x) / zoom + MAP_VIEW_SIZE / 2;
      const contentY = (vy - MAP_VIEW_SIZE / 2 - pan.y) / zoom + MAP_VIEW_SIZE / 2;
      const wx = Math.round(Math.max(-420, Math.min(420, fromSvg(contentX))));
      const wz = Math.round(Math.max(-420, Math.min(420, fromSvg(contentY))));
      onSetWaypoint({ x: wx, z: wz, label: `Custom Pin (${wx}, ${wz})` });
      setSelectedId(null);
    }
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    adjustZoom(e.deltaY < 0 ? 0.35 : -0.35);
  };

  const distanceTo = (x: number, z: number) => Math.round(Math.hypot(x - playerX, z - playerZ));
  const invZoom = 1 / zoom;

  return (
    <div className="space-y-4">
      {/* Top Search & District Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search anywhere: Tibane, Mall, Houses, Kruger, Airport, Hospital, NPC homes..."
            className="w-full pl-9 pr-8 py-2 rounded-xl bg-[#0b0e14] border border-slate-700 focus:border-amber-400 text-xs text-white placeholder-slate-500 outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        {waypoint && (
          <button
            type="button"
            onClick={() => onSetWaypoint(null)}
            className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-cyan-950/90 border border-cyan-500/60 hover:bg-cyan-900 text-cyan-200 text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" />
            Clear GPS ({distanceTo(waypoint.x, waypoint.z)}m)
          </button>
        )}
      </div>

      {/* Category & District Filters */}
      <div className="space-y-2">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORY_TABS.map((t) => {
            const active = category === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setCategory(t.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                  active
                    ? 'bg-amber-500 border-amber-400 text-slate-950'
                    : 'bg-[#0b0e14] border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                {t.icon}
                {t.label}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {DISTRICT_TABS.map((d) => {
            const active = districtFilter === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => setDistrictFilter(d.id)}
                className="px-2.5 py-1 rounded-lg border text-[10px] font-bold cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? `${d.color}28` : '#0b0e14',
                  borderColor: active ? d.color : '#1e293b',
                  color: active ? d.color : '#94a3b8',
                }}
              >
                {d.label}
              </button>
            );
          })}
          <span className="ml-auto self-center text-[10px] text-slate-400 font-mono-num">
            {filteredPlaces.length} places mapped
          </span>
        </div>
      </div>

      {/* Main Split: Zoomable Map Atlas + Place Directory */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Interactive Zoom/Pan SVG Atlas */}
        <div className="lg:col-span-7 relative rounded-xl border border-slate-800 bg-[#090d14] overflow-hidden select-none">
          {/* Map Zoom Controls */}
          <div className="absolute right-2.5 top-2.5 z-10 flex flex-col gap-1">
            <button
              type="button"
              onClick={() => adjustZoom(0.5)}
              title="Zoom in"
              className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#0b0e14]/95 border border-slate-700 hover:border-amber-400 text-white cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => adjustZoom(-0.5)}
              title="Zoom out"
              className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#0b0e14]/95 border border-slate-700 hover:border-amber-400 text-white cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => centerOnCoords(playerX, playerZ, 2.4)}
              title="Center on me"
              className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#0b0e14]/95 border border-slate-700 hover:border-amber-400 text-amber-400 cursor-pointer"
            >
              <Crosshair className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              title="Full province view"
              className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#0b0e14]/95 border border-slate-700 hover:border-amber-400 text-slate-300 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="absolute left-2.5 top-2.5 z-10 px-2.5 py-1 rounded-lg bg-[#0b0e14]/92 border border-slate-700/80 text-[10px] text-slate-300 pointer-events-none">
            Drag to pan · Scroll to zoom ({zoom.toFixed(1)}x) · Tap terrain to drop GPS pin
          </div>

          <svg
            ref={svgRef}
            viewBox={`0 0 ${MAP_VIEW_SIZE} ${MAP_VIEW_SIZE}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={handleWheel}
            className="w-full aspect-square bg-[#0e1520] touch-none cursor-grab active:cursor-grabbing block"
          >
            <g
              transform={`translate(${MAP_VIEW_SIZE / 2 + pan.x} ${MAP_VIEW_SIZE / 2 + pan.y}) scale(${zoom}) translate(${-MAP_VIEW_SIZE / 2} ${-MAP_VIEW_SIZE / 2})`}
            >
              {/* Subtle topographic grid */}
              {Array.from({ length: 8 }).map((_, i) => {
                const pos = (MAP_VIEW_SIZE / 8) * (i + 1);
                return (
                  <g key={`g_${i}`} stroke="rgba(148,163,184,0.06)" strokeWidth={0.8 * invZoom}>
                    <line x1={pos} y1={0} x2={pos} y2={MAP_VIEW_SIZE} />
                    <line x1={0} y1={pos} x2={MAP_VIEW_SIZE} y2={pos} />
                  </g>
                );
              })}

              {/* 5 Limpopo District Regions */}
              <rect
                x={toSvg(-425)}
                y={toSvg(-425)}
                width={toSvg(425) - toSvg(-425)}
                height={toSvg(-240) - toSvg(-425)}
                fill="rgba(168,85,247,0.12)"
                stroke="rgba(168,85,247,0.28)"
                strokeWidth={1 * invZoom}
              />
              <rect
                x={toSvg(165)}
                y={toSvg(-240)}
                width={toSvg(425) - toSvg(165)}
                height={toSvg(175) - toSvg(-240)}
                fill="rgba(16,185,129,0.12)"
                stroke="rgba(16,185,129,0.28)"
                strokeWidth={1 * invZoom}
              />
              <rect
                x={toSvg(-425)}
                y={toSvg(-240)}
                width={toSvg(-165) - toSvg(-425)}
                height={toSvg(425) - toSvg(-240)}
                fill="rgba(56,189,248,0.12)"
                stroke="rgba(56,189,248,0.28)"
                strokeWidth={1 * invZoom}
              />
              <rect
                x={toSvg(-165)}
                y={toSvg(175)}
                width={toSvg(425) - toSvg(-165)}
                height={toSvg(425) - toSvg(175)}
                fill="rgba(249,115,22,0.12)"
                stroke="rgba(249,115,22,0.28)"
                strokeWidth={1 * invZoom}
              />
              <rect
                x={toSvg(-165)}
                y={toSvg(-240)}
                width={toSvg(165) - toSvg(-165)}
                height={toSvg(175) - toSvg(-240)}
                fill="rgba(250,204,21,0.10)"
                stroke="rgba(250,204,21,0.28)"
                strokeWidth={1 * invZoom}
              />

              {/* Kruger Bushveld Reserve shading */}
              <rect
                x={toSvg(290)}
                y={toSvg(-238)}
                width={toSvg(422) - toSvg(290)}
                height={toSvg(20) - toSvg(-238)}
                fill="rgba(22,163,74,0.18)"
                stroke="rgba(74,222,128,0.3)"
                strokeDasharray={`${4 * invZoom} ${3 * invZoom}`}
                strokeWidth={1 * invZoom}
              />

              {/* Letaba River */}
              <path
                d={`M ${toSvg(170)} ${toSvg(18)} Q ${toSvg(245)} ${toSvg(4)} ${toSvg(305)} ${toSvg(26)} T ${toSvg(455)} ${toSvg(20)}`}
                fill="none"
                stroke="#0ea5e9"
                strokeOpacity={0.55}
                strokeWidth={11 * invZoom}
                strokeLinecap="round"
              />
              <path
                d={`M ${toSvg(170)} ${toSvg(18)} Q ${toSvg(245)} ${toSvg(4)} ${toSvg(305)} ${toSvg(26)} T ${toSvg(455)} ${toSvg(20)}`}
                fill="none"
                stroke="#38bdf8"
                strokeOpacity={0.45}
                strokeWidth={3.5 * invZoom}
                strokeLinecap="round"
              />

              {/* Golden Coast Sand Beach & Indian Ocean */}
              <rect
                x={toSvg(351)}
                y={toSvg(26)}
                width={toSvg(385) - toSvg(351)}
                height={toSvg(326) - toSvg(26)}
                fill="rgba(230,200,138,0.52)"
              />
              <rect
                x={toSvg(385)}
                y={toSvg(24)}
                width={toSvg(435) - toSvg(385)}
                height={toSvg(330) - toSvg(24)}
                fill="rgba(13,148,178,0.68)"
              />
              <rect
                x={toSvg(382)}
                y={toSvg(159)}
                width={toSvg(424) - toSvg(382)}
                height={Math.max(2, toSvg(165) - toSvg(159))}
                fill="#92400e"
              />

              {/* Kyalami Raceway Asphalt Oval */}
              <rect
                x={toSvg(-311)}
                y={toSvg(-165)}
                width={toSvg(-203) - toSvg(-311)}
                height={toSvg(-125) - toSvg(-165)}
                rx={toSvg(-291) - toSvg(-311)}
                fill="rgba(22,101,52,0.28)"
                stroke="#334155"
                strokeWidth={8 * invZoom}
              />
              <rect
                x={toSvg(-311)}
                y={toSvg(-165)}
                width={toSvg(-203) - toSvg(-311)}
                height={toSvg(-125) - toSvg(-165)}
                rx={toSvg(-291) - toSvg(-311)}
                fill="none"
                stroke="#ef4444"
                strokeOpacity={0.55}
                strokeWidth={1.2 * invZoom}
              />

              {/* Zimbabwe Border line */}
              <line
                x1={toSvg(-420)}
                y1={toSvg(-378)}
                x2={toSvg(420)}
                y2={toSvg(-378)}
                stroke="#ef4444"
                strokeOpacity={0.55}
                strokeDasharray={`${6 * invZoom} ${4 * invZoom}`}
                strokeWidth={1.6 * invZoom}
              />
              <text
                x={toSvg(0)}
                y={toSvg(-392)}
                textAnchor="middle"
                fill="#fca5a5"
                fontSize={10 * invZoom}
                fontWeight="700"
              >
                ZIMBABWE BORDER · BEITBRIDGE
              </text>

              {/* Mountain Ranges */}
              {MOUNTAIN_PEAKS.map((m) => (
                <g key={m.label}>
                  <polygon
                    points={`${toSvg(m.x)},${toSvg(m.z) - 9 * invZoom} ${toSvg(m.x) - 8 * invZoom},${toSvg(m.z) + 5 * invZoom} ${toSvg(m.x) + 8 * invZoom},${toSvg(m.z) + 5 * invZoom}`}
                    fill="rgba(148,163,184,0.35)"
                  />
                  <text
                    x={toSvg(m.x)}
                    y={toSvg(m.z) + 15 * invZoom}
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize={8 * invZoom}
                    fontWeight="600"
                  >
                    {m.label}
                  </text>
                </g>
              ))}

              {/* Road Casing + Highway Fill */}
              {ROAD_SEGMENTS.map((r, i) => (
                <rect
                  key={`rc_${i}`}
                  x={toSvg(r.x - r.width / 2)}
                  y={toSvg(r.z - r.depth / 2)}
                  width={Math.max(2, (r.width / (WORLD_BOUND * 2)) * MAP_VIEW_SIZE)}
                  height={Math.max(2, (r.depth / (WORLD_BOUND * 2)) * MAP_VIEW_SIZE)}
                  fill="#0b1018"
                />
              ))}
              {ROAD_SEGMENTS.map((r, i) => (
                <rect
                  key={`rd_${i}`}
                  x={toSvg(r.x - r.width / 2) + 0.6}
                  y={toSvg(r.z - r.depth / 2) + 0.6}
                  width={Math.max(1.2, (r.width / (WORLD_BOUND * 2)) * MAP_VIEW_SIZE - 1.2)}
                  height={Math.max(1.2, (r.depth / (WORLD_BOUND * 2)) * MAP_VIEW_SIZE - 1.2)}
                  fill="#475569"
                />
              ))}

              {/* Highway Shields */}
              {HIGHWAY_SHIELDS.map((hw, i) => (
                <g key={`hw_${i}`}>
                  <rect
                    x={toSvg(hw.x) - 11 * invZoom}
                    y={toSvg(hw.z) - 6.5 * invZoom}
                    width={22 * invZoom}
                    height={13 * invZoom}
                    rx={3 * invZoom}
                    fill="#1e293b"
                    stroke="#94a3b8"
                    strokeWidth={0.8 * invZoom}
                  />
                  <text
                    x={toSvg(hw.x)}
                    y={toSvg(hw.z) + 2.8 * invZoom}
                    textAnchor="middle"
                    fill="#e2e8f0"
                    fontSize={7.5 * invZoom}
                    fontWeight="800"
                  >
                    {hw.label}
                  </text>
                </g>
              ))}

              {/* District Watermark Labels */}
              <text x={toSvg(-10)} y={toSvg(-290)} textAnchor="middle" fill="#c084fc" fillOpacity={0.62} fontSize={12 * invZoom} fontWeight="800">
                VHEMBE
              </text>
              <text x={toSvg(315)} y={toSvg(-135)} textAnchor="middle" fill="#34d399" fillOpacity={0.62} fontSize={11 * invZoom} fontWeight="800">
                MOPANI · KRUGER
              </text>
              <text x={toSvg(-295)} y={toSvg(80)} textAnchor="middle" fill="#38bdf8" fillOpacity={0.62} fontSize={11 * invZoom} fontWeight="800">
                WATERBERG
              </text>
              <text x={toSvg(140)} y={toSvg(310)} textAnchor="middle" fill="#fb923c" fillOpacity={0.62} fontSize={11 * invZoom} fontWeight="800">
                SEKHUKHUNE
              </text>
              <text x={toSvg(0)} y={toSvg(28)} textAnchor="middle" fill="#fde047" fillOpacity={0.55} fontSize={11 * invZoom} fontWeight="800">
                CAPRICORN
              </text>

              {/* Castle Hilltop Ring */}
              <circle
                cx={toSvg(CASTLE_HILL_CENTER_X)}
                cy={toSvg(CASTLE_HILL_CENTER_Z)}
                r={14 * invZoom}
                fill="rgba(245,158,11,0.16)"
                stroke="#f59e0b"
                strokeWidth={1.2 * invZoom}
              />

              {/* Active Taxi Fleet */}
              {fleetPositions.map((ft) => (
                <rect
                  key={ft.id}
                  x={toSvg(ft.x) - 2.5 * invZoom}
                  y={toSvg(ft.z) - 2.5 * invZoom}
                  width={5 * invZoom}
                  height={5 * invZoom}
                  fill="#fef08a"
                  opacity={0.9}
                />
              ))}

              {/* Remote Multiplayer Players */}
              {remotePlayers.map((rp) => (
                <circle
                  key={rp.id}
                  cx={toSvg(rp.x)}
                  cy={toSvg(rp.z)}
                  r={4.2 * invZoom}
                  fill="#38bdf8"
                  stroke="#fff"
                  strokeWidth={1 * invZoom}
                />
              ))}

              {/* Other 2 Protagonists' live positions */}
              {PROTAGONISTS.filter((p) => p.id !== activeProtagonistId).map((p) => {
                const st = protagonistStates[p.id];
                const px = st?.x ?? p.spawnPoint[0];
                const pz = st?.z ?? p.spawnPoint[2];
                return (
                  <g key={`prot_${p.id}`}>
                    <circle
                      cx={toSvg(px)}
                      cy={toSvg(pz)}
                      r={5.5 * invZoom}
                      fill={p.accentHex}
                      stroke="#090d14"
                      strokeWidth={1.4 * invZoom}
                    />
                    <text
                      x={toSvg(px)}
                      y={toSvg(pz) - 8 * invZoom}
                      textAnchor="middle"
                      fill={p.accentHex}
                      fontSize={8 * invZoom}
                      fontWeight="800"
                    >
                      {p.name.toUpperCase()}
                    </text>
                  </g>
                );
              })}

              {/* Custom GPS Waypoint Line + Marker */}
              {waypoint && (
                <g>
                  <line
                    x1={toSvg(playerX)}
                    y1={toSvg(playerZ)}
                    x2={toSvg(waypoint.x)}
                    y2={toSvg(waypoint.z)}
                    stroke="#22d3ee"
                    strokeWidth={2.5 * invZoom}
                    strokeDasharray={`${6 * invZoom} ${4 * invZoom}`}
                  />
                  <circle
                    cx={toSvg(waypoint.x)}
                    cy={toSvg(waypoint.z)}
                    r={9 * invZoom}
                    fill="rgba(34,211,238,0.22)"
                    stroke="#22d3ee"
                    strokeWidth={2 * invZoom}
                  />
                </g>
              )}

              {/* Active Mission GPS Line + Yellow Checkpoint */}
              {activeMission && activeMission.checkpoints[activeMission.checkpointIndex] && (
                <g>
                  <line
                    x1={toSvg(playerX)}
                    y1={toSvg(playerZ)}
                    x2={toSvg(activeMission.checkpoints[activeMission.checkpointIndex].x)}
                    y2={toSvg(activeMission.checkpoints[activeMission.checkpointIndex].z)}
                    stroke="#facc15"
                    strokeWidth={2.8 * invZoom}
                    strokeDasharray={`${6 * invZoom} ${4 * invZoom}`}
                  />
                  <circle
                    cx={toSvg(activeMission.checkpoints[activeMission.checkpointIndex].x)}
                    cy={toSvg(activeMission.checkpoints[activeMission.checkpointIndex].z)}
                    r={10 * invZoom}
                    fill="rgba(250,204,21,0.25)"
                    stroke="#facc15"
                    strokeWidth={2.2 * invZoom}
                  />
                </g>
              )}

              {/* EVERY Filtered Place Pin */}
              {filteredPlaces.map((p) => {
                const isSelected = p.id === selectedId;
                const cx = toSvg(p.x);
                const cy = toSvg(p.z);
                const isTown = p.category === 'town';
                const r = (isSelected ? 7.5 : isTown ? 4.4 : p.category === 'house' ? 4.2 : p.category === 'npc_house' ? 3.5 : 4.8) * invZoom;
                const showLabel =
                  isSelected ||
                  (isTown && (zoom >= 1 || p.id === 'town_polokwane' || p.id === 'town_tibane' || p.id === 'town_musina' || p.id === 'town_thohoyandou' || p.id === 'town_phalaborwa' || p.id === 'town_burgersfort' || p.id === 'town_belabela' || p.id === 'town_lephalale' || p.id === 'town_tzaneen')) ||
                  zoom >= 2.1;

                return (
                  <g
                    key={p.id}
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedId(p.id);
                    }}
                  >
                    {isSelected && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={12 * invZoom}
                        fill={`${p.color}28`}
                        stroke={p.color}
                        strokeWidth={1.6 * invZoom}
                      />
                    )}
                    {p.category === 'vehicle' ? (
                      <rect
                        x={cx - r}
                        y={cy - r}
                        width={r * 2}
                        height={r * 2}
                        rx={1.5 * invZoom}
                        fill={p.color}
                        stroke="#090d14"
                        strokeWidth={1.2 * invZoom}
                      />
                    ) : p.category === 'house' ? (
                      <polygon
                        points={`${cx},${cy - r * 1.15} ${cx + r * 1.15},${cy} ${cx + r * 0.75},${cy + r} ${cx - r * 0.75},${cy + r} ${cx - r * 1.15},${cy}`}
                        fill={p.color}
                        stroke="#090d14"
                        strokeWidth={1.1 * invZoom}
                      />
                    ) : (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={r}
                        fill={p.color}
                        stroke="#090d14"
                        strokeWidth={1.1 * invZoom}
                      />
                    )}
                    {showLabel && (
                      <text
                        x={cx}
                        y={cy - (r + 4 * invZoom)}
                        textAnchor="middle"
                        fill={isSelected ? '#ffffff' : isTown ? '#f1f5f9' : '#cbd5e1'}
                        fontSize={(isSelected ? 10.5 : isTown ? 8.8 : 7.6) * invZoom}
                        fontWeight={isSelected || isTown ? '800' : '600'}
                        stroke="#090d14"
                        strokeWidth={2.2 * invZoom}
                        paintOrder="stroke"
                      >
                        {p.label.split(' · ')[0]}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Local Player Heading Arrow */}
              <g
                transform={`translate(${toSvg(playerX)} ${toSvg(playerZ)}) rotate(${((-playerRotY + Math.PI) * 180) / Math.PI})`}
              >
                <polygon
                  points={`0,${-10 * invZoom} ${7 * invZoom},${7 * invZoom} 0,${3.5 * invZoom} ${-7 * invZoom},${7 * invZoom}`}
                  fill="#f59e0b"
                  stroke="#ffffff"
                  strokeWidth={1.8 * invZoom}
                />
              </g>
            </g>
          </svg>

          {/* Compact Legend Footer */}
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-3 py-2 border-t border-slate-800 bg-[#0b0e14] text-[10px] text-slate-300">
            <span className="text-amber-400">▲ You</span>
            <span className="text-cyan-300">◎ GPS Pin</span>
            <span className="text-slate-100">● Towns</span>
            <span className="text-emerald-400">⬟ Owned House</span>
            <span className="text-amber-300">● NPC Home</span>
            <span className="text-sky-400">■ Cars/Jets</span>
            <span className="text-purple-300">● Hotels</span>
            <span className="text-blue-400">● Civic</span>
          </div>
        </div>

        {/* Right Side: Selected Place Card + Scrollable Everywhere Directory */}
        <div className="lg:col-span-5 flex flex-col gap-3 min-h-0">
          {selectedPlace ? (
            <div className="p-3.5 rounded-xl border border-amber-500/60 bg-[#0f1520] space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: selectedPlace.color }}
                    >
                      {selectedPlace.district}
                    </span>
                    {selectedPlace.owned && (
                      <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                        OWNED
                      </span>
                    )}
                  </div>
                  <h4 className="font-display text-sm font-extrabold text-white mt-0.5">
                    {selectedPlace.label}
                  </h4>
                  <p className="text-xs text-slate-300 mt-0.5">{selectedPlace.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono-num">
                <span>Distance: {distanceTo(selectedPlace.x, selectedPlace.z)}m</span>
                <span>
                  {Math.round(selectedPlace.x)}, {Math.round(selectedPlace.z)}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSetWaypoint({
                      x: selectedPlace.x,
                      z: selectedPlace.z,
                      label: selectedPlace.label,
                    });
                    centerOnCoords(selectedPlace.x, selectedPlace.z, 2.2);
                  }}
                  className="flex items-center justify-center gap-1 py-2 px-2 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/60 text-cyan-200 text-xs font-bold cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  Set GPS
                </button>
                <button
                  type="button"
                  onClick={() => centerOnCoords(selectedPlace.x, selectedPlace.z, 2.6)}
                  className="flex items-center justify-center gap-1 py-2 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-bold cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5" />
                  Zoom
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onFastTravel(selectedPlace.x, selectedPlace.z, selectedPlace.label);
                    onClose();
                  }}
                  className="flex items-center justify-center gap-1 py-2 px-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  Go Now
                </button>
              </div>
            </div>
          ) : (
            <div className="p-3 rounded-xl border border-slate-800 bg-[#0b0e14] flex items-center gap-2.5 text-xs text-slate-300">
              <Plane className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>
                Every town, village, house, NPC home, shop, dealership, hotel, hospital, school, stadium, mine, farm, and airport is mapped below.
              </span>
            </div>
          )}

          {/* Complete Scrollable Directory */}
          <div className="flex-1 min-h-[260px] max-h-[420px] overflow-y-auto space-y-1.5 pr-1">
            {filteredPlaces.map((place) => {
              const isSelected = place.id === selectedId;
              return (
                <div
                  key={place.id}
                  onClick={() => {
                    setSelectedId(place.id);
                    centerOnCoords(place.x, place.z, Math.max(zoom, 1.9));
                  }}
                  className={`flex items-center justify-between gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#121a28] border-amber-500/70'
                      : 'bg-[#0b0e14] border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0"
                      style={{ backgroundColor: place.color }}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold text-slate-400 truncate">
                          {place.district}
                        </span>
                        {place.owned && (
                          <span className="text-[9px] font-extrabold text-emerald-400">OWNED</span>
                        )}
                      </div>
                      <div className="text-xs font-bold text-white truncate">{place.label}</div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {distanceTo(place.x, place.z)}m away · {place.subtitle}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title="Set GPS waypoint"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSetWaypoint({ x: place.x, z: place.z, label: place.label });
                        centerOnCoords(place.x, place.z, Math.max(zoom, 2.0));
                      }}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-cyan-500/30 border border-slate-700 hover:border-cyan-400 text-cyan-300 cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Fast travel here"
                      onClick={(e) => {
                        e.stopPropagation();
                        onFastTravel(place.x, place.z, place.label);
                        onClose();
                      }}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-extrabold cursor-pointer"
                    >
                      <Navigation className="w-3 h-3" />
                      Go
                    </button>
                  </div>
                </div>
              );
            })}
            {filteredPlaces.length === 0 && (
              <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-slate-800 rounded-xl">
                No locations match &ldquo;{search}&rdquo;. Try clearing your filters.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
