export type GameMode = 'menu' | 'offline' | 'online';

export type TimeOfDay = 'day' | 'sunset' | 'night';

export type WeatherType = 'clear' | 'rain' | 'storm' | 'fog';

export type RadioStationId =
  | 'off'
  | 'amapiano'
  | 'kwaito'
  | 'gqom'
  | 'hiphop'
  | 'gospel'
  | 'venda'
  | 'pedi'
  | 'tsonga';

export type HairstyleId =
  | 'fade'
  | 'braids'
  | 'afro'
  | 'locs'
  | 'bucket_hat'
  | 'cap'
  | 'short'
  | 'bald'
  | 'headwrap';

export type OutfitId =
  | 'kasi_hoodie'
  | 'jozi_tracksuit'
  | 'shisanyama_tee'
  | 'sandton_blazer'
  | 'amapiano_drip'
  | 'taxi_marshal'
  | 'venda_traditional'
  | 'pedi_traditional'
  | 'tsonga_traditional'
  | 'brand_nike'
  | 'brand_adidas'
  | 'brand_puma'
  | 'brand_lacoste'
  | 'brand_gucci'
  | 'brand_galaxyboy'
  | 'brand_barax';

export type CarBrand =
  | 'BMW'
  | 'Mercedes-Benz'
  | 'Volkswagen'
  | 'Toyota'
  | 'Audi'
  | 'Ford'
  | 'Nissan'
  | 'Hyundai'
  | 'Kia'
  | 'Mazda'
  | 'Limpopo';

export type WheelStyle = 'stock' | 'sport' | 'gold' | 'offroad';

export type GameLanguage = 'en' | 'nso' | 've' | 'ts';

export type CameraViewMode = 'outside' | 'far' | 'inside' | 'cinematic';

export type ControlMode = 'wheel' | 'arrows' | 'tilt';

export type PhoneTier = 'none' | 'lite' | 'pro' | 'vip';

export interface VehicleUpgradeState {
  engineLevel: number;
  brakeLevel: number;
  wheelStyle: WheelStyle;
}

export interface GameSettings {
  soundVolume: 'loud' | 'quiet';
  musicEnabled: boolean;
  graphicsQuality: 'low' | 'high';
  controlMode: ControlMode;
  language: GameLanguage;
}

export interface PhoneDef {
  id: PhoneTier;
  name: string;
  price: number;
  description: string;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  rewardText: string;
}

export interface PlayerAppearance {
  gender?: 'boy' | 'girl';
  heightScale?: number;
  buildScale?: number;
  skinTone: string;
  hairstyle: HairstyleId;
  hairColor: string;
  headwrapColor?: string;
  outfit: OutfitId;
  topColor: string;
  pantsColor: string;
  shoeColor: string;
  hasSunglasses: boolean;
  hasChain: boolean;
  hasBeard?: boolean;
  beardColor?: string;
  hasGoldWatch?: boolean;
  longBraids?: boolean;
  hatColor?: string;
  accentColor?: string;
  faceStyle?: 'youth' | 'boss' | 'glam';
  prop?: 'none' | 'shopping_bag' | 'phone' | 'walking_stick' | 'backpack';
  npcRole?:
    | 'taxi_marshal'
    | 'spaza_mama'
    | 'saps_police'
    | 'market_vendor'
    | 'school_kid'
    | 'gogo'
    | 'church_elder'
    | 'worker'
    | 'commuter'
    | 'celebrity';
}

export type ProtagonistId = 'legend' | 'bra_t' | 'naledi';

export interface ProtagonistRuntimeState {
  cash: number;
  x: number;
  y: number;
  z: number;
  rotY: number;
  inVehicleId: string | null;
  activeVehicleId: string;
  vehicleColor: string;
  activeHouseId: string;
  appearance: PlayerAppearance;
  ownedOutfits: OutfitId[];
  phoneTier: PhoneTier;
  lastSavedAt: number;
}

export interface ProtagonistDef {
  id: ProtagonistId;
  name: string;
  age: number;
  role: string;
  origin: string;
  district: string;
  accentHex: string;
  phoneName: string;
  phoneTagline: string;
  phoneTier: PhoneTier;
  homeHouseId: string;
  homeLabel: string;
  spawnPoint: [number, number, number];
  spawnRotY: number;
  carVehicleId: string;
  carColor: string;
  carLabel: string;
  starterCash: number;
  starterOutfits: OutfitId[];
  traits: string[];
  quote: string;
  bio: string;
  appearance: PlayerAppearance;
}

export interface VehicleDef {
  id: string;
  name: string;
  brand?: CarBrand;
  requiresBrandPass?: boolean;
  nickname: string;
  category:
    | 'taxi'
    | 'hatchback'
    | 'suv'
    | 'classic'
    | 'bakkie'
    | 'supercar'
    | 'gt'
    | 'luxury'
    | 'police'
    | 'emergency'
    | 'bus'
    | 'truck'
    | 'bike'
    | 'tractor';
  price: number;
  maxSpeed: number; // m/s
  acceleration: number;
  handling: number;
  seats: number;
  defaultColor: string;
  description: string;
}

export interface ClothingItem {
  id: OutfitId;
  name: string;
  brand?: string;
  requiresBrandPass?: boolean;
  price: number;
  description: string;
  defaultTop: string;
  defaultPants: string;
}

export interface FoodItem {
  id: string;
  name: string;
  venue: string;
  price: number;
  hungerRestore: number;
  energyRestore: number;
  healthRestore?: number;
  description: string;
}

export type HouseFixtureType =
  | 'bed'
  | 'couch'
  | 'tv'
  | 'kitchen'
  | 'bathroom'
  | 'wardrobe'
  | 'gym'
  | 'cinema'
  | 'office'
  | 'pool'
  | 'football'
  | 'helipad'
  | 'jet_pad';

export type NpcRelationship = 'family' | 'best_friend' | 'partner' | 'stranger';

export interface HouseDef {
  id: string;
  placeId: string;
  placeName: string;
  placeType: 'village' | 'town';
  name: string;
  district: string;
  price: number;
  rentPricePerMonth?: number;
  position: [number, number, number];
  spawnPoint: [number, number, number];
  interiorPoint?: [number, number, number];
  footprint: { hw: number; hd: number; h: number; dhw: number; wall: string; roof: string };
  garageBonusSlots: number;
  description: string;
  style: 'shack' | 'rdp' | 'double' | 'villa' | 'mansion' | 'farm' | 'lodge';
}

export interface JetDef {
  id: string;
  name: string;
  price: number;
  seats: number;
  maxSpeed: number;
  color: string;
  accentColor: string;
  hasTv: boolean;
  hasBed: boolean;
  hasKitchen: boolean;
  hasShower: boolean;
  goldSeats: boolean;
  description: string;
}

export interface AirportDef {
  id: string;
  name: string;
  district: string;
  position: [number, number, number];
  runwayPos: [number, number, number];
  jetSpawnPoint: [number, number, number];
  hasDealership: boolean;
  description: string;
}

export interface TvShopItem {
  id: string;
  name: string;
  category: 'item' | 'money_pack' | 'upgrade';
  price: number;
  payoutBonus?: number;
  energyRestore?: number;
  hungerRestore?: number;
  strengthGain?: number;
  description: string;
}

export interface NpcHouseDef {
  id: string;
  ownerNpcId: string;
  ownerName: string;
  ownerRole: string;
  relationship: NpcRelationship;
  houseName: string;
  district: string;
  position: [number, number, number];
  doorPoint: [number, number, number];
  footprint: { hw: number; hd: number; h: number; dhw: number; wall: string; roof: string };
}

export interface DealershipDef {
  id: string;
  name: string;
  district: string;
  specialty: string;
  salesmanName: string;
  position: [number, number, number];
  entrancePoint: [number, number, number];
  footprint: { hw: number; hd: number; h: number; dhw: number; accent: string };
  vehicleIds: string[];
}

export interface HotelRoomDef {
  id: string;
  hotelName: string;
  roomName: string;
  district: string;
  pricePerNight: number;
  roomServiceCost: number;
  energyRestore: number;
  hungerRestore: number;
  position: [number, number, number];
  spawnPoint: [number, number, number];
  amenities: string[];
  description: string;
}

export interface BusinessDef {
  id: string;
  name: string;
  district: string;
  price: number;
  incomePerMinute: number;
  position: [number, number, number];
  description: string;
  category: 'retail' | 'food' | 'fashion' | 'transport' | 'farm' | 'mine' | 'tourism';
}

export interface WeaponDef {
  id: string;
  name: string;
  category: 'pistol' | 'smg' | 'shotgun' | 'rifle' | 'sniper';
  price: number;
  damage: number;
  fireRateMs: number;
  unlockMissionCount: number;
  description: string;
  magSize: number;
  reserveDefault: number;
  ammoPackSize: number;
  ammoPackPrice: number;
  reloadMs: number;
  range: number;
  pellets: number;
  spread: number;
  automatic: boolean;
  recoil: number;
  driveByAllowed?: boolean;
  scoped?: boolean;
}

export interface WeaponHudState {
  equippedId: string | null;
  mag: number;
  magSize: number;
  reserve: number;
  reloading: boolean;
  reloadProgress: number;
  isAiming: boolean;
  isScoped: boolean;
  crosshairSpread: number;
  targetLocked: boolean;
  hitMarker: 'none' | 'normal' | 'headshot' | 'kill';
  ammoByWeapon: Record<string, { mag: number; reserve: number }>;
  canDriveBy: boolean;
}

export type JobCategory = 'taxi' | 'delivery' | 'police' | 'racing' | 'business' | 'adventure';

export type JobType = string;

export interface JobDef {
  id: JobType;
  number: number;
  category: JobCategory;
  title: string;
  district: string;
  payout: number;
  isBigMission?: boolean;
  protagonistId?: ProtagonistId;
  requiresVehicle?: boolean;
  recommendedVehicle?: string;
  description: string;
  checkpoints: Array<{
    x: number;
    z: number;
    label: string;
  }>;
}

export interface ActiveMission {
  jobId: JobType;
  title: string;
  checkpointIndex: number;
  checkpoints: Array<{ x: number; z: number; label: string }>;
  payout: number;
  isBigMission?: boolean;
  startedAt: number;
  timeLimitSec?: number;
}

export interface BuildingCollider {
  id: string;
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
}

export interface WorldPoi {
  id: string;
  label: string;
  subtitle: string;
  type:
    | 'mall'
    | 'dealership'
    | 'realestate'
    | 'business'
    | 'job_rank'
    | 'house'
    | 'garage'
    | 'food'
    | 'hotel'
    | 'airport'
    | 'jet_dealership'
    | 'mechanic_bay'
    | 'supermarket';
  x: number;
  z: number;
  radius: number;
  district: string;
  refId?: string;
}

export interface FleetTaxiModelDef {
  id: string;
  name: string;
  price: number;
  capacity: number;
  fareMultiplier: number;
  speedMultiplier: number;
  description: string;
}

export interface NpcDriverDef {
  id: string;
  name: string;
  nickname: string;
  hireCost: number;
  skillRating: number; // 1 - 5
  speedBonus: number; // e.g. 1.15
  demandBonus: number; // e.g. 0.2 = +20% passengers
  revenueCut: number; // e.g. 0.18 = 18% driver wage cut
  bio: string;
}

export interface TaxiRouteDef {
  id: string;
  name: string;
  originName: string;
  destName: string;
  baseFarePerPassenger: number;
  distanceKm: number;
  peakTime: 'day' | 'sunset' | 'night';
  waypoints: Array<{ x: number; z: number }>;
  description: string;
}

export interface FleetTaxiUnit {
  id: string;
  modelId: string;
  plate: string;
  color: string;
  driverId: string | null;
  routeId: string | null;
  active: boolean;
  totalEarned: number;
  tripsCompleted: number;
}

export interface CharacterPresetDef {
  id: string;
  title: string;
  origin: string;
  gender: 'boy' | 'girl';
  tagline: string;
  starterOutfit: OutfitId;
  appearance: PlayerAppearance;
}

export type RelationshipStage = 'stranger' | 'friend' | 'crush' | 'dating' | 'engaged' | 'married';

export interface NpcBond {
  npcId: string;
  name: string;
  role: string;
  district: string;
  gender: 'boy' | 'girl';
  affection: number; // 0..100
  romance: number; // 0..100
  stage: RelationshipStage;
  datesCompleted: number;
  lastInteractionAt: number;
  spot?: [number, number, number];
}

export type ChildAgeGroup = 'baby' | 'toddler' | 'kid';

export interface FamilyChild {
  id: string;
  name: string;
  ageGroup: ChildAgeGroup;
  gender: 'boy' | 'girl';
  parentProtagonistId: ProtagonistId;
  skinTone: string;
  outfitColor: string;
  hunger: number; // 0..100
  happiness: number; // 0..100
  diaperNeed: number; // 0..100 (higher = needs diaper change)
  energy: number; // 0..100
}

export interface FamilyDateSession {
  partnerId: string;
  partnerName: string;
  venueName: string;
  score: number;
  remainingSec: number;
}

export interface FamilyPregnancyState {
  motherName: string;
  partnerId: string;
  remainingSec: number;
  totalSec: number;
}

export interface FamilyLifeState {
  bonds: Record<string, NpcBond>;
  partnersByProtagonist: Record<ProtagonistId, string | null>;
  children: FamilyChild[];
  carryingChildId: string | null;
  datesCompletedTotal: number;
  marriagesCount: number;
  pregnancy?: FamilyPregnancyState | null;
}

export type PlaygroundFixtureType = 'swing' | 'slide' | 'slip_slide' | 'playmat' | 'patio_table';

export type CareerJobId =
  | 'taxi'
  | 'police'
  | 'doctor'
  | 'nurse'
  | 'teacher'
  | 'mechanic'
  | 'construction'
  | 'delivery'
  | 'truck'
  | 'bus'
  | 'supermarket'
  | 'security'
  | 'restaurant'
  | 'farmer'
  | 'realestate'
  | 'business_owner';

export interface CareerProgress {
  rank: number;
  rankTitle: string;
  xp: number;
  shiftsCompleted: number;
  totalEarned: number;
  hired?: boolean;
}

export interface MoneyLedgerEntry {
  id: string;
  label: string;
  amount: number;
  source: 'career' | 'mission' | 'business' | 'bank' | 'purchase' | 'bills' | 'other';
  at: number;
}

export interface LivingBillsState {
  rent: number;
  utilities: number;
  groceries: number;
  lastBilledAt: number;
}

export interface FieldShiftState {
  jobId: 'delivery' | 'truck' | 'bus';
  active: boolean;
  remainingSec: number;
  stopLabel: string;
  targetX: number;
  targetZ: number;
  stopsCompleted: number;
  earnedThisShift: number;
}

export interface PoliceDutyState {
  active: boolean;
  remainingSec: number;
  dispatchLabel: string;
  dispatchX: number;
  dispatchZ: number;
  incidentType: 'speeder' | 'disturbance' | 'robbery';
  stopsCompleted: number;
  earnedThisShift: number;
}

export interface TaxiShiftState {
  active: boolean;
  remainingSec: number;
  phase: 'pickup' | 'dropoff';
  passengerName: string;
  pickupLabel: string;
  dropoffLabel: string;
  pickupX: number;
  pickupZ: number;
  dropoffX: number;
  dropoffZ: number;
  happiness: number; // 0..100
  fareMeter: number;
  earnedThisShift: number;
  tripsCompleted: number;
}

export interface SaveState {
  playerName: string;
  characterId: string;
  characterLocked: boolean;
  cash: number;
  bank: number;
  savingsAccount?: number;
  billsDue?: LivingBillsState;
  xp: number;
  level: number;
  health: number;
  wantedStars: number;
  carHealth: number;
  phoneTier: PhoneTier;
  lastSavedAt: number;
  appearance: PlayerAppearance;
  ownedOutfits: OutfitId[];
  ownedVehicles: string[];
  vehicleColors: Record<string, string>;
  vehicleUpgrades: Record<string, VehicleUpgradeState>;
  activeVehicleId: string;
  ownedHouses: string[];
  activeHouseId: string;
  castleRented: boolean;
  castleMonthDay: number;
  castleWallColor: string;
  ownedJets: string[];
  activeJetId: string | null;
  brandsUnlocked: boolean;
  strength: number;
  ownedBusinesses: string[];
  businessLevels: Record<string, number>;
  hiredDrivers: string[];
  fleetTaxis: FleetTaxiUnit[];
  completedMissions: number;
  completedMissionIds: string[];
  ownedWeapons: string[];
  equippedWeaponId: string | null;
  weaponAmmo?: Record<string, { mag: number; reserve: number }>;
  npcFriends: string[];
  unlockedAchievements: string[];
  radioStation: RadioStationId;
  hunger: number;
  energy: number;
  cameraSensitivity: number;
  cameraInvertY: boolean;
  cameraAutoCenter: boolean;
  cameraDistance: number;
  activeProtagonistId: ProtagonistId;
  protagonistStates: Record<ProtagonistId, ProtagonistRuntimeState>;
  familyLife?: FamilyLifeState;
  careerStats?: Record<CareerJobId, CareerProgress>;
  moneyLedger?: MoneyLedgerEntry[];
  settings: GameSettings;
}

export interface RemotePlayerState {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  speed: number;
  inVehicleId: string | null;
  vehicleColor?: string;
  appearance: PlayerAppearance;
  netWorth: number;
  isMoving: boolean;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
  isSystem?: boolean;
}

export interface RoomSummary {
  id: string;
  name: string;
  playerCount: number;
  maxPlayers: number;
}

export interface CarFunctionsState {
  engineOn: boolean;
  headlightMode: 'auto' | 'off' | 'low' | 'high';
  headlightsActive: boolean;
  leftSignal: boolean;
  rightSignal: boolean;
  hazards: boolean;
  wipersOn: boolean;
  doorsOpen: boolean;
  locked: boolean;
  gear: 'P' | 'R' | 'N' | 'D';
  gearNumber: number;
  gearLabel: string;
  rpm: number;
  fuel: number;
  boost: number;
  boosting: boolean;
  handbrake: boolean;
  health: number;
  radioStation: RadioStationId;
}

export type JetSeatView = 'outside' | 'cabin' | 'cockpit';

export interface HudSnapshot {
  district: string;
  speedKmh: number;
  inVehicleId: string | null;
  cameraMode: CameraViewMode;
  nearbyPoi: WorldPoi | null;
  nearbyVehiclePrompt: string | null;
  nearbyNpc?: { id: string; name: string; district: string } | null;
  nearbyChild?: {
    id: string;
    name: string;
    ageGroup: ChildAgeGroup;
    diaperNeed: number;
  } | null;
  nearbyPlaygroundFixture?: PlaygroundFixtureType | null;
  combatNpc?: {
    id: string;
    name: string;
    hp: number;
    maxHp: number;
    fightingBack: boolean;
  } | null;
  copsNearby?: boolean;
  nearbyHouseDoor?: {
    houseId: string;
    houseName: string;
    isPlayerHouse: boolean;
    isOpen: boolean;
    ownerName?: string;
    ownerRelationship?: NpcRelationship;
    knockPending?: boolean;
  } | null;
  insideHouse?: {
    houseId: string;
    houseName: string;
    isPlayerHouse: boolean;
    nearbyFixture: HouseFixtureType | null;
    castleFloor?: 1 | 2;
  } | null;
  nearbyDealershipId?: string | null;
  nearbyShowroomCar?: {
    dealershipId: string;
    salesmanName: string;
    vehicleId: string;
  } | null;
  testDriveVehicleId?: string | null;
  testDriveRemainingSec?: number;
  inJetId: string | null;
  jetSeatView: JetSeatView;
  jetAutopilotDest: string | null;
  jetAltitude: number;
  nearbyJetPrompt: string | null;
  nearbyAirportId: string | null;
  nearbyJetDealership: boolean;
  playerX: number;
  playerZ: number;
  playerRotY: number;
  worldHour: number;
  timeOfDay: TimeOfDay;
  weather: WeatherType;
  weatherIntensity: number;
  car: CarFunctionsState;
  weapon?: WeaponHudState;
  nearestSignal?: { state: 'green' | 'amber' | 'red'; dist: number } | null;
}

