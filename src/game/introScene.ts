import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildGoldLogo3D, GoldLogoRig } from './goldLogo3D';

export const INTRO_DURATION = 14.5; // seconds

export interface IntroController {
  replay: () => void;
  skipToEnd: () => void;
  dispose: () => void;
}

export interface IntroStateUpdate {
  progress: number; // 0..1
  time: number;     // 0..INTRO_DURATION
  phase: 'black' | 'logo' | 'reveal' | 'street' | 'aerial' | 'finale';
  finished: boolean;
}

interface IntroCar {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  laneX: number;
  dir: 1 | -1;
  speed: number;
  z: number;
  bobOffset: number;
}

interface IntroPed {
  group: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  x: number;
  z: number;
  dir: 1 | -1;
  speed: number;
  phase: number;
}

// Pre-allocated math helpers — zero GC inside animation loop
const _camPos = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _tmpColor = new THREE.Color();
const _blackColor = new THREE.Color(0x030408);
const _duskFogColor = new THREE.Color(0x1f2238);
const _sunsetFogColor = new THREE.Color(0xd98757);
const _horizonSunColor = new THREE.Color(0xff9c52);
const _zenithSunsetColor = new THREE.Color(0x132044);
const _zenithDarkColor = new THREE.Color(0x020308);

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function easeInOutCubic(x: number): number {
  const c = THREE.MathUtils.clamp(x, 0, 1);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function easeOutCubic(x: number): number {
  const c = THREE.MathUtils.clamp(x, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

function createWindowFacadeTexture(baseHex: string, warmBias: number, seed: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 512);

    // Subtle vertical architectural mullions
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let x = 0; x < 256; x += 32) {
      ctx.fillRect(x, 0, 2, 512);
    }

    // Window grid with realistic lit office/apartment rhythm
    let s = seed * 9301 + 49297;
    const rand = () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };

    const cols = 8;
    const rows = 24;
    const padX = 5;
    const padY = 5;
    const cw = 256 / cols;
    const ch = 512 / rows;

    for (let r = 0; r < rows; r++) {
      // Floor slab ledge
      ctx.fillStyle = 'rgba(8, 12, 22, 0.55)';
      ctx.fillRect(0, r * ch, 256, 3);

      for (let c = 0; c < cols; c++) {
        const roll = rand();
        const wx = c * cw + padX;
        const wy = r * ch + padY + 2;
        const ww = cw - padX * 2;
        const wh = ch - padY * 1.6;

        if (roll < warmBias) {
          const glow = 0.55 + rand() * 0.4;
          ctx.fillStyle =
            rand() < 0.72
              ? `rgba(255, ${188 + Math.floor(rand() * 44)}, ${96 + Math.floor(rand() * 48)}, ${glow})`
              : `rgba(175, 220, 255, ${0.42 + rand() * 0.3})`;
        } else {
          ctx.fillStyle = 'rgba(26, 42, 72, 0.78)';
        }
        ctx.fillRect(wx, wy, ww, wh);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createRoadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich dark wet-sheen South African asphalt
    ctx.fillStyle = '#1b1f29';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle aggregate grain
    for (let i = 0; i < 4200; i++) {
      const gx = (i * 73) % 512;
      const gy = (i * 151) % 512;
      const bright = i % 3 === 0 ? 48 : 22;
      ctx.fillStyle = `rgb(${bright}, ${bright + 2}, ${bright + 8})`;
      ctx.fillRect(gx, gy, 2, 2);
    }

    // Subtle glossy tire track sheen down each lane
    ctx.fillStyle = 'rgba(255, 210, 160, 0.035)';
    ctx.fillRect(92, 0, 96, 512);
    ctx.fillRect(324, 0, 96, 512);

    // SA Highway yellow shoulder lines
    ctx.fillStyle = '#eab308';
    ctx.fillRect(16, 0, 10, 512);
    ctx.fillRect(486, 0, 10, 512);

    // Double white dashed center divider
    ctx.fillStyle = '#f1f5f9';
    for (let y = 16; y < 512; y += 96) {
      ctx.fillRect(250, y, 12, 54);
    }

    // Secondary lane dashes
    ctx.fillStyle = 'rgba(241, 245, 249, 0.45)';
    for (let y = 28; y < 512; y += 128) {
      ctx.fillRect(136, y, 5, 42);
      ctx.fillRect(370, y, 5, 42);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 24);
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
    g.addColorStop(0, 'rgba(0,0,0,0.68)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.32)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function mountCinematicIntro(
  container: HTMLElement,
  onUpdate: (state: IntroStateUpdate) => void
): IntroController {
  const isSoftwareGl = detectSoftwareGl();

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
  renderer.setClearColor(0x030408, 1);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2(0x030408, 0.011);
  scene.fog = fog;
  scene.background = new THREE.Color(0x030408);

  // Studio PBR reflections via RoomEnvironment (essential for crisp gold & car clearcoat!)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(
    46,
    (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
    0.1,
    380
  );
  camera.position.set(0, 6.2, 13.5);

  const disposables: Array<{ dispose: () => void }> = [envTex];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // === SKY DOME SHADER (Smooth Black → Golden Hour SA Sunset) ===
  const skyUniforms = {
    uTopColor: { value: new THREE.Color(0x020308) },
    uHorizonColor: { value: new THREE.Color(0x05060c) },
    uSunColor: { value: new THREE.Color(0xffb56b) },
    uSunDir: { value: new THREE.Vector3(0.08, 0.14, -1).normalize() },
    uReveal: { value: 0.0 },
  };
  const skyGeo = track(new THREE.SphereGeometry(260, 28, 16));
  const skyMat = track(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: skyUniforms,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        uniform float uReveal;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y * 1.45 + 0.08, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.65));
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          float glow = pow(sunDot, 12.0) * 0.65 + pow(sunDot, 140.0) * 1.35;
          col += uSunColor * glow * uReveal;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyDome);

  // === 3-POINT GOLDEN HOUR LIGHTING RIG ===
  const hemiLight = new THREE.HemisphereLight(0x8ba7e8, 0x3b2c20, 0.0);
  scene.add(hemiLight);

  const sunKey = new THREE.DirectionalLight(0xffb878, 0.0);
  sunKey.position.set(28, 34, -48);
  sunKey.castShadow = !isSoftwareGl;
  if (!isSoftwareGl) {
    sunKey.shadow.mapSize.set(1024, 1024);
    sunKey.shadow.camera.left = -46;
    sunKey.shadow.camera.right = 46;
    sunKey.shadow.camera.top = 56;
    sunKey.shadow.camera.bottom = -56;
    sunKey.shadow.camera.near = 6;
    sunKey.shadow.camera.far = 140;
    sunKey.shadow.bias = -0.0005;
    sunKey.shadow.normalBias = 0.025;
  }
  scene.add(sunKey);

  // Sweeping gold key/rim lights exclusively illuminating the 3D logo in darkness
  const logoKeyLight = new THREE.PointLight(0xffd76e, 18, 28, 1.6);
  logoKeyLight.position.set(-4, 7.2, 7.2);
  scene.add(logoKeyLight);

  const logoRimLight = new THREE.PointLight(0x60a5fa, 6, 22, 1.8);
  logoRimLight.position.set(4.5, 5.2, 2.2);
  scene.add(logoRimLight);

  // === WORLD GROUP (City, boulevard, mountains, cars, pedestrians) ===
  const cityGroup = new THREE.Group();
  scene.add(cityGroup);

  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const contactTex = track(createContactShadowTexture());
  const contactMat = track(
    new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false, opacity: 0.62 })
  );

  // Ground terrain extending far to horizon fog
  const groundMat = track(new THREE.MeshStandardMaterial({ color: 0x161a24, roughness: 0.92, metalness: 0.05 }));
  const ground = new THREE.Mesh(track(new THREE.PlaneGeometry(520, 520)), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.04;
  ground.receiveShadow = true;
  cityGroup.add(ground);

  // Glossy SA Boulevard Asphalt (with realistic golden reflections!)
  const roadTex = track(createRoadTexture());
  roadTex.anisotropy = maxAniso;
  const roadMat = track(
    new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: 0.24,
      metalness: 0.32,
      envMapIntensity: 1.4,
    })
  );
  const road = new THREE.Mesh(track(new THREE.PlaneGeometry(16, 280)), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.y = 0.0;
  road.receiveShadow = true;
  cityGroup.add(road);

  // Sidewalks & raised curbs
  const sidewalkMat = track(new THREE.MeshStandardMaterial({ color: 0x2d323e, roughness: 0.78, metalness: 0.08 }));
  const curbGeo = track(new THREE.BoxGeometry(6.5, 0.16, 280));
  const leftWalk = new THREE.Mesh(curbGeo, sidewalkMat);
  leftWalk.position.set(-11.25, 0.08, 0);
  leftWalk.receiveShadow = true;
  cityGroup.add(leftWalk);
  const rightWalk = new THREE.Mesh(curbGeo, sidewalkMat);
  rightWalk.position.set(11.25, 0.08, 0);
  rightWalk.receiveShadow = true;
  cityGroup.add(rightWalk);

  // Distant South African Mountains (Soutpansberg / Table silhouette ring)
  const mtnMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1d253d, roughness: 0.96, metalness: 0.02 })
  );
  const mtnGeo = track(new THREE.ConeGeometry(1, 1, 7));
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    const dist = 165 + (i % 3) * 18;
    const peak = new THREE.Mesh(mtnGeo, mtnMat);
    peak.position.set(Math.cos(angle) * dist, 14 + (i % 4) * 5, Math.sin(angle) * dist - 30);
    peak.scale.set(34 + (i % 3) * 16, 28 + (i % 4) * 12, 26);
    peak.rotation.y = angle;
    cityGroup.add(peak);
  }

  // Modern South African Glass & Terracotta High-Rises (matching Hillbrow / Joburg golden-hour palette)
  const facadeMats = [
    track(
      new THREE.MeshStandardMaterial({
        map: track(createWindowFacadeTexture('#3d322c', 0.44, 3)), // warm terracotta concrete
        roughness: 0.48,
        metalness: 0.18,
        envMapIntensity: 0.9,
      })
    ),
    track(
      new THREE.MeshStandardMaterial({
        map: track(createWindowFacadeTexture('#2a313e', 0.38, 7)), // slate steel & glass
        roughness: 0.24,
        metalness: 0.56,
        envMapIntensity: 1.35,
      })
    ),
    track(
      new THREE.MeshStandardMaterial({
        map: track(createWindowFacadeTexture('#4d3c33', 0.52, 13)), // sunlit sandstone block
        roughness: 0.52,
        metalness: 0.16,
        envMapIntensity: 0.85,
      })
    ),
  ];
  facadeMats.forEach((m) => {
    if (m.map) m.map.anisotropy = maxAniso;
  });
  const roofTrimMat = track(
    new THREE.MeshStandardMaterial({ color: 0x0f141e, roughness: 0.45, metalness: 0.65 })
  );
  const beaconMat = track(
    new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
  );

  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 12; i++) {
      const z = -98 + i * 16.5;
      const h = 18 + ((i * 19 + (side > 0 ? 7 : 3)) % 28);
      const w = 10 + (i % 3) * 2.2;
      const d = 11 + ((i + 1) % 3) * 2;
      const mat = facadeMats[(i + (side > 0 ? 1 : 0)) % facadeMats.length];

      const towerGroup = new THREE.Group();
      const body = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), mat);
      body.position.y = h / 2;
      body.castShadow = !isSoftwareGl;
      body.receiveShadow = true;
      towerGroup.add(body);

      // Crown / stepped penthouse tier for authentic skyline silhouette
      const crown = new THREE.Mesh(track(new THREE.BoxGeometry(w * 0.72, 3.2, d * 0.72)), roofTrimMat);
      crown.position.y = h + 1.6;
      towerGroup.add(crown);

      if (h > 30) {
        const spire = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.25, 6, 8)), roofTrimMat);
        spire.position.y = h + 6.1;
        towerGroup.add(spire);
        const beacon = new THREE.Mesh(track(new THREE.SphereGeometry(0.26, 8, 8)), beaconMat);
        beacon.position.y = h + 9.1;
        towerGroup.add(beacon);
      }

      // Ground-floor warm awning strip
      const awning = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 0.4, 0.35, d + 0.4)),
        roofTrimMat
      );
      awning.position.y = 3.8;
      towerGroup.add(awning);

      towerGroup.position.set(side * (20 + (i % 2) * 2.5), 0, z);
      cityGroup.add(towerGroup);
    }

    // Back-row skyline depth towers
    for (let i = 0; i < 8; i++) {
      const h = 34 + ((i * 23 + (side > 0 ? 5 : 11)) % 36);
      const backTower = new THREE.Mesh(
        track(new THREE.BoxGeometry(14, h, 14)),
        facadeMats[i % facadeMats.length]
      );
      backTower.position.set(side * 42, h / 2, -96 + i * 24);
      cityGroup.add(backTower);
    }
  }

  // Iconic Johannesburg / Hillbrow-Style Telecommunications Tower Landmark (Right Skyline!)
  const landmarkTower = new THREE.Group();
  const concreteShaftMat = track(
    new THREE.MeshStandardMaterial({ color: 0xb0a79a, roughness: 0.72, metalness: 0.12 })
  );
  const blueBandMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35, metalness: 0.45 })
  );
  const shaft = new THREE.Mesh(track(new THREE.CylinderGeometry(1.5, 2.35, 58, 16)), concreteShaftMat);
  shaft.position.y = 29;
  landmarkTower.add(shaft);

  const blueCollar = new THREE.Mesh(track(new THREE.CylinderGeometry(2.15, 2.05, 6.2, 16)), blueBandMat);
  blueCollar.position.y = 49;
  landmarkTower.add(blueCollar);

  const deck1 = new THREE.Mesh(track(new THREE.CylinderGeometry(3.7, 2.9, 2.2, 16)), roofTrimMat);
  deck1.position.y = 53.5;
  landmarkTower.add(deck1);

  const deck2 = new THREE.Mesh(track(new THREE.CylinderGeometry(2.8, 3.2, 2.4, 16)), roofTrimMat);
  deck2.position.y = 56.2;
  landmarkTower.add(deck2);

  const spireMast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.45, 16, 10)), roofTrimMat);
  spireMast.position.y = 65;
  landmarkTower.add(spireMast);

  const towerBeacon = new THREE.Mesh(track(new THREE.SphereGeometry(0.42, 8, 8)), beaconMat);
  towerBeacon.position.y = 73.2;
  landmarkTower.add(towerBeacon);

  landmarkTower.position.set(27, 0, -68);
  cityGroup.add(landmarkTower);

  // Boulevard Street Lamps & Palm/Acacia Trees
  const poleMat = track(new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.4, metalness: 0.8 }));
  const lampGlowMat = track(new THREE.MeshBasicMaterial({ color: 0xffd58a }));
  const trunkMat = track(new THREE.MeshStandardMaterial({ color: 0x4b3322, roughness: 0.92 }));
  const leafMat = track(new THREE.MeshStandardMaterial({ color: 0x264b2c, roughness: 0.78 }));

  const poleGeo = track(new THREE.CylinderGeometry(0.08, 0.12, 6.2, 8));
  const armGeo = track(new THREE.BoxGeometry(1.9, 0.1, 0.12));
  const bulbGeo = track(new THREE.BoxGeometry(0.55, 0.12, 0.24));
  const trunkGeo = track(new THREE.CylinderGeometry(0.14, 0.24, 3.6, 7));
  const canopyGeo = track(new THREE.ConeGeometry(1.85, 1.35, 8));

  for (let side = -1; side <= 1; side += 2) {
    for (let z = -88; z <= 88; z += 16) {
      // Street lamp
      const lamp = new THREE.Group();
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.y = 3.1;
      lamp.add(pole);
      const arm = new THREE.Mesh(armGeo, poleMat);
      arm.position.set(-side * 0.9, 6.15, 0);
      lamp.add(arm);
      const bulb = new THREE.Mesh(bulbGeo, lampGlowMat);
      bulb.position.set(-side * 1.55, 6.06, 0);
      lamp.add(bulb);
      lamp.position.set(side * 8.6, 0.14, z);
      cityGroup.add(lamp);

      // Boulevard tree midway between lamps
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 1.8;
      tree.add(trunk);
      const c1 = new THREE.Mesh(canopyGeo, leafMat);
      c1.position.y = 3.9;
      c1.scale.set(1.0, 0.78, 1.0);
      tree.add(c1);
      const c2 = new THREE.Mesh(canopyGeo, leafMat);
      c2.position.set(0.35, 4.45, -0.2);
      c2.scale.set(0.75, 0.65, 0.75);
      tree.add(c2);
      tree.position.set(side * 13.4, 0.14, z + 8);
      cityGroup.add(tree);
    }
  }

  // === COMPOSITE LUXURY CARS ===
  const wheelTireGeo = track(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 14));
  wheelTireGeo.rotateZ(Math.PI / 2);
  const wheelRimGeo = track(new THREE.CylinderGeometry(0.22, 0.22, 0.26, 8));
  wheelRimGeo.rotateZ(Math.PI / 2);
  const tireMat = track(new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.85, metalness: 0.1 }));
  const rimMat = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.92 }));
  const glassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b1628,
      roughness: 0.08,
      metalness: 0.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    })
  );
  const headMat = track(new THREE.MeshBasicMaterial({ color: 0xfff3d0 }));
  const tailMat = track(new THREE.MeshBasicMaterial({ color: 0xff2244 }));
  const beamGeo = track(new THREE.ConeGeometry(1.15, 7.5, 12, 1, true));
  beamGeo.rotateX(Math.PI / 2);
  const beamMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffe9b5,
      transparent: true,
      opacity: 0.11,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
  );

  const buildLuxuryCar = (paintHex: number, isSuv: boolean): IntroCar => {
    const group = new THREE.Group();
    const paint = track(
      new THREE.MeshPhysicalMaterial({
        color: paintHex,
        metalness: 0.78,
        roughness: 0.22,
        clearcoat: 1.0,
        clearcoatRoughness: 0.07,
        envMapIntensity: 1.45,
      })
    );

    const bodyLen = isSuv ? 4.4 : 4.2;
    const bodyH = isSuv ? 0.88 : 0.62;
    const chassis = new THREE.Mesh(track(new THREE.BoxGeometry(1.94, bodyH, bodyLen)), paint);
    chassis.position.y = isSuv ? 0.76 : 0.56;
    chassis.castShadow = !isSoftwareGl;
    chassis.receiveShadow = true;
    group.add(chassis);

    const cabin = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.66, isSuv ? 0.72 : 0.52, isSuv ? 2.55 : 1.98)),
      glassMat
    );
    cabin.position.set(0, isSuv ? 1.48 : 1.08, isSuv ? -0.15 : -0.18);
    group.add(cabin);

    const roof = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.6, 0.1, isSuv ? 2.3 : 1.65)),
      paint
    );
    roof.position.set(0, isSuv ? 1.84 : 1.35, isSuv ? -0.18 : -0.2);
    group.add(roof);

    // Subtle sport spoiler on coupes
    if (!isSuv) {
      const wing = new THREE.Mesh(track(new THREE.BoxGeometry(1.75, 0.08, 0.28)), tireMat);
      wing.position.set(0, 1.04, -1.92);
      group.add(wing);
    }

    // LED headlights & sleek tail-light bar
    const hlL = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.12, 0.08)), headMat);
    hlL.position.set(-0.62, isSuv ? 0.82 : 0.62, bodyLen / 2 + 0.01);
    const hlR = hlL.clone();
    hlR.position.x = 0.62;
    group.add(hlL, hlR);

    const tailBar = new THREE.Mesh(track(new THREE.BoxGeometry(1.68, 0.1, 0.08)), tailMat);
    tailBar.position.set(0, isSuv ? 0.86 : 0.66, -bodyLen / 2 - 0.01);
    group.add(tailBar);

    // Low-cost transparent headlight beam cone
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(0, 0.56, bodyLen / 2 + 3.6);
    group.add(beam);

    // Contact shadow plane grounded under car
    const shadow = new THREE.Mesh(track(new THREE.PlaneGeometry(2.8, bodyLen + 0.9)), contactMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    group.add(shadow);

    const wheels: THREE.Object3D[] = [];
    const wx = 0.96;
    const wz = bodyLen * 0.31;
    [
      [-wx, wz],
      [wx, wz],
      [-wx, -wz],
      [wx, -wz],
    ].forEach(([x, z]) => {
      const wGroup = new THREE.Group();
      wGroup.position.set(x, 0.36, z);
      wGroup.add(new THREE.Mesh(wheelTireGeo, tireMat));
      wGroup.add(new THREE.Mesh(wheelRimGeo, rimMat));
      group.add(wGroup);
      wheels.push(wGroup);
    });

    cityGroup.add(group);
    return { group, wheels, laneX: 0, dir: 1, speed: 12, z: 0, bobOffset: Math.random() * 6 };
  };

  const carSpecs: Array<{ color: number; suv: boolean; lane: number; dir: 1 | -1; z: number; speed: number }> = [
    { color: 0xf8fafc, suv: false, lane: 3.1, dir: -1, z: 18, speed: 14.8 }, // Hero pearl-white wedge supercar!
    { color: 0x0f172a, suv: false, lane: 5.5, dir: -1, z: -10, speed: 12.6 }, // Matte-black sunset sports GT
    { color: 0xf6c445, suv: false, lane: 3.1, dir: -1, z: -48, speed: 13.8 }, // Metallic gold coupe
    { color: 0x1e293b, suv: true, lane: -3.1, dir: 1, z: -26, speed: 11.4 },  // Executive obsidian SUV
    { color: 0x2563eb, suv: false, lane: -5.5, dir: 1, z: 8, speed: 13.5 },   // Midnight sapphire coupe
    { color: 0xdc2626, suv: false, lane: -3.1, dir: 1, z: 44, speed: 12.9 },  // Ruby sport sedan
  ];
  const cars: IntroCar[] = carSpecs.map((spec) => {
    const car = buildLuxuryCar(spec.color, spec.suv);
    car.laneX = spec.lane;
    car.dir = spec.dir;
    car.z = spec.z;
    car.speed = spec.speed;
    car.group.position.set(spec.lane, 0, spec.z);
    car.group.rotation.y = spec.dir > 0 ? 0 : Math.PI;
    return car;
  });

  // === ARTICULATED WALKING CHARACTERS ===
  const skinPalette = [0x4a2c1d, 0x6b3e26, 0x8d5524, 0x3b2114, 0xb87a4b, 0xd9a77b];
  const topPalette = [0xf59e0b, 0xef4444, 0x0ea5e9, 0x10b981, 0xf8fafc, 0xa855f7, 0xec4899];
  const pantsPalette = [0x111827, 0x1e293b, 0x1e3a8a, 0x374151];

  const pedHeadGeo = track(new THREE.SphereGeometry(0.18, 10, 10));
  const pedTorsoGeo = track(new THREE.BoxGeometry(0.42, 0.56, 0.24));
  const pedLimbGeo = track(new THREE.BoxGeometry(0.13, 0.56, 0.14));
  const pedShadowGeo = track(new THREE.PlaneGeometry(0.75, 0.75));

  const peds: IntroPed[] = [];
  for (let i = 0; i < 10; i++) {
    const group = new THREE.Group();
    const skinMat = track(new THREE.MeshStandardMaterial({ color: skinPalette[i % skinPalette.length], roughness: 0.72 }));
    const topMat = track(new THREE.MeshStandardMaterial({ color: topPalette[i % topPalette.length], roughness: 0.65 }));
    const pMat = track(new THREE.MeshStandardMaterial({ color: pantsPalette[i % pantsPalette.length], roughness: 0.8 }));

    const head = new THREE.Mesh(pedHeadGeo, skinMat);
    head.position.y = 1.6;
    group.add(head);

    const torso = new THREE.Mesh(pedTorsoGeo, topMat);
    torso.position.y = 1.15;
    torso.castShadow = !isSoftwareGl;
    group.add(torso);

    const leftLeg = new THREE.Mesh(pedLimbGeo, pMat);
    leftLeg.position.set(-0.11, 0.52, 0);
    const rightLeg = new THREE.Mesh(pedLimbGeo, pMat);
    rightLeg.position.set(0.11, 0.52, 0);
    group.add(leftLeg, rightLeg);

    const leftArm = new THREE.Mesh(pedLimbGeo, topMat);
    leftArm.scale.set(0.85, 0.88, 0.85);
    leftArm.position.set(-0.29, 1.12, 0);
    const rightArm = new THREE.Mesh(pedLimbGeo, topMat);
    rightArm.scale.set(0.85, 0.88, 0.85);
    rightArm.position.set(0.29, 1.12, 0);
    group.add(leftArm, rightArm);

    const sh = new THREE.Mesh(pedShadowGeo, contactMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.03;
    group.add(sh);

    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (9.7 + (i % 3) * 0.75);
    const z = -42 + i * 9.5;
    const dir: 1 | -1 = i % 3 === 0 ? -1 : 1;
    group.position.set(x, 0.16, z);
    group.rotation.y = dir > 0 ? 0 : Math.PI;
    cityGroup.add(group);

    peds.push({
      group,
      leftLeg,
      rightLeg,
      leftArm,
      rightArm,
      x,
      z,
      dir,
      speed: 1.55 + (i % 4) * 0.25,
      phase: i * 1.1,
    });
  }

  // === GOLDEN SHIMMER DUST MOTES (Floating atmosphere in opener & sunset!) ===
  const moteCount = 90;
  const motePositions = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3] = (Math.random() - 0.5) * 38;
    motePositions[i * 3 + 1] = 0.8 + Math.random() * 14;
    motePositions[i * 3 + 2] = (Math.random() - 0.5) * 44;
  }
  const moteGeo = track(new THREE.BufferGeometry());
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = track(
    new THREE.PointsMaterial({
      color: 0xffd56a,
      size: 0.18,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const motes = new THREE.Points(moteGeo, moteMat);
  scene.add(motes);

  // === HERO 3D GOLD "2K LIFESTYLE" LOGO ===
  const logo: GoldLogoRig = buildGoldLogo3D();
  logo.group.position.set(0, 6.2, 1.5);
  scene.add(logo.group);

  // Pre-warm shaders once on GPU devices
  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // === ANIMATION LOOP & CHOREOGRAPHY ===
  let elapsed = 0;
  let lastNow = performance.now();
  let frameId = 0;
  let disposed = false;
  let finishedEmitted = false;
  let lastPhase: IntroStateUpdate['phase'] = 'black';

  const applyPhase = (t: number) => {
    // 1. World Reveal Factor: pure black -> golden sunset South African city
    const reveal = easeInOutCubic((t - 2.6) / 2.8);
    skyUniforms.uReveal.value = reveal;
    skyUniforms.uTopColor.value.copy(_zenithDarkColor).lerp(_zenithSunsetColor, reveal);
    skyUniforms.uHorizonColor.value.copy(_blackColor).lerp(_horizonSunColor, reveal * 0.9);
    _tmpColor.copy(_blackColor).lerp(reveal < 0.5 ? _duskFogColor : _sunsetFogColor, reveal);
    fog.color.copy(_tmpColor);
    fog.density = THREE.MathUtils.lerp(0.032, 0.0085, reveal);
    (scene.background as THREE.Color).copy(_tmpColor);

    cityGroup.visible = reveal > 0.01;
    hemiLight.intensity = reveal * 1.25;
    sunKey.intensity = reveal * 2.55;

    // 2. Hero 3D Gold Logo Opener (0..4.4s) + Finale Return (11.5..14.5s)
    const openerIn = easeOutCubic((t - 0.45) / 1.0);
    const openerOut = 1 - easeInOutCubic((t - 3.45) / 0.85);
    const openerAlpha = t < 4.6 ? openerIn * openerOut : 0;
    const finaleAlpha = easeOutCubic((t - 11.5) / 1.25);
    const logoAlpha = Math.max(openerAlpha, finaleAlpha);

    logo.group.visible = logoAlpha > 0.01;
    logo.goldMat.opacity = logoAlpha;
    logo.trimMat.opacity = logoAlpha;
    logo.haloMat.opacity = logoAlpha * (0.64 + Math.sin(t * 2.6) * 0.14);
    logo.goldMat.emissiveIntensity = 0.28 + logoAlpha * (0.36 + Math.sin(t * 3.1) * 0.12);

    // Sweeping specular light across the gold bevels
    logoKeyLight.intensity = 18 * Math.max(0.15, logoAlpha);
    logoKeyLight.position.set(Math.sin(t * 1.45) * 6.5, 7.2 + Math.cos(t * 0.9) * 0.8, 7.5);
    logoRimLight.intensity = 6.5 * logoAlpha;

    // 3. Pure Live 3D Multi-Shot Camera Choreography
    if (t < 4.4) {
      // Shot 1: Hero low push-in on glowing gold 3D letters in obsidian void
      const p = easeInOutCubic(t / 4.4);
      _camPos.set(Math.sin(p * 0.9) * 1.4, THREE.MathUtils.lerp(5.8, 6.25, p), THREE.MathUtils.lerp(13.8, 10.6, p));
      _camTarget.set(0, 6.05, 0);
      logo.group.position.set(0, 6.1, 1.5);
      logo.group.rotation.y = Math.sin(t * 0.7) * 0.09;
      logo.group.scale.setScalar(THREE.MathUtils.lerp(0.92, 1.0, p));
    } else if (t < 7.6) {
      // Shot 2: Majestic crane drop revealing the South African boulevard, skyline & Hillbrow-style tower
      const p = easeInOutCubic((t - 4.4) / 3.2);
      _camPos.set(
        THREE.MathUtils.lerp(-14, 1.8, p),
        THREE.MathUtils.lerp(24, 5.2, p),
        THREE.MathUtils.lerp(42, 18, p)
      );
      _camTarget.set(THREE.MathUtils.lerp(4.5, 0, p), THREE.MathUtils.lerp(9.5, 2.8, p), -36);
    } else if (t < 11.2) {
      // Shot 3: Low GTA-style sweeping tracking shot alongside hero pearl-white supercar & pedestrians
      const p = easeInOutCubic((t - 7.6) / 3.6);
      const heroCar = cars[0];
      const sideOffset = THREE.MathUtils.lerp(-5.8, 4.6, p);
      _camPos.set(
        heroCar.laneX + sideOffset,
        THREE.MathUtils.lerp(1.55, 2.45, p),
        heroCar.z + THREE.MathUtils.lerp(8.2, -5.8, p)
      );
      _camTarget.set(heroCar.laneX * 0.65, 1.35, heroCar.z - 6.5);
    } else {
      // Shot 4 / Finale: Sweeping helicopter panorama framing Hillbrow-style tower, golden boulevard & 3D logo!
      const p = easeInOutCubic((t - 11.2) / 3.3);
      const orbitAngle = THREE.MathUtils.lerp(0.3, -0.06, p);
      const radius = THREE.MathUtils.lerp(28, 36, p);
      _camPos.set(Math.sin(orbitAngle) * radius, THREE.MathUtils.lerp(6.8, 11.4, p), Math.cos(orbitAngle) * radius);
      _camTarget.set(3.5, THREE.MathUtils.lerp(3.8, 6.4, p), -18);

      // Anchor 3D gold logo right in front of the camera for crisp final lockup!
      logo.group.position.set(-0.6, 10.9, 22.8);
      logo.group.lookAt(_camPos);
      logo.group.scale.setScalar(THREE.MathUtils.lerp(0.76, 0.88, easeOutCubic((t - 11.5) / 1.4)));
    }

    camera.position.copy(_camPos);
    camera.lookAt(_camTarget);
    // Keep dust motes gently drifting near viewer
    motes.rotation.y = t * 0.035;
    moteMat.opacity = Math.max(0.28, logoAlpha * 0.72);
  };

  const stepActors = (dt: number, t: number) => {
    for (const car of cars) {
      car.z += car.dir * car.speed * dt;
      if (car.z > 88) car.z = -88;
      if (car.z < -88) car.z = 88;
      car.group.position.z = car.z;
      car.group.position.y = Math.sin(t * 9.5 + car.bobOffset) * 0.015;
      const wheelRot = (car.speed * dt) / 0.36;
      for (const w of car.wheels) w.rotation.x += wheelRot;
    }

    for (const ped of peds) {
      ped.z += ped.dir * ped.speed * dt;
      if (ped.z > 62) ped.z = -62;
      if (ped.z < -62) ped.z = 62;
      ped.phase += dt * ped.speed * 4.4;
      const swing = Math.sin(ped.phase) * 0.48;
      ped.leftLeg.rotation.x = swing;
      ped.rightLeg.rotation.x = -swing;
      ped.leftArm.rotation.x = -swing * 0.75;
      ped.rightArm.rotation.x = swing * 0.75;
      ped.group.position.set(ped.x, 0.16 + Math.abs(Math.cos(ped.phase)) * 0.04, ped.z);
    }
  };

  const getPhase = (t: number): IntroStateUpdate['phase'] => {
    if (t < 0.75) return 'black';
    if (t < 4.4) return 'logo';
    if (t < 7.6) return 'reveal';
    if (t < 11.2) return 'street';
    if (t < 12.6) return 'aerial';
    return 'finale';
  };

  const onResize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', onResize);

  const tick = (now = performance.now()) => {
    if (disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;

    // Loop traffic smoothly even after finale settles so the background stays alive!
    elapsed = Math.min(INTRO_DURATION + 999, elapsed + dt);
    const storyT = Math.min(INTRO_DURATION, elapsed);
    stepActors(dt, elapsed);
    applyPhase(storyT);
    renderer.render(scene, camera);

    const phase = getPhase(storyT);
    const finished = storyT >= INTRO_DURATION;
    if (phase !== lastPhase || (finished && !finishedEmitted)) {
      lastPhase = phase;
      if (finished) finishedEmitted = true;
      onUpdate({
        progress: Math.min(1, storyT / INTRO_DURATION),
        time: storyT,
        phase,
        finished,
      });
    }

    frameId = requestAnimationFrame(tick);
  };

  applyPhase(0);
  frameId = requestAnimationFrame(tick);

  return {
    replay: () => {
      elapsed = 0;
      lastNow = performance.now();
      finishedEmitted = false;
      lastPhase = 'black';
      onUpdate({ progress: 0, time: 0, phase: 'black', finished: false });
    },
    skipToEnd: () => {
      elapsed = INTRO_DURATION;
      finishedEmitted = true;
      lastPhase = 'finale';
      applyPhase(INTRO_DURATION);
      onUpdate({ progress: 1, time: INTRO_DURATION, phase: 'finale', finished: true });
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      logo.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
