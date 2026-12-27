import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Baby,
  BedDouble,
  Briefcase,
  Building2,
  Bus,
  CalendarHeart,
  Camera,
  Car,
  CloudFog,
  CloudLightning,
  CloudRain,
  Coins,
  Compass,
  Crosshair,
  Crown,
  DoorOpen,
  Droplets,
  Dumbbell,
  Film,
  Gem,
  Globe,
  Heart,
  Home,
  Laptop,
  LayoutGrid,
  Lock,
  MapPin,
  MessageCircle,
  Moon,
  Music2,
  Pause,
  Plane,
  Play,
  RotateCw,
  Save,
  Settings,
  Shield,
  Shirt,
  ShowerHead,
  Smartphone,
  Sofa,
  Sparkles,
  Star,
  Store,
  Sun,
  Sunset,
  Swords,
  Tv,
  Unlock,
  Users,
  Utensils,
  Volume2,
  VolumeX,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import { CarControlsHud } from './components/CarControlsHud';
import { CareersAndMoneyModal, CareersModalTab } from './components/CareersAndMoneyModal';
import { ChoosePlayerScreen } from './components/ChoosePlayerScreen';
import { ActiveModalTab, FeatureModals } from './components/FeatureModals';
import {
  computeFirstKissChance,
  FamilyModalSubTab,
  FamilyRelationshipModal,
} from './components/FamilyRelationshipModal';
import { HouseTvModal, TvCategoryId } from './components/HouseTvModal';
import { HouseKitchenModal } from './components/HouseKitchenModal';
import { InteractiveShiftKind, InteractiveShiftOverlay } from './components/InteractiveShiftOverlay';
import { CharacterSwitchWheel } from './components/CharacterSwitchWheel';
import { WeaponCrosshair } from './components/WeaponCrosshair';
import { WeaponWheel } from './components/WeaponWheel';
import { LaunchScreen } from './components/LaunchScreen';
import { LoadingScreen } from './components/LoadingScreen';
import { Minimap } from './components/Minimap';
import { MapWaypoint } from './components/LimpopoWorldMap';
import { NpcSubtitleBar } from './components/NpcSubtitleBar';
import { RadioBroadcastBar } from './components/RadioBroadcastBar';
import { OfflineIndicator } from './components/PWAInstallButton';
import { WalkJoystick } from './components/WalkJoystick';
import { RADIO_STATIONS, soundEngine } from './game/audio';
import { ActiveNpcSubtitle, npcVoicePlayer } from './game/npcVoicePlayer';
import { ActiveRadioSegment, radioBroadcast } from './game/radioBroadcast';
import { RADIO_STATION_META } from './game/radioContent';
import {
  ACHIEVEMENT_CATALOG,
  AIRPORT_CATALOG,
  buildDefaultCareerStats,
  buildDefaultFamilyLife,
  buildDefaultProtagonistStates,
  BUSINESS_CATALOG,
  CAREER_CATALOG,
  CLOTHING_CATALOG,
  computeTaxiIncomePerMinute,
  DATE_VENUES,
  DEALERSHIP_CATALOG,
  DEFAULT_SAVE_STATE,
  FIELD_DISPATCH_ROUTES,
  FLEET_TAXI_MODELS,
  FOOD_CATALOG,
  formatRands,
  HOTEL_CATALOG,
  HOUSE_CATALOG,
  JET_CATALOG,
  NPC_DRIVER_CATALOG,
  POLICE_DISPATCH_SPOTS,
  PROTAGONISTS,
  TAXI_PICKUP_STOPS,
  TAXI_ROUTES,
  TV_SHOP_CATALOG,
  VEHICLE_CATALOG,
  WEAPON_CATALOG,
} from './game/catalog';
import { GameEngine } from './game/GameEngine';
import { LifestyleVenue } from './game/lifestyleData';
import { MultiplayerClient } from './game/multiplayerClient';
import {
  ActiveMission,
  CareerJobId,
  CharacterPresetDef,
  ChatMessage,
  ChildAgeGroup,
  ControlMode,
  FamilyChild,
  FamilyDateSession,
  FamilyLifeState,
  FieldShiftState,
  FleetTaxiUnit,
  GameMode,
  GameSettings,
  HudSnapshot,
  JobType,
  MoneyLedgerEntry,
  OutfitId,
  PlayerAppearance,
  PoliceDutyState,
  ProtagonistId,
  ProtagonistRuntimeState,
  RadioStationId,
  RelationshipStage,
  RemotePlayerState,
  SaveState,
  TaxiShiftState,
  TimeOfDay,
  WeatherType,
  WheelStyle,
  WorldPoi,
} from './game/types';

const STORAGE_KEY = '2k_lifestyle_save_v1';

const LEGACY_VEHICLE_MAP: Record<string, string> = {
  kasi_starter: 'polo_vivo',
  city_hatch: 'polo_gti',
  explorer_suv: 'bmw_x6',
  sandton_gt: 'bmw_m4',
  vantage_gt: 'merc_c63',
  legacy_lux: 'audi_rs3',
  bakkie_4x4: 'hilux_bakkie',
};

const LEGACY_HOUSE_MAP: Record<string, string> = {
  kasi_starter: 'tibane_house',
  tibane_shack: 'tibane_house',
  township_double: 'seshego_house',
  seshego_family: 'seshego_house',
  suburban_villa: 'lebowakgomo_house',
  lebowakgomo_villa: 'lebowakgomo_house',
  sandton_penthouse: 'polokwane_house',
  polokwane_mansion: 'polokwane_house',
};

function loadSavedState(): SaveState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SAVE_STATE;
    const parsed = JSON.parse(raw) as Partial<SaveState>;

    const rawVehicles = Array.isArray(parsed.ownedVehicles)
      ? parsed.ownedVehicles
      : DEFAULT_SAVE_STATE.ownedVehicles;
    const ownedVehicles = Array.from(
      new Set(rawVehicles.map((v) => LEGACY_VEHICLE_MAP[v] || v))
    );
    const activeVehicleId = parsed.activeVehicleId
      ? LEGACY_VEHICLE_MAP[parsed.activeVehicleId] || parsed.activeVehicleId
      : DEFAULT_SAVE_STATE.activeVehicleId;

    const rawHouses = Array.isArray(parsed.ownedHouses)
      ? parsed.ownedHouses
      : DEFAULT_SAVE_STATE.ownedHouses;
    const ownedHouses = Array.from(
      new Set(rawHouses.map((h) => LEGACY_HOUSE_MAP[h] || h))
    );
    const activeHouseId = parsed.activeHouseId
      ? LEGACY_HOUSE_MAP[parsed.activeHouseId] || parsed.activeHouseId
      : DEFAULT_SAVE_STATE.activeHouseId;

    const doneInit = Math.max(
      typeof parsed.completedMissions === 'number' ? parsed.completedMissions : 0,
      Array.isArray(parsed.completedMissionIds) ? parsed.completedMissionIds.length : 0
    );

    return {
      ...DEFAULT_SAVE_STATE,
      ...parsed,
      characterId:
        typeof parsed.characterId === 'string'
          ? parsed.characterId
          : DEFAULT_SAVE_STATE.characterId,
      characterLocked:
        typeof parsed.characterLocked === 'boolean' ? parsed.characterLocked : false,
      bank: typeof parsed.bank === 'number' ? parsed.bank : DEFAULT_SAVE_STATE.bank,
      health: typeof parsed.health === 'number' ? parsed.health : DEFAULT_SAVE_STATE.health,
      wantedStars:
        typeof parsed.wantedStars === 'number' ? parsed.wantedStars : DEFAULT_SAVE_STATE.wantedStars,
      carHealth:
        typeof parsed.carHealth === 'number' ? parsed.carHealth : DEFAULT_SAVE_STATE.carHealth,
      ownedVehicles,
      activeVehicleId,
      vehicleUpgrades:
        parsed.vehicleUpgrades && typeof parsed.vehicleUpgrades === 'object'
          ? parsed.vehicleUpgrades
          : {},
      ownedHouses,
      activeHouseId,
      castleRented: Boolean(parsed.castleRented),
      castleMonthDay:
        typeof parsed.castleMonthDay === 'number'
          ? parsed.castleMonthDay
          : DEFAULT_SAVE_STATE.castleMonthDay,
      castleWallColor:
        typeof parsed.castleWallColor === 'string'
          ? parsed.castleWallColor
          : DEFAULT_SAVE_STATE.castleWallColor,
      ownedJets: Array.isArray(parsed.ownedJets) ? parsed.ownedJets : [],
      activeJetId: typeof parsed.activeJetId === 'string' ? parsed.activeJetId : null,
      brandsUnlocked: Boolean(parsed.brandsUnlocked) || doneInit >= 30,
      strength: typeof parsed.strength === 'number' ? parsed.strength : DEFAULT_SAVE_STATE.strength,
      completedMissionIds: Array.isArray(parsed.completedMissionIds)
        ? parsed.completedMissionIds
        : [],
      ownedWeapons: Array.isArray(parsed.ownedWeapons) ? parsed.ownedWeapons : [],
      equippedWeaponId:
        typeof parsed.equippedWeaponId === 'string' ? parsed.equippedWeaponId : null,
      npcFriends: Array.isArray(parsed.npcFriends)
        ? parsed.npcFriends
        : DEFAULT_SAVE_STATE.npcFriends,
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? parsed.unlockedAchievements
        : [],
      radioStation: parsed.radioStation || DEFAULT_SAVE_STATE.radioStation,
      appearance: {
        ...DEFAULT_SAVE_STATE.appearance,
        ...(parsed.appearance || {}),
      },
      hiredDrivers: Array.isArray(parsed.hiredDrivers) ? parsed.hiredDrivers : [],
      fleetTaxis: Array.isArray(parsed.fleetTaxis) ? parsed.fleetTaxis : [],
      hunger: typeof parsed.hunger === 'number' ? parsed.hunger : DEFAULT_SAVE_STATE.hunger,
      energy: typeof parsed.energy === 'number' ? parsed.energy : DEFAULT_SAVE_STATE.energy,
      cameraSensitivity:
        typeof parsed.cameraSensitivity === 'number'
          ? parsed.cameraSensitivity
          : DEFAULT_SAVE_STATE.cameraSensitivity,
      cameraInvertY:
        typeof parsed.cameraInvertY === 'boolean'
          ? parsed.cameraInvertY
          : DEFAULT_SAVE_STATE.cameraInvertY,
      cameraAutoCenter:
        typeof parsed.cameraAutoCenter === 'boolean'
          ? parsed.cameraAutoCenter
          : DEFAULT_SAVE_STATE.cameraAutoCenter,
      cameraDistance:
        typeof parsed.cameraDistance === 'number'
          ? parsed.cameraDistance
          : DEFAULT_SAVE_STATE.cameraDistance,
      activeProtagonistId:
        parsed.activeProtagonistId === 'legend' ||
        parsed.activeProtagonistId === 'bra_t' ||
        parsed.activeProtagonistId === 'naledi'
          ? parsed.activeProtagonistId
          : DEFAULT_SAVE_STATE.activeProtagonistId,
      protagonistStates: (() => {
        const defaults = buildDefaultProtagonistStates();
        if (parsed.protagonistStates && typeof parsed.protagonistStates === 'object') {
          (['legend', 'bra_t', 'naledi'] as ProtagonistId[]).forEach((id) => {
            const pState = (parsed.protagonistStates as Record<string, Partial<ProtagonistRuntimeState>>)[id];
            if (pState && typeof pState === 'object') {
              defaults[id] = {
                ...defaults[id],
                ...pState,
                appearance: {
                  ...defaults[id].appearance,
                  ...(pState.appearance || {}),
                },
              };
            }
          });
        }
        return defaults;
      })(),
      familyLife: (() => {
        const def = buildDefaultFamilyLife();
        const saved = parsed.familyLife;
        if (!saved || typeof saved !== 'object') return def;
        return {
          ...def,
          ...saved,
          bonds: { ...def.bonds, ...(saved.bonds || {}) },
          partnersByProtagonist: {
            ...def.partnersByProtagonist,
            ...(saved.partnersByProtagonist || {}),
          },
          children: Array.isArray(saved.children) && saved.children.length > 0 ? saved.children : def.children,
        };
      })(),
      careerStats: {
        ...buildDefaultCareerStats(),
        ...(parsed.careerStats && typeof parsed.careerStats === 'object' ? parsed.careerStats : {}),
      },
      moneyLedger: Array.isArray(parsed.moneyLedger)
        ? parsed.moneyLedger
        : DEFAULT_SAVE_STATE.moneyLedger,
      settings: {
        ...DEFAULT_SAVE_STATE.settings,
        ...(parsed.settings || {}),
      },
    };
  } catch {
    return DEFAULT_SAVE_STATE;
  }
}

function formatGameClock(hour: number): string {
  const normalized = ((hour % 24) + 24) % 24;
  const hh = Math.floor(normalized);
  const mm = Math.floor((normalized - hh) * 60);
  return `${hh.toString().padStart(2, '0')}:${mm.toString().padStart(2, '0')}`;
}

function generatePlate(): string {
  const letters = 'ABCDEFGHJKLMNPRSTUVWXYZ';
  const a = letters[Math.floor(Math.random() * letters.length)];
  const b = letters[Math.floor(Math.random() * letters.length)];
  const num = Math.floor(100 + Math.random() * 899);
  return `${a}${b} ${num} L`;
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const mpClientRef = useRef<MultiplayerClient | null>(null);
  const fpsRef = useRef<HTMLSpanElement | null>(null);

  const [saveState, setSaveState] = useState<SaveState>(loadSavedState);
  const saveRef = useRef(saveState);
  saveRef.current = saveState;

  const [showLoadingScreen, setShowLoadingScreen] = useState(true);
  const [gameMode, setGameMode] = useState<GameMode>('menu');
  const gameModeRef = useRef(gameMode);
  gameModeRef.current = gameMode;

  const [activeTab, setActiveTab] = useState<ActiveModalTab>(null);
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [switchWheelOpen, setSwitchWheelOpen] = useState(false);
  const [weaponWheelOpen, setWeaponWheelOpen] = useState(false);
  const [isSwitchingChar, setIsSwitchingChar] = useState(false);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('sunset');
  const [demandPhase, setDemandPhase] = useState(0);
  const [muted, setMuted] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [sleepingState, setSleepingState] = useState<{
    houseName: string;
    houseId: string;
    wakeTarget: 'day' | 'night';
    remainingSec: number;
    comfortBonus: number;
    spawnPoint: [number, number, number];
  } | null>(null);
  const needsWarnedRef = useRef(0);
  const [isTouchDevice, setIsTouchDevice] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia?.('(pointer: coarse)').matches ||
        /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
      : false
  );
  const [rotatedView, setRotatedView] = useState(false);
  const [viewportSize, setViewportSize] = useState(() => ({
    w: typeof window !== 'undefined' ? Math.round(window.visualViewport?.width || window.innerWidth) : 1280,
    h: typeof window !== 'undefined' ? Math.round(window.visualViewport?.height || window.innerHeight) : 720,
  }));

  const effectiveW = rotatedView ? viewportSize.h : viewportSize.w;
  const effectiveH = rotatedView ? viewportSize.w : viewportSize.h;
  const viewportInfo = useMemo(
    () => ({
      isLandscape: effectiveW > effectiveH,
      isShortLandscape: effectiveW > effectiveH && effectiveH <= 540,
    }),
    [effectiveW, effectiveH]
  );

  const activeMission: ActiveMission | null = null;
  const activeMissionRef = useRef<ActiveMission | null>(null);

  const [toast, setToast] = useState<{ text: string; tone: 'gold' | 'green' | 'info' } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [npcSubtitle, setNpcSubtitle] = useState<ActiveNpcSubtitle | null>(null);
  const [npcVoicesEnabled, setNpcVoicesEnabled] = useState(true);
  const [mapWaypoint, setMapWaypoint] = useState<MapWaypoint | null>(null);
  const [houseTvOpen, setHouseTvOpen] = useState<{ open: boolean; initialTab: TvCategoryId }>({
    open: false,
    initialTab: 'all',
  });
  const [houseKitchenOpen, setHouseKitchenOpen] = useState(false);
  const [familyModal, setFamilyModal] = useState<{
    open: boolean;
    initialTab: FamilyModalSubTab;
    focusedNpcId: string | null;
  }>({ open: false, initialTab: 'romance', focusedNpcId: null });
  const [activeDate, setActiveDate] = useState<FamilyDateSession | null>(null);
  const familyLife: FamilyLifeState = useMemo(
    () => saveState.familyLife || buildDefaultFamilyLife(),
    [saveState.familyLife]
  );
  const [careersModal, setCareersModal] = useState<{ open: boolean; tab: CareersModalTab }>({
    open: false,
    tab: 'careers',
  });
  const [interactiveShift, setInteractiveShift] = useState<InteractiveShiftKind | null>(null);
  const [policeDuty, setPoliceDuty] = useState<PoliceDutyState | null>(null);
  const [taxiShift, setTaxiShift] = useState<TaxiShiftState | null>(null);
  const [fieldShift, setFieldShift] = useState<FieldShiftState | null>(null);
  const redLightPenaltyCooldownRef = useRef<number>(0);

  const [hud, setHud] = useState<HudSnapshot>({
    district: 'Tibane Home · Capricorn District',
    speedKmh: 0,
    inVehicleId: null,
    cameraMode: 'outside',
    nearbyPoi: null,
    nearbyVehiclePrompt: null,
    nearbyNpc: null,
    nearbyHouseDoor: null,
    insideHouse: null,
    nearbyDealershipId: null,
    nearbyShowroomCar: null,
    testDriveVehicleId: null,
    testDriveRemainingSec: 0,
    inJetId: null,
    jetSeatView: 'outside',
    jetAutopilotDest: null,
    jetAltitude: 0,
    nearbyJetPrompt: null,
    nearbyAirportId: null,
    nearbyJetDealership: false,
    playerX: -155,
    playerZ: 108,
    playerRotY: Math.PI,
    worldHour: 16.5,
    timeOfDay: 'sunset',
    weather: 'clear',
    weatherIntensity: 1,
    car: {
      engineOn: true,
      headlightMode: 'auto',
      headlightsActive: false,
      leftSignal: false,
      rightSignal: false,
      hazards: false,
      wipersOn: false,
      doorsOpen: false,
      locked: false,
      gear: 'P',
      gearNumber: 0,
      gearLabel: 'P',
      rpm: 0,
      fuel: 100,
      boost: 100,
      boosting: false,
      handbrake: true,
      health: 100,
      radioStation: 'amapiano',
    },
  });
  const hudRef = useRef(hud);
  hudRef.current = hud;
  const prevWeatherRef = useRef<WeatherType>('clear');
  const [radioBars, setRadioBars] = useState<number[]>(() => [
    0.22, 0.34, 0.48, 0.38, 0.28, 0.42, 0.3, 0.2,
  ]);
  const [radioSegment, setRadioSegment] = useState<ActiveRadioSegment | null>(null);
  const spectrumBufRef = useRef<number[]>([0, 0, 0, 0, 0, 0, 0, 0]);

  // Multiplayer state
  const [roomName, setRoomName] = useState('Limpopo Central');
  const [onlineConnected, setOnlineConnected] = useState(false);
  const [remotePlayersMap, setRemotePlayersMap] = useState<Record<string, RemotePlayerState>>({});
  const [remoteLabels, setRemoteLabels] = useState<
    Array<{ id: string; name: string; x: number; y: number; inVehicle: boolean }>
  >([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [fleetPositions, setFleetPositions] = useState<
    Array<{ id: string; x: number; z: number; plate: string }>
  >([]);

  const showToast = useCallback((text: string, tone: 'gold' | 'green' | 'info' = 'info') => {
    setToast({ text, tone });
    if (toastTimerRef.current !== null) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3800);
  }, []);

  // Persist SaveState
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saveState));
    } catch {
      // ignore storage quota errors
    }
  }, [saveState]);

  // Track physical phone rotation & touch capability dynamically
  useEffect(() => {
    const updateViewport = () => {
      const w = Math.round(window.visualViewport?.width || window.innerWidth);
      const h = Math.round(window.visualViewport?.height || window.innerHeight);
      setViewportSize({ w, h });
      if (w > h) {
        setRotatedView(false);
      }
      setIsTouchDevice(
        window.matchMedia?.('(pointer: coarse)').matches ||
          /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
      );
    };

    let timer: number | null = null;
    let settleTimer: number | null = null;
    const handleRotate = () => {
      updateViewport();
      if (timer !== null) clearTimeout(timer);
      if (settleTimer !== null) clearTimeout(settleTimer);
      timer = window.setTimeout(updateViewport, 90);
      settleTimer = window.setTimeout(updateViewport, 320);
    };

    window.addEventListener('resize', updateViewport);
    window.addEventListener('orientationchange', handleRotate);
    screen.orientation?.addEventListener?.('change', handleRotate);
    window.visualViewport?.addEventListener('resize', handleRotate);
    return () => {
      if (timer !== null) clearTimeout(timer);
      if (settleTimer !== null) clearTimeout(settleTimer);
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('orientationchange', handleRotate);
      screen.orientation?.removeEventListener?.('change', handleRotate);
      window.visualViewport?.removeEventListener('resize', handleRotate);
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setDisplayRotated(rotatedView);
  }, [rotatedView]);

  const enableAutoLandscape = useCallback(
    async (explicitToggle = false) => {
      const orientationApi = screen.orientation as
        | (ScreenOrientation & { lock?: (o: string) => Promise<void>; unlock?: () => void })
        | undefined;

      if (explicitToggle && rotatedView) {
        setRotatedView(false);
        try {
          orientationApi?.unlock?.();
          if (document.fullscreenElement) {
            await document.exitFullscreen?.();
          }
        } catch {
          // ignore unlock/exit errors
        }
        showToast('Restored Portrait View', 'info');
        return;
      }

      const curW = window.visualViewport?.width || window.innerWidth;
      const curH = window.visualViewport?.height || window.innerHeight;
      const isCurrentlyLandscape = curW > curH;

      // On auto-enter, only rotate when currently portrait on a phone/touch/narrow screen
      if (!explicitToggle) {
        if (isCurrentlyLandscape || (!isTouchDevice && curW >= 768)) return;
      }

      try {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        }
      } catch {
        // fullscreen blocked or unsupported
      }

      const targetOrientation =
        explicitToggle && isCurrentlyLandscape ? 'portrait' : 'landscape';

      let nativeLocked = false;
      try {
        if (orientationApi?.lock) {
          await orientationApi.lock(targetOrientation);
          nativeLocked = true;
        }
      } catch {
        nativeLocked = false;
      }

      const afterW = window.visualViewport?.width || window.innerWidth;
      const afterH = window.visualViewport?.height || window.innerHeight;
      const nowLandscape = afterW > afterH;

      if (!explicitToggle) {
        if (!nativeLocked && !nowLandscape) {
          setRotatedView(true);
          showToast('Landscape Mode Active', 'gold');
        } else if (nativeLocked) {
          showToast('Landscape Mode Active', 'gold');
        }
        return;
      }

      if (!nativeLocked && !isCurrentlyLandscape) {
        setRotatedView(true);
        showToast('Rotated to Landscape View', 'gold');
      } else if (!nativeLocked && isCurrentlyLandscape) {
        try {
          orientationApi?.unlock?.();
          if (document.fullscreenElement) await document.exitFullscreen?.();
        } catch {
          // ignore
        }
        showToast('Rotate your phone upright for Portrait', 'info');
      } else {
        showToast(
          targetOrientation === 'landscape' ? 'Landscape Mode Active' : 'Portrait Mode Active',
          'gold'
        );
      }
    },
    [isTouchDevice, rotatedView, showToast]
  );

  // Compute total net worth & passive yield
  const netWorth = useMemo(() => {
    const housesVal = saveState.ownedHouses.reduce(
      (s, id) => s + (HOUSE_CATALOG.find((h) => h.id === id)?.price || 0),
      0
    );
    const vehVal = saveState.ownedVehicles.reduce(
      (s, id) => s + (VEHICLE_CATALOG.find((v) => v.id === id)?.price || 0),
      0
    );
    const jetVal = saveState.ownedJets.reduce(
      (s, id) => s + (JET_CATALOG.find((j) => j.id === id)?.price || 0),
      0
    );
    const bizVal = saveState.ownedBusinesses.reduce(
      (s, id) => s + (BUSINESS_CATALOG.find((b) => b.id === id)?.price || 0),
      0
    );
    const fleetVal = saveState.fleetTaxis.reduce(
      (s, u) => s + (FLEET_TAXI_MODELS.find((m) => m.id === u.modelId)?.price || 0),
      0
    );
    return saveState.cash + saveState.bank + housesVal + vehVal + jetVal + bizVal + fleetVal;
  }, [saveState]);

  const netWorthRef = useRef(netWorth);
  netWorthRef.current = netWorth;

  const totalPassivePerMin = useMemo(() => {
    const bizYield = saveState.ownedBusinesses.reduce((sum, id) => {
      const def = BUSINESS_CATALOG.find((b) => b.id === id);
      const lvl = saveState.businessLevels[id] || 1;
      return sum + (def ? Math.round(def.incomePerMinute * (1 + (lvl - 1) * 0.45)) : 0);
    }, 0);
    const fleetYield = saveState.fleetTaxis.reduce(
      (sum, t) => sum + computeTaxiIncomePerMinute(t, timeOfDay, demandPhase).netPerMin,
      0
    );
    return bizYield + fleetYield;
  }, [
    saveState.ownedBusinesses,
    saveState.businessLevels,
    saveState.fleetTaxis,
    timeOfDay,
    demandPhase,
  ]);

  // Free-roam mode: missions and forced checkpoints are completely removed
  const handleCheckpointReached = useCallback((_mission: ActiveMission) => {
    engineRef.current?.setMission(null);
  }, []);

  // Handle POI interaction (E button / prompt)
  const handleInteractPoi = useCallback(
    (poi: WorldPoi) => {
      if (poi.id.startsWith('poi_petrol_')) {
        engineRef.current?.refuelCar();
        engineRef.current?.repairActiveVehicle();
        showToast(`Full Tank & Pit Service at ${poi.label} — Fuel, Boost & Car HP 100%!`, 'green');
        return;
      }
      if (poi.id === 'poi_golden_beach') {
        soundEngine.playEat();
        setSaveState((prev) => ({ ...prev, energy: Math.min(100, prev.energy + 35) }));
        showToast('Golden Coast Beachfront — Walk the wooden pier or swim in the Indian Ocean!', 'gold');
        return;
      }
      if (poi.type === 'mechanic_bay') {
        setInteractiveShift('mechanic');
        return;
      }
      if (poi.type === 'supermarket') {
        setInteractiveShift('supermarket');
        return;
      }
      if (poi.id === 'poi_plk_police') {
        setCareersModal({ open: true, tab: 'careers' });
        return;
      }
      if (poi.type === 'mall') setActiveTab('style');
      else if (poi.type === 'dealership') setActiveTab('dealership');
      else if (poi.type === 'garage') setActiveTab('garage');
      else if (poi.type === 'airport' || poi.type === 'jet_dealership') setActiveTab('jet_dealership');
      else if (poi.type === 'hotel') setActiveTab('hotel');
      else if (poi.type === 'house' && poi.refId === 'polokwane_castle') {
        const owns = saveRef.current.ownedHouses.includes('polokwane_castle');
        if (!owns && !saveRef.current.castleRented) {
          setActiveTab('castle_buy_rent');
        } else {
          setActiveTab('life');
        }
      } else if (poi.type === 'house' || poi.type === 'realestate' || poi.type === 'food')
        setActiveTab('life');
      else if (poi.type === 'business') setActiveTab('empire');
      else if (poi.type === 'job_rank') setActiveTab('jobs');
    },
    [showToast]
  );

  // Initialize Three.js World & Multiplayer Client ONCE
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const initialSave = saveRef.current;
    const initialVehColor =
      initialSave.vehicleColors[initialSave.activeVehicleId] ||
      VEHICLE_CATALOG.find((v) => v.id === initialSave.activeVehicleId)?.defaultColor ||
      '#f8fafc';

    const mpClient = new MultiplayerClient({
      onStatusChange: (connected, rName) => {
        setOnlineConnected(connected);
        if (rName) setRoomName(rName);
      },
      onInitPlayers: (players) => {
        const nextMap: Record<string, RemotePlayerState> = {};
        engineRef.current?.clearRemotePlayers();
        for (const p of players) {
          nextMap[p.id] = p;
          engineRef.current?.upsertRemotePlayer(p);
        }
        setRemotePlayersMap(nextMap);
      },
      onPlayerJoined: (player) => {
        setRemotePlayersMap((prev) => ({ ...prev, [player.id]: player }));
        engineRef.current?.upsertRemotePlayer(player);
      },
      onPlayerState: (player) => {
        setRemotePlayersMap((prev) => ({ ...prev, [player.id]: player }));
        engineRef.current?.upsertRemotePlayer(player);
      },
      onPlayerLeft: (playerId) => {
        setRemotePlayersMap((prev) => {
          const copy = { ...prev };
          delete copy[playerId];
          return copy;
        });
        engineRef.current?.removeRemotePlayer(playerId);
      },
      onChatMessage: (msg) => {
        setChatMessages((prev) => [...prev.slice(-45), msg]);
      },
      onHornHonked: () => {
        soundEngine.playHorn(true);
      },
    });
    mpClientRef.current = mpClient;

    const engine = new GameEngine(
      mount,
      initialSave.appearance,
      initialSave.activeVehicleId,
      initialVehColor,
      {
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
          setTimeOfDay((prev) => (prev !== snapshot.timeOfDay ? snapshot.timeOfDay : prev));
          if (prevWeatherRef.current !== snapshot.weather) {
            prevWeatherRef.current = snapshot.weather;
            if (gameModeRef.current !== 'menu') {
              showToast(
                snapshot.weather === 'storm'
                  ? 'Limpopo Thunderstorm — lightning, heavy rain & slick roads!'
                  : snapshot.weather === 'rain'
                    ? 'Rain shower moving in — slick roads & auto wipers'
                    : snapshot.weather === 'fog'
                      ? 'Thick mist rolling in — headlights activated'
                      : 'Clear Limpopo skies returning',
                snapshot.weather === 'clear' ? 'gold' : 'info'
              );
            }
          }
        },
        onCheckpointReached: handleCheckpointReached,
        onInteractPoi: handleInteractPoi,
        onInteractHouseFixture: (fixture, houseId) => {
          if (fixture === 'tv') {
            setHouseTvOpen({ open: true, initialTab: 'all' });
          } else if (fixture === 'cinema') {
            setHouseTvOpen({ open: true, initialTab: 'movies' });
          } else if (fixture === 'couch') {
            engineRef.current?.setPlayerPose('sit');
            showToast('Sitting comfortably on the living room sofa!', 'info');
          } else if (fixture === 'bed') {
            handleSleepAtHome(hudRef.current.timeOfDay === 'night' ? 'day' : 'night', houseId);
          } else if (fixture === 'wardrobe') {
            setActiveTab('style');
          } else if (fixture === 'kitchen') {
            setHouseKitchenOpen(true);
          } else if (fixture === 'bathroom') {
            soundEngine.playSleep();
            setSaveState((prev) => ({
              ...prev,
              energy: Math.min(100, prev.energy + 35),
              health: Math.min(100, prev.health + 15),
            }));
            showToast('Hot Shower done! Energy +35% & Health +15%', 'green');
          }
        },
        onLocalMoveBroadcast: (payload) => {
          if (gameModeRef.current === 'online') {
            mpClientRef.current?.sendMove(payload);
          }
        },
        onRemoteLabelsUpdate: (labels) => setRemoteLabels(labels),
        onFleetTaxiPositions: (positions) => setFleetPositions(positions),
        onHornTriggered: () => {
          if (gameModeRef.current === 'online') {
            mpClientRef.current?.sendHorn();
          }
        },
        onNpcTalk: (npc) => {
          void npcVoicePlayer.speak(npc);
        },
        onHouseDoorFeedback: (msg) => {
          showToast(msg, msg.includes('LOCKED') || msg.includes('Go away') ? 'info' : 'gold');
        },
        onBuyOrRentCastlePrompt: () => {
          setActiveTab('castle_buy_rent');
        },
        onCarHealthChange: (health) => {
          setSaveState((prev) => ({ ...prev, carHealth: health }));
          if (health <= 15 && health > 0) {
            showToast('Car damaged! Visit a Dealership or Garage to Fix Car (R 400).', 'info');
          }
        },
        onTestDriveEnd: () => {
          showToast('45s Test Drive complete — returned to Dealership!', 'info');
        },
        onContextLostChange: (lost) => setContextLost(lost),
        onPlayerCombatHit: (damage) => {
          // NPCs fight back, but the player's health never drops below 25 so the player always wins!
          setSaveState((prev) => ({
            ...prev,
            health: Math.max(25, Math.round(prev.health - damage)),
          }));
        },
        onFightResult: (msg) => {
          soundEngine.playCashEarned();
          setSaveState((prev) => ({
            ...prev,
            bank: prev.bank + 150,
            strength: Math.min(100, prev.strength + 2),
            health: Math.min(100, Math.round(prev.health + 15)),
          }));
          showToast(msg, 'gold');
        },
        onWantedTriggered: (minStars, reason) => {
          setSaveState((prev) => {
            if (prev.wantedStars >= minStars) return prev;
            showToast(reason, 'info');
            return {
              ...prev,
              wantedStars: Math.max(prev.wantedStars, minStars),
            };
          });
        },
        onAmmoChange: (weaponId, mag, reserve) => {
          setSaveState((prev) => ({
            ...prev,
            weaponAmmo: {
              ...(prev.weaponAmmo || {}),
              [weaponId]: { mag, reserve },
            },
          }));
        },
        onFpsUpdate: (fps) => {
          const el = fpsRef.current;
          if (!el) return;
          el.textContent = `${fps} FPS`;
          el.className =
            fps >= 50
              ? 'font-mono-num text-[11px] font-bold text-emerald-400 whitespace-nowrap'
              : fps >= 30
                ? 'font-mono-num text-[11px] font-bold text-amber-400 whitespace-nowrap'
                : 'font-mono-num text-[11px] font-bold text-rose-400 whitespace-nowrap';
        },
      }
    );

    engine.setPaused(true);
    engine.syncFleetTaxis(initialSave.fleetTaxis);
    engine.setRadioStation(initialSave.radioStation);
    engine.syncWeaponAmmo(initialSave.weaponAmmo);
    engine.setEquippedWeapon(initialSave.equippedWeaponId);
    engine.setGraphicsQuality(initialSave.settings.graphicsQuality);
    engine.setCarHealth(initialSave.carHealth);
    const activeUpgrades = initialSave.vehicleUpgrades[initialSave.activeVehicleId];
    if (activeUpgrades) {
      engine.setVehicleUpgrades(activeUpgrades, initialVehColor);
    }
    engine.syncOwnedHouses(initialSave.ownedHouses, {
      castleRented: initialSave.castleRented,
      castleWallColor: initialSave.castleWallColor,
      ownerTitle: `{LEGEND KILLER} MANSION`,
    });
    if (initialSave.activeJetId) {
      engine.syncActiveJet(initialSave.activeJetId, 'polokwane_airport');
    }
    engine.setCameraSettings({
      sensitivity: initialSave.cameraSensitivity,
      invertY: initialSave.cameraInvertY,
      autoCenter: initialSave.cameraAutoCenter,
      distanceScale: initialSave.cameraDistance,
    });
    engine.setActiveProtagonistId(initialSave.activeProtagonistId || 'legend');
    const initFamily = initialSave.familyLife || buildDefaultFamilyLife();
    engine.syncFamilyLife(initFamily.children, initFamily.carryingChildId);
    soundEngine.setVolumeMode(initialSave.settings.soundVolume);
    soundEngine.setMusicEnabled(initialSave.settings.musicEnabled);
    engineRef.current = engine;

    return () => {
      npcVoicePlayer.stop();
      mpClient.disconnect();
      engine.dispose();
      soundEngine.dispose();
    };
  }, [handleCheckpointReached, handleInteractPoi, showToast]);

  useEffect(() => {
    return npcVoicePlayer.subscribe(setNpcSubtitle);
  }, []);

  useEffect(() => {
    return radioBroadcast.subscribe(setRadioSegment);
  }, []);

  useEffect(() => {
    radioBroadcast.setState(
      hud.car.radioStation,
      gameMode !== 'menu' && Boolean(hud.inVehicleId)
    );
  }, [gameMode, hud.inVehicleId, hud.car.radioStation]);

  useEffect(() => {
    engineRef.current?.setActiveProtagonistId(saveState.activeProtagonistId || 'legend');
  }, [saveState.activeProtagonistId]);

  useEffect(() => {
    if (gameMode === 'menu') {
      npcVoicePlayer.stop();
      radioBroadcast.setState(hud.car.radioStation, false);
    }
  }, [gameMode, hud.car.radioStation]);

  // Auto-clear custom GPS waypoint when the player arrives nearby
  useEffect(() => {
    if (!mapWaypoint) return;
    const dist = Math.hypot(hud.playerX - mapWaypoint.x, hud.playerZ - mapWaypoint.z);
    if (dist <= 15) {
      showToast(`Arrived at ${mapWaypoint.label}`, 'green');
      setMapWaypoint(null);
    }
  }, [hud.playerX, hud.playerZ, mapWaypoint, showToast]);

  // Pause 3D movement when menu, player picker, modal, or 10s sleep overlay is open
  useEffect(() => {
    engineRef.current?.setPaused(
      !saveState.characterLocked ||
        gameMode === 'menu' ||
        activeTab !== null ||
        sleepingState !== null ||
        houseTvOpen.open ||
        houseKitchenOpen ||
        familyModal.open ||
        careersModal.open ||
        interactiveShift !== null
    );
  }, [
    saveState.characterLocked,
    gameMode,
    activeTab,
    sleepingState,
    houseTvOpen.open,
    houseKitchenOpen,
    familyModal.open,
    careersModal.open,
    interactiveShift,
  ]);

  // Keep 3D Family Children & Baby Carrier synced
  useEffect(() => {
    engineRef.current?.syncFamilyLife(familyLife.children, familyLife.carryingChildId);
  }, [familyLife]);

  // Active 50s Romantic Date Countdown Timer
  useEffect(() => {
    if (!activeDate || gameMode === 'menu' || familyModal.open) return;
    if (activeDate.remainingSec <= 0) {
      soundEngine.playRomanceChime(true);
      const rewardCash = 1800 + Math.round(activeDate.score * 25);
      setSaveState((prev) => {
        const fl = prev.familyLife || buildDefaultFamilyLife();
        const bond = fl.bonds[activeDate.partnerId];
        const nextRomance = bond ? Math.min(100, bond.romance + 24) : 50;
        const nextAff = bond ? Math.min(100, bond.affection + 22) : 65;
        const nextStage: RelationshipStage =
          bond?.stage === 'married' || bond?.stage === 'engaged'
            ? bond.stage
            : nextRomance >= 50
              ? 'dating'
              : 'crush';
        return {
          ...prev,
          cash: prev.cash + rewardCash,
          xp: prev.xp + 160,
          familyLife: bond
            ? {
                ...fl,
                datesCompletedTotal: fl.datesCompletedTotal + 1,
                bonds: {
                  ...fl.bonds,
                  [bond.npcId]: {
                    ...bond,
                    affection: nextAff,
                    romance: nextRomance,
                    stage: nextStage,
                    datesCompleted: bond.datesCompleted + 1,
                    lastInteractionAt: Date.now(),
                  },
                },
              }
            : fl,
        };
      });
      showToast(
        `Romantic Date with ${activeDate.partnerName} Complete! Romance +24% · +${formatRands(rewardCash)}`,
        'gold'
      );
      setActiveDate(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setActiveDate((d) => (d ? { ...d, remainingSec: d.remainingSec - 1 } : null));
    }, 1000);
    return () => clearTimeout(timer);
  }, [activeDate, gameMode, familyModal.open, showToast]);

  // Periodic Family Child Needs Drift (every 15s during active play)
  useEffect(() => {
    if (gameMode === 'menu') return;
    const id = window.setInterval(() => {
      if (activeTabRef.current !== null || sleepingState !== null) return;
      setSaveState((prev) => {
        const fl = prev.familyLife || buildDefaultFamilyLife();
        const nextChildren = fl.children.map((c) => ({
          ...c,
          hunger: Math.max(15, Number((c.hunger - 1.5).toFixed(1))),
          diaperNeed:
            c.ageGroup === 'kid'
              ? 0
              : Math.min(100, Number((c.diaperNeed + 2.2).toFixed(1))),
          happiness:
            c.diaperNeed > 70 || c.hunger < 30
              ? Math.max(20, Number((c.happiness - 1.8).toFixed(1)))
              : c.happiness,
        }));
        return {
          ...prev,
          familyLife: { ...fl, children: nextChildren },
        };
      });
    }, 15000);
    return () => clearInterval(id);
  }, [gameMode, sleepingState]);

  // Disable sprint & slow down movement when exhausted; sync fighting strength
  useEffect(() => {
    engineRef.current?.setCanSprint(saveState.energy >= 15);
    engineRef.current?.setMovementSpeedScale(saveState.energy < 20 ? 0.62 : 1.0);
    engineRef.current?.setStrengthLevel(saveState.strength);
  }, [saveState.energy, saveState.strength]);

  // Sync equipped 3D weapon
  useEffect(() => {
    engineRef.current?.setEquippedWeapon(saveState.equippedWeaponId);
  }, [saveState.equippedWeaponId]);

  // Sync GTA V slow-mo while Weapon Wheel is open
  useEffect(() => {
    engineRef.current?.setWeaponWheelSlowMo(weaponWheelOpen);
  }, [weaponWheelOpen]);

  // Sync owned/rented houses & castle paint to 3D world doors/signs
  useEffect(() => {
    engineRef.current?.syncOwnedHouses(saveState.ownedHouses, {
      castleRented: saveState.castleRented,
      castleWallColor: saveState.castleWallColor,
      ownerTitle: `{LEGEND KILLER} MANSION`,
    });
  }, [saveState.ownedHouses, saveState.castleRented, saveState.castleWallColor]);

  // Sync graphics & audio settings
  useEffect(() => {
    engineRef.current?.setGraphicsQuality(saveState.settings.graphicsQuality);
    soundEngine.setVolumeMode(saveState.settings.soundVolume);
    soundEngine.setMusicEnabled(saveState.settings.musicEnabled);
  }, [saveState.settings]);

  // Sync fleet taxis to 3D world whenever fleet state changes
  useEffect(() => {
    engineRef.current?.syncFleetTaxis(saveState.fleetTaxis);
  }, [saveState.fleetTaxis]);

  // Sync camera settings to 3D engine
  useEffect(() => {
    engineRef.current?.setCameraSettings({
      sensitivity: saveState.cameraSensitivity,
      invertY: saveState.cameraInvertY,
      autoCenter: saveState.cameraAutoCenter,
      distanceScale: saveState.cameraDistance,
    });
  }, [
    saveState.cameraSensitivity,
    saveState.cameraInvertY,
    saveState.cameraAutoCenter,
    saveState.cameraDistance,
  ]);

  // Global keyboard shortcuts: M toggles Big Map, ESC toggles Pause / closes modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!saveRef.current.characterLocked) return;

      if (e.code === 'Escape') {
        e.preventDefault();
        if (interactiveShift !== null) {
          setInteractiveShift(null);
        } else if (careersModal.open) {
          setCareersModal((prev) => ({ ...prev, open: false }));
        } else if (familyModal.open) {
          setFamilyModal((prev) => ({ ...prev, open: false }));
        } else if (houseKitchenOpen) {
          setHouseKitchenOpen(false);
        } else if (houseTvOpen.open) {
          setHouseTvOpen({ open: false, initialTab: 'all' });
        } else if (weaponWheelOpen) {
          setWeaponWheelOpen(false);
        } else if (switchWheelOpen) {
          setSwitchWheelOpen(false);
        } else if (activeTabRef.current) {
          setActiveTab(null);
        } else if (gameModeRef.current !== 'menu') {
          setActiveTab('pause');
        }
      } else if ((e.code === 'Tab' || e.code === 'KeyQ') && gameModeRef.current !== 'menu' && !activeTabRef.current) {
        e.preventDefault();
        setSwitchWheelOpen(false);
        setWeaponWheelOpen((prev) => !prev);
      } else if (e.code === 'KeyM' && gameModeRef.current !== 'menu') {
        e.preventDefault();
        setWeaponWheelOpen(false);
        setActiveTab((prev) => (prev === 'map' ? null : 'map'));
      } else if (
        (e.code === 'AltLeft' || e.code === 'AltRight') &&
        gameModeRef.current !== 'menu' &&
        !activeTabRef.current
      ) {
        e.preventDefault();
        setWeaponWheelOpen(false);
        setSwitchWheelOpen((prev) => !prev);
      } else if (gameModeRef.current !== 'menu' && !activeTabRef.current && !weaponWheelOpen) {
        if (e.code === 'Digit1') {
          setSwitchWheelOpen(false);
          handleSwitchProtagonistRef.current?.('legend');
        } else if (e.code === 'Digit2') {
          setSwitchWheelOpen(false);
          handleSwitchProtagonistRef.current?.('bra_t');
        } else if (e.code === 'Digit3') {
          setSwitchWheelOpen(false);
          handleSwitchProtagonistRef.current?.('naledi');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    careersModal.open,
    familyModal.open,
    houseKitchenOpen,
    houseTvOpen.open,
    interactiveShift,
    switchWheelOpen,
    weaponWheelOpen,
  ]);

  // Keep the remaining two roaming protagonists' live positions synced on Minimap & Switch Wheel
  useEffect(() => {
    if (gameMode === 'menu') return;
    const id = window.setInterval(() => {
      const livePositions = engineRef.current?.getAllProtagonistActorPositions();
      if (!livePositions) return;
      setSaveState((prev) => {
        const activeId = prev.activeProtagonistId || 'legend';
        const base = prev.protagonistStates || buildDefaultProtagonistStates();
        let changed = false;
        const nextStates = { ...base };
        for (const pId of ['legend', 'bra_t', 'naledi'] as const) {
          if (pId === activeId) continue;
          const lp = livePositions[pId];
          const cur = base[pId];
          if (lp && cur && (Math.abs(lp.x - cur.x) > 1.5 || Math.abs(lp.z - cur.z) > 1.5)) {
            nextStates[pId] = { ...cur, x: lp.x, z: lp.z };
            changed = true;
          }
        }
        return changed ? { ...prev, protagonistStates: nextStates } : prev;
      });
    }, 2000);
    return () => clearInterval(id);
  }, [gameMode]);

  // Live 8-band SA Radio visualizer loop while driving (throttled to ~10 Hz to avoid React re-render churn)
  useEffect(() => {
    if (gameMode === 'menu' || !hud.inVehicleId || hud.car.radioStation === 'off') {
      return;
    }
    let rafId = 0;
    let lastUpdate = 0;
    const prevBars = new Array<number>(spectrumBufRef.current.length).fill(-1);
    const pump = (now: number) => {
      if (now - lastUpdate >= 100) {
        lastUpdate = now;
        soundEngine.getRadioSpectrum(spectrumBufRef.current);
        let changed = false;
        for (let i = 0; i < spectrumBufRef.current.length; i++) {
          const rounded = Math.round(spectrumBufRef.current[i] * 20) / 20;
          if (rounded !== prevBars[i]) {
            prevBars[i] = rounded;
            changed = true;
          }
        }
        if (changed) {
          setRadioBars(prevBars.slice());
        }
      }
      rafId = requestAnimationFrame(pump);
    };
    rafId = requestAnimationFrame(pump);
    return () => cancelAnimationFrame(rafId);
  }, [gameMode, hud.inVehicleId, hud.car.radioStation]);

  // 10-Second Real-Life Sleep Countdown & Monthly Castle Rent Billing
  useEffect(() => {
    if (!sleepingState) return;
    if (sleepingState.remainingSec <= 0) {
      engineRef.current?.setPlayerPose('stand');
      engineRef.current?.teleportTo(
        sleepingState.spawnPoint[0],
        sleepingState.spawnPoint[2],
        true
      );
      engineRef.current?.setWorldHour(sleepingState.wakeTarget === 'day' ? 7.5 : 21.5);
      setTimeOfDay(sleepingState.wakeTarget);

      let rentNotice: { text: string; tone: 'gold' | 'green' | 'info' } | null = null;
      setSaveState((prev) => {
        const ownsCastle = prev.ownedHouses.includes('polokwane_castle');
        let nextDay = prev.castleMonthDay + 1;
        let nextCash = prev.cash;
        let nextBank = prev.bank;
        let nextCastleRented = prev.castleRented;
        let nextActiveHouse = prev.activeHouseId;

        if (nextDay > 30) {
          nextDay = 1;
          if (prev.castleRented && !ownsCastle) {
            if (nextCash + nextBank >= 6000) {
              if (nextCash >= 6000) {
                nextCash -= 6000;
              } else {
                const rem = 6000 - nextCash;
                nextCash = 0;
                nextBank = Math.max(0, nextBank - rem);
              }
              rentNotice = {
                text: 'Monthly Castle Rent paid automatically: -R 6,000',
                tone: 'gold',
              };
            } else {
              nextCastleRented = false;
              if (nextActiveHouse === 'polokwane_castle') {
                nextActiveHouse = prev.ownedHouses[0] || 'tibane_house';
              }
              rentNotice = {
                text: 'Unpaid R 6,000 Castle rent! Landlord locked the mansion gate.',
                tone: 'info',
              };
            }
          }
        }

        return {
          ...prev,
          activeHouseId: sleepingState.houseId,
          health: 100,
          energy: 100,
          wantedStars: Math.max(0, prev.wantedStars - 1),
          hunger: Math.min(100, Math.round(prev.hunger + sleepingState.comfortBonus)),
          castleMonthDay: nextDay,
          cash: nextCash,
          bank: nextBank,
          castleRented: nextCastleRented,
        };
      });

      setSleepingState(null);
      if (rentNotice) {
        showToast((rentNotice as { text: string; tone: 'gold' | 'green' | 'info' }).text, (rentNotice as { text: string; tone: 'gold' | 'green' | 'info' }).tone);
      } else {
        showToast(
          `Woke up 100% Fresh at ${sleepingState.houseName} (${
            sleepingState.wakeTarget === 'day' ? '07:30 Morning' : '21:30 Night'
          })`,
          'green'
        );
      }
      return;
    }

    const timer = window.setTimeout(() => {
      setSleepingState((prev) =>
        prev ? { ...prev, remainingSec: prev.remainingSec - 1 } : null
      );
    }, 1000);
    return () => clearTimeout(timer);
  }, [sleepingState, showToast]);

  // Passive Income, Demand Wave, Wanted & Survival Tick (every 5 seconds while playing)
  // RULE: NO HUNGER DURING MISSIONS!
  useEffect(() => {
    const interval = window.setInterval(() => {
      setDemandPhase((p) => p + 0.35);
      if (gameModeRef.current === 'menu' || !saveRef.current.characterLocked) return;

      const isActivePlay = activeTabRef.current === null;
      const inCar = Boolean(hudRef.current.inVehicleId);
      const speedKmh = hudRef.current.speedKmh;
      const onMission = Boolean(activeMissionRef.current);

      setSaveState((prev) => {
        const bizTick = prev.ownedBusinesses.reduce((sum, id) => {
          const def = BUSINESS_CATALOG.find((b) => b.id === id);
          const lvl = prev.businessLevels[id] || 1;
          return sum + (def ? (def.incomePerMinute * (1 + (lvl - 1) * 0.45)) / 12 : 0);
        }, 0);

        let fleetTick = 0;
        const updatedFleet = prev.fleetTaxis.map((unit) => {
          const stats = computeTaxiIncomePerMinute(unit, timeOfDay, demandPhase);
          const tickEarn = Math.round(stats.netPerMin / 12);
          fleetTick += tickEarn;
          if (tickEarn > 0) {
            return {
              ...unit,
              totalEarned: unit.totalEarned + tickEarn,
              tripsCompleted: unit.tripsCompleted + (Math.random() < 0.35 ? 1 : 0),
            };
          }
          return unit;
        });

        const totalTick = Math.round(bizTick + fleetTick);
        // NO HUNGER DURING MISSIONS!
        const hungerDrain = isActivePlay && !onMission ? 0.55 : 0;
        const energyDrain = isActivePlay ? (inCar ? 0.3 : 0.6) : 0;
        const nextHunger = Math.max(0, Number((prev.hunger - hungerDrain).toFixed(2)));
        const nextEnergy = Math.max(0, Number((prev.energy - energyDrain).toFixed(2)));

        let nextWanted = prev.wantedStars;
        if (isActivePlay && inCar && speedKmh > 175 && prev.activeVehicleId !== 'bmw_police') {
          nextWanted = Math.min(5, prev.wantedStars + 1);
        } else if (
          isActivePlay &&
          speedKmh < 25 &&
          prev.wantedStars > 0 &&
          !hudRef.current.copsNearby &&
          Math.random() < 0.35
        ) {
          nextWanted = Math.max(0, prev.wantedStars - 1);
        }

        if (totalTick <= 0 && !isActivePlay) return prev;
        return {
          ...prev,
          cash: prev.cash + totalTick,
          fleetTaxis: updatedFleet,
          hunger: nextHunger,
          energy: nextEnergy,
          wantedStars: nextWanted,
        };
      });

      const now = Date.now();
      if (isActivePlay && now - needsWarnedRef.current > 45000) {
        if (!onMission && saveRef.current.hunger < 20) {
          needsWarnedRef.current = now;
          showToast('Getting hungry — eat Kota or Pap at Home & Life!', 'gold');
        } else if (saveRef.current.energy < 20) {
          needsWarnedRef.current = now;
          showToast('Low energy — sleep in bed for 10s so you can run fast!', 'info');
        }
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [timeOfDay, demandPhase, showToast]);

  // Auto-Unlock Achievements Checker (free-roam lifestyle milestones)
  useEffect(() => {
    const careerShiftsDone = Object.values(saveState.careerStats || {}).reduce(
      (sum, c) => sum + (c?.shiftsCompleted || 0),
      0
    );

    const candidates: Array<{ id: string; met: boolean }> = [
      { id: 'first_car', met: saveState.ownedVehicles.length > 2 },
      { id: 'first_million', met: saveState.cash + saveState.bank >= 1000000 },
      { id: 'race_king', met: saveState.ownedVehicles.length >= 4 },
      { id: 'armory_ready', met: true },
      {
        id: 'empire_boss',
        met:
          saveState.ownedBusinesses.length > 0 &&
          saveState.ownedHouses.length > 1 &&
          saveState.fleetTaxis.some((t) => t.active),
      },
      { id: 'legend_limpopo', met: careerShiftsDone >= 10 || saveState.ownedHouses.length >= 3 },
      { id: 'jet_owner', met: saveState.ownedJets.length > 0 },
      {
        id: 'king_of_limpopo',
        met:
          saveState.ownedHouses.includes('polokwane_castle') &&
          saveState.ownedJets.length > 0,
      },
    ];

    const newlyUnlocked = candidates
      .filter((c) => c.met && !saveState.unlockedAchievements.includes(c.id))
      .map((c) => c.id);

    if (newlyUnlocked.length > 0) {
      setSaveState((prev) => ({
        ...prev,
        unlockedAchievements: Array.from(
          new Set([...prev.unlockedAchievements, ...newlyUnlocked])
        ),
      }));
      const firstDef = ACHIEVEMENT_CATALOG.find((a) => a.id === newlyUnlocked[0]);
      if (firstDef) {
        soundEngine.playCashEarned();
        showToast(`Achievement Unlocked: ${firstDef.title}!`, 'gold');
      }
    }
  }, [
    saveState.ownedVehicles.length,
    saveState.cash,
    saveState.bank,
    saveState.completedMissions,
    saveState.completedMissionIds,
    saveState.ownedBusinesses.length,
    saveState.ownedHouses,
    saveState.fleetTaxis,
    saveState.ownedJets.length,
    saveState.unlockedAchievements,
    showToast,
  ]);

  // First-Time Character Selection (pick Legend, Bra T, or Naledi — switchable anytime!)
  const handleSelectCharacter = (preset: CharacterPresetDef, playerName: string) => {
    void enableAutoLandscape(false);
    const chosen =
      PROTAGONISTS.find((p) => p.id === preset.id) || PROTAGONISTS[0];
    const cleanName = playerName.trim() || chosen.name;
    engineRef.current?.updateAppearance(chosen.appearance);
    engineRef.current?.setActiveVehicle(chosen.carVehicleId, chosen.carColor, true);
    engineRef.current?.teleportTo(chosen.spawnPoint[0], chosen.spawnPoint[2], true);
    soundEngine.playPurchase();
    setSaveState((prev) => {
      const defaults = prev.protagonistStates || buildDefaultProtagonistStates();
      return {
        ...prev,
        playerName: cleanName,
        characterId: chosen.id,
        characterLocked: true,
        activeProtagonistId: chosen.id,
        cash: chosen.starterCash,
        phoneTier: chosen.phoneTier,
        activeVehicleId: chosen.carVehicleId,
        activeHouseId: chosen.homeHouseId,
        ownedHouses: Array.from(new Set([...prev.ownedHouses, 'tibane_house', 'seshego_house', 'polokwane_house'])),
        ownedVehicles: Array.from(new Set([...prev.ownedVehicles, 'polo_gti', 'taxi_quantum', 'bmw_x6'])),
        vehicleColors: {
          ...prev.vehicleColors,
          polo_gti: '#065f46',
          taxi_quantum: '#f8fafc',
          bmw_x6: '#e7e5e4',
        },
        appearance: { ...chosen.appearance },
        ownedOutfits: Array.from(new Set([...prev.ownedOutfits, ...chosen.starterOutfits])),
        protagonistStates: {
          ...defaults,
          [chosen.id]: {
            ...defaults[chosen.id],
            cash: chosen.starterCash,
            x: chosen.spawnPoint[0],
            y: chosen.spawnPoint[1],
            z: chosen.spawnPoint[2],
            rotY: chosen.spawnRotY,
            activeVehicleId: chosen.carVehicleId,
            vehicleColor: chosen.carColor,
            activeHouseId: chosen.homeHouseId,
            appearance: { ...chosen.appearance },
            ownedOutfits: [...chosen.starterOutfits],
            phoneTier: chosen.phoneTier,
            lastSavedAt: Date.now(),
          },
        },
      };
    });
    showToast(`Playing as ${chosen.name} (${chosen.role}) — hold Alt to switch characters!`, 'gold');
  };

  // GTA V-style live protagonist switch with aerial sky pullback & zoom-in
  const handleSwitchProtagonistRef = useRef<((id: ProtagonistId) => void) | null>(null);
  const handleSwitchProtagonist = useCallback(
    (targetId: ProtagonistId) => {
      const current = saveRef.current;
      if (isSwitchingChar || engineRef.current?.isCharacterSwitchActive()) return;
      if (current.activeProtagonistId === targetId) return;
      const targetDef = PROTAGONISTS.find((p) => p.id === targetId);
      if (!targetDef) return;

      const curId = current.activeProtagonistId || 'legend';
      const baseStates = current.protagonistStates || buildDefaultProtagonistStates();
      const savedCurrent: ProtagonistRuntimeState = {
        ...baseStates[curId],
        cash: current.cash,
        x: hud.playerX,
        y: 0,
        z: hud.playerZ,
        rotY: hud.playerRotY,
        inVehicleId: hud.inVehicleId,
        activeVehicleId: current.activeVehicleId,
        vehicleColor: current.vehicleColors[current.activeVehicleId] || '#f8fafc',
        activeHouseId: current.activeHouseId,
        appearance: { ...current.appearance },
        ownedOutfits: [...current.ownedOutfits],
        phoneTier: current.phoneTier,
        lastSavedAt: Date.now(),
      };
      const baseNextState = baseStates[targetId] || buildDefaultProtagonistStates()[targetId];
      const liveTargetPos = engineRef.current?.getProtagonistActorPos(targetId);
      const nextState: ProtagonistRuntimeState = liveTargetPos
        ? { ...baseNextState, x: liveTargetPos.x, z: liveTargetPos.z }
        : baseNextState;

      setIsSwitchingChar(true);
      soundEngine.playPurchase();

      const applySwitchMidpoint = () => {
        const eng = engineRef.current;
        if (eng) {
          eng.syncProtagonistActorPos(curId, savedCurrent.x, savedCurrent.z);
          eng.setActiveProtagonistId(targetId);
          eng.updateAppearance(nextState.appearance);
          eng.setActiveVehicle(
            nextState.activeVehicleId || targetDef.carVehicleId,
            nextState.vehicleColor || targetDef.carColor,
            true
          );
          eng.teleportTo(nextState.x, nextState.z, true);
        }
        setSaveState((prev) => ({
          ...prev,
          activeProtagonistId: targetId,
          characterId: targetId,
          playerName: targetDef.name,
          cash: nextState.cash,
          activeVehicleId: nextState.activeVehicleId || targetDef.carVehicleId,
          activeHouseId: nextState.activeHouseId || targetDef.homeHouseId,
          appearance: { ...nextState.appearance },
          phoneTier: nextState.phoneTier || targetDef.phoneTier,
          vehicleColors: {
            ...prev.vehicleColors,
            [nextState.activeVehicleId || targetDef.carVehicleId]:
              nextState.vehicleColor || targetDef.carColor,
          },
          protagonistStates: {
            ...baseStates,
            [curId]: savedCurrent,
            [targetId]: nextState,
          },
        }));
      };

      const finishSwitch = () => {
        setIsSwitchingChar(false);
        showToast(
          `Switched to ${targetDef.name} · ${targetDef.district} (${targetDef.carLabel})`,
          'gold'
        );
      };

      if (engineRef.current) {
        engineRef.current.startCharacterSwitchTransition(
          nextState.x,
          nextState.z,
          applySwitchMidpoint,
          finishSwitch
        );
      } else {
        applySwitchMidpoint();
        finishSwitch();
      }
    },
    [hud.inVehicleId, hud.playerRotY, hud.playerX, hud.playerZ, isSwitchingChar, showToast]
  );
  handleSwitchProtagonistRef.current = handleSwitchProtagonist;

  // New Game Reset
  const handleResetSave = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    mpClientRef.current?.disconnect();
    engineRef.current?.clearRemotePlayers();
    setRemotePlayersMap({});
    engineRef.current?.setMission(null);
    engineRef.current?.updateAppearance(DEFAULT_SAVE_STATE.appearance);
    engineRef.current?.setActiveVehicle('polo_vivo', '#f8fafc', true);
    engineRef.current?.syncActiveJet(null);
    engineRef.current?.syncOwnedHouses(DEFAULT_SAVE_STATE.ownedHouses, {
      castleRented: false,
      castleWallColor: '#f8fafc',
    });
    engineRef.current?.teleportTo(-155, 108, true);
    const resetFam = buildDefaultFamilyLife();
    engineRef.current?.syncFamilyLife(resetFam.children, null);
    engineRef.current?.setCareerMarker(null);
    setActiveDate(null);
    setPoliceDuty(null);
    setTaxiShift(null);
    setInteractiveShift(null);
    setCareersModal({ open: false, tab: 'careers' });
    setSaveState(DEFAULT_SAVE_STATE);
    setActiveTab(null);
    setGameMode('menu');
    showToast('Started fresh game — choose your new character!', 'info');
  };

  // Session actions
  const handleStartOffline = (playerName: string) => {
    void enableAutoLandscape(false);
    mpClientRef.current?.disconnect();
    engineRef.current?.clearRemotePlayers();
    setRemotePlayersMap({});
    setSaveState((prev) => ({ ...prev, playerName }));
    setGameMode('offline');
    showToast(`Welcome back, ${playerName} · Limpopo Open World`, 'gold');
  };

  const handleJoinOnline = (playerName: string, roomId: string) => {
    void enableAutoLandscape(false);
    setSaveState((prev) => ({ ...prev, playerName }));
    setGameMode('online');
    const playerId = `p_${Math.random().toString(36).slice(2, 9)}`;
    const vehColor = saveRef.current.vehicleColors[saveRef.current.activeVehicleId] || '#f8fafc';
    mpClientRef.current?.connectAndJoin({
      roomId,
      playerId,
      name: playerName,
      x: hud.playerX,
      y: 0,
      z: hud.playerZ,
      rotY: hud.playerRotY,
      inVehicleId: hud.inVehicleId,
      vehicleColor: vehColor,
      appearance: saveRef.current.appearance,
      netWorth: netWorthRef.current,
    });
    showToast(`Connecting to ${roomId}...`, 'info');
  };

  // Appearance & Wardrobe
  const handleUpdateAppearance = (patch: Partial<PlayerAppearance>) => {
    setSaveState((prev) => {
      const nextApp = { ...prev.appearance, ...patch };
      engineRef.current?.updateAppearance(nextApp);
      if (gameModeRef.current === 'online') {
        mpClientRef.current?.sendCustomize(nextApp, netWorthRef.current, prev.playerName);
      }
      return { ...prev, appearance: nextApp };
    });
  };

  const handleBuyOrEquipOutfit = (outfitId: OutfitId) => {
    const item = CLOTHING_CATALOG.find((c) => c.id === outfitId);
    if (!item) return;

    const doneCount = Math.max(
      saveRef.current.completedMissions,
      saveRef.current.completedMissionIds.length
    );
    const hasBrands = saveRef.current.brandsUnlocked || doneCount >= 30;
    if (item.requiresBrandPass && !hasBrands) {
      showToast(
        `Complete 30 Missions to unlock ${item.brand || item.name} (${doneCount}/30)!`,
        'info'
      );
      setActiveTab('jobs');
      return;
    }

    setSaveState((prev) => {
      const prevDoneCount = Math.max(prev.completedMissions, prev.completedMissionIds.length);
      const prevHasBrands = prev.brandsUnlocked || prevDoneCount >= 30;
      const owned =
        prev.ownedOutfits.includes(outfitId) ||
        Boolean(item.requiresBrandPass && prevHasBrands);
      if (!owned && prev.cash < item.price) return prev;
      const nextApp: PlayerAppearance = {
        ...prev.appearance,
        outfit: outfitId,
        topColor: item.defaultTop,
        pantsColor: item.defaultPants,
      };
      engineRef.current?.updateAppearance(nextApp);
      if (gameModeRef.current === 'online') {
        mpClientRef.current?.sendCustomize(nextApp, netWorthRef.current, prev.playerName);
      }
      if (!owned) soundEngine.playPurchase();
      showToast(owned ? `Equipped ${item.name}` : `Purchased & equipped ${item.name}`, 'gold');
      return {
        ...prev,
        cash: owned ? prev.cash : prev.cash - item.price,
        ownedOutfits: owned ? prev.ownedOutfits : [...prev.ownedOutfits, outfitId],
        appearance: nextApp,
      };
    });
  };

  // Dealership & Garage Vehicle Handlers
  const handleBuyOrSelectVehicle = (vehicleId: string) => {
    const veh = VEHICLE_CATALOG.find((v) => v.id === vehicleId);
    if (!veh) return;

    const doneCount = Math.max(
      saveRef.current.completedMissions,
      saveRef.current.completedMissionIds.length
    );
    const hasBrands = saveRef.current.brandsUnlocked || doneCount >= 30;
    if (veh.requiresBrandPass && !hasBrands) {
      showToast(
        `Complete 30 Missions to unlock ${veh.brand || veh.name} (${doneCount}/30)!`,
        'info'
      );
      setActiveTab('jobs');
      return;
    }

    const alreadyOwned = saveRef.current.ownedVehicles.includes(vehicleId);
    if (!alreadyOwned) {
      const nearDealerId = hudRef.current.nearbyDealershipId;
      const dealer = DEALERSHIP_CATALOG.find((d) => d.id === nearDealerId);
      if (!dealer || !dealer.vehicleIds.includes(vehicleId)) {
        showToast(
          `You must go inside a Glass Car Dealership to buy ${veh.name}!`,
          'info'
        );
        setActiveTab('dealership');
        return;
      }
    }

    setSaveState((prev) => {
      const owned = prev.ownedVehicles.includes(vehicleId);
      if (!owned && prev.cash < veh.price) return prev;
      const col = prev.vehicleColors[vehicleId] || veh.defaultColor;
      engineRef.current?.setActiveVehicle(vehicleId, col, true);
      const upg = prev.vehicleUpgrades[vehicleId];
      if (upg) engineRef.current?.setVehicleUpgrades(upg, col);
      if (!owned) soundEngine.playPurchase();
      showToast(
        owned ? `${veh.name} summoned nearby` : `Purchased ${veh.name} from Dealership!`,
        'gold'
      );
      return {
        ...prev,
        cash: owned ? prev.cash : prev.cash - veh.price,
        ownedVehicles: owned ? prev.ownedVehicles : [...prev.ownedVehicles, vehicleId],
        vehicleColors: { ...prev.vehicleColors, [vehicleId]: col },
        activeVehicleId: vehicleId,
      };
    });
  };

  const handleSellVehicle = (vehicleId: string) => {
    const veh = VEHICLE_CATALOG.find((v) => v.id === vehicleId);
    if (!veh || veh.price <= 0) return;
    setSaveState((prev) => {
      if (prev.ownedVehicles.length <= 1 || !prev.ownedVehicles.includes(vehicleId)) return prev;
      const refund = Math.round(veh.price * 0.6);
      const remaining = prev.ownedVehicles.filter((id) => id !== vehicleId);
      const nextActive =
        prev.activeVehicleId === vehicleId ? remaining[0] : prev.activeVehicleId;
      const nextCol =
        prev.vehicleColors[nextActive] ||
        VEHICLE_CATALOG.find((v) => v.id === nextActive)?.defaultColor ||
        '#f8fafc';
      if (prev.activeVehicleId === vehicleId) {
        engineRef.current?.setActiveVehicle(nextActive, nextCol, true);
      }
      soundEngine.playCashEarned();
      showToast(`Sold ${veh.name} for ${formatRands(refund)}!`, 'green');
      return {
        ...prev,
        cash: prev.cash + refund,
        ownedVehicles: remaining,
        activeVehicleId: nextActive,
      };
    });
  };

  const handleTestDriveVehicle = (vehicleId: string) => {
    const veh = VEHICLE_CATALOG.find((v) => v.id === vehicleId);
    if (!veh) return;
    engineRef.current?.startTestDrive(vehicleId);
    showToast(`45s Test Drive: ${veh.name} — Put gear to D and press GAS!`, 'gold');
  };

  const handleSetVehicleColor = (vehicleId: string, color: string) => {
    setSaveState((prev) => {
      if (prev.activeVehicleId === vehicleId) {
        engineRef.current?.setActiveVehicle(vehicleId, color, false);
      }
      return {
        ...prev,
        vehicleColors: { ...prev.vehicleColors, [vehicleId]: color },
      };
    });
  };

  const handleUpgradeVehicle = (
    vehicleId: string,
    patch: { engineLevel?: number; brakeLevel?: number; wheelStyle?: WheelStyle }
  ) => {
    const current = saveRef.current.vehicleUpgrades[vehicleId] || {
      engineLevel: 1,
      brakeLevel: 1,
      wheelStyle: 'stock' as WheelStyle,
    };
    const nextState = { ...current, ...patch };
    let cost = 0;
    if (patch.engineLevel && patch.engineLevel > current.engineLevel) {
      cost = 15000 * patch.engineLevel;
    } else if (patch.brakeLevel && patch.brakeLevel > current.brakeLevel) {
      cost = 12000 * patch.brakeLevel;
    } else if (patch.wheelStyle && patch.wheelStyle !== current.wheelStyle) {
      cost = 8500;
    }
    if (cost <= 0 || saveRef.current.cash < cost) {
      showToast(`Need ${formatRands(cost)} for vehicle upgrade`, 'info');
      return;
    }

    soundEngine.playPurchase();
    const col = saveRef.current.vehicleColors[vehicleId];
    if (saveRef.current.activeVehicleId === vehicleId) {
      engineRef.current?.setVehicleUpgrades(nextState, col);
    }
    setSaveState((prev) => ({
      ...prev,
      cash: prev.cash - cost,
      vehicleUpgrades: {
        ...prev.vehicleUpgrades,
        [vehicleId]: nextState,
      },
    }));
    showToast(`Upgraded vehicle (${formatRands(cost)})!`, 'gold');
  };

  const handleRepairVehicle = () => {
    const cost = 400;
    if (saveRef.current.cash < cost) {
      showToast(`Need ${formatRands(cost)} to fix your car`, 'info');
      return;
    }
    engineRef.current?.repairActiveVehicle();
    soundEngine.playPurchase();
    setSaveState((prev) => ({
      ...prev,
      cash: prev.cash - cost,
      carHealth: 100,
    }));
    showToast('Car 100% Fixed & Shiny! (R 400)', 'green');
  };

  // Houses & Polokwane Castle (Buy R9M vs Rent R6,000/mo)
  const handleBuyOrSelectHouse = (houseId: string) => {
    if (houseId === 'polokwane_castle') {
      const owns = saveRef.current.ownedHouses.includes('polokwane_castle');
      if (!owns && !saveRef.current.castleRented) {
        setActiveTab('castle_buy_rent');
        return;
      }
    }
    const house = HOUSE_CATALOG.find((h) => h.id === houseId);
    if (!house) return;
    setSaveState((prev) => {
      const owned = prev.ownedHouses.includes(houseId) || (houseId === 'polokwane_castle' && prev.castleRented);
      if (!owned && prev.cash < house.price) return prev;
      if (!owned) soundEngine.playPurchase();
      engineRef.current?.teleportTo(house.spawnPoint[0], house.spawnPoint[2], true);
      showToast(owned ? `Moved into ${house.name}` : `Purchased ${house.name}!`, 'green');
      return {
        ...prev,
        cash: owned ? prev.cash : prev.cash - house.price,
        ownedHouses: prev.ownedHouses.includes(houseId)
          ? prev.ownedHouses
          : [...prev.ownedHouses, houseId],
        activeHouseId: houseId,
      };
    });
  };

  const handleBuyCastleForever = () => {
    const price = 9000000;
    if (saveRef.current.cash < price) {
      showToast('Need R 9,000,000 Cash to buy Polokwane Castle Mansion forever!', 'info');
      return;
    }
    soundEngine.playPurchase();
    setSaveState((prev) => ({
      ...prev,
      cash: prev.cash - price,
      ownedHouses: Array.from(new Set([...prev.ownedHouses, 'polokwane_castle'])),
      activeHouseId: 'polokwane_castle',
      castleRented: false,
    }));
    engineRef.current?.teleportTo(52, -270, true);
    showToast('{LEGEND KILLER} MANSION is now YOURS FOREVER!', 'gold');
  };

  const handleRentCastleMonthly = () => {
    const rent = 6000;
    if (saveRef.current.cash < rent) {
      showToast('Need R 6,000 Cash for monthly Castle Mansion rent!', 'info');
      return;
    }
    soundEngine.playPurchase();
    setSaveState((prev) => ({
      ...prev,
      cash: prev.cash - rent,
      castleRented: true,
      castleMonthDay: 1,
      activeHouseId: 'polokwane_castle',
    }));
    engineRef.current?.teleportTo(52, -270, true);
    showToast('Rented Polokwane Castle Mansion for R 6,000/month! Walk right in!', 'green');
  };

  const handleLeaveCastleRental = () => {
    setSaveState((prev) => ({
      ...prev,
      castleRented: false,
      activeHouseId:
        prev.activeHouseId === 'polokwane_castle'
          ? prev.ownedHouses[0] || 'tibane_house'
          : prev.activeHouseId,
    }));
    showToast('Ended Castle monthly rental.', 'info');
  };

  const handleSellCastle = () => {
    if (!saveRef.current.ownedHouses.includes('polokwane_castle')) return;
    const payout = 5400000;
    soundEngine.playCashEarned();
    setSaveState((prev) => {
      const remaining = prev.ownedHouses.filter((id) => id !== 'polokwane_castle');
      return {
        ...prev,
        cash: prev.cash + payout,
        ownedHouses: remaining.length > 0 ? remaining : ['tibane_house'],
        activeHouseId:
          prev.activeHouseId === 'polokwane_castle'
            ? remaining[0] || 'tibane_house'
            : prev.activeHouseId,
      };
    });
    showToast('Sold Polokwane Castle Mansion for R 5,400,000!', 'green');
  };

  const handleSetCastleWallColor = (color: string) => {
    if (!saveRef.current.ownedHouses.includes('polokwane_castle')) {
      showToast('Buy the Castle Mansion (R 9M) to customize exterior paint!', 'info');
      return;
    }
    setSaveState((prev) => ({ ...prev, castleWallColor: color }));
    showToast('Updated Castle Mansion exterior paint!', 'gold');
  };

  // Private Jets
  const handleBuyOrSpawnJet = (
    jetId: string,
    spawnAt: 'polokwane_airport' | 'bela_airport' | 'thohoyandou_airport' | 'polokwane_castle' = 'polokwane_airport'
  ) => {
    const jet = JET_CATALOG.find((j) => j.id === jetId);
    if (!jet) return;
    const owned = saveRef.current.ownedJets.includes(jetId);
    if (!owned && saveRef.current.cash < jet.price) {
      showToast(`Need ${formatRands(jet.price)} for ${jet.name}`, 'info');
      return;
    }

    if (!owned) soundEngine.playPurchase();
    setSaveState((prev) => ({
      ...prev,
      cash: owned ? prev.cash : prev.cash - jet.price,
      ownedJets: owned ? prev.ownedJets : [...prev.ownedJets, jetId],
      activeJetId: jetId,
    }));
    engineRef.current?.syncActiveJet(jetId, spawnAt);
    if (spawnAt === 'polokwane_castle') {
      engineRef.current?.teleportTo(82, -252, false);
    } else {
      const ap = AIRPORT_CATALOG.find((a) => a.id === spawnAt) || AIRPORT_CATALOG[0];
      engineRef.current?.teleportTo(ap.jetSpawnPoint[0] - 6, ap.jetSpawnPoint[2], false);
    }
    showToast(
      owned
        ? `${jet.name} ready on runway — Press F to Board!`
        : `Purchased ${jet.name}! Press F beside your Jet to fly!`,
      'gold'
    );
  };

  const handleBuyTvShopItem = (itemId: string) => {
    const item = TV_SHOP_CATALOG.find((i) => i.id === itemId);
    if (!item) return;
    if (saveRef.current.cash < item.price) {
      showToast(`Need ${formatRands(item.price)} for ${item.name}`, 'info');
      return;
    }
    soundEngine.playPurchase();
    setSaveState((prev) => ({
      ...prev,
      cash: prev.cash - item.price + (item.payoutBonus || 0),
      energy: item.energyRestore ? Math.min(100, prev.energy + item.energyRestore) : prev.energy,
      hunger: item.hungerRestore ? Math.min(100, prev.hunger + item.hungerRestore) : prev.hunger,
      strength: item.strengthGain ? prev.strength + item.strengthGain : prev.strength,
    }));
    showToast(
      item.payoutBonus
        ? `TV Investment Return: +${formatRands(item.payoutBonus)} deposited!`
        : `TV Shop Order Delivered: ${item.name}!`,
      'green'
    );
  };

  // Businesses & Taxi Fleet
  const handleBuyOrUpgradeBusiness = (bizId: string) => {
    const biz = BUSINESS_CATALOG.find((b) => b.id === bizId);
    if (!biz) return;
    setSaveState((prev) => {
      const owned = prev.ownedBusinesses.includes(bizId);
      const lvl = prev.businessLevels[bizId] || 1;
      const cost = owned ? Math.round(biz.price * 0.65 * lvl) : biz.price;
      if (prev.cash < cost) return prev;
      soundEngine.playPurchase();
      showToast(
        owned ? `Upgraded ${biz.name} to Lv.${lvl + 1}` : `Acquired ${biz.name}!`,
        'green'
      );
      return {
        ...prev,
        cash: prev.cash - cost,
        ownedBusinesses: owned ? prev.ownedBusinesses : [...prev.ownedBusinesses, bizId],
        businessLevels: {
          ...prev.businessLevels,
          [bizId]: owned ? lvl + 1 : 1,
        },
      };
    });
  };

  const handleBuyFleetTaxi = (modelId: string, color: string) => {
    const model = FLEET_TAXI_MODELS.find((m) => m.id === modelId);
    if (!model) return;
    setSaveState((prev) => {
      if (prev.cash < model.price) return prev;
      soundEngine.playPurchase();
      const unit: FleetTaxiUnit = {
        id: `taxi_${Date.now().toString(36)}`,
        modelId,
        plate: generatePlate(),
        color,
        driverId: null,
        routeId: null,
        active: false,
        totalEarned: 0,
        tripsCompleted: 0,
      };
      showToast(`Purchased ${model.name} (${unit.plate}). Assign a driver & route!`, 'gold');
      return {
        ...prev,
        cash: prev.cash - model.price,
        fleetTaxis: [...prev.fleetTaxis, unit],
      };
    });
  };

  const handleHireNpcDriver = (driverId: string) => {
    const drv = NPC_DRIVER_CATALOG.find((d) => d.id === driverId);
    if (!drv) return;
    setSaveState((prev) => {
      if (prev.hiredDrivers.includes(driverId) || prev.cash < drv.hireCost) return prev;
      soundEngine.playPurchase();
      showToast(`Hired ${drv.name} "${drv.nickname}"`, 'green');
      return {
        ...prev,
        cash: prev.cash - drv.hireCost,
        hiredDrivers: [...prev.hiredDrivers, driverId],
      };
    });
  };

  const handleAssignFleetTaxi = (
    taxiId: string,
    patch: { driverId?: string | null; routeId?: string | null; active?: boolean }
  ) => {
    setSaveState((prev) => {
      const updated = prev.fleetTaxis.map((u) => {
        if (u.id !== taxiId) return u;
        const next = { ...u, ...patch };
        if (patch.active && (!next.driverId || !next.routeId)) {
          next.active = false;
        }
        return next;
      });
      const target = updated.find((u) => u.id === taxiId);
      if (target && patch.active !== undefined) {
        const route = TAXI_ROUTES.find((r) => r.id === target.routeId);
        showToast(
          target.active
            ? `${target.plate} dispatched on ${route?.name || 'route'}`
            : `${target.plate} parked at rank`,
          target.active ? 'green' : 'info'
        );
      }
      return { ...prev, fleetTaxis: updated };
    });
  };

  // Free-roam mode: missions are disabled; optional careers remain available anytime
  const handleStartJob = useCallback((_jobId: JobType) => {
    engineRef.current?.setMission(null);
    setCareersModal({ open: true, tab: 'careers' });
  }, []);

  const handleCancelJob = useCallback(() => {
    engineRef.current?.setMission(null);
  }, []);

  const handleRestartJob = useCallback(() => {
    engineRef.current?.setMission(null);
  }, []);

  // Radio, Bank, Contacts, Armory
  const handleSelectRadio = useCallback(
    (station: RadioStationId) => {
      engineRef.current?.setRadioStation(station);
      setSaveState((prev) => ({ ...prev, radioStation: station }));
      const st = RADIO_STATIONS.find((s) => s.id === station);
      const meta = RADIO_STATION_META[station];
      showToast(
        st
          ? station === 'off'
            ? 'Radio Off'
            : `${meta.frequency} ${st.name} · Hosted by ${meta.djName}`
          : 'Radio updated',
        'gold'
      );
    },
    [showToast]
  );

  const handleCycleRadio = useCallback(() => {
    const next = engineRef.current?.cycleRadioStation();
    if (!next) return;
    setSaveState((prev) => ({ ...prev, radioStation: next }));
    const st = RADIO_STATIONS.find((s) => s.id === next);
    const meta = RADIO_STATION_META[next];
    showToast(
      st
        ? next === 'off'
          ? 'Radio Off'
          : `${meta.frequency} ${st.name} · ${meta.djName}`
        : 'Radio updated',
      'gold'
    );
  }, [showToast]);

  const handleBankTransfer = useCallback(
    (action: 'deposit' | 'withdraw', rawAmount: number) => {
      const amount = Math.max(0, Math.round(rawAmount));
      if (amount <= 0) return;
      setSaveState((prev) => {
        if (action === 'deposit') {
          const xfer = Math.min(amount, prev.cash);
          if (xfer <= 0) return prev;
          soundEngine.playPurchase();
          showToast(`Deposited ${formatRands(xfer)} to Limpopo Bank`, 'green');
          return { ...prev, cash: prev.cash - xfer, bank: prev.bank + xfer };
        }
        const xfer = Math.min(amount, prev.bank);
        if (xfer <= 0) return prev;
        soundEngine.playCashEarned();
        showToast(`Withdrew ${formatRands(xfer)} cash`, 'gold');
        return { ...prev, cash: prev.cash + xfer, bank: prev.bank - xfer };
      });
    },
    [showToast]
  );

  const handleCallFriend = useCallback(
    (msg: string) => {
      soundEngine.playPurchase();
      showToast(msg, 'gold');
    },
    [showToast]
  );

  const handleBuyOrEquipWeapon = useCallback(
    (weaponId: string) => {
      const wp = WEAPON_CATALOG.find((w) => w.id === weaponId);
      if (!wp) return;
      setSaveState((prev) => {
        const doneCount = Math.max(prev.completedMissions, prev.completedMissionIds.length);
        if (doneCount < 25) {
          showToast(`Complete 25 Missions first to unlock ${wp.name} (${doneCount}/25)`, 'info');
          return prev;
        }
        const owned = prev.ownedWeapons.includes(weaponId);
        if (!owned && prev.cash < wp.price) {
          showToast(`Need ${formatRands(wp.price)} for ${wp.name}`, 'info');
          return prev;
        }
        if (owned && prev.equippedWeaponId === weaponId) {
          showToast(`Holstered ${wp.name}`, 'info');
          return { ...prev, equippedWeaponId: null };
        }
        soundEngine.playPurchase();
        showToast(
          owned
            ? `Equipped ${wp.name} (Right-Click Aim · Click/G Fire · R Reload · Tab Wheel)`
            : `Bought & equipped ${wp.name}!`,
          'gold'
        );
        return {
          ...prev,
          cash: owned ? prev.cash : prev.cash - wp.price,
          ownedWeapons: owned ? prev.ownedWeapons : [...prev.ownedWeapons, weaponId],
          equippedWeaponId: weaponId,
        };
      });
    },
    [showToast]
  );

  const handleBuyAmmo = useCallback(
    (weaponId: string) => {
      const wp = WEAPON_CATALOG.find((w) => w.id === weaponId);
      if (!wp) return;
      setSaveState((prev) => {
        if (prev.cash < wp.ammoPackPrice) {
          showToast(`Need ${formatRands(wp.ammoPackPrice)} for ${wp.name} ammo`, 'info');
          return prev;
        }
        soundEngine.playPurchase();
        engineRef.current?.addWeaponAmmo(weaponId, wp.ammoPackSize);
        showToast(`+${wp.ammoPackSize} rounds for ${wp.name}`, 'gold');
        return {
          ...prev,
          cash: prev.cash - wp.ammoPackPrice,
        };
      });
    },
    [showToast]
  );

  const handleSelectWeapon = useCallback((weaponId: string | null) => {
    setSaveState((prev) => ({
      ...prev,
      equippedWeaponId: weaponId,
    }));
  }, []);

  // Survival: Food, 10s Sleep, Hotels
  const handleEatFood = (foodId: string) => {
    const food = FOOD_CATALOG.find((f) => f.id === foodId);
    if (!food) return;
    setSaveState((prev) => {
      if (prev.cash < food.price) return prev;
      soundEngine.playEat();
      const nextHunger = Math.min(100, Math.round(prev.hunger + food.hungerRestore));
      const nextEnergy = Math.min(100, Math.round(prev.energy + food.energyRestore));
      const nextHealth = Math.min(100, Math.round(prev.health + (food.healthRestore || 20)));
      showToast(
        `Ate ${food.name} · Health ${nextHealth}% · Hunger ${nextHunger}%`,
        'green'
      );
      return {
        ...prev,
        cash: prev.cash - food.price,
        hunger: nextHunger,
        energy: nextEnergy,
        health: nextHealth,
      };
    });
  };

  const handlePerformLifestyleActivity = useCallback(
    (venue: LifestyleVenue) => {
      if (venue.entryCost > 0 && saveState.cash < venue.entryCost) {
        showToast(
          `Need ${formatRands(venue.entryCost)} to enter ${venue.name}. Work an optional job shift to earn rands!`,
          'gold'
        );
        return;
      }

      if (venue.entryCost > 0) {
        setSaveState((prev) => ({
          ...prev,
          cash: Math.max(0, prev.cash - venue.entryCost),
        }));
      }

      if (venue.actionKind === 'eat_dine_in') {
        soundEngine.playEat();
        setSaveState((prev) => ({
          ...prev,
          hunger: 100,
          energy: Math.min(100, prev.energy + 35),
          health: Math.min(100, prev.health + 25),
        }));
        engineRef.current?.setPlayerPose('stand');
      } else if (venue.actionKind === 'dance_amapiano') {
        engineRef.current?.setRadioStation('amapiano');
        engineRef.current?.setPlayerPose('dance');
        setSaveState((prev) => ({
          ...prev,
          energy: Math.min(100, prev.energy + 25),
        }));
      } else if (venue.actionKind === 'workout_gym') {
        soundEngine.playPunch(false);
        engineRef.current?.setPlayerPose('workout');
        setSaveState((prev) => ({
          ...prev,
          energy: Math.min(100, prev.energy + 20),
          health: Math.min(100, prev.health + 30),
        }));
      } else if (venue.actionKind === 'swim_pool') {
        engineRef.current?.setPlayerPose('swim');
        setSaveState((prev) => ({
          ...prev,
          energy: Math.min(100, prev.energy + 25),
        }));
      } else if (venue.actionKind === 'shop_wardrobe') {
        setActiveTab('style');
        return;
      } else if (venue.actionKind === 'spa_relax' || venue.actionKind === 'chill_social') {
        engineRef.current?.setPlayerPose('sit');
        setSaveState((prev) => ({
          ...prev,
          energy: 100,
          health: 100,
        }));
      }

      showToast(`${venue.name} · ${venue.actionEffectText}`, 'gold');
    },
    [saveState.cash, showToast]
  );

  const handleSleepAtHome = (wakeTarget: 'day' | 'night', targetHouseId?: string) => {
    const houseId = targetHouseId || saveRef.current.activeHouseId;
    const house = HOUSE_CATALOG.find((h) => h.id === houseId) || HOUSE_CATALOG[0];
    const comfortBonus = house.style === 'mansion' || house.style === 'villa' ? 12 : 4;
    soundEngine.playSleep();
    engineRef.current?.setPlayerPose('sleep');
    setSleepingState({
      houseName: house.name,
      houseId: house.id,
      wakeTarget,
      remainingSec: 10,
      comfortBonus,
      spawnPoint: house.interiorPoint || house.spawnPoint,
    });
  };

  const handleCheckInHotelRoom = (hotelId: string, wakeTarget: 'day' | 'night') => {
    const hotel = HOTEL_CATALOG.find((h) => h.id === hotelId);
    if (!hotel) return;
    if (saveRef.current.cash < hotel.pricePerNight) {
      showToast(
        `Need ${formatRands(hotel.pricePerNight)} to check into ${hotel.hotelName}`,
        'info'
      );
      return;
    }
    soundEngine.playPurchase();
    soundEngine.playSleep();
    setSaveState((prev) => ({
      ...prev,
      cash: Math.max(0, prev.cash - hotel.pricePerNight),
    }));
    const destX = hotel.id === 'hotel_sandton' ? 68 : hotel.spawnPoint[0];
    const destZ = hotel.id === 'hotel_sandton' ? -136 : hotel.spawnPoint[2];
    engineRef.current?.setPlayerPose('sleep');
    setSleepingState({
      houseName: `${hotel.hotelName} · ${hotel.roomName}`,
      houseId: saveRef.current.activeHouseId,
      wakeTarget,
      remainingSec: 10,
      comfortBonus: 22,
      spawnPoint: [destX, 0, destZ],
    });
  };

  const handleOrderRoomService = (hotelId: string) => {
    const hotel = HOTEL_CATALOG.find((h) => h.id === hotelId);
    if (!hotel) return;
    setSaveState((prev) => {
      if (prev.cash < hotel.roomServiceCost) return prev;
      soundEngine.playEat();
      const nextHunger = Math.min(100, Math.round(prev.hunger + hotel.hungerRestore));
      const nextEnergy = Math.min(100, Math.round(prev.energy + 20));
      const nextHealth = Math.min(100, Math.round(prev.health + 25));
      showToast(`${hotel.hotelName} Room Service delivered! Health ${nextHealth}%`, 'green');
      return {
        ...prev,
        cash: prev.cash - hotel.roomServiceCost,
        hunger: nextHunger,
        energy: nextEnergy,
        health: nextHealth,
      };
    });
  };

  const handleFreshenUpHotel = (hotelId: string) => {
    const hotel = HOTEL_CATALOG.find((h) => h.id === hotelId);
    if (!hotel) return;
    soundEngine.playSleep();
    setSaveState((prev) => {
      const nextEnergy = Math.min(100, Math.round(prev.energy + 35));
      const nextHealth = Math.min(100, Math.round(prev.health + 15));
      showToast(`Freshened up in ${hotel.roomName} · Energy ${nextEnergy}%`, 'green');
      return {
        ...prev,
        energy: nextEnergy,
        health: nextHealth,
      };
    });
  };

  const handleCycleTimeOfDay = () => {
    const order: TimeOfDay[] = ['day', 'sunset', 'night'];
    const next = order[(order.indexOf(timeOfDay) + 1) % order.length];
    setTimeOfDay(next);
    engineRef.current?.setTimeOfDay(next);
  };

  const handleCycleWeather = () => {
    const next = engineRef.current?.cycleWeather();
    if (!next) return;
    prevWeatherRef.current = next;
    showToast(
      next === 'storm'
        ? 'Weather: Thunderstorm — lightning & slippery Limpopo roads!'
        : next === 'rain'
          ? 'Weather: Rain — watch for reduced braking grip!'
          : next === 'fog'
            ? 'Weather: Fog — low visibility, headlights on'
            : 'Weather: Clear Skies — full road grip',
      next === 'clear' ? 'gold' : 'info'
    );
  };

  const handleUpdateCameraSettings = (patch: {
    cameraSensitivity?: number;
    cameraInvertY?: boolean;
    cameraAutoCenter?: boolean;
    cameraDistance?: number;
  }) => {
    setSaveState((prev) => {
      const next = { ...prev, ...patch };
      engineRef.current?.setCameraSettings({
        sensitivity: next.cameraSensitivity,
        invertY: next.cameraInvertY,
        autoCenter: next.cameraAutoCenter,
        distanceScale: next.cameraDistance,
      });
      return next;
    });
  };

  const handleUpdateSettings = (patch: Partial<GameSettings>) => {
    setSaveState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const handleManualSaveGame = () => {
    const updated = { ...saveRef.current, lastSavedAt: Date.now() };
    setSaveState(updated);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
    soundEngine.playPurchase();
    showToast('Game Progress Saved!', 'green');
  };

  const handleRecenterCamera = () => {
    engineRef.current?.recenterCamera();
    showToast('Camera centered behind character', 'info');
  };

  const handleWalkJoystickMove = useCallback((x: number, y: number) => {
    engineRef.current?.setWalkJoystick(x, y);
  }, []);

  // Relationship, Dating, Marriage & Family Lifestyle Handlers
  const handleSelectPartner = useCallback((npcId: string) => {
    setSaveState((prev) => {
      const fl = prev.familyLife || buildDefaultFamilyLife();
      const protId = prev.activeProtagonistId || 'legend';
      return {
        ...prev,
        familyLife: {
          ...fl,
          partnersByProtagonist: {
            ...fl.partnersByProtagonist,
            [protId]: npcId,
          },
        },
      };
    });
  }, []);

  const handleRomanceAction = useCallback(
    (
      npcId: string,
      action: 'chat' | 'flirt' | 'first_kiss' | 'propose' | 'marry'
    ): { ok: boolean; message: string; chancePct?: number } => {
      const curFl = saveRef.current.familyLife || buildDefaultFamilyLife();
      const bond = curFl.bonds[npcId];
      if (!bond) return { ok: false, message: 'Character not found.' };

      const protId = saveRef.current.activeProtagonistId || 'legend';
      let result: { ok: boolean; message: string; chancePct?: number } = {
        ok: true,
        message: 'Moment shared!',
      };

      let nextAff = bond.affection;
      let nextRom = bond.romance;
      let nextStage: RelationshipStage = bond.stage;
      let cashCost = 0;
      let marriageInc = 0;

      if (action === 'chat') {
        nextAff = Math.min(100, bond.affection + 14);
        nextRom = Math.min(100, bond.romance + 6);
        if (nextStage === 'stranger' && nextAff >= 30) nextStage = 'friend';
        engineRef.current?.playRomanceAnimation('flirt', npcId);
        result = { ok: true, message: `Complimented ${bond.name}! Affection ${Math.round(nextAff)}%` };
      } else if (action === 'flirt') {
        nextAff = Math.min(100, bond.affection + 10);
        nextRom = Math.min(100, bond.romance + 16);
        if ((nextStage === 'stranger' || nextStage === 'friend') && nextRom >= 22) {
          nextStage = 'crush';
        }
        engineRef.current?.playRomanceAnimation('flirt', npcId);
        result = { ok: true, message: `Flirted with ${bond.name}! Romance ${Math.round(nextRom)}%` };
      } else if (action === 'first_kiss') {
        const chance = computeFirstKissChance(bond);
        const passed = Math.random() * 100 <= chance;
        if (passed) {
          nextAff = Math.min(100, bond.affection + 16);
          nextRom = Math.min(100, bond.romance + 22);
          if (nextStage === 'stranger' || nextStage === 'friend' || nextStage === 'crush') {
            nextStage = 'dating';
          }
          engineRef.current?.playRomanceAnimation('kiss', npcId);
          result = {
            ok: true,
            chancePct: chance,
            message: `SUCCESS! First Kiss with ${bond.name} (${chance}% chance)! Now Dating!`,
          };
        } else {
          nextRom = Math.min(100, bond.romance + 5);
          engineRef.current?.playRomanceAnimation('flirt', npcId);
          result = {
            ok: false,
            chancePct: chance,
            message: `Awkward miss (${chance}% chance) — Flirt or go on a Date to boost Romance!`,
          };
        }
      } else if (action === 'propose') {
        if (bond.romance < 50) {
          return {
            ok: false,
            message: `Build Romance to 50%+ with ${bond.name} before proposing (currently ${Math.round(bond.romance)}%).`,
          };
        }
        if (saveRef.current.cash < 12000) {
          return { ok: false, message: 'Need R 12,000 Cash for the Diamond Proposal Ring!' };
        }
        cashCost = 12000;
        nextAff = Math.min(100, bond.affection + 20);
        nextRom = Math.min(100, bond.romance + 24);
        if (nextStage !== 'married') nextStage = 'engaged';
        engineRef.current?.playRomanceAnimation('propose', npcId);
        result = {
          ok: true,
          message: `YES! ${bond.name} accepted your kneeling proposal! You are Engaged!`,
        };
      } else if (action === 'marry') {
        if (bond.romance < 65 && bond.stage !== 'engaged' && bond.stage !== 'married') {
          return {
            ok: false,
            message: `Reach 65%+ Romance or propose first before marrying ${bond.name}!`,
          };
        }
        nextAff = 100;
        nextRom = 100;
        if (bond.stage !== 'married') marriageInc = 1;
        nextStage = 'married';
        engineRef.current?.playRomanceAnimation('wedding', npcId);
        result = {
          ok: true,
          message: `Married ${bond.name}! Family Lifestyle & Backyard Celebrations unlocked!`,
        };
      }

      setSaveState((prev) => {
        const fl = prev.familyLife || buildDefaultFamilyLife();
        const curBond = fl.bonds[npcId] || bond;
        return {
          ...prev,
          cash: Math.max(0, prev.cash - cashCost),
          xp: prev.xp + (result.ok ? 80 : 20),
          familyLife: {
            ...fl,
            marriagesCount: fl.marriagesCount + marriageInc,
            partnersByProtagonist: {
              ...fl.partnersByProtagonist,
              [protId]: npcId,
            },
            bonds: {
              ...fl.bonds,
              [npcId]: {
                ...curBond,
                affection: nextAff,
                romance: nextRom,
                stage: nextStage,
                lastInteractionAt: Date.now(),
              },
            },
          },
        };
      });

      if (activeDate && activeDate.partnerId === npcId && result.ok) {
        setActiveDate((d) => (d ? { ...d, score: d.score + 18 } : null));
      }
      showToast(result.message, result.ok ? 'gold' : 'info');
      return result;
    },
    [activeDate, showToast]
  );

  const handleStartDate = useCallback(
    (npcId: string, venueId: string) => {
      const fl = saveRef.current.familyLife || buildDefaultFamilyLife();
      const bond = fl.bonds[npcId];
      const venue = DATE_VENUES.find((v) => v.id === venueId) || DATE_VENUES[0];
      if (!bond) return;
      if (saveRef.current.cash < venue.cost) {
        showToast(`Need ${formatRands(venue.cost)} for ${venue.name}`, 'info');
        return;
      }
      setSaveState((prev) => ({
        ...prev,
        cash: prev.cash - venue.cost,
      }));
      engineRef.current?.teleportTo(venue.x - 1.4, venue.z, true);
      engineRef.current?.playRomanceAnimation('date_cheers', npcId);
      setActiveDate({
        partnerId: bond.npcId,
        partnerName: bond.name,
        venueName: venue.name,
        score: 20,
        remainingSec: 50,
      });
      showToast(`50s Romantic Date started with ${bond.name} at ${venue.name}!`, 'gold');
    },
    [showToast]
  );

  const handleDateQuickAction = useCallback(
    (label: string, points: number, anim: 'flirt' | 'kiss' | 'propose' | 'date_cheers') => {
      if (!activeDate) return;
      if (anim === 'propose') {
        handleRomanceAction(activeDate.partnerId, 'propose');
        return;
      }
      if (anim === 'kiss') {
        handleRomanceAction(activeDate.partnerId, 'first_kiss');
        return;
      }
      engineRef.current?.playRomanceAnimation(anim, activeDate.partnerId);
      setActiveDate((d) => (d ? { ...d, score: d.score + points } : null));
      showToast(`${label} with ${activeDate.partnerName} (+${points} Date Score)`, 'gold');
    },
    [activeDate, handleRomanceAction, showToast]
  );

  const handleToggleCarryChild = useCallback(
    (childId: string) => {
      setSaveState((prev) => {
        const fl = prev.familyLife || buildDefaultFamilyLife();
        const isPuttingDown = fl.carryingChildId === childId;
        const child = fl.children.find((c) => c.id === childId);
        soundEngine.playBabyGiggle();
        showToast(
          isPuttingDown
            ? `Put ${child?.name || 'child'} down safely`
            : `Carrying ${child?.name || 'child'} in Red Sun-Canopy Backpack!`,
          'gold'
        );
        return {
          ...prev,
          familyLife: {
            ...fl,
            carryingChildId: isPuttingDown ? null : childId,
          },
        };
      });
    },
    [showToast]
  );

  const handleChildCareAction = useCallback(
    (
      childId: string,
      action: 'airplane' | 'feed' | 'diaper' | 'swing' | 'slide' | 'slip_slide'
    ) => {
      const fl = saveRef.current.familyLife || buildDefaultFamilyLife();
      const child = fl.children.find((c) => c.id === childId);
      if (!child) return;

      const animMap: Record<
        'airplane' | 'feed' | 'diaper' | 'swing' | 'slide' | 'slip_slide',
        'airplane' | 'care' | 'feed' | 'swing' | 'slide' | 'slip_slide'
      > = {
        airplane: 'airplane',
        feed: 'feed',
        diaper: 'care',
        swing: 'swing',
        slide: 'slide',
        slip_slide: 'slip_slide',
      };
      engineRef.current?.playFamilyActionAnimation(animMap[action], childId);

      setSaveState((prev) => {
        const cur = prev.familyLife || buildDefaultFamilyLife();
        const nextChildren = cur.children.map((c) => {
          if (c.id !== childId) return c;
          if (action === 'airplane') {
            return { ...c, happiness: Math.min(100, c.happiness + 26) };
          }
          if (action === 'feed') {
            return {
              ...c,
              hunger: Math.min(100, c.hunger + 40),
              happiness: Math.min(100, c.happiness + 14),
            };
          }
          if (action === 'diaper') {
            return {
              ...c,
              diaperNeed: 0,
              happiness: Math.min(100, c.happiness + 24),
            };
          }
          return {
            ...c,
            happiness: Math.min(100, c.happiness + 28),
            energy: Math.max(20, c.energy - 6),
          };
        });
        return {
          ...prev,
          xp: prev.xp + 45,
          energy: Math.min(100, prev.energy + 4),
          familyLife: {
            ...cur,
            children: nextChildren,
          },
        };
      });

      const msgMap: Record<typeof action, string> = {
        airplane: `Wheee! Airplane lift with ${child.name}! Happiness +26%`,
        feed: `Fed ${child.name} a warm family meal! Hunger +40%`,
        diaper: `Fresh diaper changed for ${child.name}! Clean & happy`,
        swing: `Swinging on the Polokwane Backyard Garden Swing!`,
        slide: `${child.name} zoomed down the Aqua Whale Slide!`,
        slip_slide: `Splash! Water Slip-n-Slide backyard fun!`,
      };
      showToast(msgMap[action], 'green');
    },
    [showToast]
  );

  const handleAddChild = useCallback(
    (name: string, gender: 'boy' | 'girl', ageGroup: ChildAgeGroup) => {
      soundEngine.playBabyGiggle();
      const protId = saveRef.current.activeProtagonistId || 'legend';
      const newChild: FamilyChild = {
        id: `child_${Date.now().toString(36)}`,
        name,
        ageGroup,
        gender,
        parentProtagonistId: protId,
        skinTone: saveRef.current.appearance.skinTone || '#6B3E26',
        outfitColor: gender === 'girl' ? '#f472b6' : '#38bdf8',
        hunger: 88,
        happiness: 94,
        diaperNeed: ageGroup === 'kid' ? 0 : 12,
        energy: 92,
      };
      setSaveState((prev) => {
        const cur = prev.familyLife || buildDefaultFamilyLife();
        return {
          ...prev,
          xp: prev.xp + 200,
          familyLife: {
            ...cur,
            children: [...cur.children, newChild],
          },
        };
      });
      showToast(`Welcome ${name} to the Polokwane Family Backyard!`, 'gold');
    },
    [showToast]
  );

  const recordCareerCompletion = useCallback(
    (jobId: CareerJobId, grossEarned: number, summaryLabel: string, bonusTips = 0) => {
      const earned = Math.max(0, Math.round(grossEarned));
      const jobDef = CAREER_CATALOG.find((j) => j.id === jobId);
      soundEngine.playCashEarned();
      setSaveState((prev) => {
        const curStats = {
          ...buildDefaultCareerStats(),
          ...(prev.careerStats || {}),
        };
        const prevJob = curStats[jobId];
        const nextJobXp = prevJob.xp + 95 + (bonusTips > 0 ? 35 : 0);
        const nextRank = Math.min(5, Math.floor(nextJobXp / 250) + 1);
        const nextRankTitle =
          jobDef?.rankTitles[Math.min(jobDef.rankTitles.length - 1, nextRank - 1)] ||
          prevJob.rankTitle;
        const entry: MoneyLedgerEntry = {
          id: `led_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          label: summaryLabel,
          amount: earned,
          source: 'career',
          at: Date.now(),
        };
        const nextXp = prev.xp + 110;
        return {
          ...prev,
          cash: prev.cash + earned,
          xp: nextXp,
          level: Math.floor(nextXp / 500) + 1,
          careerStats: {
            ...curStats,
            [jobId]: {
              rank: nextRank,
              rankTitle: nextRankTitle,
              xp: nextJobXp,
              shiftsCompleted: prevJob.shiftsCompleted + 1,
              totalEarned: prevJob.totalEarned + earned,
            },
          },
          moneyLedger: [entry, ...(prev.moneyLedger || [])].slice(0, 35),
        };
      });
      showToast(`${summaryLabel}: +${formatRands(earned)} added to Cash!`, 'green');
    },
    [showToast]
  );

  const handleApplyForJob = useCallback(
    (jobId: CareerJobId) => {
      const def = CAREER_CATALOG.find((j) => j.id === jobId);
      if (!def) return;
      setSaveState((prev) => {
        const defaults = buildDefaultCareerStats();
        const stats = { ...defaults, ...(prev.careerStats || {}) };
        const existing = stats[jobId] || defaults[jobId];
        return {
          ...prev,
          careerStats: {
            ...stats,
            [jobId]: {
              ...existing,
              hired: true,
            },
          },
        };
      });
      soundEngine.playPurchase();
      showToast(`Hired as ${def.title} at ${def.workplace}! Work optional shifts anytime.`, 'green');
    },
    [showToast]
  );

  const handleSavingsTransfer = useCallback(
    (action: 'deposit' | 'withdraw' | 'claim_interest', rawAmount: number) => {
      const amount = Math.max(0, Math.round(rawAmount));
      setSaveState((prev) => {
        const curSavings = prev.savingsAccount || 0;
        if (action === 'claim_interest') {
          if (curSavings < 100) return prev;
          const interest = Math.max(5, Math.round(curSavings * 0.03));
          soundEngine.playCashEarned();
          showToast(`Savings Interest Paid: +${formatRands(interest)} (+3%)!`, 'green');
          return {
            ...prev,
            savingsAccount: curSavings + interest,
            moneyLedger: [
              {
                id: `sav_int_${Date.now()}`,
                label: 'High-Yield Savings Interest (+3%)',
                amount: interest,
                source: 'bank' as const,
                at: Date.now(),
              },
              ...(prev.moneyLedger || []),
            ].slice(0, 35),
          };
        }
        if (amount <= 0) return prev;
        if (action === 'deposit') {
          const fromBank = Math.min(amount, prev.bank);
          const rem = amount - fromBank;
          const fromCash = Math.min(rem, prev.cash);
          const totalMoved = fromBank + fromCash;
          if (totalMoved <= 0) return prev;
          soundEngine.playPurchase();
          showToast(`Saved ${formatRands(totalMoved)} into Savings Vault`, 'green');
          return {
            ...prev,
            bank: prev.bank - fromBank,
            cash: prev.cash - fromCash,
            savingsAccount: curSavings + totalMoved,
          };
        }
        const pulled = Math.min(amount, curSavings);
        if (pulled <= 0) return prev;
        soundEngine.playPurchase();
        showToast(`Transferred ${formatRands(pulled)} from Savings to Bank`, 'info');
        return {
          ...prev,
          savingsAccount: curSavings - pulled,
          bank: prev.bank + pulled,
        };
      });
    },
    [showToast]
  );

  const handlePayBill = useCallback(
    (billKey: 'rent' | 'utilities' | 'groceries' | 'all') => {
      setSaveState((prev) => {
        const bills = prev.billsDue || { rent: 0, utilities: 0, groceries: 0, lastBilledAt: Date.now() };
        const dueAmt =
          billKey === 'all'
            ? bills.rent + bills.utilities + bills.groceries
            : bills[billKey];
        if (dueAmt <= 0) return prev;
        const totalAvail = prev.cash + prev.bank;
        if (totalAvail < dueAmt) {
          showToast(`Need ${formatRands(dueAmt)} to pay bill. Work an optional shift to earn rands!`, 'info');
          return prev;
        }
        const fromCash = Math.min(prev.cash, dueAmt);
        const fromBank = dueAmt - fromCash;
        const nextBills =
          billKey === 'all'
            ? { ...bills, rent: 0, utilities: 0, groceries: 0, lastBilledAt: Date.now() }
            : { ...bills, [billKey]: 0 };
        const label =
          billKey === 'all'
            ? 'All Living Bills Paid'
            : billKey === 'rent'
              ? 'Mansion Rent / Levy Paid'
              : billKey === 'utilities'
                ? 'Water & Electricity Paid'
                : 'Weekly Groceries Paid';
        soundEngine.playPurchase();
        showToast(`${label} (-${formatRands(dueAmt)})`, 'green');
        return {
          ...prev,
          cash: prev.cash - fromCash,
          bank: prev.bank - fromBank,
          billsDue: nextBills,
          moneyLedger: [
            {
              id: `bill_${Date.now()}`,
              label,
              amount: -dueAmt,
              source: 'bills' as const,
              at: Date.now(),
            },
            ...(prev.moneyLedger || []),
          ].slice(0, 35),
        };
      });
    },
    [showToast]
  );

  const handleStartCareerShift = useCallback(
    (jobId: CareerJobId) => {
      if (
        jobId === 'mechanic' ||
        jobId === 'supermarket' ||
        jobId === 'doctor' ||
        jobId === 'nurse' ||
        jobId === 'teacher' ||
        jobId === 'construction' ||
        jobId === 'security' ||
        jobId === 'restaurant' ||
        jobId === 'farmer' ||
        jobId === 'realestate' ||
        jobId === 'business_owner'
      ) {
        setInteractiveShift(jobId);
        return;
      }

      if (jobId === 'delivery' || jobId === 'truck' || jobId === 'bus') {
        setPoliceDuty(null);
        setTaxiShift(null);
        const routes = FIELD_DISPATCH_ROUTES[jobId];
        const firstStop = routes[0];
        const vehId = jobId === 'delivery' ? 'motorbike' : jobId === 'truck' ? 'big_truck' : 'coach_bus';
        const vehColor = jobId === 'delivery' ? '#f97316' : jobId === 'truck' ? '#dc2626' : '#2563eb';
        engineRef.current?.setActiveVehicle(vehId, vehColor, true);
        engineRef.current?.setCareerMarker({
          kind: 'taxi_dropoff',
          x: firstStop.x,
          z: firstStop.z,
        });
        setSaveState((prev) => ({
          ...prev,
          activeVehicleId: vehId,
          ownedVehicles: Array.from(new Set([...prev.ownedVehicles, vehId])),
          vehicleColors: { ...prev.vehicleColors, [vehId]: vehColor },
        }));
        setFieldShift({
          jobId,
          active: true,
          remainingSec: 210,
          stopLabel: firstStop.label,
          targetX: firstStop.x,
          targetZ: firstStop.z,
          stopsCompleted: 0,
          earnedThisShift: 0,
        });
        const label = jobId === 'delivery' ? 'Delivery Route' : jobId === 'truck' ? 'Freight Hauling' : 'Bus Route';
        showToast(`${label} Started (optional)! Head to ${firstStop.label} anytime.`, 'gold');
        return;
      }

      if (jobId === 'police') {
        setTaxiShift(null);
        setFieldShift(null);
        const spot = POLICE_DISPATCH_SPOTS[0];
        const policeUniform: PlayerAppearance = {
          ...saveRef.current.appearance,
          npcRole: 'saps_police',
          hairstyle: 'cap',
          topColor: '#1e3a8a',
          pantsColor: '#0f172a',
          hatColor: '#1e3a8a',
        };
        engineRef.current?.updateAppearance(policeUniform);
        engineRef.current?.setActiveVehicle('bmw_police', '#f8fafc', true);
        engineRef.current?.setCareerMarker({
          kind: 'police_dispatch',
          x: spot.x,
          z: spot.z,
        });
        setSaveState((prev) => ({
          ...prev,
          appearance: policeUniform,
          activeVehicleId: 'bmw_police',
          ownedVehicles: Array.from(new Set([...prev.ownedVehicles, 'bmw_police'])),
          vehicleColors: { ...prev.vehicleColors, bmw_police: '#f8fafc' },
        }));
        setPoliceDuty({
          active: true,
          remainingSec: 180,
          dispatchLabel: spot.label,
          dispatchX: spot.x,
          dispatchZ: spot.z,
          incidentType: spot.type,
          stopsCompleted: 0,
          earnedThisShift: 0,
        });
        showToast(
          `SAPS Police Duty Started! Cruiser ready — respond to ${spot.label}!`,
          'gold'
        );
        return;
      }

      if (jobId === 'taxi') {
        setPoliceDuty(null);
        setFieldShift(null);
        const pickup = TAXI_PICKUP_STOPS[0];
        const dropoff = TAXI_PICKUP_STOPS[1];
        const passNames = ['Lerato N.', 'Kabelo M.', 'Tshepo D.', 'Gogo Miriam', 'Amahle S.'];
        const passengerName = passNames[Math.floor(Math.random() * passNames.length)];
        engineRef.current?.setActiveVehicle('taxi_cab', '#facc15', true);
        engineRef.current?.setCareerMarker({
          kind: 'taxi_pickup',
          x: pickup.x,
          z: pickup.z,
        });
        setSaveState((prev) => ({
          ...prev,
          activeVehicleId: 'taxi_cab',
          ownedVehicles: Array.from(new Set([...prev.ownedVehicles, 'taxi_cab'])),
          vehicleColors: { ...prev.vehicleColors, taxi_cab: '#facc15' },
        }));
        setTaxiShift({
          active: true,
          remainingSec: 135,
          phase: 'pickup',
          passengerName,
          pickupLabel: pickup.label,
          dropoffLabel: dropoff.label,
          pickupX: pickup.x,
          pickupZ: pickup.z,
          dropoffX: dropoff.x,
          dropoffZ: dropoff.z,
          happiness: 95,
          fareMeter: 850,
          earnedThisShift: 0,
          tripsCompleted: 0,
        });
        showToast(
          `City Taxi Shift Started (02:15)! Drive Yellow Cab to pick up ${passengerName} at ${pickup.label}!`,
          'gold'
        );
      }
    },
    [showToast]
  );

  const handleEndFieldShift = useCallback(() => {
    if (!fieldShift) return;
    engineRef.current?.setCareerMarker(null);
    showToast(
      `Shift Ended · ${fieldShift.stopsCompleted} stops · Earned ${formatRands(fieldShift.earnedThisShift)}`,
      'info'
    );
    setFieldShift(null);
  }, [fieldShift, showToast]);

  const handleResolvePoliceStop = useCallback(
    (action: 'fine' | 'arrest') => {
      if (!policeDuty) return;
      const pay = action === 'arrest' ? 1950 : 1450;
      const verb = action === 'arrest' ? 'Suspect Arrested' : 'Traffic Citation Issued';
      recordCareerCompletion('police', pay, `${verb} · ${policeDuty.dispatchLabel}`, action === 'arrest' ? 250 : 0);

      const nextSpot =
        POLICE_DISPATCH_SPOTS[(policeDuty.stopsCompleted + 1) % POLICE_DISPATCH_SPOTS.length];
      engineRef.current?.setCareerMarker({
        kind: 'police_dispatch',
        x: nextSpot.x,
        z: nextSpot.z,
      });
      setPoliceDuty((prev) =>
        prev
          ? {
              ...prev,
              stopsCompleted: prev.stopsCompleted + 1,
              earnedThisShift: prev.earnedThisShift + pay,
              dispatchLabel: nextSpot.label,
              dispatchX: nextSpot.x,
              dispatchZ: nextSpot.z,
              incidentType: nextSpot.type,
            }
          : null
      );
    },
    [policeDuty, recordCareerCompletion]
  );

  const handleEndPoliceDuty = useCallback(() => {
    if (!policeDuty) return;
    engineRef.current?.setCareerMarker(null);
    showToast(
      `Police Patrol Ended · ${policeDuty.stopsCompleted} stops · Earned ${formatRands(policeDuty.earnedThisShift)}`,
      'info'
    );
    setPoliceDuty(null);
  }, [policeDuty, showToast]);

  const handleEndTaxiShift = useCallback(() => {
    if (!taxiShift) return;
    engineRef.current?.setCareerMarker(null);
    showToast(
      `Taxi Shift Ended · ${taxiShift.tripsCompleted} trips · Earned ${formatRands(taxiShift.earnedThisShift)}`,
      'info'
    );
    setTaxiShift(null);
  }, [showToast, taxiShift]);

  const handleWarpToCareer = useCallback(
    (jobId: CareerJobId) => {
      const def = CAREER_CATALOG.find((j) => j.id === jobId);
      if (!def) return;
      engineRef.current?.teleportTo(def.warpPos[0], def.warpPos[1], true);
      showToast(`Arrived at ${def.workplace} (${def.district})`, 'gold');
    },
    [showToast]
  );

  // Police Duty 1s Countdown Timer
  useEffect(() => {
    if (!policeDuty || gameMode === 'menu' || careersModal.open || interactiveShift || activeTab) return;
    if (policeDuty.remainingSec <= 0) {
      engineRef.current?.setCareerMarker(null);
      showToast(
        `SAPS Patrol Complete! ${policeDuty.stopsCompleted} Stops · Total Earned ${formatRands(policeDuty.earnedThisShift)}`,
        'gold'
      );
      setPoliceDuty(null);
      return;
    }
    const id = window.setTimeout(() => {
      setPoliceDuty((p) => (p ? { ...p, remainingSec: p.remainingSec - 1 } : null));
    }, 1000);
    return () => clearTimeout(id);
  }, [activeTab, careersModal.open, gameMode, interactiveShift, policeDuty, showToast]);

  // Optional Field Route Shifts (Delivery, Freight Truck, Bus) — 1s Timer + Arrival
  useEffect(() => {
    if (!fieldShift || gameMode === 'menu' || careersModal.open || interactiveShift || activeTab) return;
    if (fieldShift.remainingSec <= 0) {
      engineRef.current?.setCareerMarker(null);
      showToast(
        `Route Complete · ${fieldShift.stopsCompleted} stops · Earned ${formatRands(fieldShift.earnedThisShift)}`,
        'gold'
      );
      setFieldShift(null);
      return;
    }
    const id = window.setTimeout(() => {
      setFieldShift((f) => (f ? { ...f, remainingSec: f.remainingSec - 1 } : null));
    }, 1000);
    return () => clearTimeout(id);
  }, [activeTab, careersModal.open, fieldShift, gameMode, interactiveShift, showToast]);

  useEffect(() => {
    if (!fieldShift || gameMode === 'menu') return;
    const dist = Math.hypot(hud.playerX - fieldShift.targetX, hud.playerZ - fieldShift.targetZ);
    if (dist <= 11) {
      const routes = FIELD_DISPATCH_ROUTES[fieldShift.jobId];
      const currentStop = routes[fieldShift.stopsCompleted % routes.length];
      const nextStop = routes[(fieldShift.stopsCompleted + 1) % routes.length];
      const label =
        fieldShift.jobId === 'delivery'
          ? 'Delivery Drop'
          : fieldShift.jobId === 'truck'
            ? 'Freight Unload'
            : 'Bus Stop Drop';
      recordCareerCompletion(fieldShift.jobId, currentStop.pay, `${label} · ${fieldShift.stopLabel}`, 0);
      engineRef.current?.setCareerMarker({
        kind: 'taxi_dropoff',
        x: nextStop.x,
        z: nextStop.z,
      });
      setFieldShift((prev) =>
        prev
          ? {
              ...prev,
              stopsCompleted: prev.stopsCompleted + 1,
              earnedThisShift: prev.earnedThisShift + currentStop.pay,
              stopLabel: nextStop.label,
              targetX: nextStop.x,
              targetZ: nextStop.z,
            }
          : null
      );
    }
  }, [fieldShift, gameMode, hud.playerX, hud.playerZ, recordCareerCompletion]);

  // City Taxi Shift 1s Countdown + Fare Meter + Red Light Check
  useEffect(() => {
    if (!taxiShift || gameMode === 'menu' || careersModal.open || interactiveShift || activeTab) return;
    if (taxiShift.remainingSec <= 0) {
      engineRef.current?.setCareerMarker(null);
      showToast(
        `Taxi Shift Finished! ${taxiShift.tripsCompleted} Trips · Earned ${formatRands(taxiShift.earnedThisShift)}`,
        'gold'
      );
      setTaxiShift(null);
      return;
    }
    const id = window.setTimeout(() => {
      const snap = hudRef.current;
      const now = Date.now();
      const ranRedLight =
        taxiShift.phase === 'dropoff' &&
        Boolean(snap.inVehicleId) &&
        snap.nearestSignal?.state === 'red' &&
        snap.nearestSignal.dist <= 13 &&
        snap.speedKmh > 26 &&
        now - redLightPenaltyCooldownRef.current > 4000;

      if (ranRedLight) {
        redLightPenaltyCooldownRef.current = now;
        showToast('Ran a RED signal! Passenger happiness -10%', 'info');
      }

      setTaxiShift((t) => {
        if (!t) return null;
        const meterGain =
          t.phase === 'dropoff' && snap.inVehicleId ? Math.max(15, Math.round(snap.speedKmh * 0.55)) : 0;
        const nextHappy = ranRedLight
          ? Math.max(20, t.happiness - 10)
          : t.phase === 'dropoff' && snap.speedKmh > 5 && snap.speedKmh < 125
            ? Math.min(100, t.happiness + 0.5)
            : t.happiness;
        return {
          ...t,
          remainingSec: t.remainingSec - 1,
          fareMeter: t.fareMeter + meterGain,
          happiness: Math.round(nextHappy * 10) / 10,
        };
      });
    }, 1000);
    return () => clearTimeout(id);
  }, [activeTab, careersModal.open, gameMode, interactiveShift, showToast, taxiShift]);

  // City Taxi Pickup & Dropoff 3D Arrival Detection
  useEffect(() => {
    if (!taxiShift || gameMode === 'menu') return;
    if (!hud.inVehicleId) return;

    if (taxiShift.phase === 'pickup') {
      const dist = Math.hypot(hud.playerX - taxiShift.pickupX, hud.playerZ - taxiShift.pickupZ);
      if (dist <= 9.5 && hud.speedKmh < 34) {
        soundEngine.playPurchase();
        const others = TAXI_PICKUP_STOPS.filter((s) => s.label !== taxiShift.pickupLabel);
        const dropoff = others[Math.floor(Math.random() * others.length)] || TAXI_PICKUP_STOPS[0];
        engineRef.current?.setCareerMarker({
          kind: 'taxi_dropoff',
          x: dropoff.x,
          z: dropoff.z,
        });
        setTaxiShift((prev) =>
          prev
            ? {
                ...prev,
                phase: 'dropoff',
                dropoffLabel: dropoff.label,
                dropoffX: dropoff.x,
                dropoffZ: dropoff.z,
                fareMeter: 900,
              }
            : null
        );
        showToast(
          `${taxiShift.passengerName} boarded with suitcase! Drive smoothly to ${dropoff.label}`,
          'green'
        );
      }
    } else {
      const dist = Math.hypot(hud.playerX - taxiShift.dropoffX, hud.playerZ - taxiShift.dropoffZ);
      if (dist <= 10.5 && hud.speedKmh < 38) {
        const happyTip = Math.round((taxiShift.happiness / 100) * 550);
        const tripPay = Math.round(taxiShift.fareMeter + happyTip);
        recordCareerCompletion(
          'taxi',
          tripPay,
          `Taxi Dropoff · ${taxiShift.passengerName} (${taxiShift.dropoffLabel})`,
          happyTip
        );
        const passNames = ['Nomsa P.', 'Mpho T.', 'Bongani R.', 'Thandi Z.', 'Sbusiso L.'];
        const nextPass = passNames[Math.floor(Math.random() * passNames.length)];
        const nextStops = TAXI_PICKUP_STOPS.filter((s) => s.label !== taxiShift.dropoffLabel);
        const nextPick = nextStops[Math.floor(Math.random() * nextStops.length)] || TAXI_PICKUP_STOPS[0];
        engineRef.current?.setCareerMarker({
          kind: 'taxi_pickup',
          x: nextPick.x,
          z: nextPick.z,
        });
        setTaxiShift((prev) =>
          prev
            ? {
                ...prev,
                phase: 'pickup',
                passengerName: nextPass,
                pickupLabel: nextPick.label,
                pickupX: nextPick.x,
                pickupZ: nextPick.z,
                happiness: 95,
                fareMeter: 850,
                earnedThisShift: prev.earnedThisShift + tripPay,
                tripsCompleted: prev.tripsCompleted + 1,
              }
            : null
        );
      }
    }
  }, [
    gameMode,
    hud.inVehicleId,
    hud.playerX,
    hud.playerZ,
    hud.speedKmh,
    recordCareerCompletion,
    showToast,
    taxiShift,
  ]);

  const remotePlayersList = useMemo(() => Object.values(remotePlayersMap), [remotePlayersMap]);
  const isLegendKing =
    saveState.ownedHouses.includes('polokwane_castle') && saveState.ownedJets.length > 0;
  const activeHouseObj = HOUSE_CATALOG.find((h) => h.id === saveState.activeHouseId);

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#0b0e14]">
      <div
        className={
          rotatedView
            ? 'absolute overflow-hidden bg-[#0b0e14]'
            : 'relative w-full h-full overflow-hidden bg-[#0b0e14]'
        }
        style={
          rotatedView
            ? {
                width: `${viewportSize.h}px`,
                height: `${viewportSize.w}px`,
                left: '50%',
                top: '50%',
                transform: 'translate(-50%, -50%) rotate(90deg)',
                transformOrigin: 'center center',
              }
            : undefined
        }
      >
        {/* Isolated 3D WebGL Viewport */}
        <div ref={canvasMountRef} className="absolute inset-0 z-0 touch-none" />

        {/* WebGL Context Lost Fallback */}
        {contextLost && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#0b0e14]/95 p-6 text-center">
            <div className="max-w-md space-y-2">
              <h2 className="font-display text-xl font-bold text-white">Restoring 3D Graphics</h2>
              <p className="text-sm text-slate-400">
                WebGL context was interrupted. Waiting for hardware recovery...
              </p>
            </div>
          </div>
        )}

        {/* Projected 2D Remote Player Nameplates */}
        {gameMode !== 'menu' &&
          remoteLabels.map((lbl) => (
            <div
              key={lbl.id}
              className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full px-2 py-0.5 rounded bg-[#0b0e14]/85 border border-slate-700 text-[11px] font-semibold text-sky-300 whitespace-nowrap"
              style={{ left: lbl.x, top: lbl.y }}
            >
              {lbl.name}
            </div>
          ))}

        {/* STEP 0: 2K LIFESTYLE 2026 LOADING SCREEN */}
        {showLoadingScreen && (
          <LoadingScreen
            onEnterGame={() => {
              soundEngine.playPurchase();
              setShowLoadingScreen(false);
            }}
          />
        )}

        {/* STEP 1: FIRST-TIME PERMANENT PLAYER SELECTION */}
        {!showLoadingScreen && !saveState.characterLocked && (
          <ChoosePlayerScreen
            initialName={saveState.playerName}
            onSelectCharacter={handleSelectCharacter}
          />
        )}

        {/* STEP 2: BIG GAME START MENU */}
        {!showLoadingScreen && saveState.characterLocked && gameMode === 'menu' && (
          <LaunchScreen
            saveState={saveState}
            onStartOffline={handleStartOffline}
            onStartOnline={handleJoinOnline}
            onOpenSettings={() => setActiveTab('settings')}
            onResetSave={handleResetSave}
          />
        )}

        {/* ACTIVE GAMEPLAY BIG-GAME HUD */}
        {saveState.characterLocked && gameMode !== 'menu' && (
          <>
            {/* Top HUD Bar */}
            <header
              className={`absolute z-20 flex flex-wrap items-start justify-between gap-2 pointer-events-none ${
                viewportInfo.isShortLandscape ? 'top-2 left-2 right-2' : 'top-3 left-3 right-3'
              }`}
            >
              {/* Top-Left: Brand + District + Mission Text / Needs */}
              <div className="flex flex-col gap-1.5 pointer-events-auto">
                <div
                  className={`flex items-center rounded-xl bg-[#0f131b]/95 border border-slate-800 shadow-lg ${
                    viewportInfo.isShortLandscape
                      ? 'gap-2.5 px-3 py-1.5'
                      : 'gap-3 sm:gap-4 px-3 sm:px-4 py-2'
                  }`}
                >
                  <div className="flex items-center gap-2 shrink-0">
                    <img
                      src="/assets/aistudio/IMG-20261130-WA5996_8bf15ef1.jpg"
                      alt="2K LIFESTYLE icon"
                      className={`rounded-md object-cover border border-amber-500/40 shrink-0 ${
                        viewportInfo.isShortLandscape ? 'w-6 h-6' : 'w-7 h-7'
                      }`}
                    />
                    <span className="font-display text-sm sm:text-base font-extrabold tracking-tight text-white whitespace-nowrap shrink-0">
                      2K LIFESTYLE
                    </span>
                    {isLegendKing && (
                      <span className="hidden md:inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-black whitespace-nowrap">
                        <Crown className="w-3 h-3" />
                        {'{LEGEND KILLER}'}
                      </span>
                    )}
                  </div>
                  <span className="text-slate-600 hidden sm:inline" aria-hidden="true">
                    |
                  </span>
                  <div className="hidden sm:flex items-center gap-2 text-xs text-slate-300 whitespace-nowrap">
                    <span className="text-amber-400 font-medium">{hud.district}</span>
                    <span aria-hidden="true">·</span>
                    <span>Lv.{saveState.level}</span>
                  </div>
                  <span className="text-slate-600 hidden md:inline" aria-hidden="true">
                    |
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('life')}
                    title="Hunger & Energy"
                    className="flex items-center gap-2 text-[11px] font-mono-num cursor-pointer hover:opacity-90 whitespace-nowrap"
                  >
                    <span
                      className={`flex items-center gap-1 ${
                        activeMission ? 'text-emerald-300' : 'text-amber-300'
                      }`}
                    >
                      <Utensils className="w-3 h-3" />
                      {activeMission ? 'FULL' : `${Math.round(saveState.hunger)}%`}
                    </span>
                    <span
                      className={`flex items-center gap-1 ${
                        saveState.energy < 20 ? 'text-rose-400 font-bold' : 'text-sky-300'
                      }`}
                    >
                      <BedDouble className="w-3 h-3" />
                      {Math.round(saveState.energy)}%
                    </span>
                  </button>
                  <span className="text-slate-600" aria-hidden="true">
                    |
                  </span>
                  <span
                    ref={fpsRef}
                    title="Live Frame Rate (Frames Per Second)"
                    className="font-mono-num text-[11px] font-bold text-emerald-400 whitespace-nowrap"
                  >
                    60 FPS
                  </span>
                </div>
              </div>

              {/* Top-Right: ❤️ HEALTH + 💰 MONEY + ⭐ WANTED STARS + Controls */}
              <div className="flex flex-col items-end gap-1.5 pointer-events-auto">
                {/* Big-Game Health + Money + Wanted Panel */}
                <div className="flex items-center gap-2.5 sm:gap-3 px-3 py-1.5 rounded-xl bg-[#0f131b]/95 border border-slate-800 shadow-lg">
                  {/* ❤️ Health Bar */}
                  <div className="flex items-center gap-1.5" title="Player Health">
                    <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500 shrink-0" />
                    <div className="w-16 sm:w-20 h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          saveState.health > 50
                            ? 'bg-emerald-500'
                            : saveState.health > 25
                              ? 'bg-amber-500'
                              : 'bg-rose-500'
                        }`}
                        style={{ width: `${Math.max(0, Math.min(100, saveState.health))}%` }}
                      />
                    </div>
                    <span className="font-mono-num text-[11px] font-bold text-white hidden sm:inline">
                      {Math.round(saveState.health)}%
                    </span>
                  </div>

                  <span className="text-slate-700" aria-hidden="true">
                    |
                  </span>

                  {/* 💰 Cash & Bank (Click to open Money & Bank Ledger) */}
                  <div className="flex items-center gap-2 text-xs whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setCareersModal({ open: true, tab: 'money' })}
                      title="Open Money & Bank Ledger"
                      className="font-mono-num font-extrabold text-emerald-400 hover:text-emerald-300 cursor-pointer"
                    >
                      {formatRands(saveState.cash)}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCareersModal({ open: true, tab: 'money' })}
                      title="Open Money & Bank Ledger"
                      className="hidden md:flex items-center gap-1 font-mono-num text-sky-300 hover:text-sky-200 cursor-pointer"
                    >
                      <Wallet className="w-3 h-3" />
                      {formatRands(saveState.bank)}
                    </button>
                    {totalPassivePerMin > 0 && (
                      <span className="font-mono-num text-amber-300 hidden xl:inline">
                        +{formatRands(totalPassivePerMin)}/m
                      </span>
                    )}
                  </div>

                  <span className="text-slate-700" aria-hidden="true">
                    |
                  </span>

                  {/* ⭐ Wanted Stars */}
                  <div
                    className="flex items-center gap-1"
                    title={
                      saveState.wantedStars > 0
                        ? `Wanted Level ${saveState.wantedStars}/5 — Move away from cops or sleep at home!`
                        : '0 Wanted Stars — Clean record'
                    }
                  >
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`w-3.5 h-3.5 ${
                            s <= saveState.wantedStars
                              ? 'text-amber-400 fill-amber-400'
                              : 'text-slate-700'
                          }`}
                        />
                      ))}
                    </div>
                    {saveState.wantedStars > 0 && (
                      <span className="text-[9px] font-extrabold uppercase tracking-wider text-rose-400">
                        {hud.copsNearby ? 'SAPS CLOSE' : `${saveState.wantedStars}★`}
                      </span>
                    )}
                  </div>
                </div>

                {/* Environment & System Strip */}
                <div className="flex items-center gap-1.5 rounded-xl bg-[#0f131b]/95 border border-slate-800 px-2 py-1 shadow-lg">
                  <button
                    onClick={handleCycleTimeOfDay}
                    title="Day/Night Clock (Click to cycle)"
                    className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#0b0e14] border border-slate-800 text-[11px] text-slate-200 hover:border-amber-500/60 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {timeOfDay === 'day' ? (
                      <Sun className="w-3.5 h-3.5 text-amber-400" />
                    ) : timeOfDay === 'sunset' ? (
                      <Sunset className="w-3.5 h-3.5 text-orange-400" />
                    ) : (
                      <Moon className="w-3.5 h-3.5 text-sky-400" />
                    )}
                    <span className="font-mono-num">{formatGameClock(hud.worldHour)}</span>
                  </button>

                  <button
                    onClick={handleCycleWeather}
                    title="Cycle Limpopo Weather"
                    className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#0b0e14] border border-slate-800 text-[11px] text-amber-300 hover:border-amber-500/60 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {hud.weather === 'storm' ? (
                      <CloudLightning className="w-3.5 h-3.5 text-indigo-400" />
                    ) : hud.weather === 'rain' ? (
                      <CloudRain className="w-3.5 h-3.5 text-sky-400" />
                    ) : hud.weather === 'fog' ? (
                      <CloudFog className="w-3.5 h-3.5 text-slate-300" />
                    ) : (
                      <Sun className="w-3.5 h-3.5 text-amber-400" />
                    )}
                    <span className="hidden md:inline capitalize">{hud.weather}</span>
                  </button>

                  {(isTouchDevice ||
                    !viewportInfo.isLandscape ||
                    rotatedView ||
                    viewportInfo.isShortLandscape) && (
                    <button
                      onClick={() => void enableAutoLandscape(true)}
                      title="Rotate Portrait / Landscape"
                      className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] cursor-pointer whitespace-nowrap shrink-0 ${
                        rotatedView
                          ? 'bg-amber-500 border-amber-400 text-slate-950 font-bold'
                          : 'bg-[#0b0e14] border-slate-800 text-amber-400'
                      }`}
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <button
                    onClick={() => engineRef.current?.cycleCameraMode()}
                    title="Cycle Camera: Outside / Far / Inside (Key V)"
                    className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#0b0e14] border border-slate-800 text-[11px] text-slate-200 hover:border-amber-500/60 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Camera className="w-3.5 h-3.5 text-amber-400" />
                    <span className="hidden lg:inline uppercase">{hud.cameraMode}</span>
                  </button>

                  <button
                    onClick={() => {
                      const next = !muted;
                      setMuted(next);
                      soundEngine.setMuted(next);
                    }}
                    title={muted ? 'Unmute Sound' : 'Mute Sound'}
                    className="p-1.5 rounded-lg bg-[#0b0e14] border border-slate-800 text-slate-200 hover:border-amber-500/60 cursor-pointer shrink-0"
                  >
                    {muted ? (
                      <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-amber-400" />
                    )}
                  </button>

                  <button
                    onClick={() => setActiveTab('multiplayer')}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#0b0e14] border border-slate-800 text-[11px] text-slate-200 hover:border-amber-500/60 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Globe className="w-3.5 h-3.5 text-amber-400" />
                    <span className="hidden sm:inline">
                      {gameMode === 'online'
                        ? onlineConnected
                          ? `${roomName} (${remotePlayersList.length + 1})`
                          : 'Syncing'
                        : 'Solo'}
                    </span>
                  </button>

                  <button
                    onClick={() => setQuickMenuOpen((o) => !o)}
                    title="Game Menu (Map, Cars, Houses, Missions, Phone)"
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                      quickMenuOpen
                        ? 'bg-amber-500 border-amber-300 text-slate-950'
                        : 'bg-[#0b0e14] border-slate-800 text-amber-300 hover:border-amber-500/60'
                    }`}
                  >
                    {quickMenuOpen ? <X className="w-3.5 h-3.5" /> : <LayoutGrid className="w-3.5 h-3.5" />}
                    <span className="hidden sm:inline">MENU</span>
                  </button>

                  <button
                    onClick={() => setActiveTab('settings')}
                    title="Game Settings"
                    className="p-1.5 rounded-lg bg-[#0b0e14] border border-slate-800 text-slate-200 hover:border-amber-500/60 cursor-pointer shrink-0"
                  >
                    <Settings className="w-3.5 h-3.5 text-slate-300" />
                  </button>

                  <button
                    onClick={() => setActiveTab('pause')}
                    title="Pause Menu (ESC)"
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-white cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Pause className="w-3 h-3 text-amber-400" />
                    <span>ESC</span>
                  </button>
                </div>
              </div>

              {/* Compact Top-Right Game Menu Popover (replaces cluttered bottom dock) */}
              {quickMenuOpen && (
                <div className="mt-1.5 ml-auto w-[min(94vw,420px)] rounded-2xl bg-[#0b1018]/96 border border-slate-700/80 p-2.5 shadow-2xl pointer-events-auto">
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                    {[
                      { id: 'map' as const, label: 'Map (M)', icon: MapPin },
                      { id: 'dealership' as const, label: 'Dealers', icon: Store },
                      { id: 'garage' as const, label: 'Garage', icon: Car },
                      { id: 'jet_dealership' as const, label: 'Jets', icon: Plane },
                      { id: 'castle_buy_rent' as const, label: 'Castle', icon: Crown },
                      { id: 'life' as const, label: 'Houses', icon: Home },
                      { id: 'style' as const, label: 'Style', icon: Shirt },
                      { id: 'jobs' as const, label: 'Lifestyle', icon: Utensils },
                      { id: 'empire' as const, label: 'Empire', icon: Bus },
                      { id: 'hotel' as const, label: 'Hotels', icon: Building2 },
                      { id: 'phone' as const, label: 'Phone', icon: Smartphone },
                      { id: 'multiplayer' as const, label: 'Friends', icon: Users },
                    ].map((item) => {
                      const Icon = item.icon;
                      const active = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          onClick={() => {
                            setActiveTab(active ? null : item.id);
                            setQuickMenuOpen(false);
                          }}
                          className={`flex flex-col items-center justify-center gap-1 px-2 py-2 rounded-xl text-[10px] font-bold transition-colors cursor-pointer ${
                            active
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-[#0f1623] border border-slate-800 text-slate-200 hover:border-amber-400/60 hover:text-white'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                          <span className="truncate max-w-full">{item.label}</span>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => {
                        setCareersModal({ open: true, tab: 'careers' });
                        setQuickMenuOpen(false);
                      }}
                      className="flex flex-col items-center justify-center gap-1 px-2 py-2 rounded-xl text-[10px] font-bold transition-colors cursor-pointer bg-emerald-950/85 border border-emerald-500/60 text-emerald-200 hover:bg-emerald-900"
                    >
                      <Coins className="w-4 h-4 text-emerald-400" />
                      <span className="truncate max-w-full">Jobs &amp; Pay</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFamilyModal({ open: true, initialTab: 'romance', focusedNpcId: null });
                        setQuickMenuOpen(false);
                      }}
                      className="flex flex-col items-center justify-center gap-1 px-2 py-2 rounded-xl text-[10px] font-bold transition-colors cursor-pointer bg-rose-950/80 border border-rose-500/60 text-rose-200 hover:bg-rose-900"
                    >
                      <Heart className="w-4 h-4 text-rose-400 fill-rose-400" />
                      <span className="truncate max-w-full">Family &amp; Love</span>
                    </button>
                  </div>
                  <div className="mt-2 pt-2 border-t border-slate-800 flex items-center justify-between">
                    <span className="text-[10px] text-slate-400">Clean GTA-style HUD</span>
                    <button
                      onClick={() => {
                        setDockCollapsed((c) => !c);
                        setQuickMenuOpen(false);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-slate-200 cursor-pointer"
                    >
                      {dockCollapsed ? 'Show Controls' : 'Hide Touch Controls'}
                    </button>
                  </div>
                </div>
              )}
            </header>

            {/* Live City Taxi Driver Shift HUD (Signal, Timer, Happiness Bar & Meter) */}
            {taxiShift && (
              <div className="absolute top-16 sm:top-20 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-2.5 px-3.5 py-2 rounded-2xl bg-[#101622]/96 border border-amber-400/75 shadow-2xl max-w-[95vw]">
                <div className="flex items-center gap-2">
                  <Car className="w-4 h-4 text-amber-400 shrink-0" />
                  <div className="text-xs font-extrabold text-white whitespace-nowrap">
                    {taxiShift.phase === 'pickup'
                      ? `Pickup: ${taxiShift.passengerName} @ ${taxiShift.pickupLabel}`
                      : `Dropoff: ${taxiShift.dropoffLabel}`}
                  </div>
                  <span className="font-mono-num px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 text-[11px] font-bold">
                    {Math.round(
                      Math.hypot(
                        hud.playerX -
                          (taxiShift.phase === 'pickup' ? taxiShift.pickupX : taxiShift.dropoffX),
                        hud.playerZ -
                          (taxiShift.phase === 'pickup' ? taxiShift.pickupZ : taxiShift.dropoffZ)
                      )
                    )}
                    m
                  </span>
                </div>

                {/* Live Traffic Light Signal Box */}
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#070b12] border border-slate-700">
                  <span className="text-[10px] font-bold uppercase text-slate-400">SIGNAL</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-black tracking-wider ${
                      hud.nearestSignal?.state === 'red'
                        ? 'bg-rose-600 text-white'
                        : hud.nearestSignal?.state === 'amber'
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-emerald-500 text-slate-950'
                    }`}
                  >
                    {hud.nearestSignal?.state === 'red'
                      ? 'STOP'
                      : hud.nearestSignal?.state === 'amber'
                        ? 'WAIT'
                        : 'GO'}
                  </span>
                </div>

                {/* Passenger Happiness Bar */}
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold text-slate-300">HAPPY</span>
                  <div className="w-16 h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        taxiShift.happiness >= 70
                          ? 'bg-emerald-400'
                          : taxiShift.happiness >= 45
                            ? 'bg-amber-400'
                            : 'bg-rose-500'
                      }`}
                      style={{ width: `${Math.max(0, Math.min(100, taxiShift.happiness))}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 font-mono-num text-[11px] font-extrabold">
                  <span className="text-emerald-400">{formatRands(taxiShift.fareMeter)}</span>
                  <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950">
                    {Math.floor(taxiShift.remainingSec / 60)
                      .toString()
                      .padStart(2, '0')}
                    :{(taxiShift.remainingSec % 60).toString().padStart(2, '0')}
                  </span>
                  <button
                    type="button"
                    onClick={handleEndTaxiShift}
                    className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold cursor-pointer"
                  >
                    End
                  </button>
                </div>
              </div>
            )}

            {/* Live SAPS Police Patrol Shift HUD */}
            {policeDuty && (
              <div className="absolute top-16 sm:top-20 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-2.5 px-3.5 py-2 rounded-2xl bg-[#0c1424]/96 border border-blue-400/75 shadow-2xl max-w-[95vw]">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-blue-400 shrink-0" />
                  <div className="text-xs font-extrabold text-white whitespace-nowrap">
                    Dispatch ({policeDuty.incidentType.toUpperCase()}): {policeDuty.dispatchLabel}
                  </div>
                  <span className="font-mono-num px-1.5 py-0.5 rounded bg-blue-950 text-blue-300 text-[11px] font-bold">
                    {Math.round(
                      Math.hypot(
                        hud.playerX - policeDuty.dispatchX,
                        hud.playerZ - policeDuty.dispatchZ
                      )
                    )}
                    m
                  </span>
                </div>

                {Math.hypot(
                  hud.playerX - policeDuty.dispatchX,
                  hud.playerZ - policeDuty.dispatchZ
                ) <= 15 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleResolvePoliceStop('fine')}
                      className="min-h-[36px] px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-extrabold cursor-pointer"
                    >
                      Issue Fine (+R1,450)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolvePoliceStop('arrest')}
                      className="min-h-[36px] px-2.5 py-1 rounded-lg bg-blue-500 hover:bg-blue-400 text-white text-[11px] font-extrabold cursor-pointer"
                    >
                      Arrest (+R1,950)
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2 font-mono-num text-[11px] font-extrabold">
                  <span className="text-emerald-400">{policeDuty.stopsCompleted} Stops</span>
                  <span className="px-1.5 py-0.5 rounded bg-blue-600 text-white">
                    {Math.floor(policeDuty.remainingSec / 60)
                      .toString()
                      .padStart(2, '0')}
                    :{(policeDuty.remainingSec % 60).toString().padStart(2, '0')}
                  </span>
                  <button
                    type="button"
                    onClick={handleEndPoliceDuty}
                    className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold cursor-pointer"
                  >
                    End Patrol
                  </button>
                </div>
              </div>
            )}

            {/* Optional Field Driving Shift HUD (Delivery / Truck / Bus) */}
            {fieldShift && (
              <div className="absolute top-16 sm:top-20 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-2.5 px-3.5 py-2 rounded-2xl bg-[#0e1522]/95 border border-emerald-400/70 shadow-2xl max-w-[95vw]">
                <div className="text-xs font-extrabold text-white whitespace-nowrap">
                  {fieldShift.jobId === 'delivery'
                    ? 'Delivery'
                    : fieldShift.jobId === 'truck'
                      ? 'Freight'
                      : 'Bus'}
                  : {fieldShift.stopLabel}
                </div>
                <span className="font-mono-num px-1.5 py-0.5 rounded bg-slate-800 text-emerald-300 text-[11px] font-bold">
                  {Math.round(Math.hypot(hud.playerX - fieldShift.targetX, hud.playerZ - fieldShift.targetZ))}m
                </span>
                <span className="font-mono-num text-[11px] font-bold text-amber-300">
                  {fieldShift.stopsCompleted} stops · {formatRands(fieldShift.earnedThisShift)}
                </span>
                <button
                  type="button"
                  onClick={handleEndFieldShift}
                  className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold cursor-pointer"
                >
                  End Shift
                </button>
              </div>
            )}

            {/* Active 50s Romantic Date Countdown HUD */}
            {activeDate && (
              <div className="absolute top-20 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-2 px-3.5 py-2 rounded-2xl bg-[#190c14]/95 border border-rose-400/70 shadow-2xl max-w-[92vw]">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-rose-200">
                  <CalendarHeart className="w-4 h-4 text-rose-400" />
                  <span>Date w/ {activeDate.partnerName}</span>
                  <span className="font-mono-num px-1.5 py-0.5 rounded bg-rose-600 text-white text-[11px]">
                    {activeDate.remainingSec}s
                  </span>
                  <span className="font-mono-num text-amber-300 text-[11px]">
                    ★ {activeDate.score}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleDateQuickAction('Pizza & Soda Toast', 15, 'date_cheers')}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-extrabold cursor-pointer"
                  >
                    Toast
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDateQuickAction('Sweet Flirt', 16, 'flirt')}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg bg-pink-600 hover:bg-pink-500 text-white text-[11px] font-extrabold cursor-pointer"
                  >
                    Flirt
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDateQuickAction('First Kiss', 22, 'kiss')}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-extrabold cursor-pointer"
                  >
                    Kiss
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDateQuickAction('Propose', 30, 'propose')}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-extrabold cursor-pointer"
                  >
                    Ring
                  </button>
                </div>
              </div>
            )}

            {/* Carrying Child in Red Backpack Badge */}
            {familyLife.carryingChildId && !hud.inVehicleId && !hud.inJetId && (
              <div className="absolute top-32 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#1a120a]/95 border border-rose-500/70 shadow-lg text-xs">
                <Baby className="w-4 h-4 text-rose-400" />
                <span className="font-bold text-white">
                  Carrying{' '}
                  {familyLife.children.find((c) => c.id === familyLife.carryingChildId)?.name || 'Child'}
                </span>
                <button
                  type="button"
                  onClick={() => handleToggleCarryChild(familyLife.carryingChildId!)}
                  className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-extrabold cursor-pointer"
                >
                  Put Down
                </button>
              </div>
            )}

            {/* Test Drive Countdown Banner */}
            {hud.testDriveVehicleId && (
              <div className="absolute top-20 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 px-4 py-2 rounded-xl bg-sky-950/95 border border-sky-400/60 shadow-xl text-xs">
                <span className="font-bold text-sky-200">
                  TEST DRIVE ·{' '}
                  {VEHICLE_CATALOG.find((v) => v.id === hud.testDriveVehicleId)?.name} (
                  {hud.testDriveRemainingSec || 0}s left)
                </span>
                <button
                  onClick={() => engineRef.current?.endTestDrive()}
                  className="px-2.5 py-1 rounded-lg bg-sky-400 text-slate-950 font-extrabold cursor-pointer"
                >
                  Return to Dealership
                </button>
              </div>
            )}

            {/* Toast Feedback */}
            {toast && (
              <div
                className={`absolute left-1/2 -translate-x-1/2 z-30 pointer-events-none ${
                  viewportInfo.isShortLandscape ? 'top-20' : 'top-28'
                }`}
              >
                <div
                  className={`px-4 py-2 rounded-xl border text-xs font-semibold shadow-xl max-w-[92vw] text-center ${
                    toast.tone === 'green'
                      ? 'bg-emerald-950/95 border-emerald-500/50 text-emerald-200'
                      : toast.tone === 'gold'
                        ? 'bg-[#1a1408]/95 border-amber-500/60 text-amber-200'
                        : 'bg-[#0f131b]/95 border-slate-700 text-slate-100'
                  }`}
                >
                  {toast.text}
                </div>
              </div>
            )}

            {/* REAL AUTOMATIC CAR CONTROLS + PRIVATE JET FLIGHT HUD */}
            {(hud.inVehicleId || hud.inJetId) && (
              <CarControlsHud
                speedKmh={hud.speedKmh}
                weather={hud.weather}
                car={hud.car}
                cameraMode={hud.cameraMode}
                controlMode={saveState.settings.controlMode}
                radioBars={radioBars}
                radioSegment={radioSegment}
                isShortLandscape={viewportInfo.isShortLandscape}
                dockCollapsed={dockCollapsed}
                hasMinimapLeft={!dockCollapsed && !viewportInfo.isShortLandscape}
                inJetId={hud.inJetId}
                jetSeatView={hud.jetSeatView}
                jetAutopilotDest={hud.jetAutopilotDest}
                jetAltitude={hud.jetAltitude}
                onChangeControlMode={(cm: ControlMode) =>
                  handleUpdateSettings({ controlMode: cm })
                }
                onCycleCameraMode={() => engineRef.current?.cycleCameraMode()}
                onSteer={(steer) => engineRef.current?.setTouchSteer(steer)}
                onGas={(active) => engineRef.current?.setTouchGas(active)}
                onBrake={(active) => engineRef.current?.setTouchBrake(active)}
                onBoost={(active) => engineRef.current?.setTouchBoost(active)}
                onChangeGear={(gear) => engineRef.current?.setCarGear(gear)}
                onCycleRadio={handleCycleRadio}
                onOpenPhoneRadio={() => setActiveTab('phone')}
                onHonkHorn={() => engineRef.current?.honkHorn()}
                onExitCar={() => engineRef.current?.toggleVehicle()}
                onToggleEngine={() => engineRef.current?.toggleEngine()}
                onCycleHeadlights={() => engineRef.current?.cycleHeadlights()}
                onToggleLeftSignal={() => engineRef.current?.toggleLeftSignal()}
                onToggleHazards={() => engineRef.current?.toggleHazards()}
                onToggleRightSignal={() => engineRef.current?.toggleRightSignal()}
                onToggleWipers={() => engineRef.current?.toggleWipers()}
                onToggleDoors={() => engineRef.current?.toggleDoors()}
                onToggleLock={() => engineRef.current?.toggleLock()}
                onRecenterCamera={() => engineRef.current?.recenterCamera()}
                onTouchFlightControl={(fwd, turn) =>
                  engineRef.current?.setTouchControl(fwd, turn)
                }
                onJetSetSeatView={(view) => engineRef.current?.setJetSeatView(view)}
                onJetAutopilot={(destId) => engineRef.current?.flyJetAutopilot(destId)}
                onJetCancelAutopilot={() => engineRef.current?.cancelJetAutopilot()}
                onExitJet={() => engineRef.current?.enterExitJet()}
              />
            )}

            {/* Mobile Compact Top-Left Radar Minimap (Android phones < 640px) */}
            {!dockCollapsed && !viewportInfo.isShortLandscape && (
              <div className="sm:hidden absolute left-3 top-20 z-20 pointer-events-auto">
                <Minimap
                  compact
                  playerX={hud.playerX}
                  playerZ={hud.playerZ}
                  playerRotY={hud.playerRotY}
                  mission={activeMission}
                  remotePlayers={remotePlayersList}
                  fleetPositions={fleetPositions}
                  ownedHouses={saveState.ownedHouses}
                  activeProtagonistId={saveState.activeProtagonistId || 'legend'}
                  protagonistStates={saveState.protagonistStates || buildDefaultProtagonistStates()}
                  waypoint={mapWaypoint}
                  onQuickMapClick={() => setActiveTab('map')}
                />
              </div>
            )}

            {/* GTA San Andreas Style Bottom-Left Minimap (Tablet / Desktop) */}
            {!dockCollapsed && !viewportInfo.isShortLandscape && (
              <div className="hidden sm:block absolute left-3 bottom-4 z-20 pointer-events-auto">
                <Minimap
                  playerX={hud.playerX}
                  playerZ={hud.playerZ}
                  playerRotY={hud.playerRotY}
                  mission={activeMission}
                  remotePlayers={remotePlayersList}
                  fleetPositions={fleetPositions}
                  ownedHouses={saveState.ownedHouses}
                  activeProtagonistId={saveState.activeProtagonistId || 'legend'}
                  protagonistStates={saveState.protagonistStates || buildDefaultProtagonistStates()}
                  waypoint={mapWaypoint}
                  onQuickMapClick={() => setActiveTab('map')}
                />
              </div>
            )}

            {/* On-Foot Left-Thumb 360° Walk Joystick (sits beside bottom-left minimap on desktop/tablet) */}
            {!hud.inVehicleId && !hud.inJetId && !dockCollapsed && (
              <div
                className={`absolute left-3 z-20 flex flex-col items-start gap-1.5 ${
                  viewportInfo.isShortLandscape ? 'bottom-3' : 'bottom-4 sm:left-[176px]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => engineRef.current?.recenterCamera()}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0f131b]/92 border border-slate-800 text-[11px] font-semibold text-amber-300 touch-none select-none cursor-pointer hover:border-amber-500/60"
                >
                  <Camera className="w-3 h-3" />
                  Center Cam
                </button>
                <WalkJoystick
                  canSprint={saveState.energy >= 15}
                  onMove={handleWalkJoystickMove}
                />
              </div>
            )}

            {/* On-Foot Action Controls & Floating GTA SA Enter-Car Button (Bottom-Right) */}
            {!hud.inVehicleId && !hud.inJetId && (
              <div
                className={`absolute right-3 z-20 flex flex-col items-end gap-2 ${
                  viewportInfo.isShortLandscape ? 'bottom-3' : 'bottom-4'
                }`}
              >
                {/* Floating GTA San Andreas Circular Enter-Car Action Button when near vehicle */}
                {hud.nearbyVehiclePrompt && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => engineRef.current?.toggleLock()}
                      title={hud.car.locked ? 'Unlock Car (K)' : 'Lock Car (K)'}
                      className="w-10 h-10 rounded-full bg-slate-900/80 border border-white/45 hover:border-amber-400 flex items-center justify-center shadow-lg cursor-pointer"
                    >
                      {hud.car.locked ? (
                        <Lock className="w-4 h-4 text-rose-400" />
                      ) : (
                        <Unlock className="w-4 h-4 text-emerald-400" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.toggleVehicle()}
                      title={`Press F · ${hud.nearbyVehiclePrompt}`}
                      aria-label={hud.nearbyVehiclePrompt}
                      className="w-14 h-14 rounded-full bg-amber-400 hover:bg-amber-300 active:scale-95 border-2 border-white text-slate-950 shadow-2xl flex flex-col items-center justify-center transition-transform cursor-pointer"
                    >
                      <Car className="w-6 h-6" />
                      <span className="text-[8px] font-black uppercase leading-none mt-0.5">F</span>
                    </button>
                  </div>
                )}

                {/* Car Health status on foot */}
                <button
                  onClick={() => setActiveTab('garage')}
                  className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0f131b]/95 border border-slate-800 text-[11px] font-semibold text-slate-300 hover:border-amber-500/60 cursor-pointer"
                >
                  <Wrench
                    className={`w-3 h-3 ${
                      hud.car.health < 45 ? 'text-rose-400' : 'text-emerald-400'
                    }`}
                  />
                  <span>Car HP {Math.round(hud.car.health)}%</span>
                </button>

                {/* GTA V Weapon Wheel & Quick Combat Controls */}
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setWeaponWheelOpen((o) => !o)}
                    className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-[#0f131b]/95 border border-slate-700 hover:border-amber-400/70 text-slate-100 text-[11px] font-bold shadow-lg cursor-pointer whitespace-nowrap"
                    title="Open Weapon Wheel (Tab or Q)"
                  >
                    <Crosshair className={`w-3.5 h-3.5 ${saveState.equippedWeaponId ? 'text-rose-400' : 'text-slate-400'}`} />
                    {saveState.equippedWeaponId && hud.weapon ? (
                      <span className="font-mono-num">
                        {hud.weapon.mag}/{hud.weapon.reserve}
                      </span>
                    ) : (
                      <span>Wheel (Q)</span>
                    )}
                  </button>

                  {saveState.equippedWeaponId && (
                    <>
                      <button
                        type="button"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          engineRef.current?.setAiming(!hud.weapon?.isAiming);
                        }}
                        className={`px-2.5 py-2 rounded-xl border text-[11px] font-bold shadow-lg cursor-pointer whitespace-nowrap ${
                          hud.weapon?.isAiming
                            ? 'bg-amber-500 border-amber-300 text-slate-950'
                            : 'bg-[#0f131b]/95 border-slate-700 text-slate-200 hover:border-amber-400/60'
                        }`}
                        title="Toggle Aim Down Sights (Hold Right-Click)"
                      >
                        {hud.weapon?.isScoped ? 'SCOPE ON' : hud.weapon?.isAiming ? 'AIMING' : 'AIM'}
                      </button>
                      <button
                        type="button"
                        onClick={() => engineRef.current?.reloadWeapon()}
                        className="px-2.5 py-2 rounded-xl bg-[#0f131b]/95 border border-slate-700 hover:border-amber-400/60 text-amber-300 text-[11px] font-bold shadow-lg cursor-pointer whitespace-nowrap"
                        title="Reload Weapon (R)"
                      >
                        R
                      </button>
                      <button
                        type="button"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          engineRef.current?.setFireHeld(true);
                        }}
                        onPointerUp={() => engineRef.current?.setFireHeld(false)}
                        onPointerLeave={() => engineRef.current?.setFireHeld(false)}
                        onPointerCancel={() => engineRef.current?.setFireHeld(false)}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 active:bg-rose-400 text-white text-xs font-extrabold shadow-lg touch-none select-none cursor-pointer whitespace-nowrap"
                        title="Hold to Fire (Left-Click / G)"
                      >
                        <Crosshair className="w-4 h-4" />
                        FIRE
                      </button>
                    </>
                  )}
                </div>

                {!dockCollapsed && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => engineRef.current?.toggleDance()}
                      className="w-10 h-10 rounded-full bg-amber-400/90 hover:bg-amber-300 text-slate-950 flex items-center justify-center shadow-lg cursor-pointer"
                      title="Toggle Dance (U)"
                    >
                      <Music2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.attackNearbyNpc()}
                      className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 active:bg-rose-400 text-white text-xs font-extrabold shadow-lg touch-none select-none cursor-pointer whitespace-nowrap"
                      title="Throw Punch / Street Fight (J)"
                    >
                      <Swords className="w-4 h-4" />
                      Fight
                    </button>
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        engineRef.current?.setTouchSprint(true);
                      }}
                      onPointerUp={() => engineRef.current?.setTouchSprint(false)}
                      onPointerLeave={() => engineRef.current?.setTouchSprint(false)}
                      onPointerCancel={() => engineRef.current?.setTouchSprint(false)}
                      className="px-4 py-2.5 rounded-xl bg-[#0f131b]/92 border border-amber-500/50 active:bg-amber-500 active:text-slate-950 text-amber-300 text-xs font-extrabold shadow-lg touch-none select-none cursor-pointer whitespace-nowrap"
                    >
                      RUN
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Active Street Fight Opponent Health Bar */}
            {!hud.inVehicleId && !hud.inJetId && hud.combatNpc && hud.combatNpc.fightingBack && (
              <div className="absolute top-20 left-1/2 -translate-x-1/2 z-20 w-64 px-3.5 py-2 rounded-xl bg-[#0f131b]/95 border border-rose-500/60 shadow-xl">
                <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                  <span className="text-rose-300 truncate">
                    {hud.combatNpc.name} · Fighting Back
                  </span>
                  <span className="font-mono-num text-white">
                    {Math.max(0, hud.combatNpc.hp)}/{hud.combatNpc.maxHp}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-rose-500 transition-all duration-100"
                    style={{
                      width: `${Math.max(
                        0,
                        Math.min(100, (hud.combatNpc.hp / hud.combatNpc.maxHp) * 100)
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* Contextual Proximity Prompts & Inside-House Fixture Bar (car boarding moved to floating right-side button) */}
            {(hud.nearbyJetPrompt ||
              hud.nearbyPoi ||
              hud.nearbyNpc ||
              hud.nearbyChild ||
              hud.nearbyPlaygroundFixture ||
              hud.nearbyHouseDoor ||
              hud.insideHouse ||
              hud.nearbyShowroomCar ||
              hud.nearbyAirportId ||
              hud.nearbyJetDealership) && (
              <div
                className={`absolute left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-2 max-w-[92vw] ${
                  viewportInfo.isShortLandscape ? 'bottom-3' : 'bottom-4'
                }`}
              >

                {/* Private Jet Boarding */}
                {hud.nearbyJetPrompt && (
                  <button
                    onClick={() => engineRef.current?.enterExitJet()}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-extrabold shadow-lg cursor-pointer whitespace-nowrap"
                  >
                    <Plane className="w-4 h-4" />
                    Press F · {hud.nearbyJetPrompt}
                  </button>
                )}

                {/* Airport / Jet Dealership */}
                {(hud.nearbyJetDealership || hud.nearbyAirportId) && !hud.inJetId && (
                  <button
                    onClick={() => setActiveTab('jet_dealership')}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0f131b]/95 border border-cyan-400/70 hover:bg-slate-800 text-cyan-200 text-xs font-bold shadow-lg cursor-pointer whitespace-nowrap"
                  >
                    <Plane className="w-3.5 h-3.5 text-cyan-400" />
                    {hud.nearbyJetDealership
                      ? 'Open Jet Dealership (Buy Jets)'
                      : 'Spawn / Fly Private Jet'}
                  </button>
                )}

                {/* Dealership Glass Showroom Car */}
                {hud.nearbyShowroomCar && (
                  <button
                    onClick={() => setActiveTab('dealership')}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold shadow-lg cursor-pointer whitespace-nowrap"
                  >
                    <Store className="w-3.5 h-3.5" />
                    Talk to {hud.nearbyShowroomCar.salesmanName} · Buy / Test Drive{' '}
                    {VEHICLE_CATALOG.find((v) => v.id === hud.nearbyShowroomCar?.vehicleId)?.name}
                  </button>
                )}

                {/* NPC Greeting, Romance & Street Fight */}
                {hud.nearbyNpc && (
                  <>
                    <button
                      onClick={() => engineRef.current?.greetNearbyNpc()}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold shadow-lg cursor-pointer whitespace-nowrap"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Press T · Greet {hud.nearbyNpc.name}
                    </button>
                    <button
                      onClick={() =>
                        setFamilyModal({
                          open: true,
                          initialTab: 'romance',
                          focusedNpcId: hud.nearbyNpc?.id || null,
                        })
                      }
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold shadow-lg cursor-pointer whitespace-nowrap"
                    >
                      <Heart className="w-3.5 h-3.5 fill-white" />
                      Love / Flirt {hud.nearbyNpc.name}
                    </button>
                    <button
                      onClick={() => engineRef.current?.attackNearbyNpc()}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-rose-500/60 text-rose-200 text-xs font-bold shadow-lg cursor-pointer whitespace-nowrap"
                    >
                      <Swords className="w-3.5 h-3.5" />
                      Fight
                    </button>
                  </>
                )}

                {/* Nearby Family Child Interactions */}
                {hud.nearbyChild && (
                  <div className="flex flex-wrap items-center justify-center gap-1.5 p-1.5 rounded-2xl bg-[#0f131b]/95 border border-rose-500/60 shadow-2xl">
                    <span className="px-2 text-[11px] font-extrabold text-rose-300">
                      {hud.nearbyChild.name}
                    </span>
                    {(hud.nearbyChild.ageGroup === 'baby' || hud.nearbyChild.ageGroup === 'toddler') && (
                      <button
                        type="button"
                        onClick={() => handleToggleCarryChild(hud.nearbyChild!.id)}
                        className="min-h-[40px] flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-extrabold cursor-pointer"
                      >
                        <Baby className="w-3.5 h-3.5" />
                        Carry Backpack
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleChildCareAction(hud.nearbyChild!.id, 'airplane')}
                      className="min-h-[40px] flex items-center gap-1 px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-[11px] font-extrabold cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Airplane!
                    </button>
                    {hud.nearbyChild.diaperNeed > 40 && (
                      <button
                        type="button"
                        onClick={() => handleChildCareAction(hud.nearbyChild!.id, 'diaper')}
                        className="min-h-[40px] flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-extrabold cursor-pointer"
                      >
                        Diaper!
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleChildCareAction(hud.nearbyChild!.id, 'feed')}
                      className="min-h-[40px] flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-extrabold cursor-pointer"
                    >
                      <Utensils className="w-3.5 h-3.5" />
                      Feed
                    </button>
                  </div>
                )}

                {/* Backyard Playground Fixture Prompts */}
                {hud.nearbyPlaygroundFixture && (
                  <button
                    type="button"
                    onClick={() => {
                      const kidId = familyLife.children[0]?.id;
                      if (hud.nearbyPlaygroundFixture === 'swing' && kidId) {
                        handleChildCareAction(kidId, 'swing');
                      } else if (hud.nearbyPlaygroundFixture === 'slide' && kidId) {
                        handleChildCareAction(kidId, 'slide');
                      } else if (hud.nearbyPlaygroundFixture === 'slip_slide' && kidId) {
                        handleChildCareAction(kidId, 'slip_slide');
                      } else {
                        setFamilyModal({ open: true, initialTab: 'kids', focusedNpcId: null });
                      }
                    }}
                    className="min-h-[44px] flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-extrabold shadow-lg cursor-pointer whitespace-nowrap"
                  >
                    <Droplets className="w-4 h-4" />
                    {hud.nearbyPlaygroundFixture === 'swing'
                      ? 'Ride Garden Swing'
                      : hud.nearbyPlaygroundFixture === 'slide'
                        ? 'Play Whale Slide'
                        : hud.nearbyPlaygroundFixture === 'slip_slide'
                          ? 'Water Slip-n-Slide!'
                          : 'Family Playmat & Patio'}
                  </button>
                )}



                {/* Outdoor House Door: Open Player House / Buy-Rent Castle / Knock NPC House */}
                {hud.nearbyHouseDoor && !hud.insideHouse && (
                  <>
                    {hud.nearbyHouseDoor.isPlayerHouse ? (
                      hud.nearbyHouseDoor.houseId === 'polokwane_castle' &&
                      !saveState.ownedHouses.includes('polokwane_castle') &&
                      !saveState.castleRented ? (
                        <button
                          onClick={() => setActiveTab('castle_buy_rent')}
                          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold shadow-lg cursor-pointer whitespace-nowrap"
                        >
                          <Crown className="w-4 h-4" />
                          BUY (R9M) OR RENT (R6,000/mo) CASTLE
                        </button>
                      ) : (
                        <button
                          onClick={() => engineRef.current?.toggleNearbyHouseDoor()}
                          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold shadow-lg cursor-pointer whitespace-nowrap"
                        >
                          <DoorOpen className="w-4 h-4" />
                          {hud.nearbyHouseDoor.isOpen ? 'CLOSE DOOR' : 'OPEN DOOR'} ·{' '}
                          {hud.nearbyHouseDoor.houseName}
                        </button>
                      )
                    ) : (
                      <>
                        <button
                          onClick={() => engineRef.current?.toggleNearbyHouseDoor()}
                          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0f131b]/95 border border-rose-500/60 text-rose-300 text-xs font-bold shadow-lg cursor-pointer whitespace-nowrap"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          OPEN ({hud.nearbyHouseDoor.houseName})
                        </button>
                        <button
                          disabled={hud.nearbyHouseDoor.knockPending}
                          onClick={() =>
                            engineRef.current?.knockOnNearbyHouseDoor(saveState.npcFriends)
                          }
                          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold shadow-lg cursor-pointer whitespace-nowrap disabled:opacity-60"
                        >
                          <DoorOpen className="w-4 h-4" />
                          {hud.nearbyHouseDoor.knockPending
                            ? 'Knocking...'
                            : `KNOCK ON ${hud.nearbyHouseDoor.ownerName?.toUpperCase() || 'NPC'} DOOR`}
                        </button>
                      </>
                    )}
                  </>
                )}

                {/* Inside House Interactive Bar */}
                {hud.insideHouse && (
                  <div className="flex flex-wrap items-center justify-center gap-1.5 p-2 rounded-2xl bg-[#0f131b]/95 border border-amber-500/50 shadow-2xl">
                    <span className="px-2 py-1 text-[11px] font-extrabold text-amber-300 whitespace-nowrap">
                      Inside {hud.insideHouse.houseName}
                    </span>

                    <button
                      onClick={() =>
                        handleSleepAtHome(
                          timeOfDay === 'night' ? 'day' : 'night',
                          hud.insideHouse?.houseId
                        )
                      }
                      className={`flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-[11px] font-extrabold cursor-pointer whitespace-nowrap ${
                        hud.insideHouse.nearbyFixture === 'bed' ? 'ring-2 ring-amber-400' : ''
                      }`}
                    >
                      <BedDouble className="w-3.5 h-3.5" />
                      {hud.insideHouse.nearbyFixture === 'bed' ? 'SLEEP IN BED (E)' : 'SLEEP IN BED (10s)'}
                    </button>

                    <button
                      onClick={() => setHouseKitchenOpen(true)}
                      className={`flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-extrabold cursor-pointer whitespace-nowrap ${
                        hud.insideHouse.nearbyFixture === 'kitchen' ? 'ring-2 ring-amber-400' : ''
                      }`}
                    >
                      <Utensils className="w-3.5 h-3.5" />
                      {hud.insideHouse.nearbyFixture === 'kitchen' ? 'COOK & EAT (E)' : 'COOK & EAT'}
                    </button>

                    <button
                      onClick={() => setHouseTvOpen({ open: true, initialTab: 'all' })}
                      className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-extrabold cursor-pointer whitespace-nowrap ${
                        hud.insideHouse.nearbyFixture === 'tv'
                          ? 'bg-sky-400 hover:bg-sky-300 text-slate-950 ring-2 ring-amber-400'
                          : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                      }`}
                    >
                      <Tv className="w-3.5 h-3.5" />
                      {hud.insideHouse.nearbyFixture === 'tv' ? 'WATCH TV (E)' : 'WATCH TV'}
                    </button>

                    <button
                      onClick={() => setActiveTab('tv_shop')}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
                    >
                      <Tv className="w-3.5 h-3.5" />
                      TV SHOP
                    </button>

                    <button
                      onClick={() => {
                        soundEngine.playSleep();
                        setSaveState((prev) => ({
                          ...prev,
                          energy: Math.min(100, prev.energy + 35),
                          health: Math.min(100, prev.health + 15),
                        }));
                        showToast('Hot Shower done! Energy +35% & Health +15%', 'green');
                      }}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                    >
                      <ShowerHead className="w-3.5 h-3.5" />
                      SHOWER
                    </button>

                    <button
                      onClick={() => {
                        engineRef.current?.setPlayerPose('sit');
                        setSaveState((prev) => ({
                          ...prev,
                          energy: Math.min(100, prev.energy + 12),
                        }));
                        showToast('Chilling on the Living Room Sofa (+12% Energy)', 'info');
                      }}
                      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                        hud.insideHouse.nearbyFixture === 'couch' ? 'ring-2 ring-amber-400' : ''
                      }`}
                    >
                      <Sofa className="w-3.5 h-3.5 text-amber-400" />
                      {hud.insideHouse.nearbyFixture === 'couch' ? 'SOFA (E)' : 'SOFA'}
                    </button>

                    <button
                      onClick={() => setActiveTab('style')}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                    >
                      <Shirt className="w-3.5 h-3.5 text-amber-400" />
                      WARDROBE
                    </button>

                    {hud.insideHouse.houseId === 'polokwane_castle' && (
                      <>
                        <button
                          onClick={() => {
                            if (saveState.energy < 10) {
                              showToast('Too tired to lift weights — sleep or eat first!', 'info');
                              return;
                            }
                            engineRef.current?.setPlayerPose('workout');
                            soundEngine.playPurchase();
                            setSaveState((prev) => ({
                              ...prev,
                              strength: prev.strength + 5,
                              energy: Math.max(0, prev.energy - 8),
                            }));
                            showToast(
                              `Castle Gym Workout! Strength +5 (${saveState.strength + 5})`,
                              'gold'
                            );
                          }}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                        >
                          <Dumbbell className="w-3.5 h-3.5" />
                          GYM (+STR)
                        </button>

                        <button
                          onClick={() => {
                            soundEngine.playCashEarned();
                            setSaveState((prev) => ({ ...prev, cash: prev.cash + 8500 }));
                            showToast('Castle Office Trade Completed: +R 8,500!', 'green');
                          }}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                        >
                          <Laptop className="w-3.5 h-3.5" />
                          OFFICE (+R8.5k)
                        </button>

                        <button
                          onClick={() => {
                            setHouseTvOpen({ open: true, initialTab: 'movies' });
                            setSaveState((prev) => ({
                              ...prev,
                              energy: Math.min(100, prev.energy + 20),
                            }));
                            showToast('Watching movies inside your Private Castle Cinema!', 'gold');
                          }}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-purple-300 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                        >
                          <Film className="w-3.5 h-3.5" />
                          CINEMA
                        </button>

                        <button
                          onClick={() => engineRef.current?.toggleCastleFloor()}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 border border-amber-500/50 text-amber-200 text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
                        >
                          {hud.insideHouse.castleFloor === 2 ? 'GO DOWNSTAIRS' : 'GO UPSTAIRS'}
                        </button>
                      </>
                    )}

                    <button
                      onClick={handleManualSaveGame}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-900/70 border border-emerald-500/50 text-emerald-200 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                    >
                      <Save className="w-3.5 h-3.5" />
                      SAVE
                    </button>
                  </div>
                )}

                {/* Nearby World POI */}
                {hud.nearbyPoi && !hud.nearbyHouseDoor && !hud.nearbyShowroomCar && (
                  <button
                    onClick={() => handleInteractPoi(hud.nearbyPoi!)}
                    className="px-4 py-2 rounded-xl bg-[#0f131b]/95 border border-amber-500/70 hover:bg-slate-800 text-white text-xs font-semibold shadow-lg cursor-pointer whitespace-nowrap"
                  >
                    Press E · {hud.nearbyPoi.label}
                  </button>
                )}

                {hud.nearbyPoi?.type === 'hotel' && hud.nearbyPoi.refId && (
                  <button
                    onClick={() =>
                      handleCheckInHotelRoom(
                        hud.nearbyPoi!.refId!,
                        timeOfDay === 'night' ? 'day' : 'night'
                      )
                    }
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-500 hover:bg-purple-400 text-white text-xs font-bold shadow-lg cursor-pointer whitespace-nowrap"
                  >
                    <BedDouble className="w-3.5 h-3.5" />
                    Sleep 10s in Hotel Room
                  </button>
                )}

                {(hud.nearbyPoi?.type === 'food' ||
                  hud.nearbyPoi?.type === 'mall' ||
                  hud.nearbyPoi?.refId === 'spaza_shop' ||
                  hud.nearbyPoi?.refId === 'shisanyama') && (
                  <button
                    onClick={() => setActiveTab('life')}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold shadow-lg cursor-pointer whitespace-nowrap"
                  >
                    <Utensils className="w-3.5 h-3.5" />
                    Eat Food
                  </button>
                )}
              </div>
            )}

            {/* Bottom dock removed for clean GTA San Andreas-style viewport — menus live in top MENU button */}

            {/* GTA V-Style 3-Protagonist Character Switch Wheel */}
            <CharacterSwitchWheel
              open={switchWheelOpen}
              onToggleOpen={() => setSwitchWheelOpen((o) => !o)}
              onClose={() => setSwitchWheelOpen(false)}
              activeId={saveState.activeProtagonistId || 'legend'}
              protagonistStates={saveState.protagonistStates || buildDefaultProtagonistStates()}
              isSwitching={isSwitchingChar}
              onSelectProtagonist={handleSwitchProtagonist}
              isShortLandscape={viewportInfo.isShortLandscape}
            />

            {/* GTA V-Style Drive-By Quick Button inside Vehicle */}
            {hud.inVehicleId && saveState.equippedWeaponId && hud.weapon?.canDriveBy && (
              <div className="fixed right-3 top-28 z-30 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setWeaponWheelOpen((o) => !o)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0f131b]/92 border border-slate-700 text-slate-200 text-[10px] font-mono-num font-bold shadow-lg cursor-pointer"
                >
                  {hud.weapon.mag}/{hud.weapon.reserve}
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    engineRef.current?.setFireHeld(true);
                  }}
                  onPointerUp={() => engineRef.current?.setFireHeld(false)}
                  onPointerLeave={() => engineRef.current?.setFireHeld(false)}
                  onPointerCancel={() => engineRef.current?.setFireHeld(false)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-extrabold shadow-lg touch-none select-none cursor-pointer"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  DRIVE-BY
                </button>
              </div>
            )}

            {/* GTA V-Style Dynamic Center Crosshair & Sniper Scope */}
            {!activeTab && !weaponWheelOpen && !switchWheelOpen && (
              <WeaponCrosshair weapon={hud.weapon} inVehicle={Boolean(hud.inVehicleId)} />
            )}

            {/* GTA V-Style Radial Weapon Wheel (Slow-Mo) */}
            <WeaponWheel
              open={weaponWheelOpen}
              onClose={() => setWeaponWheelOpen(false)}
              ownedWeapons={saveState.ownedWeapons || []}
              equippedWeaponId={saveState.equippedWeaponId}
              ammoByWeapon={hud.weapon?.ammoByWeapon || saveState.weaponAmmo || {}}
              gunsUnlocked={Math.max(saveState.completedMissions, saveState.completedMissionIds.length) >= 25}
              missionDoneCount={Math.max(saveState.completedMissions, saveState.completedMissionIds.length)}
              cash={saveState.cash}
              onSelectWeapon={handleSelectWeapon}
              onBuyOrEquipWeapon={handleBuyOrEquipWeapon}
              onBuyAmmo={handleBuyAmmo}
            />

            {/* GTA V-Style Real Voice Acting Subtitle Bar */}
            <NpcSubtitleBar
              subtitle={npcSubtitle}
              voicesEnabled={npcVoicesEnabled}
              onToggleVoices={() => {
                setNpcVoicesEnabled((prev) => {
                  const next = !prev;
                  npcVoicePlayer.setEnabled(next);
                  radioBroadcast.setEnabled(next);
                  return next;
                });
              }}
              inVehicle={Boolean(hud.inVehicleId || hud.inJetId)}
              isShortLandscape={viewportInfo.isShortLandscape}
            />

            {/* Live In-Vehicle Radio Talk-Show & Local Limpopo Ad Strip */}
            <RadioBroadcastBar
              segment={radioSegment}
              hidden={Boolean(npcSubtitle) || !hud.inVehicleId || hud.car.radioStation === 'off'}
              isShortLandscape={viewportInfo.isShortLandscape}
              onSkip={() => radioBroadcast.triggerBreak('music')}
            />
          </>
        )}

        {/* 10-Second Real-Life Sleep Overlay */}
        {sleepingState && (
          <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#04060c]/96 text-center p-6">
            <BedDouble className="w-12 h-12 text-amber-400 mb-3 animate-pulse" />
            <div className="font-display text-2xl font-extrabold text-white">
              Zzzzz... Sleeping ({sleepingState.remainingSec}s)
            </div>
            <p className="text-sm text-amber-300 mt-1 font-semibold">{sleepingState.houseName}</p>
            <p className="text-xs text-slate-400 mt-1">
              Restoring 100% Health & Energy · Advancing Day/Night (Day {saveState.castleMonthDay}
              /30)
            </p>
            <div className="w-64 h-2.5 rounded-full bg-slate-800 mt-4 overflow-hidden border border-slate-700">
              <div
                className="h-full bg-amber-400 transition-all duration-1000"
                style={{ width: `${((10 - sleepingState.remainingSec) / 10) * 100}%` }}
              />
            </div>
            {activeHouseObj && saveState.castleRented && (
              <p className="text-[11px] text-sky-300 mt-3">
                Castle Monthly Rent (R 6,000) bills on Day 30
              </p>
            )}
          </div>
        )}

        {/* Interactive Feature Drawers / Modals (Also accessible from Start Menu Settings!) */}
        <FeatureModals
          activeTab={activeTab}
          onClose={() => setActiveTab(null)}
          saveState={saveState}
          playerX={hud.playerX}
          playerZ={hud.playerZ}
          playerRotY={hud.playerRotY}
          fleetPositions={fleetPositions}
          waypoint={mapWaypoint}
          onSetWaypoint={setMapWaypoint}
          nearbyDealershipId={hud.nearbyDealershipId || null}
          nearbyAirportId={hud.nearbyAirportId}
          timeOfDay={timeOfDay}
          demandPhase={demandPhase}
          activeMission={activeMission}
          activeRadioStation={hud.car.radioStation}
          radioSegment={radioSegment}
          onTriggerRadioBreak={(kind) => {
            if (!hud.inVehicleId && hud.car.radioStation !== 'off') {
              radioBroadcast.setState(hud.car.radioStation, true);
            }
            radioBroadcast.triggerBreak(kind);
          }}
          carHealth={hud.car.health}
          gameMode={gameMode}
          roomName={roomName}
          onlineConnected={onlineConnected}
          remotePlayers={remotePlayersList}
          chatMessages={chatMessages}
          onFastTravel={(x, z, label) => {
            engineRef.current?.teleportTo(x, z, true);
            showToast(`Arrived at ${label}`, 'info');
          }}
          onUpdateAppearance={handleUpdateAppearance}
          onBuyOrEquipOutfit={handleBuyOrEquipOutfit}
          onBuyOrSelectVehicle={handleBuyOrSelectVehicle}
          onSellVehicle={handleSellVehicle}
          onTestDriveVehicle={handleTestDriveVehicle}
          onSetVehicleColor={handleSetVehicleColor}
          onUpgradeVehicle={handleUpgradeVehicle}
          onRepairVehicle={handleRepairVehicle}
          onSummonVehicle={() => {
            const col = saveState.vehicleColors[saveState.activeVehicleId] || '#f8fafc';
            engineRef.current?.setActiveVehicle(saveState.activeVehicleId, col, true);
            showToast('Vehicle delivered nearby', 'gold');
          }}
          onBuyOrSelectHouse={handleBuyOrSelectHouse}
          onBuyCastleForever={handleBuyCastleForever}
          onRentCastleMonthly={handleRentCastleMonthly}
          onLeaveCastleRental={handleLeaveCastleRental}
          onSellCastle={handleSellCastle}
          onSetCastleWallColor={handleSetCastleWallColor}
          onBuyOrSpawnJet={handleBuyOrSpawnJet}
          onBuyTvShopItem={handleBuyTvShopItem}
          onEatFood={handleEatFood}
          onSleepAtHome={(wakeTarget) => handleSleepAtHome(wakeTarget)}
          onCheckInHotelRoom={handleCheckInHotelRoom}
          onOrderRoomService={handleOrderRoomService}
          onFreshenUpHotel={handleFreshenUpHotel}
          onSwitchTab={setActiveTab}
          onBuyOrUpgradeBusiness={handleBuyOrUpgradeBusiness}
          onBuyFleetTaxi={handleBuyFleetTaxi}
          onHireNpcDriver={handleHireNpcDriver}
          onAssignFleetTaxi={handleAssignFleetTaxi}
          onStartJob={handleStartJob}
          onCancelJob={handleCancelJob}
          onRestartJob={handleRestartJob}
          onOpenCareersModal={() => setCareersModal({ open: true, tab: 'careers' })}
          onOpenFamilyModal={() => setFamilyModal({ open: true, initialTab: 'romance', focusedNpcId: null })}
          onPerformLifestyleActivity={handlePerformLifestyleActivity}
          onSelectRadio={handleSelectRadio}
          onBankTransfer={handleBankTransfer}
          onCallFriend={handleCallFriend}
          onBuyOrEquipWeapon={handleBuyOrEquipWeapon}
          onBuyAmmo={handleBuyAmmo}
          onJoinOnlineRoom={(roomId) => handleJoinOnline(saveState.playerName, roomId)}
          onSwitchOffline={() => handleStartOffline(saveState.playerName)}
          onSendChat={(text) => mpClientRef.current?.sendChat(text)}
          onUpdateCameraSettings={handleUpdateCameraSettings}
          onRecenterCamera={handleRecenterCamera}
          onUpdateSettings={handleUpdateSettings}
          onManualSaveGame={handleManualSaveGame}
          onQuitToMenu={() => {
            setActiveTab(null);
            setGameMode('menu');
          }}
        />
        {houseTvOpen.open && (
          <HouseTvModal
            houseName={hud.insideHouse?.houseName || activeHouseObj?.name || 'Living Room'}
            totalCash={saveState.cash}
            initialTab={houseTvOpen.initialTab}
            onBuyTvShopItem={handleBuyTvShopItem}
            onWatchChillReward={(channelName) => {
              soundEngine.playEat();
              setSaveState((prev) => ({
                ...prev,
                energy: Math.min(100, prev.energy + 10),
              }));
              showToast(`Relaxing to ${channelName} (+10% Energy)`, 'green');
            }}
            onWatchAdReward={(brandName, amount) => {
              soundEngine.playCashEarned();
              setSaveState((prev) => ({
                ...prev,
                cash: prev.cash + amount,
              }));
              showToast(`Watched ${brandName} TV Ad — Sponsor Bonus +${formatRands(amount)}!`, 'gold');
            }}
            onSitOnCouch={() => {
              engineRef.current?.setPlayerPose('sit');
              showToast('Sitting comfortably on the living room sofa!', 'info');
            }}
            onClose={() => setHouseTvOpen({ open: false, initialTab: 'all' })}
          />
        )}
        {houseKitchenOpen && (
          <HouseKitchenModal
            houseName={hud.insideHouse?.houseName || activeHouseObj?.name || 'Home Kitchen'}
            hunger={saveState.hunger}
            health={saveState.health}
            energy={saveState.energy}
            onStartCookingPose={() => {
              engineRef.current?.setPlayerPose('cook');
              showToast('Cooking fresh meal on the kitchen stove...', 'gold');
            }}
            onFinishDish={(dish) => {
              soundEngine.playEat();
              engineRef.current?.setPlayerPose('stand');
              setSaveState((prev) => ({
                ...prev,
                hunger: Math.min(100, prev.hunger + dish.hunger),
                health: Math.min(100, prev.health + dish.health),
                energy: Math.min(100, prev.energy + dish.energy),
                strength: dish.strength ? prev.strength + dish.strength : prev.strength,
              }));
              showToast(
                `${dish.mode === 'cook' ? 'Cooked & Ate' : 'Ate'} ${dish.name}! (+${dish.hunger}% Hunger, +${dish.health}% HP)`,
                'green'
              );
            }}
            onClose={() => {
              engineRef.current?.setPlayerPose('stand');
              setHouseKitchenOpen(false);
            }}
          />
        )}
        <FamilyRelationshipModal
          open={familyModal.open}
          onClose={() => setFamilyModal((prev) => ({ ...prev, open: false }))}
          activeProtagonistId={saveState.activeProtagonistId || 'legend'}
          cash={saveState.cash}
          familyLife={familyLife}
          activeDate={activeDate}
          focusedNpcId={familyModal.focusedNpcId}
          initialTab={familyModal.initialTab}
          onSelectPartner={handleSelectPartner}
          onRomanceAction={handleRomanceAction}
          onStartDate={handleStartDate}
          onFastTravelSpot={(x, z, label) => {
            engineRef.current?.teleportTo(x, z, true);
            showToast(`Arrived at ${label}`, 'info');
          }}
          onToggleCarryChild={handleToggleCarryChild}
          onChildCareAction={handleChildCareAction}
          onAddChild={handleAddChild}
        />
        <CareersAndMoneyModal
          open={careersModal.open}
          initialTab={careersModal.tab}
          saveState={saveState}
          netWorth={netWorth}
          totalPassivePerMin={totalPassivePerMin}
          policeDutyActive={Boolean(policeDuty?.active)}
          taxiShiftActive={Boolean(taxiShift?.active)}
          activeFieldJobId={fieldShift?.jobId || null}
          policeDuty={policeDuty}
          onClose={() => setCareersModal((prev) => ({ ...prev, open: false }))}
          onApplyForJob={handleApplyForJob}
          onStartCareerShift={handleStartCareerShift}
          onWarpToCareer={handleWarpToCareer}
          onBankTransfer={handleBankTransfer}
          onSavingsTransfer={handleSavingsTransfer}
          onPayBill={handlePayBill}
        />
        <InteractiveShiftOverlay
          shiftKind={interactiveShift}
          careerProgress={
            (interactiveShift &&
              (saveState.careerStats?.[interactiveShift] ||
                buildDefaultCareerStats()[interactiveShift])) ||
            buildDefaultCareerStats().mechanic
          }
          onCompleteShift={(jobId, grossPay, summaryLabel, bonusTips) => {
            recordCareerCompletion(jobId, grossPay, summaryLabel, bonusTips);
            setInteractiveShift(null);
          }}
          onClose={() => setInteractiveShift(null)}
        />
        <OfflineIndicator />
      </div>
    </div>
  );
}
