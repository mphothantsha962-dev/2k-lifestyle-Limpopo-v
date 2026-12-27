import React, { useState } from 'react';
import {
  Award,
  BedDouble,
  Briefcase,
  Building2,
  Bus,
  Camera,
  Car,
  Check,
  Coffee,
  Coins,
  Compass,
  Crown,
  Crosshair,
  DollarSign,
  Dumbbell,
  Flame,
  Globe,
  Heart,
  Home,
  Lock,
  MapPin,
  Moon,
  Music,
  Navigation,
  Pause,
  PhoneCall,
  Plane,
  Play,
  Radio,
  RotateCcw,
  Save,
  Search,
  Send,
  Settings,
  ShieldAlert,
  Shirt,
  Smartphone,
  Sparkles,
  Sun,
  Tv,
  Unlock,
  Users,
  Utensils,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import { RADIO_STATIONS } from '../game/audio';
import { ActiveRadioSegment, RadioSegmentKind } from '../game/radioBroadcast';
import { RADIO_STATION_META } from '../game/radioContent';
import { PWAInstallButton } from './PWAInstallButton';
import { LIFESTYLE_VENUES, LifestyleCategory, LifestyleVenue } from '../game/lifestyleData';
import {
  ACHIEVEMENT_CATALOG,
  AIRPORT_CATALOG,
  BUSINESS_CATALOG,
  CLOTHING_CATALOG,
  computeRouteDemandMultiplier,
  computeTaxiIncomePerMinute,
  DEALERSHIP_CATALOG,
  FLEET_TAXI_MODELS,
  FOOD_CATALOG,
  formatRands,
  HAIRSTYLES,
  HOTEL_CATALOG,
  HOUSE_CATALOG,
  JET_CATALOG,
  NPC_DRIVER_CATALOG,
  NPC_HOUSE_CATALOG,
  PROTAGONISTS,
  SKIN_TONES,
  TAXI_ROUTES,
  TV_SHOP_CATALOG,
  VEHICLE_CATALOG,
  WEAPON_CATALOG,
} from '../game/catalog';
import { LIMPOPO_MISSIONS, PROTAGONIST_MISSIONS } from '../game/missionsCatalog';
import {
  ActiveMission,
  ChatMessage,
  ControlMode,
  GameLanguage,
  GameSettings,
  JobCategory,
  JobType,
  OutfitId,
  PlayerAppearance,
  RadioStationId,
  RemotePlayerState,
  SaveState,
  TimeOfDay,
  VehicleDef,
  WheelStyle,
} from '../game/types';
import { LimpopoWorldMap, MapWaypoint } from './LimpopoWorldMap';
import { buildDefaultProtagonistStates } from '../game/catalog';

export type ActiveModalTab =
  | 'map'
  | 'style'
  | 'garage'
  | 'dealership'
  | 'life'
  | 'hotel'
  | 'empire'
  | 'jobs'
  | 'phone'
  | 'multiplayer'
  | 'camera'
  | 'castle_buy_rent'
  | 'jet_dealership'
  | 'tv_shop'
  | 'settings'
  | 'achievements'
  | 'pause'
  | null;

interface FeatureModalsProps {
  activeTab: ActiveModalTab;
  onClose: () => void;
  saveState: SaveState;
  playerX: number;
  playerZ: number;
  playerRotY?: number;
  fleetPositions?: Array<{ id: string; x: number; z: number; plate: string }>;
  waypoint?: MapWaypoint | null;
  onSetWaypoint?: (wp: MapWaypoint | null) => void;
  nearbyDealershipId: string | null;
  nearbyAirportId: string | null;
  timeOfDay: TimeOfDay;
  demandPhase: number;
  activeMission: ActiveMission | null;
  activeRadioStation: RadioStationId;
  radioSegment?: ActiveRadioSegment | null;
  onTriggerRadioBreak?: (kind: RadioSegmentKind) => void;
  carHealth: number;
  gameMode: 'menu' | 'offline' | 'online';
  roomName: string;
  onlineConnected: boolean;
  remotePlayers: RemotePlayerState[];
  chatMessages: ChatMessage[];
  onFastTravel: (x: number, z: number, label: string) => void;
  onUpdateAppearance: (patch: Partial<PlayerAppearance>) => void;
  onBuyOrEquipOutfit: (outfitId: OutfitId) => void;
  onBuyOrSelectVehicle: (vehicleId: string) => void;
  onSellVehicle: (vehicleId: string) => void;
  onTestDriveVehicle: (vehicleId: string) => void;
  onSetVehicleColor: (vehicleId: string, color: string) => void;
  onUpgradeVehicle: (
    vehicleId: string,
    patch: { engineLevel?: number; brakeLevel?: number; wheelStyle?: WheelStyle }
  ) => void;
  onRepairVehicle: () => void;
  onSummonVehicle: () => void;
  onBuyOrSelectHouse: (houseId: string) => void;
  onBuyCastleForever: () => void;
  onRentCastleMonthly: () => void;
  onLeaveCastleRental: () => void;
  onSellCastle: () => void;
  onSetCastleWallColor: (color: string) => void;
  onBuyOrSpawnJet: (
    jetId: string,
    spawnAt?: 'polokwane_airport' | 'bela_airport' | 'thohoyandou_airport' | 'polokwane_castle'
  ) => void;
  onBuyTvShopItem: (itemId: string) => void;
  onEatFood: (foodId: string) => void;
  onSleepAtHome: (wakeTarget: 'day' | 'night') => void;
  onCheckInHotelRoom: (hotelId: string, wakeTarget: 'day' | 'night') => void;
  onOrderRoomService: (hotelId: string) => void;
  onFreshenUpHotel: (hotelId: string) => void;
  onSwitchTab: (tab: ActiveModalTab) => void;
  onBuyOrUpgradeBusiness: (bizId: string) => void;
  onBuyFleetTaxi: (modelId: string, color: string) => void;
  onHireNpcDriver: (driverId: string) => void;
  onAssignFleetTaxi: (
    taxiId: string,
    patch: { driverId?: string | null; routeId?: string | null; active?: boolean }
  ) => void;
  onStartJob: (jobId: JobType) => void;
  onCancelJob: () => void;
  onRestartJob: () => void;
  onOpenCareersModal?: () => void;
  onOpenFamilyModal?: () => void;
  onPerformLifestyleActivity?: (venue: LifestyleVenue) => void;
  onSelectRadio: (station: RadioStationId) => void;
  onBankTransfer: (action: 'deposit' | 'withdraw', amount: number) => void;
  onCallFriend: (friendName: string) => void;
  onBuyOrEquipWeapon: (weaponId: string) => void;
  onBuyAmmo?: (weaponId: string) => void;
  onJoinOnlineRoom: (roomId: string) => void;
  onSwitchOffline: () => void;
  onSendChat: (text: string) => void;
  onUpdateCameraSettings: (patch: {
    cameraSensitivity?: number;
    cameraInvertY?: boolean;
    cameraAutoCenter?: boolean;
    cameraDistance?: number;
  }) => void;
  onRecenterCamera: () => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onManualSaveGame: () => void;
  onQuitToMenu: () => void;
}

const VEHICLE_TIER_LABELS: Record<VehicleDef['category'], { tag: string; tone: string }> = {
  hatchback: { tag: 'STARTER · HATCHBACK', tone: 'bg-slate-800 text-slate-200 border-slate-600' },
  suv: { tag: 'LUXURY · SUV', tone: 'bg-sky-500/15 text-sky-300 border-sky-500/40' },
  supercar: { tag: 'EXOTIC · SUPERCAR', tone: 'bg-rose-500/15 text-rose-300 border-rose-500/40' },
  gt: { tag: 'PERFORMANCE · GT', tone: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/40' },
  luxury: { tag: 'EXECUTIVE · LUXURY', tone: 'bg-amber-500/15 text-amber-300 border-amber-500/40' },
  taxi: { tag: 'TAXI · COMMUTER', tone: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40' },
  classic: { tag: 'CLASSIC · SEDAN', tone: 'bg-orange-500/15 text-orange-300 border-orange-500/40' },
  bakkie: { tag: '4X4 · BAKKIE', tone: 'bg-lime-500/15 text-lime-300 border-lime-500/40' },
  police: { tag: 'SAPS · POLICE', tone: 'bg-blue-500/15 text-blue-300 border-blue-500/40' },
  emergency: { tag: 'RESCUE · EMERGENCY', tone: 'bg-red-500/15 text-red-300 border-red-500/40' },
  bus: { tag: 'TRANSIT · BUS', tone: 'bg-teal-500/15 text-teal-300 border-teal-500/40' },
  truck: { tag: 'HEAVY · FREIGHT', tone: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/40' },
  bike: { tag: '2-WHEEL · BIKE', tone: 'bg-purple-500/15 text-purple-300 border-purple-500/40' },
  tractor: { tag: 'FARM · TRACTOR', tone: 'bg-green-500/15 text-green-300 border-green-500/40' },
};

const LIMPOPO_DISTRICT_JUMPS = [
  { name: 'Capricorn · Tibane Home & Rank', x: -155, z: 108 },
  { name: 'Capricorn · Polokwane & Mall North', x: 0, z: -36 },
  { name: 'Capricorn · Polokwane Castle Hill', x: 52, z: -222 },
  { name: 'Capricorn · Polokwane Airport & Jets', x: -142, z: -130 },
  { name: 'Mopani · Tzaneen Banana Farms', x: 265, z: -90 },
  { name: 'Mopani · Phalaborwa Kruger Park', x: 265, z: -195 },
  { name: 'Mopani · Giyani & Letaba River', x: 210, z: -155 },
  { name: 'Vhembe · Thohoyandou & Airport', x: 185, z: -340 },
  { name: 'Vhembe · Musina Zimbabwe Border', x: 0, z: -345 },
  { name: 'Sekhukhune · Burgersfort Mines', x: 285, z: 235 },
  { name: 'Waterberg · Bela-Bela & Airstrip', x: -240, z: 270 },
  { name: 'Waterberg · Lephalale Medupi Plant', x: -280, z: -235 },
];

const LIMPOPO_FRIENDS = [
  { name: 'Mama (Tibane)', role: 'Family · Tibane Home', quote: 'My child, drive safe on R567 and knock on my door anytime!' },
  { name: 'Bra Tshepo (Seshego)', role: 'Taxi Boss · Rank #1', quote: 'Eita! 5 commuters waiting for Mall of the North right now.' },
  { name: 'Ndivhuwo (Thohoyandou)', role: 'UniVen Crew · Vhembe', quote: 'Ndaa! Land your private jet at Thohoyandou Airport!' },
  { name: 'Ranger Sello (Phalaborwa)', role: 'Kruger Safari · Mopani', quote: 'Lions spotted near Phalaborwa Gate — bring a 4x4!' },
  { name: '★ Cassper Nyovest', role: 'SA Icon · Mall of the North', quote: 'Aweh! Pull up at Mall of the North — big moves in Polokwane today!' },
  { name: '★ Black Coffee', role: 'SA Icon · Polokwane CBD', quote: 'Stay true to the groove, Limpopo — see you on the rooftop tonight!' },
  { name: '★ Kabza De Small', role: 'SA Icon · R71 Boulevard', quote: 'Log-drums ready! Tune into 98.4 Amapiano FM in your whip!' },
  { name: '★ DJ Maphorisa', role: 'SA Icon · Seshego Strip', quote: 'Eita! Seshego energy is unmatched — keep the bass knocking!' },
  { name: '★ Sho Madjozi', role: 'Limpopo Icon · Tzaneen', quote: 'Avuxeni! Meet me near the Tzaneen orchards for pure joy!' },
  { name: '★ Makhadzi', role: 'Limpopo Icon · Thohoyandou', quote: 'Ndaa! Thohoyandou stands up — dancing all the way to sunset!' },
  { name: '★ Master KG', role: 'Limpopo Icon · Polokwane', quote: 'From Limpopo to the whole world — sharp sharp, my friend!' },
  { name: '★ Siya Kolisi', role: 'Springboks Captain · Stadium', quote: 'Come pass by Peter Mokaba Stadium — stronger together!' },
  { name: '★ Trevor Noah', role: 'SA Icon · Mall of the North', quote: 'Limpopo traffic jokes write themselves — drive safe, everybody!' },
  { name: '★ Connie Ferguson', role: 'SA Icon · Polokwane Hill', quote: 'Keep shining like royalty, darling — Polokwane looks stunning!' },
  { name: '★ Uncle Waffles', role: 'SA Icon · Polokwane CBD', quote: 'Play that Amapiano loud — let us turn the whole street into a stage!' },
  { name: '★ Itumeleng Khune', role: 'Bafana Legend · Stadium', quote: 'Big game energy at Peter Mokaba Stadium today — sharp sharp!' },
];

const COLOR_SWATCHES = [
  '#f8fafc',
  '#1e293b',
  '#b91c1c',
  '#2563eb',
  '#d97706',
  '#065f46',
  '#eab308',
  '#7c2d12',
  '#475569',
];

export const FeatureModals: React.FC<FeatureModalsProps> = ({
  activeTab,
  onClose,
  saveState,
  playerX,
  playerZ,
  playerRotY = Math.PI,
  fleetPositions = [],
  waypoint = null,
  onSetWaypoint,
  nearbyDealershipId,
  nearbyAirportId,
  timeOfDay,
  demandPhase,
  activeMission,
  activeRadioStation,
  radioSegment,
  onTriggerRadioBreak,
  carHealth,
  gameMode,
  roomName,
  onlineConnected,
  remotePlayers,
  chatMessages,
  onFastTravel,
  onUpdateAppearance,
  onBuyOrEquipOutfit,
  onBuyOrSelectVehicle,
  onSellVehicle,
  onTestDriveVehicle,
  onSetVehicleColor,
  onUpgradeVehicle,
  onRepairVehicle,
  onSummonVehicle,
  onBuyOrSelectHouse,
  onBuyCastleForever,
  onRentCastleMonthly,
  onLeaveCastleRental,
  onSellCastle,
  onSetCastleWallColor,
  onBuyOrSpawnJet,
  onBuyTvShopItem,
  onEatFood,
  onSleepAtHome,
  onCheckInHotelRoom,
  onOrderRoomService,
  onFreshenUpHotel,
  onSwitchTab,
  onBuyOrUpgradeBusiness,
  onBuyFleetTaxi,
  onHireNpcDriver,
  onAssignFleetTaxi,
  onStartJob,
  onCancelJob,
  onRestartJob,
  onOpenCareersModal,
  onOpenFamilyModal,
  onPerformLifestyleActivity,
  onSelectRadio,
  onBankTransfer,
  onCallFriend,
  onBuyOrEquipWeapon,
  onBuyAmmo,
  onJoinOnlineRoom,
  onSwitchOffline,
  onSendChat,
  onUpdateCameraSettings,
  onRecenterCamera,
  onUpdateSettings,
  onManualSaveGame,
  onQuitToMenu,
}) => {
  const [empireSubTab, setEmpireSubTab] = useState<'fleet' | 'businesses' | 'houses'>('fleet');
  const [selectedDealerId, setSelectedDealerId] = useState<string>(
    nearbyDealershipId || DEALERSHIP_CATALOG[0].id
  );
  const [lifestyleCategory, setLifestyleCategory] = useState<LifestyleCategory>('all');
  const [lifestyleSearch, setLifestyleSearch] = useState('');
  const [newTaxiColor, setNewTaxiColor] = useState('#f8fafc');
  const [friendRoomInput, setFriendRoomInput] = useState('');
  const [chatInput, setChatInput] = useState('');

  if (!activeTab) return null;

  const totalCash = saveState.cash;
  const missionDoneCount = Math.max(
    saveState.completedMissions || 0,
    saveState.completedMissionIds?.length || 0
  );
  // Full Free Roam: weapons & designer brands completely unlocked for pure lifestyle freedom
  const gunsUnlocked = true;
  const brandsUnlocked = true;
  const ownsCastle = saveState.ownedHouses.includes('polokwane_castle');
  const rentsCastle = Boolean(saveState.castleRented && !ownsCastle);

  const activeFleetIncome = saveState.fleetTaxis.reduce(
    (sum, t) => sum + computeTaxiIncomePerMinute(t, timeOfDay, demandPhase).netPerMin,
    0
  );
  const staticBizIncome = saveState.ownedBusinesses.reduce((sum, id) => {
    const def = BUSINESS_CATALOG.find((b) => b.id === id);
    const lvl = saveState.businessLevels[id] || 1;
    return sum + (def ? Math.round(def.incomePerMinute * (1 + (lvl - 1) * 0.45)) : 0);
  }, 0);

  const TITLES: Record<
    Exclude<ActiveModalTab, null>,
    { title: string; subtitle: string; icon: React.ReactNode }
  > = {
    map: {
      title: 'Limpopo Everywhere Map (M) · Complete Province Atlas',
      subtitle: 'Zoom, pan, search & pin GPS to every town, village, house, NPC home, shop, dealership, hotel & airport',
      icon: <MapPin className="w-5 h-5 text-amber-400" />,
    },
    style: {
      title: 'Mall of the North · Wardrobe & Traditional Wear',
      subtitle: 'Equip streetwear, Nike drip, or Venda, Pedi & Tsonga traditional outfits',
      icon: <Shirt className="w-5 h-5 text-amber-400" />,
    },
    garage: {
      title: 'Your Garage · Owned Cars, Upgrades & Repairs',
      subtitle: 'Summon, repaint, upgrade, or fix your cars. Visit a Car Dealership to buy new vehicles!',
      icon: <Wrench className="w-5 h-5 text-amber-400" />,
    },
    dealership: {
      title: '5 Limpopo Glass Car Dealerships',
      subtitle: 'Walk inside a dealership to Buy, Sell (60%), Test Drive (45s), Repaint & Fix Cars',
      icon: <Car className="w-5 h-5 text-amber-400" />,
    },
    life: {
      title: '20 Player Houses, 10 NPC Houses & Food',
      subtitle: 'Strictly 1 house per village/town · Sleep, relax, cook, watch TV & hang out with roommates',
      icon: <Home className="w-5 h-5 text-amber-400" />,
    },
    hotel: {
      title: 'Limpopo Hotels & Walk-In 3D Suites',
      subtitle: 'Polokwane Grand Hotel, Tzaneen Mountain, Bela-Bela Warm Baths & Kruger Safari',
      icon: <Building2 className="w-5 h-5 text-amber-400" />,
    },
    empire: {
      title: 'Limpopo Business Empire · Fleet, Mines & Properties',
      subtitle: 'Manage Quantum taxi routes, Spaza shops, Banana farms, Platinum mines & Houses',
      icon: <Bus className="w-5 h-5 text-amber-400" />,
    },
    jobs: {
      title: 'South African Lifestyle & City Hotspots',
      subtitle: 'Free-roam dining, amapiano nightclubs, gym, shopping malls, beaches & hangouts',
      icon: <Utensils className="w-5 h-5 text-amber-400" />,
    },
    phone: {
      title: 'Limpopo Smartphone · Bank, Friends, Radio & Armory',
      subtitle: 'Mobile banking, call contacts, tune SA Radio & browse Armory',
      icon: <Smartphone className="w-5 h-5 text-amber-400" />,
    },
    multiplayer: {
      title: 'Limpopo Online Multiplayer & Crew Chat',
      subtitle: 'Cruise with friends from Tibane to Musina in public or private room codes',
      icon: <Users className="w-5 h-5 text-amber-400" />,
    },
    camera: {
      title: '360° Camera & Controls Tuning',
      subtitle: 'Tune swipe sensitivity, distance & follow behavior (Press V to switch Camera View)',
      icon: <Camera className="w-5 h-5 text-amber-400" />,
    },
    castle_buy_rent: {
      title: 'BIGGEST HOUSE IN LIMPOPO · BUY OR RENT?',
      subtitle: 'Polokwane Hilltop Castle Mansion — Buy Forever R 9,000,000 or Rent R 6,000 / Month',
      icon: <Crown className="w-5 h-5 text-amber-400" />,
    },
    jet_dealership: {
      title: 'Polokwane Airport · Private Jet Dealership',
      subtitle: 'Buy Small Jet (R2M), Big Jet (R5M), or LEGEND JET {LEGEND KILLER} (R10M)',
      icon: <Plane className="w-5 h-5 text-cyan-400" />,
    },
    tv_shop: {
      title: 'Limpopo TV Teleshopping & Investment Network',
      subtitle: 'Order supplies and TV investment packs straight from your house living room TV',
      icon: <Tv className="w-5 h-5 text-amber-400" />,
    },
    settings: {
      title: 'Game Settings',
      subtitle: 'Sound, Music, Graphics Quality, Driving Controls & Limpopo Languages',
      icon: <Settings className="w-5 h-5 text-amber-400" />,
    },
    achievements: {
      title: 'Limpopo Career Achievements',
      subtitle: 'Track trophies from your First Car to King of Limpopo ({LEGEND KILLER})',
      icon: <Award className="w-5 h-5 text-amber-400" />,
    },
    pause: {
      title: 'Game Paused (ESC)',
      subtitle: 'Resume Limpopo, Restart Mission, Save Progress, Settings, or Quit to Start Menu',
      icon: <Pause className="w-5 h-5 text-amber-400" />,
    },
  };

  const headerInfo = TITLES[activeTab];
  const activeDealerBranch =
    DEALERSHIP_CATALOG.find((d) => d.id === (nearbyDealershipId || selectedDealerId)) ||
    DEALERSHIP_CATALOG[0];
  const isPlayerInsideActiveDealer = nearbyDealershipId === activeDealerBranch.id;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3 md:p-6">
      <div className={`w-full ${activeTab === 'map' ? 'max-w-6xl' : 'max-w-4xl'} max-h-[90vh] flex flex-col rounded-2xl border border-slate-700/90 bg-[#0f131b] shadow-2xl overflow-hidden`}>
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-800 bg-[#0b0e14]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-lg bg-slate-800/80 border border-slate-700 shrink-0">
              {headerInfo.icon}
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-white truncate">
                {headerInfo.title}
              </h2>
              <p className="text-xs text-slate-400 truncate">{headerInfo.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right hidden sm:block">
              <div className="text-[11px] text-slate-400">Cash</div>
              <div className="font-mono-num text-sm font-bold text-emerald-400">
                {formatRands(totalCash)}
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-lg border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Close panel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* 1. INTERACTIVE LIMPOPO EVERYWHERE MAP + GPS WAYPOINTS */}
          {activeTab === 'map' && (
            <LimpopoWorldMap
              playerX={playerX}
              playerZ={playerZ}
              playerRotY={playerRotY}
              ownedHouses={saveState.ownedHouses}
              activeProtagonistId={saveState.activeProtagonistId || 'legend'}
              protagonistStates={saveState.protagonistStates || buildDefaultProtagonistStates()}
              activeMission={activeMission}
              remotePlayers={remotePlayers}
              fleetPositions={fleetPositions}
              waypoint={waypoint}
              onSetWaypoint={(wp) => onSetWaypoint?.(wp)}
              onFastTravel={onFastTravel}
              onClose={onClose}
            />
          )}

          {/* 2. STYLE & CLOTHING */}
          {activeTab === 'style' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-4 p-4 rounded-xl border border-slate-800 bg-[#0b0e14]">
                  <h3 className="font-display text-sm font-bold text-white">Hair & Accessories</h3>
                  <div>
                    <span className="block text-xs text-slate-400 mb-2">Skin Tone</span>
                    <div className="flex flex-wrap gap-2">
                      {SKIN_TONES.map((s) => (
                        <button
                          key={s.id}
                          onClick={() => onUpdateAppearance({ skinTone: s.hex })}
                          title={s.label}
                          className={`w-8 h-8 rounded-lg border-2 transition-transform cursor-pointer ${
                            saveState.appearance.skinTone === s.hex
                              ? 'border-amber-400 scale-110'
                              : 'border-slate-700'
                          }`}
                          style={{ backgroundColor: s.hex }}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="block text-xs text-slate-400 mb-2">Hairstyle / Cap</span>
                    <div className="grid grid-cols-2 gap-2">
                      {HAIRSTYLES.map((h) => (
                        <button
                          key={h.id}
                          onClick={() => onUpdateAppearance({ hairstyle: h.id })}
                          className={`px-3 py-2 rounded-lg border text-xs font-medium text-left transition-colors cursor-pointer ${
                            saveState.appearance.hairstyle === h.id
                              ? 'border-amber-500 bg-amber-500/15 text-white'
                              : 'border-slate-800 bg-[#0f131b] text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          {h.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 pt-1">
                    <button
                      onClick={() =>
                        onUpdateAppearance({ hasSunglasses: !saveState.appearance.hasSunglasses })
                      }
                      className={`flex-1 py-2 px-3 rounded-lg border text-xs font-medium cursor-pointer ${
                        saveState.appearance.hasSunglasses
                          ? 'border-amber-500 bg-amber-500/15 text-white'
                          : 'border-slate-800 text-slate-400'
                      }`}
                    >
                      Sunglasses: {saveState.appearance.hasSunglasses ? 'On' : 'Off'}
                    </button>
                    <button
                      onClick={() => onUpdateAppearance({ hasChain: !saveState.appearance.hasChain })}
                      className={`flex-1 py-2 px-3 rounded-lg border text-xs font-medium cursor-pointer ${
                        saveState.appearance.hasChain
                          ? 'border-amber-500 bg-amber-500/15 text-white'
                          : 'border-slate-800 text-slate-400'
                      }`}
                    >
                      Gold Chain: {saveState.appearance.hasChain ? 'On' : 'Off'}
                    </button>
                  </div>
                </div>

                <div className="space-y-4 p-4 rounded-xl border border-slate-800 bg-[#0b0e14]">
                  <h3 className="font-display text-sm font-bold text-white">Clothing Palette</h3>
                  <div>
                    <span className="block text-xs text-slate-400 mb-2">Top / Jacket</span>
                    <div className="flex flex-wrap gap-2">
                      {COLOR_SWATCHES.map((hex) => (
                        <button
                          key={`top-${hex}`}
                          onClick={() => onUpdateAppearance({ topColor: hex })}
                          className={`w-7 h-7 rounded-md border-2 cursor-pointer ${
                            saveState.appearance.topColor === hex ? 'border-amber-400 scale-110' : 'border-slate-700'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="block text-xs text-slate-400 mb-2">Trousers / Joggers</span>
                    <div className="flex flex-wrap gap-2">
                      {COLOR_SWATCHES.map((hex) => (
                        <button
                          key={`pants-${hex}`}
                          onClick={() => onUpdateAppearance({ pantsColor: hex })}
                          className={`w-7 h-7 rounded-md border-2 cursor-pointer ${
                            saveState.appearance.pantsColor === hex ? 'border-amber-400 scale-110' : 'border-slate-700'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="block text-xs text-slate-400 mb-2">Sneakers</span>
                    <div className="flex flex-wrap gap-2">
                      {COLOR_SWATCHES.map((hex) => (
                        <button
                          key={`shoe-${hex}`}
                          onClick={() => onUpdateAppearance({ shoeColor: hex })}
                          className={`w-7 h-7 rounded-md border-2 cursor-pointer ${
                            saveState.appearance.shoeColor === hex ? 'border-amber-400 scale-110' : 'border-slate-700'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* All-Brands Designer Clothing Banner */}
              <div className="p-4 rounded-xl border border-amber-500/50 bg-[#141008] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-extrabold text-amber-300 flex items-center gap-1.5">
                    <Crown className="w-4 h-4" />
                    ALL 7 DESIGNER CLOTHING BRANDS UNLOCKED!
                  </div>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Nike · Adidas · Puma · Lacoste · Gucci · GalxBoy · Bathu — equip any signature South African streetwear or luxury outfit!
                  </p>
                </div>
                <span className="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-extrabold">
                  FREE ROAM ACCESS
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {CLOTHING_CATALOG.map((item) => {
                  const brandLocked = Boolean(item.requiresBrandPass && !brandsUnlocked);
                  const owned =
                    saveState.ownedOutfits.includes(item.id) ||
                    Boolean(item.requiresBrandPass && brandsUnlocked);
                  const equipped = saveState.appearance.outfit === item.id;
                  const canAfford = totalCash >= item.price;

                  return (
                    <div
                      key={item.id}
                      className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                        item.brand
                          ? 'border-amber-500/40 bg-[#10131c]'
                          : 'border-slate-800 bg-[#0b0e14]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-white">{item.name}</span>
                          {item.brand ? (
                            <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-extrabold uppercase">
                              {item.brand}
                            </span>
                          ) : (
                            <span className="font-mono-num text-xs text-amber-400">
                              {item.price === 0 ? 'Starter' : formatRands(item.price)}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 mt-1 leading-relaxed">{item.description}</p>
                      </div>
                      {brandLocked ? (
                        <button
                          type="button"
                          onClick={() => onSwitchTab('jobs')}
                          className="w-full py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-amber-500/40 text-amber-300 text-xs font-extrabold cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>Unlocks at Mission 30 ({missionDoneCount}/30)</span>
                        </button>
                      ) : (
                        <button
                          onClick={() => onBuyOrEquipOutfit(item.id)}
                          disabled={!owned && !canAfford}
                          className={`w-full py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                            equipped
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                              : owned
                                ? 'bg-slate-800 hover:bg-slate-700 text-white'
                                : canAfford
                                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                  : 'bg-slate-800/50 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {equipped
                            ? 'Equipped'
                            : owned
                              ? 'Wear Outfit'
                              : `Buy · ${formatRands(item.price)}`}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3A. GARAGE (OWNED CARS + REPAIRS + UPGRADES + DEALERSHIP REDIRECT) */}
          {activeTab === 'garage' && (
            <div className="space-y-5">
              <div className="p-4 rounded-xl border border-sky-500/40 bg-sky-950/20 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-sky-300">
                    Want to Buy a New Car? Visit One of the 5 Limpopo Car Dealerships!
                  </div>
                  <p className="text-xs text-slate-300 mt-0.5">
                    You cannot buy new cars anywhere on the street — drive inside a glass Dealership in Polokwane, Tzaneen, Thohoyandou, Burgersfort, or Bela-Bela.
                  </p>
                </div>
                <button
                  onClick={() => onSwitchTab('dealership')}
                  className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0"
                >
                  Open 5 Car Dealerships →
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-slate-800 bg-[#0b0e14]">
                <div>
                  <div className="text-xs text-slate-400">Active Vehicle · Car Health {Math.round(carHealth)}%</div>
                  <div className="text-sm font-bold text-white">
                    {VEHICLE_CATALOG.find((v) => v.id === saveState.activeVehicleId)?.name}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {COLOR_SWATCHES.slice(0, 7).map((hex) => (
                    <button
                      key={`vcol-${hex}`}
                      onClick={() => onSetVehicleColor(saveState.activeVehicleId, hex)}
                      className={`w-6 h-6 rounded-md border-2 cursor-pointer ${
                        (saveState.vehicleColors[saveState.activeVehicleId] || '#f8fafc') === hex
                          ? 'border-amber-400 scale-110'
                          : 'border-slate-700'
                      }`}
                      style={{ backgroundColor: hex }}
                      title="Paint active vehicle"
                    />
                  ))}
                  <button
                    onClick={onRepairVehicle}
                    disabled={carHealth >= 100 || totalCash < 400}
                    className={`px-3 py-2 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                      carHealth >= 100
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : totalCash >= 400
                          ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {carHealth >= 100 ? 'Car Health 100%' : 'Fix Car · R 400'}
                  </button>
                  <button
                    onClick={() => {
                      onSummonVehicle();
                      onClose();
                    }}
                    className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    Summon Nearby
                  </button>
                </div>
              </div>

              {/* Active Vehicle Upgrades */}
              {(() => {
                const upg = saveState.vehicleUpgrades?.[saveState.activeVehicleId] || {
                  engineLevel: 1,
                  brakeLevel: 1,
                  wheelStyle: 'stock' as WheelStyle,
                };
                return (
                  <div className="p-4 rounded-xl border border-slate-800 bg-[#0b0e14] space-y-3">
                    <div className="text-xs font-bold text-white">Performance & Wheel Upgrades</div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <button
                        onClick={() =>
                          onUpgradeVehicle(saveState.activeVehicleId, {
                            engineLevel: Math.min(3, upg.engineLevel + 1),
                          })
                        }
                        disabled={upg.engineLevel >= 3 || totalCash < 3500}
                        className="p-3 rounded-lg border border-slate-700 bg-[#0f131b] text-left hover:border-amber-500/60 cursor-pointer disabled:opacity-50"
                      >
                        <div className="font-bold text-white">Engine Tune Lv.{upg.engineLevel}/3</div>
                        <div className="text-[11px] text-amber-400 mt-0.5">
                          {upg.engineLevel >= 3 ? 'MAXED' : 'Upgrade · R 3,500'}
                        </div>
                      </button>
                      <button
                        onClick={() =>
                          onUpgradeVehicle(saveState.activeVehicleId, {
                            brakeLevel: Math.min(3, upg.brakeLevel + 1),
                          })
                        }
                        disabled={upg.brakeLevel >= 3 || totalCash < 2500}
                        className="p-3 rounded-lg border border-slate-700 bg-[#0f131b] text-left hover:border-amber-500/60 cursor-pointer disabled:opacity-50"
                      >
                        <div className="font-bold text-white">ABS Brakes Lv.{upg.brakeLevel}/3</div>
                        <div className="text-[11px] text-amber-400 mt-0.5">
                          {upg.brakeLevel >= 3 ? 'MAXED' : 'Upgrade · R 2,500'}
                        </div>
                      </button>
                      <div className="p-3 rounded-lg border border-slate-700 bg-[#0f131b] space-y-1.5">
                        <div className="font-bold text-white">Rims ({upg.wheelStyle})</div>
                        <div className="flex flex-wrap gap-1">
                          {(['stock', 'sport', 'gold', 'offroad'] as WheelStyle[]).map((ws) => (
                            <button
                              key={ws}
                              onClick={() =>
                                onUpgradeVehicle(saveState.activeVehicleId, { wheelStyle: ws })
                              }
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase cursor-pointer ${
                                upg.wheelStyle === ws
                                  ? 'bg-amber-500 text-slate-950'
                                  : 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              {ws}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Owned Vehicles List */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {VEHICLE_CATALOG.filter((v) => saveState.ownedVehicles.includes(v.id)).map((veh) => {
                  const active = saveState.activeVehicleId === veh.id;
                  const tier = VEHICLE_TIER_LABELS[veh.category];
                  return (
                    <div
                      key={veh.id}
                      className="p-4 rounded-xl border border-slate-800 bg-[#0b0e14] flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${tier.tone}`}>
                            {tier.tag}
                          </span>
                          <span className="text-xs font-mono-num text-emerald-400">Owned</span>
                        </div>
                        <h3 className="font-display text-base font-bold text-white">{veh.name}</h3>
                        <div className="text-xs text-slate-400">
                          {veh.nickname} · {Math.round(veh.maxSpeed * 3.6)} km/h · D-N-P-R Auto
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => onBuyOrSelectVehicle(veh.id)}
                          className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                            active
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                              : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          }`}
                        >
                          {active ? 'Active in World' : 'Drive / Spawn Nearby'}
                        </button>
                        {saveState.ownedVehicles.length > 1 && veh.price > 0 && (
                          <button
                            onClick={() => onSellVehicle(veh.id)}
                            className="py-2 px-3 rounded-lg border border-rose-500/40 text-xs font-semibold text-rose-300 hover:bg-rose-500/15 cursor-pointer whitespace-nowrap"
                          >
                            Sell · {formatRands(Math.round(veh.price * 0.6))}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3B. 5 GLASS CAR DEALERSHIPS (DEALERSHIP-ONLY CAR PURCHASING) */}
          {activeTab === 'dealership' && (
            <div className="space-y-5">
              {/* Dealership Selector Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {DEALERSHIP_CATALOG.map((dl) => {
                  const insideHere = nearbyDealershipId === dl.id;
                  const viewing = activeDealerBranch.id === dl.id;
                  return (
                    <button
                      key={dl.id}
                      type="button"
                      onClick={() => setSelectedDealerId(dl.id)}
                      className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                        viewing
                          ? 'border-amber-500 bg-amber-500/15'
                          : 'border-slate-800 bg-[#0b0e14] hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-amber-400">{dl.district}</span>
                        {insideHere && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-slate-950 text-[10px] font-extrabold">
                            YOU ARE HERE
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-bold text-white mt-0.5 truncate">{dl.name}</div>
                      <div className="text-[10px] text-slate-400 truncate">{dl.specialty}</div>
                    </button>
                  );
                })}
              </div>

              {/* Salesman Banner */}
              <div className="p-4 rounded-xl border border-slate-800 bg-[#0b0e14] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-sky-300">
                    {activeDealerBranch.salesmanName} · {activeDealerBranch.name}
                  </div>
                  <p className="text-xs text-slate-300 mt-0.5">
                    {isPlayerInsideActiveDealer
                      ? '"Welcome inside! Do you want to buy, test drive, repaint, or fix a car today?"'
                      : 'You must physically walk/drive inside this glass dealership to buy its cars!'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {!isPlayerInsideActiveDealer && (
                    <button
                      type="button"
                      onClick={() => {
                        onFastTravel(
                          activeDealerBranch.position[0],
                          activeDealerBranch.position[2],
                          activeDealerBranch.name
                        );
                        onClose();
                      }}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer whitespace-nowrap"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      Walk Inside Dealership
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onRepairVehicle}
                    disabled={carHealth >= 100 || totalCash < 400}
                    className="px-3 py-2 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    Fix Car (R 400)
                  </button>
                </div>
              </div>

              {/* All 10 Car Brands Showroom Banner */}
              <div className="p-4 rounded-xl border border-amber-500/50 bg-[#141008] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-extrabold text-amber-300">
                    ALL 10 CAR BRANDS UNLOCKED — BUY WITH IN-GAME RANDS!
                  </div>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    BMW (M4/M2) · Mercedes (C63/A45) · VW (Golf GTI/Polo) · Toyota Hilux &amp; Quantum · Audi · Ford Ranger · Nissan · Hyundai · Kia · Mazda
                  </p>
                </div>
                <span className="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-extrabold">
                  SHOWROOM OPEN
                </span>
              </div>

              {/* Showroom Vehicles */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activeDealerBranch.vehicleIds.map((vid) => {
                  const veh = VEHICLE_CATALOG.find((v) => v.id === vid);
                  if (!veh) return null;
                  const brandLocked = Boolean(veh.requiresBrandPass && !brandsUnlocked);
                  const owned = saveState.ownedVehicles.includes(veh.id);
                  const canAfford = totalCash >= veh.price;
                  const tier = VEHICLE_TIER_LABELS[veh.category];

                  return (
                    <div
                      key={veh.id}
                      className="p-4 rounded-xl border border-slate-800 bg-[#0b0e14] flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <div className="flex items-center gap-1.5">
                            <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${tier.tone}`}>
                              {tier.tag}
                            </span>
                            {veh.brand && (
                              <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-[10px] font-extrabold text-amber-300">
                                {veh.brand}
                              </span>
                            )}
                          </div>
                          <span className="font-mono-num text-xs font-bold text-amber-400">
                            {brandLocked
                              ? 'Mission 30 Unlock'
                              : owned
                                ? 'OWNED'
                                : veh.price === 0
                                  ? 'Free'
                                  : formatRands(veh.price)}
                          </span>
                        </div>
                        <h3 className="font-display text-base font-bold text-white">{veh.name}</h3>
                        <div className="text-xs text-slate-400 mt-0.5">
                          {veh.nickname} · {Math.round(veh.maxSpeed * 3.6)} km/h · D-N-P-R Auto
                        </div>
                        <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{veh.description}</p>
                      </div>

                      <div className="flex items-center gap-2">
                        {brandLocked ? (
                          <button
                            type="button"
                            onClick={() => onSwitchTab('jobs')}
                            className="w-full py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-amber-500/40 text-amber-300 text-xs font-extrabold cursor-pointer flex items-center justify-center gap-1.5"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            <span>Unlock {veh.brand || 'Brand'} at Mission 30 ({missionDoneCount}/30)</span>
                          </button>
                        ) : isPlayerInsideActiveDealer ? (
                          <>
                            <button
                              onClick={() => onBuyOrSelectVehicle(veh.id)}
                              disabled={!owned && !canAfford}
                              className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold cursor-pointer ${
                                owned
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                  : canAfford
                                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                    : 'bg-slate-800/60 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              {owned ? 'Owned · Drive Out' : `BUY · ${formatRands(veh.price)}`}
                            </button>
                            <button
                              onClick={() => {
                                onTestDriveVehicle(veh.id);
                                onClose();
                              }}
                              className="py-2 px-3 rounded-lg border border-sky-500/50 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25 text-xs font-bold cursor-pointer whitespace-nowrap"
                            >
                              Test Drive (45s)
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() => {
                              onFastTravel(
                                activeDealerBranch.position[0],
                                activeDealerBranch.position[2],
                                activeDealerBranch.name
                              );
                              onClose();
                            }}
                            className="w-full py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-semibold cursor-pointer"
                          >
                            Go to {activeDealerBranch.name} to Buy
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3C. HOUSES (20 HOUSES · 1 PER PLACE + 10 NPC HOUSES), FOOD & 10s SLEEP */}
          {activeTab === 'life' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-slate-800 bg-[#0b0e14] space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-bold text-white">Daily Needs</h3>
                    {activeMission ? (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-[11px] font-bold text-emerald-300">
                        NO HUNGER DURING MISSION!
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400 capitalize">Shift: {timeOfDay}</span>
                    )}
                  </div>
                  <div className="space-y-2.5">
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-slate-300 flex items-center gap-1.5">
                          <Utensils className="w-3.5 h-3.5 text-amber-400" />
                          Hunger {activeMission ? '(Paused for Mission)' : ''}
                        </span>
                        <span className="font-mono-num font-semibold text-amber-400">
                          {Math.round(saveState.hunger)}%
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-amber-500 transition-all"
                          style={{ width: `${Math.max(0, Math.min(100, saveState.hunger))}%` }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-slate-300 flex items-center gap-1.5">
                          <BedDouble className="w-3.5 h-3.5 text-sky-400" />
                          Energy (Low energy slows walk!)
                        </span>
                        <span className="font-mono-num font-semibold text-sky-400">
                          {Math.round(saveState.energy)}%
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-sky-500 transition-all"
                          style={{ width: `${Math.max(0, Math.min(100, saveState.energy))}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-slate-800 bg-[#0b0e14] flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-xs text-amber-400 font-medium">Primary Residence</div>
                    <div className="font-display text-base font-bold text-white mt-0.5">
                      {HOUSE_CATALOG.find((h) => h.id === saveState.activeHouseId)?.name ||
                        'Tibane Village Starter House'}
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      Sleep for 10 seconds to restore 100% Health & 100% Energy and advance day/night.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => {
                        onSleepAtHome('day');
                        onClose();
                      }}
                      className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <Sun className="w-3.5 h-3.5" />
                      Sleep 10s → Day
                    </button>
                    <button
                      onClick={() => {
                        onSleepAtHome('night');
                        onClose();
                      }}
                      className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <Moon className="w-3.5 h-3.5 text-sky-400" />
                      Sleep 10s → Night
                    </button>
                  </div>
                </div>
              </div>

              {/* Castle Highlight */}
              <div className="p-4 rounded-xl border border-amber-500/50 bg-amber-500/10 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-extrabold text-amber-300 flex items-center gap-1.5">
                    <Crown className="w-4 h-4" />
                    BIGGEST HOUSE IN LIMPOPO · BUY R 9,000,000 OR RENT R 6,000 / MONTH
                  </div>
                  <p className="text-xs text-slate-200 mt-0.5">
                    Pool, Cinema, Gym, 10 Bedrooms, 10 Bathrooms, Office, Football Field, Helipad & Jet Pad!
                  </p>
                </div>
                <button
                  onClick={() => onSwitchTab('castle_buy_rent')}
                  className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer whitespace-nowrap"
                >
                  Buy or Rent Castle
                </button>
              </div>

              {/* Eat Food */}
              <div>
                <h3 className="font-display text-sm font-bold text-white mb-3 flex items-center gap-2">
                  <Utensils className="w-4 h-4 text-amber-400" />
                  Mzansi Kitchen (Kota, Pap, Shisanyama, Pizza)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {FOOD_CATALOG.map((food) => {
                    const canAfford = totalCash >= food.price;
                    return (
                      <div
                        key={food.id}
                        className="p-3.5 rounded-xl border border-slate-800 bg-[#0b0e14] flex flex-col justify-between gap-2.5"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-medium text-amber-400">{food.venue}</span>
                            <span className="font-mono-num text-xs font-bold text-emerald-400">
                              {formatRands(food.price)}
                            </span>
                          </div>
                          <div className="text-sm font-bold text-white mt-0.5">{food.name}</div>
                          <div className="flex items-center gap-2.5 text-[11px] text-slate-300 mt-1.5 font-mono-num">
                            <span className="text-amber-300">+{food.hungerRestore}% Hunger</span>
                            <span className="text-sky-300">+{food.energyRestore}% Energy</span>
                          </div>
                        </div>
                        <button
                          onClick={() => onEatFood(food.id)}
                          disabled={!canAfford}
                          className={`w-full py-2 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                            canAfford
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                              : 'bg-slate-800/50 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          Eat · {formatRands(food.price)}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 20 Player Houses (1 House Per Village / Town!) */}
              <div>
                <h3 className="font-display text-sm font-bold text-white mb-3 flex items-center gap-2">
                  <Home className="w-4 h-4 text-amber-400" />
                  20 Openable Houses · Strictly 1 House Per Village / Town
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {HOUSE_CATALOG.map((house) => {
                    const isCastle = house.id === 'polokwane_castle';
                    const owned = saveState.ownedHouses.includes(house.id);
                    const active = saveState.activeHouseId === house.id;
                    const placeTakenByAnother =
                      !owned &&
                      HOUSE_CATALOG.some(
                        (other) =>
                          other.id !== house.id &&
                          other.placeId === house.placeId &&
                          saveState.ownedHouses.includes(other.id)
                      );
                    const canAfford = totalCash >= house.price;

                    return (
                      <div
                        key={`life-${house.id}`}
                        className="p-4 rounded-xl border border-slate-800 bg-[#0b0e14] flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-amber-400">
                              {house.placeName} ({house.placeType.toUpperCase()})
                            </span>
                            <span className="font-mono-num text-xs font-bold text-white">
                              {isCastle
                                ? 'Buy R9M / Rent R6k'
                                : house.price === 0
                                  ? 'Starter Home'
                                  : formatRands(house.price)}
                            </span>
                          </div>
                          <h4 className="font-display text-sm font-bold text-white mt-1">{house.name}</h4>
                          <p className="text-xs text-slate-400 mt-1 leading-relaxed">{house.description}</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {isCastle ? (
                            <button
                              onClick={() => onSwitchTab('castle_buy_rent')}
                              className="flex-1 py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                            >
                              {ownsCastle ? 'Manage Owned Castle' : rentsCastle ? 'Manage Rented Castle' : 'Buy or Rent Castle'}
                            </button>
                          ) : (
                            <button
                              onClick={() => onBuyOrSelectHouse(house.id)}
                              disabled={placeTakenByAnother || (!owned && !canAfford)}
                              className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                                active
                                  ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300'
                                  : owned
                                    ? 'bg-slate-800 hover:bg-slate-700 text-white'
                                    : placeTakenByAnother
                                      ? 'bg-slate-800/50 text-slate-500 cursor-not-allowed'
                                      : canAfford
                                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                        : 'bg-slate-800/50 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              {active
                                ? 'Primary Home'
                                : owned
                                  ? 'Move In'
                                  : placeTakenByAnother
                                    ? `Max 1 House in ${house.placeName}`
                                    : `Buy · ${formatRands(house.price)}`}
                            </button>
                          )}
                          <button
                            onClick={() => {
                              onFastTravel(house.spawnPoint[0], house.spawnPoint[2], house.name);
                              onClose();
                            }}
                            className="py-2 px-3 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white cursor-pointer"
                          >
                            Visit Door
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 10 NPC Houses (Knock Rules!) */}
              <div>
                <h3 className="font-display text-sm font-bold text-white mb-2 flex items-center gap-2">
                  <Lock className="w-4 h-4 text-rose-400" />
                  10 NPC Houses (Locked — Must Press KNOCK at Door!)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {NPC_HOUSE_CATALOG.map((nh) => {
                    const isFriend =
                      nh.relationship !== 'stranger' || saveState.npcFriends.includes(nh.ownerNpcId);
                    return (
                      <div
                        key={nh.id}
                        className="p-3 rounded-xl border border-slate-800 bg-[#0b0e14] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{nh.houseName}</div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {nh.ownerName} · {nh.district}
                          </div>
                          <span
                            className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              isFriend
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-rose-500/15 text-rose-300'
                            }`}
                          >
                            {isFriend ? `${nh.relationship.replace('_', ' ')} (Opens for You)` : 'Stranger (Locked)'}
                          </span>
                        </div>
                        <button
                          onClick={() => {
                            onFastTravel(nh.doorPoint[0], nh.doorPoint[2], nh.houseName);
                            onClose();
                          }}
                          className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-200 hover:border-amber-500/60 cursor-pointer shrink-0"
                        >
                          Walk to Door
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 3D. BIGGEST HOUSE IN LIMPOPO: BUY (R9M) OR RENT (R6,000/MONTH)! */}
          {activeTab === 'castle_buy_rent' && (
            <div className="space-y-5">
              <div className="p-4 rounded-xl border border-amber-500/50 bg-[#0b0e14] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-amber-400 uppercase tracking-wider">
                    Polokwane Big Hill · Overlooking All of Polokwane
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-xs font-extrabold ${
                      ownsCastle
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : rentsCastle
                          ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                          : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {ownsCastle
                      ? 'OWNED FOREVER ({LEGEND KILLER} MANSION)'
                      : rentsCastle
                        ? `RENTING · R 6,000 / MONTH (Day ${saveState.castleMonthDay}/30)`
                        : 'FOR SALE OR RENT'}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Inside: Pool + Jacuzzi, Private Cinema, Gym (lift weights for Strength), 10 Bedrooms,
                  10 Bathrooms, Living Room + Big TV Shop, Office Computer (earn passive Rands), Football
                  Field (kickable 3D ball), Helipad + Helicopter, 10-Car Garage, Private Jet Pad & 2 Security Guards!
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* OPTION 1: BUY FOREVER R9,000,000 */}
                <div className="p-5 rounded-2xl border-2 border-amber-500/70 bg-[#0b0e14] flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-1 rounded bg-amber-500 text-slate-950 text-[11px] font-black">
                        OPTION 1 · BUY IT
                      </span>
                      <span className="font-mono-num text-lg font-extrabold text-amber-400">
                        R 9,000,000
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-white">
                      BUY FOREVER — ONE TIME PAYMENT
                    </h3>
                    <ul className="text-xs text-slate-300 space-y-1.5">
                      <li>• Gate Sign shows &ldquo;{'{LEGEND KILLER} MANSION'}&rdquo;</li>
                      <li>• Yours forever — no monthly rent ever!</li>
                      <li>• Change Castle Wall Paint & Colors anytime</li>
                      <li>• Sell later anytime for R 5,400,000 (60%)</li>
                      <li>• Nobody can ever kick you out!</li>
                    </ul>
                  </div>

                  {ownsCastle ? (
                    <div className="space-y-3">
                      <div>
                        <span className="block text-xs font-semibold text-amber-300 mb-1.5">
                          Owner Privilege · Paint Castle Exterior Walls:
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {COLOR_SWATCHES.map((hex) => (
                            <button
                              key={`castle-${hex}`}
                              onClick={() => onSetCastleWallColor(hex)}
                              className={`w-7 h-7 rounded-md border-2 cursor-pointer ${
                                saveState.castleWallColor === hex
                                  ? 'border-amber-400 scale-110'
                                  : 'border-slate-700'
                              }`}
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            onFastTravel(52, -255, '{LEGEND KILLER} MANSION (Inside)');
                            onClose();
                          }}
                          className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                        >
                          Enter Your Mansion
                        </button>
                        <button
                          onClick={onSellCastle}
                          className="py-2.5 px-3 rounded-xl border border-rose-500/50 text-rose-300 hover:bg-rose-500/15 text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                          Sell (R 5.4M)
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      onClick={onBuyCastleForever}
                      disabled={totalCash < 9000000}
                      className={`w-full py-3 px-4 rounded-xl text-xs font-extrabold cursor-pointer ${
                        totalCash >= 9000000
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {totalCash >= 9000000
                        ? 'BUY FOREVER · R 9,000,000'
                        : 'Need R 9,000,000 Cash to Buy'}
                    </button>
                  )}
                </div>

                {/* OPTION 2: RENT R6,000 PER MONTH */}
                <div className="p-5 rounded-2xl border-2 border-sky-500/60 bg-[#0b0e14] flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-1 rounded bg-sky-500 text-slate-950 text-[11px] font-black">
                        OPTION 2 · RENT IT
                      </span>
                      <span className="font-mono-num text-lg font-extrabold text-sky-400">
                        R 6,000 / mo
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-white">
                      RENT MONTHLY — LIVE LIKE A KING TODAY!
                    </h3>
                    <ul className="text-xs text-slate-300 space-y-1.5">
                      <li>• Pay just R 6,000 every 30-day in-game month</li>
                      <li>• Full access to Pool, Cinema, Gym, 10 Bedrooms & Football!</li>
                      <li>• House is NOT yours — cannot sell or change wall paint</li>
                      <li>• Miss R 6,000 rent? Landlord locks door & kicks you out!</li>
                      <li>• Upgrade to Buy Forever (R 9M) whenever you get rich!</li>
                    </ul>
                  </div>

                  {ownsCastle ? (
                    <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-300 font-semibold text-center">
                      You already OWN the Castle Mansion forever!
                    </div>
                  ) : rentsCastle ? (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          onFastTravel(52, -255, 'Polokwane Castle (Rented)');
                          onClose();
                        }}
                        className="flex-1 py-2.5 px-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                      >
                        Enter Rented Castle
                      </button>
                      <button
                        onClick={onLeaveCastleRental}
                        className="py-2.5 px-3 rounded-xl border border-rose-500/50 text-rose-300 hover:bg-rose-500/15 text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        Move Out
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={onRentCastleMonthly}
                      disabled={totalCash < 6000}
                      className={`w-full py-3 px-4 rounded-xl text-xs font-extrabold cursor-pointer ${
                        totalCash >= 6000
                          ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {totalCash >= 6000 ? 'RENT CASTLE NOW · R 6,000' : 'Need R 6,000 Cash to Rent'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 3E. PRIVATE JET DEALERSHIP (POLOKWANE AIRPORT) */}
          {activeTab === 'jet_dealership' && (
            <div className="space-y-5">
              <div className="p-4 rounded-xl border border-cyan-500/40 bg-[#0b0e14] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-cyan-300">
                    Polokwane International Airport · Limpopo Aviation
                  </div>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Fly from Polokwane Airport to Bela-Bela Airstrip, Thohoyandou Airport, Musina, or your Castle Pad — Pilot flies for you while you relax inside!
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {nearbyAirportId !== 'polokwane_airport' && (
                    <button
                      onClick={() => {
                        onFastTravel(-142, -135, 'Polokwane Airport Jet Dealership');
                        onClose();
                      }}
                      className="px-3.5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-extrabold cursor-pointer whitespace-nowrap"
                    >
                      Go to Airport
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {JET_CATALOG.map((jet) => {
                  const owned = saveState.ownedJets.includes(jet.id);
                  const active = saveState.activeJetId === jet.id;
                  const canAfford = totalCash >= jet.price;
                  const isLegend = jet.id === 'legend_jet';

                  return (
                    <div
                      key={jet.id}
                      className={`p-4 rounded-2xl border flex flex-col justify-between gap-4 ${
                        isLegend
                          ? 'border-amber-500 bg-[#141008]'
                          : 'border-slate-800 bg-[#0b0e14]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/40 text-[10px] font-bold text-cyan-300">
                            {jet.seats} SEATS
                          </span>
                          <span className="font-mono-num text-xs font-extrabold text-amber-400">
                            {formatRands(jet.price)}
                          </span>
                        </div>
                        <h3 className="font-display text-base font-bold text-white mt-2">
                          {jet.name}
                        </h3>
                        <p className="text-xs text-slate-400 mt-1 leading-relaxed">{jet.description}</p>
                        <div className="flex flex-wrap gap-1 mt-2 text-[10px] text-slate-300">
                          {jet.hasTv && <span className="px-1.5 py-0.5 rounded bg-slate-800">Smart TV</span>}
                          {jet.hasBed && <span className="px-1.5 py-0.5 rounded bg-slate-800">Bed</span>}
                          {jet.hasKitchen && <span className="px-1.5 py-0.5 rounded bg-slate-800">Kitchen & Fridge</span>}
                          {jet.hasShower && <span className="px-1.5 py-0.5 rounded bg-slate-800">Shower</span>}
                          {jet.goldSeats && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">
                              Gold Seats
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <button
                          onClick={() => {
                            onBuyOrSpawnJet(jet.id, 'polokwane_airport');
                            if (owned || canAfford) onClose();
                          }}
                          disabled={!owned && !canAfford}
                          className={`w-full py-2.5 px-3 rounded-xl text-xs font-extrabold cursor-pointer ${
                            active
                              ? 'bg-emerald-500/20 border border-emerald-500/50 text-emerald-300'
                              : owned
                                ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
                                : canAfford
                                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {active
                            ? 'Spawned at Runway · Board [F]'
                            : owned
                              ? 'Spawn at Polokwane Airport'
                              : `BUY JET · ${formatRands(jet.price)}`}
                        </button>
                        {owned && (ownsCastle || rentsCastle) && (
                          <button
                            onClick={() => {
                              onBuyOrSpawnJet(jet.id, 'polokwane_castle');
                              onClose();
                            }}
                            className="w-full py-1.5 px-3 rounded-lg border border-amber-500/40 text-amber-300 text-[11px] font-semibold hover:bg-amber-500/15 cursor-pointer"
                          >
                            Spawn on Castle Jet Pad
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3G. HOUSE TV SHOP */}
          {activeTab === 'tv_shop' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {TV_SHOP_CATALOG.map((item) => {
                const canAfford = totalCash >= item.price;
                return (
                  <div
                    key={item.id}
                    className="p-4 rounded-xl border border-slate-800 bg-[#0b0e14] flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[10px] font-bold uppercase">
                          {item.category === 'money_pack' ? 'TV Investment' : 'Home Delivery'}
                        </span>
                        <span className="font-mono-num text-xs font-bold text-emerald-400">
                          {formatRands(item.price)}
                        </span>
                      </div>
                      <h3 className="font-display text-base font-bold text-white mt-1.5">{item.name}</h3>
                      <p className="text-xs text-slate-400 mt-1 leading-relaxed">{item.description}</p>
                    </div>
                    <button
                      onClick={() => onBuyTvShopItem(item.id)}
                      disabled={!canAfford}
                      className={`w-full py-2.5 px-4 rounded-lg text-xs font-extrabold cursor-pointer ${
                        canAfford
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {item.payoutBonus
                        ? `Invest ${formatRands(item.price)} → Return ${formatRands(item.payoutBonus)}`
                        : `Order on TV · ${formatRands(item.price)}`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* 3H. HOTELS */}
          {activeTab === 'hotel' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {HOTEL_CATALOG.map((hotel) => {
                  const canAffordRoom = totalCash >= hotel.pricePerNight;
                  const canAffordFood = totalCash >= hotel.roomServiceCost;
                  return (
                    <div
                      key={hotel.id}
                      className="p-4 rounded-xl border border-slate-800 bg-[#0b0e14] flex flex-col justify-between gap-3.5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-purple-300">{hotel.district}</span>
                          <span className="font-mono-num text-xs font-bold text-amber-400">
                            {formatRands(hotel.pricePerNight)} / night
                          </span>
                        </div>
                        <h3 className="font-display text-base font-bold text-white mt-1">
                          {hotel.hotelName}
                        </h3>
                        <p className="text-xs text-slate-400 mt-1 leading-relaxed">{hotel.description}</p>
                      </div>
                      <div className="space-y-2 pt-2 border-t border-slate-800">
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            onClick={() => {
                              onCheckInHotelRoom(hotel.id, 'day');
                              onClose();
                            }}
                            disabled={!canAffordRoom}
                            className={`py-2 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                              canAffordRoom
                                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                : 'bg-slate-800/50 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            Sleep → Day
                          </button>
                          <button
                            onClick={() => {
                              onCheckInHotelRoom(hotel.id, 'night');
                              onClose();
                            }}
                            disabled={!canAffordRoom}
                            className={`py-2 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                              canAffordRoom
                                ? 'bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white'
                                : 'bg-slate-800/50 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            Rest → Night
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            onClick={() => onOrderRoomService(hotel.id)}
                            disabled={!canAffordFood}
                            className="py-1.5 px-2 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            Room Service · {formatRands(hotel.roomServiceCost)}
                          </button>
                          <button
                            onClick={() => onFreshenUpHotel(hotel.id)}
                            className="py-1.5 px-2 rounded-lg border border-slate-700 text-xs text-slate-200 hover:border-amber-500/60 cursor-pointer"
                          >
                            Freshen Up
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4. BUSINESS EMPIRE (TAXI FLEET, BUSINESSES & HOUSES) */}
          {activeTab === 'empire' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl border border-slate-800 bg-[#0b0e14]">
                <div>
                  <div className="text-[11px] text-slate-400">Active Taxi Fleet Yield</div>
                  <div className="font-mono-num text-base font-bold text-amber-400">
                    +{formatRands(activeFleetIncome)} / min
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Owned Businesses Yield</div>
                  <div className="font-mono-num text-base font-bold text-emerald-400">
                    +{formatRands(staticBizIncome)} / min
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Properties Owned</div>
                  <div className="font-mono-num text-base font-bold text-white">
                    {saveState.ownedHouses.length} / {HOUSE_CATALOG.length}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
                {[
                  { id: 'fleet' as const, label: 'Minibus Taxi Fleet' },
                  { id: 'businesses' as const, label: 'Limpopo Businesses' },
                  { id: 'houses' as const, label: 'Houses & Castle' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setEmpireSubTab(tab.id)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      empireSubTab === tab.id
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-[#0b0e14] border border-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {empireSubTab === 'fleet' && (
                <div className="space-y-6">
                  {saveState.fleetTaxis.length > 0 && (
                    <div className="space-y-3">
                      <h3 className="font-display text-sm font-bold text-white">Active Fleet Dispatch</h3>
                      <div className="grid grid-cols-1 gap-3">
                        {saveState.fleetTaxis.map((unit) => {
                          const model = FLEET_TAXI_MODELS.find((m) => m.id === unit.modelId);
                          const stats = computeTaxiIncomePerMinute(unit, timeOfDay, demandPhase);
                          return (
                            <div
                              key={unit.id}
                              className="p-4 rounded-xl border border-slate-800 bg-[#0b0e14] space-y-3"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5">
                                  <span
                                    className="w-4 h-4 rounded-full border border-white/30"
                                    style={{ backgroundColor: unit.color }}
                                  />
                                  <span className="font-display text-sm font-bold text-white">
                                    {model?.name}
                                  </span>
                                  <span className="font-mono-num text-[11px] px-2 py-0.5 rounded bg-slate-800 text-amber-300">
                                    {unit.plate}
                                  </span>
                                </div>
                                <div className="font-mono-num text-xs font-bold text-emerald-400">
                                  +{formatRands(stats.netPerMin)}/min
                                </div>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                <select
                                  value={unit.driverId || ''}
                                  onChange={(e) =>
                                    onAssignFleetTaxi(unit.id, { driverId: e.target.value || null })
                                  }
                                  className="rounded-lg border border-slate-700 bg-[#0f131b] px-3 py-2 text-xs text-white"
                                >
                                  <option value="">-- Assign NPC Driver --</option>
                                  {saveState.hiredDrivers.map((dId) => {
                                    const d = NPC_DRIVER_CATALOG.find((x) => x.id === dId);
                                    return d ? (
                                      <option key={d.id} value={d.id}>
                                        {d.name} ({d.nickname})
                                      </option>
                                    ) : null;
                                  })}
                                </select>
                                <select
                                  value={unit.routeId || ''}
                                  onChange={(e) =>
                                    onAssignFleetTaxi(unit.id, { routeId: e.target.value || null })
                                  }
                                  className="rounded-lg border border-slate-700 bg-[#0f131b] px-3 py-2 text-xs text-white"
                                >
                                  <option value="">-- Select Route --</option>
                                  {TAXI_ROUTES.map((r) => (
                                    <option key={r.id} value={r.id}>
                                      {r.name} ({computeRouteDemandMultiplier(r, timeOfDay, demandPhase)}x)
                                    </option>
                                  ))}
                                </select>
                                <button
                                  onClick={() => onAssignFleetTaxi(unit.id, { active: !unit.active })}
                                  disabled={!unit.driverId || !unit.routeId}
                                  className={`py-2 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                                    unit.active
                                      ? 'bg-emerald-500 text-slate-950'
                                      : unit.driverId && unit.routeId
                                        ? 'bg-amber-500 text-slate-950'
                                        : 'bg-slate-800/50 text-slate-500 cursor-not-allowed'
                                  }`}
                                >
                                  {unit.active ? 'Running Live (Park)' : 'Dispatch to 3D World'}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {NPC_DRIVER_CATALOG.map((drv) => {
                      const hired = saveState.hiredDrivers.includes(drv.id);
                      const canAfford = totalCash >= drv.hireCost;
                      return (
                        <div
                          key={drv.id}
                          className="p-3.5 rounded-xl border border-slate-800 bg-[#0b0e14] flex flex-col justify-between gap-2.5"
                        >
                          <div>
                            <div className="flex justify-between text-xs font-bold text-white">
                              <span>
                                {drv.name} &ldquo;{drv.nickname}&rdquo;
                              </span>
                              <span className="text-amber-400">
                                {hired ? 'Hired' : formatRands(drv.hireCost)}
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 mt-1">{drv.bio}</p>
                          </div>
                          <button
                            onClick={() => onHireNpcDriver(drv.id)}
                            disabled={hired || !canAfford}
                            className={`w-full py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                              hired
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : canAfford
                                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            {hired ? 'On Roster' : `Hire · ${formatRands(drv.hireCost)}`}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-400">Taxi Color:</span>
                      {COLOR_SWATCHES.slice(0, 6).map((hex) => (
                        <button
                          key={hex}
                          onClick={() => setNewTaxiColor(hex)}
                          className={`w-5 h-5 rounded border ${
                            newTaxiColor === hex ? 'border-amber-400 scale-110' : 'border-slate-700'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {FLEET_TAXI_MODELS.map((m) => (
                        <div
                          key={m.id}
                          className="p-3.5 rounded-xl border border-slate-800 bg-[#0b0e14] flex flex-col justify-between gap-2.5"
                        >
                          <div>
                            <div className="text-xs font-bold text-white">{m.name}</div>
                            <div className="text-xs font-mono-num text-amber-400">{formatRands(m.price)}</div>
                            <p className="text-[11px] text-slate-400 mt-1">{m.description}</p>
                          </div>
                          <button
                            onClick={() => onBuyFleetTaxi(m.id, newTaxiColor)}
                            disabled={totalCash < m.price}
                            className="w-full py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 text-xs font-bold cursor-pointer"
                          >
                            Buy Fleet Taxi
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {empireSubTab === 'businesses' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {BUSINESS_CATALOG.map((biz) => {
                    const owned = saveState.ownedBusinesses.includes(biz.id);
                    const level = saveState.businessLevels[biz.id] || 1;
                    const upgradeCost = Math.round(biz.price * 0.65 * level);
                    const currentYield = Math.round(biz.incomePerMinute * (1 + (level - 1) * 0.45));
                    const cost = owned ? upgradeCost : biz.price;
                    const canAfford = totalCash >= cost;
                    return (
                      <div
                        key={biz.id}
                        className="p-4 rounded-xl border border-slate-800 bg-[#0b0e14] flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="flex justify-between text-xs">
                            <span className="text-amber-400">{biz.district}</span>
                            <span className="font-mono-num text-emerald-400">
                              {formatRands(currentYield)}/min
                            </span>
                          </div>
                          <h3 className="font-display text-base font-bold text-white mt-1">{biz.name}</h3>
                          <p className="text-xs text-slate-400 mt-1">{biz.description}</p>
                        </div>
                        <button
                          onClick={() => onBuyOrUpgradeBusiness(biz.id)}
                          disabled={!canAfford}
                          className={`w-full py-2 rounded-lg text-xs font-bold cursor-pointer ${
                            canAfford
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {owned
                            ? `Upgrade Lv.${level + 1} · ${formatRands(upgradeCost)}`
                            : `Buy · ${formatRands(biz.price)}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {empireSubTab === 'houses' && (
                <div className="space-y-3">
                  <button
                    onClick={() => onSwitchTab('life')}
                    className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                  >
                    Open Full 20 Houses + Polokwane Castle Manager →
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 5. SOUTH AFRICAN LIFESTYLE & CITY HOTSPOTS */}
          {activeTab === 'jobs' && (
            <div className="space-y-4">
              {/* Header Hero Banner */}
              <div className="p-4 rounded-2xl border border-amber-500/50 bg-gradient-to-r from-[#171107] to-[#0c141d] flex flex-wrap items-center justify-between gap-3 shadow-xl">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-extrabold uppercase tracking-wider border border-amber-500/40">
                      100% Free Roam
                    </span>
                    <span className="text-xs font-black text-white">Live Your 2K Lifestyle</span>
                  </div>
                  <div className="font-display text-sm font-extrabold text-amber-300">
                    Explore South African City Venues, Clubs, Beaches &amp; Dining
                  </div>
                  <p className="text-xs text-slate-300 max-w-xl leading-relaxed">
                    Zero forced missions or timers. Roam the open world freely: grab a kota or braai, party to amapiano log-drums, workout at the gym, swim at the mansion pool, or cruise in your luxury ride!
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onOpenCareersModal?.();
                      onClose();
                    }}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer shadow-lg transition-transform active:scale-95"
                  >
                    <DollarSign className="w-4 h-4" />
                    <span>Careers &amp; Pay (16 Jobs)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onOpenFamilyModal?.();
                      onClose();
                    }}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer transition-transform active:scale-95"
                  >
                    <Heart className="w-3.5 h-3.5 fill-white" />
                    <span>Family &amp; Dating</span>
                  </button>
                </div>
              </div>

              {/* Category Pills & Search */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { id: 'all' as const, label: 'All Hotspots', icon: Sparkles },
                    { id: 'dining' as const, label: 'Shisanyama & Kotas', icon: Utensils },
                    { id: 'nightlife' as const, label: 'Amapiano Clubs', icon: Music },
                    { id: 'fitness' as const, label: 'Gyms & Sports', icon: Dumbbell },
                    { id: 'shopping' as const, label: 'Malls & Boutiques', icon: Shirt },
                    { id: 'beaches' as const, label: 'Pools & Beaches', icon: Sun },
                    { id: 'social' as const, label: 'Social & Hangouts', icon: Users },
                  ].map((cat) => {
                    const CatIcon = cat.icon;
                    const isSelected = lifestyleCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setLifestyleCategory(cat.id)}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-amber-500 text-slate-950 shadow-md'
                            : 'bg-[#0f141f] border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
                        }`}
                      >
                        <CatIcon className="w-3.5 h-3.5" />
                        <span>{cat.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="relative w-full sm:w-60">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={lifestyleSearch}
                    onChange={(e) => setLifestyleSearch(e.target.value)}
                    placeholder="Search venue or food..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-700/80 bg-[#0b0e14] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              {/* Venues Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {LIFESTYLE_VENUES.filter((venue) => {
                  if (lifestyleCategory !== 'all' && venue.category !== lifestyleCategory) return false;
                  if (lifestyleSearch.trim()) {
                    const q = lifestyleSearch.trim().toLowerCase();
                    return (
                      venue.name.toLowerCase().includes(q) ||
                      venue.district.toLowerCase().includes(q) ||
                      venue.tagline.toLowerCase().includes(q) ||
                      venue.highlights.some((h) => h.toLowerCase().includes(q))
                    );
                  }
                  return true;
                }).map((venue) => {
                  const distMeters = Math.round(Math.hypot(playerX - venue.x, playerZ - venue.z));
                  const canAfford = venue.entryCost === 0 || totalCash >= venue.entryCost;

                  return (
                    <div
                      key={venue.id}
                      className="p-4 rounded-2xl border border-slate-800 bg-[#0d121c] flex flex-col justify-between gap-3.5 hover:border-amber-400/50 transition-colors shadow-lg"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-[10px] font-extrabold text-amber-300 uppercase">
                            {venue.category}
                          </span>
                          <span className="text-[11px] font-mono-num font-bold text-slate-400 flex items-center gap-1">
                            <Navigation className="w-3 h-3 text-amber-400" />
                            {distMeters}m away
                          </span>
                        </div>

                        <div>
                          <h3 className="font-display text-sm font-black text-white">{venue.name}</h3>
                          <div className="text-[11px] font-semibold text-amber-400/90 mt-0.5">{venue.tagline}</div>
                          <div className="text-[10px] text-slate-400 mt-0.5">{venue.district} · {venue.hours}</div>
                        </div>

                        <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
                          {venue.description}
                        </p>

                        <div className="flex flex-wrap gap-1 pt-1">
                          {venue.highlights.map((tag) => (
                            <span
                              key={tag}
                              className="px-2 py-0.5 rounded-md bg-slate-800/80 text-[10px] text-slate-300 font-medium"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2 pt-2 border-t border-slate-800">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 text-[11px]">Cost / Entry:</span>
                          <span className="font-mono-num font-bold text-emerald-400">
                            {venue.entryCost === 0 ? 'Free' : formatRands(venue.entryCost)}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onPerformLifestyleActivity?.(venue);
                            }}
                            disabled={!canAfford}
                            className="py-2 px-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-black cursor-pointer text-center truncate shadow transition-transform active:scale-95"
                          >
                            {venue.actionLabel}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              onSetWaypoint?.({ x: venue.x, z: venue.z, label: venue.name });
                              onClose();
                            }}
                            className="py-2 px-2.5 rounded-xl bg-[#141d2d] hover:bg-[#1b263b] border border-slate-700 text-slate-200 text-xs font-bold cursor-pointer text-center truncate flex items-center justify-center gap-1.5 transition-transform active:scale-95"
                          >
                            <Compass className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <span>GPS Waypoint</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 5B. SMARTPHONE (PROTAGONIST BRANDED HANDSET, BANK, CONTACTS, RADIO, GUNS AFTER M25) */}
          {activeTab === 'phone' && (
            <div className="space-y-6">
              {(() => {
                const activeProt =
                  PROTAGONISTS.find((p) => p.id === saveState.activeProtagonistId) ||
                  PROTAGONISTS[0];
                return (
                  <div
                    className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border bg-[#0b0e14]"
                    style={{ borderColor: `${activeProt.accentHex}88` }}
                  >
                    <div>
                      <div className="text-sm font-extrabold text-white">{activeProt.phoneName}</div>
                      <div className="text-[11px] text-slate-400">{activeProt.phoneTagline}</div>
                    </div>
                    <div
                      className="text-[11px] font-bold px-2.5 py-1 rounded-md text-slate-950"
                      style={{ backgroundColor: activeProt.accentHex }}
                    >
                      {activeProt.phoneTier.toUpperCase()} · {activeProt.name}
                    </div>
                  </div>
                );
              })()}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-slate-800 bg-[#0b0e14] space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-bold text-white flex items-center gap-2">
                      <Wallet className="w-4 h-4 text-emerald-400" />
                      Limpopo Mobile Bank
                    </h3>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="p-3 rounded-lg bg-[#0f131b] border border-slate-800">
                      <div className="text-[11px] text-slate-400">Cash on Hand</div>
                      <div className="font-mono-num text-sm font-bold text-emerald-400">
                        {formatRands(saveState.cash)}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-[#0f131b] border border-slate-800">
                      <div className="text-[11px] text-slate-400">Bank Account</div>
                      <div className="font-mono-num text-sm font-bold text-sky-400">
                        {formatRands(saveState.bank)}
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => onBankTransfer('deposit', 1000)}
                      className="py-2 px-3 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-semibold cursor-pointer"
                    >
                      Deposit R 1,000
                    </button>
                    <button
                      onClick={() => onBankTransfer('withdraw', 1000)}
                      className="py-2 px-3 rounded-lg bg-sky-500/20 border border-sky-500/40 text-sky-300 text-xs font-semibold cursor-pointer"
                    >
                      Withdraw R 1,000
                    </button>
                    <button
                      onClick={() => onBankTransfer('deposit', saveState.cash)}
                      className="py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      Deposit All
                    </button>
                    <button
                      onClick={() => onBankTransfer('withdraw', saveState.bank)}
                      className="py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      Withdraw All
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-slate-800 bg-[#0b0e14] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-bold text-white flex items-center gap-2">
                      <PhoneCall className="w-4 h-4 text-amber-400" />
                      Call Limpopo Contacts
                    </h3>
                    <button
                      onClick={() => onSwitchTab('dealership')}
                      className="text-xs font-semibold text-sky-400 hover:text-sky-300 cursor-pointer"
                    >
                      5 Car Dealerships →
                    </button>
                  </div>
                  {LIMPOPO_FRIENDS.map((fr) => (
                    <div
                      key={fr.name}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#0f131b] border border-slate-800"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">{fr.name}</div>
                        <div className="text-[11px] text-slate-400 truncate">{fr.role}</div>
                      </div>
                      <button
                        onClick={() => onCallFriend(`${fr.name}: "${fr.quote}"`)}
                        className="px-3 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold cursor-pointer shrink-0"
                      >
                        Call
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-800 bg-[#0b0e14] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-white flex items-center gap-2">
                      <Radio className="w-4 h-4 text-amber-400" />
                      Limpopo Car Radio (Press R in Car)
                    </h3>
                    {activeRadioStation !== 'off' && (
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {RADIO_STATION_META[activeRadioStation].frequency} · Host:{' '}
                        <span className="text-slate-200 font-semibold">
                          {RADIO_STATION_META[activeRadioStation].djName}
                        </span>{' '}
                        · {RADIO_STATION_META[activeRadioStation].tagline}
                      </p>
                    )}
                  </div>
                  <span className="text-xs text-amber-300 font-semibold">
                    {RADIO_STATIONS.find((s) => s.id === activeRadioStation)?.name || 'Amapiano FM'}
                  </span>
                </div>

                {activeRadioStation !== 'off' && (
                  <div className="p-3 rounded-lg border border-slate-800 bg-[#0f131b] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase text-slate-950"
                          style={{
                            backgroundColor:
                              radioSegment && radioSegment.stationId === activeRadioStation
                                ? radioSegment.accent
                                : RADIO_STATIONS.find((s) => s.id === activeRadioStation)?.accent || '#f59e0b',
                          }}
                        >
                          {radioSegment && radioSegment.stationId === activeRadioStation
                            ? radioSegment.kind === 'ad'
                              ? 'LOCAL AD'
                              : radioSegment.kind === 'talk'
                                ? 'TALK SHOW'
                                : 'NOW PLAYING'
                            : 'ON AIR'}
                        </span>
                        <span className="text-xs font-bold text-white truncate">
                          {radioSegment && radioSegment.stationId === activeRadioStation
                            ? radioSegment.title
                            : RADIO_STATION_META[activeRadioStation].tracks[0]?.title}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">
                        {radioSegment && radioSegment.stationId === activeRadioStation
                          ? radioSegment.line || radioSegment.subtitle
                          : `${RADIO_STATION_META[activeRadioStation].tracks[0]?.artist || ''} · Music, DJ talk shows & local Limpopo ads`}
                      </p>
                    </div>
                    {onTriggerRadioBreak && (
                      <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                        <button
                          type="button"
                          onClick={() => onTriggerRadioBreak('music')}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] font-bold text-white cursor-pointer"
                        >
                          Next Track
                        </button>
                        <button
                          type="button"
                          onClick={() => onTriggerRadioBreak('talk')}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-[10px] font-bold text-amber-200 cursor-pointer"
                        >
                          DJ Talk
                        </button>
                        <button
                          type="button"
                          onClick={() => onTriggerRadioBreak('ad')}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-[10px] font-bold text-emerald-200 cursor-pointer"
                        >
                          Local Ad
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                  {RADIO_STATIONS.map((st) => {
                    const meta = RADIO_STATION_META[st.id];
                    return (
                      <button
                        key={st.id}
                        onClick={() => onSelectRadio(st.id)}
                        className={`p-2 rounded-lg border text-left cursor-pointer ${
                          activeRadioStation === st.id
                            ? 'border-amber-500 bg-amber-500/15 text-white'
                            : 'border-slate-800 bg-[#0f131b] text-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold truncate">{st.name}</span>
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {st.id === 'off' ? st.genre : `${meta.frequency} · ${st.genre}`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Armory Unlocked After Mission 25 */}
              <div className="p-4 rounded-xl border border-slate-800 bg-[#0b0e14] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-white flex items-center gap-2">
                      <Crosshair className="w-4 h-4 text-rose-400" />
                      Limpopo Armory &amp; Personal Defense
                    </h3>
                    <p className="text-xs text-slate-400">
                      Right-Click Aim · Left-Click/G Fire · R Reload · Tab/Q Weapon Wheel (Slow-Mo) · Buy weapons with your rands!
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded bg-rose-500/20 border border-rose-500/40 text-[10px] font-extrabold text-rose-300">
                    ARMORY OPEN
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {WEAPON_CATALOG.map((wp) => {
                    const owned = saveState.ownedWeapons?.includes(wp.id);
                    const equipped = saveState.equippedWeaponId === wp.id;
                    const canAfford = totalCash >= wp.price;
                    const ammo = saveState.weaponAmmo?.[wp.id] || {
                      mag: wp.magSize,
                      reserve: wp.reserveDefault,
                    };
                    return (
                      <div
                        key={wp.id}
                        className={`p-3.5 rounded-xl border bg-[#0f131b] flex flex-col justify-between gap-2.5 ${
                          gunsUnlocked ? 'border-slate-800' : 'border-slate-800/60 opacity-65'
                        }`}
                      >
                        <div>
                          <div className="flex justify-between text-xs">
                            <span className="text-rose-300 font-bold uppercase">
                              {wp.category} · DMG {wp.damage}{wp.pellets > 1 ? `×${wp.pellets}` : ''} · {wp.automatic ? 'AUTO' : 'SEMI'}
                            </span>
                            <span className="font-mono-num text-amber-400 font-bold">
                              {formatRands(wp.price)}
                            </span>
                          </div>
                          <div className="text-sm font-bold text-white mt-1">{wp.name}</div>
                          <p className="text-xs text-slate-400 mt-0.5">{wp.description}</p>
                          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-mono-num text-slate-300">
                            <span>MAG {wp.magSize}</span>
                            <span>RNG {wp.range}m</span>
                            {wp.driveByAllowed && <span className="text-sky-300 font-bold">DRIVE-BY</span>}
                            {wp.scoped && <span className="text-emerald-300 font-bold">6X SCOPE</span>}
                            {owned && (
                              <span className="text-amber-300 font-bold">
                                AMMO {ammo.mag}/{ammo.reserve}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => onBuyOrEquipWeapon(wp.id)}
                            disabled={!gunsUnlocked || (!owned && !canAfford)}
                            className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                              !gunsUnlocked
                                ? 'bg-slate-800/70 text-slate-500 cursor-not-allowed'
                                : equipped
                                  ? 'bg-emerald-500/20 border border-emerald-500/50 text-emerald-300'
                                  : owned
                                    ? 'bg-slate-800 hover:bg-slate-700 text-white'
                                    : canAfford
                                      ? 'bg-rose-500 hover:bg-rose-400 text-white'
                                      : 'bg-slate-800/50 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            {!gunsUnlocked
                              ? 'Locked (Mission 25 Required)'
                              : equipped
                                ? 'Equipped (Click to Holster)'
                                : owned
                                  ? 'Equip Weapon'
                                  : `Buy · ${formatRands(wp.price)}`}
                          </button>
                          {owned && onBuyAmmo && (
                            <button
                              onClick={() => onBuyAmmo(wp.id)}
                              disabled={totalCash < wp.ammoPackPrice}
                              className="py-2 px-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-slate-950 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                            >
                              +{wp.ammoPackSize} Ammo · {formatRands(wp.ammoPackPrice)}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 6. MULTIPLAYER & CHAT */}
          {activeTab === 'multiplayer' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 space-y-4">
                <div className="p-4 rounded-xl border border-slate-800 bg-[#0b0e14] space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Status</span>
                    <span className="font-semibold text-amber-400">
                      {gameMode === 'online'
                        ? onlineConnected
                          ? `Online · ${roomName}`
                          : 'Reconnecting...'
                        : 'Offline Single-Player'}
                    </span>
                  </div>
                  {[
                    { id: 'limpopo-central', name: 'Limpopo Central' },
                    { id: 'polokwane-vip', name: 'Polokwane & Mall' },
                    { id: 'tibane-crew', name: 'Tibane & Seshego Crew' },
                  ].map((srv) => (
                    <button
                      key={srv.id}
                      onClick={() => onJoinOnlineRoom(srv.id)}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-slate-800 bg-[#0f131b] hover:border-amber-500 text-xs text-white cursor-pointer"
                    >
                      <span>{srv.name}</span>
                      <Globe className="w-3.5 h-3.5 text-amber-400" />
                    </button>
                  ))}
                  <div className="flex gap-2 pt-2 border-t border-slate-800">
                    <input
                      type="text"
                      value={friendRoomInput}
                      onChange={(e) => setFriendRoomInput(e.target.value)}
                      placeholder="Private room code..."
                      className="flex-1 rounded-lg border border-slate-700 bg-[#0f131b] px-3 py-2 text-xs text-white"
                    />
                    <button
                      onClick={() => {
                        if (friendRoomInput.trim()) {
                          onJoinOnlineRoom(friendRoomInput.trim());
                          setFriendRoomInput('');
                        }
                      }}
                      className="px-3 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold cursor-pointer"
                    >
                      Join
                    </button>
                  </div>
                  {gameMode === 'online' && (
                    <button
                      onClick={onSwitchOffline}
                      className="w-full py-2 rounded-lg border border-slate-700 text-xs text-slate-300 cursor-pointer"
                    >
                      Switch to Offline Solo
                    </button>
                  )}
                </div>

                <div className="p-4 rounded-xl border border-slate-800 bg-[#0b0e14] space-y-2">
                  <div className="text-xs font-semibold text-white">
                    Players ({remotePlayers.length + 1})
                  </div>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto text-xs">
                    <div className="flex justify-between text-amber-400">
                      <span>{saveState.playerName} (You)</span>
                      <span className="font-mono-num">{formatRands(saveState.cash)}</span>
                    </div>
                    {remotePlayers.map((rp) => (
                      <div key={rp.id} className="flex justify-between text-slate-300">
                        <span className="truncate">{rp.name}</span>
                        <span className="font-mono-num text-slate-400">{formatRands(rp.netWorth)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 flex flex-col rounded-xl border border-slate-800 bg-[#0b0e14] overflow-hidden min-h-[300px]">
                <div className="px-4 py-3 border-b border-slate-800 text-xs font-semibold text-white">
                  Room Chat
                </div>
                <div className="flex-1 p-4 space-y-2 overflow-y-auto max-h-64">
                  {gameMode !== 'online' ? (
                    <p className="text-xs text-slate-400">
                      Join an online room on the left to cruise and chat live with friends.
                    </p>
                  ) : (
                    chatMessages.map((msg) => (
                      <div key={msg.id} className="text-xs">
                        {msg.isSystem ? (
                          <span className="text-amber-400/90">{msg.text}</span>
                        ) : (
                          <div>
                            <span className="font-semibold text-sky-400">{msg.senderName}: </span>
                            <span className="text-slate-200">{msg.text}</span>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (chatInput.trim() && gameMode === 'online') {
                      onSendChat(chatInput.trim());
                      setChatInput('');
                    }
                  }}
                  className="p-3 border-t border-slate-800 flex gap-2"
                >
                  <input
                    type="text"
                    disabled={gameMode !== 'online'}
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder={gameMode === 'online' ? 'Type a message...' : 'Go online to chat'}
                    className="flex-1 rounded-lg border border-slate-700 bg-[#0f131b] px-3 py-2 text-xs text-white disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={gameMode !== 'online'}
                    className="px-3.5 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Send
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* 7. 360° CAMERA & CONTROLS */}
          {activeTab === 'camera' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-slate-800 bg-[#0b0e14] space-y-4">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-semibold text-white">Swipe / Orbit Sensitivity</span>
                    <span className="font-mono-num font-bold text-amber-400">
                      {saveState.cameraSensitivity.toFixed(2)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.35}
                    max={2.4}
                    step={0.05}
                    value={saveState.cameraSensitivity}
                    onChange={(e) =>
                      onUpdateCameraSettings({ cameraSensitivity: parseFloat(e.target.value) })
                    }
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-semibold text-white">Camera Distance</span>
                    <span className="font-mono-num font-bold text-sky-400">
                      {Math.round(saveState.cameraDistance * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.65}
                    max={1.65}
                    step={0.05}
                    value={saveState.cameraDistance}
                    onChange={(e) =>
                      onUpdateCameraSettings({ cameraDistance: parseFloat(e.target.value) })
                    }
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-800 bg-[#0b0e14] space-y-3">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateCameraSettings({ cameraAutoCenter: !saveState.cameraAutoCenter })
                  }
                  className="w-full flex justify-between px-3.5 py-2.5 rounded-lg border border-slate-800 bg-[#0f131b] text-xs font-medium text-white cursor-pointer"
                >
                  <span>Auto-Follow Behind Player</span>
                  <span className="font-bold text-amber-400">
                    {saveState.cameraAutoCenter ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateCameraSettings({ cameraInvertY: !saveState.cameraInvertY })}
                  className="w-full flex justify-between px-3.5 py-2.5 rounded-lg border border-slate-800 bg-[#0f131b] text-xs font-medium text-white cursor-pointer"
                >
                  <span>Invert Vertical Swipe</span>
                  <span className="font-bold text-amber-400">
                    {saveState.cameraInvertY ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRecenterCamera();
                    onClose();
                  }}
                  className="w-full py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer"
                >
                  Center Behind Player
                </button>
              </div>
            </div>
          )}

          {/* 8. GAME SETTINGS */}
          {activeTab === 'settings' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-slate-800 bg-[#0b0e14] space-y-4">
                <div>
                  <span className="block text-xs font-bold text-slate-300 mb-2">Sound Volume</span>
                  <div className="grid grid-cols-2 gap-2">
                    {(['loud', 'quiet'] as const).map((vol) => (
                      <button
                        key={vol}
                        onClick={() => onUpdateSettings({ soundVolume: vol })}
                        className={`py-2 px-3 rounded-lg border text-xs font-bold capitalize cursor-pointer ${
                          saveState.settings.soundVolume === vol
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-[#0f131b] text-slate-300 border-slate-700'
                        }`}
                      >
                        {vol}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-bold text-slate-300 mb-2">Car Radio & Music</span>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { val: true, label: 'Music ON' },
                      { val: false, label: 'Music OFF' },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        onClick={() => onUpdateSettings({ musicEnabled: opt.val })}
                        className={`py-2 px-3 rounded-lg border text-xs font-bold cursor-pointer ${
                          saveState.settings.musicEnabled === opt.val
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-[#0f131b] text-slate-300 border-slate-700'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-bold text-slate-300 mb-2">3D Graphics Quality</span>
                  <div className="grid grid-cols-2 gap-2">
                    {(['high', 'low'] as const).map((q) => (
                      <button
                        key={q}
                        onClick={() => onUpdateSettings({ graphicsQuality: q })}
                        className={`py-2 px-3 rounded-lg border text-xs font-bold uppercase cursor-pointer ${
                          saveState.settings.graphicsQuality === q
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-[#0f131b] text-slate-300 border-slate-700'
                        }`}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-800 bg-[#0b0e14] space-y-4">
                <div>
                  <span className="block text-xs font-bold text-slate-300 mb-2">
                    Car Steering Controls
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(['wheel', 'arrows', 'tilt'] as ControlMode[]).map((cm) => (
                      <button
                        key={cm}
                        onClick={() => onUpdateSettings({ controlMode: cm })}
                        className={`py-2 px-2 rounded-lg border text-xs font-bold capitalize cursor-pointer ${
                          saveState.settings.controlMode === cm
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-[#0f131b] text-slate-300 border-slate-700'
                        }`}
                      >
                        {cm}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-bold text-slate-300 mb-2">
                    Limpopo Language Greeting Style
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'en' as GameLanguage, label: 'English (SA)' },
                      { id: 'nso' as GameLanguage, label: 'Sepedi (Dumela!)' },
                      { id: 've' as GameLanguage, label: 'Tshivenda (Ndaa!)' },
                      { id: 'ts' as GameLanguage, label: 'Xitsonga (Avuxeni!)' },
                    ].map((lang) => (
                      <button
                        key={lang.id}
                        onClick={() => onUpdateSettings({ language: lang.id })}
                        className={`py-2 px-3 rounded-lg border text-xs font-bold cursor-pointer ${
                          saveState.settings.language === lang.id
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-[#0f131b] text-slate-300 border-slate-700'
                        }`}
                      >
                        {lang.label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  onClick={() => onSwitchTab('camera')}
                  className="w-full py-2.5 px-3 rounded-lg border border-slate-700 bg-[#0f131b] hover:border-amber-500/60 text-xs font-semibold text-amber-300 cursor-pointer"
                >
                  Open 360° Camera Sensitivity Settings →
                </button>

                <PWAInstallButton variant="primary" />
              </div>
            </div>
          )}

          {/* 9. ACHIEVEMENTS */}
          {activeTab === 'achievements' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {ACHIEVEMENT_CATALOG.map((ach) => {
                const unlocked = saveState.unlockedAchievements.includes(ach.id);
                return (
                  <div
                    key={ach.id}
                    className={`p-4 rounded-xl border flex items-start gap-3 ${
                      unlocked
                        ? 'border-amber-500/60 bg-amber-500/10'
                        : 'border-slate-800 bg-[#0b0e14] opacity-75'
                    }`}
                  >
                    <div
                      className={`p-2 rounded-lg shrink-0 ${
                        unlocked ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-500'
                      }`}
                    >
                      <Award className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-white">{ach.title}</h3>
                        {unlocked && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                            UNLOCKED
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">{ach.description}</p>
                      <div className="text-[11px] font-semibold text-amber-400 mt-1">
                        {ach.rewardText}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 10. BIG GAME PAUSE MENU (ESC) */}
          {activeTab === 'pause' && (
            <div className="max-w-md mx-auto space-y-2.5 py-2">
              <button
                onClick={onClose}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-extrabold cursor-pointer"
              >
                <Play className="w-4 h-4" />
                RESUME LIMPOPO
              </button>
              {activeMission && (
                <button
                  onClick={() => {
                    onRestartJob();
                    onClose();
                  }}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-slate-700 bg-[#0b0e14] hover:border-amber-500/60 text-xs font-bold text-white cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4 text-amber-400" />
                  RESTART CURRENT MISSION
                </button>
              )}
              <button
                onClick={() => {
                  onManualSaveGame();
                  onClose();
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-slate-700 bg-[#0b0e14] hover:border-emerald-500/60 text-xs font-bold text-emerald-300 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                SAVE GAME PROGRESS
              </button>
              <button
                onClick={() => onSwitchTab('settings')}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-slate-700 bg-[#0b0e14] hover:border-amber-500/60 text-xs font-bold text-white cursor-pointer"
              >
                <Settings className="w-4 h-4 text-amber-400" />
                SETTINGS
              </button>
              <button
                onClick={() => onSwitchTab('achievements')}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-slate-700 bg-[#0b0e14] hover:border-amber-500/60 text-xs font-bold text-white cursor-pointer"
              >
                <Award className="w-4 h-4 text-amber-400" />
                ACHIEVEMENTS ({saveState.unlockedAchievements.length}/{ACHIEVEMENT_CATALOG.length})
              </button>
              <button
                onClick={() => onSwitchTab('jobs')}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-amber-500/60 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-extrabold text-amber-300 cursor-pointer"
              >
                <Crown className="w-4 h-4" />
                {brandsUnlocked
                  ? 'ALL BRANDS UNLOCKED (MISSION 30+)'
                  : `UNLOCK ALL BRANDS AT MISSION 30 (${missionDoneCount}/30)`}
              </button>
              <PWAInstallButton variant="primary" />
              <button
                onClick={onQuitToMenu}
                className="w-full py-2.5 px-4 rounded-xl border border-rose-500/40 bg-rose-950/20 hover:bg-rose-950/40 text-xs font-bold text-rose-300 cursor-pointer"
              >
                QUIT TO START MENU
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
