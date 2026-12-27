import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { soundEngine } from './audio';
import {
  AIRPORT_CATALOG,
  buildDefaultFamilyLife,
  HOUSE_CATALOG,
  JET_CATALOG,
  PROTAGONISTS,
  ROMANCE_CONTACTS,
  TAXI_ROUTES,
  VEHICLE_CATALOG,
  WEAPON_CATALOG,
} from './catalog';
import {
  buildCharacterGroup,
  buildFamilyChildRig,
  buildPrivateJetGroup,
  buildSouthAfricanWorld,
  buildVehicleGroup,
  CharacterRig,
  FamilyChildRig,
  HouseDoorHandle,
  PrivateJetHandle,
  VehicleRig,
  WorldHandles,
} from './models';
import { createSignTexture } from './textures';
import { createWorldTextures, WorldTextures } from './textures';
import {
  ActiveMission,
  CameraViewMode,
  FamilyChild,
  FleetTaxiUnit,
  HouseFixtureType,
  HudSnapshot,
  JetSeatView,
  OutfitId,
  PlayerAppearance,
  PlaygroundFixtureType,
  ProtagonistId,
  RadioStationId,
  RemotePlayerState,
  TimeOfDay,
  VehicleUpgradeState,
  WeaponDef,
  WeaponHudState,
  WeatherType,
  WorldPoi,
} from './types';
import {
  buildActingStyle,
  getNpcVoiceProfile,
  getRoommateLine,
  NpcSpeechCategory,
  NpcSpeechEvent,
  NpcVoiceProfile,
  pickNpcDialogueLine,
} from './npcVoices';
import {
  BUILDING_COLLIDERS,
  getDistrictName,
  groundHeightAt,
  ROAD_GRID_X,
  ROAD_GRID_Z,
  TRAFFIC_SIGNAL_INTERSECTIONS,
  TRAFFIC_SPAWN_PRESETS,
  WORLD_BOUND,
  WORLD_POIS,
} from './worldData';

// Pre-allocated math objects for zero GC inside render loop
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _vec3D = new THREE.Vector3();
const _vec3E = new THREE.Vector3();
const _vec3Cam = new THREE.Vector3();
const _vec3Look = new THREE.Vector3();
const _frustum = new THREE.Frustum();
const _projScreenMat = new THREE.Matrix4();
const _cullSphere = new THREE.Sphere();
const _npcDamageAccum = new Map<PedestrianNpc, { dmg: number; headshot: boolean }>();

// Pre-allocated Day/Sunset/Night atmosphere palette colors (GTA V Golden-Hour filmic balance)
const _colDayFog = new THREE.Color('#9ecbe6');
const _colSunsetFog = new THREE.Color('#d4895f');
const _colNightFog = new THREE.Color('#09101d');

const _colDayTop = new THREE.Color('#1d56a8');
const _colSunsetTop = new THREE.Color('#1a355c');
const _colNightTop = new THREE.Color('#040710');

const _colDayHorizon = new THREE.Color('#cce9fa');
const _colSunsetHorizon = new THREE.Color('#f59a47');
const _colNightHorizon = new THREE.Color('#15244a');

const _colDaySunDisc = new THREE.Color('#fffef0');
const _colSunsetSunDisc = new THREE.Color('#ffe082');
const _colNightSunDisc = new THREE.Color('#d8e2f0');

const _colDaySun = new THREE.Color('#fff6e0');
const _colSunsetSun = new THREE.Color('#ffb566');
const _colNightSun = new THREE.Color('#9dc7f8');

const _colDayHemiSky = new THREE.Color('#d4edff');
const _colSunsetHemiSky = new THREE.Color('#ffd3a1');
const _colNightHemiSky = new THREE.Color('#1e3a5f');

const _colDayHemiGnd = new THREE.Color('#646a55');
const _colSunsetHemiGnd = new THREE.Color('#3b2f28');
const _colNightHemiGnd = new THREE.Color('#0e1526');

const _colRainFog = new THREE.Color('#475569');
const _colRainNightFog = new THREE.Color('#0a101d');
const _colRainTop = new THREE.Color('#1e293b');
const _colRainHorizon = new THREE.Color('#64748b');

const _colStormFog = new THREE.Color('#1e293b');
const _colStormNightFog = new THREE.Color('#030712');
const _colStormTop = new THREE.Color('#0f172a');
const _colStormHorizon = new THREE.Color('#334155');

const _colFogFog = new THREE.Color('#cbd5e1');
const _colFogNightFog = new THREE.Color('#1e293b');
const _colFogTop = new THREE.Color('#94a3b8');
const _colFogHorizon = new THREE.Color('#e2e8f0');
const _colTempWeather = new THREE.Color();

function blend3Colors(
  out: THREE.Color,
  c1: THREE.Color,
  w1: number,
  c2: THREE.Color,
  w2: number,
  c3: THREE.Color,
  w3: number
) {
  out.setRGB(
    c1.r * w1 + c2.r * w2 + c3.r * w3,
    c1.g * w1 + c2.g * w2 + c3.g * w3,
    c1.b * w1 + c2.b * w2 + c3.b * w3
  );
}

interface TrafficAgent {
  rig: VehicleRig;
  x: number;
  z: number;
  rotY: number;
  baseSpeed: number;
  speed: number;
  fromCol: number;
  fromRow: number;
  toCol: number;
  toRow: number;
  nextCol: number;
  nextRow: number;
  destCol: number;
  destRow: number;
  turnIntent: 'straight' | 'left' | 'right';
  isPolice?: boolean;
}

const CinematicGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uBoost: { value: 0.0 },
    uSpeedBlur: { value: 0.0 },
    uDof: { value: 0.14 },
    uVignette: { value: 0.19 },
    uSaturation: { value: 1.09 },
    uContrast: { value: 1.055 },
    uWarmth: { value: 0.45 },
    uSharpness: { value: 0.34 },
    uResolution: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uBoost;
    uniform float uSpeedBlur;
    uniform float uDof;
    uniform float uVignette;
    uniform float uSaturation;
    uniform float uContrast;
    uniform float uWarmth;
    uniform float uSharpness;
    uniform vec2 uResolution;
    varying vec2 vUv;
    void main() {
      vec2 centered = vUv - 0.5;
      float distSq = dot(centered, centered);
      float ca = (uBoost * 0.004 + uSpeedBlur * 0.0022) * distSq;
      vec2 offset = centered * ca;
      float r = texture2D(tDiffuse, vUv + offset).r;
      vec4 base = texture2D(tDiffuse, vUv);
      float b = texture2D(tDiffuse, vUv - offset).b;
      vec3 col = vec3(r, base.g, b);

      // Subtle 4-tap unsharp clarity pass for ultra-detailed asphalt, brick & vehicle seams
      vec3 nL = texture2D(tDiffuse, vUv + vec2(-uResolution.x, 0.0)).rgb;
      vec3 nR = texture2D(tDiffuse, vUv + vec2(uResolution.x, 0.0)).rgb;
      vec3 nU = texture2D(tDiffuse, vUv + vec2(0.0, uResolution.y)).rgb;
      vec3 nD = texture2D(tDiffuse, vUv + vec2(0.0, -uResolution.y)).rgb;
      vec3 blur = (nL + nR + nU + nD) * 0.25;
      col = max(vec3(0.0), col + (col - blur) * uSharpness);

      // Fast directional radial speed motion blur when driving fast or boosting
      if (uSpeedBlur > 0.01) {
        vec2 blurDir = centered * (uSpeedBlur * 0.012 * smoothstep(0.015, 0.28, distSq));
        vec3 mb = col * 0.34;
        mb += texture2D(tDiffuse, vUv - blurDir * 0.7).rgb * 0.22;
        mb += texture2D(tDiffuse, vUv - blurDir * 1.4).rgb * 0.18;
        mb += texture2D(tDiffuse, vUv - blurDir * 2.2).rgb * 0.14;
        mb += texture2D(tDiffuse, vUv - blurDir * 3.0).rgb * 0.12;
        col = mb;
      }

      // Subtle cinematic depth-of-field softening on far upper horizon & frame edges (subject stays razor-sharp)
      if (uDof > 0.01) {
        float horizonMask = smoothstep(0.58, 0.94, vUv.y);
        float edgeMask = smoothstep(0.14, 0.42, distSq);
        float dofAmt = clamp(max(horizonMask * 0.65, edgeMask * 0.55) * uDof, 0.0, 0.55);
        vec2 dStep = uResolution * 2.6;
        vec3 dofCol = (
          texture2D(tDiffuse, vUv + vec2(-dStep.x, -dStep.y)).rgb +
          texture2D(tDiffuse, vUv + vec2(dStep.x, -dStep.y)).rgb +
          texture2D(tDiffuse, vUv + vec2(-dStep.x, dStep.y)).rgb +
          texture2D(tDiffuse, vUv + vec2(dStep.x, dStep.y)).rgb
        ) * 0.25;
        col = mix(col, dofCol, dofAmt);
      }

      // Natural GTA V-inspired split-toning (cool slate shadows, golden sunlit highlights)
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float shadowMask = clamp(1.0 - luma * 1.9, 0.0, 1.0);
      float highlightMask = clamp((luma - 0.42) * 1.7, 0.0, 1.0);
      col += vec3(-0.012, 0.002, 0.022) * shadowMask * (0.4 + 0.6 * (1.0 - uWarmth));
      col += vec3(0.032, 0.016, -0.014) * highlightMask * uWarmth;

      // Balanced vibrance & filmic contrast
      col = mix(vec3(luma), col, uSaturation);
      col = max(vec3(0.0), (col - 0.5) * uContrast + 0.5);

      // Clean radial cinematic vignette
      float vig = 1.0 - distSq * uVignette;
      col *= clamp(vig, 0.78, 1.0);
      gl_FragColor = vec4(col, base.a);
    }
  `,
};

interface PedestrianNpc {
  id: string;
  name: string;
  npcRole?: PlayerAppearance['npcRole'];
  rig: CharacterRig;
  axis: 'x' | 'z';
  sidewalkCoord: number;
  groundY: number;
  posAlong: number;
  dir: 1 | -1;
  minBound: number;
  maxBound: number;
  speed: number;
  phase: number;
  greetWaveTimer: number;
  hp: number;
  maxHp: number;
  fightingBack: boolean;
  attackCooldown: number;
  hitFlashTimer: number;
  koRemaining: number;
  swingAnimTimer: number;
  activity: 'walk' | 'phone' | 'wait_taxi' | 'shop_browse' | 'chat';
  hasBag?: boolean;
  voiceProfile: NpcVoiceProfile;
  lastSpokeAt: number;
  lastShoutAt: number;
  talkAnimTimer: number;
  roommateId?: ProtagonistId;
  isRomanceNpc?: boolean;
  romanceReactTimer?: number;
  romanceReactKind?: 'flirt' | 'kiss' | 'propose' | 'cheers';
  aiState: 'idle' | 'patrol' | 'alert' | 'react';
  aiStateTimer: number;
  pauseTimer: number;
  alertCooldown: number;
  targetRotY: number;
  alertSprite?: THREE.Sprite;
}

interface FamilyChildActor {
  data: FamilyChild;
  rig: FamilyChildRig;
  basePos: [number, number, number];
  phase: number;
  homeRadius: number;
  lastMoodKey: string;
  activeAnimTimer: number;
  activeAnimKind: 'airplane' | 'care' | 'feed' | 'swing' | 'slide' | 'slip_slide' | null;
}

interface FleetSimTaxi {
  unitId: string;
  rig: VehicleRig;
  waypoints: Array<{ x: number; z: number }>;
  wpIndex: number;
  x: number;
  z: number;
  rotY: number;
  speed: number;
}

interface RemoteActor {
  state: RemotePlayerState;
  targetX: number;
  targetZ: number;
  targetRotY: number;
  charRig: CharacterRig;
  vehRig: VehicleRig | null;
  vehId: string | null;
  vehColor: string | null;
  appearanceKey: string;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onCheckpointReached: (mission: ActiveMission) => void;
  onInteractPoi: (poi: WorldPoi) => void;
  onInteractHouseFixture?: (fixture: HouseFixtureType, houseId: string, houseName: string) => void;
  onLocalMoveBroadcast: (payload: {
    x: number;
    y: number;
    z: number;
    rotY: number;
    speed: number;
    inVehicleId: string | null;
    vehicleColor?: string;
    isMoving: boolean;
  }) => void;
  onRemoteLabelsUpdate: (
    labels: Array<{ id: string; name: string; x: number; y: number; inVehicle: boolean }>
  ) => void;
  onFleetTaxiPositions?: (positions: Array<{ id: string; x: number; z: number; plate: string }>) => void;
  onHornTriggered?: () => void;
  onNpcTalk?: (npc: NpcSpeechEvent) => void;
  onHouseDoorFeedback?: (msg: string) => void;
  onBuyOrRentCastlePrompt?: () => void;
  onCarHealthChange?: (health: number) => void;
  onTestDriveEnd?: () => void;
  onContextLostChange?: (lost: boolean) => void;
  onPlayerCombatHit?: (damage: number, attackerName: string) => void;
  onFightResult?: (msg: string, npcName: string) => void;
  onWantedTriggered?: (minStars: number, reason: string) => void;
  onAmmoChange?: (weaponId: string, mag: number, reserve: number) => void;
  onFpsUpdate?: (fps: number) => void;
}

export class GameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private gradePass: ShaderPass | null = null;
  private fxaaPass: ShaderPass | null = null;
  private textures: WorldTextures;
  private worldHandles: WorldHandles;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private headlightSpot: THREE.SpotLight;
  private fog: THREE.FogExp2;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();

  // Player state (starts in Tibane Village facing the -Z road)
  private playerPos = new THREE.Vector3(-155, 0, 108);
  private playerRotY = Math.PI;
  private moveHeading = Math.PI;
  private playerVel = 0;
  private currentSteer = 0;
  private currentPitch = 0;
  private currentRoll = 0;
  private isMoving = false;
  private walkPhase = 0;
  private animClock = 0;
  private jumpOffsetY = 0;
  private jumpVelY = 0;
  private isGrounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private squashY = 1.0;
  private leanPitch = 0;
  private leanRoll = 0;
  private wasSprinting = false;
  private playerHitFlashTimer = 0;
  private playerRecoilTimer = 0;
  private alertSpriteTex: THREE.CanvasTexture | null = null;
  private alertSpriteMat: THREE.SpriteMaterial | null = null;
  private canSprint = true;
  private punchAnimTimer = 0;
  private punchComboSide: 0 | 1 = 0;
  private lastPunchAt = 0;
  private playerStrengthBonus = 0;
  private activeProtagonistId: ProtagonistId = 'legend';
  private lastAmbientVoiceAt = 0;
  private lastHornShoutAt = 0;
  private lastGunShoutAt = 0;

  // Player & Vehicle Rigs
  private playerRig: CharacterRig;
  private activeVehicleId: string;
  private activeVehicleColor: string;
  private parkedVehicleRig: VehicleRig;
  private parkedVehiclePos = new THREE.Vector3(-146, 0, 105);
  private parkedVehicleRotY = -Math.PI / 2;
  private inVehicle = false;

  // Input & GTA 360 Camera
  private keys = new Set<string>();
  private touchControls = { forward: 0, turn: 0 };
  private walkJoystick = { x: 0, y: 0 };
  private touchSprintActive = false;
  private camYaw = Math.PI;
  private targetCamYaw = Math.PI;
  private camPitch = 0.13;
  private targetCamPitch = 0.13;
  private camRadius = 4.4;
  private camYawVel = 0;
  private camPitchVel = 0;
  private cameraSensitivity = 1.0;
  private cameraInvertY = false;
  private cameraAutoCenter = true;
  private cameraDistanceScale = 1.0;
  private cameraPointerId: number | null = null;
  private activeTouchPointers = new Map<number, { x: number; y: number }>();
  private lastPinchDist: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private lastSwipeTimestamp = 0;

  // Dynamic Weather System
  private targetWeather: WeatherType = 'clear';
  private currentWeather: WeatherType = 'clear';
  private rainFactor = 0;
  private stormFactor = 0;
  private fogFactor = 0;
  private weatherCycleTimer = 0;
  private nextWeatherChangeSec = 85;
  private lightningFlash = 0;
  private lightningCooldown = 12;
  private rainLines!: THREE.LineSegments;
  private rainMat!: THREE.LineBasicMaterial;
  private rainOffsets!: Float32Array;
  private rainVelocities!: Float32Array;
  private readonly rainCount = 850;

  // Complete Car Functions & Car Sim Gearbox/Radio State
  private carEngineOn = true;
  private carHeadlightMode: 'auto' | 'off' | 'low' | 'high' = 'auto';
  private carLeftSignal = false;
  private carRightSignal = false;
  private carHazards = false;
  private carWipersManual: boolean | null = null;
  private carDoorsOpen = false;
  private carLocked = false;
  private carHandbrake = false;
  private carFuel = 100;
  private carBoost = 100;
  private carBoosting = false;
  private touchBoostActive = false;
  private touchGasActive = false;
  private touchBrakeActive = false;
  private touchSteerValue = 0;
  private selectedGear: 'D' | 'N' | 'P' | 'R' = 'P';
  private carGear: 'P' | 'R' | 'N' | 'D' = 'P';
  private carGearNumber = 0;
  private carGearLabel = 'P';
  private carRpm = 0;
  private radioStation: RadioStationId = 'amapiano';
  private blinkerTimer = 0;
  private blinkerOn = false;
  private lockFlashTimer = 0;
  private wiperPhase = 0;
  private doorOpenAngle = 0;

  // World actors & Two-Phase Traffic Signal State
  private ambientCars: TrafficAgent[] = [];
  private signalizedNodes = new Set<string>(
    TRAFFIC_SIGNAL_INTERSECTIONS.map(([sx, sz]) => {
      const col = ROAD_GRID_X.indexOf(sx as (typeof ROAD_GRID_X)[number]);
      const row = ROAD_GRID_Z.indexOf(sz as (typeof ROAD_GRID_Z)[number]);
      return `${col},${row}`;
    })
  );
  private ewLightState: 'green' | 'amber' | 'red' = 'green';
  private nsLightState: 'green' | 'amber' | 'red' = 'red';
  private pedestrians: PedestrianNpc[] = [];
  private fleetSimTaxis: FleetSimTaxi[] = [];
  private remoteActors = new Map<string, RemoteActor>();
  private activeMission: ActiveMission | null = null;
  private careerMarker: {
    kind: 'taxi_pickup' | 'taxi_dropoff' | 'police_dispatch';
    x: number;
    z: number;
  } | null = null;
  private careerBeaconGroup: THREE.Group | null = null;
  private careerRingMesh: THREE.Mesh | null = null;
  private careerBeamMat: THREE.MeshBasicMaterial | null = null;
  private careerPassengerRig: CharacterRig | null = null;
  private careerSuitcaseGroup: THREE.Group | null = null;
  private equippedWeaponId: string | null = null;
  private equippedWeaponDef: WeaponDef | null = null;
  private weaponMesh: THREE.Group | null = null;
  private muzzlePointLocal = new THREE.Vector3(0, -0.5, 0.35);
  private muzzleFlashMesh: THREE.Mesh | null = null;
  private muzzleLight: THREE.PointLight | null = null;
  private muzzleFlashTimer = 0;
  private tracerPool: Array<{ mesh: THREE.Mesh; life: number; maxLife: number }> = [];
  private tracerCursor = 0;
  private lastShotAt = 0;
  private weaponAmmo: Record<string, { mag: number; reserve: number }> = {};
  private cachedAmmoSnapshot: Record<string, { mag: number; reserve: number }> = {};
  private ammoSnapshotDirty = true;
  private isAiming = false;
  private rightMouseAiming = false;
  private fireHeld = false;
  private leftMouseFireHeld = false;
  private leftPointerDownPos: { x: number; y: number; at: number } | null = null;
  private reloadingUntil = 0;
  private reloadStartedAt = 0;
  private reloadDurationMs = 0;
  private reloadWeaponId: string | null = null;
  private crosshairSpread = 0;
  private targetLocked = false;
  private lastLockCheckAt = 0;
  private hitMarkerType: 'none' | 'normal' | 'headshot' | 'kill' = 'none';
  private hitMarkerTimer = 0;
  private weaponRecoilPitch = 0;
  private weaponWheelSlowMo = false;
  private lastHudEmit = 0;
  private lastNetEmit = 0;
  private lastFleetEmit = 0;
  private fleetPositionsBuf: Array<{ id: string; x: number; z: number; plate: string }> = [];
  private remoteLabelsBuf: Array<{ id: string; name: string; x: number; y: number; inVehicle: boolean }> = [];
  private lastRemoteLabelsNonEmpty = false;
  private lastTrafficPhaseIdx = -1;
  private lastTickMs = 0;
  private fpsFrameCount = 0;
  private fpsLastSampleAt = 0;
  private worldHour = 17.05;
  private currentTimeOfDay: TimeOfDay = 'sunset';
  private paused = false;
  private orientationTimer: number | null = null;
  private orientationSettleTimer: number | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private displayRotated = false;

  // Wave A + Wave B Interactive State
  private cameraMode: CameraViewMode = 'outside';
  private switchTransition: {
    active: boolean;
    elapsed: number;
    duration: number;
    startCamPos: THREE.Vector3;
    startLookPos: THREE.Vector3;
    fromX: number;
    fromZ: number;
    toX: number;
    toZ: number;
    midpointFired: boolean;
    onMidpoint: () => void;
    onComplete?: () => void;
  } | null = null;
  private playerPose:
    | 'stand'
    | 'sleep'
    | 'sit'
    | 'workout'
    | 'dance'
    | 'swim'
    | 'cook'
    | 'propose'
    | 'kiss'
    | 'flirt'
    | 'airplane'
    | 'care'
    | 'slip_slide'
    | 'swing' = 'stand';
  private familyAnimTimer = 0;
  private carryingChildId: string | null = null;
  private familyChildActors: FamilyChildActor[] = [];
  private wheeliePitch = 0;
  private doorAutoCloseTimer = 0;
  private driverDoorOnlyOpen = false;
  private driverDoorOpenAngle = 0;
  private carTransition: {
    mode: 'enter' | 'exit';
    phase: 'walk' | 'door' | 'slide' | 'close';
    timer: number;
    duration: number;
    startX: number;
    startZ: number;
    doorX: number;
    doorZ: number;
    seatWorldX: number;
    seatWorldY: number;
    seatWorldZ: number;
    startRotY: number;
    walkPhase: number;
    isCycle: boolean;
  } | null = null;
  private swimmingSplashAccum = 0;
  private wantedVisualActive = false;
  private movementSpeedScale = 1.0;
  private carHealth = 100;
  private vehicleUpgrades: VehicleUpgradeState = { engineLevel: 1, brakeLevel: 1, wheelStyle: 'stock' };
  private ownedHouseIds = new Set<string>(['tibane_house']);
  private castleRented = false;
  private castleFloor: 1 | 2 = 1;
  private pendingKnockHouseId: string | null = null;
  private knockTimeoutId: number | null = null;
  private testDriveSavedVehicle: { id: string; color: string; x: number; z: number; rotY: number } | null = null;
  private testDriveRemainingSec = 0;
  private graphicsQuality: 'low' | 'high' = 'high';
  private isLowEndDevice = false;
  private adaptiveResScale = 1.0;
  private lowFpsStreak = 0;
  private highFpsStreak = 0;
  private readonly fixedStep = 1 / 60;
  private physicsAccumulator = 0;

  // Private Jet State
  private jetRig: PrivateJetHandle | null = null;
  private jetId: string | null = null;
  private jetPos = new THREE.Vector3(-136, 0, -145);
  private jetRotY = Math.PI / 2;
  private jetPitch = 0;
  private jetRoll = 0;
  private jetVel = 0;
  private inJet = false;
  private jetSeatView: JetSeatView = 'outside';
  private jetAutopilot: { x: number; z: number; label: string } | null = null;

  // Zero-GC Pooled Particle System (Exhaust, Boost Flames, Drift Smoke, Off-road Red Dust, Fountain Mist)
  private readonly particleCapacity = 180;
  private activeParticleCount = 0;
  private particlePoints!: THREE.Points;
  private particlePositions!: Float32Array;
  private particleColors!: Float32Array;
  private particleVel!: Float32Array;
  private particleLife!: Float32Array;
  private particleMaxLife!: Float32Array;
  private particleCursor = 0;
  private particleEmitAccum = 0;
  private cameraShake = 0;

  // Castle Kickable Football Velocity
  private footballVel = new THREE.Vector3(0, 0, 0);

  constructor(
    container: HTMLElement,
    appearance: PlayerAppearance,
    vehicleId: string,
    vehicleColor: string,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.activeVehicleId = vehicleId;
    this.activeVehicleColor = vehicleColor;

    // Software WebGL detection
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const cores = navigator.hardwareConcurrency || 0;
    const isCoarsePointer = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    this.isLowEndDevice = (cores > 0 && cores <= 4) || isCoarsePointer;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !this.isLowEndDevice,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.getTargetPixelRatio());
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.scene = new THREE.Scene();

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.25, 1400);

    // 3-Point Outdoor Lighting Rig (Sky Hemisphere + Shadow Key Sun + Cool Sky Rim Fill)
    this.hemiLight = new THREE.HemisphereLight(0xffe4b5, 0x3b4252, 0.78);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.05);
    this.sunLight.position.set(110, 140, 80);
    this.sunLight.castShadow = !this.isSoftwareGl;
    const shadowRes = this.isLowEndDevice ? 512 : 1024;
    this.sunLight.shadow.mapSize.width = shadowRes;
    this.sunLight.shadow.mapSize.height = shadowRes;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 280;
    const d = this.isLowEndDevice ? 45 : 55;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00035;
    this.sunLight.shadow.normalBias = 0.024;
    this.sunLight.shadow.radius = this.isLowEndDevice ? 1.0 : 1.5;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.42);
    this.rimLight.position.set(-90, 75, -90);
    this.scene.add(this.rimLight);

    // Real Vehicle Headlight SpotLight (no shadow map to preserve shadow budget)
    this.headlightSpot = new THREE.SpotLight(0xfff7d6, 0, 55, Math.PI / 5, 0.55, 1.4);
    this.scene.add(this.headlightSpot);
    this.scene.add(this.headlightSpot.target);

    // Procedural Textures & World
    this.fog = new THREE.FogExp2('#c96b43', 0.0026);
    this.scene.fog = this.fog;
    this.textures = createWorldTextures(this.renderer);
    this.worldHandles = buildSouthAfricanWorld(this.scene, this.textures);
    this.initRainSystem();
    this.initParticlePool();
    this.initAlertSpriteMaterial();
    this.setWorldHour(17.05);

    // Player Character
    this.playerRig = buildCharacterGroup(appearance, this.textures.contactShadow, this.textures);
    this.playerRig.group.position.copy(this.playerPos);
    this.scene.add(this.playerRig.group);

    // Player Owned Vehicle
    const vehDef = VEHICLE_CATALOG.find((v) => v.id === vehicleId) || VEHICLE_CATALOG[1] || VEHICLE_CATALOG[0];
    this.parkedVehicleRig = buildVehicleGroup(vehDef, vehicleColor, this.textures);
    this.parkedVehicleRig.group.position.copy(this.parkedVehiclePos);
    this.parkedVehicleRig.group.rotation.y = this.parkedVehicleRotY;
    this.scene.add(this.parkedVehicleRig.group);

    // Ambient Traffic, Sidewalk Pedestrians, Family Children & Career 3D Beacon
    this.spawnAmbientTraffic();
    this.spawnSidewalkPedestrians();
    this.syncFamilyLife(buildDefaultFamilyLife().children, null);
    this.initCareerBeacon();

    if (!this.isSoftwareGl && !this.isLowEndDevice) {
      this.initPostProcessing(width, height);
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleOrientationChange);
    screen.orientation?.addEventListener?.('change', this.handleOrientationChange);
    window.visualViewport?.addEventListener('resize', this.handleOrientationChange);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    this.renderer.domElement.addEventListener('wheel', this.handleWheel, { passive: true });

    this.clock.start();
    this.frameId = requestAnimationFrame(this.tick);
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLostChange?.(true);
  };

  private handleContextRestored = () => {
    this.callbacks.onContextLostChange?.(false);
  };

  private pickDestinationNode(excludeCol: number, excludeRow: number): [number, number] {
    let col = Math.floor(Math.random() * ROAD_GRID_X.length);
    let row = Math.floor(Math.random() * ROAD_GRID_Z.length);
    if (col === excludeCol && row === excludeRow) {
      col = (col + 2) % ROAD_GRID_X.length;
      row = (row + 1) % ROAD_GRID_Z.length;
    }
    return [col, row];
  }

  private pickNextRoadNode(
    curCol: number,
    curRow: number,
    prevCol: number,
    prevRow: number,
    destCol: number,
    destRow: number
  ): [number, number] {
    const candidates: Array<[number, number, number]> = [];
    const dirs: Array<[number, number]> = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (const [dc, dr] of dirs) {
      const nc = curCol + dc;
      const nr = curRow + dr;
      if (nc < 0 || nc >= ROAD_GRID_X.length || nr < 0 || nr >= ROAD_GRID_Z.length) continue;
      const isReverse = nc === prevCol && nr === prevRow;
      const manhattan = Math.abs(destCol - nc) + Math.abs(destRow - nr);
      const score = manhattan + (isReverse ? 100 : 0) + Math.random() * 0.65;
      candidates.push([nc, nr, score]);
    }
    candidates.sort((a, b) => a[2] - b[2]);
    return candidates.length > 0 ? [candidates[0][0], candidates[0][1]] : [prevCol, prevRow];
  }

  private computeTurnIntent(
    fromCol: number,
    fromRow: number,
    toCol: number,
    toRow: number,
    nextCol: number,
    nextRow: number
  ): 'straight' | 'left' | 'right' {
    const dx = Math.sign(toCol - fromCol);
    const dz = Math.sign(toRow - fromRow);
    const ndx = Math.sign(nextCol - toCol);
    const ndz = Math.sign(nextRow - toRow);
    const cross = dx * ndz - dz * ndx;
    if (cross < -0.5) return 'left';
    if (cross > 0.5) return 'right';
    return 'straight';
  }

  private spawnAmbientTraffic() {
    const fallbackDef = VEHICLE_CATALOG[0];
    const cols = ROAD_GRID_X.length;
    const rows = ROAD_GRID_Z.length;

    TRAFFIC_SPAWN_PRESETS.forEach((p, idx) => {
      const def = VEHICLE_CATALOG.find((v) => v.id === p.vehicleId) || fallbackDef;
      const rig = buildVehicleGroup(def, p.color, this.textures);

      const fromCol = idx % cols;
      const fromRow = Math.floor((idx * 3) % rows);
      const horizontal = idx % 2 === 0;
      let toCol = fromCol;
      let toRow = fromRow;
      if (horizontal) {
        toCol = fromCol < cols - 1 ? fromCol + 1 : fromCol - 1;
      } else {
        toRow = fromRow < rows - 1 ? fromRow + 1 : fromRow - 1;
      }

      const [destCol, destRow] = this.pickDestinationNode(toCol, toRow);
      const [nextCol, nextRow] = this.pickNextRoadNode(toCol, toRow, fromCol, fromRow, destCol, destRow);

      const x1 = ROAD_GRID_X[fromCol];
      const z1 = ROAD_GRID_Z[fromRow];
      const x2 = ROAD_GRID_X[toCol];
      const z2 = ROAD_GRID_Z[toRow];
      const segDx = Math.sign(x2 - x1);
      const segDz = Math.sign(z2 - z1);

      const t = 0.28 + ((idx * 0.17) % 0.45);
      // Keep-left South African lane offset: (segDz, -segDx) * 3.8
      const startX = THREE.MathUtils.lerp(x1, x2, t) + segDz * 3.8;
      const startZ = THREE.MathUtils.lerp(z1, z2, t) - segDx * 3.8;
      const rotY = Math.atan2(segDx, segDz);

      rig.group.position.set(startX, 0, startZ);
      rig.group.rotation.y = rotY;
      this.scene.add(rig.group);

      this.ambientCars.push({
        rig,
        x: startX,
        z: startZ,
        rotY,
        baseSpeed: p.speed,
        speed: p.speed * 0.6,
        fromCol,
        fromRow,
        toCol,
        toRow,
        nextCol,
        nextRow,
        destCol,
        destRow,
        turnIntent: this.computeTurnIntent(fromCol, fromRow, toCol, toRow, nextCol, nextRow),
        isPolice: p.vehicleId === 'bmw_police',
      });
    });
  }

  private initPostProcessing(width: number, height: number) {
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
    }
    const pr = this.renderer.getPixelRatio();
    const composer = new EffectComposer(this.renderer);
    composer.setPixelRatio(pr);
    composer.setSize(width, height);

    const renderPass = new RenderPass(this.scene, this.camera);
    composer.addPass(renderPass);

    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.22,
      0.42,
      0.92
    );
    composer.addPass(bloomPass);
    this.bloomPass = bloomPass;

    const gradePass = new ShaderPass(CinematicGradeShader);
    gradePass.uniforms['uResolution'].value.set(1 / (width * pr), 1 / (height * pr));
    composer.addPass(gradePass);
    this.gradePass = gradePass;

    const outputPass = new OutputPass();
    composer.addPass(outputPass);

    const fxaaPass = new ShaderPass(FXAAShader);
    fxaaPass.material.uniforms['resolution'].value.set(1 / (width * pr), 1 / (height * pr));
    composer.addPass(fxaaPass);
    this.fxaaPass = fxaaPass;

    this.composer = composer;
  }

  private initParticlePool() {
    const n = this.particleCapacity;
    this.particlePositions = new Float32Array(n * 3);
    this.particleColors = new Float32Array(n * 3);
    this.particleVel = new Float32Array(n * 3);
    this.particleLife = new Float32Array(n);
    this.particleMaxLife = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      this.particlePositions[i * 3 + 1] = -999;
      this.particleLife[i] = 0;
      this.particleMaxLife[i] = 1;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.particleColors, 3));
    const mat = new THREE.PointsMaterial({
      size: 1.05,
      map: this.textures.particleSoft,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.particlePoints = new THREE.Points(geo, mat);
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);
  }

  private getTargetPixelRatio(): number {
    if (this.isSoftwareGl || this.graphicsQuality === 'low') {
      return 1;
    }
    const baseCap = this.isLowEndDevice ? 1.0 : 1.5;
    const rawPr = window.devicePixelRatio || 1;
    return Math.max(0.75, Math.min(rawPr, baseCap) * this.adaptiveResScale);
  }

  private getMaxActiveParticles(): number {
    return this.isSoftwareGl || this.graphicsQuality === 'low' || this.isLowEndDevice ? 55 : 140;
  }

  private spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    r: number,
    g: number,
    b: number,
    maxLife: number
  ) {
    const dx = x - this.playerPos.x;
    const dz = z - this.playerPos.z;
    const maxDistSq = this.isLowEndDevice || this.graphicsQuality === 'low' ? 65 * 65 : 115 * 115;
    if (dx * dx + dz * dz > maxDistSq) return;

    const maxActive = this.getMaxActiveParticles();
    if (this.activeParticleCount >= maxActive) return;

    let i = -1;
    for (let probe = 0; probe < this.particleCapacity; probe++) {
      const idx = (this.particleCursor + probe) % this.particleCapacity;
      if (this.particleLife[idx] <= 0) {
        i = idx;
        this.particleCursor = (idx + 1) % this.particleCapacity;
        break;
      }
    }
    if (i === -1) return;

    this.activeParticleCount++;
    const idx3 = i * 3;
    this.particlePositions[idx3] = x;
    this.particlePositions[idx3 + 1] = y;
    this.particlePositions[idx3 + 2] = z;
    this.particleVel[idx3] = vx;
    this.particleVel[idx3 + 1] = vy;
    this.particleVel[idx3 + 2] = vz;
    this.particleColors[idx3] = r;
    this.particleColors[idx3 + 1] = g;
    this.particleColors[idx3 + 2] = b;
    this.particleLife[i] = maxLife;
    this.particleMaxLife[i] = maxLife;
  }

  private updateParticles(dt: number) {
    // Mall Plaza Fountain continuous mist when player is nearby and under particle budget
    if (
      this.activeParticleCount < this.getMaxActiveParticles() &&
      Math.hypot(this.playerPos.x + 28, this.playerPos.z + 34) < (this.isLowEndDevice || this.graphicsQuality === 'low' ? 55 : 85) &&
      Math.random() < (this.isLowEndDevice || this.graphicsQuality === 'low' ? 0.25 : 0.45)
    ) {
      const ang = Math.random() * Math.PI * 2;
      this.spawnParticle(
        -28 + Math.cos(ang) * 0.4,
        2.45,
        -34 + Math.sin(ang) * 0.4,
        Math.cos(ang) * 0.9,
        2.1 + Math.random() * 0.8,
        Math.sin(ang) * 0.9,
        0.72,
        0.92,
        1.0,
        0.85
      );
    }

    let anyChanged = false;
    for (let i = 0; i < this.particleCapacity; i++) {
      if (this.particleLife[i] <= 0) continue;
      anyChanged = true;
      this.particleLife[i] -= dt;
      const idx3 = i * 3;
      if (this.particleLife[i] <= 0) {
        this.particleLife[i] = 0;
        this.particlePositions[idx3 + 1] = -999;
        this.activeParticleCount = Math.max(0, this.activeParticleCount - 1);
        continue;
      }
      this.particlePositions[idx3] += this.particleVel[idx3] * dt;
      this.particlePositions[idx3 + 1] += this.particleVel[idx3 + 1] * dt;
      this.particlePositions[idx3 + 2] += this.particleVel[idx3 + 2] * dt;
      this.particleVel[idx3] *= Math.exp(-1.8 * dt);
      this.particleVel[idx3 + 2] *= Math.exp(-1.8 * dt);
      this.particleVel[idx3 + 1] += 0.35 * dt;
      const fade = Math.max(0, this.particleLife[i] / this.particleMaxLife[i]);
      this.particleColors[idx3] *= 0.96 + fade * 0.04;
      this.particleColors[idx3 + 1] *= 0.96 + fade * 0.04;
      this.particleColors[idx3 + 2] *= 0.96 + fade * 0.04;
    }
    if (anyChanged) {
      (this.particlePoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (this.particlePoints.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  private spawnSidewalkPedestrians() {
    const npcConfigs: Array<{
      name: string;
      skin: string;
      hair: PlayerAppearance['hairstyle'];
      hairColor?: string;
      headwrapColor?: string;
      outfit: OutfitId;
      npcRole?: PlayerAppearance['npcRole'];
      gender: 'boy' | 'girl';
      heightScale: number;
      buildScale: number;
      top: string;
      pants: string;
      shoe: string;
      prop?: PlayerAppearance['prop'];
      activity: PedestrianNpc['activity'];
      axis: 'x' | 'z';
      coord: number;
      groundY: number;
      dir: 1 | -1;
      start: number;
      min: number;
      max: number;
    }> = [
      // === TIBANE VILLAGE & TAXI RANK (Capricorn District) ===
      { name: 'Bra Parks', skin: '#4A2C1D', hair: 'cap', outfit: 'taxi_marshal', npcRole: 'taxi_marshal', gender: 'boy', heightScale: 1.14, buildScale: 1.08, top: '#1e3a8a', pants: '#111827', shoe: '#0f172a', activity: 'wait_taxi', axis: 'x', coord: 103.5, groundY: 0, dir: 1, start: -135, min: -170, max: -30 },
      { name: 'Mama Zanele', skin: '#6B3E26', hair: 'headwrap', headwrapColor: '#ea580c', outfit: 'shisanyama_tee', npcRole: 'spaza_mama', gender: 'girl', heightScale: 1.06, buildScale: 1.16, top: '#db2777', pants: '#15803d', shoe: '#78350f', prop: 'shopping_bag', activity: 'shop_browse', axis: 'x', coord: 87.5, groundY: 0, dir: -1, start: -80, min: -170, max: -25 },
      { name: 'Gogo Mavis', skin: '#3B2114', hair: 'headwrap', hairColor: '#cbd5e1', headwrapColor: '#6d28d9', outfit: 'pedi_traditional', npcRole: 'gogo', gender: 'girl', heightScale: 0.96, buildScale: 1.12, top: '#5b21b6', pants: '#312e81', shoe: '#27272a', prop: 'walking_stick', activity: 'walk', axis: 'x', coord: 46, groundY: 0, dir: 1, start: -138, min: -165, max: -45 },
      { name: 'Young Kabelo', skin: '#4A2C1D', hair: 'short', outfit: 'sandton_blazer', npcRole: 'school_kid', gender: 'boy', heightScale: 0.80, buildScale: 0.92, top: '#475569', pants: '#334155', shoe: '#09090b', activity: 'walk', axis: 'z', coord: -91.5, groundY: 0, dir: 1, start: 42, min: 15, max: 145 },
      { name: 'Sis Beauty', skin: '#6B3E26', hair: 'bucket_hat', outfit: 'shisanyama_tee', npcRole: 'market_vendor', gender: 'girl', heightScale: 1.08, buildScale: 1.10, top: '#ea580c', pants: '#1d4ed8', shoe: '#f8fafc', prop: 'shopping_bag', activity: 'chat', axis: 'z', coord: -108.5, groundY: 0, dir: -1, start: 112, min: 18, max: 165 },
      { name: 'Bra Sipho', skin: '#8D5524', hair: 'bald', outfit: 'taxi_marshal', npcRole: 'taxi_marshal', gender: 'boy', heightScale: 1.16, buildScale: 1.15, top: '#0f172a', pants: '#1e293b', shoe: '#451a03', prop: 'phone', activity: 'wait_taxi', axis: 'z', coord: -108.5, groundY: 0, dir: 1, start: 26, min: -60, max: 140 },
      { name: 'Mama Nomsa', skin: '#5C3317', hair: 'braids', outfit: 'pedi_traditional', npcRole: 'church_elder', gender: 'girl', heightScale: 1.05, buildScale: 1.14, top: '#fef3c7', pants: '#7e22ce', shoe: '#f8fafc', prop: 'shopping_bag', activity: 'walk', axis: 'x', coord: 46, groundY: 0, dir: -1, start: -72, min: -165, max: -40 },
      { name: 'Lethabo', skin: '#6B3E26', hair: 'afro', outfit: 'jozi_tracksuit', npcRole: 'commuter', gender: 'girl', heightScale: 1.04, buildScale: 0.94, top: '#0284c7', pants: '#0f172a', shoe: '#f8fafc', prop: 'phone', activity: 'wait_taxi', axis: 'x', coord: 103.5, groundY: 0, dir: -1, start: -98, min: -170, max: -30 },

      // === SESHEGO TOWNSHIP ===
      { name: 'Uncle Hendrik', skin: '#E5BFA0', hair: 'short', hairColor: '#94a3b8', outfit: 'shisanyama_tee', npcRole: 'worker', gender: 'boy', heightScale: 1.15, buildScale: 1.12, top: '#374151', pants: '#1f2937', shoe: '#422006', activity: 'walk', axis: 'x', coord: 87.5, groundY: 0, dir: 1, start: -58, min: -160, max: -25 },
      { name: 'Tshidi', skin: '#B87A4B', hair: 'locs', outfit: 'amapiano_drip', npcRole: 'commuter', gender: 'girl', heightScale: 1.08, buildScale: 0.96, top: '#e11d48', pants: '#1e293b', shoe: '#f8fafc', prop: 'phone', activity: 'phone', axis: 'x', coord: 103.5, groundY: 0, dir: -1, start: -52, min: -170, max: -20 },
      { name: 'Const. Dlamini', skin: '#4A2C1D', hair: 'cap', outfit: 'sandton_blazer', npcRole: 'saps_police', gender: 'boy', heightScale: 1.17, buildScale: 1.06, top: '#1e3a8a', pants: '#0f172a', shoe: '#09090b', activity: 'walk', axis: 'x', coord: 11.4, groundY: 0.14, dir: 1, start: -120, min: -170, max: 170 },
      { name: 'Auntie Fatima', skin: '#C68E63', hair: 'headwrap', headwrapColor: '#0f766e', outfit: 'sandton_blazer', npcRole: 'church_elder', gender: 'girl', heightScale: 1.03, buildScale: 1.08, top: '#115e59', pants: '#1e293b', shoe: '#18181b', prop: 'shopping_bag', activity: 'shop_browse', axis: 'x', coord: -11.4, groundY: 0.14, dir: -1, start: -40, min: -170, max: 170 },

      // === POLOKWANE CAPITAL & R71 BOULEVARD ===
      { name: 'Rorisang', skin: '#8D5524', hair: 'braids', outfit: 'brand_nike', npcRole: 'commuter', gender: 'girl', heightScale: 1.07, buildScale: 0.92, top: '#b91c1c', pants: '#18181b', shoe: '#ef4444', prop: 'phone', activity: 'phone', axis: 'x', coord: 11.4, groundY: 0.14, dir: -1, start: 55, min: -170, max: 170 },
      { name: 'Darren Petersen', skin: '#C99870', hair: 'fade', outfit: 'jozi_tracksuit', npcRole: 'commuter', gender: 'boy', heightScale: 1.13, buildScale: 1.04, top: '#065f46', pants: '#0f172a', shoe: '#f8fafc', prop: 'backpack', activity: 'walk', axis: 'x', coord: -11.4, groundY: 0.14, dir: 1, start: 95, min: -170, max: 170 },
      { name: 'Rajesh Patel', skin: '#C48A5E', hair: 'bald', outfit: 'sandton_blazer', npcRole: 'church_elder', gender: 'boy', heightScale: 1.11, buildScale: 1.09, top: '#334155', pants: '#1e293b', shoe: '#451a03', prop: 'phone', activity: 'chat', axis: 'z', coord: 11.4, groundY: 0.14, dir: 1, start: -75, min: -165, max: 165 },
      { name: 'Johan van der Merwe', skin: '#F0D5BC', hair: 'short', hairColor: '#78350f', outfit: 'sandton_blazer', npcRole: 'commuter', gender: 'boy', heightScale: 1.19, buildScale: 1.10, top: '#1e40af', pants: '#78716c', shoe: '#451a03', activity: 'walk', axis: 'z', coord: -11.4, groundY: 0.14, dir: -1, start: 25, min: -165, max: 165 },
      { name: 'Junior Mokoena', skin: '#6B3E26', hair: 'fade', outfit: 'sandton_blazer', npcRole: 'school_kid', gender: 'boy', heightScale: 0.82, buildScale: 0.90, top: '#475569', pants: '#334155', shoe: '#09090b', activity: 'walk', axis: 'z', coord: 11.4, groundY: 0.14, dir: -1, start: 110, min: -165, max: 165 },
      { name: 'Priya Naidoo', skin: '#B87A4B', hair: 'braids', outfit: 'amapiano_drip', npcRole: 'commuter', gender: 'girl', heightScale: 1.04, buildScale: 0.90, top: '#7c3aed', pants: '#1e1b4b', shoe: '#f8fafc', prop: 'shopping_bag', activity: 'shop_browse', axis: 'z', coord: -11.4, groundY: 0.14, dir: 1, start: -35, min: -165, max: 165 },

      // === MALL OF THE NORTH SHOPPERS (Carrying Bags, Chatting, Phones!) ===
      { name: 'Auntie Thandi', skin: '#6B3E26', hair: 'headwrap', headwrapColor: '#facc15', outfit: 'shisanyama_tee', npcRole: 'market_vendor', gender: 'girl', heightScale: 1.07, buildScale: 1.15, top: '#eab308', pants: '#1d4ed8', shoe: '#f8fafc', prop: 'shopping_bag', activity: 'shop_browse', axis: 'x', coord: -36, groundY: 0, dir: 1, start: -35, min: -65, max: 65 },
      { name: 'Annalize Botha', skin: '#EBC8B0', hair: 'short', hairColor: '#d97706', outfit: 'brand_gucci', npcRole: 'commuter', gender: 'girl', heightScale: 1.09, buildScale: 0.92, top: '#be123c', pants: '#f1f5f9', shoe: '#f8fafc', prop: 'shopping_bag', activity: 'shop_browse', axis: 'x', coord: -39, groundY: 0, dir: -1, start: 28, min: -65, max: 65 },
      { name: 'Chantel Williams', skin: '#D49E72', hair: 'locs', outfit: 'kasi_hoodie', npcRole: 'commuter', gender: 'girl', heightScale: 1.06, buildScale: 0.98, top: '#0ea5e9', pants: '#1e293b', shoe: '#f8fafc', prop: 'phone', activity: 'phone', axis: 'x', coord: -33, groundY: 0, dir: 1, start: -10, min: -55, max: 55 },
      { name: 'Tebogo', skin: '#4A2C1D', hair: 'fade', outfit: 'brand_adidas', npcRole: 'commuter', gender: 'boy', heightScale: 1.14, buildScale: 1.02, top: '#f8fafc', pants: '#18181b', shoe: '#16a34a', prop: 'shopping_bag', activity: 'chat', axis: 'z', coord: -22, groundY: 0, dir: 1, start: -38, min: -46, max: -12 },

      // === POLOKWANE HOSPITAL, SAPS POLICE STATION & CAPRICORN HIGH SCHOOL ===
      { name: 'Nurse Karabo', skin: '#5E361E', hair: 'short', outfit: 'shisanyama_tee', npcRole: 'worker', gender: 'girl', heightScale: 1.06, buildScale: 1.04, top: '#0284c7', pants: '#f8fafc', shoe: '#f8fafc', prop: 'phone', activity: 'walk', axis: 'x', coord: -48, groundY: 0, dir: 1, start: 54, min: 44, max: 88 },
      { name: 'Ouma Rosie', skin: '#CFA079', hair: 'headwrap', hairColor: '#cbd5e1', headwrapColor: '#db2777', outfit: 'pedi_traditional', npcRole: 'gogo', gender: 'girl', heightScale: 0.97, buildScale: 1.13, top: '#9d174d', pants: '#374151', shoe: '#1f2937', prop: 'walking_stick', activity: 'walk', axis: 'x', coord: -49, groundY: 0, dir: -1, start: 82, min: 44, max: 88 },
      { name: 'Sgt. Baloyi', skin: '#3B2114', hair: 'cap', outfit: 'sandton_blazer', npcRole: 'saps_police', gender: 'boy', heightScale: 1.16, buildScale: 1.12, top: '#1e3a8a', pants: '#0f172a', shoe: '#09090b', activity: 'chat', axis: 'x', coord: -41, groundY: 0, dir: 1, start: -76, min: -88, max: -48 },
      { name: 'Insp. Mokoena', skin: '#D9A77B', hair: 'short', outfit: 'sandton_blazer', npcRole: 'saps_police', gender: 'girl', heightScale: 1.08, buildScale: 0.97, top: '#1e3a8a', pants: '#0f172a', shoe: '#09090b', prop: 'phone', activity: 'walk', axis: 'x', coord: -43, groundY: 0, dir: -1, start: -58, min: -88, max: -48 },
      { name: 'Ayanda (Grade 10)', skin: '#6B3E26', hair: 'braids', outfit: 'sandton_blazer', npcRole: 'school_kid', gender: 'girl', heightScale: 0.84, buildScale: 0.91, top: '#475569', pants: '#334155', shoe: '#09090b', activity: 'walk', axis: 'x', coord: 47, groundY: 0, dir: 1, start: 138, min: 126, max: 170 },
      { name: 'Rohan Singh', skin: '#B57B52', hair: 'short', outfit: 'sandton_blazer', npcRole: 'school_kid', gender: 'boy', heightScale: 0.79, buildScale: 0.89, top: '#475569', pants: '#334155', shoe: '#09090b', activity: 'chat', axis: 'x', coord: 49, groundY: 0, dir: -1, start: 162, min: 126, max: 170 },
      { name: 'Bra Bongani', skin: '#4A2C1D', hair: 'bald', outfit: 'taxi_marshal', npcRole: 'worker', gender: 'boy', heightScale: 1.15, buildScale: 1.18, top: '#f97316', pants: '#1f2937', shoe: '#451a03', activity: 'walk', axis: 'z', coord: 114.5, groundY: 0, dir: 1, start: -70, min: -115, max: 75 },
      { name: 'Boitumelo', skin: '#8D5524', hair: 'afro', outfit: 'brand_puma', npcRole: 'commuter', gender: 'girl', heightScale: 1.07, buildScale: 0.95, top: '#059669', pants: '#1e293b', shoe: '#f8fafc', prop: 'shopping_bag', activity: 'phone', axis: 'z', coord: 95.5, groundY: 0, dir: -1, start: -25, min: -115, max: 85 },

      // === PETER MOKABA STADIUM, VHEMBE, MOPANI & WATERBERG ===
      { name: 'Coach Kgomotso', skin: '#3B2114', hair: 'bald', outfit: 'jozi_tracksuit', npcRole: 'worker', gender: 'boy', heightScale: 1.18, buildScale: 1.14, top: '#16a34a', pants: '#0f172a', shoe: '#facc15', activity: 'chat', axis: 'x', coord: 232, groundY: 0, dir: 1, start: 132, min: 120, max: 170 },
      { name: 'Thabo', skin: '#6B3E26', hair: 'locs', outfit: 'brand_galaxyboy', npcRole: 'commuter', gender: 'boy', heightScale: 1.12, buildScale: 0.99, top: '#eab308', pants: '#0f172a', shoe: '#f8fafc', prop: 'phone', activity: 'walk', axis: 'x', coord: 236, groundY: 0, dir: -1, start: 162, min: 120, max: 170 },
      { name: 'Mulalo', skin: '#4A2C1D', hair: 'braids', outfit: 'venda_traditional', npcRole: 'church_elder', gender: 'girl', heightScale: 1.08, buildScale: 1.10, top: '#7e22ce', pants: '#1e1b4b', shoe: '#f8fafc', prop: 'shopping_bag', activity: 'walk', axis: 'x', coord: -321, groundY: 0, dir: 1, start: 160, min: 130, max: 230 },
      { name: 'Tsakani', skin: '#6B3E26', hair: 'headwrap', headwrapColor: '#ec4899', outfit: 'tsonga_traditional', npcRole: 'market_vendor', gender: 'girl', heightScale: 1.05, buildScale: 1.13, top: '#0284c7', pants: '#be123c', shoe: '#451a03', prop: 'shopping_bag', activity: 'shop_browse', axis: 'x', coord: -176, groundY: 0, dir: -1, start: 245, min: 195, max: 300 },
      { name: 'Mama Khutso', skin: '#B87A4B', hair: 'locs', outfit: 'shisanyama_tee', npcRole: 'spaza_mama', gender: 'girl', heightScale: 1.09, buildScale: 1.16, top: '#d97706', pants: '#15803d', shoe: '#78350f', prop: 'shopping_bag', activity: 'wait_taxi', axis: 'x', coord: 240, groundY: 0, dir: -1, start: -230, min: -290, max: -165 },
      { name: 'Sis Matome', skin: '#4A2C1D', hair: 'bucket_hat', outfit: 'brand_lacoste', npcRole: 'market_vendor', gender: 'girl', heightScale: 1.04, buildScale: 1.03, top: '#15803d', pants: '#f8fafc', shoe: '#f8fafc', prop: 'phone', activity: 'walk', axis: 'x', coord: 194, groundY: 0, dir: 1, start: 30, min: -40, max: 130 },
      { name: 'Willem Pretorius', skin: '#F2DAC2', hair: 'bald', hairColor: '#cbd5e1', outfit: 'church_elder' as OutfitId, npcRole: 'church_elder', gender: 'boy', heightScale: 1.15, buildScale: 1.16, top: '#fef3c7', pants: '#44403c', shoe: '#451a03', prop: 'walking_stick', activity: 'walk', axis: 'z', coord: 114.5, groundY: 0, dir: -1, start: 18, min: -115, max: 85 },
      { name: 'Palesa', skin: '#7C4B2A', hair: 'afro', outfit: 'brand_barax', npcRole: 'commuter', gender: 'girl', heightScale: 1.05, buildScale: 0.91, top: '#0ea5e9', pants: '#1e293b', shoe: '#f8fafc', prop: 'phone', activity: 'phone', axis: 'z', coord: 114.5, groundY: 0, dir: 1, start: -42, min: -115, max: 85 },

      // === SOUTH AFRICA'S FAMOUS PEOPLE (Golden ★ VIP Badges Across Limpopo!) ===
      { name: 'Cassper Nyovest', skin: '#5E361E', hair: 'fade', outfit: 'brand_gucci', npcRole: 'celebrity', gender: 'boy', heightScale: 1.13, buildScale: 1.14, top: '#f8fafc', pants: '#f8fafc', shoe: '#facc15', prop: 'phone', activity: 'chat', axis: 'x', coord: -31, groundY: 0, dir: 1, start: -8, min: -42, max: 32 },
      { name: 'Black Coffee', skin: '#3B2114', hair: 'bald', outfit: 'sandton_blazer', npcRole: 'celebrity', gender: 'boy', heightScale: 1.18, buildScale: 1.02, top: '#0f172a', pants: '#0f172a', shoe: '#f8fafc', activity: 'walk', axis: 'x', coord: 11.4, groundY: 0.14, dir: -1, start: -8, min: -60, max: 60 },
      { name: 'Kabza De Small', skin: '#4A2C1D', hair: 'bucket_hat', outfit: 'amapiano_drip', npcRole: 'celebrity', gender: 'boy', heightScale: 1.11, buildScale: 1.10, top: '#f59e0b', pants: '#111827', shoe: '#f8fafc', prop: 'phone', activity: 'wait_taxi', axis: 'x', coord: -11.4, groundY: 0.14, dir: 1, start: 18, min: -55, max: 70 },
      { name: 'DJ Maphorisa', skin: '#4A2C1D', hair: 'locs', outfit: 'amapiano_drip', npcRole: 'celebrity', gender: 'boy', heightScale: 1.16, buildScale: 1.08, top: '#111827', pants: '#1e293b', shoe: '#f59e0b', prop: 'phone', activity: 'walk', axis: 'x', coord: 103.5, groundY: 0, dir: 1, start: -62, min: -120, max: -20 },
      { name: 'Master KG', skin: '#5C3317', hair: 'fade', outfit: 'jozi_tracksuit', npcRole: 'celebrity', gender: 'boy', heightScale: 1.12, buildScale: 1.02, top: '#eab308', pants: '#0f172a', shoe: '#f8fafc', activity: 'walk', axis: 'z', coord: 11.4, groundY: 0.14, dir: 1, start: -15, min: -70, max: 60 },
      { name: 'Sho Madjozi', skin: '#6B3E26', hair: 'braids', headwrapColor: '#ec4899', outfit: 'tsonga_traditional', npcRole: 'celebrity', gender: 'girl', heightScale: 1.05, buildScale: 0.96, top: '#ec4899', pants: '#22d3ee', shoe: '#facc15', prop: 'phone', activity: 'walk', axis: 'x', coord: -176, groundY: 0, dir: 1, start: 220, min: 175, max: 275 },
      { name: 'Makhadzi', skin: '#4A2C1D', hair: 'braids', outfit: 'venda_traditional', npcRole: 'celebrity', gender: 'girl', heightScale: 1.08, buildScale: 1.04, top: '#a855f7', pants: '#facc15', shoe: '#f8fafc', activity: 'chat', axis: 'x', coord: -321, groundY: 0, dir: -1, start: 185, min: 140, max: 230 },
      { name: 'Siya Kolisi', skin: '#4A2C1D', hair: 'short', outfit: 'jozi_tracksuit', npcRole: 'celebrity', gender: 'boy', heightScale: 1.22, buildScale: 1.19, top: '#15803d', pants: '#064e3b', shoe: '#facc15', activity: 'walk', axis: 'x', coord: 234, groundY: 0, dir: -1, start: 148, min: 115, max: 178 },
      { name: 'Itumeleng Khune', skin: '#6B3E26', hair: 'fade', outfit: 'jozi_tracksuit', npcRole: 'celebrity', gender: 'boy', heightScale: 1.18, buildScale: 1.10, top: '#facc15', pants: '#111827', shoe: '#f8fafc', activity: 'chat', axis: 'x', coord: 231, groundY: 0, dir: 1, start: 138, min: 115, max: 175 },
      { name: 'Trevor Noah', skin: '#C68E63', hair: 'afro', outfit: 'sandton_blazer', npcRole: 'celebrity', gender: 'boy', heightScale: 1.14, buildScale: 0.98, top: '#1e3a8a', pants: '#1f2937', shoe: '#451a03', prop: 'phone', activity: 'shop_browse', axis: 'x', coord: -35, groundY: 0, dir: -1, start: 14, min: -35, max: 45 },
      { name: 'Connie Ferguson', skin: '#B87A4B', hair: 'short', outfit: 'brand_gucci', npcRole: 'celebrity', gender: 'girl', heightScale: 1.10, buildScale: 0.95, top: '#be123c', pants: '#111827', shoe: '#facc15', prop: 'shopping_bag', activity: 'walk', axis: 'z', coord: -11.4, groundY: 0.14, dir: -1, start: -48, min: -95, max: 20 },
      { name: 'Uncle Waffles', skin: '#7C4B2A', hair: 'locs', outfit: 'amapiano_drip', npcRole: 'celebrity', gender: 'girl', heightScale: 1.07, buildScale: 0.93, top: '#f43f5e', pants: '#0f172a', shoe: '#f8fafc', prop: 'phone', activity: 'phone', axis: 'z', coord: 11.4, groundY: 0.14, dir: 1, start: 32, min: -35, max: 85 },
    ];

    npcConfigs.forEach((cfg, idx) => {
      const safeOutfit: OutfitId = (cfg.outfit as string) === 'church_elder' ? 'sandton_blazer' : cfg.outfit;
      const rig = buildCharacterGroup(
        {
          gender: cfg.gender,
          heightScale: cfg.heightScale,
          buildScale: cfg.buildScale,
          skinTone: cfg.skin,
          hairstyle: cfg.hair,
          hairColor: cfg.hairColor ?? '#111827',
          headwrapColor: cfg.headwrapColor,
          outfit: safeOutfit,
          npcRole: cfg.npcRole,
          topColor: cfg.top,
          pantsColor: cfg.pants,
          shoeColor: cfg.shoe,
          prop: cfg.prop,
          hasSunglasses:
            cfg.npcRole === 'celebrity' ||
            (idx % 4 === 0 && cfg.npcRole !== 'gogo' && cfg.npcRole !== 'school_kid'),
          hasChain:
            cfg.npcRole === 'celebrity' ||
            (idx % 7 === 0 && cfg.npcRole !== 'school_kid' && cfg.npcRole !== 'gogo'),
          hasGoldWatch: cfg.npcRole === 'celebrity',
        },
        this.textures.contactShadow,
        this.textures
      );
      const initRotY =
        cfg.axis === 'x'
          ? cfg.dir > 0
            ? Math.PI / 2
            : -Math.PI / 2
          : cfg.dir > 0
            ? 0
            : Math.PI;
      if (cfg.axis === 'x') {
        rig.group.position.set(cfg.start, cfg.groundY, cfg.coord);
        rig.group.rotation.y = initRotY;
      } else {
        rig.group.position.set(cfg.coord, cfg.groundY, cfg.start);
        rig.group.rotation.y = initRotY;
      }
      const alertSprite = this.createAlertSprite();
      if (alertSprite) {
        alertSprite.position.set(0, cfg.npcRole === 'celebrity' ? 2.48 : 2.08, 0);
        rig.group.add(alertSprite);
      }
      if (cfg.npcRole === 'celebrity') {
        const badge = this.createCelebrityBadgeSprite(cfg.name);
        if (badge) {
          badge.position.set(0, 2.28 * cfg.heightScale / 1.12, 0);
          rig.group.add(badge);
        }
      }
      this.scene.add(rig.group);
      this.pedestrians.push({
        id: `npc_${idx}`,
        name: cfg.name,
        npcRole: cfg.npcRole,
        rig,
        axis: cfg.axis,
        sidewalkCoord: cfg.coord,
        groundY: cfg.groundY,
        posAlong: cfg.start,
        dir: cfg.dir,
        minBound: cfg.min,
        maxBound: cfg.max,
        speed:
          cfg.npcRole === 'gogo'
            ? 0.85
            : cfg.activity === 'shop_browse'
              ? 1.05
              : cfg.activity === 'phone'
                ? 1.15
                : 1.45 + (idx % 4) * 0.2,
        phase: idx * 1.15,
        greetWaveTimer: 0,
        hp: 100,
        maxHp: 100,
        fightingBack: false,
        attackCooldown: 0,
        hitFlashTimer: 0,
        koRemaining: 0,
        swingAnimTimer: 0,
        activity: cfg.activity,
        hasBag: cfg.prop === 'shopping_bag',
        voiceProfile: getNpcVoiceProfile(cfg.name, cfg.gender, cfg.npcRole),
        lastSpokeAt: -30000,
        lastShoutAt: -30000,
        talkAnimTimer: 0,
        aiState: cfg.activity === 'wait_taxi' || cfg.activity === 'chat' ? 'idle' : 'patrol',
        aiStateTimer: 0,
        pauseTimer: 2.2 + (idx % 6) * 1.35,
        alertCooldown: 0,
        targetRotY: initRotY,
        alertSprite: alertSprite ?? undefined,
      });
    });

    // Spawn Legend, Bra T & Naledi as live autonomous roaming characters around Polokwane Mansion
    // (The currently controlled protagonist's clone is automatically hidden; the remaining two walk & roam live!)
    const roommateSpots: Record<
      ProtagonistId,
      {
        x: number;
        z: number;
        rotY: number;
        axis: 'x' | 'z';
        sidewalkCoord: number;
        minBound: number;
        maxBound: number;
        speed: number;
      }
    > = {
      legend: { x: 148, z: -161, rotY: Math.PI / 2, axis: 'x', sidewalkCoord: -161, minBound: 120, maxBound: 176, speed: 1.75 },
      bra_t: { x: 155, z: -168, rotY: -Math.PI / 2, axis: 'x', sidewalkCoord: -168, minBound: 116, maxBound: 178, speed: 1.65 },
      naledi: { x: 175, z: -156, rotY: 0, axis: 'z', sidewalkCoord: 175, minBound: -176, maxBound: -116, speed: 1.82 },
    };
    PROTAGONISTS.forEach((p, idx) => {
      const spot = roommateSpots[p.id];
      const rig = buildCharacterGroup(p.appearance, this.textures.contactShadow, this.textures);
      rig.group.position.set(spot.x, 0, spot.z);
      rig.group.rotation.y = spot.rotY;
      rig.group.visible = p.id !== this.activeProtagonistId;
      this.scene.add(rig.group);
      const voiceProfile: NpcVoiceProfile = {
        voice: p.id === 'naledi' ? 'Kore' : p.id === 'bra_t' ? 'Fenrir' : 'Puck',
        style:
          p.id === 'naledi'
            ? 'poised, stylish, confident 27-year-old South African businesswoman from Polokwane speaking warmly to her housemate'
            : p.id === 'bra_t'
              ? 'deep, charismatic, warm 38-year-old South African taxi boss speaking like an older brother to his housemate'
              : 'energetic, friendly 22-year-old South African hustler speaking casually to his housemate',
        playbackRate: p.id === 'naledi' ? 1.0 : p.id === 'bra_t' ? 0.95 : 1.04,
        label: 'HOUSEMATE',
        accentHex: p.accentHex,
      };
      const alertSprite = this.createAlertSprite();
      if (alertSprite) {
        alertSprite.position.set(0, 2.08, 0);
        rig.group.add(alertSprite);
      }
      this.pedestrians.push({
        id: `roommate_${p.id}`,
        name: p.name,
        npcRole: 'commuter',
        rig,
        axis: spot.axis,
        sidewalkCoord: spot.sidewalkCoord,
        groundY: 0,
        posAlong: spot.axis === 'x' ? spot.x : spot.z,
        dir: idx % 2 === 0 ? 1 : -1,
        minBound: spot.minBound,
        maxBound: spot.maxBound,
        speed: spot.speed,
        phase: idx * 1.4,
        greetWaveTimer: 0,
        hp: 9999,
        maxHp: 9999,
        fightingBack: false,
        attackCooldown: 0,
        hitFlashTimer: 0,
        koRemaining: 0,
        swingAnimTimer: 0,
        activity: 'walk',
        voiceProfile,
        lastSpokeAt: -30000,
        lastShoutAt: -30000,
        talkAnimTimer: 0,
        roommateId: p.id,
        aiState: 'patrol',
        aiStateTimer: 0,
        pauseTimer: 4.5 + idx * 1.3,
        alertCooldown: 0,
        targetRotY: spot.rotY,
        alertSprite: alertSprite ?? undefined,
      });
    });

    // Spawn dedicated Romance & Date Partner NPCs at Mall Café, Polokwane Mansion Backyard, & Civic Park Gazebo
    const romanceAppearances: Record<string, PlayerAppearance> = {
      npc_anisa: {
        gender: 'girl',
        heightScale: 1.04,
        buildScale: 0.94,
        skinTone: '#B87A4B',
        hairstyle: 'afro',
        hairColor: '#581c87',
        outfit: 'shisanyama_tee',
        topColor: '#f8fafc',
        pantsColor: '#2563eb',
        shoeColor: '#0f172a',
        hasSunglasses: false,
        hasChain: true,
        faceStyle: 'glam',
      },
      npc_thandi: {
        gender: 'girl',
        heightScale: 1.07,
        buildScale: 0.98,
        skinTone: '#6B3E26',
        hairstyle: 'braids',
        hairColor: '#111827',
        outfit: 'kasi_hoodie',
        topColor: '#0f766e',
        pantsColor: '#fbcfe8',
        shoeColor: '#f8fafc',
        hasSunglasses: false,
        hasChain: true,
        longBraids: true,
        faceStyle: 'glam',
      },
      npc_lethabo: {
        gender: 'boy',
        heightScale: 1.15,
        buildScale: 1.02,
        skinTone: '#4A2C1D',
        hairstyle: 'fade',
        hairColor: '#111827',
        outfit: 'sandton_blazer',
        topColor: '#1e3a8a',
        pantsColor: '#0f172a',
        shoeColor: '#78350f',
        hasSunglasses: false,
        hasChain: true,
        hasGoldWatch: true,
        faceStyle: 'boss',
      },
      npc_zinhle: {
        gender: 'girl',
        heightScale: 1.06,
        buildScale: 0.93,
        skinTone: '#8D5524',
        hairstyle: 'locs',
        hairColor: '#7c2d12',
        outfit: 'amapiano_drip',
        topColor: '#f43f5e',
        pantsColor: '#f8fafc',
        shoeColor: '#facc15',
        hasSunglasses: false,
        hasChain: true,
        faceStyle: 'glam',
      },
    };
    ROMANCE_CONTACTS.filter((rc) => rc.npcId.startsWith('npc_') && rc.spot).forEach((rc, rIdx) => {
      const app = romanceAppearances[rc.npcId] || romanceAppearances.npc_anisa;
      const rig = buildCharacterGroup(app, this.textures.contactShadow, this.textures);
      const sx = rc.spot![0];
      const sz = rc.spot![2];
      const gy = groundHeightAt(sx, sz);
      rig.group.position.set(sx, gy, sz);
      rig.group.rotation.y = Math.PI;
      this.scene.add(rig.group);
      const alertSprite = this.createAlertSprite();
      if (alertSprite) {
        alertSprite.position.set(0, 2.08, 0);
        rig.group.add(alertSprite);
      }
      this.pedestrians.push({
        id: rc.npcId,
        name: rc.name,
        npcRole: 'commuter',
        rig,
        axis: 'x',
        sidewalkCoord: sz,
        groundY: gy,
        posAlong: sx,
        dir: 1,
        minBound: sx - 3.5,
        maxBound: sx + 3.5,
        speed: 0.95,
        phase: rIdx * 1.1,
        greetWaveTimer: 0,
        hp: 999,
        maxHp: 999,
        fightingBack: false,
        attackCooldown: 0,
        hitFlashTimer: 0,
        koRemaining: 0,
        swingAnimTimer: 0,
        activity: 'chat',
        voiceProfile: getNpcVoiceProfile(rc.name, rc.gender, 'commuter'),
        lastSpokeAt: -30000,
        lastShoutAt: -30000,
        talkAnimTimer: 0,
        isRomanceNpc: true,
        romanceReactTimer: 0,
        aiState: 'idle',
        aiStateTimer: 0,
        pauseTimer: 2.5,
        alertCooldown: 0,
        targetRotY: Math.PI,
        alertSprite: alertSprite ?? undefined,
      });
    });
  }

  private initAlertSpriteMaterial() {
    if (this.alertSpriteMat) return;
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    // Crisp high-contrast "!" badge with zero shadowBlur
    ctx.beginPath();
    ctx.arc(32, 32, 24, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(32, 32, 20, 0, Math.PI * 2);
    ctx.fillStyle = '#f59e0b';
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(28, 16, 8, 21);
    ctx.beginPath();
    ctx.arc(32, 44, 4.5, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.alertSpriteTex = tex;
    this.alertSpriteMat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthTest: false,
    });
  }

  private createAlertSprite(): THREE.Sprite | null {
    if (!this.alertSpriteMat) return null;
    const sprite = new THREE.Sprite(this.alertSpriteMat);
    sprite.scale.set(0.55, 0.55, 1);
    sprite.visible = false;
    sprite.renderOrder = 20;
    return sprite;
  }

  private createCelebrityBadgeSprite(name: string): THREE.Sprite | null {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 56;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = 'rgba(11, 15, 24, 0.86)';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(6, 6, 244, 44, 22);
    ctx.fill();
    ctx.stroke();
    ctx.font = 'bold 21px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#facc15';
    ctx.fillText(`★ ${name}`, 128, 29);
    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(1.75, 0.38, 1);
    sprite.renderOrder = 18;
    return sprite;
  }

  public syncFleetTaxis(fleet: FleetTaxiUnit[]) {
    const activeUnits = fleet.filter((u) => u.active && u.driverId && u.routeId);
    const activeIds = new Set(activeUnits.map((u) => u.id));

    this.fleetSimTaxis = this.fleetSimTaxis.filter((sim) => {
      if (!activeIds.has(sim.unitId)) {
        this.scene.remove(sim.rig.group);
        return false;
      }
      return true;
    });

    const taxiDef = VEHICLE_CATALOG.find((v) => v.id === 'taxi_quantum')!;

    for (const unit of activeUnits) {
      const route = TAXI_ROUTES.find((r) => r.id === unit.routeId);
      if (!route || route.waypoints.length < 2) continue;

      const existing = this.fleetSimTaxis.find((s) => s.unitId === unit.id);
      if (existing) {
        existing.waypoints = route.waypoints;
      } else {
        const rig = buildVehicleGroup(taxiDef, unit.color || '#f8fafc', this.textures);
        const startWp = route.waypoints[0];
        rig.group.position.set(startWp.x, 0, startWp.z);
        this.scene.add(rig.group);
        this.fleetSimTaxis.push({
          unitId: unit.id,
          rig,
          waypoints: route.waypoints,
          wpIndex: 1 % route.waypoints.length,
          x: startWp.x,
          z: startWp.z,
          rotY: 0,
          speed: 13.5,
        });
      }
    }
  }

  public setTimeOfDay(tod: TimeOfDay) {
    if (tod === 'day') this.setWorldHour(10.5);
    else if (tod === 'sunset') this.setWorldHour(17.75);
    else this.setWorldHour(22.5);
  }

  public setWorldHour(hour: number) {
    this.worldHour = ((hour % 24) + 24) % 24;
    this.applyWorldHourAtmosphere(this.worldHour);
  }

  public setCanSprint(canSprint: boolean) {
    this.canSprint = canSprint;
  }

  public setWeather(weather: WeatherType, instant = false) {
    this.targetWeather = weather;
    this.currentWeather = weather;
    this.weatherCycleTimer = 0;
    this.nextWeatherChangeSec = 105;
    if (instant) {
      this.rainFactor = weather === 'rain' || weather === 'storm' ? 1 : 0;
      this.stormFactor = weather === 'storm' ? 1 : 0;
      this.fogFactor = weather === 'fog' ? 1 : 0;
      this.applyWorldHourAtmosphere(this.worldHour);
    }
  }

  public cycleWeather(): WeatherType {
    const order: WeatherType[] = ['clear', 'rain', 'storm', 'fog'];
    const next = order[(order.indexOf(this.targetWeather) + 1) % order.length];
    this.setWeather(next, false);
    return next;
  }

  private initRainSystem() {
    const count = this.rainCount;
    this.rainOffsets = new Float32Array(count * 3);
    this.rainVelocities = new Float32Array(count);
    const positions = new Float32Array(count * 2 * 3);

    for (let i = 0; i < count; i++) {
      const rx = (Math.random() - 0.5) * 52;
      const ry = Math.random() * 26;
      const rz = (Math.random() - 0.5) * 52;
      this.rainOffsets[i * 3] = rx;
      this.rainOffsets[i * 3 + 1] = ry;
      this.rainOffsets[i * 3 + 2] = rz;
      this.rainVelocities[i] = 24 + Math.random() * 10;

      const pIdx = i * 6;
      positions[pIdx] = rx;
      positions[pIdx + 1] = ry;
      positions[pIdx + 2] = rz;
      positions[pIdx + 3] = rx - 0.14;
      positions[pIdx + 4] = ry - 1.15;
      positions[pIdx + 5] = rz - 0.08;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: '#cbd5e1',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(geo, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);
  }

  private updateWeather(dt: number) {
    if (!this.paused) {
      this.weatherCycleTimer += dt;
      if (this.weatherCycleTimer >= this.nextWeatherChangeSec) {
        this.weatherCycleTimer = 0;
        this.nextWeatherChangeSec = 75 + Math.random() * 45;

        // Dynamic Limpopo weather shift based on current weather & time
        let next: WeatherType = 'clear';
        if (this.targetWeather === 'clear') {
          next = this.currentTimeOfDay === 'night' || (this.worldHour >= 5 && this.worldHour < 9)
            ? Math.random() < 0.55 ? 'fog' : 'rain'
            : Math.random() < 0.65 ? 'rain' : 'storm';
        } else if (this.targetWeather === 'rain') {
          next = Math.random() < 0.45 ? 'storm' : 'clear';
        } else if (this.targetWeather === 'storm') {
          next = Math.random() < 0.5 ? 'rain' : 'clear';
        } else {
          next = 'clear';
        }
        this.targetWeather = next;
        this.currentWeather = next;
      }
    }

    const targetRain = this.targetWeather === 'rain' || this.targetWeather === 'storm' ? 1 : 0;
    const targetStorm = this.targetWeather === 'storm' ? 1 : 0;
    const targetFog = this.targetWeather === 'fog' ? 1 : 0;
    this.rainFactor = THREE.MathUtils.damp(this.rainFactor, targetRain, 0.55, dt);
    this.stormFactor = THREE.MathUtils.damp(this.stormFactor, targetStorm, 0.55, dt);
    this.fogFactor = THREE.MathUtils.damp(this.fogFactor, targetFog, 0.55, dt);

    // Limpopo afternoon/evening thunderstorm flash & thunder sound
    if ((this.stormFactor > 0.45 || this.rainFactor > 0.72) && !this.paused) {
      this.lightningCooldown -= dt * (1 + this.stormFactor * 1.35);
      if (this.lightningCooldown <= 0) {
        this.lightningFlash = 0.85 + this.stormFactor * 0.45;
        this.lightningCooldown = this.stormFactor > 0.5 ? 5 + Math.random() * 8 : 14 + Math.random() * 16;
        this.cameraShake = Math.max(this.cameraShake, 0.08 + this.stormFactor * 0.14);
        soundEngine.playThunder();
      }
    }
    this.lightningFlash = THREE.MathUtils.damp(this.lightningFlash, 0, 7.5, dt);

    soundEngine.updateRain(this.paused ? 0 : Math.min(1, this.rainFactor * (1 + this.stormFactor * 0.35)));

    // Animate 3D rain streaks around the player without GC allocations
    if (this.rainFactor > 0.02) {
      this.rainLines.visible = true;
      this.rainMat.opacity = Math.min(0.82, this.rainFactor * (0.62 + 0.2 * this.stormFactor));
      const posAttr = this.rainLines.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const px = this.playerPos.x;
      const py = this.playerPos.y;
      const pz = this.playerPos.z;
      const windX = 2.6 + this.stormFactor * 3.8;
      const windZ = 1.4 + this.stormFactor * 1.9;

      for (let i = 0; i < this.rainCount; i++) {
        const idx3 = i * 3;
        let ox = this.rainOffsets[idx3] + windX * dt;
        let oy = this.rainOffsets[idx3 + 1] - this.rainVelocities[i] * dt;
        let oz = this.rainOffsets[idx3 + 2] + windZ * dt;

        if (oy < 0) {
          oy = 25 + (oy % 4);
          ox = (Math.random() - 0.5) * 52;
          oz = (Math.random() - 0.5) * 52;
        }
        if (ox > 26) ox -= 52;
        if (oz > 26) oz -= 52;

        this.rainOffsets[idx3] = ox;
        this.rainOffsets[idx3 + 1] = oy;
        this.rainOffsets[idx3 + 2] = oz;

        const wx = px + ox;
        const wy = py + oy;
        const wz = pz + oz;
        const pIdx = i * 6;
        arr[pIdx] = wx;
        arr[pIdx + 1] = wy;
        arr[pIdx + 2] = wz;
        arr[pIdx + 3] = wx - 0.16;
        arr[pIdx + 4] = wy - 1.25;
        arr[pIdx + 5] = wz - 0.09;
      }
      posAttr.needsUpdate = true;
    } else {
      this.rainLines.visible = false;
    }
  }

  private applyWorldHourAtmosphere(hour: number) {
    const { skyDome, roadMats, streetLightMeshes, towerMaterial, cityFacadeMats } = this.worldHandles;

    // Derive discrete TimeOfDay shift for taxi demand & UI
    if (hour >= 6.5 && hour < 17.0) {
      this.currentTimeOfDay = 'day';
    } else if ((hour >= 5.0 && hour < 6.5) || (hour >= 17.0 && hour < 19.5)) {
      this.currentTimeOfDay = 'sunset';
    } else {
      this.currentTimeOfDay = 'night';
    }

    // Compute smooth blend weights: dayW, sunsetW, nightW summing to 1.0
    let dayW = 0;
    let sunsetW = 0;
    let nightW = 0;

    if (hour >= 8.0 && hour < 16.0) {
      dayW = 1;
    } else if (hour >= 16.0 && hour < 18.0) {
      const t = (hour - 16.0) / 2.0;
      dayW = 1 - t;
      sunsetW = t;
    } else if (hour >= 18.0 && hour < 19.8) {
      const t = (hour - 18.0) / 1.8;
      sunsetW = 1 - t;
      nightW = t;
    } else if (hour >= 5.0 && hour < 6.5) {
      const t = (hour - 5.0) / 1.5;
      nightW = 1 - t;
      sunsetW = t;
    } else if (hour >= 6.5 && hour < 8.0) {
      const t = (hour - 6.5) / 1.5;
      sunsetW = 1 - t;
      dayW = t;
    } else {
      nightW = 1;
    }

    const rF = this.rainFactor;
    const sF = this.stormFactor;
    const fF = this.fogFactor;
    const overcast = Math.min(1, Math.max(rF * 0.96, sF, fF * 0.88));

    blend3Colors(this.fog.color, _colDayFog, dayW, _colSunsetFog, sunsetW, _colNightFog, nightW);
    if (rF > 0.01) {
      _colTempWeather.copy(_colRainFog).lerp(_colRainNightFog, nightW);
      this.fog.color.lerp(_colTempWeather, rF * 0.82);
    }
    if (sF > 0.01) {
      _colTempWeather.copy(_colStormFog).lerp(_colStormNightFog, nightW);
      this.fog.color.lerp(_colTempWeather, sF * 0.72);
    }
    if (fF > 0.01) {
      _colTempWeather.copy(_colFogFog).lerp(_colFogNightFog, nightW);
      this.fog.color.lerp(_colTempWeather, fF * 0.88);
    }

    const baseFogDensity = 0.00145 * dayW + 0.00185 * sunsetW + 0.0024 * nightW;
    this.fog.density = baseFogDensity + 0.0046 * rF + 0.003 * sF + 0.016 * fF;
    if (this.gradePass) {
      this.gradePass.uniforms['uWarmth'].value = Math.min(1, 0.28 * dayW + 0.92 * sunsetW + 0.08 * nightW) * (1 - 0.55 * rF);
    }

    blend3Colors(
      skyDome.uniforms.uTopColor.value,
      _colDayTop,
      dayW,
      _colSunsetTop,
      sunsetW,
      _colNightTop,
      nightW
    );
    if (rF > 0.01) {
      _colTempWeather.copy(_colRainTop).lerp(_colNightTop, nightW * 0.85);
      skyDome.uniforms.uTopColor.value.lerp(_colTempWeather, rF * 0.88);
    }
    if (sF > 0.01) {
      _colTempWeather.copy(_colStormTop).lerp(_colStormNightFog, nightW);
      skyDome.uniforms.uTopColor.value.lerp(_colTempWeather, sF * 0.85);
    }
    if (fF > 0.01) {
      _colTempWeather.copy(_colFogTop).lerp(_colFogNightFog, nightW * 0.88);
      skyDome.uniforms.uTopColor.value.lerp(_colTempWeather, fF * 0.86);
    }

    blend3Colors(
      skyDome.uniforms.uHorizonColor.value,
      _colDayHorizon,
      dayW,
      _colSunsetHorizon,
      sunsetW,
      _colNightHorizon,
      nightW
    );
    if (rF > 0.01) {
      _colTempWeather.copy(_colRainHorizon).lerp(_colRainNightFog, nightW * 0.85);
      skyDome.uniforms.uHorizonColor.value.lerp(_colTempWeather, rF * 0.85);
    }
    if (sF > 0.01) {
      _colTempWeather.copy(_colStormHorizon).lerp(_colStormNightFog, nightW);
      skyDome.uniforms.uHorizonColor.value.lerp(_colTempWeather, sF * 0.82);
    }
    if (fF > 0.01) {
      _colTempWeather.copy(_colFogHorizon).lerp(_colFogNightFog, nightW * 0.88);
      skyDome.uniforms.uHorizonColor.value.lerp(_colTempWeather, fF * 0.9);
    }

    blend3Colors(
      skyDome.uniforms.uSunColor.value,
      _colDaySunDisc,
      dayW,
      _colSunsetSunDisc,
      sunsetW,
      _colNightSunDisc,
      nightW
    );

    blend3Colors(this.sunLight.color, _colDaySun, dayW, _colSunsetSun, sunsetW, _colNightSun, nightW);
    const baseSunIntensity = 2.15 * dayW + 1.85 * sunsetW + 0.72 * nightW;
    this.sunLight.intensity =
      baseSunIntensity * (1 - 0.48 * rF - 0.24 * sF - 0.36 * fF) + this.lightningFlash * 2.4;

    blend3Colors(
      this.hemiLight.color,
      _colDayHemiSky,
      dayW,
      _colSunsetHemiSky,
      sunsetW,
      _colNightHemiSky,
      nightW
    );
    blend3Colors(
      this.hemiLight.groundColor,
      _colDayHemiGnd,
      dayW,
      _colSunsetHemiGnd,
      sunsetW,
      _colNightHemiGnd,
      nightW
    );
    this.hemiLight.intensity =
      (0.88 * dayW + 0.72 * sunsetW + 0.52 * nightW) * (1 - 0.16 * rF - 0.18 * sF + 0.12 * fF) +
      this.lightningFlash * 0.95;

    // Solar / Lunar arc across the sky
    const sunTheta = ((hour - 6) / 12) * Math.PI;
    const isDayArc = hour >= 5.5 && hour <= 19.0;
    const sunY = isDayArc ? Math.max(0.08, Math.sin(sunTheta) * 0.82) : 0.52;
    const sunX = isDayArc ? -Math.cos(sunTheta) * 0.85 : 0.4;
    const sunZ = isDayArc ? 0.42 : -0.58;
    skyDome.uniforms.uSunDir.value.set(sunX, sunY, sunZ).normalize();
    skyDome.uniforms.uNightFactor.value = nightW + sunsetW * 0.22 + sF * 0.25;
    skyDome.uniforms.uOvercast.value = overcast;
    skyDome.uniforms.uLightning.value = this.lightningFlash;

    this.rimLight.intensity = 0.45 * dayW + 0.55 * sunsetW + 0.35 * nightW;
    this.renderer.toneMappingExposure =
      1.04 * dayW + 1.14 * sunsetW + 0.96 * nightW + this.lightningFlash * 0.14;

    // Wet asphalt glistening in rain / storm sheen + subtle dry golden-hour grazing reflection
    const wetRoughness = Math.max(0.14, 0.74 - 0.54 * rF - 0.14 * sF - 0.18 * fF);
    const wetMetalness = Math.min(0.48, 0.08 + 0.24 * rF + 0.10 * sF + 0.05 * fF);
    const wetClearcoat = Math.min(0.96, 0.14 + 0.76 * rF + 0.14 * sF + 0.18 * fF);
    const wetClearcoatRough = Math.max(0.05, 0.36 - 0.28 * rF - 0.08 * fF);
    roadMats[0].roughness = wetRoughness;
    roadMats[1].roughness = wetRoughness;
    roadMats[0].metalness = wetMetalness;
    roadMats[1].metalness = wetMetalness;
    roadMats[0].clearcoat = wetClearcoat;
    roadMats[1].clearcoat = wetClearcoat;
    roadMats[0].clearcoatRoughness = wetClearcoatRough;
    roadMats[1].clearcoatRoughness = wetClearcoatRough;

    const weatherGlowBoost = rF * 0.65 + sF * 0.85 + fF * 0.85;
    streetLightMeshes.emissiveIntensity = 0.08 * dayW + 1.15 * sunsetW + 2.25 * nightW + weatherGlowBoost;
    towerMaterial.emissiveIntensity = 0.08 * dayW + 0.65 * sunsetW + 1.15 * nightW + weatherGlowBoost * 0.35;
    const facadeGlow = 0.04 * dayW + 0.58 * sunsetW + 1.05 * nightW + weatherGlowBoost * 0.28;
    for (let i = 0; i < cityFacadeMats.length; i++) {
      cityFacadeMats[i].emissiveIntensity = facadeGlow;
    }
    this.worldHandles.beaconMaterial.emissiveIntensity =
      (Math.sin(performance.now() * 0.0055) > 0 ? 2.6 : 0.35) * (0.45 + nightW * 0.8 + overcast * 0.4);
  }

  private seatPlayerInVehicle() {
    const [sx, sy, sz] = this.parkedVehicleRig.driverSeatOffset;
    if (this.weaponMesh) this.weaponMesh.visible = false;
    if (this.playerRig.babyCarrierGroup) this.playerRig.babyCarrierGroup.visible = false;
    if (this.playerRig.ringBoxGroup) this.playerRig.ringBoxGroup.visible = false;
    this.playerRig.shadowPlane.visible = false;
    this.parkedVehicleRig.bodyGroup.add(this.playerRig.group);
    // Character hip joint is at local y = 0.82
    this.playerRig.group.position.set(sx, sy - 0.82, sz);
    this.playerRig.group.rotation.set(0, 0, 0);
    this.playerRig.group.visible = true;
    this.playerRig.leftLeg.rotation.set(-1.52, 0, 0);
    this.playerRig.rightLeg.rotation.set(-1.52, 0, 0);
    this.playerRig.leftArm.rotation.set(-1.16, 0, 0);
    this.playerRig.rightArm.rotation.set(-1.16, 0, 0);
    this.playerRig.headGroup.rotation.set(0, 0, 0);
  }

  private standPlayerOnGround() {
    this.scene.add(this.playerRig.group);
    this.playerRig.shadowPlane.visible = true;
    this.playerRig.group.visible = true;
    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.set(0, this.playerRotY, 0);
    this.playerRig.leftLeg.rotation.set(0, 0, 0);
    this.playerRig.rightLeg.rotation.set(0, 0, 0);
    this.playerRig.leftArm.rotation.set(0, 0, 0);
    this.playerRig.rightArm.rotation.set(0, 0, 0);
    this.playerRig.headGroup.rotation.set(0, 0, 0);
    if (this.weaponMesh) this.weaponMesh.visible = true;
    if (this.playerRig.babyCarrierGroup) {
      this.playerRig.babyCarrierGroup.visible = Boolean(this.carryingChildId);
    }
    if (this.playerRig.ringBoxGroup) {
      this.playerRig.ringBoxGroup.visible = this.playerPose === 'propose';
    }
  }

  public updateAppearance(appearance: PlayerAppearance) {
    const pos = this.playerRig.group.position.clone();
    const rotY = this.playerRig.group.rotation.y;
    this.playerRig.group.parent?.remove(this.playerRig.group);
    this.playerRig = buildCharacterGroup(appearance, this.textures.contactShadow, this.textures);
    this.playerHitFlashTimer = 0;
    this.playerRecoilTimer = 0;
    this.squashY = 1.0;
    this.leanPitch = 0;
    this.leanRoll = 0;
    this.jumpOffsetY = 0;
    this.jumpVelY = 0;
    this.isGrounded = true;
    if (this.inVehicle) {
      this.seatPlayerInVehicle();
    } else {
      this.playerRig.group.position.copy(pos);
      this.playerRig.group.rotation.y = rotY;
      this.playerRig.group.visible = true;
      this.scene.add(this.playerRig.group);
    }
    if (this.playerRig.babyCarrierGroup) {
      this.playerRig.babyCarrierGroup.visible = Boolean(this.carryingChildId) && !this.inVehicle && !this.inJet;
    }
    if (this.playerRig.ringBoxGroup) {
      this.playerRig.ringBoxGroup.visible = this.playerPose === 'propose' && !this.inVehicle && !this.inJet;
    }
    this.attachWeaponToRig();
  }

  private ensureAmmoEntry(def: WeaponDef): { mag: number; reserve: number } {
    let entry = this.weaponAmmo[def.id];
    if (!entry) {
      entry = { mag: def.magSize, reserve: def.reserveDefault };
      this.weaponAmmo[def.id] = entry;
    }
    return entry;
  }

  public syncWeaponAmmo(ammoMap?: Record<string, { mag: number; reserve: number }>) {
    if (!ammoMap) return;
    for (const def of WEAPON_CATALOG) {
      const saved = ammoMap[def.id];
      if (saved && Number.isFinite(saved.mag) && Number.isFinite(saved.reserve)) {
        this.weaponAmmo[def.id] = {
          mag: Math.max(0, Math.min(def.magSize, Math.round(saved.mag))),
          reserve: Math.max(0, Math.round(saved.reserve)),
        };
      }
    }
  }

  public addWeaponAmmo(weaponId: string, rounds: number) {
    const def = WEAPON_CATALOG.find((w) => w.id === weaponId);
    if (!def) return;
    const entry = this.ensureAmmoEntry(def);
    entry.reserve = Math.min(def.magSize * 12, entry.reserve + rounds);
    this.callbacks.onAmmoChange?.(weaponId, entry.mag, entry.reserve);
    this.emitHudSnapshot();
  }

  public setWeaponWheelSlowMo(active: boolean) {
    this.weaponWheelSlowMo = active;
    if (active) {
      this.fireHeld = false;
      this.leftMouseFireHeld = false;
    }
  }

  public setAiming(aiming: boolean) {
    this.isAiming = aiming && !this.inJet;
    if (!this.isAiming && !this.rightMouseAiming) {
      this.targetLocked = false;
    }
  }

  public setFireHeld(held: boolean) {
    this.fireHeld = held;
    if (held) {
      this.fireWeapon();
    }
  }

  public reloadWeapon() {
    if (this.paused || this.inJet || !this.equippedWeaponId) return;
    const def = WEAPON_CATALOG.find((w) => w.id === this.equippedWeaponId);
    if (!def) return;
    if (this.inVehicle && !def.driveByAllowed) return;
    const now = performance.now();
    if (this.reloadingUntil > now) return;
    const entry = this.ensureAmmoEntry(def);
    if (entry.mag >= def.magSize || entry.reserve <= 0) return;

    this.reloadStartedAt = now;
    this.reloadDurationMs = def.reloadMs;
    this.reloadingUntil = now + def.reloadMs;
    this.reloadWeaponId = def.id;
    soundEngine.playReload('start');
    this.emitHudSnapshot();
  }

  private ensureTracerPool() {
    if (this.tracerPool.length > 0) return;
    const geo = new THREE.CylinderGeometry(0.018, 0.018, 1, 5);
    geo.rotateX(Math.PI / 2);
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#fde047',
        transparent: true,
        opacity: 0.92,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.tracerPool.push({ mesh, life: 0, maxLife: 0.075 });
    }
  }

  private spawnTracer(from: THREE.Vector3, to: THREE.Vector3, colorHex = '#fde047', maxLife = 0.075) {
    this.ensureTracerPool();
    const slot = this.tracerPool[this.tracerCursor % this.tracerPool.length];
    this.tracerCursor++;
    const dist = Math.max(0.5, from.distanceTo(to));
    slot.mesh.position.copy(from).lerp(to, 0.5);
    slot.mesh.scale.set(1, 1, dist);
    slot.mesh.lookAt(to);
    (slot.mesh.material as THREE.MeshBasicMaterial).color.set(colorHex);
    (slot.mesh.material as THREE.MeshBasicMaterial).opacity = 0.95;
    slot.mesh.visible = true;
    slot.life = maxLife;
    slot.maxLife = maxLife;
  }

  private attachWeaponToRig() {
    if (this.weaponMesh) {
      this.weaponMesh.parent?.remove(this.weaponMesh);
      this.weaponMesh = null;
    }
    this.muzzleFlashMesh = null;
    if (!this.muzzleLight) {
      this.muzzleLight = new THREE.PointLight('#ffbd4a', 0, 9, 2);
      this.scene.add(this.muzzleLight);
    }
    if (!this.equippedWeaponId) return;
    const def = WEAPON_CATALOG.find((w) => w.id === this.equippedWeaponId);
    if (!def) return;
    this.ensureAmmoEntry(def);

    const grp = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.84, roughness: 0.25 });
    const darkSteel = new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.88, roughness: 0.22 });
    const grip = new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.68 });
    const accent = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.65, roughness: 0.38 });

    let muzzleZ = 0.35;
    if (def.category === 'pistol') {
      const slide = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.068, 0.28), metal);
      slide.position.set(0, -0.49, 0.14);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.036, 0.24), darkSteel);
      rail.position.set(0, -0.535, 0.12);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.13, 0.06), grip);
      handle.position.set(0, -0.58, 0.05);
      handle.rotation.x = 0.22;
      grp.add(slide, rail, handle);
      muzzleZ = 0.31;
    } else if (def.category === 'smg') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.092, 0.34), metal);
      body.position.set(0, -0.5, 0.16);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.18, 6), darkSteel);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, -0.49, 0.38);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.18, 0.045), darkSteel);
      mag.position.set(0, -0.62, 0.2);
      mag.rotation.x = 0.12;
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.12, 0.058), grip);
      handle.position.set(0, -0.57, 0.05);
      handle.rotation.x = 0.2;
      const foregrip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.09, 0.042), accent);
      foregrip.position.set(0, -0.58, 0.28);
      grp.add(body, barrel, mag, handle, foregrip);
      muzzleZ = 0.49;
    } else if (def.category === 'shotgun') {
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.09, 0.28), metal);
      receiver.position.set(0, -0.5, 0.14);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.56, 8), darkSteel);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, -0.475, 0.45);
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.44, 6), metal);
      tube.rotation.x = Math.PI / 2;
      tube.position.set(0, -0.525, 0.4);
      const pump = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.056, 0.18), grip);
      pump.position.set(0, -0.53, 0.44);
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.11, 0.24), grip);
      stock.position.set(0, -0.53, -0.09);
      stock.rotation.x = -0.14;
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.06), grip);
      handle.position.set(0, -0.58, 0.04);
      handle.rotation.x = 0.22;
      grp.add(receiver, barrel, tube, pump, stock, handle);
      muzzleZ = 0.74;
    } else if (def.category === 'sniper') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.088, 0.42), accent);
      body.position.set(0, -0.5, 0.18);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.72, 8), darkSteel);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, -0.48, 0.62);
      const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.18, 8), metal);
      suppressor.rotation.x = Math.PI / 2;
      suppressor.position.set(0, -0.48, 1.0);
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.34, 8), darkSteel);
      scope.rotation.x = Math.PI / 2;
      scope.position.set(0, -0.42, 0.22);
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.11, 0.28), grip);
      stock.position.set(0, -0.53, -0.12);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.11, 0.075), darkSteel);
      mag.position.set(0, -0.59, 0.26);
      grp.add(body, barrel, suppressor, scope, stock, mag);
      muzzleZ = 1.1;
    } else {
      // Assault rifle / carbine
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.095, 0.36), metal);
      body.position.set(0, -0.5, 0.15);
      const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.074, 0.26), accent);
      handguard.position.set(0, -0.495, 0.42);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.28, 6), darkSteel);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, -0.485, 0.62);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.17, 0.065), darkSteel);
      mag.position.set(0, -0.61, 0.26);
      mag.rotation.x = 0.2;
      const sight = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.042, 0.11), darkSteel);
      sight.position.set(0, -0.435, 0.16);
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.1, 0.22), darkSteel);
      stock.position.set(0, -0.51, -0.11);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.12, 0.058), grip);
      handle.position.set(0, -0.58, 0.05);
      handle.rotation.x = 0.22;
      grp.add(body, handguard, barrel, mag, sight, stock, handle);
      muzzleZ = 0.78;
    }

    const flashGeo = new THREE.OctahedronGeometry(def.category === 'shotgun' || def.category === 'sniper' ? 0.19 : 0.12, 0);
    const flashMat = new THREE.MeshBasicMaterial({
      color: '#fef08a',
      transparent: true,
      opacity: 0.96,
    });
    const flash = new THREE.Mesh(flashGeo, flashMat);
    flash.position.set(0, -0.485, muzzleZ + 0.05);
    flash.visible = false;
    grp.add(flash);
    this.muzzleFlashMesh = flash;
    this.muzzlePointLocal.set(0, -0.485, muzzleZ);

    grp.visible = !this.inVehicle;
    this.playerRig.rightArm.add(grp);
    this.weaponMesh = grp;
  }

  public setEquippedWeapon(weaponId: string | null) {
    if (this.equippedWeaponId !== weaponId) {
      this.reloadingUntil = 0;
      this.reloadWeaponId = null;
      this.isAiming = false;
      this.rightMouseAiming = false;
      this.fireHeld = false;
      this.leftMouseFireHeld = false;
      if (weaponId) soundEngine.playWeaponSwitch();
    }
    this.equippedWeaponId = weaponId;
    this.equippedWeaponDef = weaponId
      ? WEAPON_CATALOG.find((w) => w.id === weaponId) || null
      : null;
    this.ammoSnapshotDirty = true;
    this.attachWeaponToRig();
    this.emitHudSnapshot();
  }

  private getAimRay(outOrigin: THREE.Vector3, outDir: THREE.Vector3) {
    this.camera.getWorldPosition(outOrigin);
    this.camera.getWorldDirection(outDir).normalize();
  }

  private checkAimTargetLock(): boolean {
    const def = this.equippedWeaponDef;
    if (!def || this.inJet) return false;
    if (this.inVehicle && !def.driveByAllowed) return false;
    const origin = _vec3A;
    const dir = _vec3B;
    this.getAimRay(origin, dir);
    for (const ped of this.pedestrians) {
      if (ped.koRemaining > 0 || !ped.rig.group.visible || ped.roommateId) continue;
      const px = ped.rig.group.position.x - origin.x;
      const py = ped.rig.group.position.y + 1.15 - origin.y;
      const pz = ped.rig.group.position.z - origin.z;
      const proj = px * dir.x + py * dir.y + pz * dir.z;
      if (proj < 1.0 || proj > def.range) continue;
      const perpSq =
        (px - dir.x * proj) * (px - dir.x * proj) +
        (py - dir.y * proj) * (py - dir.y * proj) +
        (pz - dir.z * proj) * (pz - dir.z * proj);
      if (perpSq < 0.72 * 0.72) return true;
    }
    return false;
  }

  private raySegmentBuildingHit(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number
  ): number {
    let bestT = maxDist;
    for (const b of BUILDING_COLLIDERS) {
      let tmin = 0;
      let tmax = bestT;

      if (Math.abs(dx) < 1e-5) {
        if (ox < b.minX || ox > b.maxX) continue;
      } else {
        const inv = 1 / dx;
        let t1 = (b.minX - ox) * inv;
        let t2 = (b.maxX - ox) * inv;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }

      if (Math.abs(dz) < 1e-5) {
        if (oz < b.minZ || oz > b.maxZ) continue;
      } else {
        const inv = 1 / dz;
        let t1 = (b.minZ - oz) * inv;
        let t2 = (b.maxZ - oz) * inv;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }

      if (Math.abs(dy) < 1e-5) {
        if (oy < 0 || oy > b.height) continue;
      } else {
        const inv = 1 / dy;
        let t1 = (0 - oy) * inv;
        let t2 = (b.height - oy) * inv;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }

      if (tmin > 0.4 && tmin < bestT) {
        bestT = tmin;
      }
    }
    return bestT;
  }

  public fireWeapon() {
    if (this.paused || this.inJet || !this.equippedWeaponId) return;
    const def = WEAPON_CATALOG.find((w) => w.id === this.equippedWeaponId);
    if (!def) return;
    if (this.inVehicle && !def.driveByAllowed) return;
    const now = performance.now();
    if (this.reloadingUntil > now) return;
    if (now - this.lastShotAt < def.fireRateMs) return;

    const ammo = this.ensureAmmoEntry(def);
    if (ammo.mag <= 0) {
      this.lastShotAt = now;
      if (ammo.reserve > 0) {
        this.reloadWeapon();
      } else {
        soundEngine.playEmptyClick();
      }
      return;
    }

    this.lastShotAt = now;
    ammo.mag = Math.max(0, ammo.mag - 1);
    this.callbacks.onAmmoChange?.(def.id, ammo.mag, ammo.reserve);

    soundEngine.playGunshot(def.category);

    // Align character toward camera aim yaw on foot
    if (!this.inVehicle) {
      this.playerRotY = this.camYaw;
      this.playerRig.group.rotation.y = this.playerRotY;
      this.playerRig.rightArm.rotation.x = -1.52 + def.recoil * 1.4;
      this.playerRig.leftArm.rotation.x = def.category === 'pistol' ? -1.35 : -1.45;
    }

    // Visual muzzle flash + light (reusing scratch _vec3C to avoid per-shot allocations)
    const muzzleWorld = _vec3C;
    if (!this.inVehicle && this.weaponMesh) {
      this.playerRig.group.updateMatrixWorld(true);
      muzzleWorld.copy(this.muzzlePointLocal).applyMatrix4(this.weaponMesh.matrixWorld);
      if (this.muzzleFlashMesh) {
        this.muzzleFlashMesh.visible = true;
        this.muzzleFlashMesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        this.muzzleFlashMesh.scale.setScalar(0.85 + Math.random() * 0.55);
      }
    } else {
      const sideX = Math.cos(this.playerRotY);
      const sideZ = -Math.sin(this.playerRotY);
      muzzleWorld.set(
        this.playerPos.x - sideX * 0.95,
        this.playerPos.y + 1.28,
        this.playerPos.z - sideZ * 0.95
      );
    }
    this.muzzleFlashTimer = 0.055;
    if (this.muzzleLight) {
      this.muzzleLight.position.copy(muzzleWorld);
      this.muzzleLight.intensity = def.category === 'shotgun' || def.category === 'sniper' ? 5.2 : 3.4;
    }

    // Camera recoil kick + crosshair bloom
    this.weaponRecoilPitch = Math.min(0.14, this.weaponRecoilPitch + def.recoil);
    this.targetCamPitch = THREE.MathUtils.clamp(this.targetCamPitch + def.recoil * 0.55, -0.18, 1.05);
    this.cameraShake = Math.max(
      this.cameraShake,
      def.category === 'sniper' ? 0.28 : def.category === 'shotgun' ? 0.24 : 0.11
    );
    this.crosshairSpread = Math.min(1.0, this.crosshairSpread + (def.category === 'shotgun' ? 0.48 : 0.24));

    // Ray-project aim point under center crosshair
    const camOrigin = _vec3A;
    const camDir = _vec3B;
    this.getAimRay(camOrigin, camDir);
    const buildingDist = this.raySegmentBuildingHit(
      camOrigin.x,
      camOrigin.y,
      camOrigin.z,
      camDir.x,
      camDir.y,
      camDir.z,
      def.range
    );
    const aimX = camOrigin.x + camDir.x * buildingDist;
    const aimZ = camOrigin.z + camDir.z * buildingDist;
    const aimTarget = _vec3D.set(
      aimX,
      Math.max(groundHeightAt(aimX, aimZ) + 0.05, camOrigin.y + camDir.y * buildingDist),
      aimZ
    );

    const baseShotDir = _vec3E.copy(aimTarget).sub(muzzleWorld).normalize();
    const adsFactor = this.isAiming || this.rightMouseAiming ? 0.35 : 1.0;
    this.ammoSnapshotDirty = true;

    // Brass shell casing + muzzle smoke puff
    const rightX = Math.cos(this.playerRotY);
    const rightZ = -Math.sin(this.playerRotY);
    this.spawnParticle(
      muzzleWorld.x,
      muzzleWorld.y,
      muzzleWorld.z,
      rightX * (2.2 + Math.random() * 1.4),
      1.8 + Math.random() * 1.2,
      rightZ * (2.2 + Math.random() * 1.4),
      0.95,
      0.8,
      0.32,
      0.38
    );
    for (let k = 0; k < (def.category === 'shotgun' ? 6 : 3); k++) {
      this.spawnParticle(
        muzzleWorld.x,
        muzzleWorld.y,
        muzzleWorld.z,
        baseShotDir.x * (3.5 + Math.random() * 3) + (Math.random() - 0.5) * 1.6,
        0.5 + Math.random() * 1.0,
        baseShotDir.z * (3.5 + Math.random() * 3) + (Math.random() - 0.5) * 1.6,
        0.85,
        0.78,
        0.66,
        0.26
      );
    }

    // Fire pellet(s) with authentic spread, wall stop, headshot detection & NPC damage
    let anyHit = false;
    let anyHeadshot = false;
    let anyKill = false;
    _npcDamageAccum.clear();
    const npcDamageAccum = _npcDamageAccum;

    for (let p = 0; p < def.pellets; p++) {
      const sp = def.spread * adsFactor * (1 + this.crosshairSpread * 0.6);
      const sx = baseShotDir.x + (Math.random() - 0.5) * sp;
      const sy = baseShotDir.y + (Math.random() - 0.5) * sp;
      const sz = baseShotDir.z + (Math.random() - 0.5) * sp;
      const slen = Math.hypot(sx, sy, sz) || 1;
      const dx = sx / slen;
      const dy = sy / slen;
      const dz = sz / slen;

      const wallT = this.raySegmentBuildingHit(
        muzzleWorld.x,
        muzzleWorld.y,
        muzzleWorld.z,
        dx,
        dy,
        dz,
        def.range
      );

      let bestNpc: PedestrianNpc | null = null;
      let bestT = wallT;
      let isHeadshot = false;

      for (const ped of this.pedestrians) {
        if (ped.koRemaining > 0 || !ped.rig.group.visible || ped.roommateId) continue;
        const px = ped.rig.group.position.x - muzzleWorld.x;
        const pz = ped.rig.group.position.z - muzzleWorld.z;
        const pyBody = ped.rig.group.position.y + 1.05 - muzzleWorld.y;
        const pyHead = ped.rig.group.position.y + 1.62 - muzzleWorld.y;

        // Check head sphere first (crisp headshot bonus!)
        const tHead = px * dx + pyHead * dy + pz * dz;
        if (tHead > 0.35 && tHead < bestT) {
          const hx = px - dx * tHead;
          const hy = pyHead - dy * tHead;
          const hz = pz - dz * tHead;
          if (hx * hx + hy * hy + hz * hz <= 0.3 * 0.3) {
            bestT = tHead;
            bestNpc = ped;
            isHeadshot = true;
            continue;
          }
        }

        // Body cylinder / ellipsoid check
        const tBody = px * dx + pyBody * dy + pz * dz;
        if (tBody > 0.35 && tBody < bestT) {
          const bx = px - dx * tBody;
          const by = pyBody - dy * tBody;
          const bz = pz - dz * tBody;
          if (bx * bx + bz * bz <= 0.48 * 0.48 && Math.abs(by) <= 0.72) {
            bestT = tBody;
            bestNpc = ped;
            isHeadshot = false;
          }
        }
      }

      const endPoint = _vec3D.set(
        muzzleWorld.x + dx * bestT,
        muzzleWorld.y + dy * bestT,
        muzzleWorld.z + dz * bestT
      );

      this.spawnTracer(
        muzzleWorld,
        endPoint,
        isHeadshot ? '#fb7185' : def.category === 'sniper' ? '#fff7ed' : '#fde047',
        def.category === 'sniper' ? 0.14 : 0.07
      );

      if (bestNpc) {
        anyHit = true;
        if (isHeadshot) anyHeadshot = true;
        const dmg = Math.round(def.damage * (isHeadshot ? 1.8 : 1.0));
        const prev = npcDamageAccum.get(bestNpc);
        if (prev) {
          prev.dmg += dmg;
          prev.headshot = prev.headshot || isHeadshot;
        } else {
          npcDamageAccum.set(bestNpc, { dmg, headshot: isHeadshot });
        }
      } else if (wallT < def.range - 0.1) {
        // Wall impact spark/dust puff
        for (let s = 0; s < 3; s++) {
          this.spawnParticle(
            endPoint.x - dx * 0.15,
            endPoint.y - dy * 0.15,
            endPoint.z - dz * 0.15,
            -dx * (1.2 + Math.random() * 2) + (Math.random() - 0.5) * 2,
            0.5 + Math.random() * 1.6,
            -dz * (1.2 + Math.random() * 2) + (Math.random() - 0.5) * 2,
            0.95,
            0.88,
            0.7,
            0.25
          );
        }
      }
    }

    npcDamageAccum.forEach((info, ped) => {
      const wasAlive = ped.koRemaining <= 0;
      this.applyPlayerDamageToNpc(ped, info.dmg, true);
      if (wasAlive && ped.koRemaining > 0) {
        anyKill = true;
      }
    });

    if (anyHit) {
      this.hitMarkerType = anyKill ? 'kill' : anyHeadshot ? 'headshot' : 'normal';
      this.hitMarkerTimer = anyKill ? 0.24 : 0.16;
      soundEngine.playHitMarker(anyHeadshot || anyKill);
    } else if (now - this.lastGunShoutAt > 3600) {
      // Cops nearby react to gunfire even if you miss!
      if (this.areCopsNearby(36)) {
        this.callbacks.onWantedTriggered?.(1, 'SAPS heard gunshots nearby! 1-Star Wanted Level ★');
      }
      let startled: PedestrianNpc | null = null;
      let bestDist = 22;
      for (const ped of this.pedestrians) {
        if (ped.koRemaining > 0 || !ped.rig.group.visible || ped.roommateId) continue;
        const d = Math.hypot(
          ped.rig.group.position.x - this.playerPos.x,
          ped.rig.group.position.z - this.playerPos.z
        );
        if (d < bestDist) {
          bestDist = d;
          startled = ped;
        }
      }
      if (startled) {
        this.lastGunShoutAt = now;
        const cat: NpcSpeechCategory = startled.npcRole === 'saps_police' ? 'shout_police' : 'shout_speed';
        this.emitNpcVoice(startled, cat, true);
      }
    }

    // Auto-reload cleanly when mag runs dry
    if (ammo.mag === 0 && ammo.reserve > 0) {
      window.setTimeout(() => {
        if (!this.disposed && this.equippedWeaponId === def.id) {
          this.reloadWeapon();
        }
      }, 120);
    }
    this.emitHudSnapshot();
  }

  public setStrengthLevel(strength: number) {
    this.playerStrengthBonus = Math.max(0, Math.min(20, Math.floor((strength || 0) * 0.25)));
  }

  private areCopsNearby(radius = 28): boolean {
    for (const ped of this.pedestrians) {
      if (ped.npcRole !== 'saps_police' || ped.koRemaining > 0 || !ped.rig.group.visible) continue;
      const d = Math.hypot(
        ped.rig.group.position.x - this.playerPos.x,
        ped.rig.group.position.z - this.playerPos.z
      );
      if (d <= radius) return true;
    }
    for (const car of this.ambientCars) {
      if (!car.isPolice) continue;
      const d = Math.hypot(car.x - this.playerPos.x, car.z - this.playerPos.z);
      if (d <= radius + 6) return true;
    }
    return false;
  }

  private applyPlayerDamageToNpc(npc: PedestrianNpc, baseDamage: number, fromGun = false) {
    // Protect housemates at the Shared Polokwane Mansion from friendly fire
    if (npc.roommateId) return;
    const totalDmg = Math.max(fromGun ? baseDamage : 34, baseDamage + this.playerStrengthBonus);
    npc.hp = Math.max(0, npc.hp - totalDmg);
    npc.hitFlashTimer = 0.22;
    npc.greetWaveTimer = 0;
    npc.aiState = 'react';
    npc.aiStateTimer = 0.8;
    for (const mat of npc.rig.flashMats) {
      mat.emissive.setHex(0xffffff);
      mat.emissiveIntensity = 0.55;
    }

    // If cops are close during the fight (or player fights a cop), trigger 1-star wanted level!
    const copsClose = this.areCopsNearby(28) || npc.npcRole === 'saps_police';
    if (copsClose) {
      this.wantedVisualActive = true;
      this.callbacks.onWantedTriggered?.(
        1,
        'SAPS Police spotted the fight! 1-Star Wanted Level ★'
      );
      for (const ped of this.pedestrians) {
        if (ped.npcRole === 'saps_police' && ped.koRemaining <= 0 && ped !== npc) {
          const d = Math.hypot(
            ped.rig.group.position.x - this.playerPos.x,
            ped.rig.group.position.z - this.playerPos.z
          );
          if (d <= 28) {
            ped.rig.group.rotation.y = Math.atan2(
              this.playerPos.x - ped.rig.group.position.x,
              this.playerPos.z - ped.rig.group.position.z
            );
            ped.greetWaveTimer = 1.8;
            this.emitNpcVoice(ped, 'shout_police', true);
            break;
          }
        }
      }
    }

    const nx = npc.rig.group.position.x;
    const ny = npc.rig.group.position.y;
    const nz = npc.rig.group.position.z;
    for (let k = 0; k < 7; k++) {
      this.spawnParticle(
        nx,
        ny + 1.25,
        nz,
        (Math.random() - 0.5) * 3.2,
        1.0 + Math.random() * 1.8,
        (Math.random() - 0.5) * 3.2,
        fromGun ? 1.0 : 0.98,
        fromGun ? 0.45 : 0.85,
        0.28,
        0.32
      );
    }

    if (npc.hp <= 0) {
      npc.fightingBack = false;
      npc.koRemaining = 12;
      npc.rig.group.rotation.x = -Math.PI / 2;
      npc.rig.group.position.y = npc.groundY + 0.22;
      soundEngine.playVictorySting();
      this.cameraShake = Math.max(this.cameraShake, 0.16);
      this.emitNpcVoice(npc, 'ko', true);
      this.callbacks.onFightResult?.(
        `You won the fight against ${npc.name}! (+R 150 · +2 Strength)`,
        npc.name
      );
    } else {
      // NPC fights back right away!
      if (!npc.fightingBack || performance.now() - npc.lastShoutAt > 4200) {
        this.emitNpcVoice(
          npc,
          npc.npcRole === 'saps_police' ? 'shout_police' : 'shout_fight',
          true
        );
      }
      npc.fightingBack = true;
      npc.attackCooldown = Math.max(0.45, npc.attackCooldown);
    }
    this.emitHudSnapshot();
  }

  public attackNearbyNpc() {
    if (this.paused || this.inVehicle || this.inJet) return;
    const now = performance.now();
    if (now - this.lastPunchAt < 280) return;
    this.lastPunchAt = now;

    this.punchAnimTimer = 0.24;
    this.punchComboSide = this.punchComboSide === 0 ? 1 : 0;
    this.playerPose = 'stand';

    // Find closest conscious NPC in fight range (prioritise one already fighting back)
    let target: PedestrianNpc | null = null;
    let bestScore = Infinity;
    for (const ped of this.pedestrians) {
      if (ped.koRemaining > 0 || !ped.rig.group.visible) continue;
      const dx = ped.rig.group.position.x - this.playerPos.x;
      const dz = ped.rig.group.position.z - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= 3.7) {
        const score = ped.fightingBack ? dist * 0.5 : dist;
        if (score < bestScore) {
          bestScore = score;
          target = ped;
        }
      }
    }

    if (target) {
      // Turn cleanly toward opponent for punch impact
      const dx = target.rig.group.position.x - this.playerPos.x;
      const dz = target.rig.group.position.z - this.playerPos.z;
      this.playerRotY = Math.atan2(dx, dz);
      this.playerRig.group.rotation.y = this.playerRotY;

      soundEngine.playPunch(true);
      this.cameraShake = Math.max(this.cameraShake, 0.1);
      // 38-46 damage per punch ensures the player always wins within 3 punches
      const dmg = 38 + Math.floor(Math.random() * 9);
      this.applyPlayerDamageToNpc(target, dmg, false);
    } else {
      soundEngine.playPunch(false);
    }
  }

  public setActiveVehicle(vehicleId: string, colorHex: string, summonNearby = false) {
    this.activeVehicleId = vehicleId;
    this.activeVehicleColor = colorHex;
    const def = VEHICLE_CATALOG.find((v) => v.id === vehicleId) || VEHICLE_CATALOG[1] || VEHICLE_CATALOG[0];

    const oldPos = this.parkedVehicleRig.group.position.clone();
    const oldRot = this.parkedVehicleRig.group.rotation.y;
    if (this.inVehicle) {
      this.scene.add(this.playerRig.group);
    }
    this.scene.remove(this.parkedVehicleRig.group);
    this.parkedVehicleRig = buildVehicleGroup(def, colorHex, this.textures, this.vehicleUpgrades.wheelStyle);
    if (this.parkedVehicleRig.dentPanel) {
      this.parkedVehicleRig.dentPanel.visible = this.carHealth < 70;
    }

    if (summonNearby) {
      const spawnX = this.playerPos.x + Math.cos(this.playerRotY) * 4.5;
      const spawnZ = this.playerPos.z - Math.sin(this.playerRotY) * 4.5;
      this.parkedVehiclePos.set(spawnX, groundHeightAt(spawnX, spawnZ), spawnZ);
      this.parkedVehicleRotY = this.playerRotY;
      this.parkedVehicleRig.group.position.copy(this.parkedVehiclePos);
      this.parkedVehicleRig.group.rotation.y = this.parkedVehicleRotY;
      if (this.inVehicle) {
        this.playerPos.copy(this.parkedVehiclePos);
      }
    } else {
      this.parkedVehicleRig.group.position.copy(oldPos);
      this.parkedVehicleRig.group.rotation.y = oldRot;
    }
    this.scene.add(this.parkedVehicleRig.group);
    if (this.inVehicle) {
      this.seatPlayerInVehicle();
    }
  }

  public setVehicleUpgrades(upgrades: VehicleUpgradeState, colorHex?: string) {
    const wheelChanged = upgrades.wheelStyle !== this.vehicleUpgrades.wheelStyle;
    this.vehicleUpgrades = { ...upgrades };
    if (colorHex) this.activeVehicleColor = colorHex;
    if (wheelChanged || colorHex) {
      this.setActiveVehicle(this.activeVehicleId, this.activeVehicleColor, false);
    }
  }

  public repairActiveVehicle() {
    this.carHealth = 100;
    if (this.parkedVehicleRig.dentPanel) {
      this.parkedVehicleRig.dentPanel.visible = false;
    }
    this.callbacks.onCarHealthChange?.(100);
    soundEngine.playRefuel();
    this.emitHudSnapshot();
  }

  public setCarHealth(health: number) {
    this.carHealth = THREE.MathUtils.clamp(health, 5, 100);
    if (this.parkedVehicleRig.dentPanel) {
      this.parkedVehicleRig.dentPanel.visible = this.carHealth < 70;
    }
  }

  public setGraphicsQuality(quality: 'low' | 'high') {
    this.graphicsQuality = quality;
    this.adaptiveResScale = 1.0;
    this.lowFpsStreak = 0;
    this.highFpsStreak = 0;
    const pr = this.getTargetPixelRatio();
    this.renderer.setPixelRatio(pr);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && quality === 'high';
    this.sunLight.castShadow = !this.isSoftwareGl && quality === 'high';
    this.renderer.shadowMap.needsUpdate = true;
    if (!this.isSoftwareGl && quality === 'high' && !this.composer) {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.initPostProcessing(w, h);
    }
    this.handleResize();
  }

  public setMovementSpeedScale(scale: number) {
    this.movementSpeedScale = THREE.MathUtils.clamp(scale, 0.45, 1.35);
  }

  public setPlayerPose(
    pose:
      | 'stand'
      | 'sleep'
      | 'sit'
      | 'workout'
      | 'dance'
      | 'swim'
      | 'cook'
      | 'propose'
      | 'kiss'
      | 'flirt'
      | 'airplane'
      | 'care'
      | 'slip_slide'
      | 'swing'
  ) {
    this.playerPose = pose;
    if (this.playerRig.ringBoxGroup) {
      this.playerRig.ringBoxGroup.visible = pose === 'propose' && !this.inVehicle && !this.inJet;
    }
    if (this.inVehicle || this.inJet) return;
    const inside = this.findInsideHouse();
    if (pose === 'sleep') {
      if (inside?.hd.bedPos) {
        this.playerPos.x = inside.hd.bedPos[0];
        this.playerPos.z = inside.hd.bedPos[2];
        this.playerRotY = 0;
        this.playerRig.group.position.set(this.playerPos.x, inside.hd.bedPos[1] + 0.15, this.playerPos.z);
      } else {
        this.playerRig.group.position.y = this.playerPos.y + 0.55;
      }
      this.playerRig.group.rotation.x = -Math.PI / 2;
      this.playerRig.group.rotation.y = this.playerRotY;
    } else if (pose === 'sit') {
      if (inside?.hd.couchPos) {
        this.playerPos.x = inside.hd.couchPos[0];
        this.playerPos.z = inside.hd.couchPos[2] - 0.12;
        this.playerRotY = Math.PI; // Face directly toward the Living Room TV
        this.playerRig.group.position.set(this.playerPos.x, inside.hd.groundY + 0.2, this.playerPos.z);
      }
      this.playerRig.group.rotation.x = 0;
      this.playerRig.group.rotation.y = this.playerRotY;
      this.playerRig.leftLeg.rotation.x = -1.35;
      this.playerRig.rightLeg.rotation.x = -1.35;
    } else if (pose === 'cook') {
      if (inside?.hd.kitchenPos) {
        this.playerPos.x = inside.hd.kitchenPos[0] + 0.9;
        this.playerPos.z = inside.hd.kitchenPos[2];
        this.playerRotY = 0; // Face directly toward the Kitchen Stove
        this.playerRig.group.position.set(this.playerPos.x, inside.hd.groundY + 0.2, this.playerPos.z);
      }
      this.playerRig.group.rotation.x = 0;
      this.playerRig.group.rotation.y = this.playerRotY;
    } else {
      this.playerRig.group.rotation.x = 0;
      this.standPlayerOnGround();
    }
  }

  private drawChildMoodCanvas(actor: FamilyChildActor) {
    const { data, rig } = actor;
    if (!rig.moodCanvas || !rig.moodTex) return;
    const moodKey =
      data.diaperNeed > 65
        ? 'diaper'
        : data.hunger < 45
          ? 'hungry'
          : actor.activeAnimKind === 'airplane'
            ? 'airplane'
            : data.happiness >= 75
              ? 'happy'
              : 'play';
    if (moodKey === actor.lastMoodKey) return;
    actor.lastMoodKey = moodKey;

    const ctx = rig.moodCanvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 128, 64);

    // Rounded speech bubble
    ctx.fillStyle = moodKey === 'diaper' || moodKey === 'hungry' ? '#991b1b' : '#0f172a';
    ctx.strokeStyle =
      moodKey === 'diaper'
        ? '#fca5a5'
        : moodKey === 'hungry'
          ? '#fbbf24'
          : moodKey === 'airplane'
            ? '#38bdf8'
            : '#f472b6';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(8, 8, 112, 44, 16);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    const label =
      moodKey === 'diaper'
        ? 'DIAPER!'
        : moodKey === 'hungry'
          ? 'HUNGRY!'
          : moodKey === 'airplane'
            ? 'WHEEE!'
            : moodKey === 'happy'
              ? '♥ HAPPY'
              : 'PLAY!';
    ctx.fillText(label, 64, 31);
    rig.moodTex.needsUpdate = true;
  }

  public syncFamilyLife(children: FamilyChild[], carryingChildId: string | null) {
    this.carryingChildId = carryingChildId;
    if (this.playerRig.babyCarrierGroup) {
      this.playerRig.babyCarrierGroup.visible =
        Boolean(carryingChildId) && !this.inVehicle && !this.inJet;
    }

    const activeIds = new Set(children.map((c) => c.id));
    // Remove children no longer present
    for (let i = this.familyChildActors.length - 1; i >= 0; i--) {
      const actor = this.familyChildActors[i];
      if (!activeIds.has(actor.data.id)) {
        this.scene.remove(actor.rig.group);
        this.familyChildActors.splice(i, 1);
      }
    }

    const defaultSpots: Array<[number, number, number]> = [
      [179.4, 0, -135.2],
      [184.0, 0, -144.8],
      [180.5, 0, -136.4],
      [186.2, 0, -140.5],
      [176.2, 0, -143.8],
    ];

    children.forEach((child, idx) => {
      let existing = this.familyChildActors.find((a) => a.data.id === child.id);
      if (!existing) {
        const rig = buildFamilyChildRig({
          name: child.name,
          ageGroup: child.ageGroup,
          gender: child.gender,
          skinTone: child.skinTone,
          outfitColor: child.outfitColor,
          contactShadowTex: this.textures.contactShadow,
        });
        const spot = defaultSpots[idx % defaultSpots.length];
        const gy = groundHeightAt(spot[0], spot[2]);
        rig.group.position.set(spot[0], gy, spot[2]);
        this.scene.add(rig.group);
        existing = {
          data: { ...child },
          rig,
          basePos: [spot[0], gy, spot[2]],
          phase: idx * 1.35,
          homeRadius: child.ageGroup === 'baby' ? 0.55 : child.ageGroup === 'toddler' ? 1.8 : 2.9,
          lastMoodKey: '',
          activeAnimTimer: 0,
          activeAnimKind: null,
        };
        this.familyChildActors.push(existing);
      } else {
        existing.data = { ...child };
      }

      existing.rig.group.visible = child.id !== this.carryingChildId;
      this.drawChildMoodCanvas(existing);
    });
  }

  public playRomanceAnimation(
    kind: 'flirt' | 'kiss' | 'propose' | 'wedding' | 'date_cheers',
    partnerNpcId?: string
  ) {
    if (this.inVehicle || this.inJet) return;
    const partner = partnerNpcId
      ? this.pedestrians.find((p) => p.id === partnerNpcId)
      : this.findNearestNpc();

    if (partner) {
      // Face the partner nicely if within close range
      const dx = partner.rig.group.position.x - this.playerPos.x;
      const dz = partner.rig.group.position.z - this.playerPos.z;
      if (Math.hypot(dx, dz) < 12) {
        this.playerRotY = Math.atan2(dx, dz);
        partner.targetRotY = Math.atan2(-dx, -dz);
        partner.rig.group.rotation.y = partner.targetRotY;
      }
      partner.romanceReactTimer = kind === 'propose' || kind === 'wedding' ? 4.2 : 3.0;
      partner.romanceReactKind =
        kind === 'wedding' ? 'propose' : kind === 'date_cheers' ? 'cheers' : kind;
      partner.greetWaveTimer = 0;
    }

    if (kind === 'propose' || kind === 'wedding') {
      this.playerPose = 'propose';
      this.familyAnimTimer = 4.2;
      soundEngine.playRomanceChime(true);
    } else if (kind === 'kiss') {
      this.playerPose = 'kiss';
      this.familyAnimTimer = 2.8;
      soundEngine.playKissPop();
      soundEngine.playRomanceChime(false);
    } else {
      this.playerPose = 'flirt';
      this.familyAnimTimer = 2.5;
      soundEngine.playRomanceChime(false);
    }

    if (this.playerRig.ringBoxGroup) {
      this.playerRig.ringBoxGroup.visible = this.playerPose === 'propose';
    }

    // Emit celebratory heart-rose & gold sparkles
    const burstCount = kind === 'propose' || kind === 'wedding' ? 22 : 12;
    for (let i = 0; i < burstCount; i++) {
      this.spawnParticle(
        this.playerPos.x + (Math.random() - 0.5) * 1.4,
        this.playerPos.y + 1.4 + Math.random() * 0.8,
        this.playerPos.z + (Math.random() - 0.5) * 1.4,
        (Math.random() - 0.5) * 1.8,
        1.2 + Math.random() * 1.4,
        (Math.random() - 0.5) * 1.8,
        1.0,
        kind === 'wedding' ? 0.82 : 0.32,
        kind === 'wedding' ? 0.25 : 0.58,
        1.2
      );
    }
  }

  public playFamilyActionAnimation(
    kind: 'airplane' | 'care' | 'feed' | 'swing' | 'slide' | 'slip_slide',
    childId?: string
  ) {
    if (this.inVehicle || this.inJet) return;
    const targetActor = childId
      ? this.familyChildActors.find((a) => a.data.id === childId)
      : this.familyChildActors[0];

    if (kind === 'swing') {
      const fx = this.worldHandles.playgroundFixtures?.find((f) => f.type === 'swing');
      if (fx) {
        this.teleportTo(fx.x - 0.95, fx.z, true);
      }
      this.playerPose = 'swing';
      this.familyAnimTimer = 4.0;
      soundEngine.playBabyGiggle();
    } else if (kind === 'slip_slide') {
      const fx = this.worldHandles.playgroundFixtures?.find((f) => f.type === 'slip_slide');
      if (fx) {
        this.teleportTo(fx.x, fx.z - 2.4, true);
        this.playerRotY = 0;
      }
      this.playerPose = 'slip_slide';
      this.familyAnimTimer = 3.2;
      soundEngine.playWaterSplash();
      for (let i = 0; i < 16; i++) {
        this.spawnParticle(
          this.playerPos.x + (Math.random() - 0.5) * 1.2,
          this.playerPos.y + 0.35,
          this.playerPos.z + (Math.random() - 0.5) * 1.6,
          (Math.random() - 0.5) * 2.2,
          1.4 + Math.random() * 1.1,
          (Math.random() - 0.5) * 2.2,
          0.75,
          0.95,
          1.0,
          0.8
        );
      }
    } else if (kind === 'airplane') {
      if (targetActor && targetActor.rig.group.visible) {
        const dx = targetActor.rig.group.position.x - this.playerPos.x;
        const dz = targetActor.rig.group.position.z - this.playerPos.z;
        if (Math.hypot(dx, dz) < 15) {
          this.playerRotY = Math.atan2(dx, dz);
        }
        targetActor.activeAnimKind = 'airplane';
        targetActor.activeAnimTimer = 3.6;
        this.drawChildMoodCanvas(targetActor);
      }
      this.playerPose = 'airplane';
      this.familyAnimTimer = 3.6;
      soundEngine.playBabyGiggle();
    } else if (kind === 'slide') {
      if (targetActor) {
        targetActor.activeAnimKind = 'slide';
        targetActor.activeAnimTimer = 3.2;
      }
      this.playerPose = 'flirt';
      this.familyAnimTimer = 2.6;
      soundEngine.playBabyGiggle();
    } else {
      // care / feed
      if (targetActor && targetActor.rig.group.visible) {
        const dx = targetActor.rig.group.position.x - this.playerPos.x;
        const dz = targetActor.rig.group.position.z - this.playerPos.z;
        if (Math.hypot(dx, dz) < 14) {
          this.playerRotY = Math.atan2(dx, dz);
        }
        targetActor.activeAnimKind = kind;
        targetActor.activeAnimTimer = 2.6;
      }
      this.playerPose = 'care';
      this.familyAnimTimer = 2.6;
      soundEngine.playBabyGiggle();
    }
  }

  public toggleDance() {
    if (this.inVehicle || this.inJet || this.playerPose === 'sleep') return;
    this.playerPose = this.playerPose === 'dance' ? 'stand' : 'dance';
    this.squashY = this.playerPose === 'dance' ? 1.1 : 1.0;
  }

  public cycleCameraMode(): CameraViewMode {
    const order: CameraViewMode[] = ['outside', 'far', 'inside', 'cinematic'];
    this.cameraMode = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.emitHudSnapshot();
    return this.cameraMode;
  }

  public isCharacterSwitchActive(): boolean {
    return Boolean(this.switchTransition?.active);
  }

  public startCharacterSwitchTransition(
    targetX: number,
    targetZ: number,
    onMidpoint: () => void,
    onComplete?: () => void
  ) {
    if (this.switchTransition?.active) {
      this.switchTransition.onMidpoint();
      this.switchTransition = null;
    }
    this.carTransition = null;
    this.driverDoorOnlyOpen = false;
    this.cameraMode = 'outside';
    this.switchTransition = {
      active: true,
      elapsed: 0,
      duration: 1.95,
      startCamPos: this.camera.position.clone(),
      startLookPos: this.playerPos.clone().add(new THREE.Vector3(0, 1.4, 0)),
      fromX: this.playerPos.x,
      fromZ: this.playerPos.z,
      toX: targetX,
      toZ: targetZ,
      midpointFired: false,
      onMidpoint,
      onComplete,
    };
  }

  public syncOwnedHouses(
    ownedIds: string[],
    opts?: { castleRented?: boolean; castleWallColor?: string; ownerTitle?: string }
  ) {
    this.ownedHouseIds = new Set(ownedIds);
    this.castleRented = Boolean(opts?.castleRented);
    const castleWallHex = opts?.castleWallColor || '#f8fafc';
    const ownerTitle = opts?.ownerTitle || '{LEGEND KILLER} MANSION';

    for (const hd of this.worldHandles.houseDoors) {
      if (!hd.isPlayerHouse) continue;
      const isCastle = hd.houseId === 'polokwane_castle';
      const isOwned = this.ownedHouseIds.has(hd.houseId);
      const isRented = isCastle && this.castleRented;
      const hDef = HOUSE_CATALOG.find((h) => h.id === hd.houseId);
      const sub = isCastle
        ? isOwned
          ? `${ownerTitle} · OWNED FOREVER`
          : isRented
            ? 'RENTED SUITE · R 6,000 / MONTH'
            : 'BUY R9M FOREVER OR RENT R6,000/MO'
        : isOwned
          ? 'YOUR HOME · OPEN DOOR'
          : `FOR SALE · R ${(hDef?.price || 0).toLocaleString('en-ZA')}`;

      const mat = hd.signMesh.material as THREE.MeshBasicMaterial;
      mat.map?.dispose();
      mat.map = createSignTexture(
        isCastle && isOwned ? ownerTitle : hd.houseName.toUpperCase(),
        sub,
        isOwned || isRented ? '#064e3b' : '#0f172a',
        '#fbbf24'
      );
      mat.needsUpdate = true;

      if (isCastle && hd.wallMat) {
        hd.wallMat.color.set(castleWallHex);
      }
      if (isCastle && hd.gateSignMesh) {
        const gMat = hd.gateSignMesh.material as THREE.MeshBasicMaterial;
        gMat.map?.dispose();
        gMat.map = createSignTexture(
          isOwned ? ownerTitle : isRented ? 'CASTLE MANSION (RENTED)' : 'BIGGEST HOUSE IN LIMPOPO',
          isOwned
            ? 'PRIVATE HILLTOP ESTATE · OWNED FOREVER'
            : isRented
              ? 'RENT: R6,000 / MONTH · UPGRADE TO BUY R9M'
              : 'BUY: R9,000,000 FOREVER  |  RENT: R6,000 / MONTH',
          isOwned ? '#064e3b' : '#0f172a',
          '#facc15'
        );
        gMat.needsUpdate = true;
      }
    }
  }

  public startTestDrive(vehicleId: string) {
    if (!this.testDriveSavedVehicle) {
      this.testDriveSavedVehicle = {
        id: this.activeVehicleId,
        color: this.activeVehicleColor,
        x: this.parkedVehiclePos.x,
        z: this.parkedVehiclePos.z,
        rotY: this.parkedVehicleRotY,
      };
    }
    const vDef = VEHICLE_CATALOG.find((v) => v.id === vehicleId);
    if (!vDef) return;
    this.testDriveRemainingSec = 45;
    this.setActiveVehicle(vehicleId, vDef.defaultColor, true);
    if (!this.inVehicle) {
      this.inVehicle = true;
      this.seatPlayerInVehicle();
      this.setCarGear('D');
    }
    this.emitHudSnapshot();
  }

  public endTestDrive() {
    if (!this.testDriveSavedVehicle) return;
    const saved = this.testDriveSavedVehicle;
    this.testDriveSavedVehicle = null;
    this.testDriveRemainingSec = 0;
    if (this.inVehicle || this.carTransition) {
      this.carTransition = null;
      this.driverDoorOnlyOpen = false;
      this.inVehicle = false;
      this.standPlayerOnGround();
    }
    this.parkedVehiclePos.set(saved.x, groundHeightAt(saved.x, saved.z), saved.z);
    this.parkedVehicleRotY = saved.rotY;
    this.setActiveVehicle(saved.id, saved.color, false);
    this.callbacks.onTestDriveEnd?.();
    this.emitHudSnapshot();
  }

  private findNearestHouseDoor(): HouseDoorHandle | null {
    if (this.inVehicle || this.inJet) return null;
    let best: HouseDoorHandle | null = null;
    let bestDist = 4.5;
    for (const hd of this.worldHandles.houseDoors) {
      const doorWorldX = hd.cx;
      const doorWorldZ = hd.cz - hd.halfD;
      const d = Math.hypot(this.playerPos.x - doorWorldX, this.playerPos.z - doorWorldZ);
      const dy = Math.abs(this.playerPos.y - hd.groundY);
      if (d < bestDist && dy < 3.5) {
        bestDist = d;
        best = hd;
      }
    }
    return best;
  }

  private findInsideHouse(): { hd: HouseDoorHandle; fixture: HouseFixtureType | null } | null {
    if (this.inVehicle || this.inJet) return null;
    for (const hd of this.worldHandles.houseDoors) {
      if (
        Math.abs(this.playerPos.x - hd.cx) < hd.halfW - 0.3 &&
        Math.abs(this.playerPos.z - hd.cz) < hd.halfD - 0.3 &&
        Math.abs(this.playerPos.y - hd.groundY) < 10
      ) {
        const fixtures: Array<[HouseFixtureType, [number, number, number] | undefined]> = [
          ['bed', hd.bedPos],
          ['couch', hd.couchPos],
          ['tv', hd.tvPos],
          ['kitchen', hd.kitchenPos],
          ['bathroom', hd.bathPos],
          ['wardrobe', hd.wardrobePos],
          ['gym', hd.gymPos],
          ['cinema', hd.cinemaPos],
          ['office', hd.officePos],
        ];
        let bestFix: HouseFixtureType | null = null;
        let bestDist = 3.2;
        for (const [fType, fPos] of fixtures) {
          if (!fPos) continue;
          const d = Math.hypot(this.playerPos.x - fPos[0], this.playerPos.z - fPos[2]);
          const dy = Math.abs(this.playerPos.y - fPos[1]);
          if (d < bestDist && dy < 2.6) {
            bestDist = d;
            bestFix = fType;
          }
        }
        return { hd, fixture: bestFix };
      }
      // Also detect Castle Outside Yard Fixtures (Pool, Football Field, Helipad, Jet Pad)
      if (hd.houseId === 'polokwane_castle') {
        const yardFixtures: Array<[HouseFixtureType, [number, number, number] | undefined]> = [
          ['pool', hd.poolPos],
          ['football', hd.footballPos],
          ['helipad', hd.helipadPos],
          ['jet_pad', hd.jetPadPos],
        ];
        for (const [fType, fPos] of yardFixtures) {
          if (!fPos) continue;
          if (
            Math.hypot(this.playerPos.x - fPos[0], this.playerPos.z - fPos[2]) < 5.5 &&
            Math.abs(this.playerPos.y - fPos[1]) < 4
          ) {
            return { hd, fixture: fType };
          }
        }
      }
    }
    return null;
  }

  public toggleNearbyHouseDoor() {
    const hd = this.findNearestHouseDoor();
    if (!hd) return;
    if (hd.isPlayerHouse) {
      if (hd.houseId === 'polokwane_castle') {
        const canEnter = this.ownedHouseIds.has('polokwane_castle') || this.castleRented;
        if (!canEnter) {
          soundEngine.playLockChirp(true);
          this.callbacks.onBuyOrRentCastlePrompt?.();
          return;
        }
      }
      hd.open = !hd.open;
      soundEngine.playIndicatorClick(hd.open);
      this.callbacks.onHouseDoorFeedback?.(
        hd.open ? `${hd.houseName} door opened — walk right in!` : `${hd.houseName} door closed.`
      );
      this.emitHudSnapshot();
    } else {
      soundEngine.playLockChirp(true);
      this.callbacks.onHouseDoorFeedback?.(
        'LOCKED! THIS IS NOT YOUR HOUSE! Press KNOCK first to ask the owner.'
      );
    }
  }

  public knockOnNearbyHouseDoor(friendIds: string[]) {
    const hd = this.findNearestHouseDoor();
    if (!hd || hd.isPlayerHouse || this.pendingKnockHouseId) return;
    this.pendingKnockHouseId = hd.houseId;
    soundEngine.playIndicatorClick(true);
    this.callbacks.onHouseDoorFeedback?.('Knock Knock Knock! Waiting for someone inside...');
    this.emitHudSnapshot();

    if (this.knockTimeoutId !== null) clearTimeout(this.knockTimeoutId);
    this.knockTimeoutId = window.setTimeout(() => {
      this.knockTimeoutId = null;
      this.pendingKnockHouseId = null;
      const knowsYou =
        hd.ownerRelationship === 'family' ||
        hd.ownerRelationship === 'best_friend' ||
        hd.ownerRelationship === 'partner' ||
        (hd.ownerNpcId ? friendIds.includes(hd.ownerNpcId) : false);
      if (knowsYou) {
        hd.open = true;
        soundEngine.playPurchase();
        this.callbacks.onHouseDoorFeedback?.(
          `${hd.ownerName} opened the door: "Come in! Make yourself at home!"`
        );
      } else {
        hd.open = false;
        soundEngine.playLockChirp(true);
        this.callbacks.onHouseDoorFeedback?.(
          `${hd.ownerName}: "I don't know you! Go away!" (Door stayed locked)`
        );
      }
      this.emitHudSnapshot();
    }, 1500);
  }

  public toggleCastleFloor() {
    if (this.inVehicle || this.inJet) return;
    const castle = this.worldHandles.houseDoors.find((h) => h.houseId === 'polokwane_castle');
    if (!castle) return;
    if (Math.hypot(this.playerPos.x - castle.cx, this.playerPos.z - castle.cz) > 22) return;
    this.castleFloor = this.castleFloor === 1 ? 2 : 1;
    const targetY = this.castleFloor === 2 ? castle.groundY + 7.1 : castle.groundY + 0.16;
    this.playerPos.set(castle.cx + 2.0, targetY, castle.cz + 1.5);
    this.playerRig.group.position.copy(this.playerPos);
    soundEngine.playIndicatorClick(true);
    this.callbacks.onHouseDoorFeedback?.(
      this.castleFloor === 2
        ? 'Upstairs Castle Floor 2: 10 Bedrooms, 10 Bathrooms, Office & Polokwane Balcony!'
        : 'Downstairs Castle Floor 1: Cinema, Gym, Lounge, Kitchen & 10-Car Garage!'
    );
    this.emitHudSnapshot();
  }

  // Private Jet Methods (Wave B)
  public syncActiveJet(jetId: string | null, atLocation: 'polokwane_airport' | 'bela_airport' | 'thohoyandou_airport' | 'polokwane_castle' = 'polokwane_airport') {
    if (!jetId) {
      if (this.jetRig) {
        this.scene.remove(this.jetRig.group);
        this.jetRig = null;
      }
      this.jetId = null;
      this.inJet = false;
      return;
    }
    const jDef = JET_CATALOG.find((j) => j.id === jetId);
    if (!jDef) return;
    if (this.jetId !== jetId || !this.jetRig) {
      if (this.jetRig) this.scene.remove(this.jetRig.group);
      this.jetRig = buildPrivateJetGroup(jDef, this.textures);
      this.jetId = jetId;
      this.scene.add(this.jetRig.group);
    }
    if (!this.inJet) {
      if (atLocation === 'polokwane_castle') {
        this.jetPos.set(82, groundHeightAt(82, -245), -245);
      } else {
        const ap = AIRPORT_CATALOG.find((a) => a.id === atLocation) || AIRPORT_CATALOG[0];
        this.jetPos.set(ap.jetSpawnPoint[0], groundHeightAt(ap.jetSpawnPoint[0], ap.jetSpawnPoint[2]), ap.jetSpawnPoint[2]);
      }
      this.jetRotY = Math.PI / 2;
      this.jetPitch = 0;
      this.jetRoll = 0;
      this.jetRig.group.position.copy(this.jetPos);
      this.jetRig.group.rotation.set(0, this.jetRotY, 0);
    }
  }

  public enterExitJet() {
    if (!this.jetRig || !this.jetId) return;
    if (this.inJet) {
      this.inJet = false;
      this.jetAutopilot = null;
      this.jetVel = 0;
      const gnd = groundHeightAt(this.jetPos.x, this.jetPos.z);
      this.jetPos.y = gnd;
      this.jetRig.group.position.copy(this.jetPos);
      this.jetRig.group.rotation.set(0, this.jetRotY, 0);
      this.playerPos.set(this.jetPos.x - 4.2, groundHeightAt(this.jetPos.x - 4.2, this.jetPos.z), this.jetPos.z);
      this.standPlayerOnGround();
      soundEngine.updateEngine(false, 0, 0);
      this.emitHudSnapshot();
    } else if (!this.inVehicle) {
      const d = Math.hypot(this.playerPos.x - this.jetPos.x, this.playerPos.z - this.jetPos.z);
      if (d <= 9.5) {
        this.inJet = true;
        this.jetSeatView = 'outside';
        this.playerRig.group.visible = false;
        this.playerPos.copy(this.jetPos);
        this.playerRotY = this.jetRotY;
        soundEngine.playStarter();
        this.emitHudSnapshot();
      }
    }
  }

  public setJetSeatView(view: JetSeatView) {
    this.jetSeatView = view;
    this.emitHudSnapshot();
  }

  public flyJetAutopilot(destId: string) {
    if (!this.inJet || !this.jetRig) return;
    if (destId === 'polokwane_castle') {
      this.jetAutopilot = { x: 82, z: -245, label: 'Polokwane Hilltop Castle Pad' };
    } else if (destId === 'musina_border') {
      this.jetAutopilot = { x: 0, z: -325, label: 'Musina Border Airstrip' };
    } else {
      const ap = AIRPORT_CATALOG.find((a) => a.id === destId) || AIRPORT_CATALOG[0];
      this.jetAutopilot = { x: ap.jetSpawnPoint[0], z: ap.jetSpawnPoint[2], label: ap.name };
    }
    soundEngine.playIndicatorClick(true);
    this.emitHudSnapshot();
  }

  public cancelJetAutopilot() {
    this.jetAutopilot = null;
    this.emitHudSnapshot();
  }

  public teleportTo(x: number, z: number, withVehicle = true) {
    const safeX = THREE.MathUtils.clamp(x, -WORLD_BOUND + 10, WORLD_BOUND - 10);
    const safeZ = THREE.MathUtils.clamp(z, -WORLD_BOUND + 10, WORLD_BOUND - 10);
    this.castleFloor = 1;
    this.playerPos.set(safeX, groundHeightAt(safeX, safeZ), safeZ);
    if (!this.inVehicle && !this.inJet) {
      this.playerRig.group.position.copy(this.playerPos);
    }
    this.playerVel = 0;
    this.moveHeading = this.playerRotY;
    this.camYaw = this.playerRotY;
    this.targetCamYaw = this.playerRotY;
    this.camYawVel = 0;
    this.camPitchVel = 0;

    if (withVehicle) {
      const vx = this.inVehicle ? safeX : safeX + 5;
      const vz = safeZ;
      this.parkedVehiclePos.set(vx, groundHeightAt(vx, vz), vz);
      this.parkedVehicleRig.group.position.copy(this.parkedVehiclePos);
    }
  }

  public setMission(mission: ActiveMission | null) {
    this.activeMission = mission;
    if (!mission) {
      this.worldHandles.checkpointGroup.visible = false;
      return;
    }
    const cp = mission.checkpoints[mission.checkpointIndex];
    if (cp) {
      this.worldHandles.checkpointGroup.position.set(cp.x, groundHeightAt(cp.x, cp.z), cp.z);
      this.worldHandles.checkpointGroup.visible = true;
    } else {
      this.worldHandles.checkpointGroup.visible = false;
    }
  }

  private initCareerBeacon() {
    const grp = new THREE.Group();
    grp.visible = false;

    const ringGeo = new THREE.TorusGeometry(2.1, 0.14, 10, 32);
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#f59e0b',
      emissiveIntensity: 1.6,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.18;
    grp.add(ring);

    const beamMat = new THREE.MeshBasicMaterial({
      color: '#facc15',
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 14, 18, 1, true), beamMat);
    beam.position.y = 7.0;
    grp.add(beam);

    // Waiting Taxi Passenger (red jacket + blue jeans) with Blue Rolling Suitcase
    const paxRig = buildCharacterGroup(
      {
        gender: 'girl',
        heightScale: 1.04,
        buildScale: 0.96,
        skinTone: '#8D5524',
        hairstyle: 'locs',
        hairColor: '#3b1c0a',
        outfit: 'kasi_hoodie',
        topColor: '#e11d48',
        pantsColor: '#1d4ed8',
        shoeColor: '#d97706',
        hasSunglasses: false,
        hasChain: false,
      },
      this.textures.contactShadow,
      this.textures
    );
    paxRig.group.position.set(1.3, 0, 0.4);
    grp.add(paxRig.group);

    const suitcase = new THREE.Group();
    const bagMat = new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.45, metalness: 0.15 });
    const bagBody = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.56, 0.24), bagMat);
    bagBody.position.y = 0.32;
    const bagHandle = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.28, 0.04),
      new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.7 })
    );
    bagHandle.position.set(0, 0.72, -0.06);
    suitcase.add(bagBody, bagHandle);
    suitcase.position.set(0.75, 0, 0.65);
    grp.add(suitcase);

    this.scene.add(grp);
    this.careerBeaconGroup = grp;
    this.careerRingMesh = ring;
    this.careerBeamMat = beamMat;
    this.careerPassengerRig = paxRig;
    this.careerSuitcaseGroup = suitcase;
  }

  public setCareerMarker(
    marker: {
      kind: 'taxi_pickup' | 'taxi_dropoff' | 'police_dispatch';
      x: number;
      z: number;
    } | null
  ) {
    this.careerMarker = marker;
    if (!this.careerBeaconGroup) return;
    if (!marker) {
      this.careerBeaconGroup.visible = false;
      return;
    }
    const gy = groundHeightAt(marker.x, marker.z);
    this.careerBeaconGroup.position.set(marker.x, gy, marker.z);
    this.careerBeaconGroup.visible = true;

    const hex =
      marker.kind === 'taxi_pickup'
        ? '#facc15'
        : marker.kind === 'taxi_dropoff'
          ? '#10b981'
          : '#3b82f6';
    if (this.careerRingMesh) {
      const m = this.careerRingMesh.material as THREE.MeshStandardMaterial;
      m.color.set(hex);
      m.emissive.set(hex);
    }
    if (this.careerBeamMat) {
      this.careerBeamMat.color.set(hex);
    }
    if (this.careerPassengerRig) {
      this.careerPassengerRig.group.visible = marker.kind === 'taxi_pickup';
    }
    if (this.careerSuitcaseGroup) {
      this.careerSuitcaseGroup.visible = marker.kind === 'taxi_pickup';
    }
  }

  public setPaused(paused: boolean) {
    this.paused = paused;
    if (paused) {
      this.keys.clear();
      this.touchControls.forward = 0;
      this.touchControls.turn = 0;
      this.walkJoystick.x = 0;
      this.walkJoystick.y = 0;
      this.touchSprintActive = false;
      this.touchGasActive = false;
      this.touchBrakeActive = false;
      this.touchSteerValue = 0;
      this.cameraPointerId = null;
      this.activeTouchPointers.clear();
      this.lastPinchDist = null;
      this.camYawVel = 0;
      this.camPitchVel = 0;
      soundEngine.updateEngine(false, 0, 0);
      soundEngine.updateTireScreech(0);
      soundEngine.updateWind(0);
      soundEngine.setRadioState(this.radioStation, false);
    } else {
      soundEngine.setRadioState(this.radioStation, this.inVehicle && this.carEngineOn);
    }
  }

  public setTouchControl(forward: number, turn: number) {
    this.touchControls.forward = forward;
    this.touchControls.turn = turn;
  }

  public setWalkJoystick(x: number, y: number) {
    this.walkJoystick.x = THREE.MathUtils.clamp(x, -1, 1);
    this.walkJoystick.y = THREE.MathUtils.clamp(y, -1, 1);
  }

  public setTouchSprint(active: boolean) {
    this.touchSprintActive = active;
  }

  public setCameraSettings(opts: {
    sensitivity?: number;
    invertY?: boolean;
    autoCenter?: boolean;
    distanceScale?: number;
  }) {
    if (typeof opts.sensitivity === 'number') {
      this.cameraSensitivity = THREE.MathUtils.clamp(opts.sensitivity, 0.3, 2.5);
    }
    if (typeof opts.invertY === 'boolean') {
      this.cameraInvertY = opts.invertY;
    }
    if (typeof opts.autoCenter === 'boolean') {
      this.cameraAutoCenter = opts.autoCenter;
    }
    if (typeof opts.distanceScale === 'number') {
      this.cameraDistanceScale = THREE.MathUtils.clamp(opts.distanceScale, 0.65, 1.65);
    }
  }

  public recenterCamera() {
    let diff = this.playerRotY - this.targetCamYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.targetCamYaw += diff;
    this.targetCamPitch = 0.13;
    this.camYawVel = 0;
    this.camPitchVel = 0;
    this.lastSwipeTimestamp = 0;
  }

  private computeVehicleWorldPoint(lx: number, ly: number, lz: number): [number, number, number] {
    const cosY = Math.cos(this.parkedVehicleRotY);
    const sinY = Math.sin(this.parkedVehicleRotY);
    const wx = this.parkedVehiclePos.x + lx * cosY + lz * sinY;
    const wz = this.parkedVehiclePos.z - lx * sinY + lz * cosY;
    const wy = this.parkedVehiclePos.y + ly;
    return [wx, wy, wz];
  }

  public toggleVehicle() {
    if (this.carTransition) return;
    const vehDef = VEHICLE_CATALOG.find((v) => v.id === this.activeVehicleId) || VEHICLE_CATALOG[1] || VEHICLE_CATALOG[0];
    const isCycle = vehDef.category === 'bike';
    const [sx, sy, sz] = this.parkedVehicleRig.driverSeatOffset;
    const [seatWorldX, seatWorldY, seatWorldZ] = this.computeVehicleWorldPoint(sx, sy - 0.82, sz);
    const [doorX, , doorZ] = this.computeVehicleWorldPoint(isCycle ? -1.1 : -1.68, 0, sz);

    if (this.inVehicle) {
      this.carBoosting = false;
      this.touchBoostActive = false;
      this.touchGasActive = false;
      this.touchBrakeActive = false;
      this.touchSteerValue = 0;
      this.selectedGear = 'P';
      this.carGear = 'P';
      this.carGearNumber = 0;
      this.carGearLabel = 'P';
      this.carHandbrake = true;
      this.wheeliePitch = 0;
      this.carDoorsOpen = false;
      this.doorAutoCloseTimer = 0;
      this.headlightSpot.intensity = 0;
      soundEngine.updateTireScreech(0);
      soundEngine.updateWind(0);

      // Start GTA San Andreas-style animated exit sequence
      this.carTransition = {
        mode: 'exit',
        phase: isCycle ? 'slide' : 'door',
        timer: 0,
        duration: isCycle ? 0.34 : 0.24,
        startX: this.playerPos.x,
        startZ: this.playerPos.z,
        doorX,
        doorZ,
        seatWorldX,
        seatWorldY,
        seatWorldZ,
        startRotY: this.parkedVehicleRotY,
        walkPhase: 0,
        isCycle,
      };
      if (!isCycle) {
        this.driverDoorOnlyOpen = true;
        soundEngine.playIndicatorClick(true);
      } else {
        this.inVehicle = false;
        this.playerPos.set(seatWorldX, seatWorldY, seatWorldZ);
        this.standPlayerOnGround();
        soundEngine.updateEngine(false, 0, 0);
        soundEngine.setRadioState(this.radioStation, false);
      }
      this.emitHudSnapshot();
      return;
    }

    const dist = Math.hypot(
      this.playerPos.x - this.parkedVehiclePos.x,
      this.playerPos.z - this.parkedVehiclePos.z
    );
    if (dist <= 7.5 && !this.inJet) {
      if (this.carLocked) {
        this.carLocked = false;
        this.lockFlashTimer = 0.45;
        soundEngine.playLockChirp(false);
      }
      this.playerPose = 'stand';
      this.playerVel = 0;
      this.touchGasActive = false;
      this.touchBrakeActive = false;
      this.touchSteerValue = 0;
      this.touchBoostActive = false;
      this.carDoorsOpen = false;
      this.doorAutoCloseTimer = 0;

      const walkDist = Math.hypot(doorX - this.playerPos.x, doorZ - this.playerPos.z);
      const walkDuration = walkDist < 0.35 ? 0.08 : THREE.MathUtils.clamp(walkDist / 6.2, 0.22, 0.92);

      this.carTransition = {
        mode: 'enter',
        phase: 'walk',
        timer: 0,
        duration: walkDuration,
        startX: this.playerPos.x,
        startZ: this.playerPos.z,
        doorX,
        doorZ,
        seatWorldX,
        seatWorldY,
        seatWorldZ,
        startRotY: this.playerRotY,
        walkPhase: 0,
        isCycle,
      };
      this.emitHudSnapshot();
    }
  }

  private updateCarTransition(dt: number): boolean {
    const ct = this.carTransition;
    if (!ct) return false;

    ct.timer += dt;
    const t = Math.min(1, ct.timer / Math.max(0.01, ct.duration));
    const smoothT = t * t * (3 - 2 * t);

    // Keep car smoothly decelerating to a halt during exit
    if (ct.mode === 'exit' && Math.abs(this.playerVel) > 0.05) {
      this.playerVel = THREE.MathUtils.damp(this.playerVel, 0, 10, dt);
      const fx = Math.sin(this.moveHeading) * this.playerVel * dt;
      const fz = Math.cos(this.moveHeading) * this.playerVel * dt;
      const [rx, rz] = this.resolveCollisions(this.parkedVehiclePos.x + fx, this.parkedVehiclePos.z + fz, 1.85);
      this.parkedVehiclePos.set(rx, groundHeightAt(rx, rz), rz);
      this.parkedVehicleRig.group.position.copy(this.parkedVehiclePos);
      // Recompute fresh door/seat anchors while car slows
      const [sx, sy, sz] = this.parkedVehicleRig.driverSeatOffset;
      const [swx, swy, swz] = this.computeVehicleWorldPoint(sx, sy - 0.82, sz);
      const [dx, , dz] = this.computeVehicleWorldPoint(ct.isCycle ? -1.1 : -1.68, 0, sz);
      ct.seatWorldX = swx;
      ct.seatWorldY = swy;
      ct.seatWorldZ = swz;
      ct.doorX = dx;
      ct.doorZ = dz;
    }

    // Recompute seat/door anchor smoothly on enter too
    const facingInYaw = this.parkedVehicleRotY + Math.PI / 2;
    const facingOutYaw = this.parkedVehicleRotY - Math.PI / 2;

    if (ct.mode === 'enter') {
      if (ct.phase === 'walk') {
        const px = THREE.MathUtils.lerp(ct.startX, ct.doorX, smoothT);
        const pz = THREE.MathUtils.lerp(ct.startZ, ct.doorZ, smoothT);
        const py = groundHeightAt(px, pz);
        this.playerPos.set(px, py, pz);
        const dx = ct.doorX - ct.startX;
        const dz = ct.doorZ - ct.startZ;
        if (Math.hypot(dx, dz) > 0.25) {
          const walkYaw = Math.atan2(dx, dz);
          let diff = walkYaw - this.playerRotY;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.playerRotY += diff * Math.min(1, dt * 14);
        }
        ct.walkPhase += dt * 12.5;
        const swing = Math.sin(ct.walkPhase) * 0.65;
        this.playerRig.group.position.set(px, py, pz);
        this.playerRig.group.rotation.set(0, this.playerRotY, 0);
        this.playerRig.leftLeg.rotation.set(swing, 0, 0);
        this.playerRig.rightLeg.rotation.set(-swing, 0, 0);
        this.playerRig.leftArm.rotation.set(-swing * 0.72, 0, 0);
        this.playerRig.rightArm.rotation.set(swing * 0.72, 0, 0);
        this.playerRig.headGroup.rotation.set(0, 0, 0);
        this.isMoving = true;

        if (t >= 1) {
          ct.timer = 0;
          if (ct.isCycle) {
            ct.phase = 'slide';
            ct.duration = 0.34;
            if (this.weaponMesh) this.weaponMesh.visible = false;
            this.playerRig.shadowPlane.visible = false;
          } else {
            ct.phase = 'door';
            ct.duration = 0.28;
            this.driverDoorOnlyOpen = true;
            soundEngine.playIndicatorClick(true);
          }
        }
      } else if (ct.phase === 'door') {
        this.isMoving = false;
        let diff = facingInYaw - this.playerRotY;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerRotY += diff * Math.min(1, dt * 14);
        this.playerRig.group.rotation.set(0, this.playerRotY, 0);
        this.playerRig.group.position.set(ct.doorX, groundHeightAt(ct.doorX, ct.doorZ), ct.doorZ);
        // Reach right hand forward to grab door handle and pull it open
        const reach = Math.sin(smoothT * Math.PI);
        this.playerRig.rightArm.rotation.set(-1.15 * reach, 0, -0.18 * reach);
        this.playerRig.leftArm.rotation.set(0, 0, 0);
        this.playerRig.leftLeg.rotation.set(THREE.MathUtils.damp(this.playerRig.leftLeg.rotation.x, 0, 12, dt), 0, 0);
        this.playerRig.rightLeg.rotation.set(THREE.MathUtils.damp(this.playerRig.rightLeg.rotation.x, 0, 12, dt), 0, 0);

        if (t >= 1) {
          ct.phase = 'slide';
          ct.timer = 0;
          ct.duration = 0.42;
          if (this.weaponMesh) this.weaponMesh.visible = false;
          this.playerRig.shadowPlane.visible = false;
        }
      } else if (ct.phase === 'slide') {
        this.isMoving = false;
        const doorGndY = groundHeightAt(ct.doorX, ct.doorZ);
        const hopY = ct.isCycle ? Math.sin(smoothT * Math.PI) * 0.58 : -Math.sin(smoothT * Math.PI) * 0.14;
        const px = THREE.MathUtils.lerp(ct.doorX, ct.seatWorldX, smoothT);
        const py = THREE.MathUtils.lerp(doorGndY, ct.seatWorldY, smoothT) + hopY;
        const pz = THREE.MathUtils.lerp(ct.doorZ, ct.seatWorldZ, smoothT);
        this.playerPos.set(px, Math.max(doorGndY - 0.15, py), pz);

        let yawDiff = this.parkedVehicleRotY - this.playerRotY;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        this.playerRotY += yawDiff * Math.min(1, dt * 12);

        this.playerRig.group.position.set(px, py, pz);
        this.playerRig.group.rotation.set(
          ct.isCycle ? 0.12 * Math.sin(smoothT * Math.PI) : 0.24 * Math.sin(smoothT * Math.PI),
          this.playerRotY,
          0
        );
        this.playerRig.leftLeg.rotation.set(THREE.MathUtils.lerp(0, -1.52, smoothT), 0, 0);
        this.playerRig.rightLeg.rotation.set(THREE.MathUtils.lerp(0, -1.52, smoothT), 0, 0);
        this.playerRig.leftArm.rotation.set(THREE.MathUtils.lerp(0, -1.16, smoothT), 0, 0);
        this.playerRig.rightArm.rotation.set(THREE.MathUtils.lerp(-0.4, -1.16, smoothT), 0, 0);

        if (t >= 1) {
          // Seat player in car, start engine, close driver door!
          this.inVehicle = true;
          this.playerVel = 0;
          this.selectedGear = 'D';
          this.carGear = 'D';
          this.carGearNumber = 1;
          this.carGearLabel = 'D1';
          this.carHandbrake = false;
          this.carEngineOn = true;
          this.carRpm = 950;
          this.playerPos.copy(this.parkedVehiclePos);
          this.playerRotY = this.parkedVehicleRotY;
          this.moveHeading = this.parkedVehicleRotY;
          this.seatPlayerInVehicle();
          soundEngine.playStarter();
          soundEngine.setRadioState(this.radioStation, !this.paused && this.carEngineOn);
          if (!ct.isCycle) {
            ct.phase = 'close';
            ct.timer = 0;
            ct.duration = 0.24;
            this.driverDoorOnlyOpen = false;
            soundEngine.playIndicatorClick(false);
          } else {
            this.carTransition = null;
          }
          this.emitHudSnapshot();
        }
      } else if (ct.phase === 'close') {
        if (t >= 1) {
          this.carTransition = null;
          this.emitHudSnapshot();
        }
      }
    } else {
      // EXIT sequence
      if (ct.phase === 'door') {
        this.isMoving = false;
        this.playerRig.headGroup.rotation.y = THREE.MathUtils.damp(
          this.playerRig.headGroup.rotation.y,
          0.55,
          10,
          dt
        );
        if (t >= 1) {
          this.inVehicle = false;
          this.carRpm = 0;
          soundEngine.updateEngine(false, 0, 0);
          soundEngine.setRadioState(this.radioStation, false);
          this.playerPos.set(ct.seatWorldX, ct.seatWorldY, ct.seatWorldZ);
          this.standPlayerOnGround();
          this.playerRig.leftLeg.rotation.set(-1.52, 0, 0);
          this.playerRig.rightLeg.rotation.set(-1.52, 0, 0);
          this.playerRig.leftArm.rotation.set(-1.16, 0, 0);
          this.playerRig.rightArm.rotation.set(-1.16, 0, 0);
          if (this.weaponMesh) this.weaponMesh.visible = false;
          this.playerRig.shadowPlane.visible = false;
          ct.phase = 'slide';
          ct.timer = 0;
          ct.duration = 0.4;
          this.emitHudSnapshot();
        }
      } else if (ct.phase === 'slide') {
        this.isMoving = false;
        const doorGndY = groundHeightAt(ct.doorX, ct.doorZ);
        const hopY = ct.isCycle ? Math.sin(smoothT * Math.PI) * 0.52 : -Math.sin(smoothT * Math.PI) * 0.1;
        const px = THREE.MathUtils.lerp(ct.seatWorldX, ct.doorX, smoothT);
        const py = THREE.MathUtils.lerp(ct.seatWorldY, doorGndY, smoothT) + hopY;
        const pz = THREE.MathUtils.lerp(ct.seatWorldZ, ct.doorZ, smoothT);
        this.playerPos.set(px, doorGndY, pz);

        const targetYaw = THREE.MathUtils.lerp(this.parkedVehicleRotY, facingOutYaw, smoothT);
        this.playerRotY = targetYaw;
        this.playerRig.group.position.set(px, py, pz);
        this.playerRig.group.rotation.set(0.2 * Math.sin(smoothT * Math.PI), this.playerRotY, 0);
        this.playerRig.leftLeg.rotation.set(THREE.MathUtils.lerp(-1.52, 0, smoothT), 0, 0);
        this.playerRig.rightLeg.rotation.set(THREE.MathUtils.lerp(-1.52, 0, smoothT), 0, 0);
        this.playerRig.leftArm.rotation.set(THREE.MathUtils.lerp(-1.16, 0, smoothT), 0, 0);
        this.playerRig.rightArm.rotation.set(THREE.MathUtils.lerp(-1.16, 0, smoothT), 0, 0);

        if (t >= 1) {
          this.playerPos.set(ct.doorX, doorGndY, ct.doorZ);
          this.standPlayerOnGround();
          this.squashY = 0.9;
          if (!ct.isCycle) {
            ct.phase = 'close';
            ct.timer = 0;
            ct.duration = 0.24;
            this.driverDoorOnlyOpen = false;
            soundEngine.playIndicatorClick(false);
          } else {
            this.carTransition = null;
          }
          this.emitHudSnapshot();
        }
      } else if (ct.phase === 'close') {
        this.playerRig.group.position.set(ct.doorX, groundHeightAt(ct.doorX, ct.doorZ), ct.doorZ);
        this.playerRig.group.rotation.set(0, this.playerRotY, 0);
        if (t >= 1) {
          this.carTransition = null;
          this.emitHudSnapshot();
        }
      }
    }

    return true;
  }

  public honkHorn() {
    if (!this.inVehicle) return;
    soundEngine.playHorn(this.activeVehicleId === 'taxi_quantum');
    this.callbacks.onHornTriggered?.();

    const now = performance.now();
    if (now - this.lastHornShoutAt > 3000) {
      let closest: PedestrianNpc | null = null;
      let bestDist = 18;
      for (const ped of this.pedestrians) {
        if (ped.koRemaining > 0 || !ped.rig.group.visible) continue;
        const d = Math.hypot(
          ped.rig.group.position.x - this.playerPos.x,
          ped.rig.group.position.z - this.playerPos.z
        );
        if (d < bestDist) {
          bestDist = d;
          closest = ped;
        }
      }
      if (closest) {
        this.lastHornShoutAt = now;
        closest.rig.group.rotation.y = Math.atan2(
          this.playerPos.x - closest.rig.group.position.x,
          this.playerPos.z - closest.rig.group.position.z
        );
        closest.greetWaveTimer = 1.4;
        this.emitNpcVoice(closest, 'shout_horn', true);
      }
    }
  }

  public toggleEngine() {
    if (!this.inVehicle) return;
    this.carEngineOn = !this.carEngineOn;
    if (this.carEngineOn) {
      this.carRpm = 900;
      soundEngine.playStarter();
      soundEngine.setRadioState(this.radioStation, !this.paused);
    } else {
      this.carRpm = 0;
      soundEngine.updateEngine(false, 0, 0);
      soundEngine.setRadioState(this.radioStation, false);
    }
  }

  public setRadioStation(station: RadioStationId) {
    this.radioStation = station;
    soundEngine.setRadioState(station, this.inVehicle && !this.paused && this.carEngineOn);
    soundEngine.playIndicatorClick(station !== 'off');
  }

  public cycleRadioStation(): RadioStationId {
    const order: RadioStationId[] = [
      'amapiano',
      'kwaito',
      'gqom',
      'hiphop',
      'gospel',
      'venda',
      'pedi',
      'tsonga',
      'off',
    ];
    const next = order[(order.indexOf(this.radioStation) + 1) % order.length];
    this.setRadioStation(next);
    return next;
  }

  public cycleHeadlights() {
    const order: Array<'auto' | 'low' | 'high' | 'off'> = ['auto', 'low', 'high', 'off'];
    this.carHeadlightMode = order[(order.indexOf(this.carHeadlightMode) + 1) % order.length];
    soundEngine.playIndicatorClick(true);
  }

  public toggleLeftSignal() {
    this.carLeftSignal = !this.carLeftSignal;
    if (this.carLeftSignal) {
      this.carRightSignal = false;
      this.carHazards = false;
      this.blinkerOn = true;
      this.blinkerTimer = 0;
    }
    soundEngine.playIndicatorClick(this.carLeftSignal);
  }

  public toggleRightSignal() {
    this.carRightSignal = !this.carRightSignal;
    if (this.carRightSignal) {
      this.carLeftSignal = false;
      this.carHazards = false;
      this.blinkerOn = true;
      this.blinkerTimer = 0;
    }
    soundEngine.playIndicatorClick(this.carRightSignal);
  }

  public toggleHazards() {
    this.carHazards = !this.carHazards;
    if (this.carHazards) {
      this.carLeftSignal = false;
      this.carRightSignal = false;
      this.blinkerOn = true;
      this.blinkerTimer = 0;
    }
    soundEngine.playIndicatorClick(this.carHazards);
  }

  public toggleWipers() {
    const currentlyActive =
      this.carWipersManual !== null ? this.carWipersManual : this.rainFactor > 0.25;
    this.carWipersManual = !currentlyActive;
    soundEngine.playIndicatorClick(this.carWipersManual);
  }

  public toggleDoors() {
    if (Math.abs(this.playerVel) > 2.5) return;
    this.carDoorsOpen = !this.carDoorsOpen;
    if (this.carDoorsOpen && this.carLocked) {
      this.carLocked = false;
    }
    soundEngine.playIndicatorClick(this.carDoorsOpen);
  }

  public toggleLock() {
    this.carLocked = !this.carLocked;
    if (this.carLocked) {
      this.carDoorsOpen = false;
    }
    this.lockFlashTimer = this.carLocked ? 0.25 : 0.45;
    soundEngine.playLockChirp(this.carLocked);
  }

  public setCarGear(gear: 'D' | 'N' | 'P' | 'R') {
    if (!this.inVehicle) return;
    this.selectedGear = gear;
    this.carGear = gear;
    this.carHandbrake = gear === 'P';
    if (gear === 'P') {
      this.carGearNumber = 0;
      this.carGearLabel = 'P';
    } else if (gear === 'N') {
      this.carGearNumber = 0;
      this.carGearLabel = 'N';
    } else if (gear === 'R') {
      this.carGearNumber = -1;
      this.carGearLabel = 'R';
    } else {
      this.carGearNumber = Math.max(1, this.carGearNumber);
      this.carGearLabel = `D${this.carGearNumber}`;
    }
    soundEngine.playIndicatorClick(true);
    this.emitHudSnapshot();
  }

  public toggleHandbrake() {
    this.setCarGear(this.selectedGear === 'P' ? 'D' : 'P');
  }

  public setTouchBoost(active: boolean) {
    this.touchBoostActive = active;
  }

  public setTouchGas(active: boolean) {
    this.touchGasActive = active;
  }

  public setTouchBrake(active: boolean) {
    this.touchBrakeActive = active;
  }

  public setTouchSteer(steer: number) {
    this.touchSteerValue = THREE.MathUtils.clamp(steer, -1, 1);
  }

  public refuelCar() {
    this.carFuel = 100;
    this.carBoost = 100;
    soundEngine.playRefuel();
  }

  public triggerInteract() {
    const inside = this.findInsideHouse();
    if (inside && inside.fixture) {
      this.callbacks.onInteractHouseFixture?.(inside.fixture, inside.hd.houseId, inside.hd.houseName);
      return;
    }
    const nearby = this.findNearestPoi();
    if (nearby) {
      this.callbacks.onInteractPoi(nearby);
    }
  }

  private findNearestNpc(): PedestrianNpc | null {
    if (this.inVehicle) return null;
    let best: PedestrianNpc | null = null;
    let bestDist = 4.4;
    for (const ped of this.pedestrians) {
      const d = Math.hypot(
        ped.rig.group.position.x - this.playerPos.x,
        ped.rig.group.position.z - this.playerPos.z
      );
      if (d < bestDist) {
        bestDist = d;
        best = ped;
      }
    }
    return best;
  }

  public setActiveProtagonistId(id: ProtagonistId) {
    this.activeProtagonistId = id;
    for (const ped of this.pedestrians) {
      if (ped.roommateId) {
        ped.rig.group.visible = ped.roommateId !== id;
      }
    }
  }

  public syncProtagonistActorPos(id: ProtagonistId, x: number, z: number) {
    const ped = this.pedestrians.find((p) => p.roommateId === id);
    if (!ped) return;
    const clampedX = THREE.MathUtils.clamp(x, -WORLD_BOUND + 24, WORLD_BOUND - 24);
    const clampedZ = THREE.MathUtils.clamp(z, -WORLD_BOUND + 24, WORLD_BOUND - 24);
    const gy = groundHeightAt(clampedX, clampedZ);
    ped.groundY = gy;
    if (ped.axis === 'x') {
      ped.posAlong = clampedX;
      ped.sidewalkCoord = clampedZ;
      ped.minBound = Math.max(-WORLD_BOUND + 20, clampedX - 28);
      ped.maxBound = Math.min(WORLD_BOUND - 20, clampedX + 28);
    } else {
      ped.posAlong = clampedZ;
      ped.sidewalkCoord = clampedX;
      ped.minBound = Math.max(-WORLD_BOUND + 20, clampedZ - 28);
      ped.maxBound = Math.min(WORLD_BOUND - 20, clampedZ + 28);
    }
    ped.speed = 1.75;
    ped.aiState = 'patrol';
    ped.pauseTimer = 5.0;
    ped.rig.group.position.set(clampedX, gy, clampedZ);
  }

  public getProtagonistActorPos(id: ProtagonistId): { x: number; z: number } | null {
    const ped = this.pedestrians.find((p) => p.roommateId === id);
    if (!ped) return null;
    return {
      x: ped.rig.group.position.x,
      z: ped.rig.group.position.z,
    };
  }

  public getAllProtagonistActorPositions(): Partial<Record<ProtagonistId, { x: number; z: number }>> {
    const result: Partial<Record<ProtagonistId, { x: number; z: number }>> = {};
    for (const ped of this.pedestrians) {
      if (ped.roommateId) {
        result[ped.roommateId] = {
          x: ped.rig.group.position.x,
          z: ped.rig.group.position.z,
        };
      }
    }
    return result;
  }

  private emitNpcVoice(
    npc: PedestrianNpc,
    category: NpcSpeechCategory,
    interrupt = false
  ) {
    const now = performance.now();
    npc.lastSpokeAt = now;
    if (
      category === 'shout_horn' ||
      category === 'shout_speed' ||
      category === 'shout_fight' ||
      category === 'shout_police' ||
      category === 'ko'
    ) {
      npc.lastShoutAt = now;
    }
    npc.talkAnimTimer = category === 'pass_by' || category === 'ko' ? 1.5 : 3.2;

    const nx = npc.rig.group.position.x;
    const nz = npc.rig.group.position.z;
    const dx = nx - this.playerPos.x;
    const dz = nz - this.playerPos.z;
    const distance = Math.hypot(dx, dz);

    // Stereo panning from camera's right vector (reusing scratch _vec3C)
    const camRight = _vec3C.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const len = Math.max(0.01, distance);
    const pan = THREE.MathUtils.clamp((dx / len) * camRight.x + (dz / len) * camRight.z, -0.82, 0.82);

    const district = getDistrictName(nx, nz);
    const line =
      npc.roommateId && (category === 'greet' || category === 'pass_by' || category === 'chatter')
        ? getRoommateLine(npc.roommateId)
        : pickNpcDialogueLine(category, npc.npcRole, this.activeProtagonistId);
    const style = buildActingStyle(npc.voiceProfile.style, category);

    this.callbacks.onNpcTalk?.({
      id: npc.id,
      name: npc.name,
      npcRole: npc.npcRole,
      district,
      line,
      category,
      voice: npc.voiceProfile.voice,
      style,
      playbackRate: npc.voiceProfile.playbackRate,
      label: npc.voiceProfile.label,
      accentHex: npc.voiceProfile.accentHex,
      pan,
      distance,
      interrupt,
    });
  }

  public greetNearbyNpc() {
    const npc = this.findNearestNpc();
    if (!npc) return;
    const dx = this.playerPos.x - npc.rig.group.position.x;
    const dz = this.playerPos.z - npc.rig.group.position.z;
    npc.rig.group.rotation.y = Math.atan2(dx, dz);
    npc.greetWaveTimer = 2.0;
    this.emitNpcVoice(npc, 'greet', true);
  }

  public upsertRemotePlayer(remote: RemotePlayerState) {
    let actor = this.remoteActors.get(remote.id);
    const appKey = JSON.stringify(remote.appearance || {});
    if (!actor) {
      const charRig = buildCharacterGroup(remote.appearance, this.textures.contactShadow, this.textures);
      charRig.group.position.set(remote.x, remote.y, remote.z);
      this.scene.add(charRig.group);
      actor = {
        state: remote,
        targetX: remote.x,
        targetZ: remote.z,
        targetRotY: remote.rotY,
        charRig,
        vehRig: null,
        vehId: null,
        vehColor: null,
        appearanceKey: appKey,
      };
      this.remoteActors.set(remote.id, actor);
    } else if (actor.appearanceKey !== appKey) {
      this.scene.remove(actor.charRig.group);
      actor.charRig = buildCharacterGroup(remote.appearance, this.textures.contactShadow, this.textures);
      this.scene.add(actor.charRig.group);
      actor.appearanceKey = appKey;
    }

    actor.state = remote;
    actor.targetX = remote.x;
    actor.targetZ = remote.z;
    actor.targetRotY = remote.rotY;

    if (remote.inVehicleId) {
      const desiredColor = remote.vehicleColor || '#f8fafc';
      if (actor.vehId !== remote.inVehicleId || actor.vehColor !== desiredColor) {
        if (actor.vehRig) this.scene.remove(actor.vehRig.group);
        const def = VEHICLE_CATALOG.find((v) => v.id === remote.inVehicleId) || VEHICLE_CATALOG[1] || VEHICLE_CATALOG[0];
        actor.vehRig = buildVehicleGroup(def, desiredColor, this.textures);
        actor.vehRig.group.position.set(remote.x, remote.y, remote.z);
        this.scene.add(actor.vehRig.group);
        actor.vehId = remote.inVehicleId;
        actor.vehColor = desiredColor;
      }
      actor.charRig.group.visible = false;
      actor.vehRig!.group.visible = true;
    } else {
      actor.charRig.group.visible = true;
      if (actor.vehRig) actor.vehRig.group.visible = false;
    }
  }

  public removeRemotePlayer(id: string) {
    const actor = this.remoteActors.get(id);
    if (!actor) return;
    this.scene.remove(actor.charRig.group);
    if (actor.vehRig) this.scene.remove(actor.vehRig.group);
    this.remoteActors.delete(id);
  }

  public clearRemotePlayers() {
    for (const id of Array.from(this.remoteActors.keys())) {
      this.removeRemotePlayer(id);
    }
  }

  public setDisplayRotated(rotated: boolean) {
    this.displayRotated = rotated;
    this.handleResize();
  }

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    if (!w || !h) return;
    const pr = this.getTargetPixelRatio();
    this.renderer.setPixelRatio(pr);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setPixelRatio(pr);
      this.composer.setSize(w, h);
      this.bloomPass?.setSize(w, h);
      this.gradePass?.uniforms['uResolution'].value.set(1 / (w * pr), 1 / (h * pr));
      this.fxaaPass?.material.uniforms['resolution'].value.set(1 / (w * pr), 1 / (h * pr));
    }
  };

  private handleOrientationChange = () => {
    this.handleResize();
    if (this.orientationTimer !== null) {
      clearTimeout(this.orientationTimer);
    }
    if (this.orientationSettleTimer !== null) {
      clearTimeout(this.orientationSettleTimer);
    }
    this.orientationTimer = window.setTimeout(() => {
      this.orientationTimer = null;
      this.handleResize();
    }, 80);
    this.orientationSettleTimer = window.setTimeout(() => {
      this.orientationSettleTimer = null;
      this.handleResize();
    }, 320);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
    const code = e.code;
    this.keys.add(code);
    if (code === 'KeyF') {
      const nearJetDist = this.jetRig ? Math.hypot(this.playerPos.x - this.jetPos.x, this.playerPos.z - this.jetPos.z) : 999;
      if (this.inJet || (!this.inVehicle && nearJetDist <= 9.5)) {
        this.enterExitJet();
      } else {
        this.toggleVehicle();
      }
    } else if (code === 'KeyV') {
      if (this.inJet) {
        const jOrder: JetSeatView[] = ['outside', 'cabin', 'cockpit'];
        this.setJetSeatView(jOrder[(jOrder.indexOf(this.jetSeatView) + 1) % jOrder.length]);
      } else {
        this.cycleCameraMode();
      }
    } else if (code === 'KeyE') {
      this.triggerInteract();
    } else if (code === 'KeyH') {
      this.honkHorn();
    } else if (code === 'KeyI') {
      this.toggleEngine();
    } else if (code === 'KeyL') {
      this.cycleHeadlights();
    } else if (code === 'KeyZ') {
      this.toggleLeftSignal();
    } else if (code === 'KeyX') {
      this.toggleHazards();
    } else if (code === 'KeyC') {
      this.toggleRightSignal();
    } else if (code === 'KeyP') {
      this.toggleWipers();
    } else if (code === 'KeyO') {
      this.toggleDoors();
    } else if (code === 'KeyK') {
      this.toggleLock();
    } else if (code === 'KeyB') {
      this.toggleHandbrake();
    } else if (code === 'KeyR' && this.inVehicle) {
      this.cycleRadioStation();
    } else if (code === 'KeyR' && !this.inVehicle && !this.inJet) {
      this.reloadWeapon();
    } else if (code === 'KeyG' && !this.inJet) {
      this.fireHeld = true;
      this.fireWeapon();
    } else if (code === 'KeyJ' && !this.inVehicle && !this.inJet) {
      this.attackNearbyNpc();
    } else if (code === 'KeyT' && !this.inVehicle && !this.inJet) {
      this.greetNearbyNpc();
    } else if (code === 'KeyU' && !this.inVehicle && !this.inJet) {
      this.toggleDance();
    } else if (code === 'Space' && !this.inVehicle && !this.inJet) {
      this.jumpBufferTimer = 0.13;
    } else if (this.inVehicle && code === 'Digit1') {
      this.setCarGear('D');
    } else if (this.inVehicle && code === 'Digit2') {
      this.setCarGear('N');
    } else if (this.inVehicle && code === 'Digit3') {
      this.setCarGear('P');
    } else if (this.inVehicle && code === 'Digit4') {
      this.setCarGear('R');
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    if (e.code === 'KeyG') {
      this.fireHeld = false;
    }
  };

  private handleContextMenu = (e: MouseEvent) => {
    if (!this.paused && !this.inJet && this.equippedWeaponId) {
      e.preventDefault();
    }
  };

  private handlePointerDown = (e: PointerEvent) => {
    // Right-click = GTA V over-the-shoulder Aim Down Sights (ADS)
    if (e.button === 2 && !this.paused && !this.inJet && this.equippedWeaponId) {
      const def = WEAPON_CATALOG.find((w) => w.id === this.equippedWeaponId);
      if (def && (!this.inVehicle || def.driveByAllowed)) {
        e.preventDefault();
        this.rightMouseAiming = true;
        this.isAiming = true;
        this.cameraPointerId = e.pointerId;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        this.camYawVel = 0;
        this.camPitchVel = 0;
        this.emitHudSnapshot();
        return;
      }
    }

    // Left-click while aiming = shoot immediately (and hold for full-auto!)
    if (e.button === 0 && (this.rightMouseAiming || this.isAiming) && !this.paused && !this.inJet && this.equippedWeaponId) {
      this.leftMouseFireHeld = true;
      this.fireWeapon();
      return;
    }

    if (e.button === 0 && e.pointerType === 'mouse' && this.equippedWeaponId && !this.inJet && !this.paused) {
      this.leftPointerDownPos = { x: e.clientX, y: e.clientY, at: performance.now() };
    }

    this.activeTouchPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      this.renderer.domElement.setPointerCapture?.(e.pointerId);
    } catch {
      // ignore capture errors on synthetic events
    }

    if (this.activeTouchPointers.size === 1) {
      this.cameraPointerId = e.pointerId;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.camYawVel = 0;
      this.camPitchVel = 0;
      this.lastPinchDist = null;
    } else if (this.activeTouchPointers.size === 2) {
      const it = this.activeTouchPointers.values();
      const p0 = it.next().value;
      const p1 = it.next().value;
      if (p0 && p1) {
        this.lastPinchDist = Math.hypot(p0.x - p1.x, p0.y - p1.y);
      }
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (this.activeTouchPointers.has(e.pointerId)) {
      this.activeTouchPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Two-finger pinch zoom on Android phones & tablets (zero array allocation)
    if (this.activeTouchPointers.size === 2 && this.lastPinchDist !== null) {
      const it = this.activeTouchPointers.values();
      const p0 = it.next().value;
      const p1 = it.next().value;
      if (!p0 || !p1) return;
      const newDist = Math.hypot(p0.x - p1.x, p0.y - p1.y);
      if (newDist > 10 && this.lastPinchDist > 10) {
        const ratio = this.lastPinchDist / newDist;
        this.cameraDistanceScale = THREE.MathUtils.clamp(
          this.cameraDistanceScale * ratio,
          0.55,
          1.85
        );
      }
      this.lastPinchDist = newDist;
      return;
    }

    if (e.pointerId !== this.cameraPointerId) return;

    const rawDx = e.clientX - this.lastPointerX;
    const rawDy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    const dx = this.displayRotated ? rawDy : rawDx;
    const dy = this.displayRotated ? -rawDx : rawDy;

    const yawStep = -dx * 0.0062 * this.cameraSensitivity;
    const pitchSign = this.cameraInvertY ? -1 : 1;
    const pitchStep = dy * 0.0048 * this.cameraSensitivity * pitchSign;

    this.targetCamYaw += yawStep;
    this.targetCamPitch = THREE.MathUtils.clamp(this.targetCamPitch + pitchStep, -0.18, 1.05);

    this.camYawVel = THREE.MathUtils.clamp(yawStep * 28, -8, 8);
    this.camPitchVel = THREE.MathUtils.clamp(pitchStep * 24, -5, 5);
    this.lastSwipeTimestamp = performance.now();
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (e.button === 2 && this.rightMouseAiming) {
      this.rightMouseAiming = false;
      this.isAiming = false;
      this.leftMouseFireHeld = false;
      if (this.cameraPointerId === e.pointerId) {
        this.cameraPointerId = null;
      }
      this.emitHudSnapshot();
      return;
    }
    if (e.button === 0 && this.leftMouseFireHeld) {
      this.leftMouseFireHeld = false;
    }
    if (e.button === 0 && this.leftPointerDownPos && !this.paused && !this.inJet && this.equippedWeaponId) {
      const moved = Math.hypot(e.clientX - this.leftPointerDownPos.x, e.clientY - this.leftPointerDownPos.y);
      const elapsed = performance.now() - this.leftPointerDownPos.at;
      this.leftPointerDownPos = null;
      if (moved < 6 && elapsed < 220) {
        this.fireWeapon();
      }
    }

    this.activeTouchPointers.delete(e.pointerId);
    try {
      this.renderer.domElement.releasePointerCapture?.(e.pointerId);
    } catch {
      // ignore release errors
    }

    if (this.activeTouchPointers.size < 2) {
      this.lastPinchDist = null;
    }

    if (e.pointerId === this.cameraPointerId) {
      const remaining = this.activeTouchPointers.entries().next();
      if (!remaining.done) {
        this.cameraPointerId = remaining.value[0];
        this.lastPointerX = remaining.value[1].x;
        this.lastPointerY = remaining.value[1].y;
      } else {
        this.cameraPointerId = null;
      }
    }
  };

  private handleWheel = (e: WheelEvent) => {
    this.cameraDistanceScale = THREE.MathUtils.clamp(
      this.cameraDistanceScale + e.deltaY * 0.00085,
      0.55,
      1.85
    );
  };

  private resolveCollisions(nx: number, nz: number, radius: number): [number, number] {
    let x = THREE.MathUtils.clamp(nx, -WORLD_BOUND, WORLD_BOUND);
    let z = THREE.MathUtils.clamp(nz, -WORLD_BOUND, WORLD_BOUND);

    for (const b of BUILDING_COLLIDERS) {
      const closestX = THREE.MathUtils.clamp(x, b.minX, b.maxX);
      const closestZ = THREE.MathUtils.clamp(z, b.minZ, b.maxZ);
      const dx = x - closestX;
      const dz = z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          x += (dx / dist) * push;
          z += (dz / dist) * push;
        } else {
          const left = Math.abs(x - b.minX);
          const right = Math.abs(b.maxX - x);
          const top = Math.abs(z - b.minZ);
          const bot = Math.abs(b.maxZ - z);
          const minEdge = Math.min(left, right, top, bot);
          if (minEdge === left) x = b.minX - radius;
          else if (minEdge === right) x = b.maxX + radius;
          else if (minEdge === top) z = b.minZ - radius;
          else z = b.maxZ + radius;
        }
      }
    }

    // Closed house front doors block walking/driving inside until opened!
    for (const hd of this.worldHandles.houseDoors) {
      if (hd.open) continue;
      const doorZ = hd.cz - hd.halfD;
      if (Math.abs(x - hd.cx) < hd.doorHalfW + radius && Math.abs(z - doorZ) < 0.75 + radius) {
        if (z < doorZ) z = doorZ - (0.75 + radius);
        else z = doorZ + (0.75 + radius);
      }
    }

    return [x, z];
  }

  private findNearestPoi(): WorldPoi | null {
    let best: WorldPoi | null = null;
    let bestDist = Infinity;
    for (const poi of WORLD_POIS) {
      const d = Math.hypot(this.playerPos.x - poi.x, this.playerPos.z - poi.z);
      if (d <= poi.radius && d < bestDist) {
        best = poi;
        bestDist = d;
      }
    }
    return best;
  }

  private tick = (timestamp?: number) => {
    if (this.disposed) return;
    const now = typeof timestamp === 'number' ? timestamp : performance.now();
    if (this.lastTickMs === 0) this.lastTickMs = now;
    const rawDelta = Math.max(0.001, (now - this.lastTickMs) * 0.001);
    this.lastTickMs = now;
    // Clamp delta time to 50ms so lag spikes or tab switches never break physics
    const clampedDelta = Math.min(rawDelta, 0.05);
    const timeScale = this.weaponWheelSlowMo ? 0.22 : 1.0;
    const scaledDelta = clampedDelta * timeScale;

    // Sample live smoothed FPS every 500ms + adaptive resolution scaling on sustained dips
    this.fpsFrameCount++;
    if (this.fpsLastSampleAt === 0) {
      this.fpsLastSampleAt = now;
    } else if (now - this.fpsLastSampleAt >= 500) {
      const fps = Math.max(1, Math.round((this.fpsFrameCount * 1000) / (now - this.fpsLastSampleAt)));
      this.fpsFrameCount = 0;
      this.fpsLastSampleAt = now;
      this.callbacks.onFpsUpdate?.(fps);

      if (!this.paused && !this.isSoftwareGl && this.graphicsQuality === 'high') {
        if (fps < 28) {
          this.lowFpsStreak++;
          this.highFpsStreak = 0;
          if (this.lowFpsStreak >= 3 && this.adaptiveResScale > 0.75) {
            this.lowFpsStreak = 0;
            this.adaptiveResScale = Math.max(0.75, Number((this.adaptiveResScale - 0.1).toFixed(2)));
            this.handleResize();
          }
        } else if (fps >= 55) {
          this.highFpsStreak++;
          this.lowFpsStreak = 0;
          if (this.highFpsStreak >= 6 && this.adaptiveResScale < 1.0) {
            this.highFpsStreak = 0;
            this.adaptiveResScale = Math.min(1.0, Number((this.adaptiveResScale + 0.05).toFixed(2)));
            this.handleResize();
          }
        } else {
          this.lowFpsStreak = 0;
          this.highFpsStreak = 0;
        }
      }
    }

    // 1. Fixed-timestep physics & simulation phase (decoupled from drawing)
    this.physicsAccumulator += scaledDelta;
    const maxSubsteps = 3;
    let substeps = 0;
    while (this.physicsAccumulator >= this.fixedStep && substeps < maxSubsteps) {
      this.updatePhysics(this.fixedStep, now);
      this.physicsAccumulator -= this.fixedStep;
      substeps++;
    }
    if (substeps === maxSubsteps && this.physicsAccumulator > this.fixedStep) {
      this.physicsAccumulator = this.fixedStep;
    }

    // 2. Rendering & presentation phase
    this.renderFrame(rawDelta, scaledDelta, now);

    this.frameId = requestAnimationFrame(this.tick);
  };

  private updatePhysics(fixedDt: number, now: number) {
    if (!this.paused) {
      this.animClock += fixedDt;
      this.worldHour = (this.worldHour + fixedDt * 0.065) % 24;
      this.updatePlayer(fixedDt);
    }
    this.updateCarSystems(fixedDt);
    this.updateAmbientTraffic(fixedDt);
    this.updatePedestrians(fixedDt);
    this.updateAnimals(fixedDt);
    this.updateFleetTaxis(fixedDt, now);
    this.updateRemotePlayers(fixedDt);
    this.updateParticles(fixedDt);
    this.updateMissionBeacon(fixedDt);
    this.updateCareerBeacon(fixedDt);

    // Weapon gameplay tick: reload completion, full-auto hold & target lock check
    if (this.reloadingUntil > 0 && now >= this.reloadingUntil) {
      const rId = this.reloadWeaponId;
      this.reloadingUntil = 0;
      this.reloadWeaponId = null;
      if (rId) {
        const def = this.equippedWeaponDef?.id === rId
          ? this.equippedWeaponDef
          : WEAPON_CATALOG.find((w) => w.id === rId);
        if (def) {
          const entry = this.ensureAmmoEntry(def);
          const needed = Math.max(0, def.magSize - entry.mag);
          const take = Math.min(needed, entry.reserve);
          entry.mag += take;
          entry.reserve -= take;
          this.ammoSnapshotDirty = true;
          this.callbacks.onAmmoChange?.(rId, entry.mag, entry.reserve);
          soundEngine.playReload('finish');
        }
      }
    }
    if ((this.fireHeld || this.leftMouseFireHeld) && this.equippedWeaponDef?.automatic && !this.paused && !this.weaponWheelSlowMo) {
      this.fireWeapon();
    }
    if (this.equippedWeaponDef && now - this.lastLockCheckAt >= 45) {
      this.lastLockCheckAt = now;
      this.targetLocked = this.checkAimTargetLock();
    } else if (!this.equippedWeaponDef && this.targetLocked) {
      this.targetLocked = false;
    }
  }

  private renderFrame(rawDelta: number, scaledDt: number, now: number) {
    // Wind-driven clouds move visibly faster during rain & thunderstorms!
    const cloudWindMult = 1 + this.rainFactor * 0.85 + this.stormFactor * 1.65;
    this.worldHandles.skyDome.uniforms.uTime.value += scaledDt * cloudWindMult;
    this.worldHandles.skyDome.mesh.position.copy(this.playerPos);
    const waveSpeed = 1 + this.stormFactor * 1.15;
    this.worldHandles.waterNormal.offset.x = (this.worldHandles.waterNormal.offset.x + scaledDt * 0.036 * waveSpeed) % 1;
    this.worldHandles.waterNormal.offset.y = (this.worldHandles.waterNormal.offset.y + scaledDt * 0.058 * waveSpeed) % 1;

    // Gentle ocean/lake waves heaving & wind-swaying trees across Limpopo
    const tSec = now * 0.001;
    if (this.worldHandles.waveWaterMeshes) {
      const waveAmp = 0.065 + this.stormFactor * 0.095;
      for (const ww of this.worldHandles.waveWaterMeshes) {
        ww.mesh.position.y = ww.baseY + Math.sin(tSec * 2.1 + ww.phase) * waveAmp;
      }
    }
    if (this.worldHandles.swayTrees) {
      const swayMult = 1 + this.rainFactor * 1.2 + this.stormFactor * 2.1;
      for (const tr of this.worldHandles.swayTrees) {
        tr.obj.rotation.z = Math.sin(tSec * (1.6 + this.stormFactor * 1.4) + tr.phase) * tr.amp * swayMult;
      }
    }

    this.updateWeather(scaledDt);
    this.applyWorldHourAtmosphere(this.worldHour);
    this.updateWorldAtmosphere(scaledDt, now);
    this.updateCamera(scaledDt);

    // Update frustum once per frame after camera movement and cull off-screen/distant entities
    this.camera.updateMatrixWorld();
    _projScreenMat.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_projScreenMat);
    this.applyEntityCulling();

    // Visual-only weapon FX decays
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= rawDelta;
      if (this.muzzleFlashTimer <= 0) {
        if (this.muzzleFlashMesh) this.muzzleFlashMesh.visible = false;
        if (this.muzzleLight) this.muzzleLight.intensity = 0;
      }
    }
    for (let i = 0; i < this.tracerPool.length; i++) {
      const t = this.tracerPool[i];
      if (t.life > 0) {
        t.life -= rawDelta;
        if (t.life <= 0) {
          t.mesh.visible = false;
        } else {
          (t.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, t.life / t.maxLife);
        }
      }
    }
    this.crosshairSpread = THREE.MathUtils.damp(this.crosshairSpread, 0, 7.5, rawDelta);
    this.weaponRecoilPitch = THREE.MathUtils.damp(this.weaponRecoilPitch, 0, 9.0, rawDelta);
    if (this.hitMarkerTimer > 0) {
      this.hitMarkerTimer -= rawDelta;
      if (this.hitMarkerTimer <= 0) {
        this.hitMarkerType = 'none';
      }
    }

    if (now - this.lastHudEmit > 90) {
      this.lastHudEmit = now;
      this.emitHudSnapshot();
      this.emitRemoteLabels();
    }

    if (now - this.lastNetEmit > 85) {
      this.lastNetEmit = now;
      this.callbacks.onLocalMoveBroadcast({
        x: Number(this.playerPos.x.toFixed(2)),
        y: Number(this.playerPos.y.toFixed(2)),
        z: Number(this.playerPos.z.toFixed(2)),
        rotY: Number(this.playerRotY.toFixed(3)),
        speed: Number(Math.abs(this.playerVel).toFixed(2)),
        inVehicleId: this.inVehicle ? this.activeVehicleId : null,
        vehicleColor: this.inVehicle ? this.activeVehicleColor : undefined,
        isMoving: this.isMoving,
      });
    }

    if (this.gradePass) {
      const absSpeed = Math.abs(this.playerVel);
      const targetGradeBoost = this.carBoosting ? 1.0 : Math.max(0, (absSpeed - 22) / 26);
      const targetSpeedBlur = this.inVehicle || this.inJet
        ? THREE.MathUtils.clamp((absSpeed - 16) / 30 + (this.carBoosting ? 0.45 : 0), 0, 1.0)
        : 0;
      const targetDof = this.cameraMode === 'cinematic' ? 0.58 : this.inVehicle ? 0.16 : 0.12;
      this.gradePass.uniforms['uBoost'].value = THREE.MathUtils.damp(
        this.gradePass.uniforms['uBoost'].value,
        targetGradeBoost,
        8,
        scaledDt
      );
      this.gradePass.uniforms['uSpeedBlur'].value = THREE.MathUtils.damp(
        this.gradePass.uniforms['uSpeedBlur'].value,
        targetSpeedBlur,
        7,
        scaledDt
      );
      this.gradePass.uniforms['uDof'].value = THREE.MathUtils.damp(
        this.gradePass.uniforms['uDof'].value,
        targetDof,
        5,
        scaledDt
      );
    }

    if (this.composer && !this.isSoftwareGl && this.graphicsQuality === 'high') {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private applyEntityCulling() {
    const lowTier = this.isSoftwareGl || this.graphicsQuality === 'low' || this.isLowEndDevice;
    const carCullDistSq = (lowTier ? 110 : 175) ** 2;
    const pedCullDistSq = (lowTier ? 85 : 135) ** 2;
    const animalCullDistSq = (lowTier ? 95 : 150) ** 2;
    const alwaysKeepDistSq = 22 * 22;
    const px = this.playerPos.x;
    const pz = this.playerPos.z;
    const isSleepHours = this.worldHour < 6.0 || this.worldHour > 20.0;

    // Ambient vehicles
    for (let i = 0; i < this.ambientCars.length; i++) {
      const car = this.ambientCars[i];
      const dx = car.x - px;
      const dz = car.z - pz;
      const distSq = dx * dx + dz * dz;
      let vis = distSq <= alwaysKeepDistSq;
      if (!vis && distSq <= carCullDistSq) {
        _cullSphere.center.set(car.x, groundHeightAt(car.x, car.z) + 1.0, car.z);
        _cullSphere.radius = 4.2;
        vis = _frustum.intersectsSphere(_cullSphere);
      }
      if (vis && !car.rig.group.visible) {
        car.rig.group.position.set(car.x, groundHeightAt(car.x, car.z), car.z);
        car.rig.group.rotation.y = car.rotY;
      }
      car.rig.group.visible = vis;
    }

    // Fleet taxis
    for (let i = 0; i < this.fleetSimTaxis.length; i++) {
      const sim = this.fleetSimTaxis[i];
      const dx = sim.x - px;
      const dz = sim.z - pz;
      const distSq = dx * dx + dz * dz;
      let vis = distSq <= alwaysKeepDistSq;
      if (!vis && distSq <= carCullDistSq) {
        _cullSphere.center.set(sim.x, groundHeightAt(sim.x, sim.z) + 1.1, sim.z);
        _cullSphere.radius = 4.5;
        vis = _frustum.intersectsSphere(_cullSphere);
      }
      if (vis && !sim.rig.group.visible) {
        sim.rig.group.position.set(sim.x, groundHeightAt(sim.x, sim.z), sim.z);
        sim.rig.group.rotation.y = sim.rotY;
      }
      sim.rig.group.visible = vis;
    }

    // Wildlife & farm animals
    for (let i = 0; i < this.worldHandles.animals.length; i++) {
      const animal = this.worldHandles.animals[i];
      const dx = animal.x - px;
      const dz = animal.z - pz;
      const distSq = dx * dx + dz * dz;
      let vis = distSq <= alwaysKeepDistSq;
      if (!vis && distSq <= animalCullDistSq) {
        _cullSphere.center.set(animal.x, groundHeightAt(animal.x, animal.z) + 1.0, animal.z);
        _cullSphere.radius = 3.0;
        vis = _frustum.intersectsSphere(_cullSphere);
      }
      if (vis && !animal.group.visible) {
        animal.group.position.set(animal.x, groundHeightAt(animal.x, animal.z), animal.z);
        animal.group.rotation.y = animal.rotY;
      }
      animal.group.visible = vis;
    }

    // Pedestrians & roommates
    for (let i = 0; i < this.pedestrians.length; i++) {
      const ped = this.pedestrians[i];
      if (ped.roommateId) {
        if (ped.roommateId === this.activeProtagonistId) {
          ped.rig.group.visible = false;
          continue;
        }
      } else if (isSleepHours) {
        ped.rig.group.visible = false;
        continue;
      }

      const gx = ped.rig.group.position.x;
      const gz = ped.rig.group.position.z;
      const dx = gx - px;
      const dz = gz - pz;
      const distSq = dx * dx + dz * dz;
      let vis = distSq <= alwaysKeepDistSq || ped.fightingBack;
      if (!vis && distSq <= pedCullDistSq) {
        _cullSphere.center.set(gx, ped.rig.group.position.y + 0.95, gz);
        _cullSphere.radius = 2.0;
        vis = _frustum.intersectsSphere(_cullSphere);
      }
      ped.rig.group.visible = vis;
    }
  }

  private updatePlayer(dt: number) {
    // 0. Smoothly animate House Doors, Castle Helicopter Rotor & Kickable Football
    for (const hd of this.worldHandles.houseDoors) {
      const targetAngle = hd.open ? 1.48 : 0;
      hd.openAngle = THREE.MathUtils.damp(hd.openAngle, targetAngle, 9, dt);
      hd.pivot.rotation.y = hd.openAngle;
    }
    if (this.worldHandles.heliRotor) {
      this.worldHandles.heliRotor.rotation.y += dt * 11.5;
    }
    if (this.worldHandles.viaductTraffic) {
      for (const vc of this.worldHandles.viaductTraffic) {
        vc.mesh.position.x += vc.dir * vc.speed * dt;
        if (vc.dir > 0 && vc.mesh.position.x > vc.maxX) vc.mesh.position.x = vc.minX;
        else if (vc.dir < 0 && vc.mesh.position.x < vc.minX) vc.mesh.position.x = vc.maxX;
      }
    }
    if (this.worldHandles.skyAirliner) {
      const al = this.worldHandles.skyAirliner;
      al.angle += dt * 0.085;
      const rad = 240;
      const ax = 75 + Math.cos(al.angle) * rad;
      const az = -195 + Math.sin(al.angle) * (rad * 0.48);
      al.group.position.set(ax, 78 + Math.sin(al.angle * 2) * 3.5, az);
      const nx = 75 + Math.cos(al.angle + 0.05) * rad;
      const nz = -195 + Math.sin(al.angle + 0.05) * (rad * 0.48);
      al.group.rotation.y = Math.atan2(-(nz - az), nx - ax);
      al.group.rotation.x = 0.08;
    }
    if (this.worldHandles.footballMesh && this.worldHandles.footballHome) {
      const fb = this.worldHandles.footballMesh;
      const [hx, hy, hz] = this.worldHandles.footballHome;
      const dBall = Math.hypot(this.playerPos.x - fb.position.x, this.playerPos.z - fb.position.z);
      if (dBall < 1.35 && !this.inVehicle && !this.inJet && Math.abs(this.playerPos.y - hy) < 2) {
        const kickDirX = fb.position.x - this.playerPos.x;
        const kickDirZ = fb.position.z - this.playerPos.z;
        const kLen = Math.max(0.01, Math.hypot(kickDirX, kickDirZ));
        const power = 7.5 + Math.abs(this.playerVel) * 0.9;
        this.footballVel.set((kickDirX / kLen) * power, 0, (kickDirZ / kLen) * power);
        soundEngine.playIndicatorClick(true);
      }
      if (this.footballVel.lengthSq() > 0.01) {
        fb.position.x += this.footballVel.x * dt;
        fb.position.z += this.footballVel.z * dt;
        fb.rotation.x += this.footballVel.z * dt * 1.4;
        fb.rotation.z -= this.footballVel.x * dt * 1.4;
        this.footballVel.multiplyScalar(Math.exp(-2.8 * dt));
        if (Math.hypot(fb.position.x - hx, fb.position.z - hz) > 10) {
          fb.position.set(hx, hy, hz);
          this.footballVel.set(0, 0, 0);
        }
      }
    }
    if (this.testDriveSavedVehicle && this.testDriveRemainingSec > 0) {
      this.testDriveRemainingSec = Math.max(0, this.testDriveRemainingSec - dt);
      if (this.testDriveRemainingSec <= 0) {
        this.endTestDrive();
      }
    }

    // 0B. Family Backyard Swings & Children Animations
    for (const sw of this.worldHandles.swingPivots || []) {
      sw.pivot.rotation.x = Math.sin(this.animClock * 2.2 + sw.phase) * 0.42;
    }
    this.updateFamilyChildren(dt);

    if (this.familyAnimTimer > 0) {
      this.familyAnimTimer = Math.max(0, this.familyAnimTimer - dt);
      if (this.familyAnimTimer === 0) {
        if (
          this.playerPose === 'propose' ||
          this.playerPose === 'kiss' ||
          this.playerPose === 'flirt' ||
          this.playerPose === 'airplane' ||
          this.playerPose === 'care' ||
          this.playerPose === 'slip_slide' ||
          this.playerPose === 'swing'
        ) {
          this.playerPose = 'stand';
          if (this.playerRig.ringBoxGroup) this.playerRig.ringBoxGroup.visible = false;
        }
      }
    }

    let fwd = this.touchControls.forward;
    let turn = this.touchControls.turn + this.touchSteerValue;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) fwd += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) fwd -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) turn += 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) turn -= 1;

    fwd = THREE.MathUtils.clamp(fwd, -1, 1);
    turn = THREE.MathUtils.clamp(turn, -1, 1);

    // 1. PRIVATE JET FLIGHT PHYSICS (Manual + Pilot Autopilot across Limpopo!)
    if (this.inJet && this.jetRig && this.jetId) {
      const jDef = JET_CATALOG.find((j) => j.id === this.jetId) || JET_CATALOG[0];
      const gnd = groundHeightAt(this.jetPos.x, this.jetPos.z);

      if (this.jetAutopilot) {
        const dx = this.jetAutopilot.x - this.jetPos.x;
        const dz = this.jetAutopilot.z - this.jetPos.z;
        const dist = Math.hypot(dx, dz);
        const destGnd = groundHeightAt(this.jetAutopilot.x, this.jetAutopilot.z);
        const targetAlt = dist > 55 ? Math.max(46, destGnd + 34) : destGnd + Math.max(0, (dist / 55) * 32);

        const desiredYaw = Math.atan2(dx, dz);
        let diff = desiredYaw - this.jetRotY;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.jetRotY += diff * Math.min(1, dt * 3.2);

        const cruiseSpeed = dist > 35 ? jDef.maxSpeed : Math.max(18, dist * 0.85);
        this.jetVel = THREE.MathUtils.damp(this.jetVel, cruiseSpeed, 2.8, dt);
        this.jetPos.x += Math.sin(this.jetRotY) * this.jetVel * dt;
        this.jetPos.z += Math.cos(this.jetRotY) * this.jetVel * dt;
        this.jetPos.y = THREE.MathUtils.damp(this.jetPos.y, targetAlt, 2.2, dt);
        this.jetRoll = THREE.MathUtils.damp(this.jetRoll, THREE.MathUtils.clamp(-diff * 0.45, -0.45, 0.45), 5, dt);
        this.jetPitch = THREE.MathUtils.damp(this.jetPitch, (targetAlt - this.jetPos.y) * 0.015, 4, dt);

        if (dist < 4.5) {
          this.jetPos.set(this.jetAutopilot.x, destGnd, this.jetAutopilot.z);
          this.jetVel = 0;
          this.jetPitch = 0;
          this.jetRoll = 0;
          const arrivedLabel = this.jetAutopilot.label;
          this.jetAutopilot = null;
          this.callbacks.onHouseDoorFeedback?.(`Landed smoothly at ${arrivedLabel}!`);
        }
      } else {
        const climb = (this.keys.has('KeyQ') || this.keys.has('Space') ? 1 : 0) - (this.keys.has('KeyZ') || this.keys.has('ControlLeft') ? 1 : 0);
        const targetV = fwd > 0 ? jDef.maxSpeed * fwd : fwd < 0 ? 12 : Math.max(0, this.jetVel * 0.985);
        this.jetVel = THREE.MathUtils.damp(this.jetVel, targetV, 2.2, dt);
        this.jetRotY += turn * 1.45 * dt;
        this.jetPos.x = THREE.MathUtils.clamp(this.jetPos.x + Math.sin(this.jetRotY) * this.jetVel * dt, -WORLD_BOUND + 5, WORLD_BOUND - 5);
        this.jetPos.z = THREE.MathUtils.clamp(this.jetPos.z + Math.cos(this.jetRotY) * this.jetVel * dt, -WORLD_BOUND + 5, WORLD_BOUND - 5);
        if (this.jetVel > 24 && climb > 0) {
          this.jetPos.y = Math.min(95, this.jetPos.y + 18 * dt);
        } else if (climb < 0) {
          this.jetPos.y = Math.max(gnd, this.jetPos.y - 18 * dt);
        } else if (this.jetPos.y > gnd && this.jetVel < 20) {
          this.jetPos.y = Math.max(gnd, this.jetPos.y - 8 * dt);
        }
        if (this.jetPos.y < gnd) this.jetPos.y = gnd;
        this.jetRoll = THREE.MathUtils.damp(this.jetRoll, -turn * 0.38, 6, dt);
        this.jetPitch = THREE.MathUtils.damp(this.jetPitch, climb * 0.16, 6, dt);
      }

      this.jetRig.group.position.copy(this.jetPos);
      this.jetRig.group.rotation.set(this.jetPitch, this.jetRotY, this.jetRoll, 'YXZ');
      this.playerPos.copy(this.jetPos);
      this.playerRotY = this.jetRotY;
      this.playerVel = this.jetVel;
      this.isMoving = this.jetVel > 0.5;
      soundEngine.updateEngine(true, Math.min(1, this.jetVel / jDef.maxSpeed), 0.72);
      return;
    }

    // 1B. Animated GTA San Andreas-style Enter / Exit Vehicle sequence
    if (this.carTransition && this.carTransition.phase !== 'close') {
      this.updateCarTransition(dt);
      return;
    }
    if (this.carTransition && this.carTransition.phase === 'close') {
      this.updateCarTransition(dt);
    }

    if (this.inVehicle) {
      this.jumpOffsetY = 0;
      this.jumpVelY = 0;
      this.isGrounded = true;
      this.squashY = 1.0;
      this.leanPitch = 0;
      this.leanRoll = 0;
      if (this.playerHitFlashTimer > 0) {
        this.playerHitFlashTimer = 0;
        for (const mat of this.playerRig.flashMats) {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
      }
      const vehDef = VEHICLE_CATALOG.find((v) => v.id === this.activeVehicleId) || VEHICLE_CATALOG[1] || VEHICLE_CATALOG[0];
      const isBicycle = vehDef.id === 'bicycle';
      const gasPressed = this.touchGasActive || this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touchControls.forward > 0.1;
      const brakePressed =
        this.touchBrakeActive ||
        this.keys.has('Space') ||
        this.keys.has('KeyS') ||
        this.keys.has('ArrowDown') ||
        this.touchControls.forward < -0.1;
      const canDrive =
        (this.carEngineOn || isBicycle) &&
        (this.selectedGear === 'D' || this.selectedGear === 'R');
      const boostKey = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchBoostActive;
      this.carBoosting = canDrive && this.selectedGear === 'D' && !isBicycle && gasPressed && boostKey && this.carBoost > 4;

      if (this.carBoosting) {
        this.carBoost = Math.max(0, this.carBoost - 26 * dt);
      } else {
        this.carBoost = Math.min(100, this.carBoost + 9 * dt);
      }

      const boostMult = this.carBoosting ? 1.34 : 1.0;
      const boostAccelMult = this.carBoosting ? 1.55 : 1.0;
      const engineUpgradeMult = 1 + (this.vehicleUpgrades.engineLevel - 1) * 0.12;
      const brakeUpgradeMult = 1 + (this.vehicleUpgrades.brakeLevel - 1) * 0.15;
      const stormPenalty = 1 - 0.12 * this.stormFactor;
      const maxSpd = vehDef.maxSpeed * engineUpgradeMult * boostMult * stormPenalty * (1 - 0.08 * this.rainFactor - 0.14 * this.fogFactor);
      const accel = vehDef.acceleration * engineUpgradeMult * boostAccelMult * stormPenalty * (1 - 0.18 * this.rainFactor);

      const braking = brakePressed || this.selectedGear === 'P';
      const coastDamp = 2.2 * (1 - 0.5 * this.rainFactor);
      const brakeDamp = 8.4 * brakeUpgradeMult * (1 - 0.45 * this.rainFactor);

      if (this.selectedGear === 'P') {
        this.playerVel = THREE.MathUtils.damp(this.playerVel, 0, 12, dt);
      } else if (brakePressed) {
        this.playerVel = THREE.MathUtils.damp(this.playerVel, 0, brakeDamp, dt);
      } else if (this.selectedGear === 'D' && canDrive) {
        if (gasPressed) {
          this.playerVel = Math.min(maxSpd, Math.max(0, this.playerVel) + accel * dt);
        } else {
          this.playerVel = THREE.MathUtils.damp(this.playerVel, 0, coastDamp, dt);
        }
      } else if (this.selectedGear === 'R' && canDrive) {
        if (gasPressed) {
          this.playerVel = Math.max(-maxSpd * 0.44, Math.min(0, this.playerVel) - accel * 0.95 * dt);
        } else {
          this.playerVel = THREE.MathUtils.damp(this.playerVel, 0, coastDamp, dt);
        }
      } else {
        this.playerVel = THREE.MathUtils.damp(this.playerVel, 0, coastDamp * 0.75, dt);
      }

      const absVel = Math.abs(this.playerVel);
      const speedRatio = Math.min(1.15, absVel / Math.max(1, vehDef.maxSpeed));
      this.carGear = this.selectedGear;
      this.carHandbrake = this.selectedGear === 'P';

      if (this.selectedGear === 'P') {
        this.carGearNumber = 0;
        this.carGearLabel = 'P';
      } else if (this.selectedGear === 'N') {
        this.carGearNumber = 0;
        this.carGearLabel = 'N';
      } else if (this.selectedGear === 'R') {
        this.carGearNumber = -1;
        this.carGearLabel = 'R';
      } else {
        const gearThresholds = [0, 0.16, 0.33, 0.51, 0.70, 0.87, 1.25];
        let g = 1;
        for (let idx = 1; idx <= 6; idx++) {
          if (speedRatio >= gearThresholds[idx - 1]) g = idx;
        }
        this.carGearNumber = g;
        this.carGearLabel = `D${g}`;
      }

      let targetRpm = 0;
      if (this.carEngineOn && !isBicycle) {
        if (this.selectedGear === 'P' || this.selectedGear === 'N') {
          targetRpm = 880 + (gasPressed ? 3100 : 0);
        } else if (this.selectedGear === 'R') {
          targetRpm = 1050 + Math.min(1, speedRatio * 2.4) * 3900 + (gasPressed ? 450 : 0);
        } else {
          const thresholds = [0, 0.16, 0.33, 0.51, 0.70, 0.87, 1.25];
          const lo = thresholds[Math.max(0, this.carGearNumber - 1)];
          const hi = thresholds[Math.min(6, this.carGearNumber)];
          const gearProgress = THREE.MathUtils.clamp((speedRatio - lo) / Math.max(0.08, hi - lo), 0, 1);
          const throttleFlare = gasPressed ? 650 : -220;
          const boostFlare = this.carBoosting ? 850 : 0;
          targetRpm = THREE.MathUtils.clamp(1450 + gearProgress * 4650 + throttleFlare + boostFlare, 880, 7400);
        }
      }
      this.carRpm = THREE.MathUtils.damp(this.carRpm, targetRpm, 9, dt);

      if (absVel > 1.8 && this.carDoorsOpen) {
        this.carDoorsOpen = false;
      }

      const speedFactor = Math.min(1, absVel / 4.2);
      const highSpeedSteerScale = 1 - 0.36 * Math.min(1, speedRatio);
      const steerDir = this.playerVel >= -0.15 ? 1 : -1;
      const wetSteerMod = 1 - 0.14 * this.rainFactor - 0.08 * this.stormFactor;
      this.playerRotY += turn * vehDef.handling * highSpeedSteerScale * wetSteerMod * speedFactor * steerDir * dt;

      const brakeSlide = brakePressed ? 0.62 : 1.0;
      const headingGrip = 13.5 * brakeSlide * (1 - 0.72 * this.rainFactor - 0.1 * this.stormFactor) * (1 - 0.14 * this.fogFactor);
      let headingDiff = this.playerRotY - this.moveHeading;
      while (headingDiff > Math.PI) headingDiff -= Math.PI * 2;
      while (headingDiff < -Math.PI) headingDiff += Math.PI * 2;
      this.moveHeading += headingDiff * Math.min(1, Math.max(1.2, headingGrip) * dt);

      const dx = Math.sin(this.moveHeading) * this.playerVel * dt;
      const dz = Math.cos(this.moveHeading) * this.playerVel * dt;
      const candX = this.playerPos.x + dx;
      const candZ = this.playerPos.z + dz;
      const [rx, rz] = this.resolveCollisions(candX, candZ, 1.85);
      const impacted = Math.hypot(rx - candX, rz - candZ) > 0.08 && absVel > 9;
      if (impacted && !isBicycle) {
        const dmg = Math.min(18, (absVel - 8) * 0.45);
        this.setCarHealth(this.carHealth - dmg);
        this.callbacks.onCarHealthChange?.(this.carHealth);
        this.cameraShake = Math.max(this.cameraShake, Math.min(0.45, absVel * 0.016));
        const fx = Math.sin(this.playerRotY);
        const fz = Math.cos(this.playerRotY);
        // Dramatic crash burst: glowing metallic sparks + dark impact smoke puff from object pool
        for (let sp = 0; sp < 10; sp++) {
          this.spawnParticle(
            candX + fx * 1.65 + (Math.random() - 0.5) * 0.9,
            this.playerPos.y + 0.55 + Math.random() * 0.4,
            candZ + fz * 1.65 + (Math.random() - 0.5) * 0.9,
            (Math.random() - 0.5) * 7.5 - fx * 3.0,
            2.2 + Math.random() * 4.0,
            (Math.random() - 0.5) * 7.5 - fz * 3.0,
            sp < 7 ? 1.0 : 0.25,
            sp < 7 ? 0.65 + Math.random() * 0.3 : 0.26,
            sp < 7 ? 0.14 : 0.28,
            sp < 7 ? 0.38 : 0.85
          );
        }
        this.playerVel *= 0.4;
      }

      this.playerPos.set(rx, groundHeightAt(rx, rz), rz);
      this.parkedVehiclePos.copy(this.playerPos);
      this.parkedVehicleRotY = this.playerRotY;

      this.parkedVehicleRig.group.position.copy(this.parkedVehiclePos);
      this.parkedVehicleRig.group.rotation.y = this.parkedVehicleRotY;

      // Vehicle Exhaust, Boost Flame, Drift Smoke, Off-road Red Dust & Engine Smoke Particles
      const offRoad =
        ROAD_GRID_X.every((gx) => Math.abs(rx - gx) > 10.5) &&
        ROAD_GRID_Z.every((gz) => Math.abs(rz - gz) > 10.5);
      const drifting = !isBicycle && absVel > 9 && (Math.abs(turn) > 0.45 || (brakePressed && absVel > 10));
      const fwdX = Math.sin(this.playerRotY);
      const fwdZ = Math.cos(this.playerRotY);
      const rightX = Math.cos(this.playerRotY);
      const rightZ = -Math.sin(this.playerRotY);

      this.particleEmitAccum += dt;
      if (this.particleEmitAccum >= 0.04 && !isBicycle) {
        this.particleEmitAccum = 0;
        if (this.carBoosting) {
          this.cameraShake = Math.max(this.cameraShake, 0.045);
          this.spawnParticle(
            rx - fwdX * 2.15 + rightX * 0.42,
            this.playerPos.y + 0.34,
            rz - fwdZ * 2.15 + rightZ * 0.42,
            -fwdX * 5.2 + (Math.random() - 0.5) * 0.8,
            0.35,
            -fwdZ * 5.2 + (Math.random() - 0.5) * 0.8,
            0.25,
            0.78,
            1.0,
            0.28
          );
          this.spawnParticle(
            rx - fwdX * 2.2 - rightX * 0.42,
            this.playerPos.y + 0.34,
            rz - fwdZ * 2.2 - rightZ * 0.42,
            -fwdX * 4.5 + (Math.random() - 0.5) * 0.8,
            0.4,
            -fwdZ * 4.5 + (Math.random() - 0.5) * 0.8,
            1.0,
            0.55,
            0.15,
            0.26
          );
        } else if (this.carEngineOn && absVel > 2.5 && Math.random() < 0.45) {
          this.spawnParticle(
            rx - fwdX * 2.15 + rightX * 0.45,
            this.playerPos.y + 0.32,
            rz - fwdZ * 2.15 + rightZ * 0.45,
            -fwdX * 1.4,
            0.48,
            -fwdZ * 1.4,
            0.75,
            0.78,
            0.84,
            0.55
          );
        }

        if (drifting || (offRoad && absVel > 4.0) || (this.rainFactor > 0.35 && absVel > 9)) {
          const isDust = offRoad && this.rainFactor < 0.3;
          const isSpray = !isDust && this.rainFactor > 0.35 && !drifting;
          const cr = isDust ? 0.78 : isSpray ? 0.78 : 0.9;
          const cg = isDust ? 0.46 : isSpray ? 0.88 : 0.92;
          const cb = isDust ? 0.24 : isSpray ? 0.96 : 0.95;
          for (const side of [-0.78, 0.78]) {
            this.spawnParticle(
              rx - fwdX * 1.35 + rightX * side,
              this.playerPos.y + 0.22,
              rz - fwdZ * 1.35 + rightZ * side,
              (Math.random() - 0.5) * 1.4,
              0.6 + Math.random() * 0.65,
              (Math.random() - 0.5) * 1.4,
              cr,
              cg,
              cb,
              0.62
            );
          }
        }

        if (this.carHealth < 45 && Math.random() < 0.5) {
          this.spawnParticle(
            rx + fwdX * 1.55,
            this.playerPos.y + 0.95,
            rz + fwdZ * 1.55,
            (Math.random() - 0.5) * 0.7,
            1.4 + Math.random() * 0.6,
            (Math.random() - 0.5) * 0.7,
            0.22,
            0.24,
            0.27,
            0.95
          );
        }
      }

      const targetSteer = turn * 0.42;
      this.currentSteer = THREE.MathUtils.damp(this.currentSteer, targetSteer, 12, dt);
      for (const pivot of this.parkedVehicleRig.frontSteerPivots) {
        pivot.rotation.y = this.currentSteer;
      }
      this.parkedVehicleRig.steeringWheel.rotation.z = -this.currentSteer * 2.2;
      this.playerRig.leftArm.rotation.z = -this.currentSteer * 0.24;
      this.playerRig.rightArm.rotation.z = -this.currentSteer * 0.24;
      this.playerRig.headGroup.rotation.y = THREE.MathUtils.damp(
        this.playerRig.headGroup.rotation.y,
        this.currentSteer * 0.45,
        8,
        dt
      );

      const isMotorbike = vehDef.category === 'bike' && !isBicycle;
      const wheelieHeld =
        isMotorbike &&
        this.selectedGear === 'D' &&
        absVel > 5.0 &&
        (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('Space') || this.carBoosting);
      const targetWheelie = wheelieHeld ? -0.44 : 0;
      this.wheeliePitch = THREE.MathUtils.damp(this.wheeliePitch, targetWheelie, 7.5, dt);
      if (wheelieHeld && Math.random() < 0.45) {
        this.spawnParticle(
          rx - fwdX * 1.15,
          this.playerPos.y + 0.18,
          rz - fwdZ * 1.15,
          -fwdX * 3.0 + (Math.random() - 0.5) * 1.2,
          0.6 + Math.random() * 0.9,
          -fwdZ * 3.0 + (Math.random() - 0.5) * 1.2,
          0.95,
          0.78,
          0.42,
          0.32
        );
      }

      const targetPitch = braking
        ? 0.042
        : this.carBoosting
          ? -0.048
          : gasPressed && this.selectedGear === 'D' && this.playerVel < maxSpd * 0.85
            ? -0.028
            : 0;
      const targetRoll = -turn * speedFactor * (isMotorbike ? 0.18 : 0.048 + 0.022 * this.rainFactor);
      this.currentPitch = THREE.MathUtils.damp(this.currentPitch, targetPitch + this.wheeliePitch, 9, dt);
      this.currentRoll = THREE.MathUtils.damp(this.currentRoll, targetRoll, 9, dt);
      this.parkedVehicleRig.bodyGroup.rotation.x = this.currentPitch;
      this.parkedVehicleRig.bodyGroup.rotation.z = this.currentRoll;
      const gravelBob = offRoad && absVel > 3.0 ? Math.sin(this.animClock * 31) * 0.032 : 0;
      this.parkedVehicleRig.bodyGroup.position.y =
        absVel > 1.5 ? Math.sin(this.animClock * 24) * 0.015 * Math.min(1, speedRatio) + gravelBob : 0;

      this.parkedVehicleRig.brakeLightMat.emissiveIntensity = braking ? 2.6 : 0.6;
      this.parkedVehicleRig.reverseLightMat.emissiveIntensity = this.carGear === 'R' ? 2.2 : 0.05;

      const spin = this.playerVel * dt * 2.5;
      for (const w of this.parkedVehicleRig.wheels) {
        w.rotation.x += spin;
      }

      this.isMoving = absVel > 0.4;
      soundEngine.updateEngine(
        this.carEngineOn && !isBicycle,
        Math.min(1, speedRatio),
        Math.min(1, this.carRpm / 7200),
        this.carBoosting
      );
      soundEngine.updateTireScreech(drifting && !offRoad ? Math.min(1, absVel / 22) : 0);
      soundEngine.updateWind(speedRatio);
    } else {
      this.carBoosting = false;
      this.headlightSpot.intensity = 0;
      soundEngine.updateTireScreech(0);
      soundEngine.updateWind(0);
      if (this.playerPose === 'sleep') {
        soundEngine.updateEngine(false, 0);
        return;
      }
      const joyX = this.walkJoystick.x;
      const joyY = this.walkJoystick.y;
      const joyMag = Math.min(1, Math.hypot(joyX, joyY));
      const hasJoystick = joyMag > 0.06;

      const sprint =
        this.canSprint &&
        (this.keys.has('ShiftLeft') ||
          this.keys.has('ShiftRight') ||
          this.touchSprintActive ||
          joyMag >= 0.78)
          ? 1.55
          : 1.0;
      const walkSpeed = 7.4 * sprint * this.movementSpeedScale * (1 - 0.08 * this.rainFactor);

      let dx = 0;
      let dz = 0;
      let headYawOffset = turn * 0.18;

      if (hasJoystick) {
        const moveX = Math.sin(this.camYaw) * joyY - Math.cos(this.camYaw) * joyX;
        const moveZ = Math.cos(this.camYaw) * joyY + Math.sin(this.camYaw) * joyX;
        const moveLen = Math.hypot(moveX, moveZ) || 1;
        const normX = moveX / moveLen;
        const normZ = moveZ / moveLen;

        const targetYaw = Math.atan2(normX, normZ);
        let diff = targetYaw - this.playerRotY;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerRotY += diff * Math.min(1, dt * 12);
        this.moveHeading = targetYaw;

        const targetVel = walkSpeed * joyMag;
        this.playerVel = THREE.MathUtils.damp(this.playerVel, targetVel, 12, dt);
        dx = normX * this.playerVel * dt;
        dz = normZ * this.playerVel * dt;
        headYawOffset = THREE.MathUtils.clamp(diff * 0.35, -0.3, 0.3);
      } else {
        this.playerRotY += turn * 2.8 * dt;
        this.moveHeading = this.playerRotY;
        const targetVel = fwd * walkSpeed;
        this.playerVel = THREE.MathUtils.damp(this.playerVel, targetVel, 12, dt);
        dx = Math.sin(this.playerRotY) * this.playerVel * dt;
        dz = Math.cos(this.playerRotY) * this.playerVel * dt;
      }

      const [rx, rz] = this.resolveCollisions(this.playerPos.x + dx, this.playerPos.z + dz, 0.55);
      // Preserve Castle Floor 2 elevation when inside Castle upstairs
      const castle = this.worldHandles.houseDoors.find((h) => h.houseId === 'polokwane_castle');
      const insideCastle =
        castle &&
        Math.abs(rx - castle.cx) < castle.halfW - 0.3 &&
        Math.abs(rz - castle.cz) < castle.halfD - 0.3;
      const onBeachPier = rx >= 382 && rx <= 424 && Math.abs(rz - 162) <= 3.1;
      const baseGroundY =
        insideCastle && this.castleFloor === 2
          ? castle!.groundY + 7.1
          : onBeachPier
            ? 1.65
            : groundHeightAt(rx, rz);

      // Snappy Jump with Coyote Time (130ms) & Jump Buffering (130ms) + Squash-and-Stretch
      if (this.jumpBufferTimer > 0) {
        this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
      }
      if (this.isGrounded) {
        this.coyoteTimer = 0.13;
      } else {
        this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      }
      if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
        this.jumpVelY = 8.6;
        this.isGrounded = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.squashY = 1.15;
        soundEngine.playFootstep(true);
      }
      if (!this.isGrounded) {
        this.jumpVelY -= 24.0 * dt;
        this.jumpOffsetY += this.jumpVelY * dt;
        if (this.jumpOffsetY <= 0) {
          this.jumpOffsetY = 0;
          this.jumpVelY = 0;
          this.isGrounded = true;
          this.squashY = 0.83;
          soundEngine.playFootstep(false);
        }
      }

      const isSprintingNow = sprint > 1 && Math.abs(this.playerVel) > 1.2;
      if (isSprintingNow && !this.wasSprinting && this.isGrounded) {
        this.squashY = Math.max(this.squashY, 1.07);
      }
      this.wasSprinting = isSprintingNow;

      this.isMoving = Math.abs(this.playerVel) > 0.3;
      if (this.punchAnimTimer > 0) {
        this.punchAnimTimer = Math.max(0, this.punchAnimTimer - dt);
      }

      // Hit flash & recoil recovery
      if (this.playerHitFlashTimer > 0) {
        this.playerHitFlashTimer = Math.max(0, this.playerHitFlashTimer - dt);
        const f = this.playerHitFlashTimer / 0.22;
        for (const mat of this.playerRig.flashMats) {
          if (this.playerHitFlashTimer > 0) {
            mat.emissive.setHex(0xff3b30);
            mat.emissiveIntensity = 0.65 * f;
          } else {
            mat.emissive.setHex(0x000000);
            mat.emissiveIntensity = 0;
          }
        }
      }
      if (this.playerRecoilTimer > 0) {
        this.playerRecoilTimer = Math.max(0, this.playerRecoilTimer - dt);
      }

      const idleBreath = Math.sin(this.animClock * 2.5);
      const breathScaleY = !this.isMoving && this.isGrounded ? 1.0 + idleBreath * 0.014 : 1.0;
      this.squashY = THREE.MathUtils.damp(this.squashY, 1.0, 12, dt);
      const finalScaleY = this.squashY * breathScaleY;
      const xzComp = 1.0 / Math.sqrt(Math.max(0.75, finalScaleY));
      this.playerRig.group.scale.set(
        this.playerRig.baseScale.x * xzComp,
        this.playerRig.baseScale.y * finalScaleY,
        this.playerRig.baseScale.z * xzComp
      );

      // Walk/run cycle, step bounce & movement lean/banking
      let stepBobY = 0;
      const recoilPitch = this.playerRecoilTimer > 0 ? -0.22 * (this.playerRecoilTimer / 0.24) : 0;
      const speedNorm = THREE.MathUtils.clamp(Math.abs(this.playerVel) / 11.4, 0, 1);
      const targetLeanPitch = this.isGrounded ? speedNorm * (sprint > 1 ? 0.16 : 0.085) * Math.sign(this.playerVel || 1) : THREE.MathUtils.clamp(-this.jumpVelY * 0.018, -0.14, 0.14);
      const targetLeanRoll = THREE.MathUtils.clamp(turn * speedNorm * 0.09, -0.1, 0.1);
      this.leanPitch = THREE.MathUtils.damp(this.leanPitch, targetLeanPitch + recoilPitch, 10, dt);
      this.leanRoll = THREE.MathUtils.damp(this.leanRoll, targetLeanRoll, 10, dt);

      // Detect Polokwane Waterfront Lake, Bela-Bela Warm Baths Pool, or Golden Coast Indian Ocean for live Swimming!
      const inWaterLake = rx > 22 && rx < 86 && rz > 44 && rz < 82 && Math.abs(rz - 65.5) > 2.75;
      const inWarmPool = Math.hypot(rx + 240, rz - 295) < 19.0;
      const inOcean = rx >= 384 && rz >= 26 && rz <= 325 && !onBeachPier;
      const isSwimmingNow = (inWaterLake || inWarmPool || inOcean) && this.isGrounded;
      if (isSwimmingNow) {
        this.playerPose = 'swim';
        this.swimmingSplashAccum += dt;
        if (this.swimmingSplashAccum >= (this.isMoving ? 0.14 : 0.42)) {
          this.swimmingSplashAccum = 0;
          this.spawnParticle(
            rx + (Math.random() - 0.5) * 0.7,
            baseGroundY + 0.35,
            rz + (Math.random() - 0.5) * 0.7,
            (Math.random() - 0.5) * 1.4,
            0.85 + Math.random() * 0.65,
            (Math.random() - 0.5) * 1.4,
            0.88,
            0.96,
            1.0,
            0.48
          );
        }
      } else if (this.playerPose === 'swim') {
        this.playerPose = 'stand';
      }

      if (this.playerPose === 'swim') {
        const swimPh = this.animClock * (this.isMoving ? 7.8 : 2.8);
        stepBobY = -0.35 + Math.sin(swimPh * 0.7) * 0.06;
        this.leanPitch = THREE.MathUtils.damp(this.leanPitch, 1.18, 8, dt);
        this.leanRoll = THREE.MathUtils.damp(this.leanRoll, Math.sin(swimPh) * 0.16, 8, dt);
        this.playerRig.leftArm.rotation.x = -1.6 + Math.sin(swimPh) * 1.45;
        this.playerRig.rightArm.rotation.x = -1.6 - Math.sin(swimPh) * 1.45;
        this.playerRig.leftArm.rotation.z = -0.35;
        this.playerRig.rightArm.rotation.z = 0.35;
        this.playerRig.leftLeg.rotation.x = Math.sin(swimPh * 1.8) * 0.36;
        this.playerRig.rightLeg.rotation.x = -Math.sin(swimPh * 1.8) * 0.36;
        this.playerRig.headGroup.rotation.x = -0.82;
      } else if (this.playerPose === 'dance' && !this.isMoving && this.isGrounded) {
        // Authentic Amapiano / Kwaito groove dance animation!
        const dPh = this.animClock * 6.4;
        const beat = Math.abs(Math.sin(dPh));
        stepBobY = beat * 0.095;
        this.leanRoll = Math.sin(dPh * 0.5) * 0.14;
        this.leanPitch = Math.sin(dPh) * 0.07;
        this.playerRig.leftArm.rotation.x = -0.85 + Math.sin(dPh) * 0.65;
        this.playerRig.rightArm.rotation.x = -0.85 - Math.sin(dPh) * 0.65;
        this.playerRig.leftArm.rotation.z = -0.42 - Math.cos(dPh * 0.5) * 0.35;
        this.playerRig.rightArm.rotation.z = 0.42 - Math.cos(dPh * 0.5) * 0.35;
        this.playerRig.leftLeg.rotation.x = Math.sin(dPh * 0.5) * 0.24;
        this.playerRig.rightLeg.rotation.x = -Math.sin(dPh * 0.5) * 0.24;
        this.playerRig.headGroup.rotation.y = Math.sin(dPh * 0.5) * 0.28;
        this.playerRig.headGroup.rotation.x = Math.sin(dPh) * 0.12;
      } else if (this.playerPose === 'sit' && !this.isMoving) {
        stepBobY = -0.14;
        this.playerRig.leftLeg.rotation.x = -1.35;
        this.playerRig.rightLeg.rotation.x = -1.35;
        this.playerRig.leftArm.rotation.x = -0.45 + idleBreath * 0.04;
        this.playerRig.rightArm.rotation.x = -0.45 - idleBreath * 0.04;
      } else if (this.playerPose === 'cook' && !this.isMoving) {
        const stir = Math.sin(this.animClock * 6.4);
        stepBobY = Math.abs(stir) * 0.025;
        this.playerRig.leftArm.rotation.x = -0.85 + stir * 0.22;
        this.playerRig.rightArm.rotation.x = -1.05 - stir * 0.35;
        this.playerRig.rightArm.rotation.z = 0.16 + Math.cos(this.animClock * 6.4) * 0.18;
        this.playerRig.leftLeg.rotation.x = 0;
        this.playerRig.rightLeg.rotation.x = 0;
      } else if (this.playerPose === 'workout' && !this.isMoving) {
        const wp = Math.sin(this.animClock * 5.2);
        stepBobY = Math.max(0, wp) * 0.08;
        this.playerRig.leftArm.rotation.x = -2.4 + wp * 0.75;
        this.playerRig.rightArm.rotation.x = -2.4 + wp * 0.75;
        this.playerRig.leftLeg.rotation.x = -wp * 0.25;
        this.playerRig.rightLeg.rotation.x = -wp * 0.25;
      } else if (this.playerPose === 'propose' && !this.isMoving) {
        // Kneeling marriage proposal holding up the open red ring box!
        stepBobY = -0.34;
        this.leanPitch = THREE.MathUtils.damp(this.leanPitch, 0.06, 8, dt);
        this.playerRig.leftLeg.rotation.x = -1.18;
        this.playerRig.rightLeg.rotation.x = 0.88;
        this.playerRig.rightArm.rotation.x = -1.48 + Math.sin(this.animClock * 3) * 0.05;
        this.playerRig.rightArm.rotation.z = -0.08;
        this.playerRig.leftArm.rotation.x = -0.52;
        this.playerRig.headGroup.rotation.x = -0.22;
      } else if (this.playerPose === 'kiss' && !this.isMoving) {
        const sway = Math.sin(this.animClock * 3.5);
        this.leanPitch = THREE.MathUtils.damp(this.leanPitch, 0.14, 10, dt);
        this.leanRoll = sway * 0.05;
        this.playerRig.leftArm.rotation.x = -1.05;
        this.playerRig.rightArm.rotation.x = -1.05;
        this.playerRig.leftArm.rotation.z = 0.22;
        this.playerRig.rightArm.rotation.z = -0.22;
        this.playerRig.leftLeg.rotation.x = 0;
        this.playerRig.rightLeg.rotation.x = 0;
        this.playerRig.headGroup.rotation.z = 0.15;
      } else if (this.playerPose === 'flirt' && !this.isMoving) {
        const wave = Math.sin(this.animClock * 5.2);
        this.leanRoll = wave * 0.06;
        this.playerRig.rightArm.rotation.x = -1.25 + wave * 0.24;
        this.playerRig.leftArm.rotation.x = -0.32;
        this.playerRig.headGroup.rotation.y = wave * 0.2;
      } else if (this.playerPose === 'airplane' && !this.isMoving) {
        // Lifting toddler up high doing "airplane!" swoops!
        const swoop = Math.sin(this.animClock * 4.8);
        stepBobY = Math.abs(swoop) * 0.08;
        this.leanRoll = swoop * 0.18;
        this.playerRig.leftArm.rotation.x = -2.55;
        this.playerRig.rightArm.rotation.x = -2.55;
        this.playerRig.leftArm.rotation.z = -0.22;
        this.playerRig.rightArm.rotation.z = 0.22;
        this.playerRig.headGroup.rotation.x = -0.28;
      } else if (this.playerPose === 'care' && !this.isMoving) {
        // Crouching down to feed child or change diaper
        stepBobY = -0.28;
        this.leanPitch = THREE.MathUtils.damp(this.leanPitch, 0.22, 10, dt);
        this.playerRig.leftLeg.rotation.x = -0.92;
        this.playerRig.rightLeg.rotation.x = -0.92;
        this.playerRig.leftArm.rotation.x = -1.12 + Math.sin(this.animClock * 6) * 0.15;
        this.playerRig.rightArm.rotation.x = -1.12 - Math.sin(this.animClock * 6) * 0.15;
      } else if (this.playerPose === 'slip_slide' && !this.isMoving) {
        stepBobY = -0.46;
        this.leanPitch = THREE.MathUtils.damp(this.leanPitch, 1.28, 9, dt);
        this.playerRig.leftArm.rotation.x = -2.6;
        this.playerRig.rightArm.rotation.x = -2.6;
        this.playerRig.leftLeg.rotation.x = Math.sin(this.animClock * 10) * 0.25;
        this.playerRig.rightLeg.rotation.x = -Math.sin(this.animClock * 10) * 0.25;
      } else if (this.playerPose === 'swing' && !this.isMoving) {
        const sw = Math.sin(this.animClock * 2.2);
        stepBobY = 0.35 + Math.abs(sw) * 0.22;
        this.leanPitch = sw * 0.28;
        this.playerRig.leftLeg.rotation.x = -1.25 + sw * 0.35;
        this.playerRig.rightLeg.rotation.x = -1.25 + sw * 0.35;
        this.playerRig.leftArm.rotation.x = -1.85;
        this.playerRig.rightArm.rotation.x = -1.85;
      } else if (!this.isGrounded) {
        const airTuck = THREE.MathUtils.clamp(this.jumpVelY / 8.6, -1, 1);
        this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.leftLeg.rotation.x, airTuck * 0.35 - 0.18, 10, dt);
        this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.rightLeg.rotation.x, -airTuck * 0.35 + 0.12, 10, dt);
        this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(this.playerRig.leftArm.rotation.x, -0.45 - airTuck * 0.35, 10, dt);
        this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.x, -0.45 - airTuck * 0.35, 10, dt);
        this.playerRig.leftArm.rotation.z = THREE.MathUtils.damp(this.playerRig.leftArm.rotation.z, -0.18, 10, dt);
        this.playerRig.rightArm.rotation.z = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.z, 0.18, 10, dt);
        this.playerRig.headGroup.rotation.x = THREE.MathUtils.damp(this.playerRig.headGroup.rotation.x, -airTuck * 0.12, 8, dt);
      } else if (this.isMoving) {
        soundEngine.playFootstep(sprint > 1);
        this.playerPose = 'stand';
        if (this.playerRig.ringBoxGroup) this.playerRig.ringBoxGroup.visible = false;
        this.walkPhase += dt * (sprint > 1 ? 13 : 9);
        const swing = Math.sin(this.walkPhase) * (sprint > 1 ? 0.68 : 0.54);
        stepBobY = Math.abs(Math.sin(this.walkPhase)) * (sprint > 1 ? 0.055 : 0.028);
        this.playerRig.leftLeg.rotation.x = swing;
        this.playerRig.rightLeg.rotation.x = -swing;
        this.playerRig.leftArm.rotation.x = -swing * 0.85;
        this.playerRig.rightArm.rotation.x = swing * 0.85;
        if (this.playerRig.jacketHem) {
          this.playerRig.jacketHem.rotation.x = Math.sin(this.walkPhase * 2) * 0.08 + 0.06;
        }
        this.playerRig.leftArm.rotation.z = THREE.MathUtils.damp(this.playerRig.leftArm.rotation.z, -0.04, 10, dt);
        this.playerRig.rightArm.rotation.z = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.z, 0.04, 10, dt);
        this.playerRig.headGroup.rotation.y = THREE.MathUtils.damp(
          this.playerRig.headGroup.rotation.y,
          headYawOffset,
          9,
          dt
        );
        this.playerRig.headGroup.rotation.x = THREE.MathUtils.damp(
          this.playerRig.headGroup.rotation.x,
          -this.leanPitch * 0.45,
          8,
          dt
        );
      } else {
        this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.leftLeg.rotation.x, 0, 10, dt);
        this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.rightLeg.rotation.x, 0, 10, dt);
        this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(
          this.playerRig.leftArm.rotation.x,
          idleBreath * 0.045,
          6,
          dt
        );
        this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(
          this.playerRig.rightArm.rotation.x,
          -idleBreath * 0.045,
          6,
          dt
        );
        if (this.playerRig.jacketHem) {
          this.playerRig.jacketHem.rotation.x = THREE.MathUtils.damp(this.playerRig.jacketHem.rotation.x, 0, 8, dt);
        }
        this.playerRig.leftArm.rotation.z = THREE.MathUtils.damp(this.playerRig.leftArm.rotation.z, -0.055 - idleBreath * 0.015, 8, dt);
        this.playerRig.rightArm.rotation.z = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.z, 0.055 + idleBreath * 0.015, 8, dt);
        this.playerRig.headGroup.rotation.y = THREE.MathUtils.damp(
          this.playerRig.headGroup.rotation.y,
          idleBreath * 0.085,
          4,
          dt
        );
        this.playerRig.headGroup.rotation.x = THREE.MathUtils.damp(
          this.playerRig.headGroup.rotation.x,
          idleBreath * 0.025,
          4,
          dt
        );
      }

      this.playerPos.set(rx, baseGroundY + this.jumpOffsetY, rz);
      this.playerRig.group.position.set(rx, baseGroundY + this.jumpOffsetY + stepBobY, rz);
      this.playerRig.group.rotation.set(this.leanPitch, this.playerRotY, this.leanRoll, 'YXZ');

      // GTA V aiming / reloading upper-body pose
      if (this.equippedWeaponId && this.reloadingUntil > performance.now()) {
        const p = Math.sin(
          Math.min(1, (performance.now() - this.reloadStartedAt) / Math.max(1, this.reloadDurationMs)) * Math.PI
        );
        this.playerRig.rightArm.rotation.x = -0.95 - p * 0.45;
        this.playerRig.leftArm.rotation.x = -1.25 - p * 0.25;
        this.playerRig.leftArm.rotation.z = 0.25 * p;
      } else if (this.equippedWeaponId && (this.isAiming || this.rightMouseAiming)) {
        const def = WEAPON_CATALOG.find((w) => w.id === this.equippedWeaponId);
        let diff = this.camYaw - this.playerRotY;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerRotY += diff * Math.min(1, dt * 16);
        this.playerRig.group.rotation.y = this.playerRotY;
        this.playerRig.rightArm.rotation.x = -1.52 + this.camPitch * 0.65;
        this.playerRig.leftArm.rotation.x = def?.category === 'pistol' ? -1.32 + this.camPitch * 0.65 : -1.48 + this.camPitch * 0.65;
        this.playerRig.leftArm.rotation.z = 0.28;
      }

      if (this.punchAnimTimer > 0) {
        const thrust = Math.sin((this.punchAnimTimer / 0.24) * Math.PI);
        if (this.punchComboSide === 0) {
          this.playerRig.rightArm.rotation.x = -1.72 * thrust - 0.25;
          this.playerRig.leftArm.rotation.x = -0.82;
        } else {
          this.playerRig.leftArm.rotation.x = -1.72 * thrust - 0.25;
          this.playerRig.rightArm.rotation.x = -0.82;
        }
      }
      soundEngine.updateEngine(false, 0);
    }
  }

  private isHeadlightsActive(): boolean {
    if (this.carHeadlightMode === 'off') return false;
    if (this.carHeadlightMode === 'low' || this.carHeadlightMode === 'high') return true;
    return (
      this.currentTimeOfDay === 'night' ||
      this.currentTimeOfDay === 'sunset' ||
      this.rainFactor > 0.25 ||
      this.fogFactor > 0.25
    );
  }

  private updateCarSystems(dt: number) {
    const rig = this.parkedVehicleRig;

    // 1. Hinged Car Doors smooth swing (+ driver-only door for GTA SA enter/exit!)
    if (this.doorAutoCloseTimer > 0) {
      this.doorAutoCloseTimer = Math.max(0, this.doorAutoCloseTimer - dt);
      if (this.doorAutoCloseTimer === 0) this.carDoorsOpen = false;
    }
    const targetLeftDoor = this.carDoorsOpen || this.driverDoorOnlyOpen ? 1.06 : 0;
    const targetRightDoor = this.carDoorsOpen ? 1.02 : 0;
    this.driverDoorOpenAngle = THREE.MathUtils.damp(this.driverDoorOpenAngle, targetLeftDoor, 11, dt);
    this.doorOpenAngle = THREE.MathUtils.damp(this.doorOpenAngle, targetRightDoor, 10, dt);
    rig.leftDoorPivot.rotation.y = this.driverDoorOpenAngle;
    rig.rightDoorPivot.rotation.y = -this.doorOpenAngle;

    // 1B. Alternating Red/Blue Police Siren Strobe Lightbar animation on player police vehicle
    if (rig.sirenRedMat && rig.sirenBlueMat) {
      const fastPulse = Math.floor(this.animClock * (this.wantedVisualActive ? 11.5 : 4.5)) % 2 === 0;
      rig.sirenRedMat.emissiveIntensity = fastPulse ? 3.2 : 0.15;
      rig.sirenBlueMat.emissiveIntensity = fastPulse ? 0.15 : 3.2;
    }

    // 2. Turn Signals & Hazard Lights + Lock Chirp Flash
    if (this.lockFlashTimer > 0) {
      this.lockFlashTimer = Math.max(0, this.lockFlashTimer - dt);
    }
    const anySignal = this.carHazards || this.carLeftSignal || this.carRightSignal;
    if (anySignal) {
      this.blinkerTimer += dt;
      if (this.blinkerTimer >= 0.42) {
        this.blinkerTimer = 0;
        this.blinkerOn = !this.blinkerOn;
        if (this.inVehicle) {
          soundEngine.playIndicatorClick(this.blinkerOn);
        }
      }
    } else {
      this.blinkerOn = false;
      this.blinkerTimer = 0;
    }

    const lockFlash = this.lockFlashTimer > 0 && Math.floor(this.lockFlashTimer * 12) % 2 === 0;
    const leftGlow =
      lockFlash || ((this.carHazards || this.carLeftSignal) && this.blinkerOn) ? 2.6 : 0.06;
    const rightGlow =
      lockFlash || ((this.carHazards || this.carRightSignal) && this.blinkerOn) ? 2.6 : 0.06;
    rig.leftTurnMat.emissiveIntensity = leftGlow;
    rig.rightTurnMat.emissiveIntensity = rightGlow;

    // 3. Windshield Wipers (Auto during rain or manual toggle)
    const wipersActive =
      this.carWipersManual !== null ? this.carWipersManual : this.rainFactor > 0.25;
    if (wipersActive) {
      this.wiperPhase += dt * (this.rainFactor > 0.5 ? 5.8 : 4.2);
      const sweep = Math.sin(this.wiperPhase) * 0.68;
      rig.wipers.forEach((w) => {
        w.rotation.z = sweep;
      });
    } else {
      rig.wipers.forEach((w) => {
        w.rotation.z = THREE.MathUtils.damp(w.rotation.z, -0.58, 8, dt);
      });
    }

    // 4. Headlights (Off / Auto / Low / High Beam)
    const activeLights = this.isHeadlightsActive();
    const isHigh = this.carHeadlightMode === 'high';
    rig.headLightMat.emissiveIntensity = activeLights ? (isHigh ? 2.8 : 1.65) : 0.12;
    if (rig.headlightBeams) {
      const showBeams = activeLights && (this.carEngineOn || this.carHeadlightMode !== 'auto');
      rig.headlightBeams.visible = showBeams;
      if (showBeams) {
        rig.headlightBeams.scale.set(isHigh ? 1.15 : 1.0, 1.0, isHigh ? 1.38 : 1.0);
      }
    }

    if (this.inVehicle && activeLights && (this.carEngineOn || this.carHeadlightMode !== 'auto')) {
      this.headlightSpot.intensity = isHigh ? 13.5 : 7.8;
      this.headlightSpot.distance = isHigh ? 85 : 55;
      this.headlightSpot.angle = isHigh ? Math.PI / 4.2 : Math.PI / 5;
      this.headlightSpot.position.set(
        this.parkedVehiclePos.x + Math.sin(this.parkedVehicleRotY) * 2.2,
        this.parkedVehiclePos.y + 1.0,
        this.parkedVehiclePos.z + Math.cos(this.parkedVehicleRotY) * 2.2
      );
      this.headlightSpot.target.position.set(
        this.parkedVehiclePos.x + Math.sin(this.parkedVehicleRotY) * (isHigh ? 26 : 18),
        this.parkedVehiclePos.y + 0.1,
        this.parkedVehiclePos.z + Math.cos(this.parkedVehicleRotY) * (isHigh ? 26 : 18)
      );
    } else {
      this.headlightSpot.intensity = 0;
    }

    if (!this.inVehicle) {
      rig.brakeLightMat.emissiveIntensity = 0.25;
      rig.reverseLightMat.emissiveIntensity = 0.04;
    }
  }

  private updateAmbientTraffic(dt: number) {
    const lightsNeeded =
      this.currentTimeOfDay === 'night' ||
      this.currentTimeOfDay === 'sunset' ||
      this.rainFactor > 0.25 ||
      this.fogFactor > 0.25;
    const raining = this.rainFactor > 0.28;
    const aiBlinkOn = Math.floor(this.animClock * 2.4) % 2 === 0;
    const wiperSweep = raining ? Math.sin(this.animClock * 5.5) * 0.62 : -0.58;

    for (let i = 0; i < this.ambientCars.length; i++) {
      const car = this.ambientCars[i];
      const ix = ROAD_GRID_X[car.toCol];
      const iz = ROAD_GRID_Z[car.toRow];
      const segDx = Math.sign(ix - ROAD_GRID_X[car.fromCol]);
      const segDz = Math.sign(iz - ROAD_GRID_Z[car.fromRow]);

      // Target keeps vehicle in South African left-hand lane
      const targetX = ix + segDz * 3.8;
      const targetZ = iz - segDx * 3.8;

      const distToCenter = (ix - car.x) * segDx + (iz - car.z) * segDz;

      // Advance to next road node smoothly before entering corner apex
      const turnLead = car.turnIntent === 'straight' ? 7.5 : 11.2;
      if (distToCenter < turnLead) {
        if (car.toCol === car.destCol && car.toRow === car.destRow) {
          const [ndc, ndr] = this.pickDestinationNode(car.toCol, car.toRow);
          car.destCol = ndc;
          car.destRow = ndr;
        }
        const prevCol = car.toCol;
        const prevRow = car.toRow;
        const [nCol, nRow] = this.pickNextRoadNode(
          car.nextCol,
          car.nextRow,
          prevCol,
          prevRow,
          car.destCol,
          car.destRow
        );
        car.fromCol = prevCol;
        car.fromRow = prevRow;
        car.toCol = car.nextCol;
        car.toRow = car.nextRow;
        car.nextCol = nCol;
        car.nextRow = nRow;
        car.turnIntent = this.computeTurnIntent(
          car.fromCol,
          car.fromRow,
          car.toCol,
          car.toRow,
          car.nextCol,
          car.nextRow
        );
      }

      // 1. Traffic signal obedience at signalized intersections
      let targetSpeed = car.baseSpeed * (1 - 0.14 * this.rainFactor - 0.16 * this.fogFactor);
      let braking = false;

      if (this.signalizedNodes.has(`${car.toCol},${car.toRow}`)) {
        const axisSignal = Math.abs(segDx) > 0.5 ? this.ewLightState : this.nsLightState;
        if (axisSignal !== 'green' && distToCenter > 11.4 && distToCenter < 28.0) {
          const cap =
            distToCenter <= 13.6 ? 0 : Math.max(0, (distToCenter - 12.6) * 1.15);
          if (cap < targetSpeed) {
            targetSpeed = cap;
            braking = true;
          }
        }
      }

      // 2. Car-following & obstacle yielding (other AI cars, fleet taxis & player)
      const fx = Math.sin(car.rotY);
      const fz = Math.cos(car.rotY);
      const distToPlayerSq = (car.x - this.playerPos.x) ** 2 + (car.z - this.playerPos.z) ** 2;
      const isNearOrVisible = car.rig.group.visible || distToPlayerSq < 85 * 85;

      if (isNearOrVisible) {
        for (let j = 0; j < this.ambientCars.length; j++) {
          if (i === j) continue;
          const other = this.ambientCars[j];
          const rx = other.x - car.x;
          const rz = other.z - car.z;
          const forwardDist = rx * fx + rz * fz;
          if (forwardDist > 0.5 && forwardDist < 17.5) {
            const lateralDist = Math.abs(rx * fz - rz * fx);
            if (lateralDist < 2.65) {
              const cap =
                forwardDist < 7.2
                  ? 0
                  : Math.max(other.speed * 0.92, car.baseSpeed * ((forwardDist - 7.2) / 10.3));
              if (cap < targetSpeed) {
                targetSpeed = cap;
                braking = true;
              }
            }
          }
        }

        for (let k = 0; k < this.fleetSimTaxis.length; k++) {
          const ft = this.fleetSimTaxis[k];
          const rx = ft.x - car.x;
          const rz = ft.z - car.z;
          const forwardDist = rx * fx + rz * fz;
          if (forwardDist > 0.5 && forwardDist < 16.5) {
            const lateralDist = Math.abs(rx * fz - rz * fx);
            if (lateralDist < 2.65) {
              const cap = forwardDist < 7.2 ? 0 : car.baseSpeed * ((forwardDist - 7.2) / 9.3);
              if (cap < targetSpeed) {
                targetSpeed = cap;
                braking = true;
              }
            }
          }
        }
      }

      // Yield to player (on foot or in player's car)
      const prx = this.playerPos.x - car.x;
      const prz = this.playerPos.z - car.z;
      const pForward = prx * fx + prz * fz;
      if (pForward > 0.5 && pForward < 16.0) {
        const pLat = Math.abs(prx * fz - prz * fx);
        if (pLat < 2.8) {
          const cap = pForward < 6.8 ? 0 : car.baseSpeed * ((pForward - 6.8) / 9.2);
          if (cap < targetSpeed) {
            targetSpeed = cap;
            braking = true;
          }
        }
      }

      // Slow smoothly while cornering
      if (car.turnIntent !== 'straight' && distToCenter < 20) {
        targetSpeed = Math.min(targetSpeed, 8.8);
      }

      car.speed = THREE.MathUtils.damp(car.speed, targetSpeed, braking ? 7.5 : 3.2, dt);

      // Steering toward target lane waypoint
      const toVecX = targetX - car.x;
      const toVecZ = targetZ - car.z;
      const desiredRot = Math.atan2(toVecX, toVecZ);
      let rotDiff = desiredRot - car.rotY;
      while (rotDiff > Math.PI) rotDiff -= Math.PI * 2;
      while (rotDiff < -Math.PI) rotDiff += Math.PI * 2;
      car.rotY += rotDiff * Math.min(1, dt * (car.speed > 1 ? 5.2 : 1.5));

      const step = car.speed * dt;
      car.x += Math.sin(car.rotY) * step;
      car.z += Math.cos(car.rotY) * step;

      if (!car.rig.group.visible) continue;

      car.rig.group.position.set(car.x, groundHeightAt(car.x, car.z), car.z);
      car.rig.group.rotation.y = car.rotY;

      const steerAngle = THREE.MathUtils.clamp(rotDiff * 0.85, -0.4, 0.4);
      for (const piv of car.rig.frontSteerPivots) {
        piv.rotation.y = steerAngle;
      }
      car.rig.steeringWheel.rotation.z = -steerAngle * 2.0;
      for (const w of car.rig.wheels) {
        w.rotation.x += step * 2.2;
      }

      // Subtle suspension bob & body tilt on turning/braking for living AI traffic
      car.rig.bodyGroup.position.y =
        car.speed > 1.2 ? Math.sin(this.animClock * 20 + i * 1.7) * 0.011 : 0;
      car.rig.bodyGroup.rotation.x = THREE.MathUtils.damp(
        car.rig.bodyGroup.rotation.x,
        braking ? 0.028 : 0,
        8,
        dt
      );
      car.rig.bodyGroup.rotation.z = THREE.MathUtils.damp(
        car.rig.bodyGroup.rotation.z,
        -steerAngle * Math.min(1, car.speed / 12) * 0.06,
        8,
        dt
      );
      if (car.rig.headlightBeams) {
        car.rig.headlightBeams.visible = lightsNeeded;
      }

      // Realistic Lights, Brake Flare, Turn Indicators & Rain Wipers on AI Cars
      car.rig.headLightMat.emissiveIntensity = lightsNeeded ? 1.55 : 0.1;
      car.rig.brakeLightMat.emissiveIntensity = braking || car.speed < 0.8 ? 2.4 : 0.35;
      const showBlink = distToCenter < 28 && car.turnIntent !== 'straight' && aiBlinkOn;
      car.rig.leftTurnMat.emissiveIntensity = showBlink && car.turnIntent === 'left' ? 2.4 : 0.06;
      car.rig.rightTurnMat.emissiveIntensity = showBlink && car.turnIntent === 'right' ? 2.4 : 0.06;
      for (const w of car.rig.wipers) {
        w.rotation.z = THREE.MathUtils.damp(w.rotation.z, wiperSweep, 10, dt);
      }
      // Police patrol & chase flashing red/blue lightbar strobe animations!
      if (car.isPolice && car.rig.sirenRedMat && car.rig.sirenBlueMat) {
        const urgent = this.wantedVisualActive;
        const strobe = Math.floor(this.animClock * (urgent ? 12 : 4.2) + i) % 2 === 0;
        car.rig.sirenRedMat.emissiveIntensity = strobe ? (urgent ? 3.4 : 2.0) : 0.12;
        car.rig.sirenBlueMat.emissiveIntensity = strobe ? 0.12 : (urgent ? 3.4 : 2.0);
      }
    }
  }

  private updatePedestrians(dt: number) {
    const isSleepHours = this.worldHour < 6.0 || this.worldHour > 20.0;
    const playerFastInCar = this.inVehicle && Math.abs(this.playerVel) > 14;

    for (const ped of this.pedestrians) {
      // Roommates & Romance Partners stay visible day & night!
      if (ped.roommateId) {
        if (ped.roommateId === this.activeProtagonistId) {
          ped.rig.group.visible = false;
          continue;
        }
      } else if (ped.isRomanceNpc) {
        ped.rig.group.visible = true;
      } else if (isSleepHours) {
        // NPCs go inside their houses at night (6am - 8pm outdoors)
        ped.rig.group.visible = false;
        continue;
      }

      if (ped.romanceReactTimer && ped.romanceReactTimer > 0) {
        ped.romanceReactTimer = Math.max(0, ped.romanceReactTimer - dt);
        const dx = this.playerPos.x - ped.rig.group.position.x;
        const dz = this.playerPos.z - ped.rig.group.position.z;
        ped.targetRotY = Math.atan2(dx, dz);
        let rDiff = ped.targetRotY - ped.rig.group.rotation.y;
        while (rDiff > Math.PI) rDiff -= Math.PI * 2;
        while (rDiff < -Math.PI) rDiff += Math.PI * 2;
        ped.rig.group.rotation.y += rDiff * Math.min(1, dt * 8);
        if (ped.rig.group.visible) {
          ped.rig.leftLeg.rotation.x = 0;
          ped.rig.rightLeg.rotation.x = 0;
          if (ped.romanceReactKind === 'propose') {
            // Dazzled hands up near cheeks!
            ped.rig.leftArm.rotation.x = -1.95 + Math.sin(this.animClock * 8) * 0.1;
            ped.rig.rightArm.rotation.x = -1.95 + Math.cos(this.animClock * 8) * 0.1;
            ped.rig.headGroup.rotation.x = 0.18;
          } else if (ped.romanceReactKind === 'kiss') {
            ped.rig.leftArm.rotation.x = -1.05;
            ped.rig.rightArm.rotation.x = -1.05;
            ped.rig.headGroup.rotation.z = -0.14;
          } else {
            ped.rig.rightArm.rotation.x = -1.35 + Math.sin(this.animClock * 7) * 0.25;
            ped.rig.leftArm.rotation.x = -0.35;
          }
        }
        continue;
      }

      const isVisible = ped.rig.group.visible;

      // Knocked-out recovery state after losing a fight
      if (ped.koRemaining > 0) {
        ped.koRemaining = Math.max(0, ped.koRemaining - dt);
        ped.aiState = 'idle';
        if (ped.alertSprite) ped.alertSprite.visible = false;
        ped.rig.group.rotation.x = -Math.PI / 2;
        ped.rig.group.position.y = ped.groundY + 0.22;
        if (ped.koRemaining <= 0) {
          ped.hp = ped.maxHp;
          ped.fightingBack = false;
          ped.rig.group.rotation.x = 0;
          ped.rig.group.position.y = ped.groundY;
          for (const mat of ped.rig.flashMats) {
            mat.emissive.setHex(0x000000);
            mat.emissiveIntensity = 0;
          }
        }
        continue;
      }

      if (ped.hitFlashTimer > 0) {
        ped.hitFlashTimer = Math.max(0, ped.hitFlashTimer - dt);
        const f = ped.hitFlashTimer / 0.22;
        if (isVisible) ped.rig.group.rotation.x = -0.22 * f;
        for (const mat of ped.rig.flashMats) {
          if (ped.hitFlashTimer > 0) {
            mat.emissive.setHex(0xffffff);
            mat.emissiveIntensity = 0.5 * f;
          } else {
            mat.emissive.setHex(0x000000);
            mat.emissiveIntensity = 0;
          }
        }
      } else if (isVisible) {
        ped.rig.group.rotation.x = THREE.MathUtils.damp(ped.rig.group.rotation.x, 0, 12, dt);
      }

      const px = ped.rig.group.position.x;
      const pz = ped.rig.group.position.z;
      const distToPlayer = Math.hypot(px - this.playerPos.x, pz - this.playerPos.z);
      const nowMs = performance.now();

      if (ped.alertCooldown > 0) {
        ped.alertCooldown = Math.max(0, ped.alertCooldown - dt);
      }

      // Smooth turn helper (shortest angle toward targetRotY so NPCs never snap robotically)
      const smoothTurn = (rate: number) => {
        let diff = ped.targetRotY - ped.rig.group.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        ped.rig.group.rotation.y += diff * Math.min(1, dt * rate);
      };

      // Update floating "!" Alert icon visibility & pop animation
      const showAlertIcon =
        isVisible &&
        (ped.aiState === 'alert' ||
          (ped.aiState === 'react' && (ped.fightingBack || (playerFastInCar && distToPlayer < 10.5))));
      if (ped.alertSprite) {
        ped.alertSprite.visible = showAlertIcon;
        if (showAlertIcon) {
          const pop = 0.52 + Math.sin(this.animClock * 11 + ped.phase) * 0.08;
          ped.alertSprite.scale.set(pop, pop, 1);
          ped.alertSprite.position.y = 2.08 + Math.sin(this.animClock * 6 + ped.phase) * 0.06;
        }
      }

      if (ped.talkAnimTimer > 0) {
        ped.talkAnimTimer = Math.max(0, ped.talkAnimTimer - dt);
        if (isVisible) {
          ped.rig.headGroup.rotation.x = Math.sin(this.animClock * 10 + ped.phase) * 0.09;
          ped.rig.headGroup.rotation.y = Math.sin(this.animClock * 6 + ped.phase) * 0.14;
        }
      } else if (isVisible) {
        ped.rig.headGroup.rotation.x = THREE.MathUtils.damp(ped.rig.headGroup.rotation.x, 0, 8, dt);
        ped.rig.headGroup.rotation.y = THREE.MathUtils.damp(ped.rig.headGroup.rotation.y, 0, 8, dt);
      }

      // REACT: Run away & shout warnings when player drives fast nearby!
      if (playerFastInCar && distToPlayer < 9.5) {
        ped.fightingBack = false;
        ped.aiState = 'react';
        ped.aiStateTimer = 0.7;
        if (!this.paused && nowMs - ped.lastShoutAt > 5500 && nowMs - this.lastAmbientVoiceAt > 2400) {
          this.lastAmbientVoiceAt = nowMs;
          this.emitNpcVoice(ped, 'shout_speed', false);
        }
        const awayX = px - this.playerPos.x;
        const awayZ = pz - this.playerPos.z;
        ped.targetRotY = Math.atan2(awayX, awayZ);
        smoothTurn(10);
        ped.posAlong += (ped.axis === 'x' ? Math.sign(awayX) : Math.sign(awayZ)) * 5.2 * dt;
        ped.phase += dt * 15;
        if (isVisible) {
          const s = Math.sin(ped.phase) * 0.65;
          ped.rig.leftLeg.rotation.x = s;
          ped.rig.rightLeg.rotation.x = -s;
          ped.rig.leftArm.rotation.x = -s * 0.9;
          ped.rig.rightArm.rotation.x = s * 0.9;
        }
        if (ped.axis === 'x') {
          ped.rig.group.position.set(ped.posAlong, ped.groundY, ped.sidewalkCoord);
        } else {
          ped.rig.group.position.set(ped.sidewalkCoord, ped.groundY, ped.posAlong);
        }
        continue;
      }

      // Living Limpopo street voices: pass-by greetings, phone calls & ambient chatter
      if (
        !this.paused &&
        !this.inJet &&
        !this.switchTransition &&
        !ped.fightingBack &&
        nowMs - this.lastAmbientVoiceAt > 8500 &&
        nowMs - ped.lastSpokeAt > 26000
      ) {
        if (!this.inVehicle && distToPlayer < 4.6) {
          this.lastAmbientVoiceAt = nowMs;
          ped.greetWaveTimer = 1.4;
          this.emitNpcVoice(ped, 'pass_by', false);
        } else if (distToPlayer < 7.8 && ped.activity === 'phone') {
          this.lastAmbientVoiceAt = nowMs;
          this.emitNpcVoice(ped, 'phone', false);
        } else if (distToPlayer < 10.5 && (ped.activity === 'chat' || ped.activity === 'wait_taxi' || ped.npcRole === 'taxi_marshal' || ped.npcRole === 'market_vendor' || ped.npcRole === 'spaza_mama')) {
          this.lastAmbientVoiceAt = nowMs;
          this.emitNpcVoice(ped, 'chatter', false);
        }
      }

      // REACT (CHASE): NPC Fighting Back AI — chases player, squares up & throws punches!
      if (ped.fightingBack) {
        ped.aiState = 'react';
        if (this.inVehicle || this.inJet || distToPlayer > 16) {
          ped.fightingBack = false;
          ped.aiState = 'idle';
          ped.pauseTimer = 1.2;
          continue;
        }
        const toPlayerX = this.playerPos.x - px;
        const toPlayerZ = this.playerPos.z - pz;
        ped.targetRotY = Math.atan2(toPlayerX, toPlayerZ);
        smoothTurn(10);

        if (distToPlayer > 1.75) {
          const step = Math.min(distToPlayer - 1.5, 3.6 * dt);
          const nx = px + (toPlayerX / Math.max(0.01, distToPlayer)) * step;
          const nz = pz + (toPlayerZ / Math.max(0.01, distToPlayer)) * step;
          ped.rig.group.position.set(nx, groundHeightAt(nx, nz), nz);
          ped.phase += dt * 12;
          if (isVisible) {
            const s = Math.sin(ped.phase) * 0.55;
            ped.rig.leftLeg.rotation.x = s;
            ped.rig.rightLeg.rotation.x = -s;
          }
        } else if (isVisible) {
          ped.rig.leftLeg.rotation.x = THREE.MathUtils.damp(ped.rig.leftLeg.rotation.x, 0, 10, dt);
          ped.rig.rightLeg.rotation.x = THREE.MathUtils.damp(ped.rig.rightLeg.rotation.x, 0, 10, dt);
        }

        if (ped.swingAnimTimer > 0) {
          ped.swingAnimTimer = Math.max(0, ped.swingAnimTimer - dt);
        }
        ped.attackCooldown = Math.max(0, ped.attackCooldown - dt);

        if (distToPlayer <= 2.25 && ped.attackCooldown <= 0 && !this.paused) {
          ped.attackCooldown = 1.15;
          ped.swingAnimTimer = 0.26;
          soundEngine.playPunch(true);
          this.cameraShake = Math.max(this.cameraShake, 0.06);
          this.playerHitFlashTimer = 0.22;
          this.playerRecoilTimer = 0.24;
          this.squashY = 0.9;
          this.callbacks.onPlayerCombatHit?.(5, ped.name);
        }

        if (isVisible) {
          const swing = ped.swingAnimTimer > 0 ? Math.sin((ped.swingAnimTimer / 0.26) * Math.PI) : 0;
          ped.rig.leftArm.rotation.x = -0.95;
          ped.rig.rightArm.rotation.x = -0.95 - swing * 0.85;
        }
        continue;
      }

      // ALERT state: show brief "!" icon and smoothly turn toward player when entering range
      const detectRange = this.equippedWeaponId || Math.abs(this.playerVel) > 6.5 ? 8.2 : 5.2;
      if (
        !this.inJet &&
        !this.paused &&
        distToPlayer < detectRange &&
        ped.alertCooldown <= 0 &&
        (ped.aiState === 'idle' || ped.aiState === 'patrol')
      ) {
        ped.aiState = 'alert';
        ped.aiStateTimer = 0.65;
        ped.alertCooldown = 9.0;
        ped.greetWaveTimer = 1.2;
      }

      if (ped.aiState === 'alert') {
        ped.aiStateTimer -= dt;
        ped.targetRotY = Math.atan2(this.playerPos.x - px, this.playerPos.z - pz);
        smoothTurn(7.5);
        if (isVisible) {
          ped.rig.leftLeg.rotation.x = THREE.MathUtils.damp(ped.rig.leftLeg.rotation.x, 0, 10, dt);
          ped.rig.rightLeg.rotation.x = THREE.MathUtils.damp(ped.rig.rightLeg.rotation.x, 0, 10, dt);
          ped.rig.leftArm.rotation.x = THREE.MathUtils.damp(ped.rig.leftArm.rotation.x, 0, 8, dt);
          ped.rig.rightArm.rotation.x = THREE.MathUtils.damp(ped.rig.rightArm.rotation.x, -1.65, 9, dt);
        }
        if (ped.aiStateTimer <= 0) {
          ped.aiState = 'react';
          ped.aiStateTimer = 0.9;
        }
        continue;
      }

      if (ped.greetWaveTimer > 0) {
        ped.greetWaveTimer = Math.max(0, ped.greetWaveTimer - dt);
      }
      if (distToPlayer < 4.2 || ped.greetWaveTimer > 0 || ped.aiState === 'react') {
        if (ped.aiState === 'react') {
          ped.aiStateTimer -= dt;
          if (ped.aiStateTimer <= 0 && ped.greetWaveTimer <= 0) {
            ped.aiState = ped.speed > 0 && ped.activity !== 'wait_taxi' && ped.activity !== 'chat' ? 'patrol' : 'idle';
            ped.pauseTimer = 1.5 + ((ped.phase * 13) % 2.2);
          }
        }
        ped.targetRotY = Math.atan2(this.playerPos.x - px, this.playerPos.z - pz);
        smoothTurn(6.5);
        if (!isVisible) continue;
        ped.rig.leftLeg.rotation.x = THREE.MathUtils.damp(ped.rig.leftLeg.rotation.x, 0, 10, dt);
        ped.rig.rightLeg.rotation.x = THREE.MathUtils.damp(ped.rig.rightLeg.rotation.x, 0, 10, dt);
        const talkingNow = ped.greetWaveTimer > 0;
        const leftTalkTarget = talkingNow ? -0.58 + Math.cos(this.animClock * 9.5 + ped.phase) * 0.24 : 0;
        ped.rig.leftArm.rotation.x = THREE.MathUtils.damp(ped.rig.leftArm.rotation.x, leftTalkTarget, 10, dt);
        const waveTarget = talkingNow ? -2.35 + Math.sin(this.animClock * 13 + ped.phase) * 0.35 : 0;
        ped.rig.rightArm.rotation.x = THREE.MathUtils.damp(ped.rig.rightArm.rotation.x, waveTarget, 12, dt);
        ped.rig.headGroup.rotation.x = THREE.MathUtils.damp(
          ped.rig.headGroup.rotation.x,
          talkingNow ? Math.sin(this.animClock * 6.8 + ped.phase) * 0.14 : 0,
          10,
          dt
        );
        continue;
      }

      // Daily-Life Ambient Behaviors: Waiting for Taxis & Chatting in Place (always IDLE state)
      if (ped.activity === 'wait_taxi') {
        ped.aiState = 'idle';
        ped.phase += dt * 1.6;
        if (!isVisible) continue;
        ped.rig.leftLeg.rotation.x = THREE.MathUtils.damp(ped.rig.leftLeg.rotation.x, 0, 8, dt);
        ped.rig.rightLeg.rotation.x = THREE.MathUtils.damp(ped.rig.rightLeg.rotation.x, 0, 8, dt);
        ped.rig.leftArm.rotation.x = ped.hasBag ? -0.12 : Math.sin(ped.phase * 0.7) * 0.08;
        ped.rig.rightArm.rotation.x = -0.85 + Math.sin(ped.phase * 0.9) * 0.1;
        ped.targetRotY = Math.sin(ped.phase * 0.45) * 0.35;
        smoothTurn(4.5);
        continue;
      }

      if (ped.activity === 'chat') {
        ped.aiState = 'idle';
        ped.phase += dt * 2.4;
        if (!isVisible) continue;
        ped.rig.leftLeg.rotation.x = THREE.MathUtils.damp(ped.rig.leftLeg.rotation.x, 0, 8, dt);
        ped.rig.rightLeg.rotation.x = THREE.MathUtils.damp(ped.rig.rightLeg.rotation.x, 0, 8, dt);
        ped.rig.leftArm.rotation.x = ped.hasBag ? -0.14 : -0.35 + Math.sin(ped.phase * 1.1) * 0.25;
        ped.rig.rightArm.rotation.x = -0.55 + Math.cos(ped.phase * 1.35) * 0.32;
        continue;
      }

      // IDLE pause between patrols (subtle look-around & breathing)
      if (ped.aiState === 'idle') {
        ped.pauseTimer -= dt;
        ped.phase += dt * 1.8;
        smoothTurn(5.5);
        if (isVisible) {
          ped.rig.leftLeg.rotation.x = THREE.MathUtils.damp(ped.rig.leftLeg.rotation.x, 0, 9, dt);
          ped.rig.rightLeg.rotation.x = THREE.MathUtils.damp(ped.rig.rightLeg.rotation.x, 0, 9, dt);
          ped.rig.leftArm.rotation.x = THREE.MathUtils.damp(ped.rig.leftArm.rotation.x, Math.sin(ped.phase) * 0.04, 6, dt);
          ped.rig.rightArm.rotation.x = THREE.MathUtils.damp(ped.rig.rightArm.rotation.x, -Math.sin(ped.phase) * 0.04, 6, dt);
          ped.rig.headGroup.rotation.y = THREE.MathUtils.damp(ped.rig.headGroup.rotation.y, Math.sin(ped.phase * 0.7) * 0.25, 4, dt);
        }
        if (ped.pauseTimer <= 0 && ped.speed > 0) {
          ped.aiState = 'patrol';
          ped.pauseTimer = 5.0 + Math.random() * 6.0;
        }
        continue;
      }

      // PATROL state with occasional natural pauses and smooth turning at endpoints
      ped.aiState = 'patrol';
      ped.pauseTimer -= dt;
      if (ped.pauseTimer <= 0) {
        ped.aiState = 'idle';
        ped.pauseTimer = 1.2 + Math.random() * 2.2;
        continue;
      }

      ped.posAlong += ped.dir * ped.speed * dt;
      if (ped.posAlong > ped.maxBound) {
        ped.posAlong = ped.maxBound;
        ped.dir = -1;
        ped.targetRotY = ped.axis === 'x' ? -Math.PI / 2 : Math.PI;
        ped.aiState = 'idle';
        ped.pauseTimer = 1.0 + Math.random() * 1.8;
      } else if (ped.posAlong < ped.minBound) {
        ped.posAlong = ped.minBound;
        ped.dir = 1;
        ped.targetRotY = ped.axis === 'x' ? Math.PI / 2 : 0;
        ped.aiState = 'idle';
        ped.pauseTimer = 1.0 + Math.random() * 1.8;
      } else {
        ped.targetRotY =
          ped.axis === 'x'
            ? ped.dir > 0
              ? Math.PI / 2
              : -Math.PI / 2
            : ped.dir > 0
              ? 0
              : Math.PI;
      }
      smoothTurn(6.5);

      if (ped.axis === 'x') {
        ped.rig.group.position.set(ped.posAlong, ped.groundY, ped.sidewalkCoord);
      } else {
        ped.rig.group.position.set(ped.sidewalkCoord, ped.groundY, ped.posAlong);
      }
      ped.phase += dt * (ped.npcRole === 'gogo' ? 4.8 : 7.5);
      if (!isVisible) continue;
      const strideAmp = ped.npcRole === 'gogo' ? 0.28 : 0.45;
      const s = Math.sin(ped.phase) * strideAmp;
      ped.rig.leftLeg.rotation.x = s;
      ped.rig.rightLeg.rotation.x = -s;
      ped.rig.leftArm.rotation.x = ped.hasBag ? -0.12 + s * 0.15 : -s * 0.7;
      ped.rig.rightArm.rotation.x = ped.activity === 'phone' ? -0.95 + Math.sin(ped.phase * 0.35) * 0.06 : s * 0.7;
    }
  }

  private updateFamilyChildren(dt: number) {
    for (let i = 0; i < this.familyChildActors.length; i++) {
      const actor = this.familyChildActors[i];
      const { rig, data } = actor;
      if (!rig.group.visible) continue;

      if (actor.activeAnimTimer > 0) {
        actor.activeAnimTimer = Math.max(0, actor.activeAnimTimer - dt);
        if (actor.activeAnimTimer === 0) {
          actor.activeAnimKind = null;
          this.drawChildMoodCanvas(actor);
        }
      }

      actor.phase += dt * (data.ageGroup === 'baby' ? 2.4 : 3.2);

      if (actor.activeAnimKind === 'airplane') {
        // Soaring high above parent's arms!
        const swoop = Math.sin(actor.phase * 2.1);
        rig.group.position.set(
          this.playerPos.x + Math.sin(this.playerRotY) * 0.55 + swoop * 0.18,
          this.playerPos.y + 1.55 + Math.abs(swoop) * 0.18,
          this.playerPos.z + Math.cos(this.playerRotY) * 0.55
        );
        rig.group.rotation.y = this.playerRotY;
        rig.group.rotation.x = 1.25;
        rig.leftArm.rotation.x = -2.4;
        rig.rightArm.rotation.x = -2.4;
        rig.leftLeg.rotation.x = 0.25;
        rig.rightLeg.rotation.x = -0.25;
        continue;
      }

      if (actor.activeAnimKind === 'slide') {
        const fx = this.worldHandles.playgroundFixtures?.find((f) => f.type === 'slide');
        if (fx) {
          const slideT = (Math.sin(actor.phase * 1.4) + 1) * 0.5;
          rig.group.position.set(fx.x, groundHeightAt(fx.x, fx.z) + (1 - slideT) * 0.95 + 0.18, fx.z - 0.5 + slideT * 1.9);
          rig.group.rotation.set(-0.35, 0, 0);
          rig.leftArm.rotation.x = -2.1;
          rig.rightArm.rotation.x = -2.1;
          continue;
        }
      }

      rig.group.rotation.x = THREE.MathUtils.damp(rig.group.rotation.x, 0, 10, dt);

      if (data.ageGroup === 'baby') {
        // Cute sitting/bouncing on the foam playmat with toy wave
        rig.group.position.set(actor.basePos[0], actor.basePos[1] + 0.05, actor.basePos[2]);
        rig.leftLeg.rotation.x = -1.2;
        rig.rightLeg.rotation.x = -1.2;
        rig.leftArm.rotation.x = -0.65 + Math.sin(actor.phase) * 0.35;
        rig.rightArm.rotation.x = -0.65 - Math.cos(actor.phase) * 0.35;
        rig.headGroup.rotation.y = Math.sin(actor.phase * 0.5) * 0.28;
      } else {
        // Toddlers & Kids playfully explore their Polokwane Mansion yard loop
        const orbitAngle = actor.phase * 0.22;
        const tx = actor.basePos[0] + Math.cos(orbitAngle) * actor.homeRadius;
        const tz = actor.basePos[2] + Math.sin(orbitAngle) * actor.homeRadius;
        const ty = groundHeightAt(tx, tz);
        const dx = tx - rig.group.position.x;
        const dz = tz - rig.group.position.z;
        rig.group.position.set(
          THREE.MathUtils.damp(rig.group.position.x, tx, 3.2, dt),
          ty,
          THREE.MathUtils.damp(rig.group.position.z, tz, 3.2, dt)
        );
        if (Math.hypot(dx, dz) > 0.01) {
          rig.group.rotation.y = Math.atan2(dx, dz);
        }
        const stride = Math.sin(actor.phase * 2.2) * (data.diaperNeed > 65 ? 0.2 : 0.45);
        rig.leftLeg.rotation.x = stride;
        rig.rightLeg.rotation.x = -stride;
        rig.leftArm.rotation.x = data.diaperNeed > 65 ? -1.4 + Math.sin(actor.phase * 3) * 0.25 : -stride * 0.8;
        rig.rightArm.rotation.x = data.diaperNeed > 65 ? -1.4 - Math.sin(actor.phase * 3) * 0.25 : stride * 0.8;
      }
    }
  }

  private updateAnimals(dt: number) {
    const px = this.playerPos.x;
    const pz = this.playerPos.z;
    const fleeTrigger = this.inVehicle ? 25 : 16;

    for (const animal of this.worldHandles.animals) {
      const dxp = animal.x - px;
      const dzp = animal.z - pz;
      const dist = Math.hypot(dxp, dzp);
      animal.aiTimer = (animal.aiTimer ?? 2) - dt;

      if (dist < fleeTrigger && (animal.type === 'impala' || animal.type === 'giraffe')) {
        // Herd grazers sprint smoothly away when player approaches
        animal.aiState = 'flee';
        animal.aiTimer = 1.6;
        const len = Math.max(0.1, dist);
        const fleeSpd = animal.type === 'impala' ? 7.2 : 4.2;
        animal.x += (dxp / len) * fleeSpd * dt;
        animal.z += (dzp / len) * fleeSpd * dt;
        animal.rotY = Math.atan2(dxp, dzp);
        animal.phase += dt * 11.5;
      } else if (dist < fleeTrigger * 0.8 && (animal.type === 'elephant' || animal.type === 'cow' || animal.type === 'goat')) {
        // Larger/village animals pause calmly and turn to watch
        animal.aiState = 'pause';
        const targetRot = Math.atan2(px - animal.x, pz - animal.z);
        let diff = targetRot - animal.rotY;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        animal.rotY += diff * Math.min(1, dt * 3.5);
      } else {
        // Calm grazing/wandering herd loop with natural pauses
        if (animal.aiState === 'flee') {
          animal.aiState = 'wander';
          animal.angle = Math.atan2(animal.z - animal.homeZ, animal.x - animal.homeX);
        }
        if ((animal.aiTimer ?? 0) <= 0) {
          animal.aiState = animal.aiState === 'graze' ? 'wander' : 'graze';
          animal.aiTimer = animal.aiState === 'graze' ? 2.5 + Math.random() * 3.0 : 4.5 + Math.random() * 4.5;
        }
        if (animal.aiState === 'wander') {
          animal.angle += animal.speed * dt;
          const tx = animal.homeX + Math.cos(animal.angle) * animal.radius;
          const tz = animal.homeZ + Math.sin(animal.angle) * animal.radius;
          animal.x = THREE.MathUtils.damp(animal.x, tx, 2.2, dt);
          animal.z = THREE.MathUtils.damp(animal.z, tz, 2.2, dt);
          animal.rotY = Math.atan2(-Math.sin(animal.angle), Math.cos(animal.angle));
          animal.phase += dt * (animal.type === 'lion' ? 8.5 : 5.5);
        }
      }

      if (!animal.group.visible) continue;
      animal.group.position.set(animal.x, groundHeightAt(animal.x, animal.z), animal.z);
      animal.group.rotation.y = animal.rotY;
      const isStationary = animal.aiState === 'graze' || animal.aiState === 'pause';
      const swing = isStationary ? 0 : Math.sin(animal.phase) * (animal.aiState === 'flee' ? 0.52 : 0.35);
      if (animal.legs.length >= 4) {
        animal.legs[0].rotation.x = THREE.MathUtils.damp(animal.legs[0].rotation.x, swing, 8, dt);
        animal.legs[1].rotation.x = THREE.MathUtils.damp(animal.legs[1].rotation.x, -swing, 8, dt);
        animal.legs[2].rotation.x = THREE.MathUtils.damp(animal.legs[2].rotation.x, -swing, 8, dt);
        animal.legs[3].rotation.x = THREE.MathUtils.damp(animal.legs[3].rotation.x, swing, 8, dt);
      }
    }
  }

  private updateFleetTaxis(dt: number, nowMs: number) {
    if (this.fleetSimTaxis.length === 0) return;
    const shouldEmit = nowMs - this.lastFleetEmit >= 250;
    if (shouldEmit) {
      this.lastFleetEmit = nowMs;
      this.fleetPositionsBuf.length = 0;
    }
    const lightsNeeded =
      this.currentTimeOfDay === 'night' ||
      this.currentTimeOfDay === 'sunset' ||
      this.rainFactor > 0.25 ||
      this.fogFactor > 0.25;
    for (let ti = 0; ti < this.fleetSimTaxis.length; ti++) {
      const sim = this.fleetSimTaxis[ti];
      const target = sim.waypoints[sim.wpIndex];
      const dx = target.x - sim.x;
      const dz = target.z - sim.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 2.2) {
        sim.wpIndex = (sim.wpIndex + 1) % sim.waypoints.length;
      } else {
        const desiredRot = Math.atan2(dx, dz);
        let diff = desiredRot - sim.rotY;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        sim.rotY += diff * Math.min(1, dt * 6);

        sim.x += (dx / dist) * sim.speed * dt;
        sim.z += (dz / dist) * sim.speed * dt;
      }

      if (sim.rig.group.visible) {
        sim.rig.group.position.set(sim.x, groundHeightAt(sim.x, sim.z), sim.z);
        sim.rig.group.rotation.y = sim.rotY;
        sim.rig.bodyGroup.position.y = sim.speed > 1.0 ? Math.sin(this.animClock * 18 + ti * 1.9) * 0.01 : 0;
        sim.rig.headLightMat.emissiveIntensity = lightsNeeded ? 1.55 : 0.12;
        if (sim.rig.headlightBeams) sim.rig.headlightBeams.visible = lightsNeeded;
        for (const w of sim.rig.wheels) {
          w.rotation.x += sim.speed * dt * 2.2;
        }
      }
      if (shouldEmit) {
        this.fleetPositionsBuf.push({ id: sim.unitId, x: sim.x, z: sim.z, plate: sim.unitId });
      }
    }
    if (shouldEmit) {
      this.callbacks.onFleetTaxiPositions?.(this.fleetPositionsBuf.slice());
    }
  }

  private updateWorldAtmosphere(dt: number, nowMs: number) {
    // Two-phase synchronized intersection traffic lights — only mutate materials on phase transitions
    const phase = (nowMs * 0.001) % 14.0;
    const phaseIdx = phase < 5.5 ? 0 : phase < 7.0 ? 1 : phase < 12.5 ? 2 : 3;
    if (phaseIdx !== this.lastTrafficPhaseIdx) {
      this.lastTrafficPhaseIdx = phaseIdx;
      const {
        ewRedMat,
        ewAmberMat,
        ewGreenMat,
        nsRedMat,
        nsAmberMat,
        nsGreenMat,
      } = this.worldHandles.trafficLights;

      if (phaseIdx === 0) {
        this.ewLightState = 'green';
        this.nsLightState = 'red';
        ewGreenMat.emissiveIntensity = 1.9;
        ewAmberMat.emissiveIntensity = 0.08;
        ewRedMat.emissiveIntensity = 0.08;
        nsGreenMat.emissiveIntensity = 0.08;
        nsAmberMat.emissiveIntensity = 0.08;
        nsRedMat.emissiveIntensity = 1.9;
      } else if (phaseIdx === 1) {
        this.ewLightState = 'amber';
        this.nsLightState = 'red';
        ewGreenMat.emissiveIntensity = 0.08;
        ewAmberMat.emissiveIntensity = 2.0;
        ewRedMat.emissiveIntensity = 0.08;
        nsGreenMat.emissiveIntensity = 0.08;
        nsAmberMat.emissiveIntensity = 0.08;
        nsRedMat.emissiveIntensity = 1.9;
      } else if (phaseIdx === 2) {
        this.ewLightState = 'red';
        this.nsLightState = 'green';
        ewGreenMat.emissiveIntensity = 0.08;
        ewAmberMat.emissiveIntensity = 0.08;
        ewRedMat.emissiveIntensity = 1.9;
        nsGreenMat.emissiveIntensity = 1.9;
        nsAmberMat.emissiveIntensity = 0.08;
        nsRedMat.emissiveIntensity = 0.08;
      } else {
        this.ewLightState = 'red';
        this.nsLightState = 'amber';
        ewGreenMat.emissiveIntensity = 0.08;
        ewAmberMat.emissiveIntensity = 0.08;
        ewRedMat.emissiveIntensity = 1.9;
        nsGreenMat.emissiveIntensity = 0.08;
        nsAmberMat.emissiveIntensity = 2.0;
        nsRedMat.emissiveIntensity = 0.08;
      }
    }

    // Rising Shisanyama Braai smoke drift (skip GPU vertex upload when player is far away)
    const smokeMesh = this.worldHandles.braaiSmokeParticles;
    const smokeAttr = smokeMesh.geometry.attributes.position as THREE.BufferAttribute;
    const smokeMaxDist = this.isLowEndDevice || this.graphicsQuality === 'low' ? 70 : 115;
    const smokeZ = smokeAttr.count > 0 ? smokeAttr.getZ(0) : 0;
    const sdx = this.playerPos.x + 64;
    const sdz = this.playerPos.z - smokeZ;
    if (sdx * sdx + sdz * sdz > smokeMaxDist * smokeMaxDist) {
      smokeMesh.visible = false;
      return;
    }
    smokeMesh.visible = true;
    for (let i = 0; i < smokeAttr.count; i++) {
      let y = smokeAttr.getY(i) + dt * 1.45;
      let x = smokeAttr.getX(i) + Math.sin(nowMs * 0.0015 + i) * dt * 0.25;
      if (y > 10.5) {
        y = 1.2;
        x = -64 + (Math.random() - 0.5) * 2.6;
      }
      smokeAttr.setXY(i, x, y);
    }
    smokeAttr.needsUpdate = true;
  }

  private updateRemotePlayers(dt: number) {
    for (const actor of this.remoteActors.values()) {
      const grp = actor.state.inVehicleId && actor.vehRig ? actor.vehRig.group : actor.charRig.group;
      grp.position.x = THREE.MathUtils.damp(grp.position.x, actor.targetX, 10, dt);
      grp.position.z = THREE.MathUtils.damp(grp.position.z, actor.targetZ, 10, dt);
      grp.position.y = groundHeightAt(grp.position.x, grp.position.z);

      let diff = actor.targetRotY - grp.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      grp.rotation.y += diff * Math.min(1, dt * 10);

      if (actor.state.inVehicleId && actor.vehRig) {
        for (const w of actor.vehRig.wheels) {
          w.rotation.x += actor.state.speed * dt * 2.2;
        }
      } else if (actor.state.isMoving) {
        const phase = performance.now() * 0.009;
        const s = Math.sin(phase) * 0.5;
        actor.charRig.leftLeg.rotation.x = s;
        actor.charRig.rightLeg.rotation.x = -s;
        actor.charRig.leftArm.rotation.x = -s * 0.75;
        actor.charRig.rightArm.rotation.x = s * 0.75;
      }
    }
  }

  private updateMissionBeacon(dt: number) {
    if (!this.activeMission) return;
    this.worldHandles.checkpointRing.rotation.z += dt * 1.8;
    const cp = this.activeMission.checkpoints[this.activeMission.checkpointIndex];
    if (!cp) return;
    const dist = Math.hypot(this.playerPos.x - cp.x, this.playerPos.z - cp.z);
    if (dist <= 6.0) {
      this.callbacks.onCheckpointReached(this.activeMission);
    }
  }

  private updateCareerBeacon(dt: number) {
    if (!this.careerMarker || !this.careerBeaconGroup || !this.careerBeaconGroup.visible) return;
    if (this.careerRingMesh) {
      this.careerRingMesh.rotation.z += dt * 2.1;
      const pulse = 1 + Math.sin(this.animClock * 4.5) * 0.08;
      this.careerRingMesh.scale.set(pulse, pulse, 1);
      if (this.careerMarker.kind === 'police_dispatch') {
        const m = this.careerRingMesh.material as THREE.MeshStandardMaterial;
        const flashBlue = Math.sin(this.animClock * 10) > 0;
        m.color.set(flashBlue ? '#3b82f6' : '#ef4444');
        m.emissive.set(flashBlue ? '#3b82f6' : '#ef4444');
        if (this.careerBeamMat) {
          this.careerBeamMat.color.set(flashBlue ? '#3b82f6' : '#ef4444');
        }
      }
    }
    if (this.careerPassengerRig && this.careerPassengerRig.group.visible) {
      const dx = this.playerPos.x - this.careerMarker.x;
      const dz = this.playerPos.z - this.careerMarker.z;
      this.careerPassengerRig.group.rotation.y = Math.atan2(dx, dz);
      // Hailing taxi arm wave
      this.careerPassengerRig.rightArm.rotation.x = -2.2 + Math.sin(this.animClock * 6.5) * 0.35;
      this.careerPassengerRig.rightArm.rotation.z = -0.25;
      this.careerPassengerRig.leftArm.rotation.x = 0.08;
    }
  }

  private updateCamera(dt: number) {
    const now = performance.now();

    // GTA V-style Aerial Sky-Zoom Character Switch Camera
    if (this.switchTransition?.active) {
      const st = this.switchTransition;
      st.elapsed += dt;
      const u = Math.min(1, st.elapsed / st.duration);
      const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
      const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

      if (!st.midpointFired && u >= 0.46) {
        st.midpointFired = true;
        st.onMidpoint();
      }

      if (u < 0.30) {
        // Pull rapidly skyward (GTA V 3-step ascent punch)
        const p = easeOutCubic(u / 0.30);
        const skyY = Math.max(st.startCamPos.y + 82, 88);
        _vec3Cam.set(
          THREE.MathUtils.lerp(st.startCamPos.x, st.fromX, p),
          THREE.MathUtils.lerp(st.startCamPos.y, skyY, p),
          THREE.MathUtils.lerp(st.startCamPos.z, st.fromZ + 12, p)
        );
        _vec3Look.set(st.fromX, 1.2, st.fromZ);
      } else if (u < 0.68) {
        // High-altitude sweeping pan across Limpopo to the next protagonist
        const p = easeInOutCubic((u - 0.30) / 0.38);
        const cx = THREE.MathUtils.lerp(st.fromX, st.toX, p);
        const cz = THREE.MathUtils.lerp(st.fromZ, st.toZ, p);
        const archY = 92 + Math.sin(p * Math.PI) * 34;
        _vec3Cam.set(cx, archY, cz + 14);
        _vec3Look.set(cx, 1.2, cz);
      } else {
        // Dive smoothly down behind the newly selected protagonist
        const p = easeOutCubic((u - 0.68) / 0.32);
        const yaw = this.playerRotY;
        const dist = 4.5 * this.cameraDistanceScale;
        const endX = this.playerPos.x - Math.sin(yaw) * dist;
        const endZ = this.playerPos.z - Math.cos(yaw) * dist;
        const endY = Math.max(groundHeightAt(endX, endZ) + 1.0, this.playerPos.y + 2.35);
        _vec3Cam.set(
          THREE.MathUtils.lerp(st.toX, endX, p),
          THREE.MathUtils.lerp(92, endY, p),
          THREE.MathUtils.lerp(st.toZ + 14, endZ, p)
        );
        _vec3Look.set(
          THREE.MathUtils.lerp(st.toX, this.playerPos.x + Math.sin(yaw) * 0.65, p),
          THREE.MathUtils.lerp(1.2, this.playerPos.y + 1.5, p),
          THREE.MathUtils.lerp(st.toZ, this.playerPos.z + Math.cos(yaw) * 0.65, p)
        );
        this.targetCamYaw = yaw;
        this.camYaw = yaw;
        this.targetCamPitch = 0.24;
        this.camPitch = 0.24;
      }

      this.camera.position.copy(_vec3Cam);
      this.camera.lookAt(_vec3Look);
      this.sunLight.target.position.copy(_vec3Look);
      if (u >= 1) {
        const done = st.onComplete;
        this.switchTransition = null;
        done?.();
      }
      return;
    }

    // Private Jet Interior Cabin / Cockpit Camera Views
    if (this.inJet && this.jetRig && (this.jetSeatView === 'cabin' || this.jetSeatView === 'cockpit')) {
      const localEye =
        this.jetSeatView === 'cockpit' ? this.jetRig.cockpitOffset : this.jetRig.cabinOffset;
      _vec3A.copy(localEye).applyMatrix4(this.jetRig.group.matrixWorld);
      const fwdX = Math.sin(this.jetRotY);
      const fwdZ = Math.cos(this.jetRotY);
      this.camera.position.copy(_vec3A);
      _vec3Look.set(
        _vec3A.x + fwdX * (this.jetSeatView === 'cockpit' ? 30 : 12),
        _vec3A.y + (this.jetSeatView === 'cockpit' ? -1.5 : 0.1),
        _vec3A.z + fwdZ * (this.jetSeatView === 'cockpit' ? 30 : 12)
      );
      this.camera.lookAt(_vec3Look);
      this.sunLight.target.position.copy(this.playerPos);
      return;
    }

    // First-person Inside Car / On-Foot Camera Mode
    if (this.cameraMode === 'inside' && !this.inJet) {
      if (this.inVehicle) {
        const [sx, sy, sz] = this.parkedVehicleRig.driverSeatOffset;
        _vec3A.set(sx, sy + 0.48, sz).applyMatrix4(this.parkedVehicleRig.group.matrixWorld);
        const fwdX = Math.sin(this.playerRotY);
        const fwdZ = Math.cos(this.playerRotY);
        this.camera.position.copy(_vec3A);
        _vec3Look.set(_vec3A.x + fwdX * 18, _vec3A.y - 0.15, _vec3A.z + fwdZ * 18);
      } else {
        const fwdX = Math.sin(this.playerRotY);
        const fwdZ = Math.cos(this.playerRotY);
        this.camera.position.set(this.playerPos.x, this.playerPos.y + 1.65, this.playerPos.z);
        _vec3Look.set(
          this.playerPos.x + fwdX * 12,
          this.playerPos.y + 1.55,
          this.playerPos.z + fwdZ * 12
        );
      }
      this.camera.lookAt(_vec3Look);
      this.sunLight.target.position.copy(this.playerPos);
      return;
    }

    // Dramatic Multi-Angle Rockstar/GTA V Cinematic Tracking Camera Mode
    if (this.cameraMode === 'cinematic' && !this.inJet) {
      const shotIndex = Math.floor(now / 6000) % 4;
      const shotT = (now % 6000) / 6000;
      let targetYaw = this.playerRotY;
      let targetPitch = 0.14;
      let targetDist = this.inVehicle ? 7.2 : 4.2;
      let targetFovCine = 52;

      if (shotIndex === 0) {
        // Low rear-quarter sweeping hero shot
        targetYaw = this.playerRotY + 0.55 + Math.sin(shotT * Math.PI) * 0.35;
        targetPitch = 0.08;
        targetDist = this.inVehicle ? 6.8 : 3.9;
        targetFovCine = 54;
      } else if (shotIndex === 1) {
        // Low front-quarter rolling shot
        targetYaw = this.playerRotY + Math.PI - 0.52 + (shotT - 0.5) * 0.25;
        targetPitch = 0.09;
        targetDist = this.inVehicle ? 7.6 : 4.4;
        targetFovCine = 50;
      } else if (shotIndex === 2) {
        // High sweeping aerial crane shot
        targetYaw = this.playerRotY + (shotT - 0.5) * 1.4;
        targetPitch = 0.48;
        targetDist = this.inVehicle ? 14.5 : 9.0;
        targetFovCine = 58;
      } else {
        // Side profile tracking dolly shot
        targetYaw = this.playerRotY + Math.PI / 2 - 0.18 + (shotT - 0.5) * 0.3;
        targetPitch = 0.11;
        targetDist = this.inVehicle ? 8.2 : 4.6;
        targetFovCine = 52;
      }

      this.camYaw = THREE.MathUtils.damp(this.camYaw, targetYaw, 3.5, dt);
      this.camPitch = THREE.MathUtils.damp(this.camPitch, targetPitch, 3.5, dt);
      this.camRadius = THREE.MathUtils.damp(this.camRadius, targetDist * this.cameraDistanceScale, 3.5, dt);

      const lookY = this.playerPos.y + (this.inVehicle ? 1.38 : 1.35);
      _vec3Look.set(this.playerPos.x, lookY, this.playerPos.z);

      const cosP = Math.cos(this.camPitch);
      const sinP = Math.sin(this.camPitch);
      const dX = -Math.sin(this.camYaw) * cosP;
      const dY = sinP;
      const dZ = -Math.cos(this.camYaw) * cosP;

      let safeR = this.camRadius;
      for (let step = 1; step <= 14; step++) {
        const t = (step / 14) * this.camRadius;
        const tx = _vec3Look.x + dX * t;
        const ty = _vec3Look.y + dY * t;
        const tz = _vec3Look.z + dZ * t;
        let hit = false;
        for (const b of BUILDING_COLLIDERS) {
          if (
            tx >= b.minX - 0.55 &&
            tx <= b.maxX + 0.55 &&
            tz >= b.minZ - 0.55 &&
            tz <= b.maxZ + 0.55 &&
            ty <= b.height + 0.55
          ) {
            hit = true;
            break;
          }
        }
        if (hit || ty < groundHeightAt(tx, tz) + 0.65) {
          safeR = Math.max(2.1, t - 0.6);
          break;
        }
      }

      _vec3Cam.set(
        _vec3Look.x + dX * safeR,
        Math.max(groundHeightAt(_vec3Look.x + dX * safeR, _vec3Look.z + dZ * safeR) + 0.75, _vec3Look.y + dY * safeR),
        _vec3Look.z + dZ * safeR
      );
      this.camera.position.lerp(_vec3Cam, Math.min(1, dt * 6));
      const pBoost = this.camera.aspect < 0.9 ? Math.min(16, (0.9 - this.camera.aspect) * 28) : 0;
      const desiredFov = targetFovCine + pBoost;
      if (Math.abs(this.camera.fov - desiredFov) > 0.1) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, desiredFov, 4, dt);
        this.camera.updateProjectionMatrix();
      }
      this.camera.lookAt(_vec3Look);
      this.sunLight.target.position.copy(this.playerPos);
      const sd = this.worldHandles.skyDome.uniforms.uSunDir.value;
      this.sunLight.position.set(
        this.playerPos.x + sd.x * 135,
        this.playerPos.y + Math.max(28, sd.y * 135),
        this.playerPos.z + sd.z * 135
      );
      return;
    }

    // Smooth swipe inertia after lifting finger/mouse
    if (this.cameraPointerId === null) {
      if (Math.abs(this.camYawVel) > 0.001 || Math.abs(this.camPitchVel) > 0.001) {
        this.targetCamYaw += this.camYawVel * dt;
        this.targetCamPitch = THREE.MathUtils.clamp(
          this.targetCamPitch + this.camPitchVel * dt,
          -0.18,
          1.05
        );
        this.camYawVel = THREE.MathUtils.damp(this.camYawVel, 0, 9.5, dt);
        this.camPitchVel = THREE.MathUtils.damp(this.camPitchVel, 0, 9.5, dt);
      }

      if (this.carTransition && this.carTransition.mode === 'enter') {
        let diff = this.parkedVehicleRotY - this.targetCamYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.targetCamYaw += diff * Math.min(1, dt * 3.8);
        this.targetCamPitch = THREE.MathUtils.damp(this.targetCamPitch, 0.16, 4.5, dt);
      } else if (this.cameraAutoCenter && this.isMoving && now - this.lastSwipeTimestamp > 1100) {
        let diff = this.playerRotY - this.targetCamYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const usingJoy = Math.hypot(this.walkJoystick.x, this.walkJoystick.y) > 0.06;
        const autoFollowRate = this.inVehicle ? 3.2 : usingJoy ? (Math.abs(diff) < 1.35 ? 1.25 : 0) : 2.6;
        if (autoFollowRate > 0) {
          this.targetCamYaw += diff * Math.min(1, dt * autoFollowRate);
        }
      }
    }

    this.camYaw = THREE.MathUtils.damp(this.camYaw, this.targetCamYaw, 15, dt);
    this.camPitch = THREE.MathUtils.damp(this.camPitch, this.targetCamPitch, 15, dt);

    const eqDef = this.equippedWeaponId
      ? WEAPON_CATALOG.find((w) => w.id === this.equippedWeaponId) || null
      : null;
    const adsActive =
      Boolean(eqDef) &&
      !this.inJet &&
      (this.isAiming || this.rightMouseAiming) &&
      (!this.inVehicle || Boolean(eqDef?.driveByAllowed));
    const scopedActive = adsActive && Boolean(eqDef?.scoped) && !this.inVehicle;

    const isFar = this.cameraMode === 'far';
    const speedFactor = this.inVehicle ? Math.min(1.65, Math.abs(this.playerVel) * 0.042) : 0;
    const baseDist = this.inJet
      ? 22.0
      : scopedActive
        ? 0.45
        : adsActive && !this.inVehicle
          ? 2.55
          : this.inVehicle
            ? (isFar ? 12.6 : 6.95) + speedFactor
            : isFar
              ? 9.2
              : 4.35;
    const desiredDist = scopedActive ? baseDist : baseDist * this.cameraDistanceScale;
    this.camRadius = THREE.MathUtils.damp(this.camRadius, desiredDist, adsActive ? 14 : 9, dt);

    // GTA V look-ahead framing: tighter over-the-shoulder when aiming
    const shoulderOffset = scopedActive
      ? 0.1
      : adsActive && !this.inVehicle
        ? 0.78
        : !this.inVehicle && !this.inJet && !isFar
          ? 0.58
          : 0;
    const rightX = Math.cos(this.camYaw) * shoulderOffset;
    const rightZ = -Math.sin(this.camYaw) * shoulderOffset;
    const lookAhead = this.inVehicle ? 2.2 : this.inJet ? 6.0 : adsActive ? 2.4 : 0.65;
    const aheadX = Math.sin(this.camYaw) * lookAhead;
    const aheadZ = Math.cos(this.camYaw) * lookAhead;
    const walkBob =
      !this.inVehicle && !this.inJet && this.isMoving && !adsActive
        ? Math.sin(now * (this.keys.has('ShiftLeft') || this.touchSprintActive ? 0.015 : 0.01)) * 0.028
        : 0;
    const lookY = this.playerPos.y + (this.inJet ? 2.6 : this.inVehicle ? 1.52 : scopedActive ? 1.62 : 1.52) + walkBob;
    _vec3Look.set(this.playerPos.x + rightX + aheadX, lookY, this.playerPos.z + rightZ + aheadZ);

    let safeRadius = this.camRadius;
    const cosPitch = Math.cos(this.camPitch);
    const sinPitch = Math.sin(this.camPitch);
    const dirX = -Math.sin(this.camYaw) * cosPitch;
    const dirY = sinPitch;
    const dirZ = -Math.cos(this.camYaw) * cosPitch;

    if (!this.inJet) {
      for (let step = 1; step <= 14; step++) {
        const t = (step / 14) * this.camRadius;
        const testX = this.playerPos.x + rightX + dirX * t;
        const testY = lookY + dirY * t + (this.inVehicle ? 0.42 : 0.14);
        const testZ = this.playerPos.z + rightZ + dirZ * t;
        let hit = false;
        for (const b of BUILDING_COLLIDERS) {
          if (
            testX >= b.minX - 0.55 &&
            testX <= b.maxX + 0.55 &&
            testZ >= b.minZ - 0.55 &&
            testZ <= b.maxZ + 0.55 &&
            testY <= b.height + 0.55
          ) {
            hit = true;
            break;
          }
        }
        if (hit || testY < groundHeightAt(testX, testZ) + 0.65) {
          safeRadius = Math.max(2.0, t - 0.55);
          break;
        }
      }
    }

    _vec3Cam.set(
      this.playerPos.x + rightX + dirX * safeRadius,
      lookY + dirY * safeRadius + (this.inVehicle ? 0.42 : 0.14),
      this.playerPos.z + rightZ + dirZ * safeRadius
    );

    const minGround = groundHeightAt(_vec3Cam.x, _vec3Cam.z) + 0.85;
    if (_vec3Cam.y < minGround) _vec3Cam.y = minGround;

    this.cameraShake = THREE.MathUtils.damp(this.cameraShake, 0, 12, dt);
    if (this.cameraShake > 0.004) {
      _vec3Cam.x += (Math.random() - 0.5) * this.cameraShake;
      _vec3Cam.y += (Math.random() - 0.5) * this.cameraShake * 0.7;
    }

    this.camera.position.copy(_vec3Cam);

    const isSprintingOnFoot = !this.inVehicle && !this.inJet && this.isMoving && (this.keys.has('ShiftLeft') || this.touchSprintActive);
    const wheelieFovBonus = Math.abs(this.wheeliePitch) > 0.08 ? 4.5 : 0;
    const danceFovBonus = this.playerPose === 'dance' ? 3.0 : 0;
    const baseFov = scopedActive
      ? 20
      : adsActive
        ? 44
        : this.inJet
          ? 64
          : this.inVehicle
            ? 60 + Math.min(14, Math.abs(this.playerVel) * 0.30) + (this.carBoosting ? 5.0 : 0) + wheelieFovBonus
            : 60 + (isSprintingOnFoot ? 3.5 : 0) + danceFovBonus;
    const portraitBoost =
      !scopedActive && this.camera.aspect < 0.9 ? Math.min(16, (0.9 - this.camera.aspect) * 28) : 0;
    const targetFov = baseFov + portraitBoost;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
      this.camera.updateProjectionMatrix();
    }

    this.camera.lookAt(_vec3Look);

    this.sunLight.target.position.copy(this.playerPos);
    const sd = this.worldHandles.skyDome.uniforms.uSunDir.value;
    this.sunLight.position.set(
      this.playerPos.x + sd.x * 135,
      this.playerPos.y + Math.max(28, sd.y * 135),
      this.playerPos.z + sd.z * 135
    );
  }

  private emitHudSnapshot() {
    const distToCar = Math.hypot(
      this.playerPos.x - this.parkedVehiclePos.x,
      this.playerPos.z - this.parkedVehiclePos.z
    );
    const vehDef = VEHICLE_CATALOG.find((v) => v.id === this.activeVehicleId) || VEHICLE_CATALOG[1] || VEHICLE_CATALOG[0];
    const nearbyVehiclePrompt =
      !this.inVehicle && !this.inJet && !this.carTransition && distToCar <= 7.5
        ? `Drive ${vehDef.name}`
        : null;

    const weatherIntensity =
      this.currentWeather === 'storm'
        ? this.stormFactor
        : this.currentWeather === 'rain'
          ? this.rainFactor
          : this.currentWeather === 'fog'
            ? this.fogFactor
            : Math.max(0, 1 - Math.max(this.rainFactor, this.fogFactor));

    const wipersActive =
      this.carWipersManual !== null ? this.carWipersManual : this.rainFactor > 0.25;

    const nearNpc = this.findNearestNpc();
    const nearDoor = this.findNearestHouseDoor();
    const inside = this.findInsideHouse();

    let nearbyDealershipId: string | null = null;
    let nearbyShowroomCar: HudSnapshot['nearbyShowroomCar'] = null;
    for (const sc of this.worldHandles.showroomCars) {
      const d = Math.hypot(this.playerPos.x - sc.x, this.playerPos.z - sc.z);
      if (d < 4.5 && !this.inVehicle) {
        nearbyDealershipId = sc.dealershipId;
        nearbyShowroomCar = {
          dealershipId: sc.dealershipId,
          salesmanName: sc.salesmanName,
          vehicleId: sc.vehicleId,
        };
        break;
      }
    }

    const nearJetDist =
      this.jetRig && !this.inVehicle && !this.inJet
        ? Math.hypot(this.playerPos.x - this.jetPos.x, this.playerPos.z - this.jetPos.z)
        : 999;
    const jetDef = this.jetId ? JET_CATALOG.find((j) => j.id === this.jetId) : null;
    const nearbyJetPrompt =
      jetDef && nearJetDist <= 9.5 ? `Board ${jetDef.name}` : null;

    let nearbyAirportId: string | null = null;
    let nearbyJetDealership = false;
    for (const ap of AIRPORT_CATALOG) {
      if (Math.hypot(this.playerPos.x - ap.position[0], this.playerPos.z - ap.position[2]) <= 26) {
        nearbyAirportId = ap.id;
        nearbyJetDealership = ap.hasDealership;
        break;
      }
    }

    const fightingNpc =
      !this.inVehicle && !this.inJet
        ? this.pedestrians.find(
            (p) =>
              p.fightingBack &&
              p.koRemaining <= 0 &&
              Math.hypot(p.rig.group.position.x - this.playerPos.x, p.rig.group.position.z - this.playerPos.z) <= 13
          ) || null
        : null;
    const combatTarget = fightingNpc || (nearNpc && nearNpc.koRemaining <= 0 ? nearNpc : null);

    let nearbyChild: HudSnapshot['nearbyChild'] = null;
    if (!this.inVehicle && !this.inJet) {
      let bestChildDist = 4.2;
      for (const actor of this.familyChildActors) {
        if (!actor.rig.group.visible) continue;
        const dc = Math.hypot(
          actor.rig.group.position.x - this.playerPos.x,
          actor.rig.group.position.z - this.playerPos.z
        );
        if (dc < bestChildDist) {
          bestChildDist = dc;
          nearbyChild = {
            id: actor.data.id,
            name: actor.data.name,
            ageGroup: actor.data.ageGroup,
            diaperNeed: actor.data.diaperNeed,
          };
        }
      }
    }

    let nearbyPlaygroundFixture: PlaygroundFixtureType | null = null;
    if (!this.inVehicle && !this.inJet) {
      let bestFixDist = 4.5;
      for (const fx of this.worldHandles.playgroundFixtures || []) {
        const df = Math.hypot(fx.x - this.playerPos.x, fx.z - this.playerPos.z);
        if (df < bestFixDist) {
          bestFixDist = df;
          nearbyPlaygroundFixture = fx.type;
        }
      }
    }

    this.callbacks.onHudUpdate({
      district: getDistrictName(this.playerPos.x, this.playerPos.z),
      speedKmh: Math.round(Math.abs(this.playerVel) * 3.6),
      inVehicleId: this.inVehicle ? this.activeVehicleId : null,
      cameraMode: this.cameraMode,
      nearbyPoi: this.findNearestPoi(),
      nearbyVehiclePrompt,
      nearbyNpc:
        nearNpc && nearNpc.koRemaining <= 0
          ? {
              id: nearNpc.id,
              name: nearNpc.name,
              district: getDistrictName(nearNpc.rig.group.position.x, nearNpc.rig.group.position.z),
            }
          : null,
      nearbyChild,
      nearbyPlaygroundFixture,
      combatNpc: combatTarget
        ? {
            id: combatTarget.id,
            name: combatTarget.name,
            hp: combatTarget.hp,
            maxHp: combatTarget.maxHp,
            fightingBack: combatTarget.fightingBack,
          }
        : null,
      copsNearby: this.areCopsNearby(28),
      nearbyHouseDoor: nearDoor
        ? {
            houseId: nearDoor.houseId,
            houseName: nearDoor.houseName,
            isPlayerHouse: nearDoor.isPlayerHouse,
            isOpen: nearDoor.open,
            ownerName: nearDoor.ownerName,
            ownerRelationship: nearDoor.ownerRelationship,
            knockPending: this.pendingKnockHouseId === nearDoor.houseId,
          }
        : null,
      insideHouse: inside
        ? {
            houseId: inside.hd.houseId,
            houseName: inside.hd.houseName,
            isPlayerHouse: inside.hd.isPlayerHouse,
            nearbyFixture: inside.fixture,
            castleFloor: inside.hd.houseId === 'polokwane_castle' ? this.castleFloor : undefined,
          }
        : null,
      nearbyDealershipId,
      nearbyShowroomCar,
      testDriveVehicleId: this.testDriveSavedVehicle ? this.activeVehicleId : null,
      testDriveRemainingSec: Math.ceil(this.testDriveRemainingSec),
      inJetId: this.inJet ? this.jetId : null,
      jetSeatView: this.jetSeatView,
      jetAutopilotDest: this.jetAutopilot?.label || null,
      jetAltitude: Math.max(0, Math.round(this.jetPos.y - groundHeightAt(this.jetPos.x, this.jetPos.z))),
      nearbyJetPrompt,
      nearbyAirportId,
      nearbyJetDealership,
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      playerRotY: this.playerRotY,
      worldHour: this.worldHour,
      timeOfDay: this.currentTimeOfDay,
      weather: this.currentWeather,
      weatherIntensity: Number(weatherIntensity.toFixed(2)),
      car: {
        engineOn: this.carEngineOn,
        headlightMode: this.carHeadlightMode,
        headlightsActive: this.isHeadlightsActive(),
        leftSignal: this.carLeftSignal,
        rightSignal: this.carRightSignal,
        hazards: this.carHazards,
        wipersOn: wipersActive,
        doorsOpen: this.carDoorsOpen,
        locked: this.carLocked,
        gear: this.carGear,
        gearNumber: this.carGearNumber,
        gearLabel: this.carGearLabel,
        rpm: Math.round(this.carRpm),
        fuel: Math.round(this.carFuel),
        boost: Math.round(this.carBoost),
        boosting: this.carBoosting,
        handbrake: this.carHandbrake,
        health: Math.round(this.carHealth),
        radioStation: this.radioStation,
      },
      weapon: this.buildWeaponHudState(),
      nearestSignal: (() => {
        let bestDist = 42;
        for (const [sx, sz] of TRAFFIC_SIGNAL_INTERSECTIONS) {
          const d = Math.hypot(this.playerPos.x - sx, this.playerPos.z - sz);
          if (d < bestDist) {
            bestDist = d;
          }
        }
        if (bestDist >= 42) return null;
        const movingEastWest = Math.abs(Math.sin(this.playerRotY)) > Math.abs(Math.cos(this.playerRotY));
        return {
          state: movingEastWest ? this.ewLightState : this.nsLightState,
          dist: Math.round(bestDist),
        };
      })(),
    });
  }

  private buildWeaponHudState(): WeaponHudState {
    const def = this.equippedWeaponDef;
    const entry = def ? this.ensureAmmoEntry(def) : { mag: 0, reserve: 0 };
    const now = performance.now();
    const reloading = this.reloadingUntil > now;
    const reloadProgress = reloading
      ? Math.max(0, Math.min(1, (now - this.reloadStartedAt) / Math.max(1, this.reloadDurationMs)))
      : 0;
    const canDriveBy = Boolean(def?.driveByAllowed);
    const isAiming =
      Boolean(def) &&
      !this.inJet &&
      (this.isAiming || this.rightMouseAiming) &&
      (!this.inVehicle || canDriveBy);
    if (this.ammoSnapshotDirty) {
      this.ammoSnapshotDirty = false;
      this.cachedAmmoSnapshot = { ...this.weaponAmmo };
    }
    return {
      equippedId: this.equippedWeaponId,
      mag: entry.mag,
      magSize: def?.magSize ?? 0,
      reserve: entry.reserve,
      reloading,
      reloadProgress,
      isAiming,
      isScoped: isAiming && Boolean(def?.scoped) && !this.inVehicle,
      crosshairSpread: Math.round(this.crosshairSpread * 1000) / 1000,
      targetLocked: this.targetLocked,
      hitMarker: this.hitMarkerType,
      ammoByWeapon: this.cachedAmmoSnapshot,
      canDriveBy,
    };
  }

  private emitRemoteLabels() {
    if (this.remoteActors.size === 0) {
      if (this.lastRemoteLabelsNonEmpty) {
        this.lastRemoteLabelsNonEmpty = false;
        this.callbacks.onRemoteLabelsUpdate([]);
      }
      return;
    }
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.remoteLabelsBuf.length = 0;

    for (const actor of this.remoteActors.values()) {
      const grp = actor.state.inVehicleId && actor.vehRig ? actor.vehRig.group : actor.charRig.group;
      _vec3A.set(grp.position.x, grp.position.y + (actor.state.inVehicleId ? 2.8 : 2.3), grp.position.z);
      _vec3B.copy(_vec3A).project(this.camera);
      if (_vec3B.z > 0 && _vec3B.z < 1) {
        const sx = (_vec3B.x * 0.5 + 0.5) * w;
        const sy = (-_vec3B.y * 0.5 + 0.5) * h;
        if (sx >= 0 && sx <= w && sy >= 0 && sy <= h) {
          this.remoteLabelsBuf.push({
            id: actor.state.id,
            name: actor.state.name,
            x: sx,
            y: sy,
            inVehicle: Boolean(actor.state.inVehicleId),
          });
        }
      }
    }
    this.lastRemoteLabelsNonEmpty = this.remoteLabelsBuf.length > 0;
    this.callbacks.onRemoteLabelsUpdate(this.remoteLabelsBuf.slice());
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    if (this.orientationTimer !== null) {
      clearTimeout(this.orientationTimer);
      this.orientationTimer = null;
    }
    if (this.orientationSettleTimer !== null) {
      clearTimeout(this.orientationSettleTimer);
      this.orientationSettleTimer = null;
    }
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleOrientationChange);
    screen.orientation?.removeEventListener?.('change', this.handleOrientationChange);
    window.visualViewport?.removeEventListener('resize', this.handleOrientationChange);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenu);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('wheel', this.handleWheel);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material?.dispose();
        }
      }
    });

    this.alertSpriteTex?.dispose();
    this.alertSpriteTex = null;
    this.alertSpriteMat?.dispose();
    this.alertSpriteMat = null;
    this.composer?.dispose();
    this.composer = null;
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
