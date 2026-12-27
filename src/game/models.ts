import * as THREE from 'three';
import {
  AIRPORT_CATALOG,
  BUSINESS_CATALOG,
  CHARACTER_PRESETS,
  DEALERSHIP_CATALOG,
  HOUSE_CATALOG,
  JET_CATALOG,
  NPC_HOUSE_CATALOG,
  VEHICLE_CATALOG,
} from './catalog';
import { createSignTexture, WorldTextures } from './textures';
import { BUILDING_COLLIDERS, groundHeightAt, ROAD_SEGMENTS, TRAFFIC_SIGNAL_INTERSECTIONS } from './worldData';
import { HouseDef, JetDef, NpcRelationship, PlayerAppearance, VehicleDef, WheelStyle } from './types';

export interface CharacterRig {
  group: THREE.Group;
  shadowPlane: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  headGroup: THREE.Group;
  jacketHem?: THREE.Mesh;
  babyCarrierGroup?: THREE.Group;
  ringBoxGroup?: THREE.Group;
  baseScale: { x: number; y: number; z: number };
  flashMats: Array<THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial>;
}

export interface FamilyChildRig {
  group: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  headGroup: THREE.Group;
  moodSprite?: THREE.Sprite;
  moodCanvas?: HTMLCanvasElement;
  moodTex?: THREE.CanvasTexture;
}

// Cached anatomical character geometries for high FPS across players & 26+ NPCs
let _charGeoCache: {
  torsoMale: THREE.LatheGeometry;
  torsoFemale: THREE.LatheGeometry;
  thighMale: THREE.LatheGeometry;
  thighFemale: THREE.LatheGeometry;
  calfMale: THREE.LatheGeometry;
  calfFemale: THREE.LatheGeometry;
  upperArmMale: THREE.LatheGeometry;
  upperArmFemale: THREE.LatheGeometry;
  forearmMale: THREE.LatheGeometry;
  forearmFemale: THREE.LatheGeometry;
  neckGeo: THREE.LatheGeometry;
  headGeo: THREE.SphereGeometry;
} | null = null;

function getCharGeoCache() {
  if (_charGeoCache) return _charGeoCache;
  const makeLathe = (pts: Array<[number, number]>, segs = 16) => {
    const g = new THREE.LatheGeometry(
      pts.map(([r, y]) => new THREE.Vector2(r, y)),
      segs
    );
    g.computeVertexNormals();
    return g;
  };

  _charGeoCache = {
    // Sculpted athletic V-taper torso from waist (y=0) to clavicle/base of neck (y=0.60)
    torsoMale: makeLathe(
      [
        [0.165, 0.0],
        [0.172, 0.11],
        [0.188, 0.24],
        [0.228, 0.4],
        [0.244, 0.5],
        [0.215, 0.565],
        [0.095, 0.605],
      ],
      18
    ),
    torsoFemale: makeLathe(
      [
        [0.16, 0.0],
        [0.145, 0.14],
        [0.155, 0.26],
        [0.195, 0.41],
        [0.198, 0.5],
        [0.175, 0.565],
        [0.085, 0.605],
      ],
      18
    ),
    // Anatomical Thigh (hip y=0 down to knee y=-0.43)
    thighMale: makeLathe(
      [
        [0.068, -0.43],
        [0.075, -0.34],
        [0.092, -0.19],
        [0.104, -0.06],
        [0.098, 0.0],
      ],
      14
    ),
    thighFemale: makeLathe(
      [
        [0.062, -0.43],
        [0.068, -0.34],
        [0.084, -0.19],
        [0.098, -0.06],
        [0.094, 0.0],
      ],
      14
    ),
    // Anatomical Calf with gastrocnemius curve & slender ankle (knee y=0 down to ankle y=-0.42)
    calfMale: makeLathe(
      [
        [0.044, -0.42],
        [0.048, -0.35],
        [0.064, -0.22],
        [0.078, -0.12],
        [0.072, -0.04],
        [0.066, 0.0],
      ],
      14
    ),
    calfFemale: makeLathe(
      [
        [0.04, -0.42],
        [0.043, -0.35],
        [0.056, -0.22],
        [0.068, -0.12],
        [0.064, -0.04],
        [0.06, 0.0],
      ],
      14
    ),
    // Upper arm with deltoid cap & bicep curve (shoulder y=0 down to elbow y=-0.28)
    upperArmMale: makeLathe(
      [
        [0.052, -0.28],
        [0.062, -0.19],
        [0.068, -0.1],
        [0.074, -0.02],
        [0.062, 0.03],
      ],
      12
    ),
    upperArmFemale: makeLathe(
      [
        [0.044, -0.28],
        [0.052, -0.19],
        [0.056, -0.1],
        [0.062, -0.02],
        [0.052, 0.025],
      ],
      12
    ),
    // Forearm tapering to wrist (elbow y=0 down to wrist y=-0.27)
    forearmMale: makeLathe(
      [
        [0.036, -0.27],
        [0.042, -0.19],
        [0.056, -0.09],
        [0.054, -0.02],
        [0.048, 0.0],
      ],
      12
    ),
    forearmFemale: makeLathe(
      [
        [0.031, -0.27],
        [0.036, -0.19],
        [0.047, -0.09],
        [0.046, -0.02],
        [0.041, 0.0],
      ],
      12
    ),
    // Sculpted neck tapering softly to jaw
    neckGeo: makeLathe(
      [
        [0.088, -0.06],
        [0.074, 0.0],
        [0.068, 0.06],
        [0.072, 0.11],
      ],
      14
    ),
    headGeo: new THREE.SphereGeometry(0.168, 24, 20),
  };
  return _charGeoCache;
}

export function buildCharacterGroup(
  appearance: PlayerAppearance,
  contactShadowTex: THREE.Texture,
  textures?: Partial<WorldTextures>
): CharacterRig {
  const group = new THREE.Group();
  const geoCache = getCharGeoCache();
  const role = appearance.npcRole;
  const isGirl =
    appearance.gender === 'girl' ||
    role === 'spaza_mama' ||
    role === 'market_vendor' ||
    role === 'gogo';
  const heightScale =
    appearance.heightScale ?? (role === 'school_kid' ? 0.8 : role === 'gogo' ? 0.99 : isGirl ? 1.09 : 1.14);
  const buildScale = appearance.buildScale ?? 1.0;

  // Realistic Skin PBR Material (subsurface warmth, natural specular sheen + micro-pore normal)
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: appearance.skinTone,
    roughness: appearance.faceStyle === 'glam' ? 0.42 : appearance.faceStyle === 'boss' ? 0.52 : 0.46,
    metalness: 0.02,
    clearcoat: appearance.faceStyle === 'glam' ? 0.14 : 0.08,
    clearcoatRoughness: 0.38,
    sheen: appearance.faceStyle === 'glam' ? 0.32 : 0.24,
    sheenColor: new THREE.Color(appearance.faceStyle === 'boss' ? '#9a3412' : '#d97706'),
    sheenRoughness: 0.65,
    normalMap: textures?.skinNormal ?? null,
    normalScale: new THREE.Vector2(appearance.faceStyle === 'boss' ? 0.48 : 0.36, appearance.faceStyle === 'boss' ? 0.48 : 0.36),
  });

  const resolvedTopColor =
    role === 'saps_police'
      ? '#1e3a8a'
      : role === 'taxi_marshal'
        ? '#1e293b'
        : role === 'school_kid'
          ? '#475569'
          : appearance.topColor;
  const resolvedPantsColor =
    role === 'saps_police'
      ? '#0f172a'
      : role === 'market_vendor'
        ? '#1d4ed8'
        : role === 'school_kid'
          ? '#475569'
          : appearance.pantsColor;

  const topMat = new THREE.MeshStandardMaterial({
    color: resolvedTopColor,
    roughness: appearance.outfit === 'sandton_blazer' || role === 'school_kid' ? 0.52 : 0.82,
    metalness: 0.04,
    normalMap: textures?.fabricNormal ?? null,
    normalScale: new THREE.Vector2(0.45, 0.45),
  });

  const pantsMat = new THREE.MeshStandardMaterial({
    color: resolvedPantsColor,
    roughness: 0.84,
    metalness: 0.03,
    normalMap: textures?.fabricNormal ?? null,
    normalScale: new THREE.Vector2(0.5, 0.5),
  });

  const shoeMat = new THREE.MeshStandardMaterial({
    color: role === 'school_kid' ? '#09090b' : appearance.shoeColor,
    roughness: role === 'school_kid' ? 0.25 : 0.38,
    metalness: 0.14,
  });

  const soleMat = new THREE.MeshStandardMaterial({
    color: role === 'school_kid' ? '#18181b' : '#f1f5f9',
    roughness: 0.58,
    metalness: 0.05,
  });

  const hairMat = new THREE.MeshStandardMaterial({
    color: appearance.hairColor || '#111827',
    roughness: 0.88,
    metalness: 0.03,
    bumpMap: textures?.hairBump ?? null,
    bumpScale: 0.015,
  });

  const hasShortSleeves =
    appearance.outfit === 'shisanyama_tee' ||
    role === 'spaza_mama' ||
    role === 'saps_police' ||
    role === 'market_vendor';
  const hasShorts =
    role === 'school_kid' ||
    (appearance.outfit === 'shisanyama_tee' && appearance.pantsColor === '#64748b');

  // Ground contact shadow
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 1.18),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.56,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  group.add(shadowPlane);

  // Realistic Sculpted Legs (anatomical thigh + knee + gastrocnemius calf + socks/ankle + sculpted shoe)
  const makeLeg = (xOffset: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOffset, 0.88, 0);

    const thigh = new THREE.Mesh(
      isGirl ? geoCache.thighFemale : geoCache.thighMale,
      pantsMat
    );
    thigh.scale.set(1.0, 1.0, 1.08);
    thigh.castShadow = true;
    legPivot.add(thigh);

    const lowerMat = hasShorts ? skinMat : pantsMat;
    const knee = new THREE.Mesh(new THREE.SphereGeometry(isGirl ? 0.062 : 0.068, 10, 8), lowerMat);
    knee.position.set(0, -0.43, 0.01);
    legPivot.add(knee);

    const calf = new THREE.Mesh(
      isGirl ? geoCache.calfFemale : geoCache.calfMale,
      lowerMat
    );
    calf.position.y = -0.43;
    calf.scale.set(0.98, 1.0, 1.06);
    calf.castShadow = true;
    legPivot.add(calf);

    // Striped school socks for Limpopo School Kid
    if (role === 'school_kid') {
      const sockMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.8 });
      const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.053, 0.046, 0.19, 10), sockMat);
      sock.position.y = -0.74;
      const stripe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 0.032, 10),
        new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.7 })
      );
      stripe.position.y = -0.66;
      legPivot.add(sock, stripe);
    }

    // Multi-part Sneaker / Leather Shoe with Toe Cap & Sole
    const shoeUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.16, 4, 10), shoeMat);
    shoeUpper.rotation.x = Math.PI / 2;
    shoeUpper.scale.set(1.06, 1.0, 0.72);
    shoeUpper.position.set(0, -0.825, 0.055);
    shoeUpper.castShadow = true;
    const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.04, 0.11), soleMat);
    tongue.position.set(0, -0.785, 0.055);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.032, 0.31), soleMat);
    sole.position.set(0, -0.865, 0.058);
    legPivot.add(shoeUpper, tongue, sole);

    return legPivot;
  };

  const leftLeg = makeLeg(isGirl ? -0.115 : -0.125);
  const rightLeg = makeLeg(isGirl ? 0.115 : 0.125);
  group.add(leftLeg, rightLeg);

  // Sculpted Pelvis, Belt & Anatomical Torso
  const hipRTop = isGirl ? 0.185 : 0.18;
  const hipRBot = isGirl ? 0.21 : 0.185;
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(hipRTop, hipRBot, 0.16, 16), pantsMat);
  pelvis.position.y = 0.89;
  pelvis.scale.set(1.08, 1, 0.78);

  const beltMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.38, metalness: 0.35 });
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(hipRTop + 0.012, hipRTop + 0.012, role === 'saps_police' ? 0.068 : 0.048, 16),
    beltMat
  );
  belt.position.y = 0.96;
  belt.scale.set(1.08, 1, 0.79);
  const buckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.078, 0.05, 0.028),
    new THREE.MeshStandardMaterial({
      color: role === 'saps_police' ? '#e2e8f0' : '#facc15',
      metalness: 0.9,
      roughness: 0.15,
    })
  );
  buckle.position.set(0, 0.96, (hipRTop + 0.012) * 0.79 + 0.008);

  const torso = new THREE.Mesh(
    isGirl ? geoCache.torsoFemale : geoCache.torsoMale,
    topMat
  );
  torso.position.y = 0.95;
  torso.scale.set(1.08, 1, 0.72);
  torso.castShadow = true;

  // Skin collar opening at base of neck for realistic t-shirts & open shirts
  const collarRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.095, 0.018, 8, 18),
    topMat
  );
  collarRing.rotation.x = Math.PI / 2.15;
  collarRing.position.set(0, 1.545, 0.015);
  group.add(collarRing);

  // Subtle fabric hem / jacket skirt
  const waistR = isGirl ? 0.155 : 0.172;
  const jacketHem = new THREE.Mesh(
    new THREE.CylinderGeometry(waistR, waistR + 0.022, 0.12, 16, 1, true),
    topMat
  );
  jacketHem.position.y = 0.94;
  jacketHem.scale.set(1.08, 1, 0.72);
  group.add(pelvis, belt, buckle, torso, jacketHem);

  // Outfit & NPC Role Details
  if (role === 'taxi_marshal') {
    // High-Vis Reflective Yellow Vest + Silver 3M Stripes + Shoulder Radio + Keys
    const hiVisMat = new THREE.MeshStandardMaterial({
      color: '#eab308',
      emissive: '#ca8a04',
      emissiveIntensity: 0.18,
      roughness: 0.45,
    });
    const silverReflect = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      metalness: 0.65,
      roughness: 0.25,
    });
    const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.242, 0.195, 0.48, 16), hiVisMat);
    vest.position.y = 1.24;
    vest.scale.set(1.09, 1, 0.75);
    const refBand1 = new THREE.Mesh(new THREE.CylinderGeometry(0.228, 0.22, 0.055, 16), silverReflect);
    refBand1.position.y = 1.24;
    refBand1.scale.set(1.1, 1, 0.76);
    const refBand2 = new THREE.Mesh(new THREE.CylinderGeometry(0.208, 0.202, 0.055, 16), silverReflect);
    refBand2.position.y = 1.09;
    refBand2.scale.set(1.1, 1, 0.76);
    // Shoulder walkie-talkie + antenna
    const radioBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.11, 0.045),
      new THREE.MeshStandardMaterial({ color: '#09090b', roughness: 0.4 })
    );
    radioBox.position.set(0.18, 1.38, 0.14);
    const antenna = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005, 0.007, 0.12, 6),
      new THREE.MeshStandardMaterial({ color: '#18181b' })
    );
    antenna.position.set(0.19, 1.48, 0.14);
    group.add(vest, refBand1, refBand2, radioBox, antenna);
  } else if (role === 'spaza_mama') {
    // Patterned Blouse + Green Spaza Apron + Woven Crossbody Bag
    const apronMat = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.78 });
    const apronBib = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.48, 0.04), apronMat);
    apronBib.position.set(0, 1.22, 0.17);
    const apronSkirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.195, 0.23, 0.34, 16, 1, true, -Math.PI * 0.42, Math.PI * 0.84),
      apronMat
    );
    apronSkirt.position.set(0, 0.84, 0.02);
    apronSkirt.scale.set(1.08, 1, 0.82);
    const strapMat = new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.7 });
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.06), strapMat);
    bag.position.set(-0.2, 0.92, 0.12);
    bag.rotation.y = 0.4;
    group.add(apronBib, apronSkirt, bag);
  } else if (role === 'saps_police') {
    // SAPS Chest Badge + Epaulettes + Duty Radio + Handcuffs
    const badgeMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.92, roughness: 0.15 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.88, roughness: 0.2 });
    const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.016, 8), badgeMat);
    badge.rotation.x = Math.PI / 2;
    badge.position.set(-0.095, 1.38, 0.18);
    const nameTag = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.024, 0.015), goldMat);
    nameTag.position.set(0.095, 1.38, 0.18);
    for (const sx of [-0.17, 0.17]) {
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.022, 0.055), goldMat);
      ep.position.set(sx, 1.535, 0);
      group.add(ep);
    }
    const beltRadio = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.11, 0.048),
      new THREE.MeshStandardMaterial({ color: '#09090b' })
    );
    beltRadio.position.set(0.19, 1.0, 0.08);
    const cuffs = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.008, 6, 12), badgeMat);
    cuffs.position.set(-0.18, 0.94, 0.09);
    group.add(badge, nameTag, beltRadio, cuffs);
  } else if (role === 'market_vendor') {
    // Denim Overalls Bib & Straps + Woven Fruit Basket on left hip
    const denimMat = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.85 });
    const bib = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.04), denimMat);
    bib.position.set(0, 1.24, 0.165);
    const basketMat = new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.88 });
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.11, 0.16, 12), basketMat);
    basket.position.set(0.26, 1.02, 0.14);
    const orange = new THREE.Mesh(
      new THREE.SphereGeometry(0.048, 8, 8),
      new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.55 })
    );
    orange.position.set(0.22, 1.11, 0.14);
    const avo = new THREE.Mesh(
      new THREE.SphereGeometry(0.052, 8, 8),
      new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.55 })
    );
    avo.scale.set(0.85, 1.2, 0.85);
    avo.position.set(0.29, 1.12, 0.12);
    const tomato = new THREE.Mesh(
      new THREE.SphereGeometry(0.044, 8, 8),
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.42 })
    );
    tomato.position.set(0.27, 1.11, 0.19);
    group.add(bib, basket, orange, avo, tomato);
  } else if (role === 'school_kid') {
    // Crisp White Shirt Collar, Striped Tie & Blue School Backpack
    const shirt = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.3, 0.04),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.65 })
    );
    shirt.position.set(0, 1.38, 0.165);
    const tie = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.25, 0.048),
      new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.45 })
    );
    tie.position.set(0, 1.35, 0.172);
    const pack = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.32, 0.13),
      new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.68 })
    );
    pack.position.set(0, 1.26, -0.2);
    group.add(shirt, tie, pack);
  } else if (appearance.outfit === 'kasi_hoodie' || appearance.outfit === 'amapiano_drip') {
    const hood = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.048, 8, 16), topMat);
    hood.rotation.x = Math.PI / 2.2;
    hood.position.set(0, 1.54, -0.04);
    const innerTee = new THREE.Mesh(
      new THREE.BoxGeometry(0.135, 0.42, 0.042),
      new THREE.MeshStandardMaterial({ color: appearance.accentColor || '#18181b', roughness: 0.72 })
    );
    innerTee.position.set(0, 1.3, 0.165);
    const trimMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.85, roughness: 0.22 });
    const zipL = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.46, 0.02), trimMat);
    zipL.position.set(-0.072, 1.27, 0.178);
    const zipR = zipL.clone();
    zipR.position.x = 0.072;
    group.add(hood, innerTee, zipL, zipR);
  } else if (appearance.outfit === 'sandton_blazer') {
    const innerColor = appearance.accentColor || '#f8fafc';
    const isGlamBlazer = appearance.faceStyle === 'glam';
    const shirtMat = new THREE.MeshStandardMaterial({
      color: innerColor,
      roughness: isGlamBlazer ? 0.28 : 0.65,
      metalness: isGlamBlazer ? 0.12 : 0,
    });
    const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.045), shirtMat);
    shirt.position.set(0, 1.34, 0.165);
    group.add(shirt);
    if (isGlamBlazer) {
      // Tailored notched champagne lapels + gold designer buttons
      const lapelMat = new THREE.MeshStandardMaterial({ color: '#e5dac1', roughness: 0.35, metalness: 0.15 });
      for (const sx of [-0.075, 0.075]) {
        const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.34, 0.032), lapelMat);
        lapel.position.set(sx, 1.34, 0.178);
        lapel.rotation.z = sx < 0 ? 0.16 : -0.16;
        group.add(lapel);
      }
      const btnMat = new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.94, roughness: 0.16 });
      for (const by of [1.14, 1.24]) {
        const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.012, 10), btnMat);
        btn.rotation.x = Math.PI / 2;
        btn.position.set(0.048, by, 0.19);
        group.add(btn);
      }
      // Subtle tailored waist cinch with gold buckle for an unmistakable feminine blazer silhouette
      const belt = new THREE.Mesh(
        new THREE.TorusGeometry(0.156, 0.014, 8, 20),
        new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.4, metalness: 0.15 })
      );
      belt.rotation.x = Math.PI / 2;
      belt.scale.set(1.06, 0.72, 1);
      belt.position.set(0, 1.07, 0);
      const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.026, 0.018), btnMat);
      clasp.position.set(0, 1.07, 0.166);
      group.add(belt, clasp);
    } else {
      const tie = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.3, 0.05),
        new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.4 })
      );
      tie.position.set(0, 1.3, 0.174);
      group.add(tie);
    }
  } else if (appearance.outfit === 'jozi_tracksuit' || appearance.outfit === 'taxi_marshal') {
    if (appearance.faceStyle === 'boss') {
      // Bra T: heavy dark zip jacket open over a crisp cream collared polo shirt + zipper teeth
      const poloMat = new THREE.MeshStandardMaterial({ color: appearance.accentColor || '#f5f0e1', roughness: 0.72 });
      const polo = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.45, 0.044), poloMat);
      polo.position.set(0, 1.29, 0.165);
      const collarL = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.042, 0.05), poloMat);
      collarL.position.set(-0.065, 1.505, 0.17);
      collarL.rotation.z = -0.35;
      const collarR = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.042, 0.05), poloMat);
      collarR.position.set(0.065, 1.505, 0.17);
      collarR.rotation.z = 0.35;
      const zipMat = new THREE.MeshStandardMaterial({ color: '#d4af37', metalness: 0.88, roughness: 0.2 });
      for (const zx of [-0.088, 0.088]) {
        const zipEdge = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.48, 0.025), zipMat);
        zipEdge.position.set(zx, 1.26, 0.178);
        group.add(zipEdge);
      }
      group.add(polo, collarL, collarR);
    } else if (appearance.faceStyle === 'youth') {
      // Legend: emerald athletic tracksuit unzipped slightly over crisp white tee + twin gold shoulder stripes
      const teeMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.78 });
      const tee = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.44, 0.042), teeMat);
      tee.position.set(0, 1.3, 0.165);
      const stripeMat = new THREE.MeshStandardMaterial({ color: appearance.accentColor || '#eab308', roughness: 0.38, metalness: 0.25 });
      for (const side of [-1, 1]) {
        for (const zOff of [-0.04, 0.015]) {
          const s = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.018, 0.022), stripeMat);
          s.position.set(side * 0.21, 1.535, zOff);
          s.rotation.z = side * -0.18;
          group.add(s);
        }
      }
      const zipLine = new THREE.Mesh(
        new THREE.BoxGeometry(0.012, 0.48, 0.02),
        new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.82, roughness: 0.22 })
      );
      zipLine.position.set(-0.072, 1.26, 0.178);
      const zipLineR = zipLine.clone();
      zipLineR.position.x = 0.072;
      group.add(tee, zipLine, zipLineR);
    } else {
      const stripeMat = new THREE.MeshStandardMaterial({ color: appearance.accentColor || '#f59e0b', roughness: 0.45 });
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.52, 0.36), stripeMat);
      stripe.position.set(0, 1.26, 0);
      group.add(stripe);
    }
  } else if (
    appearance.outfit === 'venda_traditional' ||
    appearance.outfit === 'pedi_traditional' ||
    appearance.outfit === 'tsonga_traditional'
  ) {
    const accentHex =
      appearance.outfit === 'venda_traditional'
        ? '#facc15'
        : appearance.outfit === 'pedi_traditional'
          ? '#0284c7'
          : '#22c55e';
    const sashMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.5 });
    const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.12, 16), sashMat);
    sash.position.set(0, 1.27, 0);
    sash.scale.set(1.09, 1, 0.76);
    sash.rotation.z = 0.25;
    group.add(sash);
  } else if (appearance.outfit.startsWith('brand_')) {
    const trimHex =
      appearance.outfit === 'brand_nike'
        ? '#f8fafc'
        : appearance.outfit === 'brand_adidas'
          ? '#e2e8f0'
          : appearance.outfit === 'brand_puma'
            ? '#facc15'
            : appearance.outfit === 'brand_lacoste'
              ? '#ef4444'
              : appearance.outfit === 'brand_gucci'
                ? '#22c55e'
                : appearance.outfit === 'brand_galaxyboy'
                  ? '#eab308'
                  : '#f59e0b';
    const accentMat = new THREE.MeshStandardMaterial({
      color: trimHex,
      roughness: 0.35,
      metalness: 0.25,
    });
    const chestBadge = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.052, 0.036), accentMat);
    chestBadge.position.set(0.08, 1.4, 0.175);
    group.add(chestBadge);
    if (appearance.outfit === 'brand_gucci') {
      const redRibbon = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.5, 0.37),
        new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.4 })
      );
      redRibbon.position.set(0, 1.26, 0);
      group.add(redRibbon);
    }
    if (appearance.outfit === 'brand_nike' || appearance.outfit === 'brand_galaxyboy') {
      const hood = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.048, 8, 16), topMat);
      hood.rotation.x = Math.PI / 2.2;
      hood.position.set(0, 1.54, -0.04);
      group.add(hood);
    }
  }

  // Shiny Gold Chain (Layered pendant necklace for Naledi, crisp Cuban link for Legend/Bra T)
  if (appearance.hasChain && !role) {
    const goldMat = new THREE.MeshStandardMaterial({
      color: appearance.faceStyle === 'boss' ? '#e2e8f0' : '#fde047',
      emissive: appearance.faceStyle === 'boss' ? '#475569' : '#ca8a04',
      emissiveIntensity: 0.14,
      metalness: 0.96,
      roughness: 0.1,
    });
    const chain = new THREE.Mesh(
      new THREE.TorusGeometry(0.122, appearance.faceStyle === 'glam' ? 0.008 : 0.015, 8, 24),
      goldMat
    );
    chain.rotation.x = Math.PI / 2.35;
    chain.position.set(0, 1.515, 0.055);
    group.add(chain);
    if (appearance.faceStyle === 'glam') {
      const chain2 = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.006, 8, 24), goldMat);
      chain2.rotation.x = Math.PI / 2.15;
      chain2.position.set(0, 1.465, 0.058);
      const medal = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.008, 12), goldMat);
      medal.rotation.x = Math.PI / 2;
      medal.position.set(0, 1.38, 0.184);
      const medalSmall = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.008, 12), goldMat);
      medalSmall.rotation.x = Math.PI / 2;
      medalSmall.position.set(0, 1.44, 0.178);
      group.add(chain2, medal, medalSmall);
    } else if (appearance.faceStyle !== 'boss') {
      const pendant = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.044, 0.014), goldMat);
      pendant.position.set(0, 1.41, 0.178);
      group.add(pendant);
    }
  }

  // Realistic Anatomical Articulated Arms (Shoulder Cap + Sleeve Cuff + Bicep + Forearm + Wrist + Sculpted Hand & Thumb)
  const makeArm = (xOffset: number, side: -1 | 1) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xOffset, 1.48, 0);

    const shoulderCap = new THREE.Mesh(
      new THREE.SphereGeometry(isGirl ? 0.068 : 0.082, 12, 10),
      topMat
    );
    armPivot.add(shoulderCap);

    if (hasShortSleeves) {
      // T-shirt / uniform short sleeve covering top half of bicep + sculpted bare arm below
      const sleeve = new THREE.Mesh(
        new THREE.CylinderGeometry(isGirl ? 0.064 : 0.078, isGirl ? 0.062 : 0.074, 0.15, 12),
        topMat
      );
      sleeve.position.y = -0.065;
      sleeve.castShadow = true;
      armPivot.add(sleeve);
    }

    const upperArm = new THREE.Mesh(
      isGirl ? geoCache.upperArmFemale : geoCache.upperArmMale,
      hasShortSleeves ? skinMat : topMat
    );
    upperArm.castShadow = true;
    armPivot.add(upperArm);

    const forearm = new THREE.Mesh(
      isGirl ? geoCache.forearmFemale : geoCache.forearmMale,
      hasShortSleeves ? skinMat : topMat
    );
    forearm.position.y = -0.275;
    forearm.castShadow = true;
    armPivot.add(forearm);

    // Sculpted Palm + Thumb + Finger silhouette
    const handGroup = new THREE.Group();
    handGroup.position.y = -0.56;
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.082, 0.068), skinMat);
    const fingers = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.045, 4, 8), skinMat);
    fingers.position.set(0, -0.052, 0.008);
    fingers.scale.set(1.0, 1.0, 1.25);
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.036, 4, 6), skinMat);
    thumb.position.set(-side * 0.026, -0.01, 0.034);
    thumb.rotation.x = 0.35;
    handGroup.add(palm, fingers, thumb);
    armPivot.add(handGroup);

    // Beaded bracelets for Market Vendor NPC
    if (role === 'market_vendor' && side === 1) {
      for (let b = 0; b < 3; b++) {
        const bead = new THREE.Mesh(
          new THREE.TorusGeometry(0.042, 0.008, 6, 14),
          new THREE.MeshStandardMaterial({
            color: b === 0 ? '#ef4444' : b === 1 ? '#facc15' : '#22c55e',
            roughness: 0.4,
          })
        );
        bead.rotation.x = Math.PI / 2;
        bead.position.y = -0.51 + b * 0.018;
        armPivot.add(bead);
      }
    }

    // Gleaming Luxury Gold Wristwatch (Bra T) + Gold Signet Ring
    if (appearance.hasGoldWatch && side === -1) {
      const watchGold = new THREE.MeshPhysicalMaterial({
        color: '#facc15',
        metalness: 0.98,
        roughness: 0.12,
        clearcoat: 0.6,
        anisotropy: 0.7,
      });
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.012, 8, 20), watchGold);
      strap.rotation.x = Math.PI / 2;
      strap.position.y = -0.49;
      const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.018, 16), watchGold);
      bezel.rotation.z = Math.PI / 2;
      bezel.position.set(-0.056, -0.49, 0.012);
      const dial = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 0.02, 16),
        new THREE.MeshPhysicalMaterial({ color: '#fef9c3', metalness: 0.5, roughness: 0.08, clearcoat: 1 })
      );
      dial.rotation.z = Math.PI / 2;
      dial.position.set(-0.057, -0.49, 0.012);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.012, 8), watchGold);
      crown.position.set(-0.06, -0.49, 0.042);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0035, 6, 12), watchGold);
      ring.position.set(0, -0.59, 0.022);
      armPivot.add(strap, bezel, dial, crown, ring);
    } else if (appearance.faceStyle === 'glam' && side === -1) {
      const bangleGold = new THREE.MeshPhysicalMaterial({
        color: '#fde047',
        metalness: 0.96,
        roughness: 0.12,
        clearcoat: 0.55,
      });
      const bangle1 = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.006, 6, 16), bangleGold);
      bangle1.rotation.x = Math.PI / 2;
      bangle1.position.y = -0.49;
      const bangle2 = bangle1.clone();
      bangle2.position.y = -0.51;
      armPivot.add(bangle1, bangle2);
    }

    // Tracksuit gold sleeve stripe for Legend
    if (appearance.faceStyle === 'youth' && appearance.outfit === 'jozi_tracksuit') {
      const sleeveStripeMat = new THREE.MeshStandardMaterial({
        color: appearance.accentColor || '#eab308',
        roughness: 0.38,
        metalness: 0.25,
      });
      const ss = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.5, 0.016), sleeveStripeMat);
      ss.position.set(side * 0.066, -0.25, 0);
      armPivot.add(ss);
    }

    return armPivot;
  };

  const shoulderX = isGirl ? 0.225 : 0.285;
  const leftArm = makeArm(-shoulderX, -1);
  const rightArm = makeArm(shoulderX, 1);
  group.add(leftArm, rightArm);

  // Realistic Sculpted Head & Expressive Face
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.62, 0);

  const neck = new THREE.Mesh(geoCache.neckGeo, skinMat);
  neck.position.y = -0.02;
  headGroup.add(neck);

  const head = new THREE.Mesh(geoCache.headGeo, skinMat);
  head.position.y = 0.175;
  head.scale.set(0.88, 1.08, 0.96);
  head.castShadow = true;
  headGroup.add(head);

  // Contoured Jawline, Cheekbones & Chin
  const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.106, 0.068, 0.095, 14), skinMat);
  jaw.position.set(0, 0.072, 0.042);
  jaw.scale.set(0.95, 1, 0.92);
  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), skinMat);
  chin.position.set(0, 0.036, 0.095);
  chin.scale.set(1.05, 0.8, 0.85);
  headGroup.add(jaw, chin);

  // 3D Ears (+ Bold Gold Hoop Earrings for Naledi / Spaza Mama)
  const earGeo = new THREE.SphereGeometry(0.034, 8, 8);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.scale.set(0.45, 1.15, 0.72);
    ear.position.set(side * 0.148, 0.17, -0.01);
    headGroup.add(ear);
    if (role === 'spaza_mama' || isGirl) {
      const hoopRadius = appearance.faceStyle === 'glam' ? 0.03 : 0.022;
      const hoopTube = appearance.faceStyle === 'glam' ? 0.0065 : 0.004;
      const hoop = new THREE.Mesh(
        new THREE.TorusGeometry(hoopRadius, hoopTube, 8, 16),
        new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.96, roughness: 0.12 })
      );
      hoop.rotation.y = Math.PI / 2;
      hoop.position.set(side * 0.158, 0.122, -0.005);
      headGroup.add(hoop);
    }
  }

  // Sculpted Cheekbone Highlights (for realistic face depth)
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), skinMat);
    cheek.scale.set(1.12, 0.65, 0.78);
    cheek.position.set(side * 0.082, 0.145, 0.114);
    headGroup.add(cheek);
  }

  // Sculpted Nose Bridge + Nose Tip + Subtle Nostrils
  const noseBridge = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.062, 0.04), skinMat);
  noseBridge.rotation.x = -0.22;
  noseBridge.position.set(0, 0.166, 0.156);
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), skinMat);
  noseTip.scale.set(appearance.faceStyle === 'boss' ? 1.38 : 1.22, 0.85, 0.95);
  noseTip.position.set(0, 0.14, 0.172);
  const nostrilMat = new THREE.MeshStandardMaterial({ color: '#271108', roughness: 0.9 });
  for (const nx of [-0.013, 0.013]) {
    const nost = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 6), nostrilMat);
    nost.position.set(nx, 0.132, 0.174);
    headGroup.add(nost);
  }
  headGroup.add(noseBridge, noseTip);

  // Almond Eyes with Upper Eyelids, Eyelashes, Sclera, Warm Iris, Pupil & Catchlight
  const scleraMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.22 });
  const irisMat = new THREE.MeshStandardMaterial({ color: '#3b1c0a', roughness: 0.18 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: '#09090b', roughness: 0.12 });
  const glintMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const lashMat = new THREE.MeshStandardMaterial({ color: '#09090b', roughness: 0.4 });
  for (const ex of [-0.052, 0.052]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), scleraMat);
    eye.scale.set(1.15, 0.76, 0.75);
    eye.position.set(ex, 0.198, 0.142);
    const eyelid = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.012, 0.024), skinMat);
    eyelid.position.set(ex, 0.214, 0.146);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.013, 10, 8), irisMat);
    iris.position.set(ex, 0.198, 0.154);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 8), pupilMat);
    pupil.position.set(ex, 0.198, 0.16);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.003, 6, 6), glintMat);
    glint.position.set(ex + 0.004, 0.203, 0.164);
    const brow = new THREE.Mesh(
      new THREE.BoxGeometry(0.054, appearance.faceStyle === 'boss' ? 0.016 : 0.011, 0.02),
      hairMat
    );
    brow.position.set(ex, appearance.faceStyle === 'boss' ? 0.228 : 0.233, 0.149);
    brow.rotation.z =
      appearance.faceStyle === 'boss' ? (ex < 0 ? -0.09 : 0.09) : ex < 0 ? 0.06 : -0.06;
    headGroup.add(eye, eyelid, iris, pupil, glint, brow);
    if (appearance.faceStyle === 'glam') {
      const lash = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.007, 0.014), lashMat);
      lash.position.set(ex, 0.211, 0.157);
      lash.rotation.z = ex < 0 ? 0.08 : -0.08;
      headGroup.add(lash);
    }
  }

  // Sculpted Upper & Lower Lips (satin gloss clearcoat for glam style)
  const lipMat = new THREE.MeshPhysicalMaterial({
    color: appearance.faceStyle === 'glam' ? '#7c3430' : isGirl ? '#7f1d1d' : '#4a211d',
    roughness: appearance.faceStyle === 'glam' ? 0.28 : 0.45,
    clearcoat: appearance.faceStyle === 'glam' ? 0.42 : 0.05,
    clearcoatRoughness: 0.25,
  });
  const upperLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.042, 4, 8), lipMat);
  upperLip.rotation.z = Math.PI / 2;
  upperLip.position.set(0, 0.108, 0.152);
  const lowerLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.038, 4, 8), lipMat);
  lowerLip.rotation.z = Math.PI / 2;
  lowerLip.position.set(0, 0.094, 0.15);
  headGroup.add(upperLip, lowerLip);

  // Full Sculpted Salt-and-Pepper Beard, Mustache & Sideburns (Bra T)
  if (appearance.hasBeard) {
    const beardMat = new THREE.MeshStandardMaterial({
      color: appearance.beardColor || '#262320',
      roughness: 0.9,
      bumpMap: textures?.hairBump ?? null,
      bumpScale: 0.018,
    });
    const saltMat = new THREE.MeshStandardMaterial({
      color: '#9ca3af',
      roughness: 0.9,
      bumpMap: textures?.hairBump ?? null,
      bumpScale: 0.014,
    });
    const chinBeard = new THREE.Mesh(new THREE.SphereGeometry(0.098, 14, 10), beardMat);
    chinBeard.scale.set(1.18, 0.85, 0.88);
    chinBeard.position.set(0, 0.045, 0.078);
    const mustache = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.076, 4, 8), beardMat);
    mustache.rotation.z = Math.PI / 2;
    mustache.position.set(0, 0.121, 0.155);
    const silverTip = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), saltMat);
    silverTip.scale.set(1.35, 0.68, 0.62);
    silverTip.position.set(0, 0.018, 0.118);
    for (const sx of [-0.116, 0.116]) {
      const sideburn = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.115, 0.068), beardMat);
      sideburn.position.set(sx, 0.115, 0.056);
      sideburn.rotation.y = sx < 0 ? 0.35 : -0.35;
      headGroup.add(sideburn);
    }
    headGroup.add(chinBeard, mustache, silverTip);
  }

  // Hairstyle / Headwear (including NPC Role Headgear!)
  if (role === 'spaza_mama') {
    // Traditional African Printed Headwrap (Doek)
    const doekMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.72 });
    const doekAccent = new THREE.MeshStandardMaterial({ color: '#0f766e', roughness: 0.72 });
    const wrapBase = new THREE.Mesh(new THREE.SphereGeometry(0.185, 16, 12), doekMat);
    wrapBase.position.set(0, 0.24, -0.01);
    wrapBase.scale.set(1.02, 0.92, 1.05);
    const wrapBand = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.042, 8, 18), doekAccent);
    wrapBand.rotation.x = Math.PI / 2.2;
    wrapBand.position.set(0, 0.27, 0.01);
    const wrapKnot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), doekMat);
    wrapKnot.position.set(0, 0.34, 0.08);
    headGroup.add(wrapBase, wrapBand, wrapKnot);
  } else if (role === 'saps_police') {
    const capNavy = new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.5 });
    const capPeak = new THREE.MeshStandardMaterial({ color: '#09090b', roughness: 0.2, metalness: 0.3 });
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.165, 0.11, 16), capNavy);
    crown.position.y = 0.3;
    const peak = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.025, 14, 1, false, -0.9, 1.8), capPeak);
    peak.position.set(0, 0.245, 0.06);
    const crest = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.018, 10),
      new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.9, roughness: 0.18 })
    );
    crest.rotation.x = Math.PI / 2;
    crest.position.set(0, 0.31, 0.18);
    headGroup.add(crown, peak, crest);
  } else if (role === 'taxi_marshal') {
    const capMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.6 });
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.175, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      capMat
    );
    dome.position.y = 0.235;
    const peak = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.024, 0.17), capMat);
    peak.position.set(0, 0.235, 0.15);
    const taxiBadge = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.036, 0.015),
      new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.4 })
    );
    taxiBadge.position.set(0, 0.285, 0.168);
    // Sunglasses resting on cap brim
    const brimShades = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.04, 0.04),
      new THREE.MeshPhysicalMaterial({ color: '#09090b', roughness: 0.1, clearcoat: 1 })
    );
    brimShades.position.set(0, 0.255, 0.175);
    headGroup.add(dome, peak, taxiBadge, brimShades);
  } else if (appearance.hairstyle === 'fade' || role === 'school_kid') {
    // Sculpted Textured High-Top Curly Taper Fade (matches reference screenshot!)
    const fadeSides = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.152, 0.09, 16), hairMat);
    fadeSides.position.set(0, 0.285, -0.01);
    const curlTop = new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.156, 0.075, 16), hairMat);
    curlTop.position.set(0, 0.345, -0.005);
    curlTop.scale.set(0.95, 1, 1.05);
    headGroup.add(fadeSides, curlTop);
  } else if (appearance.hairstyle === 'afro') {
    const afro = new THREE.Mesh(new THREE.SphereGeometry(0.215, 16, 14), hairMat);
    afro.position.set(0, 0.25, -0.02);
    headGroup.add(afro);
  } else if (appearance.hairstyle === 'braids' || appearance.hairstyle === 'locs') {
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.168, 16, 12), hairMat);
    crown.position.set(0, 0.215, -0.02);
    headGroup.add(crown);
    if (appearance.longBraids) {
      // Lush glossy waist-length box braids draping over back & shoulders with gold hair cuffs (Naledi)
      const glossyHairMat = new THREE.MeshPhysicalMaterial({
        color: appearance.hairColor || '#111827',
        roughness: 0.42,
        clearcoat: 0.28,
        clearcoatRoughness: 0.35,
        bumpMap: textures?.hairBump ?? null,
        bumpScale: 0.018,
      });
      const cuffMat = new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.94, roughness: 0.16 });
      const count = 14;
      for (let i = 0; i < count; i++) {
        const angle = (i / (count - 1) - 0.5) * 2.55;
        const len = 0.44 + (i % 3) * 0.045;
        const braid = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, len, 4, 8), glossyHairMat);
        const bx = Math.sin(angle) * 0.148;
        const bz = -Math.cos(angle) * 0.125;
        braid.position.set(bx, 0.04 - len * 0.14, bz);
        braid.rotation.x = angle > 0.8 || angle < -0.8 ? -0.14 : 0.18;
        braid.rotation.z = Math.sin(angle) * 0.12;
        headGroup.add(braid);
        if (i % 3 === 1) {
          const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.022, 8), cuffMat);
          cuff.position.set(bx * 1.04, -0.05, bz);
          headGroup.add(cuff);
        }
      }
      // Side face-framing front braid strands
      for (const side of [-1, 1]) {
        const frontBraid = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.48, 4, 8), glossyHairMat);
        frontBraid.position.set(side * 0.142, 0.02, 0.088);
        frontBraid.rotation.x = 0.08;
        headGroup.add(frontBraid);
      }
    } else {
      const count = appearance.hairstyle === 'locs' ? 8 : 6;
      for (let i = 0; i < count; i++) {
        const angle = (i / (count - 1) - 0.5) * 1.95;
        const loc = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.22, 4, 6), hairMat);
        loc.position.set(Math.sin(angle) * 0.145, 0.135, -Math.cos(angle) * 0.145);
        loc.rotation.x = 0.2;
        headGroup.add(loc);
      }
    }
  } else if (appearance.hairstyle === 'bucket_hat' || role === 'market_vendor') {
    const hatColor = appearance.hatColor || (role === 'market_vendor' ? '#eab308' : '#f59e0b');
    const hatMat = new THREE.MeshStandardMaterial({
      color: hatColor,
      roughness: 0.78,
      normalMap: textures?.fabricNormal ?? null,
      normalScale: new THREE.Vector2(0.35, 0.35),
    });
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.184, 0.125, 20), hatMat);
    crown.position.y = 0.302;
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.186, 0.188, 0.018, 20),
      new THREE.MeshStandardMaterial({ color: appearance.accentColor || '#1e293b', roughness: 0.6 })
    );
    band.position.y = 0.252;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.182, 0.292, 0.032, 22), hatMat);
    brim.position.y = 0.236;
    headGroup.add(crown, band, brim);
  } else if (role === 'gogo' || appearance.hairstyle === 'headwrap') {
    const primaryHex = appearance.headwrapColor || '#b45309';
    const doekMat = new THREE.MeshStandardMaterial({ color: primaryHex, roughness: 0.72 });
    const doekAccent = new THREE.MeshStandardMaterial({ color: appearance.topColor || '#0f766e', roughness: 0.7 });
    const wrapBase = new THREE.Mesh(new THREE.SphereGeometry(0.184, 16, 12), doekMat);
    wrapBase.position.set(0, 0.24, -0.01);
    wrapBase.scale.set(1.03, 0.9, 1.05);
    const wrapBand = new THREE.Mesh(new THREE.TorusGeometry(0.158, 0.038, 8, 18), doekAccent);
    wrapBand.rotation.x = Math.PI / 2.2;
    wrapBand.position.set(0, 0.275, 0.01);
    const wrapFold = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), doekMat);
    wrapFold.position.set(0.06, 0.33, 0.06);
    headGroup.add(wrapBase, wrapBand, wrapFold);
  } else if (appearance.hairstyle === 'short') {
    const shortCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.158, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat
    );
    shortCap.position.set(0, 0.232, -0.01);
    shortCap.scale.set(0.98, 0.92, 1.04);
    headGroup.add(shortCap);
  } else if (appearance.hairstyle === 'bald') {
    // Clean natural bald scalp — subtly smooth highlight
    skinMat.roughness = Math.min(skinMat.roughness, 0.4);
  } else if (appearance.hairstyle === 'cap') {
    const capColor = appearance.hatColor || appearance.topColor || '#111827';
    const capMat = new THREE.MeshStandardMaterial({
      color: capColor,
      roughness: 0.65,
      normalMap: textures?.fabricNormal ?? null,
      normalScale: new THREE.Vector2(0.3, 0.3),
    });
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.175, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      capMat
    );
    dome.position.y = 0.235;
    const peak = new THREE.Mesh(new THREE.BoxGeometry(0.205, 0.024, 0.19), capMat);
    peak.position.set(0, 0.232, 0.165);
    peak.rotation.x = 0.08;
    headGroup.add(dome, peak);
    if (appearance.faceStyle === 'boss') {
      const crest = new THREE.Mesh(
        new THREE.CylinderGeometry(0.026, 0.026, 0.014, 12),
        new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.92, roughness: 0.18 })
      );
      crest.rotation.x = Math.PI / 2;
      crest.position.set(0, 0.295, 0.165);
      headGroup.add(crest);
    }
  }

  // Sunglasses
  if (appearance.hasSunglasses && role !== 'taxi_marshal') {
    const shadesMat = new THREE.MeshPhysicalMaterial({
      color: '#09090b',
      metalness: 0.6,
      roughness: 0.1,
      clearcoat: 1,
    });
    const shades = new THREE.Mesh(new THREE.BoxGeometry(0.245, 0.05, 0.045), shadesMat);
    shades.position.set(0, 0.198, 0.15);
    headGroup.add(shades);
  }

  // Distinct at-a-glance NPC Role Silhouettes (accessories & headgear)
  if (role === 'worker') {
    const vestMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.5 });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      emissive: '#94a3b8',
      emissiveIntensity: 0.22,
      roughness: 0.3,
      metalness: 0.55,
    });
    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.26), vestMat);
    vest.position.set(0, 1.13, 0);
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.04, 0.27), stripeMat);
    s1.position.set(0, 1.04, 0);
    const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.04, 0.27), stripeMat);
    s2.position.set(0, 1.22, 0);
    // Construction Hard Hat
    const hardHatMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.32, metalness: 0.12 });
    const hhDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.185, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      hardHatMat
    );
    hhDome.position.set(0, 0.25, 0);
    const hhBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.215, 0.02, 16), hardHatMat);
    hhBrim.position.set(0, 0.235, 0.02);
    const hhRidge = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.04, 0.3), hardHatMat);
    hhRidge.position.set(0, 0.39, 0);
    headGroup.add(hhDome, hhBrim, hhRidge);
    group.add(vest, s1, s2);
  } else if (role === 'gogo') {
    // Warm draped knitted shoulder shawl
    const shawlMat = new THREE.MeshStandardMaterial({ color: '#9d174d', roughness: 0.88 });
    const shawlTrimMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.78 });
    const shawl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.31, 0.28, 12), shawlMat);
    shawl.position.set(0, 1.27, 0);
    shawl.scale.set(1.06, 1, 0.78);
    const trim = new THREE.Mesh(new THREE.CylinderGeometry(0.305, 0.315, 0.035, 12), shawlTrimMat);
    trim.position.set(0, 1.14, 0);
    trim.scale.set(1.06, 1, 0.78);
    group.add(shawl, trim);
  } else if (role === 'market_vendor') {
    // Bright market vendor apron
    const apronMat = new THREE.MeshStandardMaterial({ color: '#fef08a', roughness: 0.76 });
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.56, 0.04), apronMat);
    apron.position.set(0, 0.94, 0.17);
    const pocket = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.12, 0.025),
      new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.76 })
    );
    pocket.position.set(0, 0.88, 0.195);
    group.add(apron, pocket);
  } else if (role === 'saps_police') {
    // Reflective chest sash + shoulder radio
    const sashMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.35, metalness: 0.3 });
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.26), new THREE.MeshStandardMaterial({ color: '#09090b', roughness: 0.4 }));
    belt.position.set(0, 0.92, 0);
    const sash = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.48, 0.26), sashMat);
    sash.position.set(0, 1.15, 0.01);
    sash.rotation.z = 0.52;
    const radio = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.14, 0.055), new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.4 }));
    radio.position.set(-0.2, 1.32, 0.06);
    group.add(belt, sash, radio);
  } else if (role === 'taxi_marshal') {
    // High-vis diagonal marshal sash
    const sashMat = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.45 });
    const sash = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.5, 0.265), sashMat);
    sash.position.set(0, 1.16, 0.01);
    sash.rotation.z = -0.5;
    group.add(sash);
  } else if (role === 'church_elder' && !isGirl && appearance.hairstyle === 'bald') {
    // Classic brimmed elder fedora + gold lapel pin
    const fedoraMat = new THREE.MeshStandardMaterial({ color: '#292524', roughness: 0.65 });
    const fBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.26, 0.022, 18), fedoraMat);
    fBrim.position.set(0, 0.25, 0);
    const fCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.165, 0.12, 16), fedoraMat);
    fCrown.position.set(0, 0.31, 0);
    const fBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.167, 0.169, 0.025, 16),
      new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.4 })
    );
    fBand.position.set(0, 0.27, 0);
    headGroup.add(fBrim, fCrown, fBand);
  }

  // Authentic Daily-Life Props (Shopping Bag, Smartphone, Walking Stick, Backpack)
  if (appearance.prop === 'shopping_bag') {
    const bagColors = ['#16a34a', '#dc2626', '#2563eb', '#f59e0b', '#9333ea'];
    const hashIdx = (appearance.topColor.charCodeAt(1) + appearance.pantsColor.charCodeAt(2)) % bagColors.length;
    const bagMat = new THREE.MeshStandardMaterial({ color: bagColors[hashIdx], roughness: 0.55 });
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.3, 0.26), bagMat);
    bag.position.set(0, -0.66, 0.04);
    const handle = new THREE.Mesh(
      new THREE.TorusGeometry(0.065, 0.012, 6, 12, Math.PI),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.6 })
    );
    handle.position.set(0, -0.5, 0.04);
    leftArm.add(bag, handle);
  } else if (appearance.prop === 'phone') {
    const phoneBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.145, 0.016),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.2, metalness: 0.7 })
    );
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.068, 0.125),
      new THREE.MeshBasicMaterial({ color: '#7dd3fc' })
    );
    screen.position.set(0, 0, -0.009);
    screen.rotation.y = Math.PI;
    phoneBody.position.set(0, -0.56, 0.12);
    phoneBody.rotation.x = -0.7;
    phoneBody.add(screen);
    rightArm.add(phoneBody);
  } else if (appearance.prop === 'walking_stick') {
    const caneMat = new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.65 });
    const cane = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.014, 0.88, 8), caneMat);
    cane.position.set(0, -0.76, 0.12);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.016, 6, 12, Math.PI), caneMat);
    handle.position.set(0, -0.32, 0.12);
    handle.rotation.y = Math.PI / 2;
    rightArm.add(cane, handle);
  } else if (appearance.prop === 'backpack' && role !== 'school_kid') {
    const packMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.8 });
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.36, 0.14), packMat);
    pack.position.set(0, 1.15, -0.18);
    group.add(pack);
  }

  // Attachment 1: Red Backpack Baby Carrier with Sun Canopy + Sitting Baby (hidden until carrying a child)
  const babyCarrierGroup = new THREE.Group();
  babyCarrierGroup.position.set(0, 1.12, -0.22);
  babyCarrierGroup.visible = false;
  const packRedMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.65 });
  const packTrimMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.72 });
  const carrierBack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.18), packRedMat);
  const carrierSeat = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.24), packTrimMat);
  carrierSeat.position.set(0, -0.16, -0.05);
  const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.38, 0.24), packRedMat);
  strapL.position.set(-0.13, 0.04, 0.15);
  const strapR = strapL.clone();
  strapR.position.x = 0.13;
  const canopyArc = new THREE.Mesh(
    new THREE.TorusGeometry(0.16, 0.016, 6, 12, Math.PI),
    packTrimMat
  );
  canopyArc.position.set(0, 0.34, -0.04);
  const canopyHood = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.04, 0.22),
    packTrimMat
  );
  canopyHood.position.set(0, 0.45, -0.05);
  const carriedSkinMat = new THREE.MeshStandardMaterial({ color: '#6B3E26', roughness: 0.55 });
  const carriedRomperMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.78 });
  const babyTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.22, 12), carriedRomperMat);
  babyTorso.position.set(0, 0.04, -0.06);
  const babyHead = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12), carriedSkinMat);
  babyHead.position.set(0, 0.22, -0.05);
  const babyHair = new THREE.Mesh(
    new THREE.SphereGeometry(0.108, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.9 })
  );
  babyHair.position.set(0, 0.23, -0.055);
  const babyLegL = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.16, 8), carriedRomperMat);
  babyLegL.position.set(-0.075, -0.14, 0.02);
  babyLegL.rotation.x = 0.6;
  const babyLegR = babyLegL.clone();
  babyLegR.position.x = 0.075;
  babyCarrierGroup.add(
    carrierBack,
    carrierSeat,
    strapL,
    strapR,
    canopyArc,
    canopyHood,
    babyTorso,
    babyHead,
    babyHair,
    babyLegL,
    babyLegR
  );
  group.add(babyCarrierGroup);

  // Attachment 2: Velvet Engagement Ring Box held on Right Hand (hidden unless kneeling to propose)
  const ringBoxGroup = new THREE.Group();
  ringBoxGroup.position.set(0, -0.58, 0.1);
  ringBoxGroup.visible = false;
  const boxBottom = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.055, 0.1),
    new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.65 })
  );
  const boxLid = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.055, 0.02),
    new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.65 })
  );
  boxLid.position.set(0, 0.045, -0.045);
  boxLid.rotation.x = -0.35;
  const ringBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.024, 0.006, 8, 16),
    new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.92, roughness: 0.16 })
  );
  ringBand.position.set(0, 0.04, 0.005);
  const diamond = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.016, 0),
    new THREE.MeshStandardMaterial({
      color: '#e0f2fe',
      emissive: '#bae6fd',
      emissiveIntensity: 1.4,
      metalness: 0.4,
      roughness: 0.08,
    })
  );
  diamond.position.set(0, 0.068, 0.005);
  ringBoxGroup.add(boxBottom, boxLid, ringBand, diamond);
  rightArm.add(ringBoxGroup);

  group.add(headGroup);
  const baseScale = {
    x: heightScale * buildScale,
    y: heightScale,
    z: heightScale * buildScale,
  };
  group.scale.set(baseScale.x, baseScale.y, baseScale.z);

  return {
    group,
    shadowPlane,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    headGroup,
    jacketHem,
    babyCarrierGroup,
    ringBoxGroup,
    baseScale,
    flashMats: [skinMat, topMat, pantsMat],
  };
}

export function buildFamilyChildRig(opts: {
  name: string;
  ageGroup: 'baby' | 'toddler' | 'kid';
  gender: 'boy' | 'girl';
  skinTone: string;
  outfitColor: string;
  contactShadowTex: THREE.Texture;
}): FamilyChildRig {
  const group = new THREE.Group();
  const scale = opts.ageGroup === 'baby' ? 0.56 : opts.ageGroup === 'toddler' ? 0.7 : 0.86;

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.85, 0.85),
    new THREE.MeshBasicMaterial({
      map: opts.contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  group.add(shadowPlane);

  const skinMat = new THREE.MeshStandardMaterial({ color: opts.skinTone, roughness: 0.55 });
  const outfitMat = new THREE.MeshStandardMaterial({ color: opts.outfitColor, roughness: 0.75 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 });
  const hairMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.88 });

  const makeLimb = (x: number, y: number, r: number, len: number, mat: THREE.Material) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), mat);
    mesh.position.y = -len * 0.55;
    mesh.castShadow = true;
    pivot.add(mesh);
    return pivot;
  };

  const leftLeg = makeLimb(-0.09, 0.52, 0.055, 0.34, outfitMat);
  const rightLeg = makeLimb(0.09, 0.52, 0.055, 0.34, outfitMat);
  const shoeL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.16), shoeMat);
  shoeL.position.set(0, -0.44, 0.03);
  const shoeR = shoeL.clone();
  leftLeg.add(shoeL);
  rightLeg.add(shoeR);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.155, 0.46, 14), outfitMat);
  torso.position.y = 0.76;
  torso.castShadow = true;

  const leftArm = makeLimb(-0.185, 0.96, 0.044, 0.28, skinMat);
  const rightArm = makeLimb(0.185, 0.96, 0.044, 0.28, skinMat);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.12, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 18, 16), skinMat);
  head.castShadow = true;
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.174, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hairCap.position.y = 0.015;
  headGroup.add(head, hairCap);

  if (opts.gender === 'girl') {
    for (const px of [-0.14, 0.14]) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), hairMat);
      puff.position.set(px, 0.13, -0.02);
      headGroup.add(puff);
    }
  }

  const eyeMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });
  for (const ex of [-0.055, 0.055]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), eyeMat);
    eye.position.set(ex, 0.015, 0.156);
    headGroup.add(eye);
  }

  // Cute round yellow glasses on baby Amara or toddlers occasionally
  if (opts.ageGroup === 'baby') {
    const glassMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.35 });
    for (const gx of [-0.055, 0.055]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.008, 6, 12), glassMat);
      rim.position.set(gx, 0.015, 0.168);
      headGroup.add(rim);
    }
  }

  // Floating Mood/Status Canvas Sprite above child (diaper alert, heart, music, play!)
  const moodCanvas = document.createElement('canvas');
  moodCanvas.width = 128;
  moodCanvas.height = 64;
  const moodTex = new THREE.CanvasTexture(moodCanvas);
  moodTex.colorSpace = THREE.SRGBColorSpace;
  const moodSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: moodTex, transparent: true, depthWrite: false })
  );
  moodSprite.position.set(0, 1.56, 0);
  moodSprite.scale.set(0.95, 0.48, 1);

  group.add(leftLeg, rightLeg, torso, leftArm, rightArm, headGroup, moodSprite);
  group.scale.setScalar(scale);

  return {
    group,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    headGroup,
    moodSprite,
    moodCanvas,
    moodTex,
  };
}

export interface VehicleRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Mesh[];
  frontSteerPivots: THREE.Group[];
  headlights: THREE.Mesh[];
  headLightMat: THREE.MeshStandardMaterial;
  brakeLightMat: THREE.MeshStandardMaterial;
  reverseLightMat: THREE.MeshStandardMaterial;
  leftTurnMat: THREE.MeshStandardMaterial;
  rightTurnMat: THREE.MeshStandardMaterial;
  rimMat?: THREE.MeshStandardMaterial;
  wipers: THREE.Group[];
  leftDoorPivot: THREE.Group;
  rightDoorPivot: THREE.Group;
  steeringWheel: THREE.Group;
  gearKnob?: THREE.Group;
  dentPanel?: THREE.Mesh;
  headlightBeams?: THREE.Group;
  sirenRedMat?: THREE.MeshStandardMaterial;
  sirenBlueMat?: THREE.MeshStandardMaterial;
  driverSeatOffset: [number, number, number];
}

let _headlightBeamGeo: THREE.BufferGeometry | null = null;
let _headlightBeamMat: THREE.MeshBasicMaterial | null = null;

function getSharedHeadlightBeamGeo(): THREE.BufferGeometry {
  if (_headlightBeamGeo) return _headlightBeamGeo;
  const g = new THREE.BufferGeometry();
  // Low-cost transparent forward-projecting light triangle (flat ground plane cone)
  const verts = new Float32Array([
    0, 0, 0,
    -1.65, -0.45, 11.5,
    1.65, -0.45, 11.5,
  ]);
  g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  g.computeVertexNormals();
  _headlightBeamGeo = g;
  return g;
}

function getSharedHeadlightBeamMat(): THREE.MeshBasicMaterial {
  if (_headlightBeamMat) return _headlightBeamMat;
  _headlightBeamMat = new THREE.MeshBasicMaterial({
    color: '#fff4cc',
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  return _headlightBeamMat;
}

function createExtrudedSideShape(
  profilePoints: Array<[number, number]>,
  rearAxleZ: number,
  frontAxleZ: number,
  archR: number,
  sillY: number
): THREE.Shape {
  const shape = new THREE.Shape();
  const startZ = profilePoints[0][0];
  shape.moveTo(startZ, sillY);
  shape.lineTo(rearAxleZ - archR, sillY);
  shape.absarc(rearAxleZ, archR - 0.11, archR, Math.PI, 0, true);
  shape.lineTo(frontAxleZ - archR, sillY);
  shape.absarc(frontAxleZ, archR - 0.11, archR, Math.PI, 0, true);
  for (let i = 1; i < profilePoints.length; i++) {
    shape.lineTo(profilePoints[i][0], profilePoints[i][1]);
  }
  shape.closePath();
  return shape;
}

function extrudeCarBody(
  shape: THREE.Shape,
  totalWidth: number,
  bevelThickness: number,
  bevelSize: number
): THREE.ExtrudeGeometry {
  const depth = Math.max(0.1, totalWidth - bevelThickness * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.translate(0, 0, -depth / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function buildVehicleGroup(
  vehicleDef: VehicleDef,
  colorHex: string,
  textures: WorldTextures,
  wheelStyle: WheelStyle = 'stock'
): VehicleRig {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const wheels: THREE.Mesh[] = [];
  const frontSteerPivots: THREE.Group[] = [];
  const headlights: THREE.Mesh[] = [];
  const wipers: THREE.Group[] = [];

  const isBike = vehicleDef.category === 'bike';
  const isBicycle = vehicleDef.id === 'bicycle';
  const isTractor = vehicleDef.category === 'tractor';
  const isBus = vehicleDef.category === 'bus';
  const isTruck = vehicleDef.category === 'truck';
  const isCoalTruck = vehicleDef.id === 'coal_truck';
  const isPolice = vehicleDef.category === 'police';
  const isEmergency = vehicleDef.category === 'emergency';
  const isFireTruck = vehicleDef.id === 'fire_truck';
  const isTaxi = vehicleDef.category === 'taxi';
  const isBakkie = vehicleDef.category === 'bakkie';
  const isGusheshe = vehicleDef.category === 'classic';
  const isSupercar = vehicleDef.category === 'supercar';
  const isSuv = vehicleDef.category === 'suv';
  const isGrandTourer = vehicleDef.category === 'gt';
  const isLuxury = vehicleDef.category === 'luxury';

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    metalness: isTaxi || isBus || isTractor ? 0.22 : isSupercar || isGrandTourer ? 0.56 : isLuxury ? 0.62 : 0.44,
    roughness: isTaxi || isBus || isTractor ? 0.28 : isLuxury ? 0.14 : 0.18,
    clearcoat: isTractor || isTruck ? 0.55 : 1.0,
    clearcoatRoughness: 0.045,
    envMapIntensity: isTaxi || isBus || isTractor ? 1.15 : 1.5,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: '#14171c',
    roughness: 0.68,
    metalness: 0.25,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: '#18181b',
    roughness: 0.38,
    metalness: 0.45,
  });

  const grilleMat = new THREE.MeshStandardMaterial({
    map: textures.grilleMesh,
    color: '#1e222a',
    roughness: 0.55,
    metalness: 0.45,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#0b1220',
    roughness: 0.04,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.65,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: isGusheshe ? '#facc15' : '#e2e8f0',
    metalness: 0.94,
    roughness: 0.14,
  });
  let sirenRedMat: THREE.MeshStandardMaterial | undefined;
  let sirenBlueMat: THREE.MeshStandardMaterial | undefined;

  const rimColor =
    wheelStyle === 'gold'
      ? '#eab308'
      : wheelStyle === 'sport'
        ? '#1e293b'
        : wheelStyle === 'offroad'
          ? '#475569'
          : isGusheshe
            ? '#facc15'
            : '#e2e8f0';
  const rimMat = new THREE.MeshStandardMaterial({
    color: rimColor,
    metalness: wheelStyle === 'offroad' ? 0.45 : 0.92,
    roughness: wheelStyle === 'offroad' ? 0.55 : 0.16,
  });

  const brightChromeMat = new THREE.MeshStandardMaterial({
    color: '#f1f5f9',
    metalness: 0.96,
    roughness: 0.1,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: '#141518',
    roughness: 0.88,
    metalness: 0.05,
  });

  const rotorMat = new THREE.MeshStandardMaterial({
    color: '#94a3b8',
    metalness: 0.88,
    roughness: 0.28,
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: isSupercar || isGusheshe || isGrandTourer || isPolice ? '#dc2626' : '#475569',
    metalness: 0.55,
    roughness: 0.35,
  });

  const headLightMat = new THREE.MeshStandardMaterial({
    color: '#fefce8',
    emissive: '#fef08a',
    emissiveIntensity: 0.35,
    roughness: 0.12,
    metalness: 0.2,
  });

  const drlMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#e0f2fe',
    emissiveIntensity: 0.9,
  });

  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: '#991b1b',
    emissive: '#ef4444',
    emissiveIntensity: 0.5,
  });

  const reverseLightMat = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    emissive: '#f8fafc',
    emissiveIntensity: 0.05,
  });

  const leftTurnMat = new THREE.MeshStandardMaterial({
    color: '#9a3412',
    emissive: '#f59e0b',
    emissiveIntensity: 0.08,
  });

  const rightTurnMat = new THREE.MeshStandardMaterial({
    color: '#9a3412',
    emissive: '#f59e0b',
    emissiveIntensity: 0.08,
  });

  const plateMat = new THREE.MeshStandardMaterial({
    map: textures.licensePlate,
    roughness: 0.35,
    metalness: 0.15,
  });

  // Dedicated 2-Wheeler Branch (Bicycle & Motorbike)
  if (isBike) {
    const bikeLen = isBicycle ? 1.85 : 2.15;
    const wRad = isBicycle ? 0.35 : 0.33;
    const fAxleZ = isBicycle ? 0.62 : 0.72;
    const rAxleZ = isBicycle ? -0.62 : -0.72;

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, bikeLen + 0.6),
      new THREE.MeshBasicMaterial({
        map: textures.contactShadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.58,
      })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.025;
    group.add(shadow);

    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(isBicycle ? 0.08 : 0.28, isBicycle ? 0.24 : 0.36, isBicycle ? 0.95 : 1.1),
      bodyMat
    );
    frame.position.set(0, wRad + 0.22, -0.04);
    frame.castShadow = true;
    bodyGroup.add(frame);

    if (!isBicycle) {
      const tank = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.56), bodyMat);
      tank.position.set(0, wRad + 0.44, 0.2);
      const engine = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.42), brightChromeMat);
      engine.position.set(0, wRad + 0.12, 0.02);
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.9, 10), brightChromeMat);
      exhaust.rotation.x = Math.PI / 2;
      exhaust.position.set(0.18, wRad + 0.02, -0.45);
      const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.42), bodyMat);
      fairing.position.set(0, wRad + 0.45, 0.56);
      fairing.rotation.x = -0.35;
      bodyGroup.add(tank, engine, exhaust, fairing);
    }

    const saddle = new THREE.Mesh(new THREE.BoxGeometry(isBicycle ? 0.18 : 0.28, 0.1, isBicycle ? 0.32 : 0.55), trimMat);
    saddle.position.set(0, wRad + (isBicycle ? 0.46 : 0.38), -0.24);
    bodyGroup.add(saddle);

    const bikeTireGeo = new THREE.CylinderGeometry(wRad, wRad, isBicycle ? 0.07 : 0.16, 20);
    bikeTireGeo.rotateZ(Math.PI / 2);
    const bikeRimGeo = new THREE.CylinderGeometry(wRad * 0.62, wRad * 0.62, isBicycle ? 0.08 : 0.17, 14);
    bikeRimGeo.rotateZ(Math.PI / 2);

    const frontPivot = new THREE.Group();
    frontPivot.position.set(0, wRad, fAxleZ);
    const frontWheel = new THREE.Mesh(bikeTireGeo, tireMat);
    frontWheel.castShadow = true;
    frontWheel.add(new THREE.Mesh(bikeRimGeo, brightChromeMat));
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.66, 8), brightChromeMat);
    fork.position.set(0, 0.32, -0.05);
    fork.rotation.x = 0.24;
    frontPivot.add(frontWheel, fork);
    group.add(frontPivot);
    frontSteerPivots.push(frontPivot);
    wheels.push(frontWheel);

    const rearWheel = new THREE.Mesh(bikeTireGeo, tireMat);
    rearWheel.position.set(0, wRad, rAxleZ);
    rearWheel.castShadow = true;
    rearWheel.add(new THREE.Mesh(bikeRimGeo, brightChromeMat));
    group.add(rearWheel);
    wheels.push(rearWheel);

    const steeringWheel = new THREE.Group();
    steeringWheel.position.set(0, wRad + 0.62, fAxleZ - 0.16);
    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.68, 8), brightChromeMat);
    handlebar.rotation.z = Math.PI / 2;
    steeringWheel.add(handlebar);
    bodyGroup.add(steeringWheel);

    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), headLightMat);
    lamp.position.set(0, wRad + 0.5, fAxleZ + 0.08);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.05), brakeLightMat);
    tail.position.set(0, wRad + 0.34, rAxleZ - 0.14);
    bodyGroup.add(lamp, tail);
    headlights.push(lamp);

    const bikeBeams = new THREE.Group();
    const bikeBeam = new THREE.Mesh(getSharedHeadlightBeamGeo(), getSharedHeadlightBeamMat());
    bikeBeam.position.set(0, wRad + 0.48, fAxleZ + 0.12);
    bikeBeam.scale.set(0.55, 0.75, 0.72);
    bikeBeams.add(bikeBeam);
    bikeBeams.visible = false;
    bodyGroup.add(bikeBeams);

    return {
      group,
      bodyGroup,
      wheels,
      frontSteerPivots,
      headlights,
      headLightMat,
      brakeLightMat,
      reverseLightMat,
      leftTurnMat,
      rightTurnMat,
      wipers,
      leftDoorPivot: new THREE.Group(),
      rightDoorPivot: new THREE.Group(),
      steeringWheel,
      headlightBeams: bikeBeams,
      driverSeatOffset: [0, wRad + 0.42, -0.22],
    };
  }

  const width = isBus
    ? 2.26
    : isTruck
      ? 2.28
      : isEmergency
        ? 2.22
        : isTractor
          ? 2.04
          : isTaxi
            ? 2.06
            : isBakkie
              ? 2.14
              : isSuv
                ? 2.08
                : isSupercar
                  ? 2.08
                  : isGrandTourer
                    ? 2.04
                    : isLuxury || isPolice
                      ? 2.02
                      : isGusheshe
                        ? 1.9
                        : 1.88;
  const length = isBus
    ? 7.2
    : isTruck
      ? 6.6
      : isEmergency
        ? 5.6
        : isTractor
          ? 3.9
          : isTaxi
            ? 4.92
            : isBakkie
              ? 5.06
              : isLuxury || isPolice
                ? 5.04
                : isSuv
                  ? 4.74
                  : isGrandTourer
                    ? 4.66
                    : isSupercar
                      ? 4.62
                      : isGusheshe
                        ? 4.44
                        : 4.18;
  const groundClear =
    isTractor
      ? 0.48
      : isTruck || isBakkie
        ? 0.45
        : isEmergency || isBus || isSuv
          ? 0.34
          : isSupercar || isGrandTourer
            ? 0.21
            : isLuxury || isPolice
              ? 0.25
              : 0.26;
  const wheelRadius =
    isTractor
      ? 0.56
      : isTruck || isBus
        ? 0.48
        : isBakkie || isEmergency
          ? 0.43
          : isSuv
            ? 0.41
            : isLuxury || isPolice
              ? 0.37
              : isSupercar || isGrandTourer
                ? 0.36
                : 0.35;
  const archR = wheelRadius + 0.11;
  const frontAxleZ = isBus || isTruck ? length / 2 - 1.15 : isTaxi ? length / 2 - 0.86 : length / 2 - 0.82;
  const rearAxleZ = isBus || isTruck ? -length / 2 + 1.25 : isTaxi ? -length / 2 + 0.92 : -length / 2 + 0.8;

  // Ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 0.9, length + 1.0),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.64,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  group.add(shadow);

  // Inner dark chassis spine & wheel-well liners (prevents hollow gaps behind wheels)
  const coreH = isTaxi || isBus || isTruck || isEmergency ? 0.68 : isBakkie || isSuv ? 0.56 : isSupercar || isGrandTourer ? 0.4 : 0.48;
  const innerCore = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.56, coreH, length - 0.42),
    trimMat
  );
  innerCore.position.y = groundClear + coreH / 2 + 0.02;
  bodyGroup.add(innerCore);

  // Underbody aero floor / rocker sill
  const rockerSill = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.08, 0.1, Math.max(0.8, frontAxleZ - rearAxleZ - archR * 1.9)),
    isSupercar || isGrandTourer ? carbonMat : trimMat
  );
  rockerSill.position.set(0, groundClear + 0.05, (frontAxleZ + rearAxleZ) / 2);
  bodyGroup.add(rockerSill);

  // Wheel-arch fender flare eyebrows over all 4 wheels
  const flareMat = isBakkie || isSuv || isTruck || isTractor ? trimMat : bodyMat;
  const flareTube = isBakkie || isSuv || isTruck ? 0.052 : 0.03;
  const flareGeo = new THREE.TorusGeometry(archR + 0.012, flareTube, 8, 16, Math.PI);
  flareGeo.rotateY(Math.PI / 2);
  for (const axZ of [frontAxleZ, rearAxleZ]) {
    for (const side of [-1, 1]) {
      const flare = new THREE.Mesh(flareGeo, flareMat);
      flare.position.set(side * (width / 2 - 0.01), wheelRadius, axZ);
      bodyGroup.add(flare);
    }
  }

  // Sculpted Side-Profile ExtrudeGeometry Hull + Greenhouse per Vehicle Class
  let wiperBaseY = groundClear + 0.7;
  let wiperBaseZ = 0.85;
  let wiperTiltX = -0.58;
  let driverSeatOffset: [number, number, number] = [-0.42, groundClear + 0.2, 0.05];
  let doorHingeZ = 0.72;
  let doorLen = 1.05;
  let doorH = 0.54;
  let doorY = groundClear + 0.36;
  let mirrorPos: [number, number, number] = [width / 2 + 0.09, groundClear + 0.76, 0.64];
  let headLightY = groundClear + 0.42;
  let headLightZ = length / 2 - 0.02;
  let tailLightY = groundClear + 0.46;
  let tailLightZ = -length / 2 + 0.02;

  if (isTaxi) {
    const beltY = groundClear + 0.88;
    const roofY = groundClear + 1.56;
    driverSeatOffset = [-0.46, groundClear + 0.4, length / 2 - 1.25];
    doorHingeZ = 1.06;
    doorLen = 0.92;
    doorH = 0.72;
    doorY = groundClear + 0.46;
    mirrorPos = [width / 2 + 0.1, groundClear + 1.04, length / 2 - 0.56];
    headLightY = groundClear + 0.38;
    headLightZ = length / 2 - 0.04;
    tailLightY = groundClear + 0.56;
    tailLightZ = -length / 2 + 0.03;

    const taxiHullShape = createExtrudedSideShape(
      [
        [-length / 2 + 0.06, groundClear + 0.06],
        [length / 2 - 0.1, groundClear + 0.06],
        [length / 2 - 0.02, groundClear + 0.24],
        [length / 2 - 0.04, groundClear + 0.54],
        [length / 2 - 0.32, beltY],
        [-length / 2 + 0.08, beltY],
        [-length / 2 + 0.04, groundClear + 0.24],
      ],
      rearAxleZ,
      frontAxleZ,
      archR,
      groundClear + 0.05
    );
    const taxiHull = new THREE.Mesh(
      extrudeCarBody(taxiHullShape, width - 0.04, 0.07, 0.04),
      bodyMat
    );
    taxiHull.castShadow = true;
    taxiHull.receiveShadow = true;
    bodyGroup.add(taxiHull);

    // Iconic SA Taxi Blue/Gold/Black Flank Livery Stripes
    for (const side of [-1, 1]) {
      const blueRibbon = new THREE.Mesh(
        new THREE.BoxGeometry(0.025, 0.11, length - 0.46),
        new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.35 })
      );
      blueRibbon.position.set(side * (width / 2 + 0.015), groundClear + 0.68, -0.06);
      const goldRibbon = new THREE.Mesh(
        new THREE.BoxGeometry(0.025, 0.07, length - 0.46),
        new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.35 })
      );
      goldRibbon.position.set(side * (width / 2 + 0.015), groundClear + 0.59, -0.06);
      const railTrack = new THREE.Mesh(
        new THREE.BoxGeometry(0.03, 0.035, 1.5),
        trimMat
      );
      railTrack.position.set(side * (width / 2 + 0.012), groundClear + 0.81, -0.65);
      bodyGroup.add(blueRibbon, goldRibbon, railTrack);
    }

    // Beveled Taxi Roof Cap + Pillars + Flush Glass
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-length / 2 + 0.14, roofY - 0.06);
    roofShape.lineTo(length / 2 - 0.56, roofY - 0.06);
    roofShape.lineTo(length / 2 - 0.64, roofY + 0.05);
    roofShape.lineTo(-length / 2 + 0.22, roofY + 0.05);
    roofShape.closePath();
    const roofMesh = new THREE.Mesh(
      extrudeCarBody(roofShape, width - 0.12, 0.07, 0.03),
      bodyMat
    );
    roofMesh.castShadow = true;
    bodyGroup.add(roofMesh);

    for (const px of [-width / 2 + 0.08, width / 2 - 0.08]) {
      const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.72, 0.11), trimMat);
      aPillar.position.set(px, groundClear + 1.2, length / 2 - 0.46);
      aPillar.rotation.x = -0.36;
      const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.68, 0.12), bodyMat);
      bPillar.position.set(px, groundClear + 1.2, 0.15);
      const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.68, 0.16), bodyMat);
      cPillar.position.set(px, groundClear + 1.2, -length / 2 + 0.18);
      cPillar.rotation.x = 0.08;
      bodyGroup.add(aPillar, bPillar, cPillar);
    }

    const frontWindow = new THREE.Mesh(new THREE.BoxGeometry(width - 0.2, 0.66, 0.05), glassMat);
    frontWindow.position.set(0, groundClear + 1.2, length / 2 - 0.45);
    frontWindow.rotation.x = -0.36;
    frontWindow.renderOrder = 2;
    bodyGroup.add(frontWindow);

    wiperBaseY = beltY + 0.03;
    wiperBaseZ = length / 2 - 0.31;
    wiperTiltX = -0.36;

    const rearWindow = new THREE.Mesh(new THREE.BoxGeometry(width - 0.26, 0.56, 0.05), glassMat);
    rearWindow.position.set(0, groundClear + 1.2, -length / 2 + 0.12);
    rearWindow.renderOrder = 2;
    bodyGroup.add(rearWindow);

    const sideWindowL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.58, length - 0.8), glassMat);
    sideWindowL.position.set(-width / 2 + 0.06, groundClear + 1.2, -0.18);
    sideWindowL.renderOrder = 2;
    const sideWindowR = sideWindowL.clone();
    sideWindowR.position.x = width / 2 - 0.06;
    sideWindowR.renderOrder = 2;
    bodyGroup.add(sideWindowL, sideWindowR);

    // Chrome Roof Rack + Illuminated Destination Sign
    const rackFrame = new THREE.Mesh(new THREE.BoxGeometry(width - 0.34, 0.07, length - 1.5), trimMat);
    rackFrame.position.set(0, roofY + 0.09, -0.35);
    bodyGroup.add(rackFrame);
    for (let rz = -1.6; rz <= 0.9; rz += 0.5) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, width - 0.38, 8), brightChromeMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, roofY + 0.13, rz);
      bodyGroup.add(bar);
    }

    const routeSign = new THREE.Mesh(
      new THREE.BoxGeometry(1.04, 0.2, 0.14),
      new THREE.MeshStandardMaterial({
        color: '#f59e0b',
        emissive: '#d97706',
        emissiveIntensity: 0.65,
      })
    );
    routeSign.position.set(0, roofY + 0.1, length / 2 - 0.85);
    bodyGroup.add(routeSign);

    // Chrome horizontal grille slats on snub nose
    const grilleBg = new THREE.Mesh(new THREE.BoxGeometry(width * 0.54, 0.22, 0.06), grilleMat);
    grilleBg.position.set(0, groundClear + 0.38, length / 2 - 0.01);
    bodyGroup.add(grilleBg);
    for (const gy of [-0.05, 0.02, 0.09]) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(width * 0.52, 0.022, 0.07), brightChromeMat);
      slat.position.set(0, groundClear + 0.38 + gy, length / 2 - 0.005);
      bodyGroup.add(slat);
    }
  } else if (isBakkie) {
    const beltY = groundClear + 0.78;
    const cabTopY = groundClear + 1.48;
    driverSeatOffset = [-0.42, groundClear + 0.25, 0.48];
    doorHingeZ = 0.88;
    doorLen = 0.94;
    doorH = 0.62;
    doorY = groundClear + 0.44;
    mirrorPos = [width / 2 + 0.11, beltY + 0.12, 0.78];
    headLightY = groundClear + 0.52;
    headLightZ = length / 2 - 0.04;
    tailLightY = groundClear + 0.52;
    tailLightZ = -length / 2 + 0.03;

    // Muscular High-Nose Bakkie Hull + Open Rear Loadbed Walls
    const bakkieHullShape = createExtrudedSideShape(
      [
        [-length / 2 + 0.08, groundClear + 0.08],
        [length / 2 - 0.1, groundClear + 0.08],
        [length / 2 - 0.02, groundClear + 0.36],
        [length / 2 - 0.06, groundClear + 0.68],
        [1.06, beltY],
        [-length / 2 + 0.08, beltY - 0.02],
        [-length / 2 + 0.04, groundClear + 0.26],
      ],
      rearAxleZ,
      frontAxleZ,
      archR,
      groundClear + 0.07
    );
    const bakkieHull = new THREE.Mesh(
      extrudeCarBody(bakkieHullShape, width - 0.06, 0.08, 0.04),
      bodyMat
    );
    bakkieHull.castShadow = true;
    bakkieHull.receiveShadow = true;
    bodyGroup.add(bakkieHull);

    // Recessed Dark Ribbed Loadbed Tub
    const bedLiner = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.32, 0.26, 1.78),
      trimMat
    );
    bedLiner.position.set(0, beltY - 0.1, -length / 2 + 0.98);
    bodyGroup.add(bedLiner);

    // Double-Cab Roof + 4 Sculpted Pillars + Glass
    const cabShape = new THREE.Shape();
    cabShape.moveTo(-0.34, cabTopY - 0.08);
    cabShape.lineTo(0.86, cabTopY - 0.08);
    cabShape.lineTo(0.76, cabTopY + 0.03);
    cabShape.lineTo(-0.28, cabTopY + 0.03);
    cabShape.closePath();
    const cabRoof = new THREE.Mesh(
      extrudeCarBody(cabShape, width - 0.22, 0.06, 0.03),
      bodyMat
    );
    cabRoof.castShadow = true;
    bodyGroup.add(cabRoof);

    for (const px of [-width / 2 + 0.14, width / 2 - 0.14]) {
      const aPil = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.74, 0.12), bodyMat);
      aPil.position.set(px, beltY + 0.32, 1.0);
      aPil.rotation.x = -0.44;
      const bPil = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.68, 0.12), trimMat);
      bPil.position.set(px, beltY + 0.32, 0.22);
      const cPil = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.68, 0.15), bodyMat);
      cPil.position.set(px, beltY + 0.32, -0.32);
      bodyGroup.add(aPil, bPil, cPil);
    }

    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(width - 0.32, 0.68, 0.05), glassMat);
    frontGlass.position.set(0, beltY + 0.32, 0.99);
    frontGlass.rotation.x = -0.44;
    frontGlass.renderOrder = 2;
    const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(width - 0.34, 0.56, 0.05), glassMat);
    rearGlass.position.set(0, beltY + 0.32, -0.32);
    rearGlass.renderOrder = 2;
    const sideGlassL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.56, 1.15), glassMat);
    sideGlassL.position.set(-width / 2 + 0.12, beltY + 0.32, 0.28);
    sideGlassL.renderOrder = 2;
    const sideGlassR = sideGlassL.clone();
    sideGlassR.position.x = width / 2 - 0.12;
    sideGlassR.renderOrder = 2;
    bodyGroup.add(frontGlass, rearGlass, sideGlassL, sideGlassR);

    wiperBaseY = beltY + 0.03;
    wiperBaseZ = 1.18;
    wiperTiltX = -0.44;

    // Tubular Chrome Sports Rollbar + Roof Rails + Side Step Running Boards
    const rollbar = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.055, 8, 16, Math.PI), brightChromeMat);
    rollbar.position.set(0, beltY + 0.02, -0.52);
    bodyGroup.add(rollbar);

    for (const side of [-1, 1]) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 1.8), trimMat);
      step.position.set(side * (width / 2 + 0.06), groundClear + 0.02, 0.22);
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.05, 8), brightChromeMat);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(side * (width / 2 - 0.24), cabTopY + 0.06, 0.28);
      bodyGroup.add(step, rail);
    }

    // Heavy-Duty Alloy Bash Plate + Bullbar with Twin Off-Road Spotlights
    const bashPlate = new THREE.Mesh(new THREE.BoxGeometry(width * 0.56, 0.22, 0.12), brightChromeMat);
    bashPlate.position.set(0, groundClear + 0.12, length / 2 - 0.04);
    bashPlate.rotation.x = 0.45;
    const bullBar = new THREE.Mesh(new THREE.BoxGeometry(width - 0.34, 0.32, 0.12), trimMat);
    bullBar.position.set(0, groundClear + 0.38, length / 2 + 0.09);
    const spotL = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.07, 12), headLightMat);
    spotL.rotation.x = Math.PI / 2;
    spotL.position.set(-0.28, groundClear + 0.52, length / 2 + 0.11);
    const spotR = spotL.clone();
    spotR.position.x = 0.28;
    const grilleBg = new THREE.Mesh(new THREE.BoxGeometry(width * 0.52, 0.28, 0.06), grilleMat);
    grilleBg.position.set(0, groundClear + 0.52, length / 2 - 0.01);
    bodyGroup.add(bashPlate, bullBar, spotL, spotR, grilleBg);
  } else if (isSupercar) {
    const beltY = groundClear + 0.56;
    const roofY = groundClear + 1.24;
    driverSeatOffset = [-0.38, groundClear + 0.04, -0.02];
    doorHingeZ = 0.72;
    doorLen = 1.02;
    doorH = 0.46;
    doorY = groundClear + 0.3;
    mirrorPos = [width / 2 + 0.09, beltY + 0.08, 0.56];
    headLightY = groundClear + 0.34;
    headLightZ = length / 2 - 0.1;
    tailLightY = groundClear + 0.46;
    tailLightZ = -length / 2 + 0.04;

    // Aerodynamic Wedge Supercar Hull
    const gtHullShape = createExtrudedSideShape(
      [
        [-length / 2 + 0.08, groundClear + 0.04],
        [length / 2 - 0.08, groundClear + 0.04],
        [length / 2 + 0.02, groundClear + 0.18],
        [length / 2 - 0.16, groundClear + 0.42],
        [1.0, beltY + 0.02],
        [-0.3, beltY + 0.06],
        [-length / 2 + 0.12, beltY + 0.04],
        [-length / 2 + 0.02, groundClear + 0.34],
      ],
      rearAxleZ,
      frontAxleZ,
      archR,
      groundClear + 0.03
    );
    const gtHull = new THREE.Mesh(
      extrudeCarBody(gtHullShape, width - 0.04, 0.08, 0.04),
      bodyMat
    );
    gtHull.castShadow = true;
    gtHull.receiveShadow = true;
    bodyGroup.add(gtHull);

    // Carbon Front Splitter + Side Intake Scoops + Rear Diffuser
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(width - 0.02, 0.06, 0.42), carbonMat);
    splitter.position.set(0, groundClear + 0.03, length / 2 - 0.1);
    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(width - 0.24, 0.18, 0.26), carbonMat);
    diffuser.position.set(0, groundClear + 0.11, -length / 2 + 0.06);
    bodyGroup.add(splitter, diffuser);

    for (const side of [-1, 1]) {
      const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.56), carbonMat);
      scoop.position.set(side * (width / 2 - 0.02), groundClear + 0.36, -0.58);
      bodyGroup.add(scoop);
    }

    // Quad Titanium Exhaust Tips
    for (const ex of [-0.52, -0.36, 0.36, 0.52]) {
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.2, 12), brightChromeMat);
      tip.rotation.x = Math.PI / 2;
      tip.position.set(ex, groundClear + 0.14, -length / 2 - 0.02);
      bodyGroup.add(tip);
    }

    // Teardrop Fastback Roof + Louvered Engine Bay + Swan-Neck GT Wing
    const canopyShape = new THREE.Shape();
    canopyShape.moveTo(-0.98, beltY + 0.06);
    canopyShape.lineTo(0.45, roofY);
    canopyShape.lineTo(-0.35, roofY);
    canopyShape.lineTo(-1.12, beltY + 0.08);
    canopyShape.closePath();
    const canopyRoof = new THREE.Mesh(
      extrudeCarBody(canopyShape, width - 0.34, 0.05, 0.03),
      carbonMat
    );
    canopyRoof.castShadow = true;
    bodyGroup.add(canopyRoof);

    for (const px of [-width / 2 + 0.18, width / 2 - 0.18]) {
      const aPil = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.84, 0.1), carbonMat);
      aPil.position.set(px, beltY + 0.28, 0.72);
      aPil.rotation.x = -0.82;
      const cPil = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.92, 0.12), bodyMat);
      cPil.position.set(px, beltY + 0.26, -0.78);
      cPil.rotation.x = 0.95;
      bodyGroup.add(aPil, cPil);
    }

    const frontRake = new THREE.Mesh(new THREE.BoxGeometry(width - 0.36, 0.05, 0.88), glassMat);
    frontRake.position.set(0, beltY + 0.3, 0.74);
    frontRake.rotation.x = 0.76;
    frontRake.renderOrder = 2;
    const sideGlassL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.44, 1.3), glassMat);
    sideGlassL.position.set(-width / 2 + 0.17, beltY + 0.26, -0.02);
    sideGlassL.renderOrder = 2;
    const sideGlassR = sideGlassL.clone();
    sideGlassR.position.x = width / 2 - 0.17;
    sideGlassR.renderOrder = 2;
    const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(width - 0.42, 0.05, 0.92), glassMat);
    rearGlass.position.set(0, beltY + 0.28, -0.8);
    rearGlass.rotation.x = -0.62;
    rearGlass.renderOrder = 2;
    bodyGroup.add(frontRake, sideGlassL, sideGlassR, rearGlass);

    wiperBaseY = beltY + 0.06;
    wiperBaseZ = 1.06;
    wiperTiltX = -0.82;

    // Carbon Swan-Neck Rear Wing
    const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(width - 0.04, 0.06, 0.34), carbonMat);
    wingBlade.position.set(0, beltY + 0.34, -length / 2 + 0.24);
    wingBlade.rotation.x = 0.12;
    for (const sx of [-0.48, 0.48]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.28, 0.14), carbonMat);
      strut.position.set(sx, beltY + 0.18, -length / 2 + 0.24);
      bodyGroup.add(strut);
    }
    bodyGroup.add(wingBlade);

    // Wide Front Grille Intake + Twin Sculpted Bumper Ducts + Lower Canards + LED DRL Wedges
    const frontIntake = new THREE.Mesh(new THREE.BoxGeometry(width * 0.74, 0.18, 0.06), grilleMat);
    frontIntake.position.set(0, groundClear + 0.14, length / 2 - 0.02);
    const hoodVent = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.03, 0.36), carbonMat);
    hoodVent.position.set(0, groundClear + 0.44, length / 2 - 0.72);
    hoodVent.rotation.x = 0.18;
    const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.02), new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.9, roughness: 0.18 }));
    emblem.position.set(0, groundClear + 0.33, length / 2 - 0.09);
    emblem.rotation.x = -0.78;
    bodyGroup.add(frontIntake, hoodVent, emblem);

    const drlMat = new THREE.MeshBasicMaterial({ color: '#f8fafc' });
    for (const side of [-1, 1]) {
      // Twin aggressive front bumper air intake grilles
      const sideDuct = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.15, 0.08), grilleMat);
      sideDuct.position.set(side * (width * 0.31), groundClear + 0.2, length / 2 - 0.01);
      sideDuct.rotation.y = side * -0.18;
      // Lower carbon aero corner canard blade
      const canard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.26), carbonMat);
      canard.position.set(side * (width / 2 - 0.02), groundClear + 0.13, length / 2 - 0.16);
      canard.rotation.z = side * 0.25;
      // Carbon side skirt aero blade linking front & rear wheel arches
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 1.82), carbonMat);
      skirt.position.set(side * (width / 2 + 0.01), groundClear + 0.06, 0.0);
      // Angled exotic LED DRL headlight wedge
      const drl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.045, 0.12), drlMat);
      drl.position.set(side * (width * 0.32), groundClear + 0.36, length / 2 - 0.19);
      drl.rotation.set(-0.28, side * 0.22, side * -0.18);
      // Upper nose brake vent slit
      const noseVent = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.032, 0.1), carbonMat);
      noseVent.position.set(side * (width * 0.22), groundClear + 0.37, length / 2 - 0.24);
      noseVent.rotation.x = 0.24;
      bodyGroup.add(sideDuct, canard, skirt, drl, noseVent);
    }

    // Vertical carbon rear diffuser strake fins flanking quad exhausts
    for (const fx of [-0.68, -0.22, 0, 0.22, 0.68]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 0.24), carbonMat);
      fin.position.set(fx, groundClear + 0.11, -length / 2 + 0.03);
      bodyGroup.add(fin);
    }
  } else if (isSuv) {
    // 2024 C2K Explorer SUV — Upright Honeycomb Grille, Chrome Bar, Skid Plate, Roof Rails & 5-Door Wagon
    const beltY = groundClear + 0.72;
    const roofY = groundClear + 1.48;
    driverSeatOffset = [-0.40, groundClear + 0.28, 0.25];
    doorHingeZ = 0.85;
    doorLen = 1.02;
    doorH = 0.64;
    doorY = groundClear + 0.42;
    mirrorPos = [width / 2 + 0.1, beltY + 0.1, 0.72];
    headLightY = groundClear + 0.56;
    headLightZ = length / 2 - 0.03;
    tailLightY = groundClear + 0.58;
    tailLightZ = -length / 2 + 0.04;

    const suvHullShape = createExtrudedSideShape(
      [
        [-length / 2 + 0.08, groundClear + 0.08],
        [length / 2 - 0.08, groundClear + 0.08],
        [length / 2, groundClear + 0.34],
        [length / 2 - 0.05, groundClear + 0.66],
        [1.0, beltY],
        [-length / 2 + 0.12, beltY + 0.04],
        [-length / 2 + 0.03, groundClear + 0.32],
      ],
      rearAxleZ,
      frontAxleZ,
      archR,
      groundClear + 0.07
    );
    const suvHull = new THREE.Mesh(
      extrudeCarBody(suvHullShape, width - 0.06, 0.08, 0.04),
      bodyMat
    );
    suvHull.castShadow = true;
    suvHull.receiveShadow = true;
    bodyGroup.add(suvHull);

    const suvRoofShape = new THREE.Shape();
    suvRoofShape.moveTo(-length / 2 + 0.28, roofY - 0.08);
    suvRoofShape.lineTo(0.62, roofY - 0.08);
    suvRoofShape.lineTo(0.48, roofY + 0.03);
    suvRoofShape.lineTo(-length / 2 + 0.4, roofY + 0.03);
    suvRoofShape.closePath();
    const suvRoof = new THREE.Mesh(
      extrudeCarBody(suvRoofShape, width - 0.26, 0.06, 0.03),
      bodyMat
    );
    suvRoof.castShadow = true;
    bodyGroup.add(suvRoof);

    // Silver Roof Rails + Rear Tailgate Spoiler
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.25, 8), brightChromeMat);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(side * (width / 2 - 0.28), roofY + 0.07, -0.58);
      const cladding = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 1.95), trimMat);
      cladding.position.set(side * (width / 2 - 0.01), groundClear + 0.14, 0);
      bodyGroup.add(rail, cladding);
    }
    const suvSpoiler = new THREE.Mesh(new THREE.BoxGeometry(width - 0.36, 0.07, 0.26), trimMat);
    suvSpoiler.position.set(0, roofY - 0.02, -length / 2 + 0.34);
    bodyGroup.add(suvSpoiler);

    for (const px of [-width / 2 + 0.15, width / 2 - 0.15]) {
      const aPil = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.78, 0.11), bodyMat);
      aPil.position.set(px, beltY + 0.34, 0.78);
      aPil.rotation.x = -0.46;
      const bPil = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.72, 0.11), trimMat);
      bPil.position.set(px, beltY + 0.34, -0.15);
      const cPil = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.74, 0.16), bodyMat);
      cPil.position.set(px, beltY + 0.34, -length / 2 + 0.34);
      cPil.rotation.x = 0.32;
      bodyGroup.add(aPil, bPil, cPil);
    }

    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(width - 0.32, 0.72, 0.05), glassMat);
    frontGlass.position.set(0, beltY + 0.34, 0.78);
    frontGlass.rotation.x = -0.46;
    frontGlass.renderOrder = 2;
    const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(width - 0.34, 0.62, 0.05), glassMat);
    rearGlass.position.set(0, beltY + 0.35, -length / 2 + 0.28);
    rearGlass.rotation.x = 0.32;
    rearGlass.renderOrder = 2;
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(width - 0.3, 0.58, 2.35), glassMat);
    sideGlass.position.set(0, beltY + 0.33, -0.48);
    sideGlass.renderOrder = 2;
    bodyGroup.add(frontGlass, rearGlass, sideGlass);

    wiperBaseY = beltY + 0.03;
    wiperBaseZ = 1.02;
    wiperTiltX = -0.5;

    // Signature Bold Hexagonal Grille + Chrome Wing Bar + Lower Silver Skid Plate
    const hexGrilleFrame = new THREE.Mesh(new THREE.BoxGeometry(width * 0.58, 0.36, 0.06), trimMat);
    hexGrilleFrame.position.set(0, groundClear + 0.5, length / 2 - 0.01);
    const hexGrilleMesh = new THREE.Mesh(new THREE.BoxGeometry(width * 0.52, 0.3, 0.07), grilleMat);
    hexGrilleMesh.position.set(0, groundClear + 0.5, length / 2);
    const chromeWing = new THREE.Mesh(new THREE.BoxGeometry(width * 0.6, 0.045, 0.08), brightChromeMat);
    chromeWing.position.set(0, groundClear + 0.54, length / 2 + 0.01);
    const lowerBumper = new THREE.Mesh(new THREE.BoxGeometry(width * 0.86, 0.18, 0.07), trimMat);
    lowerBumper.position.set(0, groundClear + 0.16, length / 2);
    const skidPlate = new THREE.Mesh(new THREE.BoxGeometry(width * 0.48, 0.11, 0.09), brightChromeMat);
    skidPlate.position.set(0, groundClear + 0.12, length / 2 + 0.01);
    bodyGroup.add(hexGrilleFrame, hexGrilleMesh, chromeWing, lowerBumper, skidPlate);
  } else if (isGrandTourer) {
    // 2024 C2K Vantage GT — Long Vented Hood, Sharp Front Aero Dam, Fastback Coupe & Quad Pipes
    const beltY = groundClear + 0.58;
    const roofY = groundClear + 1.24;
    driverSeatOffset = [-0.38, groundClear + 0.04, -0.18];
    doorHingeZ = 0.62;
    doorLen = 1.06;
    doorH = 0.48;
    doorY = groundClear + 0.32;
    mirrorPos = [width / 2 + 0.09, beltY + 0.08, 0.46];
    headLightY = groundClear + 0.36;
    headLightZ = length / 2 - 0.1;
    tailLightY = groundClear + 0.46;
    tailLightZ = -length / 2 + 0.04;

    const gtTourerHull = createExtrudedSideShape(
      [
        [-length / 2 + 0.08, groundClear + 0.05],
        [length / 2 - 0.08, groundClear + 0.05],
        [length / 2 + 0.04, groundClear + 0.22],
        [length / 2 - 0.18, groundClear + 0.44],
        [0.72, beltY + 0.02],
        [-length / 2 + 0.12, beltY + 0.06],
        [-length / 2 + 0.02, groundClear + 0.34],
      ],
      rearAxleZ,
      frontAxleZ,
      archR,
      groundClear + 0.04
    );
    const gtMesh = new THREE.Mesh(
      extrudeCarBody(gtTourerHull, width - 0.04, 0.08, 0.04),
      bodyMat
    );
    gtMesh.castShadow = true;
    gtMesh.receiveShadow = true;
    bodyGroup.add(gtMesh);

    // Wide Hexagonal Honeycomb Grille + Aggressive Corner Intakes + Twin Hood Vents
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(width - 0.02, 0.06, 0.4), carbonMat);
    splitter.position.set(0, groundClear + 0.04, length / 2 - 0.1);
    const hexGrilleBorder = new THREE.Mesh(new THREE.BoxGeometry(width * 0.62, 0.34, 0.06), trimMat);
    hexGrilleBorder.position.set(0, groundClear + 0.27, length / 2 - 0.02);
    const hexGrilleCore = new THREE.Mesh(new THREE.BoxGeometry(width * 0.56, 0.28, 0.07), grilleMat);
    hexGrilleCore.position.set(0, groundClear + 0.27, length / 2 - 0.01);
    bodyGroup.add(splitter, hexGrilleBorder, hexGrilleCore);
    for (const side of [-1, 1]) {
      const cornerIntake = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.08), grilleMat);
      cornerIntake.position.set(side * (width * 0.36), groundClear + 0.2, length / 2 - 0.03);
      cornerIntake.rotation.y = side * -0.18;
      bodyGroup.add(cornerIntake);
    }
    for (const vx of [-0.3, 0.3]) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.42), carbonMat);
      vent.position.set(vx, groundClear + 0.48, length / 2 - 0.88);
      vent.rotation.x = 0.14;
      bodyGroup.add(vent);
    }

    // Sweeping Fastback Canopy + Muscular Rear Diffuser + Quad Exhausts
    const canopyShape = new THREE.Shape();
    canopyShape.moveTo(-1.18, beltY + 0.06);
    canopyShape.lineTo(0.22, roofY);
    canopyShape.lineTo(-0.48, roofY);
    canopyShape.lineTo(-1.35, beltY + 0.06);
    canopyShape.closePath();
    const canopy = new THREE.Mesh(
      extrudeCarBody(canopyShape, width - 0.34, 0.06, 0.03),
      bodyMat
    );
    canopy.castShadow = true;
    bodyGroup.add(canopy);

    for (const px of [-width / 2 + 0.18, width / 2 - 0.18]) {
      const aPil = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.82, 0.1), trimMat);
      aPil.position.set(px, beltY + 0.28, 0.52);
      aPil.rotation.x = -0.8;
      const cPil = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.98, 0.12), bodyMat);
      cPil.position.set(px, beltY + 0.26, -0.96);
      cPil.rotation.x = 0.96;
      bodyGroup.add(aPil, cPil);
    }

    const frontRake = new THREE.Mesh(new THREE.BoxGeometry(width - 0.36, 0.05, 0.86), glassMat);
    frontRake.position.set(0, beltY + 0.3, 0.52);
    frontRake.rotation.x = 0.76;
    frontRake.renderOrder = 2;
    const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(width - 0.42, 0.05, 0.96), glassMat);
    rearGlass.position.set(0, beltY + 0.26, -0.96);
    rearGlass.rotation.x = -0.58;
    rearGlass.renderOrder = 2;
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(width - 0.34, 0.42, 1.32), glassMat);
    sideGlass.position.set(0, beltY + 0.24, -0.22);
    sideGlass.renderOrder = 2;
    bodyGroup.add(frontRake, rearGlass, sideGlass);

    wiperBaseY = beltY + 0.04;
    wiperBaseZ = 0.88;
    wiperTiltX = -0.82;

    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(width - 0.22, 0.18, 0.26), carbonMat);
    diffuser.position.set(0, groundClear + 0.11, -length / 2 + 0.06);
    const ducktail = new THREE.Mesh(new THREE.BoxGeometry(width - 0.26, 0.08, 0.18), carbonMat);
    ducktail.position.set(0, beltY + 0.08, -length / 2 + 0.16);
    bodyGroup.add(diffuser, ducktail);
    for (const ex of [-0.52, -0.36, 0.36, 0.52]) {
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 12), brightChromeMat);
      tip.rotation.x = Math.PI / 2;
      tip.position.set(ex, groundClear + 0.13, -length / 2 - 0.02);
      bodyGroup.add(tip);
    }
  } else if (isBus) {
    // Limpopo Coach Bus
    const beltY = groundClear + 0.98;
    const roofY = groundClear + 2.15;
    driverSeatOffset = [-0.52, groundClear + 0.56, length / 2 - 1.0];
    doorHingeZ = length / 2 - 0.72;
    doorLen = 0.96;
    doorH = 1.05;
    doorY = groundClear + 0.65;
    mirrorPos = [width / 2 + 0.14, beltY + 0.32, length / 2 - 0.42];
    headLightY = groundClear + 0.42;
    headLightZ = length / 2 - 0.04;
    tailLightY = groundClear + 0.62;
    tailLightZ = -length / 2 + 0.04;

    const busHull = new THREE.Mesh(new THREE.BoxGeometry(width - 0.04, 1.06, length - 0.12), bodyMat);
    busHull.position.y = groundClear + 0.56;
    busHull.castShadow = true;
    const busUpper = new THREE.Mesh(new THREE.BoxGeometry(width - 0.08, 1.04, length - 0.24), glassMat);
    busUpper.position.y = beltY + 0.52;
    const busRoof = new THREE.Mesh(new THREE.BoxGeometry(width - 0.1, 0.16, length - 0.2), bodyMat);
    busRoof.position.y = roofY - 0.02;
    const acPod = new THREE.Mesh(new THREE.BoxGeometry(width - 0.75, 0.22, 2.8), brightChromeMat);
    acPod.position.set(0, roofY + 0.16, 0);
    const destBoard = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.22, 0.08),
      new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#f59e0b', emissiveIntensity: 0.9 })
    );
    destBoard.position.set(0, roofY - 0.2, length / 2 - 0.08);
    bodyGroup.add(busHull, busUpper, busRoof, acPod, destBoard);
  } else if (isTruck) {
    // Heavy Haulage / Coal Truck
    const beltY = groundClear + 0.88;
    driverSeatOffset = [-0.46, groundClear + 0.55, length / 2 - 1.15];
    doorHingeZ = length / 2 - 0.65;
    doorLen = 0.95;
    doorH = 0.92;
    doorY = groundClear + 0.6;
    mirrorPos = [width / 2 + 0.14, beltY + 0.36, length / 2 - 0.6];
    headLightY = groundClear + 0.42;
    headLightZ = length / 2 - 0.04;
    tailLightY = groundClear + 0.54;
    tailLightZ = -length / 2 + 0.04;

    const cab = new THREE.Mesh(new THREE.BoxGeometry(width - 0.1, 1.85, 2.0), bodyMat);
    cab.position.set(0, groundClear + 1.0, length / 2 - 1.12);
    cab.castShadow = true;
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(width - 0.28, 0.75, 0.08), glassMat);
    windshield.position.set(0, groundClear + 1.48, length / 2 - 0.09);
    const cargoBed = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.08, 1.35, length - 2.35),
      isCoalTruck ? trimMat : new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.65 })
    );
    cargoBed.position.set(0, groundClear + 0.85, -1.05);
    cargoBed.castShadow = true;
    const grille = new THREE.Mesh(new THREE.BoxGeometry(width * 0.64, 0.62, 0.08), brightChromeMat);
    grille.position.set(0, groundClear + 0.65, length / 2 - 0.08);
    bodyGroup.add(cab, windshield, cargoBed, grille);
    if (isCoalTruck) {
      const coalHeap = new THREE.Mesh(
        new THREE.BoxGeometry(width - 0.26, 0.55, length - 2.6),
        new THREE.MeshStandardMaterial({ color: '#09090b', roughness: 0.95 })
      );
      coalHeap.position.set(0, groundClear + 1.56, -1.05);
      bodyGroup.add(coalHeap);
    }
    for (const side of [-1, 1]) {
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 8), brightChromeMat);
      stack.position.set(side * (width / 2 - 0.14), groundClear + 1.65, length / 2 - 2.15);
      bodyGroup.add(stack);
    }
  } else if (isTractor) {
    // Limpopo Farm Tractor
    driverSeatOffset = [0, groundClear + 0.45, -0.35];
    doorHingeZ = 0.25;
    doorLen = 0.6;
    doorH = 0.45;
    doorY = groundClear + 0.35;
    mirrorPos = [width / 2 + 0.06, groundClear + 1.18, 0.35];
    headLightY = groundClear + 0.52;
    headLightZ = length / 2 - 0.08;
    tailLightY = groundClear + 0.56;
    tailLightZ = -length / 2 + 0.08;

    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.72, 1.65), bodyMat);
    hood.position.set(0, groundClear + 0.44, 0.65);
    hood.castShadow = true;
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.1, 1.35), bodyMat);
    canopy.position.set(0, groundClear + 1.52, -0.35);
    for (const [rx, rz] of [[-0.6, -0.92], [0.6, -0.92], [-0.6, 0.22], [0.6, 0.22]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.25, 6), trimMat);
      post.position.set(rx, groundClear + 0.9, rz);
      bodyGroup.add(post);
    }
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.9, 8), trimMat);
    exhaust.position.set(0.32, groundClear + 1.08, 1.0);
    bodyGroup.add(hood, canopy, exhaust);
  } else if (isEmergency) {
    // Ambulance & Fire Engine
    const beltY = groundClear + 0.88;
    const roofY = groundClear + 1.85;
    driverSeatOffset = [-0.46, groundClear + 0.42, length / 2 - 1.2];
    doorHingeZ = length / 2 - 0.7;
    doorLen = 0.92;
    doorH = 0.75;
    doorY = groundClear + 0.52;
    mirrorPos = [width / 2 + 0.12, beltY + 0.18, length / 2 - 0.6];
    headLightY = groundClear + 0.44;
    headLightZ = length / 2 - 0.05;
    tailLightY = groundClear + 0.56;
    tailLightZ = -length / 2 + 0.05;

    const cab = new THREE.Mesh(new THREE.BoxGeometry(width - 0.1, 1.45, 1.65), bodyMat);
    cab.position.set(0, groundClear + 0.76, length / 2 - 0.92);
    cab.castShadow = true;
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(width - 0.24, 0.65, 0.06), glassMat);
    windshield.position.set(0, groundClear + 1.15, length / 2 - 0.08);
    const boxBody = new THREE.Mesh(new THREE.BoxGeometry(width - 0.04, 1.75, length - 1.85), bodyMat);
    boxBody.position.set(0, groundClear + 0.96, -0.82);
    boxBody.castShadow = true;
    const stripeMat = new THREE.MeshStandardMaterial({
      color: isFireTruck ? '#facc15' : '#ef4444',
      roughness: 0.35,
    });
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(width + 0.01, 0.18, length - 1.95), stripeMat);
    stripe.position.set(0, groundClear + 0.92, -0.82);
    const lightBarR = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.16, 0.24),
      new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 2.2 })
    );
    lightBarR.position.set(-0.36, roofY - 0.22, length / 2 - 0.65);
    const lightBarB = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.16, 0.24),
      new THREE.MeshStandardMaterial({ color: '#3b82f6', emissive: '#3b82f6', emissiveIntensity: 2.2 })
    );
    lightBarB.position.set(0.36, roofY - 0.22, length / 2 - 0.65);
    bodyGroup.add(cab, windshield, boxBody, stripe, lightBarR, lightBarB);
    if (isFireTruck) {
      const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, length - 1.4), brightChromeMat);
      ladder.position.set(0, roofY + 0.06, -0.45);
      bodyGroup.add(ladder);
    }
  } else if (isLuxury || isPolice) {
    // 2024 Executive Sedan & Limpopo SAPS Police Interceptor
    const beltY = groundClear + 0.68;
    const roofY = groundClear + 1.38;
    driverSeatOffset = [-0.38, groundClear + 0.16, 0.05];
    doorHingeZ = 0.78;
    doorLen = 1.12;
    doorH = 0.58;
    doorY = groundClear + 0.39;
    mirrorPos = [width / 2 + 0.09, beltY + 0.1, 0.66];
    headLightY = groundClear + 0.46;
    headLightZ = length / 2 - 0.03;
    tailLightY = groundClear + 0.5;
    tailLightZ = -length / 2 + 0.03;

    const luxHullShape = createExtrudedSideShape(
      [
        [-length / 2 + 0.08, groundClear + 0.06],
        [length / 2 - 0.08, groundClear + 0.06],
        [length / 2 + 0.02, groundClear + 0.36],
        [length / 2 - 0.05, groundClear + 0.6],
        [1.04, beltY],
        [-length / 2 + 0.1, beltY],
        [-length / 2 + 0.04, groundClear + 0.3],
      ],
      rearAxleZ,
      frontAxleZ,
      archR,
      groundClear + 0.06
    );
    const luxHull = new THREE.Mesh(
      extrudeCarBody(luxHullShape, width - 0.05, 0.07, 0.035),
      bodyMat
    );
    luxHull.castShadow = true;
    luxHull.receiveShadow = true;
    bodyGroup.add(luxHull);

    // Classic 3-Box Executive Greenhouse + Chrome Window Trim
    const cabShape = new THREE.Shape();
    cabShape.moveTo(-1.35, roofY - 0.07);
    cabShape.lineTo(0.45, roofY - 0.07);
    cabShape.lineTo(0.32, roofY + 0.03);
    cabShape.lineTo(-1.18, roofY + 0.03);
    cabShape.closePath();
    const cabRoof = new THREE.Mesh(
      extrudeCarBody(cabShape, width - 0.28, 0.06, 0.03),
      bodyMat
    );
    cabRoof.castShadow = true;
    bodyGroup.add(cabRoof);

    for (const px of [-width / 2 + 0.15, width / 2 - 0.15]) {
      const aPil = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.78, 0.1), bodyMat);
      aPil.position.set(px, beltY + 0.34, 0.7);
      aPil.rotation.x = -0.52;
      const bPil = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 0.12), brightChromeMat);
      bPil.position.set(px, beltY + 0.33, -0.2);
      const cPil = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.8, 0.16), bodyMat);
      cPil.position.set(px, beltY + 0.34, -1.42);
      cPil.rotation.x = 0.56;
      const beltChrome = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 2.35), brightChromeMat);
      beltChrome.position.set(px + (px < 0 ? -0.02 : 0.02), beltY + 0.02, -0.35);
      bodyGroup.add(aPil, bPil, cPil, beltChrome);
    }

    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(width - 0.32, 0.05, 0.84), glassMat);
    frontGlass.position.set(0, beltY + 0.34, 0.7);
    frontGlass.rotation.x = 0.74;
    frontGlass.renderOrder = 2;
    const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(width - 0.34, 0.05, 0.84), glassMat);
    rearGlass.position.set(0, beltY + 0.34, -1.44);
    rearGlass.rotation.x = -0.66;
    rearGlass.renderOrder = 2;
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(width - 0.3, 0.56, 1.98), glassMat);
    sideGlass.position.set(0, beltY + 0.32, -0.38);
    sideGlass.renderOrder = 2;
    bodyGroup.add(frontGlass, rearGlass, sideGlass);

    wiperBaseY = beltY + 0.03;
    wiperBaseZ = 1.0;
    wiperTiltX = -0.82;

    // Iconic Maybach-style Tall Chrome Waterfall Grille (9 vertical chrome slats + chrome frame)
    const waterfallFrame = new THREE.Mesh(new THREE.BoxGeometry(width * 0.44, 0.36, 0.07), brightChromeMat);
    waterfallFrame.position.set(0, groundClear + 0.44, length / 2 + 0.01);
    const waterfallBacking = new THREE.Mesh(new THREE.BoxGeometry(width * 0.4, 0.31, 0.075), trimMat);
    waterfallBacking.position.set(0, groundClear + 0.44, length / 2 + 0.015);
    bodyGroup.add(waterfallFrame, waterfallBacking);

    for (let i = -4; i <= 4; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.3, 0.085), brightChromeMat);
      slat.position.set(i * 0.085, groundClear + 0.44, length / 2 + 0.02);
      bodyGroup.add(slat);
    }

    // Twin Chrome-Framed Lower Bumper Side Intakes + Standing Chrome Hood Crest Emblem
    for (const side of [-1, 1]) {
      const intakeBezel = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.06), brightChromeMat);
      intakeBezel.position.set(side * (width * 0.28), groundClear + 0.17, length / 2 + 0.005);
      const intakeCore = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.068), grilleMat);
      intakeCore.position.set(side * (width * 0.28), groundClear + 0.17, length / 2 + 0.01);
      bodyGroup.add(intakeBezel, intakeCore);
    }
    const hoodCrestStem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.022, 0.06, 8), brightChromeMat);
    hoodCrestStem.position.set(0, groundClear + 0.64, length / 2 - 0.12);
    const hoodCrestRing = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.008, 6, 14), brightChromeMat);
    hoodCrestRing.position.set(0, groundClear + 0.69, length / 2 - 0.12);
    bodyGroup.add(hoodCrestStem, hoodCrestRing);
    if (isPolice) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(width - 0.02, 0.14, length - 0.35),
        new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.35 })
      );
      stripe.position.set(0, groundClear + 0.44, 0);
      sirenRedMat = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 2.4 });
      const beaconR = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.14, 0.22),
        sirenRedMat
      );
      beaconR.position.set(-0.28, roofY + 0.08, -0.2);
      sirenBlueMat = new THREE.MeshStandardMaterial({ color: '#3b82f6', emissive: '#3b82f6', emissiveIntensity: 2.4 });
      const beaconB = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.14, 0.22),
        sirenBlueMat
      );
      beaconB.position.set(0.28, roofY + 0.08, -0.2);
      bodyGroup.add(stripe, beaconR, beaconB);
    } else if (vehicleDef.id === 'taxi_cab') {
      const cabStripe = new THREE.Mesh(
        new THREE.BoxGeometry(width - 0.015, 0.11, length - 0.4),
        new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.45 })
      );
      cabStripe.position.set(0, groundClear + 0.44, 0);
      const taxiBase = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.05, 0.24),
        trimMat
      );
      taxiBase.position.set(0, roofY + 0.04, -0.22);
      const taxiSign = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.18, 0.2),
        new THREE.MeshStandardMaterial({
          color: '#fef08a',
          emissive: '#f59e0b',
          emissiveIntensity: 1.5,
          roughness: 0.25,
        })
      );
      taxiSign.position.set(0, roofY + 0.14, -0.22);
      bodyGroup.add(cabStripe, taxiBase, taxiSign);
    }
  } else if (isGusheshe) {
    // 1980s BMW E30 325i Coupe — Iconic Shark-Nose, Twin Kidneys, Quad Round Lamps & Notchback Deck
    const beltY = groundClear + 0.66;
    const roofY = groundClear + 1.38;
    driverSeatOffset = [-0.38, groundClear + 0.18, 0.02];
    doorHingeZ = 0.7;
    doorLen = 1.08;
    doorH = 0.56;
    doorY = groundClear + 0.38;
    mirrorPos = [width / 2 + 0.09, beltY + 0.1, 0.6];
    headLightY = groundClear + 0.45;
    headLightZ = length / 2 + 0.01;
    tailLightY = groundClear + 0.46;
    tailLightZ = -length / 2 + 0.02;

    const e30HullShape = createExtrudedSideShape(
      [
        [-length / 2 + 0.06, groundClear + 0.08],
        [length / 2 - 0.1, groundClear + 0.08],
        [length / 2 + 0.04, groundClear + 0.54], // Signature shark-nose overhang
        [0.86, beltY],
        [-length / 2 + 0.06, beltY - 0.02],
        [-length / 2 + 0.02, groundClear + 0.22],
      ],
      rearAxleZ,
      frontAxleZ,
      archR,
      groundClear + 0.06
    );
    const e30Hull = new THREE.Mesh(
      extrudeCarBody(e30HullShape, width - 0.06, 0.06, 0.03),
      bodyMat
    );
    e30Hull.castShadow = true;
    e30Hull.receiveShadow = true;
    bodyGroup.add(e30Hull);

    // Classic Black Belt Molding Trim & Subtle Trunk Lip Spoiler
    for (const side of [-1, 1]) {
      const rubStrip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.055, length - 0.36), trimMat);
      rubStrip.position.set(side * (width / 2 + 0.005), groundClear + 0.44, 0);
      bodyGroup.add(rubStrip);
    }
    const trunkLip = new THREE.Mesh(new THREE.BoxGeometry(width - 0.14, 0.07, 0.18), trimMat);
    trunkLip.position.set(0, beltY + 0.02, -length / 2 + 0.14);
    bodyGroup.add(trunkLip);

    // Classic Boxy E30 Cabin Roof & Pillars
    const cabShape = new THREE.Shape();
    cabShape.moveTo(-1.12, roofY - 0.07);
    cabShape.lineTo(0.45, roofY - 0.07);
    cabShape.lineTo(0.36, roofY + 0.02);
    cabShape.lineTo(-1.02, roofY + 0.02);
    cabShape.closePath();
    const cabRoof = new THREE.Mesh(
      extrudeCarBody(cabShape, width - 0.28, 0.05, 0.025),
      bodyMat
    );
    cabRoof.castShadow = true;
    bodyGroup.add(cabRoof);

    for (const px of [-width / 2 + 0.16, width / 2 - 0.16]) {
      const aPil = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.76, 0.1), bodyMat);
      aPil.position.set(px, beltY + 0.33, 0.64);
      aPil.rotation.x = -0.45;
      const bPil = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 0.1), trimMat);
      bPil.position.set(px, beltY + 0.33, -0.15);
      const cPil = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.78, 0.14), bodyMat);
      cPil.position.set(px, beltY + 0.33, -1.2);
      cPil.rotation.x = 0.52;
      bodyGroup.add(aPil, bPil, cPil);
    }

    const frontRake = new THREE.Mesh(new THREE.BoxGeometry(width - 0.34, 0.05, 0.78), glassMat);
    frontRake.position.set(0, beltY + 0.34, 0.64);
    frontRake.rotation.x = 0.68;
    frontRake.renderOrder = 2;
    const rearRake = new THREE.Mesh(new THREE.BoxGeometry(width - 0.34, 0.05, 0.8), glassMat);
    rearRake.position.set(0, beltY + 0.34, -1.2);
    rearRake.rotation.x = -0.62;
    rearRake.renderOrder = 2;
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(width - 0.32, 0.56, 1.56), glassMat);
    sideGlass.position.set(0, beltY + 0.32, -0.28);
    sideGlass.renderOrder = 2;
    bodyGroup.add(frontRake, rearRake, sideGlass);

    wiperBaseY = beltY + 0.03;
    wiperBaseZ = 0.94;
    wiperTiltX = -0.78;

    // Iconic Twin Kidney Grilles + Recessed Black Grille Surround
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(width - 0.16, 0.22, 0.06), grilleMat);
    fascia.position.set(0, groundClear + 0.45, length / 2 + 0.01);
    bodyGroup.add(fascia);
    for (const kx of [-0.11, 0.11]) {
      const kidneyFrame = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.22, 0.07), brightChromeMat);
      kidneyFrame.position.set(kx, groundClear + 0.45, length / 2 + 0.025);
      const kidneyCore = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.18, 0.075), grilleMat);
      kidneyCore.position.set(kx, groundClear + 0.45, length / 2 + 0.028);
      bodyGroup.add(kidneyFrame, kidneyCore);
    }

    // Twin Gold/Chrome Exhaust Pipes
    for (const ex of [-0.52, -0.35]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.26, 12), brightChromeMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(ex, groundClear + 0.08, -length / 2 - 0.03);
      bodyGroup.add(pipe);
    }
  } else {
    // 2024 C2K Hatch — Clean Compact European City Hatchback Silhouette
    const beltY = groundClear + 0.68;
    const roofY = groundClear + 1.4;
    driverSeatOffset = [-0.38, groundClear + 0.18, 0.06];
    doorHingeZ = 0.72;
    doorLen = 1.02;
    doorH = 0.56;
    doorY = groundClear + 0.38;
    mirrorPos = [width / 2 + 0.09, beltY + 0.1, 0.64];
    headLightY = groundClear + 0.4;
    headLightZ = length / 2 - 0.04;
    tailLightY = groundClear + 0.48;
    tailLightZ = -length / 2 + 0.04;

    const hatchHullShape = createExtrudedSideShape(
      [
        [-length / 2 + 0.06, groundClear + 0.06],
        [length / 2 - 0.08, groundClear + 0.06],
        [length / 2, groundClear + 0.32],
        [length / 2 - 0.16, groundClear + 0.54],
        [0.92, beltY],
        [-length / 2 + 0.14, beltY + 0.05],
        [-length / 2 + 0.02, groundClear + 0.34],
      ],
      rearAxleZ,
      frontAxleZ,
      archR,
      groundClear + 0.05
    );
    const hatchHull = new THREE.Mesh(
      extrudeCarBody(hatchHullShape, width - 0.06, 0.07, 0.04),
      bodyMat
    );
    hatchHull.castShadow = true;
    hatchHull.receiveShadow = true;
    bodyGroup.add(hatchHull);

    // Curved Hatchback Roof + Tailgate Spoiler + Shark-Fin Antenna
    const cabShape = new THREE.Shape();
    cabShape.moveTo(-1.38, roofY - 0.08);
    cabShape.lineTo(0.45, roofY - 0.08);
    cabShape.lineTo(0.34, roofY + 0.03);
    cabShape.lineTo(-1.26, roofY + 0.02);
    cabShape.closePath();
    const cabRoof = new THREE.Mesh(
      extrudeCarBody(cabShape, width - 0.28, 0.06, 0.03),
      bodyMat
    );
    cabRoof.castShadow = true;
    bodyGroup.add(cabRoof);

    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(width - 0.36, 0.06, 0.24), trimMat);
    spoiler.position.set(0, roofY - 0.02, -1.44);
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.14, 4), trimMat);
    fin.position.set(0, roofY + 0.08, -0.95);
    fin.rotation.x = -0.35;
    bodyGroup.add(spoiler, fin);

    for (const px of [-width / 2 + 0.15, width / 2 - 0.15]) {
      const aPil = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.8, 0.1), bodyMat);
      aPil.position.set(px, beltY + 0.33, 0.68);
      aPil.rotation.x = -0.52;
      const bPil = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 0.1), trimMat);
      bPil.position.set(px, beltY + 0.33, -0.2);
      const cPil = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.78, 0.16), bodyMat);
      cPil.position.set(px, beltY + 0.34, -1.58);
      cPil.rotation.x = 0.56;
      bodyGroup.add(aPil, bPil, cPil);
    }

    const frontRake = new THREE.Mesh(new THREE.BoxGeometry(width - 0.32, 0.05, 0.82), glassMat);
    frontRake.position.set(0, beltY + 0.34, 0.68);
    frontRake.rotation.x = 0.74;
    frontRake.renderOrder = 2;
    const rearRake = new THREE.Mesh(new THREE.BoxGeometry(width - 0.34, 0.05, 0.74), glassMat);
    rearRake.position.set(0, beltY + 0.35, -1.62);
    rearRake.rotation.x = -0.68;
    rearRake.renderOrder = 2;
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(width - 0.3, 0.56, 1.88), glassMat);
    sideGlass.position.set(0, beltY + 0.32, -0.44);
    sideGlass.renderOrder = 2;
    bodyGroup.add(frontRake, rearRake, sideGlass);

    wiperBaseY = beltY + 0.03;
    wiperBaseZ = 0.96;
    wiperTiltX = -0.85;

    // Sporty Wide Hexagonal Honeycomb Grille + Aggressive Side Intakes + Lower Aero Lip + Rear Diffuser
    const hexBorder = new THREE.Mesh(new THREE.BoxGeometry(width * 0.56, 0.28, 0.06), trimMat);
    hexBorder.position.set(0, groundClear + 0.28, length / 2 - 0.02);
    const hexCore = new THREE.Mesh(new THREE.BoxGeometry(width * 0.5, 0.22, 0.07), grilleMat);
    hexCore.position.set(0, groundClear + 0.28, length / 2 - 0.01);
    const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 12), brightChromeMat);
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0, groundClear + 0.46, length / 2 - 0.02);
    const frontLip = new THREE.Mesh(new THREE.BoxGeometry(width - 0.12, 0.05, 0.14), carbonMat);
    frontLip.position.set(0, groundClear + 0.06, length / 2 - 0.04);
    const rearDiffuser = new THREE.Mesh(new THREE.BoxGeometry(width - 0.24, 0.14, 0.14), carbonMat);
    rearDiffuser.position.set(0, groundClear + 0.11, -length / 2 + 0.04);
    const exhaustTip = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.18, 12), brightChromeMat);
    exhaustTip.rotation.x = Math.PI / 2;
    exhaustTip.position.set(-0.46, groundClear + 0.11, -length / 2 - 0.02);
    bodyGroup.add(hexBorder, hexCore, badge, frontLip, rearDiffuser, exhaustTip);
    for (const side of [-1, 1]) {
      const sideScoop = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.07), grilleMat);
      sideScoop.position.set(side * (width * 0.34), groundClear + 0.19, length / 2 - 0.03);
      sideScoop.rotation.y = side * -0.15;
      bodyGroup.add(sideScoop);
    }
  }

  // Hinged Sculpted Front Doors (between wheel arches) with Handles & Wing Mirrors
  const makeDoorPivot = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * (width / 2 - 0.01), doorY, doorHingeZ);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.05, doorH, doorLen), bodyMat);
    panel.position.set(0, 0, -doorLen / 2);
    const crease = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.035, doorLen - 0.06), trimMat);
    crease.position.set(side * 0.005, -doorH * 0.18, -doorLen / 2);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.042, 0.17), brightChromeMat);
    handle.position.set(side * 0.025, doorH * 0.22, -doorLen * 0.78);
    pivot.add(panel, crease, handle);
    return pivot;
  };
  const leftDoorPivot = makeDoorPivot(-1);
  const rightDoorPivot = makeDoorPivot(1);
  bodyGroup.add(leftDoorPivot, rightDoorPivot);

  // Sculpted Aerodynamic Wing Mirrors (arm + painted shell + mirror glass)
  for (const side of [-1, 1]) {
    const mGroup = new THREE.Group();
    mGroup.position.set(side * mirrorPos[0], mirrorPos[1], mirrorPos[2]);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.045, 0.06), trimMat);
    arm.position.set(-side * 0.04, -0.02, 0);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.095, 0.12), isBakkie ? brightChromeMat : bodyMat);
    const mirrorFace = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.07), brightChromeMat);
    mirrorFace.rotation.y = Math.PI;
    mirrorFace.position.set(0, 0, -0.062);
    mGroup.add(arm, cap, mirrorFace);
    bodyGroup.add(mGroup);
  }

  // Dual-Seat Cockpit Interior: Driver + Passenger Seats, Center Console, Dashboard & Turning Wheel
  for (const sx of [driverSeatOffset[0], -driverSeatOffset[0]]) {
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.46), trimMat);
    cushion.position.set(sx, driverSeatOffset[1] - 0.04, driverSeatOffset[2]);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.54, 0.11), trimMat);
    back.position.set(sx, driverSeatOffset[1] + 0.28, driverSeatOffset[2] - 0.2);
    back.rotation.x = -0.15;
    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.09), trimMat);
    headrest.position.set(sx, driverSeatOffset[1] + 0.62, driverSeatOffset[2] - 0.25);
    bodyGroup.add(cushion, back, headrest);
  }

  const centerConsole = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.9), trimMat);
  centerConsole.position.set(0, driverSeatOffset[1] + 0.06, driverSeatOffset[2] + 0.12);
  const dashBinnacle = new THREE.Mesh(new THREE.BoxGeometry(width - 0.42, 0.24, 0.36), trimMat);
  dashBinnacle.position.set(0, driverSeatOffset[1] + 0.38, driverSeatOffset[2] + 0.62);
  // Digital Cockpit Gauge Cluster + Infotainment Screen + 3D Moving D-N-P-R Gear Shifter
  const gaugeScreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.11, 0.03),
    new THREE.MeshStandardMaterial({ color: '#020617', emissive: '#38bdf8', emissiveIntensity: 0.85 })
  );
  gaugeScreen.position.set(driverSeatOffset[0], driverSeatOffset[1] + 0.42, driverSeatOffset[2] + 0.45);
  const radioScreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.12, 0.03),
    new THREE.MeshStandardMaterial({ color: '#020617', emissive: '#f59e0b', emissiveIntensity: 0.75 })
  );
  radioScreen.position.set(0, driverSeatOffset[1] + 0.41, driverSeatOffset[2] + 0.45);

  const gearKnob = new THREE.Group();
  gearKnob.position.set(0, driverSeatOffset[1] + 0.18, driverSeatOffset[2] + 0.2);
  const shifterRod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.14, 8), brightChromeMat);
  shifterRod.position.y = 0.07;
  const shifterHead = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), trimMat);
  shifterHead.position.y = 0.14;
  gearKnob.add(shifterRod, shifterHead);

  // Subtle front crash dent panel (toggled visible when Car Health drops below 70%)
  const dentPanel = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.72, 0.26, 0.16),
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.82, metalness: 0.4 })
  );
  dentPanel.position.set(0, groundClear + 0.34, length / 2 - 0.02);
  dentPanel.rotation.z = 0.05;
  dentPanel.visible = false;

  bodyGroup.add(centerConsole, dashBinnacle, gaugeScreen, radioScreen, gearKnob, dentPanel);

  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(driverSeatOffset[0], driverSeatOffset[1] + 0.45, driverSeatOffset[2] + 0.42);
  steeringWheel.rotation.x = -0.45;
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.024, 8, 20), trimMat);
  const wheelSpokeH = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.028, 0.022), brightChromeMat);
  const wheelSpokeV = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.022), brightChromeMat);
  wheelSpokeV.position.y = -0.07;
  steeringWheel.add(wheelRim, wheelSpokeH, wheelSpokeV);
  bodyGroup.add(steeringWheel);

  // Dual Articulated Windshield Wipers
  for (const wx of [-0.36, 0.22]) {
    const wiperPivot = new THREE.Group();
    wiperPivot.position.set(wx, wiperBaseY, wiperBaseZ);
    wiperPivot.rotation.x = wiperTiltX;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.46, 0.028), trimMat);
    arm.position.y = 0.23;
    wiperPivot.add(arm);
    bodyGroup.add(wiperPivot);
    wipers.push(wiperPivot);
  }

  // Front & Rear Textured Gauteng GP License Plates
  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.03), plateMat);
  frontPlate.position.set(0, groundClear + 0.2, length / 2 + 0.02);
  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.13, 0.03), plateMat);
  rearPlate.position.set(0, groundClear + 0.28, -length / 2 - 0.015);
  bodyGroup.add(frontPlate, rearPlate);

  // Detailed Recessed Headlights + LED DRL Accent Strips + Front Indicators
  if (isGusheshe) {
    // Classic BMW E30 Quad Round Projector Lamps
    for (const side of [-1, 1]) {
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.05), trimMat);
      bezel.position.set(side * (width / 2 - 0.34), headLightY, headLightZ);
      bodyGroup.add(bezel);
      for (const offset of [0.09, -0.09]) {
        const roundLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.05, 14), headLightMat);
        roundLamp.rotation.x = Math.PI / 2;
        roundLamp.position.set(side * (width / 2 - 0.34 + offset), headLightY, headLightZ + 0.015);
        bodyGroup.add(roundLamp);
        headlights.push(roundLamp);
      }
    }
  } else {
    for (const side of [-1, 1]) {
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.06), trimMat);
      housing.position.set(side * (width / 2 - 0.32), headLightY, headLightZ);
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.05), headLightMat);
      lens.position.set(side * (width / 2 - 0.32), headLightY + 0.01, headLightZ + 0.02);
      const drl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.026, 0.055), drlMat);
      drl.position.set(side * (width / 2 - 0.32), headLightY - 0.055, headLightZ + 0.022);
      bodyGroup.add(housing, lens, drl);
      headlights.push(lens);
    }
  }

  const fTurnL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.06), leftTurnMat);
  fTurnL.position.set(-width / 2 + 0.11, headLightY - 0.01, headLightZ + 0.015);
  const fTurnR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.06), rightTurnMat);
  fTurnR.position.set(width / 2 - 0.11, headLightY - 0.01, headLightZ + 0.015);
  bodyGroup.add(fTurnL, fTurnR);

  // Class-Distinct Rear Taillight Signatures (Vertical Taxi/Bakkie Towers, Supercar LED Bar, Hatch & Classic Clusters)
  if (isTaxi || isBakkie) {
    // Tall vertical corner taillight pillars
    for (const side of [-1, 1]) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.06), trimMat);
      tower.position.set(side * (width / 2 - 0.14), tailLightY + 0.06, tailLightZ);
      const brakeBar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, 0.05), brakeLightMat);
      brakeBar.position.set(side * (width / 2 - 0.14), tailLightY + 0.11, tailLightZ - 0.02);
      const revSquare = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.05), reverseLightMat);
      revSquare.position.set(side * (width / 2 - 0.14), tailLightY - 0.09, tailLightZ - 0.02);
      bodyGroup.add(tower, brakeBar, revSquare);
    }
    const rTurnL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.055), leftTurnMat);
    rTurnL.position.set(-width / 2 + 0.14, tailLightY - 0.02, tailLightZ - 0.02);
    const rTurnR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.055), rightTurnMat);
    rTurnR.position.set(width / 2 - 0.14, tailLightY - 0.02, tailLightZ - 0.02);
    bodyGroup.add(rTurnL, rTurnR);
    if (isBakkie) {
      const stepBumper = new THREE.Mesh(new THREE.BoxGeometry(width - 0.06, 0.14, 0.14), brightChromeMat);
      stepBumper.position.set(0, groundClear + 0.14, -length / 2 - 0.02);
      bodyGroup.add(stepBumper);
    }
  } else if (isSupercar || isGrandTourer || isLuxury || isPolice) {
    // Sculpted C-Bracket Wraparound Rear LED Taillights + Diffuser & Twin Exhausts
    for (const side of [-1, 1]) {
      const cHousing = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.24, 0.06), trimMat);
      cHousing.position.set(side * (width / 2 - 0.33), tailLightY + 0.02, tailLightZ);
      const topBlade = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.055, 0.05), brakeLightMat);
      topBlade.position.set(side * (width / 2 - 0.33), tailLightY + 0.1, tailLightZ - 0.022);
      const botBlade = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.05), brakeLightMat);
      botBlade.position.set(side * (width / 2 - 0.31), tailLightY - 0.055, tailLightZ - 0.022);
      const sideBlade = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.2, 0.05), brakeLightMat);
      sideBlade.position.set(side * (width / 2 - 0.13), tailLightY + 0.02, tailLightZ - 0.022);
      bodyGroup.add(cHousing, topBlade, botBlade, sideBlade);
    }
    const rTurnL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.065, 0.055), leftTurnMat);
    rTurnL.position.set(-width / 2 + 0.3, tailLightY + 0.025, tailLightZ - 0.022);
    const rTurnR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.065, 0.055), rightTurnMat);
    rTurnR.position.set(width / 2 - 0.3, tailLightY + 0.025, tailLightZ - 0.022);
    const revCenter = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.05), reverseLightMat);
    revCenter.position.set(0, tailLightY - 0.04, tailLightZ - 0.02);
    bodyGroup.add(rTurnL, rTurnR, revCenter);
    if (isLuxury || isPolice) {
      const rearChrome = new THREE.Mesh(new THREE.BoxGeometry(width - 0.24, 0.024, 0.065), brightChromeMat);
      rearChrome.position.set(0, tailLightY + 0.14, tailLightZ - 0.01);
      const rearDiff = new THREE.Mesh(new THREE.BoxGeometry(width - 0.24, 0.15, 0.14), carbonMat);
      rearDiff.position.set(0, groundClear + 0.11, -length / 2 + 0.04);
      bodyGroup.add(rearChrome, rearDiff);
      for (const ex of [-0.52, 0.52]) {
        const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.18, 12), brightChromeMat);
        tip.rotation.x = Math.PI / 2;
        tip.position.set(ex, groundClear + 0.12, -length / 2 - 0.02);
        bodyGroup.add(tip);
      }
    }
  } else {
    // Modern Sport Hatchback Wraparound Taillight Clusters (Car Sim 2 style)
    for (const side of [-1, 1]) {
      const cluster = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.06), trimMat);
      cluster.position.set(side * (width / 2 - 0.34), tailLightY, tailLightZ);
      cluster.rotation.z = side * 0.06;
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.065, 0.05), brakeLightMat);
      topBar.position.set(side * (width / 2 - 0.34), tailLightY + 0.045, tailLightZ - 0.022);
      topBar.rotation.z = side * 0.06;
      const outerLeg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.05), brakeLightMat);
      outerLeg.position.set(side * (width / 2 - 0.14), tailLightY - 0.01, tailLightZ - 0.022);
      bodyGroup.add(cluster, topBar, outerLeg);
    }

    const revL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.065, 0.05), reverseLightMat);
    revL.position.set(-width / 2 + 0.44, tailLightY - 0.04, tailLightZ - 0.02);
    const revR = revL.clone();
    revR.position.x = width / 2 - 0.44;
    bodyGroup.add(revL, revR);

    const rTurnL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.065, 0.055), leftTurnMat);
    rTurnL.position.set(-width / 2 + 0.28, tailLightY - 0.04, tailLightZ - 0.022);
    const rTurnR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.065, 0.055), rightTurnMat);
    rTurnR.position.set(width / 2 - 0.28, tailLightY - 0.04, tailLightZ - 0.022);
    bodyGroup.add(rTurnL, rTurnR);
  }

  // 4 Realistic Multi-Part Wheels: Lathe Tire, Barrel, Brake Disc, Caliper & Spoke Alloy Rim
  const tireHalfW = isSupercar || isGrandTourer ? 0.16 : isBakkie || isSuv ? 0.16 : 0.14;
  const tirePoints = [
    new THREE.Vector2(wheelRadius * 0.56, -tireHalfW * 0.9),
    new THREE.Vector2(wheelRadius * 0.88, -tireHalfW),
    new THREE.Vector2(wheelRadius, -tireHalfW * 0.78),
    new THREE.Vector2(wheelRadius, tireHalfW * 0.78),
    new THREE.Vector2(wheelRadius * 0.88, tireHalfW),
    new THREE.Vector2(wheelRadius * 0.56, tireHalfW * 0.9),
  ];
  const tireGeo = new THREE.LatheGeometry(tirePoints, 22);
  tireGeo.rotateZ(Math.PI / 2);

  const barrelGeo = new THREE.CylinderGeometry(wheelRadius * 0.56, wheelRadius * 0.56, tireHalfW * 1.65, 18);
  barrelGeo.rotateZ(Math.PI / 2);

  const discGeo = new THREE.CylinderGeometry(wheelRadius * 0.45, wheelRadius * 0.45, 0.035, 18);
  discGeo.rotateZ(Math.PI / 2);

  const lipGeo = new THREE.TorusGeometry(wheelRadius * 0.56, 0.022, 8, 22);
  lipGeo.rotateY(Math.PI / 2);

  const centerCapGeo = new THREE.CylinderGeometry(wheelRadius * 0.14, wheelRadius * 0.16, 0.05, 12);
  centerCapGeo.rotateZ(Math.PI / 2);

  const spokeCount = isLuxury || isGrandTourer || isSupercar || isPolice ? 10 : isGusheshe ? 8 : isBakkie || isSuv ? 6 : 8;
  const spokeLen = wheelRadius * 0.48;
  const spokeGeo = new THREE.BoxGeometry(
    0.032,
    spokeLen,
    isLuxury || isGrandTourer || isSupercar || isPolice ? 0.02 : isGusheshe ? 0.024 : isBakkie || isSuv ? 0.048 : 0.026
  );

  const wheelPositions: Array<{ pos: [number, number, number]; isFront: boolean; side: -1 | 1 }> = [
    { pos: [-width / 2 + 0.05, wheelRadius, frontAxleZ], isFront: true, side: -1 },
    { pos: [width / 2 - 0.05, wheelRadius, frontAxleZ], isFront: true, side: 1 },
    { pos: [-width / 2 + 0.05, wheelRadius, rearAxleZ], isFront: false, side: -1 },
    { pos: [width / 2 - 0.05, wheelRadius, rearAxleZ], isFront: false, side: 1 },
  ];

  for (const { pos, isFront, side } of wheelPositions) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(pos[0], pos[1], pos[2]);

    // Stationary brake caliper anchored to suspension knuckle
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.14, 0.1), caliperMat);
    caliper.position.set(side * 0.035, 0.04, -wheelRadius * 0.34);
    steerPivot.add(caliper);

    const wheel = new THREE.Mesh(tireGeo, tireMat);
    wheel.castShadow = true;

    const barrel = new THREE.Mesh(barrelGeo, trimMat);
    const disc = new THREE.Mesh(discGeo, rotorMat);
    disc.position.x = side * 0.035;

    const rimLip = new THREE.Mesh(lipGeo, rimMat);
    rimLip.position.x = side * (tireHalfW * 0.84);

    const centerCap = new THREE.Mesh(centerCapGeo, trimMat);
    centerCap.position.x = side * (tireHalfW * 0.82);

    wheel.add(barrel, disc, rimLip, centerCap);

    for (let s = 0; s < spokeCount; s++) {
      const angle = (s / spokeCount) * Math.PI * 2;
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      spoke.position.set(
        side * (tireHalfW * 0.8),
        Math.cos(angle) * (spokeLen * 0.52),
        Math.sin(angle) * (spokeLen * 0.52)
      );
      spoke.rotation.x = angle;
      wheel.add(spoke);
    }

    steerPivot.add(wheel);
    group.add(steerPivot);
    wheels.push(wheel);
    if (isFront) {
      frontSteerPivots.push(steerPivot);
    }
  }

  const headlightBeams = new THREE.Group();
  const beamGeo = getSharedHeadlightBeamGeo();
  const beamMat = getSharedHeadlightBeamMat();
  for (const side of [-1, 1]) {
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(side * (width / 2 - 0.34), Math.max(0.55, headLightY - 0.05), headLightZ + 0.06);
    headlightBeams.add(beam);
  }
  headlightBeams.visible = false;
  bodyGroup.add(headlightBeams);

  // Flat angled low-cost ground shadow beneath vehicle (golden-hour depth without shadow-map cost)
  const vehShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 1.28, length * 1.16),
    new THREE.MeshBasicMaterial({
      map: textures?.contactShadow ?? null,
      color: '#090d16',
      transparent: true,
      opacity: textures?.contactShadow ? 0.52 : 0.3,
      depthWrite: false,
    })
  );
  vehShadow.rotation.x = -Math.PI / 2;
  vehShadow.position.set(0.28, 0.035, -0.22);
  group.add(vehShadow);

  return {
    group,
    bodyGroup,
    wheels,
    frontSteerPivots,
    headlights,
    headLightMat,
    brakeLightMat,
    reverseLightMat,
    leftTurnMat,
    rightTurnMat,
    rimMat,
    wipers,
    leftDoorPivot,
    rightDoorPivot,
    steeringWheel,
    gearKnob,
    dentPanel,
    headlightBeams,
    sirenRedMat,
    sirenBlueMat,
    driverSeatOffset,
  };
}

export interface SkyDomeHandle {
  mesh: THREE.Mesh;
  uniforms: {
    uTopColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uTime: { value: number };
    uNightFactor: { value: number };
    uOvercast: { value: number };
    uLightning: { value: number };
  };
}

export interface TrafficLightHandle {
  ewRedMat: THREE.MeshStandardMaterial;
  ewAmberMat: THREE.MeshStandardMaterial;
  ewGreenMat: THREE.MeshStandardMaterial;
  nsRedMat: THREE.MeshStandardMaterial;
  nsAmberMat: THREE.MeshStandardMaterial;
  nsGreenMat: THREE.MeshStandardMaterial;
}

export interface AnimalHandle {
  type: 'lion' | 'elephant' | 'giraffe' | 'impala' | 'cow' | 'goat';
  group: THREE.Group;
  legs: THREE.Group[];
  homeX: number;
  homeZ: number;
  x: number;
  z: number;
  rotY: number;
  angle: number;
  radius: number;
  speed: number;
  phase: number;
  aiState?: 'graze' | 'wander' | 'pause' | 'flee';
  aiTimer?: number;
}

export interface PrivateJetHandle {
  def: JetDef;
  group: THREE.Group;
  cabinGroup: THREE.Group;
  doorPivot: THREE.Group;
  cockpitOffset: THREE.Vector3;
  cabinOffset: THREE.Vector3;
  doorOpen: boolean;
}

export function buildPrivateJetGroup(jetDef: JetDef, textures: WorldTextures): PrivateJetHandle {
  const group = new THREE.Group();
  const isLegend = jetDef.id === 'legend_jet';
  const scale = isLegend ? 1.28 : jetDef.id === 'big_jet' ? 1.08 : 0.88;

  const hullMat = new THREE.MeshPhysicalMaterial({
    color: jetDef.color,
    metalness: 0.35,
    roughness: 0.22,
    clearcoat: 0.9,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: jetDef.accentColor,
    metalness: isLegend ? 0.88 : 0.45,
    roughness: isLegend ? 0.18 : 0.32,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#0c4a6e',
    roughness: 0.08,
    metalness: 0.2,
    transparent: true,
    opacity: 0.55,
  });
  const seatMat = new THREE.MeshStandardMaterial({
    color: jetDef.goldSeats ? '#eab308' : '#1e293b',
    metalness: jetDef.goldSeats ? 0.85 : 0.12,
    roughness: jetDef.goldSeats ? 0.2 : 0.65,
  });
  const darkMetal = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.78, roughness: 0.32 });

  const fusLen = 11.5 * scale;
  const fusR = 1.25 * scale;

  // Main Cylindrical Fuselage & Tapered Nose + Tail
  const body = new THREE.Mesh(new THREE.CylinderGeometry(fusR, fusR, fusLen, 20), hullMat);
  body.rotation.x = Math.PI / 2;
  body.position.y = 2.0 * scale;
  body.castShadow = true;

  const nose = new THREE.Mesh(new THREE.ConeGeometry(fusR, 3.2 * scale, 20), hullMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 1.95 * scale, fusLen / 2 + 1.55 * scale);
  nose.castShadow = true;

  const cockpitGlass = new THREE.Mesh(new THREE.SphereGeometry(fusR * 0.92, 16, 12), glassMat);
  cockpitGlass.scale.set(0.92, 0.55, 1.35);
  cockpitGlass.position.set(0, 2.38 * scale, fusLen / 2 + 0.4 * scale);

  const tailCone = new THREE.Mesh(new THREE.ConeGeometry(fusR * 0.96, 3.0 * scale, 18), hullMat);
  tailCone.rotation.x = -Math.PI / 2;
  tailCone.position.set(0, 2.08 * scale, -fusLen / 2 - 1.4 * scale);

  // Racing Gold/Blue Livery Stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(fusR * 2.04, 0.22 * scale, fusLen * 0.92), accentMat);
  stripe.position.set(0, 1.92 * scale, 0);

  // Tail Fin & Horizontal Stabilizers
  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.22 * scale, 3.1 * scale, 2.4 * scale), accentMat);
  tailFin.position.set(0, 3.6 * scale, -fusLen / 2 - 0.5 * scale);
  tailFin.rotation.x = -0.32;
  const hStab = new THREE.Mesh(new THREE.BoxGeometry(4.8 * scale, 0.14 * scale, 1.4 * scale), hullMat);
  hStab.position.set(0, 4.7 * scale, -fusLen / 2 - 1.1 * scale);

  // Swept Main Wings + Winglets
  const wingGeo = new THREE.BoxGeometry(11.6 * scale, 0.18 * scale, 2.5 * scale);
  const wings = new THREE.Mesh(wingGeo, hullMat);
  wings.position.set(0, 1.35 * scale, -0.4 * scale);
  wings.castShadow = true;

  for (const sx of [-1, 1]) {
    const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.14 * scale, 1.1 * scale, 0.85 * scale), accentMat);
    winglet.position.set(sx * 5.75 * scale, 1.85 * scale, -0.9 * scale);
    winglet.rotation.z = sx * -0.25;
    // Twin Rear Turbofan Engines
    const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.46 * scale, 0.42 * scale, 2.3 * scale, 14), hullMat);
    nacelle.rotation.x = Math.PI / 2;
    nacelle.position.set(sx * (fusR + 0.52 * scale), 2.35 * scale, -fusLen * 0.36);
    const intake = new THREE.Mesh(new THREE.TorusGeometry(0.44 * scale, 0.06 * scale, 8, 16), accentMat);
    intake.position.set(sx * (fusR + 0.52 * scale), 2.35 * scale, -fusLen * 0.36 + 1.15 * scale);
    group.add(winglet, nacelle, intake);
  }

  // Tricycle Landing Gear
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.8 });
  for (const [gx, gz] of [
    [0, fusLen / 2 - 0.6 * scale],
    [-1.7 * scale, -0.8 * scale],
    [1.7 * scale, -0.8 * scale],
  ]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * scale, 0.08 * scale, 1.15 * scale, 8), darkMetal);
    strut.position.set(gx, 0.72 * scale, gz);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * scale, 0.32 * scale, 0.22 * scale, 12), wheelMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(gx, 0.32 * scale, gz);
    group.add(strut, wheel);
  }

  // Side Cabin Windows
  for (let i = -3; i <= 3; i++) {
    for (const sx of [-1, 1]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34 * scale, 0.52 * scale), glassMat);
      win.position.set(sx * fusR, 2.24 * scale, i * 1.15 * scale);
      group.add(win);
    }
  }

  // Retractable Airstair Entry Door
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-fusR - 0.05, 1.35 * scale, fusLen * 0.28);
  const airstair = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.55 * scale, 1.1 * scale), accentMat);
  airstair.position.set(-0.2, -0.45 * scale, 0);
  airstair.rotation.z = 0.62;
  doorPivot.add(airstair);

  // Luxury Walk-In Jet Cabin Interior (Seats, Carpet, Bed, TV, Kitchen, Shower)
  const cabinGroup = new THREE.Group();
  const carpet = new THREE.Mesh(
    new THREE.BoxGeometry(fusR * 1.3, 0.08, fusLen * 0.78),
    new THREE.MeshStandardMaterial({ color: isLegend ? '#7f1d1d' : '#1e3a8a', roughness: 0.9 })
  );
  carpet.position.set(0, 1.48 * scale, 0);
  cabinGroup.add(carpet);

  const pairCount = Math.min(5, Math.ceil(jetDef.seats / 4));
  for (let r = 0; r < pairCount; r++) {
    const rz = (r - pairCount / 2 + 0.5) * 1.35 * scale;
    for (const sx of [-1, 1]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42 * scale, 0.52 * scale, 0.48 * scale), seatMat);
      seat.position.set(sx * 0.55 * scale, 1.76 * scale, rz);
      cabinGroup.add(seat);
    }
  }

  if (jetDef.hasTv) {
    const cabinTv = new THREE.Mesh(
      new THREE.BoxGeometry(0.95 * scale, 0.55 * scale, 0.08),
      new THREE.MeshStandardMaterial({ color: '#020617', emissive: '#38bdf8', emissiveIntensity: 0.55 })
    );
    cabinTv.position.set(0, 2.35 * scale, fusLen * 0.32);
    cabinGroup.add(cabinTv);
  }
  if (jetDef.hasBed) {
    const bed = new THREE.Mesh(
      new THREE.BoxGeometry(0.85 * scale, 0.34 * scale, 1.65 * scale),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.8 })
    );
    bed.position.set(0.45 * scale, 1.7 * scale, -fusLen * 0.25);
    cabinGroup.add(bed);
  }
  if (jetDef.hasKitchen || jetDef.hasShower) {
    const galley = new THREE.Mesh(
      new THREE.BoxGeometry(0.68 * scale, 1.15 * scale, 0.95 * scale),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.45, roughness: 0.3 })
    );
    galley.position.set(-0.55 * scale, 2.0 * scale, -fusLen * 0.28);
    cabinGroup.add(galley);
  }

  // Nameplate Sign on Fuselage
  const jetSign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4 * scale, 0.65 * scale),
    new THREE.MeshBasicMaterial({
      map: createSignTexture(
        isLegend ? '{LEGEND KILLER} JET' : jetDef.name.toUpperCase(),
        `${jetDef.seats} SEATS · LIMPOPO SKY BOSS`,
        jetDef.color,
        isLegend ? '#fde047' : '#38bdf8'
      ),
    })
  );
  jetSign.rotation.y = -Math.PI / 2;
  jetSign.position.set(-fusR - 0.08, 2.52 * scale, 0.4 * scale);

  // Subtle ground shadow underneath jet
  const jetShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(11 * scale, 12 * scale),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    })
  );
  jetShadow.rotation.x = -Math.PI / 2;
  jetShadow.position.y = 0.03;

  group.add(
    body,
    nose,
    cockpitGlass,
    tailCone,
    stripe,
    tailFin,
    hStab,
    wings,
    doorPivot,
    cabinGroup,
    jetSign,
    jetShadow
  );

  return {
    def: jetDef,
    group,
    cabinGroup,
    doorPivot,
    cockpitOffset: new THREE.Vector3(0, 2.38 * scale, fusLen * 0.44),
    cabinOffset: new THREE.Vector3(0, 2.25 * scale, -0.4 * scale),
    doorOpen: false,
  };
}

export interface HouseDoorHandle {
  houseId: string;
  houseName: string;
  isPlayerHouse: boolean;
  ownerNpcId?: string;
  ownerName?: string;
  ownerRelationship?: NpcRelationship;
  cx: number;
  cz: number;
  groundY: number;
  halfW: number;
  halfD: number;
  doorHalfW: number;
  pivot: THREE.Group;
  open: boolean;
  openAngle: number;
  signMesh: THREE.Mesh;
  wallMat?: THREE.MeshStandardMaterial;
  gateSignMesh?: THREE.Mesh;
  bedPos: [number, number, number];
  couchPos: [number, number, number];
  tvPos: [number, number, number];
  kitchenPos: [number, number, number];
  bathPos: [number, number, number];
  wardrobePos: [number, number, number];
  gymPos?: [number, number, number];
  cinemaPos?: [number, number, number];
  officePos?: [number, number, number];
  poolPos?: [number, number, number];
  footballPos?: [number, number, number];
  helipadPos?: [number, number, number];
  jetPadPos?: [number, number, number];
}

export interface ShowroomCarHandle {
  dealershipId: string;
  salesmanName: string;
  vehicleId: string;
  x: number;
  z: number;
  mesh: THREE.Group;
}

export interface PlaygroundFixtureHandle {
  type: 'swing' | 'slide' | 'slip_slide' | 'playmat' | 'patio_table';
  label: string;
  x: number;
  z: number;
}

export interface WorldHandles {
  skyDome: SkyDomeHandle;
  roadMats: [THREE.MeshPhysicalMaterial, THREE.MeshPhysicalMaterial];
  streetLightMeshes: THREE.MeshStandardMaterial;
  towerMaterial: THREE.MeshPhysicalMaterial;
  cityFacadeMats: THREE.MeshStandardMaterial[];
  beaconMaterial: THREE.MeshStandardMaterial;
  waterNormal: THREE.CanvasTexture;
  trafficLights: TrafficLightHandle;
  braaiSmokeParticles: THREE.Points;
  checkpointGroup: THREE.Group;
  checkpointRing: THREE.Mesh;
  checkpointBeam: THREE.Mesh;
  poiMarkers: THREE.Mesh[];
  animals: AnimalHandle[];
  houseDoors: HouseDoorHandle[];
  showroomCars: ShowroomCarHandle[];
  footballMesh?: THREE.Mesh;
  footballHome?: [number, number, number];
  heliRotor?: THREE.Group;
  viaductTraffic?: Array<{ mesh: THREE.Object3D; dir: 1 | -1; speed: number; minX: number; maxX: number }>;
  skyAirliner?: { group: THREE.Group; angle: number };
  swayTrees?: Array<{ obj: THREE.Object3D; phase: number; amp: number }>;
  waveWaterMeshes?: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }>;
  swingPivots?: Array<{ pivot: THREE.Group; phase: number }>;
  playgroundFixtures?: PlaygroundFixtureHandle[];
}

export function buildSouthAfricanWorld(
  scene: THREE.Scene,
  textures: WorldTextures
): WorldHandles {
  const swayTrees: Array<{ obj: THREE.Object3D; phase: number; amp: number }> = [];
  const waveWaterMeshes: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }> = [];
  // 0. Atmospheric Procedural Sky Dome (Rayleigh + Mie sun halo + FBM clouds + moon + stars + lightning)
  const skyUniforms = {
    uTopColor: { value: new THREE.Color('#1d4ed8') },
    uHorizonColor: { value: new THREE.Color('#f97316') },
    uSunColor: { value: new THREE.Color('#fde68a') },
    uSunDir: { value: new THREE.Vector3(-0.6, 0.25, 0.5).normalize() },
    uTime: { value: 0 },
    uNightFactor: { value: 0 },
    uOvercast: { value: 0 },
    uLightning: { value: 0 },
  };

  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uTime;
      uniform float uNightFactor;
      uniform float uOvercast;
      uniform float uLightning;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.07 + vec2(13.7, 7.3);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        vec3 sunDir = normalize(uSunDir);
        float h = clamp(dir.y, 0.0, 1.0);

        // Rayleigh gradient + warm aerial horizon band scattering toward sun
        vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.44));
        float horizonBand = exp(-h * 9.5);
        col = mix(col, mix(uHorizonColor, uSunColor, 0.22 * (1.0 - uNightFactor)), horizonBand * 0.48);
        float sunDot = max(dot(dir, sunDir), 0.0);
        float horizonGlow = pow(1.0 - h, 4.8) * pow(sunDot, 2.6) * (1.0 - uNightFactor * 0.78);
        col += uSunColor * horizonGlow * 0.42;

        // Crisp Sun Disc & Physical Mie Corona Glow
        float sunVis = 1.0 - uOvercast * 0.90;
        col += uSunColor * (pow(sunDot, 12.0) * 0.28 + pow(sunDot, 84.0) * 0.46) * sunVis;
        col += uSunColor * smoothstep(0.9974, 0.9994, sunDot) * 1.65 * sunVis;

        // Crisp Moon disc opposite twilight / night sky
        vec3 moonDir = normalize(vec3(0.42, 0.52, -0.62));
        float moonDot = max(dot(dir, moonDir), 0.0);
        if (uNightFactor > 0.15) {
          float moonDisc = smoothstep(0.9978, 0.9992, moonDot);
          float moonHalo = pow(moonDot, 28.0) * 0.24;
          col += vec3(0.86, 0.91, 1.0) * (moonDisc * 1.4 + moonHalo) * uNightFactor * (1.0 - uOvercast * 0.85);
        }

        // High wispy cirrus veil + directional self-shadowed volumetric cumulus deck
        if (dir.y > 0.02) {
          vec2 cloudUv = dir.xz / (dir.y + 0.18) * 1.32 + vec2(uTime * 0.010, uTime * 0.004);
          // Wispy high-altitude cirrus streaks
          float cirrus = fbm(cloudUv * vec2(0.85, 2.6) + vec2(uTime * 0.005, 0.0));
          float cirrusMask = smoothstep(0.56, 0.84, cirrus) * smoothstep(0.05, 0.28, dir.y) * (1.0 - uOvercast * 0.7);
          vec3 cirrusCol = mix(uHorizonColor * 1.05, vec3(0.98, 0.96, 0.94), 0.55 - uNightFactor * 0.45);
          col = mix(col, cirrusCol, cirrusMask * (0.28 - uNightFactor * 0.14));

          // Lower sculptural cumulus with sun-offset self-shadowing
          float n = fbm(cloudUv * 2.05);
          float detail = fbm(cloudUv * 4.6 - vec2(uTime * 0.007, 0.0));
          float density = n * 0.70 + detail * 0.30;
          vec2 sunStep = normalize(sunDir.xz + vec2(0.0001)) * 0.065;
          float nSun = fbm((cloudUv + sunStep) * 2.05);
          float selfLit = clamp((n - nSun) * 2.8 + 0.52, 0.0, 1.0);

          float lowThresh = mix(0.49, 0.25, uOvercast);
          float highThresh = mix(0.75, 0.60, uOvercast);
          float cloudMask = smoothstep(lowThresh, highThresh, density) * smoothstep(0.02, 0.19, dir.y);
          float silverLining = smoothstep(0.38, 0.72, density) * pow(sunDot, 3.2) * (1.0 - uNightFactor * 0.72);
          vec3 cloudLit = mix(uHorizonColor * 1.08, vec3(1.0, 0.98, 0.95), 0.64 - uNightFactor * 0.50);
          vec3 cloudShadow = mix(uTopColor * 0.68, vec3(0.20, 0.25, 0.36), 0.58 + uOvercast * 0.34);
          vec3 cloudCol = mix(cloudShadow, cloudLit, smoothstep(0.18, 0.85, selfLit));
          cloudCol += uSunColor * silverLining * 0.52 * (1.0 - uOvercast * 0.52);
          cloudCol += vec3(0.65, 0.78, 1.0) * uLightning * 0.65;
          float cloudOpacity = mix(0.58 - uNightFactor * 0.24, 0.90 - uNightFactor * 0.16, uOvercast);
          col = mix(col, cloudCol, cloudMask * cloudOpacity);
        }

        // Crisp twinkling starfield at night (hidden when overcast)
        if (uNightFactor > 0.1 && uOvercast < 0.75 && dir.y > 0.08) {
          vec2 starUv = floor(dir.xz / (dir.y + 0.2) * 165.0);
          float hVal = hash(starUv);
          float s = step(0.9958, hVal);
          float twinkle = 0.72 + 0.28 * sin(uTime * 2.2 + hVal * 90.0);
          col += vec3(0.9, 0.95, 1.0) * s * twinkle * uNightFactor * (1.0 - uOvercast) * smoothstep(0.08, 0.4, dir.y);
        }

        // Subtle storm lightning sky flash
        col += vec3(0.62, 0.75, 1.0) * uLightning * 0.28;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDomeMesh = new THREE.Mesh(new THREE.SphereGeometry(920, 36, 22), skyMat);
  scene.add(skyDomeMesh);

  // 1. Displaced Highveld, Bushveld & Limpopo Terrain with Biome Vertex Colors + Normal Map
  const terrainGeo = new THREE.PlaneGeometry(1320, 1320, 140, 140);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  const terrColors = new Float32Array(posAttr.count * 3);
  const _cGrass = new THREE.Color('#c5cf9e');
  const _cOchre = new THREE.Color('#cfa074');
  const _cLush = new THREE.Color('#9ec488');
  const _cRock = new THREE.Color('#9c958d');
  const _cMix = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const hy = groundHeightAt(vx, vz);
    posAttr.setY(i, hy);

    // Subtle regional soil tinting (Tibane ochre earth, Mopani lush green, Mountain rocky slope)
    const tibaneBlend = Math.max(0, 1 - Math.hypot(vx + 115, vz - 95) / 160);
    const eastLush = THREE.MathUtils.clamp((vx - 110) / 220, 0, 1);
    const slopeFactor = THREE.MathUtils.clamp((hy - 2.0) / 14.0, 0, 1);
    _cMix.copy(_cGrass);
    _cMix.lerp(_cOchre, tibaneBlend * 0.65);
    _cMix.lerp(_cLush, eastLush * 0.55);
    _cMix.lerp(_cRock, slopeFactor * 0.78);
    terrColors[i * 3] = _cMix.r;
    terrColors[i * 3 + 1] = _cMix.g;
    terrColors[i * 3 + 2] = _cMix.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(terrColors, 3));
  terrainGeo.computeVertexNormals();
  const terrainMat = new THREE.MeshStandardMaterial({
    map: textures.grass,
    normalMap: textures.grassNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.0,
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  scene.add(terrain);

  // Letaba River (Mopani East) & Waterberg / Soutpansberg / Wolkberg Sculpted Mountains
  const riverMat = new THREE.MeshPhysicalMaterial({
    color: '#0284c7',
    normalMap: textures.waterNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.06,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.85,
  });
  const bankMat = new THREE.MeshStandardMaterial({
    color: '#d6bfa3',
    normalMap: textures.grassNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.9,
  });

  const letabaRiver = new THREE.Mesh(new THREE.PlaneGeometry(36, 760), riverMat);
  letabaRiver.rotation.x = -Math.PI / 2;
  letabaRiver.position.set(342, 0.08, 0);
  const letabaBank = new THREE.Mesh(new THREE.PlaneGeometry(48, 760), bankMat);
  letabaBank.rotation.x = -Math.PI / 2;
  letabaBank.position.set(342, 0.05, 0);
  scene.add(letabaBank, letabaRiver);

  // Soutpansberg (North), Wolkberg (East), and Waterberg (West) Sculpted Rocky Mountain Ridges
  const mountainMat = new THREE.MeshStandardMaterial({
    map: textures.rockTex,
    normalMap: textures.grassNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.03,
  });
  const _mBaseCol = new THREE.Color('#a68b6b');
  const _mMidCol = new THREE.Color('#78716c');
  const _mPeakCol = new THREE.Color('#a8a29e');

  const mountainSpecs: Array<[number, number, number, number, number, number]> = [
    [-260, -455, 84, 68, 1.8, 0.9],
    [-80, -465, 76, 60, 1.6, 0.9],
    [130, -460, 88, 72, 1.8, 0.9],
    [455, -240, 74, 62, 1.1, 1.6],
    [460, 120, 82, 66, 1.1, 1.8],
    [-465, 220, 86, 70, 1.1, 1.7],
    [-460, -140, 78, 58, 1.1, 1.6],
  ];
  mountainSpecs.forEach(([mx, mz, mr, mh, sx, sz], mIdx) => {
    const mGeo = new THREE.CylinderGeometry(mr * 0.14, mr, mh, 20, 8);
    const mPos = mGeo.attributes.position;
    const mColors = new Float32Array(mPos.count * 3);
    const cTmp = new THREE.Color();
    for (let i = 0; i < mPos.count; i++) {
      let x = mPos.getX(i);
      let y = mPos.getY(i);
      let z = mPos.getZ(i);
      const hNorm = THREE.MathUtils.clamp((y + mh * 0.5) / mh, 0, 1);
      const ang = Math.atan2(z, x);
      const ridgeNoise =
        Math.sin(ang * 5 + mIdx * 1.7) * 0.14 +
        Math.cos(ang * 9 + hNorm * 4.2 + mIdx) * 0.09 +
        Math.sin(hNorm * 7.0 + ang * 3.0) * 0.06;
      const radialScale = 1.0 + ridgeNoise * (1.0 - hNorm * 0.45);
      x *= radialScale;
      z *= radialScale;
      y += ridgeNoise * mh * 0.08 * hNorm;
      mPos.setXYZ(i, x, y, z);

      cTmp.copy(_mBaseCol).lerp(_mMidCol, smoothstepLocal(0.18, 0.62, hNorm));
      cTmp.lerp(_mPeakCol, smoothstepLocal(0.72, 1.0, hNorm));
      mColors[i * 3] = cTmp.r;
      mColors[i * 3 + 1] = cTmp.g;
      mColors[i * 3 + 2] = cTmp.b;
    }
    mGeo.setAttribute('color', new THREE.BufferAttribute(mColors, 3));
    mGeo.computeVertexNormals();
    const ridge = new THREE.Mesh(mGeo, mountainMat);
    ridge.scale.set(sx, 1, sz);
    ridge.position.set(mx, mh * 0.46, mz);
    scene.add(ridge);
  });

  function smoothstepLocal(e0: number, e1: number, x: number): number {
    const t = THREE.MathUtils.clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  // 2. Road Grid with High-Res Asphalt Bump + Roughness Maps & Clearcoat Grazing/Wet Sheen
  const roadMatX = new THREE.MeshPhysicalMaterial({
    map: textures.asphaltX,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.075,
    roughnessMap: textures.asphaltRoughness,
    roughness: 0.74,
    metalness: 0.08,
    clearcoat: 0.14,
    clearcoatRoughness: 0.36,
    envMapIntensity: 1.38,
  });
  const roadMatZ = new THREE.MeshPhysicalMaterial({
    map: textures.asphaltZ,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.075,
    roughnessMap: textures.asphaltRoughness,
    roughness: 0.74,
    metalness: 0.08,
    clearcoat: 0.14,
    clearcoatRoughness: 0.36,
    envMapIntensity: 1.38,
  });

  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalk,
    normalMap: textures.sidewalkNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.84,
    metalness: 0.04,
    envMapIntensity: 1.1,
  });

  ROAD_SEGMENTS.forEach((seg, idx) => {
    const geo = new THREE.PlaneGeometry(seg.width, seg.depth);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, seg.axis === 'x' ? roadMatX : roadMatZ);
    mesh.position.set(seg.x, 0.04 + idx * 0.002, seg.z);
    mesh.receiveShadow = true;
    scene.add(mesh);
  });

  // Raised Terracotta Red-Brick Sidewalks & Light-Grey Concrete Curbs along ALL 14 Roads (split cleanly at intersections)
  const swW = 2.6;
  const swH = 0.16;
  const curbW = 0.34;
  const curbH = 0.2;

  const xRoads = ROAD_SEGMENTS.filter((s) => s.axis === 'x').sort((a, b) => a.z - b.z);
  const zRoads = ROAD_SEGMENTS.filter((s) => s.axis === 'z').sort((a, b) => a.x - b.x);

  const splitIntervals = (minVal: number, maxVal: number, gaps: Array<[number, number]>) => {
    const out: Array<[number, number]> = [];
    let cursor = minVal;
    for (const [gs, ge] of gaps) {
      if (gs > cursor + 0.5) out.push([cursor, gs]);
      cursor = Math.max(cursor, ge);
    }
    if (maxVal > cursor + 0.5) out.push([cursor, maxVal]);
    return out;
  };

  const swBlocks: Array<{ x: number; z: number; sx: number; sz: number }> = [];
  const curbBlocks: Array<{ x: number; z: number; sx: number; sz: number }> = [];

  const zRoadGaps: Array<[number, number]> = zRoads.map((zr) => [
    zr.x - zr.width / 2 - swW,
    zr.x + zr.width / 2 + swW,
  ]);
  const xRoadGaps: Array<[number, number]> = xRoads.map((xr) => [
    xr.z - xr.depth / 2 - swW,
    xr.z + xr.depth / 2 + swW,
  ]);

  for (const xr of xRoads) {
    const segs = splitIntervals(xr.x - xr.width / 2, xr.x + xr.width / 2, zRoadGaps);
    for (const [s, e] of segs) {
      const len = e - s;
      const midX = (s + e) / 2;
      for (const side of [-1, 1]) {
        const zCenter = xr.z + side * (xr.depth / 2 + swW / 2);
        const zCurb = xr.z + side * (xr.depth / 2 + curbW / 2);
        swBlocks.push({ x: midX, z: zCenter, sx: len, sz: swW });
        curbBlocks.push({ x: midX, z: zCurb, sx: len, sz: curbW });
      }
    }
  }

  for (const zr of zRoads) {
    const segs = splitIntervals(zr.z - zr.depth / 2, zr.z + zr.depth / 2, xRoadGaps);
    for (const [s, e] of segs) {
      const len = e - s;
      const midZ = (s + e) / 2;
      for (const side of [-1, 1]) {
        const xCenter = zr.x + side * (zr.width / 2 + swW / 2);
        const xCurb = zr.x + side * (zr.width / 2 + curbW / 2);
        swBlocks.push({ x: xCenter, z: midZ, sx: swW, sz: len });
        curbBlocks.push({ x: xCurb, z: midZ, sx: curbW, sz: len });
      }
    }
  }

  // Clean square corner pads at every intersection so sidewalks join seamlessly
  for (const xr of xRoads) {
    for (const zr of zRoads) {
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const px = zr.x + sx * (zr.width / 2 + swW / 2);
          const pz = xr.z + sz * (xr.depth / 2 + swW / 2);
          swBlocks.push({ x: px, z: pz, sx: swW, sz: swW });
        }
      }
    }
  }

  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  const curbMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.78 });
  const swInst = new THREE.InstancedMesh(unitBoxGeo, sidewalkMat, swBlocks.length);
  swInst.receiveShadow = true;
  const curbInst = new THREE.InstancedMesh(unitBoxGeo, curbMat, curbBlocks.length);
  curbInst.receiveShadow = true;

  const dummyMat = new THREE.Matrix4();
  const dummyPos = new THREE.Vector3();
  const dummyQuat = new THREE.Quaternion();
  const dummyScale = new THREE.Vector3();

  swBlocks.forEach((b, i) => {
    dummyPos.set(b.x, swH / 2, b.z);
    dummyScale.set(b.sx, swH, b.sz);
    dummyMat.compose(dummyPos, dummyQuat, dummyScale);
    swInst.setMatrixAt(i, dummyMat);
  });
  curbBlocks.forEach((b, i) => {
    dummyPos.set(b.x, curbH / 2, b.z);
    dummyScale.set(b.sx, curbH, b.sz);
    dummyMat.compose(dummyPos, dummyQuat, dummyScale);
    curbInst.setMatrixAt(i, dummyMat);
  });
  swInst.instanceMatrix.needsUpdate = true;
  curbInst.instanceMatrix.needsUpdate = true;
  scene.add(swInst, curbInst);

  // Zebra Crosswalks at Major Intersections
  const cwMat = new THREE.MeshStandardMaterial({
    map: textures.crosswalk,
    transparent: true,
    roughness: 0.8,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  for (const [ix, iz] of TRAFFIC_SIGNAL_INTERSECTIONS) {
    const cwS = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.0), cwMat);
    cwS.rotation.x = -Math.PI / 2;
    cwS.position.set(ix, 0.07, iz + 10.5);
    const cwN = cwS.clone();
    cwN.position.set(ix, 0.07, iz - 10.5);
    const cwE = cwS.clone();
    cwE.rotation.z = Math.PI / 2;
    cwE.position.set(ix + 10.5, 0.07, iz);
    const cwW = cwE.clone();
    cwW.position.set(ix - 10.5, 0.07, iz);
    scene.add(cwS, cwN, cwE, cwW);
  }

  // 3. Synchronized Two-Phase Traffic Lights (East-West vs North-South)
  const ewRedMat = new THREE.MeshStandardMaterial({ color: '#450a0a', emissive: '#ef4444', emissiveIntensity: 0.08 });
  const ewAmberMat = new THREE.MeshStandardMaterial({ color: '#451a03', emissive: '#f59e0b', emissiveIntensity: 0.08 });
  const ewGreenMat = new THREE.MeshStandardMaterial({ color: '#052e16', emissive: '#22c55e', emissiveIntensity: 1.8 });

  const nsRedMat = new THREE.MeshStandardMaterial({ color: '#450a0a', emissive: '#ef4444', emissiveIntensity: 1.8 });
  const nsAmberMat = new THREE.MeshStandardMaterial({ color: '#451a03', emissive: '#f59e0b', emissiveIntensity: 0.08 });
  const nsGreenMat = new THREE.MeshStandardMaterial({ color: '#052e16', emissive: '#22c55e', emissiveIntensity: 0.08 });

  const poleMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    metalness: 0.78,
    roughness: 0.36,
  });

  const tlPoleGeo = new THREE.CylinderGeometry(0.14, 0.18, 5.2, 8);
  const tlHousingGeo = new THREE.BoxGeometry(0.42, 1.35, 0.42);
  const tlOrbGeo = new THREE.SphereGeometry(0.14, 10, 10);

  for (const [ix, iz] of TRAFFIC_SIGNAL_INTERSECTIONS) {
    // Diagonal corner posts with both N-S and E-W facing signal heads
    for (const [ox, oz] of [
      [10.2, 10.2],
      [-10.2, -10.2],
    ]) {
      const tlGroup = new THREE.Group();
      tlGroup.position.set(ix + ox, 0, iz + oz);
      const tlPole = new THREE.Mesh(tlPoleGeo, poleMat);
      tlPole.position.y = 2.6;
      const housing = new THREE.Mesh(tlHousingGeo, poleMat);
      housing.position.y = 4.9;
      tlGroup.add(tlPole, housing);

      // N-S facing orbs (visible along ±Z)
      for (const zFace of [-0.22, 0.22]) {
        const rOrb = new THREE.Mesh(tlOrbGeo, nsRedMat);
        rOrb.position.set(0, 5.28, zFace);
        const aOrb = new THREE.Mesh(tlOrbGeo, nsAmberMat);
        aOrb.position.set(0, 4.9, zFace);
        const gOrb = new THREE.Mesh(tlOrbGeo, nsGreenMat);
        gOrb.position.set(0, 4.52, zFace);
        tlGroup.add(rOrb, aOrb, gOrb);
      }

      // E-W facing orbs (visible along ±X)
      for (const xFace of [-0.22, 0.22]) {
        const rOrb = new THREE.Mesh(tlOrbGeo, ewRedMat);
        rOrb.position.set(xFace, 5.28, 0);
        const aOrb = new THREE.Mesh(tlOrbGeo, ewAmberMat);
        aOrb.position.set(xFace, 4.9, 0);
        const gOrb = new THREE.Mesh(tlOrbGeo, ewGreenMat);
        gOrb.position.set(xFace, 4.52, 0);
        tlGroup.add(rOrb, aOrb, gOrb);
      }

      scene.add(tlGroup);
    }
  }

  // Streetlights
  const streetLampBulbMat = new THREE.MeshStandardMaterial({
    color: '#fef3c7',
    emissive: '#f59e0b',
    emissiveIntensity: 0.25,
    roughness: 0.3,
  });

  const lampPositions: Array<[number, number]> = [
    [-140, 10.5], [-80, 10.5], [-20, 10.5], [40, 10.5], [100, 10.5], [160, 10.5],
    [-140, -10.5], [-20, -10.5], [40, -10.5], [150, -10.5],
    [-108, -60], [-108, 60], [-108, 140],
    [116, -60], [116, 60], [116, 140],
  ];
  const poleGeo = new THREE.CylinderGeometry(0.14, 0.18, 6.5, 8);
  const armGeo = new THREE.BoxGeometry(1.4, 0.12, 0.14);
  const bulbGeo = new THREE.BoxGeometry(0.55, 0.14, 0.3);

  for (const [lx, lz] of lampPositions) {
    const lampGroup = new THREE.Group();
    lampGroup.position.set(lx, 0, lz);
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = 3.25;
    const arm = new THREE.Mesh(armGeo, poleMat);
    arm.position.set(0.55, 6.4, 0);
    const bulb = new THREE.Mesh(bulbGeo, streetLampBulbMat);
    bulb.position.set(1.05, 6.3, 0);
    lampGroup.add(pole, arm, bulb);
    scene.add(lampGroup);
  }

  // 4. MALL OF THE NORTH (Polokwane)
  const mallGroup = new THREE.Group();
  mallGroup.position.set(0, 0, -69);
  const mallStoneMat = new THREE.MeshStandardMaterial({ color: '#d6cbb8', roughness: 0.78 });
  const mallGlassMat = new THREE.MeshPhysicalMaterial({
    color: '#0c4a6e',
    roughness: 0.08,
    metalness: 0.35,
    clearcoat: 1,
  });
  const mallBase = new THREE.Mesh(new THREE.BoxGeometry(72, 13, 48), mallStoneMat);
  mallBase.position.y = 6.5;
  mallBase.castShadow = true;
  mallBase.receiveShadow = true;
  const mallAtrium = new THREE.Mesh(new THREE.BoxGeometry(28, 15.5, 50.4), mallGlassMat);
  mallAtrium.position.y = 7.75;
  const mallCanopy = new THREE.Mesh(
    new THREE.BoxGeometry(34, 0.8, 8),
    new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.38, metalness: 0.35 })
  );
  mallCanopy.position.set(0, 5.2, 27);
  const mallSign = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 6),
    new THREE.MeshBasicMaterial({
      map: createSignTexture('MALL OF THE NORTH', 'POLOKWANE · FASHION · TRADITIONAL', '#0f172a', '#f59e0b'),
    })
  );
  mallSign.position.set(0, 11.2, 25.3);
  mallGroup.add(mallBase, mallAtrium, mallCanopy, mallSign);
  scene.add(mallGroup);

  // Mall Plaza Fountain
  const fountainGroup = new THREE.Group();
  fountainGroup.position.set(-28, 0, -34);
  const basin = new THREE.Mesh(
    new THREE.CylinderGeometry(4.2, 4.6, 0.7, 20),
    new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.6 })
  );
  basin.position.y = 0.35;
  const water = new THREE.Mesh(
    new THREE.CylinderGeometry(3.8, 3.8, 0.5, 24),
    new THREE.MeshPhysicalMaterial({
      color: '#0284c7',
      normalMap: textures.waterNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.06,
      clearcoat: 1,
    })
  );
  water.position.y = 0.42;
  const spire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.7, 2.4, 12),
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.4 })
  );
  spire.position.y = 1.2;
  fountainGroup.add(basin, water, spire);
  scene.add(fountainGroup);

  // 5. 5 WALK-IN GLASS CAR DEALERSHIPS ACROSS LIMPOPO (Polokwane, Tzaneen, Thohoyandou, Burgersfort, Bela-Bela)
  const showroomCars: ShowroomCarHandle[] = [];
  const showroomGlassMat = new THREE.MeshPhysicalMaterial({
    color: '#0c4a6e',
    roughness: 0.08,
    metalness: 0.25,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const plinthMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.35, metalness: 0.55 });
  const deskMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.45, metalness: 0.35 });

  for (const dealer of DEALERSHIP_CATALOG) {
    const [dx, , dz] = dealer.position;
    const { hw, hd, h, dhw, accent } = dealer.footprint;
    const dGroup = new THREE.Group();
    dGroup.position.set(dx, 0, dz);

    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(hw * 2 + 2, 0.2, hd * 2 + 2),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35, metalness: 0.25 })
    );
    floor.position.y = 0.1;
    floor.receiveShadow = true;

    const eastWall = new THREE.Mesh(new THREE.BoxGeometry(0.75, h, hd * 2), showroomGlassMat);
    eastWall.position.set(hw - 0.38, h / 2, 0);
    const northWall = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, h, 0.75), showroomGlassMat);
    northWall.position.set(0, h / 2, -hd + 0.38);
    const southWall = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, h, 0.75), showroomGlassMat);
    southWall.position.set(0, h / 2, hd - 0.38);

    const wingD = hd - dhw;
    const frontN = new THREE.Mesh(new THREE.BoxGeometry(0.75, h, wingD), showroomGlassMat);
    frontN.position.set(-hw + 0.38, h / 2, -hd + wingD / 2);
    const frontS = new THREE.Mesh(new THREE.BoxGeometry(0.75, h, wingD), showroomGlassMat);
    frontS.position.set(-hw + 0.38, h / 2, hd - wingD / 2);
    const lintel = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, Math.max(1.2, h - 4.8), dhw * 2),
      new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.6, roughness: 0.3 })
    );
    lintel.position.set(-hw + 0.38, 4.8 + Math.max(1.2, h - 4.8) / 2, 0);

    // Sleek White Overhanging Canopy Fascia + Crimson-Red Columns (Car Sim 2 Dealership Style)
    const canopyWhiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.25, metalness: 0.18 });
    const pillarRedMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.35, metalness: 0.25 });

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(hw * 2 + 4.4, 0.9, hd * 2 + 4.4),
      canopyWhiteMat
    );
    roof.position.y = h + 0.45;
    roof.castShadow = true;
    const upperCanopy = new THREE.Mesh(
      new THREE.BoxGeometry(hw * 2 + 3.0, 0.55, hd * 2 + 3.0),
      canopyWhiteMat
    );
    upperCanopy.position.y = h + 1.1;
    const neonTrim = new THREE.Mesh(
      new THREE.BoxGeometry(hw * 2 + 4.55, 0.26, hd * 2 + 4.55),
      new THREE.MeshStandardMaterial({ color: '#dc2626', emissive: accent, emissiveIntensity: 0.75 })
    );
    neonTrim.position.y = h + 0.05;

    const pillarGeo = new THREE.CylinderGeometry(0.42, 0.46, h, 14);
    for (const [px, pz] of [
      [-hw - 1.35, -hd - 1.35],
      [-hw - 1.35, hd + 1.35],
      [hw + 1.35, -hd - 1.35],
      [hw + 1.35, hd + 1.35],
      [-hw - 1.35, -dhw - 1.2],
      [-hw - 1.35, dhw + 1.2],
    ]) {
      const col = new THREE.Mesh(pillarGeo, pillarRedMat);
      col.position.set(px, h / 2, pz);
      col.castShadow = true;
      dGroup.add(col);
    }
    dGroup.add(upperCanopy);

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 3.8),
      new THREE.MeshBasicMaterial({
        map: createSignTexture(dealer.name.toUpperCase(), `WALK IN · BUY & TEST DRIVE · ${dealer.salesmanName.toUpperCase()}`, '#0f172a', accent),
      })
    );
    sign.rotation.y = -Math.PI / 2;
    sign.position.set(-hw - 0.55, Math.min(h - 0.5, 6.8), 0);

    // Reception desk + 3D Salesman inside the showroom
    const desk = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.05, 4.2), deskMat);
    desk.position.set(hw - 3.6, 0.62, 0);
    const salesmanRig = buildCharacterGroup(
      {
        ...CHARACTER_PRESETS[7].appearance,
        outfit: 'sandton_blazer',
        topColor: '#0f172a',
        pantsColor: '#1e293b',
        hasSunglasses: false,
      },
      textures.contactShadow,
      textures
    );
    salesmanRig.group.position.set(hw - 2.3, 0.2, 0);
    salesmanRig.group.rotation.y = -Math.PI / 2;

    const showLight = new THREE.PointLight('#f8fafc', 1.6, 36);
    showLight.position.set(0, h - 1.2, 0);

    dGroup.add(floor, eastWall, northWall, southWall, frontN, frontS, lintel, roof, neonTrim, sign, desk, salesmanRig.group, showLight);

    // Display up to 4 real 3D showroom cars parked on plinths inside the dealership!
    const showcaseIds = dealer.vehicleIds.slice(0, 4);
    const slots: Array<[number, number]> = [
      [-hw * 0.28, -hd * 0.45],
      [hw * 0.22, -hd * 0.45],
      [-hw * 0.28, hd * 0.45],
      [hw * 0.22, hd * 0.45],
    ];
    showcaseIds.forEach((vid, sIdx) => {
      const vDef = VEHICLE_CATALOG.find((v) => v.id === vid);
      if (!vDef) return;
      const [lx, lz] = slots[sIdx];
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.14, 18), plinthMat);
      pad.position.set(lx, 0.24, lz);
      const carRig = buildVehicleGroup(vDef, vDef.defaultColor, textures, 'sport');
      carRig.group.position.set(lx, 0.31, lz);
      carRig.group.rotation.y = lz < 0 ? 0.35 : Math.PI - 0.35;
      dGroup.add(pad, carRig.group);
      showroomCars.push({
        dealershipId: dealer.id,
        salesmanName: dealer.salesmanName,
        vehicleId: vDef.id,
        x: dx + lx,
        z: dz + lz,
        mesh: carRig.group,
      });
    });

    scene.add(dGroup);
  }

  // 6. POLOKWANE CBD CITY APARTMENT & OFFICE BLOCKS (Terracotta Brick & Forest-Green Facades + Curved Bays)
  const glassTowerMat = new THREE.MeshPhysicalMaterial({
    map: textures.buildingGlass,
    normalMap: textures.buildingNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    emissive: '#ffffff',
    emissiveMap: textures.buildingEmissive,
    emissiveIntensity: 0.55,
    roughness: 0.14,
    metalness: 0.82,
    clearcoat: 0.85,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.65,
  });
  const cityBrickMat = new THREE.MeshStandardMaterial({
    map: textures.cityBrickFacade,
    normalMap: textures.buildingNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    emissive: '#ffffff',
    emissiveMap: textures.cityFacadeEmissive,
    emissiveIntensity: 0.25,
    roughness: 0.58,
    metalness: 0.14,
    envMapIntensity: 1.15,
  });
  const cityGreenMat = new THREE.MeshStandardMaterial({
    map: textures.cityGreenFacade,
    normalMap: textures.buildingNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    emissive: '#ffffff',
    emissiveMap: textures.cityFacadeEmissive,
    emissiveIntensity: 0.25,
    roughness: 0.5,
    metalness: 0.22,
    envMapIntensity: 1.25,
  });
  const cityTrimMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.52, metalness: 0.08 });
  const beaconMaterial = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: '#ef4444',
    emissiveIntensity: 2.2,
    roughness: 0.25,
  });
  const towerConfigs = [
    { x: 137, z: -25, w: 30, d: 26, h: 36, cap: '#f59e0b', primary: cityBrickMat, bay: cityGreenMat },
    { x: 166, z: -23, w: 20, d: 22, h: 28, cap: '#38bdf8', primary: cityGreenMat, bay: cityBrickMat },
    { x: 138, z: 25, w: 32, d: 22, h: 26, cap: '#10b981', primary: cityBrickMat, bay: cityGreenMat },
    { x: 208, z: -20, w: 18, d: 20, h: 42, cap: '#f59e0b', primary: glassTowerMat, bay: cityBrickMat },
    { x: 208, z: 24, w: 18, d: 20, h: 31, cap: '#fb923c', primary: cityBrickMat, bay: cityGreenMat },
    { x: 167, z: 26, w: 16, d: 18, h: 35, cap: '#38bdf8', primary: glassTowerMat, bay: cityGreenMat },
    { x: 82, z: -28, w: 16, d: 20, h: 30, cap: '#f59e0b', primary: cityBrickMat, bay: cityGreenMat },
    { x: 82, z: 26, w: 16, d: 18, h: 25, cap: '#10b981', primary: cityGreenMat, bay: cityBrickMat },
    { x: 208, z: -82, w: 18, d: 18, h: 34, cap: '#38bdf8', primary: glassTowerMat, bay: cityBrickMat },
  ];
  for (const t of towerConfigs) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.d), t.primary);
    tower.position.set(t.x, t.h / 2, t.z);
    tower.castShadow = true;
    tower.receiveShadow = true;

    // Stepped curved architectural bays matching South African CBD city blocks
    const bayR = Math.min(t.w, t.d) * 0.28;
    const bayGeo = new THREE.CylinderGeometry(bayR, bayR, t.h - 0.5, 16);
    const bayL = new THREE.Mesh(bayGeo, t.bay);
    bayL.position.set(t.x - t.w * 0.28, (t.h - 0.5) / 2, t.z + t.d / 2 - bayR * 0.35);
    bayL.castShadow = true;
    const bayRMesh = new THREE.Mesh(bayGeo, t.bay);
    bayRMesh.position.set(t.x + t.w * 0.28, (t.h - 0.5) / 2, t.z - t.d / 2 + bayR * 0.35);
    bayRMesh.castShadow = true;

    const crown = new THREE.Mesh(new THREE.BoxGeometry(t.w + 1.0, 1.3, t.d + 1.0), cityTrimMat);
    crown.position.set(t.x, t.h + 0.65, t.z);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.3, 5, 8), poleMat);
    spire.position.set(t.x, t.h + 3.5, t.z);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), beaconMaterial);
    beacon.position.set(t.x, t.h + 6.1, t.z);
    scene.add(tower, bayL, bayRMesh, crown, spire, beacon);
  }

  // Iconic Johannesburg / Hillbrow-Style Telecommunications Sky Tower on Polokwane Skyline
  const skyTower = new THREE.Group();
  const towerConcreteMat = new THREE.MeshStandardMaterial({ color: '#b8afa2', roughness: 0.72, metalness: 0.1 });
  const towerBlueBandMat = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.35, metalness: 0.42 });
  const towerDeckMat = new THREE.MeshStandardMaterial({ color: '#181e2b', roughness: 0.42, metalness: 0.68 });
  const tShaft = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 2.55, 58, 16), towerConcreteMat);
  tShaft.position.y = 29;
  tShaft.castShadow = true;
  tShaft.receiveShadow = true;
  const tCollar = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.15, 6.2, 16), towerBlueBandMat);
  tCollar.position.y = 49.5;
  const tDeck1 = new THREE.Mesh(new THREE.CylinderGeometry(3.9, 3.0, 2.2, 16), towerDeckMat);
  tDeck1.position.y = 54;
  const tDeck2 = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 3.3, 2.5, 16), towerDeckMat);
  tDeck2.position.y = 56.8;
  const tMast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.48, 15.5, 10), poleMat);
  tMast.position.y = 65.8;
  const tBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.48, 10, 8), beaconMaterial);
  tBeacon.position.y = 73.8;
  skyTower.add(tShaft, tCollar, tDeck1, tDeck2, tMast, tBeacon);
  skyTower.position.set(208, 0, -48);
  scene.add(skyTower);

  // Wholesale Depot
  const depot = new THREE.Mesh(
    new THREE.BoxGeometry(28, 10, 33),
    new THREE.MeshStandardMaterial({
      color: '#475569',
      map: textures.corrugatedZinc,
      normalMap: textures.zincNormal,
      normalScale: new THREE.Vector2(0.6, 0.6),
      roughness: 0.68,
      metalness: 0.38,
    })
  );
  depot.position.set(162, 5, 121);
  depot.castShadow = true;
  scene.add(depot);

  // 7. TIBANE TAXI RANK & LIMPOPO BUSINESSES
  const rankGroup = new THREE.Group();
  rankGroup.position.set(-122, 0, 30);
  const rankRoof = new THREE.Mesh(
    new THREE.BoxGeometry(11, 0.45, 16),
    new THREE.MeshStandardMaterial({
      color: '#1d4ed8',
      map: textures.corrugatedZinc,
      roughness: 0.48,
      metalness: 0.35,
    })
  );
  rankRoof.position.y = 4.2;
  rankRoof.castShadow = true;
  rankGroup.add(rankRoof);
  for (const px of [-4.6, 4.6]) {
    for (const pz of [-6.8, 6.8]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 4.2, 8), poleMat);
      post.position.set(px, 2.1, pz);
      rankGroup.add(post);
    }
  }
  const rankSign = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 2.8),
    new THREE.MeshBasicMaterial({
      map: createSignTexture('TIBANE TAXI RANK', '150 LIMPOPO MISSIONS · FLEET HUB', '#1e3a8a', '#facc15'),
    })
  );
  rankSign.rotation.y = Math.PI / 2;
  rankSign.position.set(5.6, 4.4, 0);
  rankGroup.add(rankSign);
  scene.add(rankGroup);

  // Spaza Shop, Shisanyama, Tzaneen Farm, Burgersfort Mine, Bela-Bela Lodge
  for (const biz of BUSINESS_CATALOG) {
    const [bx, , bz] = biz.position;
    if (biz.id === 'car_wash' || biz.id === 'taxi_fleet') continue;
    const bizGroup = new THREE.Group();
    bizGroup.position.set(bx, 0, bz);
    const wallColor =
      biz.id === 'spaza_shop'
        ? '#0284c7'
        : biz.id === 'tzaneen_farm'
          ? '#15803d'
          : biz.id === 'burgersfort_mine'
            ? '#475569'
            : biz.id === 'bela_bela_resort'
              ? '#0d9488'
              : '#b91c1c';
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(26, 5.2, 20),
      new THREE.MeshStandardMaterial({ color: wallColor, map: textures.townshipWall, roughness: 0.85 })
    );
    box.position.y = 2.6;
    box.castShadow = true;
    box.receiveShadow = true;
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(27.5, 0.5, 21.5),
      new THREE.MeshStandardMaterial({
        color: '#64748b',
        map: textures.corrugatedZinc,
        roughness: 0.55,
        metalness: 0.45,
      })
    );
    roof.position.y = 5.4;
    const title =
      biz.id === 'spaza_shop'
        ? 'TIBANE SPAZA'
        : biz.id === 'tzaneen_farm'
          ? 'TZANEEN BANANA FARM'
          : biz.id === 'burgersfort_mine'
            ? 'BURGERSFORT MINE'
            : biz.id === 'bela_bela_resort'
              ? 'BELA-BELA LODGE'
              : 'SESHEGO SHISANYAMA';
    const sub =
      biz.id === 'spaza_shop'
        ? 'KOTA · AIRTIME · COLD DRINKS'
        : biz.id === 'tzaneen_farm'
          ? 'AVOCADOS · BANANAS · EXPORTS'
          : biz.id === 'burgersfort_mine'
            ? 'PLATINUM ORE · CHROME FLEET'
            : biz.id === 'bela_bela_resort'
              ? 'WARM BATHS · TOURISM'
              : 'BRAAI · SHISANYAMA · CAR WASH';
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 4),
      new THREE.MeshBasicMaterial({
        map: createSignTexture(title, sub, '#111827', '#f59e0b'),
      })
    );
    sign.position.set(0, 4.4, -10.2);
    sign.rotation.y = Math.PI;
    bizGroup.add(box, roof, sign);
    scene.add(bizGroup);
  }

  // Rising Shisanyama Braai Smoke Particles
  const smokeCount = 36;
  const smokePos = new Float32Array(smokeCount * 3);
  for (let i = 0; i < smokeCount; i++) {
    smokePos[i * 3] = -64 + (Math.random() - 0.5) * 3.5;
    smokePos[i * 3 + 1] = 1.2 + Math.random() * 8;
    smokePos[i * 3 + 2] = 52 + (Math.random() - 0.5) * 3.5;
  }
  const smokeGeo = new THREE.BufferGeometry();
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
  const smokeMat = new THREE.PointsMaterial({
    color: '#cbd5e1',
    size: 1.4,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  const braaiSmokeParticles = new THREE.Points(smokeGeo, smokeMat);
  scene.add(braaiSmokeParticles);

  // Walk-In 3D Furnished Houses: 20 Player Houses + 10 NPC Houses (ALL have hinged Openable Doors + Complete Interiors!)
  const houseDoors: HouseDoorHandle[] = [];
  const jojoMat = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.45 });
  const houseFloorMat = new THREE.MeshStandardMaterial({ color: '#d6d3d1', roughness: 0.6 });
  const houseWoodMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.7 });
  const houseDoorMat = new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.55 });
  const houseDuvetMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.8 });
  const houseSofaMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.78 });
  const houseRugMat = new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.9 });
  const showerGlassMat = new THREE.MeshPhysicalMaterial({ color: '#38bdf8', transparent: true, opacity: 0.35, roughness: 0.1 });
  const poolWaterMat = new THREE.MeshPhysicalMaterial({
    color: '#0ea5e9',
    normalMap: textures.waterNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.08,
    clearcoat: 1,
  });
  const handleBrassMat = new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.9, roughness: 0.2 });

  const houseWinFrameMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45 });
  const houseWinDarkMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.15, metalness: 0.65 });
  const houseWinLitMat = new THREE.MeshStandardMaterial({
    color: '#fef3c7',
    emissive: '#f59e0b',
    emissiveIntensity: 0.45,
    roughness: 0.2,
    metalness: 0.35,
  });
  const houseFenceMat = new THREE.MeshStandardMaterial({ color: '#57534e', roughness: 0.85 });
  const houseDrivewayMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.92 });
  const houseMailboxMat = new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.45, metalness: 0.3 });
  const houseBushMat = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.92 });
  const houseSolarMat = new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.2, metalness: 0.72 });
  const houseChimneyCapMat = new THREE.MeshStandardMaterial({ color: '#292524', roughness: 0.7 });
  const houseBushGeo = new THREE.IcosahedronGeometry(0.65, 0);
  const houseShadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const houseWallPalette = ['#f1f5f9', '#fef3c7', '#e2e8f0', '#ffedd5', '#dcfce7', '#e0f2fe'];

  let castleFootballMesh: THREE.Mesh | undefined;
  let castleFootballHome: [number, number, number] | undefined;
  let castleHeliRotor: THREE.Group | undefined;

  const buildFurnishedHouse = (opts: {
    id: string;
    name: string;
    pos: [number, number, number];
    spec: { hw: number; hd: number; h: number; dhw: number; wall: string; roof: string };
    isPlayerHouse: boolean;
    style?: HouseDef['style'];
    price?: number;
    ownerNpcId?: string;
    ownerName?: string;
    ownerRelationship?: NpcRelationship;
  }) => {
    const { id, name, pos, spec, isPlayerHouse, style, price, ownerNpcId, ownerName, ownerRelationship } = opts;
    const [cx, , cz] = pos;
    const groundY = groundHeightAt(cx, cz);
    const isCastle = id === 'polokwane_castle';
    const hg = new THREE.Group();
    hg.position.set(cx, groundY, cz);

    const isSuburbanOrCity = style !== 'shack' && style !== 'rdp';
    const roofPalette = ['#b45309', '#15803d', '#1d4ed8', '#991b1b', '#0f766e'];
    const idHash = id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const pitchedRoofColor =
      spec.roof === '#64748b' || spec.roof === '#475569' || spec.roof === '#334155'
        ? roofPalette[idHash % roofPalette.length]
        : spec.roof;
    const variedWallColor =
      isSuburbanOrCity && !isCastle ? houseWallPalette[idHash % houseWallPalette.length] : spec.wall;

    // Simple low-cost flat ground shadow under footprint
    const footShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(spec.hw * 2.45, spec.hd * 2.45),
      houseShadowMat
    );
    footShadow.rotation.x = -Math.PI / 2;
    footShadow.position.set(0.4, 0.03, 0.4);
    hg.add(footShadow);

    const wallMat = new THREE.MeshStandardMaterial({
      color: variedWallColor,
      map: isSuburbanOrCity ? textures.townshipWall : textures.corrugatedZinc,
      normalMap: isSuburbanOrCity ? textures.sidewalkNormal : textures.zincNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.82,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: isSuburbanOrCity ? pitchedRoofColor : spec.roof,
      map: textures.corrugatedZinc,
      normalMap: textures.zincNormal,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughness: 0.52,
      metalness: 0.22,
    });
    const wt = 0.75;

    const floor = new THREE.Mesh(new THREE.BoxGeometry(spec.hw * 2, 0.16, spec.hd * 2), houseFloorMat);
    floor.position.y = 0.08;
    floor.receiveShadow = true;
    hg.add(floor);

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(spec.hw * 2, spec.h, wt), wallMat);
    backWall.position.set(0, spec.h / 2, spec.hd - wt / 2);
    backWall.castShadow = true;
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wt, spec.h, spec.hd * 2), wallMat);
    leftWall.position.set(-spec.hw + wt / 2, spec.h / 2, 0);
    leftWall.castShadow = true;
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(wt, spec.h, spec.hd * 2), wallMat);
    rightWall.position.set(spec.hw - wt / 2, spec.h / 2, 0);
    rightWall.castShadow = true;
    hg.add(backWall, leftWall, rightWall);

    const wingW = spec.hw - spec.dhw;
    if (wingW > 0.2) {
      const fLeft = new THREE.Mesh(new THREE.BoxGeometry(wingW, spec.h, wt), wallMat);
      fLeft.position.set(-spec.hw + wingW / 2, spec.h / 2, -spec.hd + wt / 2);
      const fRight = new THREE.Mesh(new THREE.BoxGeometry(wingW, spec.h, wt), wallMat);
      fRight.position.set(spec.hw - wingW / 2, spec.h / 2, -spec.hd + wt / 2);
      hg.add(fLeft, fRight);
    }
    const lintelH = Math.max(0.4, spec.h - 3.3);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(spec.dhw * 2, lintelH, wt), wallMat);
    lintel.position.set(0, 3.3 + lintelH / 2, -spec.hd + wt / 2);
    hg.add(lintel);

    // Recessed framed windows (some softly lit amber for lived-in warmth!)
    const sideWinZ = isSuburbanOrCity ? [-spec.hd * 0.42, spec.hd * 0.42] : [0];
    for (const side of [-1, 1]) {
      sideWinZ.forEach((wz, wi) => {
        const isLit = (idHash + wi + (side > 0 ? 1 : 0)) % 3 === 0;
        const wf = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.52, 1.82), houseWinFrameMat);
        wf.position.set(side * (spec.hw + 0.03), spec.h * 0.56, wz);
        const wg = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 1.24, 1.52),
          isLit ? houseWinLitMat : houseWinDarkMat
        );
        wg.position.set(side * (spec.hw + 0.08), spec.h * 0.56, wz);
        const sill = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 1.98), houseFloorMat);
        sill.position.set(side * (spec.hw + 0.1), spec.h * 0.56 - 0.78, wz);
        hg.add(wf, wg, sill);
      });
    }
    if (isSuburbanOrCity) {
      [-spec.hw * 0.45, spec.hw * 0.45].forEach((wx, wi) => {
        const isLit = (idHash + wi) % 2 === 0;
        const wf = new THREE.Mesh(new THREE.BoxGeometry(1.82, 1.52, 0.22), houseWinFrameMat);
        wf.position.set(wx, spec.h * 0.56, spec.hd + 0.03);
        const wg = new THREE.Mesh(
          new THREE.BoxGeometry(1.52, 1.24, 0.14),
          isLit ? houseWinLitMat : houseWinDarkMat
        );
        wg.position.set(wx, spec.h * 0.56, spec.hd + 0.08);
        hg.add(wf, wg);
      });
    }

    // Door frame + front steps
    for (const side of [-1, 1]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.36, 0.28), houseWinFrameMat);
      jamb.position.set(side * (spec.dhw + 0.06), 1.68, -spec.hd - 0.02);
      hg.add(jamb);
    }
    const doorHead = new THREE.Mesh(new THREE.BoxGeometry(spec.dhw * 2 + 0.3, 0.2, 0.32), houseWinFrameMat);
    doorHead.position.set(0, 3.34, -spec.hd - 0.02);
    const stepTop = new THREE.Mesh(new THREE.BoxGeometry(spec.dhw * 2 + 1.0, 0.18, 0.9), houseFloorMat);
    stepTop.position.set(0, 0.09, -spec.hd - 0.45);
    const stepLow = new THREE.Mesh(new THREE.BoxGeometry(spec.dhw * 2 + 1.4, 0.1, 1.4), houseDrivewayMat);
    stepLow.position.set(0, 0.05, -spec.hd - 0.85);
    hg.add(doorHead, stepTop, stepLow);

    // Hinged Openable 3D Front Door!
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-spec.dhw, 0.16, -spec.hd + wt / 2);
    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(spec.dhw * 2 - 0.1, 3.12, 0.16), houseDoorMat);
    doorLeaf.position.set(spec.dhw, 1.56, 0);
    doorLeaf.castShadow = true;
    const doorKnob = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), handleBrassMat);
    doorKnob.position.set(spec.dhw * 2 - 0.35, 1.45, -0.11);
    doorPivot.add(doorLeaf, doorKnob);
    hg.add(doorPivot);

    if (style === 'mansion') {
      const eaveSlab = new THREE.Mesh(new THREE.BoxGeometry(spec.hw * 2 + 1.2, 0.36, spec.hd * 2 + 1.2), wallMat);
      eaveSlab.position.y = spec.h + 0.18;
      const f2 = new THREE.Mesh(new THREE.BoxGeometry(spec.hw * 1.4, 3.8, spec.hd * 1.3), mallGlassMat);
      f2.position.y = spec.h + 2.25;
      const hipRoof = new THREE.Mesh(new THREE.ConeGeometry(Math.SQRT1_2, 2.5, 4), roofMat);
      hipRoof.rotation.y = Math.PI / 4;
      hipRoof.scale.set(spec.hw * 1.55, 1, spec.hd * 1.45);
      hipRoof.position.y = spec.h + 5.4;
      hipRoof.castShadow = true;
      // 10-Car Side Garage Bay beside Mansion
      const garageRoof = new THREE.Mesh(new THREE.BoxGeometry(14, 0.45, 14), roofMat);
      garageRoof.position.set(spec.hw + 8.5, 3.6, -2);
      const garageFloor = new THREE.Mesh(new THREE.BoxGeometry(14, 0.14, 14), houseFloorMat);
      garageFloor.position.set(spec.hw + 8.5, 0.07, -2);
      hg.add(eaveSlab, f2, hipRoof, garageRoof, garageFloor);
    } else if (isSuburbanOrCity) {
      const eave = new THREE.Mesh(new THREE.BoxGeometry(spec.hw * 2 + 1.4, 0.24, spec.hd * 2 + 1.4), wallMat);
      eave.position.y = spec.h + 0.12;
      const hipRoof = new THREE.Mesh(new THREE.ConeGeometry(Math.SQRT1_2, idHash % 2 === 0 ? 2.8 : 2.3, 4), roofMat);
      hipRoof.rotation.y = Math.PI / 4;
      hipRoof.scale.set(spec.hw * 2 + 1.8, 1, spec.hd * 2 + 1.8);
      hipRoof.position.y = spec.h + 1.48;
      hipRoof.castShadow = true;
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.55, 0.85), houseFloorMat);
      chimney.position.set(spec.hw * 0.42, spec.h + 1.9, spec.hd * 0.35);
      const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.18, 1.1), houseChimneyCapMat);
      chimneyCap.position.set(spec.hw * 0.42, spec.h + 2.72, spec.hd * 0.35);
      hg.add(eave, hipRoof, chimney, chimneyCap);
      if (idHash % 3 === 0) {
        const solar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 1.4), houseSolarMat);
        solar.position.set(-spec.hw * 0.32, spec.h + 1.58, -spec.hd * 0.36);
        solar.rotation.x = -0.32;
        hg.add(solar);
      }
    } else {
      // Slightly pitched corrugated tin roof with overhanging eaves + flue pipe
      const pitchedRoof = new THREE.Mesh(
        new THREE.BoxGeometry(spec.hw * 2 + 1.4, 0.28, spec.hd * 2 + 1.6),
        roofMat
      );
      pitchedRoof.position.set(0, spec.h + 0.36, 0);
      pitchedRoof.rotation.x = 0.08;
      pitchedRoof.castShadow = true;
      const flue = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.1, 8), houseChimneyCapMat);
      flue.position.set(spec.hw * 0.48, spec.h + 0.9, spec.hd * 0.35);
      hg.add(pitchedRoof, flue);
    }

    // Yard details: driveway apron, decorative low front fence with gate opening, mailbox & entrance bushes
    if (!isCastle) {
      const driveW = Math.min(spec.hw * 1.1, 4.2);
      const driveway = new THREE.Mesh(new THREE.BoxGeometry(driveW, 0.06, 3.6), houseDrivewayMat);
      driveway.position.set(0, 0.03, -spec.hd - 2.65);
      driveway.receiveShadow = true;
      hg.add(driveway);

      const gateHalf = spec.dhw + 1.15;
      const fenceZ = -spec.hd - 2.35;
      for (const side of [-1, 1]) {
        const span = Math.max(0.6, spec.hw - gateHalf);
        const cxFence = side * (gateHalf + span / 2);
        const railTop = new THREE.Mesh(new THREE.BoxGeometry(span, 0.1, 0.1), houseFenceMat);
        railTop.position.set(cxFence, 0.85, fenceZ);
        const railBot = new THREE.Mesh(new THREE.BoxGeometry(span, 0.1, 0.1), houseFenceMat);
        railBot.position.set(cxFence, 0.42, fenceZ);
        const postOuter = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, 0.16), houseFenceMat);
        postOuter.position.set(side * (gateHalf + span), 0.52, fenceZ);
        const postGate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.15, 0.18), houseFenceMat);
        postGate.position.set(side * gateHalf, 0.57, fenceZ);
        hg.add(railTop, railBot, postOuter, postGate);

        const bush = new THREE.Mesh(houseBushGeo, houseBushMat);
        const bScale = 0.85 + ((idHash + (side > 0 ? 3 : 0)) % 4) * 0.12;
        bush.scale.set(bScale, bScale * 0.78, bScale);
        bush.position.set(side * (spec.dhw + 1.55), 0.46 * bScale, -spec.hd - 0.95);
        hg.add(bush);
      }

      // Roadside mailbox beside front gate
      const mbX = (idHash % 2 === 0 ? 1 : -1) * (gateHalf + 0.55);
      const mbPost = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, 0.1), houseFenceMat);
      mbPost.position.set(mbX, 0.48, fenceZ - 0.25);
      const mbBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.44), houseMailboxMat);
      mbBox.position.set(mbX, 1.0, fenceZ - 0.25);
      hg.add(mbPost, mbBox);
    }

    if (style === 'mansion' || style === 'lodge') {
      // Outdoor Swimming Pool beside Bela-Bela Lodge & Polokwane Mansions
      const poolDeck = new THREE.Mesh(new THREE.BoxGeometry(11, 0.14, 7.5), houseFloorMat);
      poolDeck.position.set(-spec.hw - 7.0, 0.07, 1.5);
      const poolWater = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.12, 5.8), poolWaterMat);
      poolWater.position.set(-spec.hw - 7.0, 0.14, 1.5);
      hg.add(poolDeck, poolWater);
    }

    const signSub = isCastle
      ? 'BUY R9M FOREVER OR RENT R6,000/MO'
      : isPlayerHouse
        ? price && price > 0
          ? `FOR SALE · R ${price.toLocaleString('en-ZA')}`
          : 'YOUR HOME · OPEN DOOR'
        : `PRIVATE: ${ownerName?.toUpperCase() || 'RESIDENT'} · KNOCK FIRST`;
    const signMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(isCastle ? 9.5 : 6.2, isCastle ? 1.8 : 1.3),
      new THREE.MeshBasicMaterial({
        map: createSignTexture(name.toUpperCase(), signSub, isPlayerHouse ? '#0f172a' : '#450a0a', '#fbbf24'),
      })
    );
    signMesh.position.set(0, Math.min(spec.h - 0.3, 4.4), -spec.hd - 0.12);
    signMesh.rotation.y = Math.PI;
    hg.add(signMesh);

    // Complete Interior Rooms: Bedroom (Bed + Wardrobe), Lounge (Sofa + TV), Kitchen, Bathroom Shower
    const rug = new THREE.Mesh(new THREE.BoxGeometry(spec.hw * 0.85, 0.04, spec.hd * 0.7), houseRugMat);
    rug.position.set(0, 0.18, 0.4);

    const bedX = -spec.hw + 2.6;
    const bedZ = spec.hd - 2.6;
    const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.4, 3.4), houseWoodMat);
    bedFrame.position.set(bedX, 0.36, bedZ);
    const bedHeadboard = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.15, 0.18), houseWoodMat);
    bedHeadboard.position.set(bedX, 0.92, spec.hd - 4.25);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.32, 3.1), houseDuvetMat);
    mattress.position.set(bedX, 0.68, bedZ);
    const duvetCover = new THREE.Mesh(
      new THREE.BoxGeometry(2.64, 0.16, 2.05),
      new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.78 })
    );
    duvetCover.position.set(bedX, 0.84, bedZ + 0.52);
    const pillowL = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.18, 0.62), houseDuvetMat);
    pillowL.position.set(bedX - 0.62, 0.92, spec.hd - 3.82);
    const pillowR = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.18, 0.62), houseDuvetMat);
    pillowR.position.set(bedX + 0.62, 0.92, spec.hd - 3.82);

    const wardX = -spec.hw + 1.5;
    const wardZ = -0.6;
    const wardrobe = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.4, 2.2), houseWoodMat);
    wardrobe.position.set(wardX, 1.36, wardZ);

    // Suitable cozy 3D Sofa facing the Living Room TV (with backrest, armrests, cushions & throw pillows)
    const sofaX = spec.hw - 2.8;
    const sofaZ = 1.45;
    const sofa = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.48, 1.28), houseSofaMat);
    sofa.position.set(sofaX, 0.4, sofaZ);
    const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.72, 0.28), houseSofaMat);
    sofaBack.position.set(sofaX, 0.86, sofaZ + 0.52);
    const sofaArmL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.64, 1.28), houseSofaMat);
    sofaArmL.position.set(sofaX - 1.56, 0.58, sofaZ);
    const sofaArmR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.64, 1.28), houseSofaMat);
    sofaArmR.position.set(sofaX + 1.56, 0.58, sofaZ);
    const cushionAccentMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.72 });
    const sofaPillowL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.2), cushionAccentMat);
    sofaPillowL.position.set(sofaX - 1.15, 0.76, sofaZ + 0.28);
    sofaPillowL.rotation.z = 0.14;
    const sofaPillowR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.2), cushionAccentMat);
    sofaPillowR.position.set(sofaX + 1.15, 0.76, sofaZ + 0.28);
    sofaPillowR.rotation.z = -0.14;
    const table = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.42, 1.1), houseWoodMat);
    table.position.set(sofaX, 0.37, -0.4);
    const tvZ = -1.9;
    const tvW = style === 'mansion' ? 3.8 : 2.3;
    const tvH = style === 'mansion' ? 2.0 : 1.25;
    const tvConsole = new THREE.Mesh(
      new THREE.BoxGeometry(tvW + 0.55, 0.58, 0.58),
      houseWoodMat
    );
    tvConsole.position.set(sofaX, 0.45, tvZ);
    const tvBezel = new THREE.Mesh(
      new THREE.BoxGeometry(tvW + 0.16, tvH + 0.16, 0.12),
      new THREE.MeshStandardMaterial({ color: '#090d14', roughness: 0.35, metalness: 0.65 })
    );
    tvBezel.position.set(sofaX, 1.85, tvZ - 0.02);
    const tv = new THREE.Mesh(
      new THREE.BoxGeometry(tvW, tvH, 0.14),
      new THREE.MeshStandardMaterial({ color: '#020617', emissive: '#38bdf8', emissiveIntensity: 0.65 })
    );
    tv.position.set(sofaX, 1.85, tvZ);
    const tvSoundbar = new THREE.Mesh(
      new THREE.BoxGeometry(tvW * 0.72, 0.14, 0.18),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.5 })
    );
    tvSoundbar.position.set(sofaX, 0.82, tvZ + 0.06);

    const kitX = 1.6;
    const kitZ = spec.hd - 1.35;
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.0, 0.95), houseWoodMat);
    counter.position.set(kitX - 0.55, 0.66, kitZ);
    const sinkBasin = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.08, 0.62),
      new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.7, roughness: 0.25 })
    );
    sinkBasin.position.set(kitX - 0.85, 1.18, kitZ);
    const stoveUnit = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 1.0, 0.95),
      new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.5, roughness: 0.35 })
    );
    stoveUnit.position.set(kitX + 1.05, 0.66, kitZ);
    const burnerMat = new THREE.MeshStandardMaterial({
      color: '#111827',
      emissive: '#ea580c',
      emissiveIntensity: 0.65,
      roughness: 0.4,
    });
    const burner1 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 12), burnerMat);
    burner1.position.set(kitX + 0.82, 1.18, kitZ - 0.18);
    const burner2 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 12), burnerMat);
    burner2.position.set(kitX + 1.28, 1.18, kitZ + 0.18);
    const potMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.8, roughness: 0.2 });
    const cookPot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.26, 12), potMat);
    cookPot.position.set(kitX + 0.82, 1.33, kitZ - 0.18);
    const cookPan = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.08, 12), stoveUnit.material);
    cookPan.position.set(kitX + 1.28, 1.24, kitZ + 0.18);

    const fridge = new THREE.Mesh(
      new THREE.BoxGeometry(1.0, 2.1, 0.95),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.4, roughness: 0.3 })
    );
    fridge.position.set(kitX + 2.2, 1.2, kitZ);

    const bathX = spec.hw - 1.6;
    const bathZ = spec.hd - 1.5;
    const showerStall = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.2, 1.6), showerGlassMat);
    showerStall.position.set(bathX, 1.26, bathZ);

    const jojo = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 2.1, 10), jojoMat);
    jojo.position.set(spec.hw + 1.1, 1.05, -spec.hd + 2.2);

    const warmBulb = new THREE.PointLight('#fbbf24', 1.4, 22);
    warmBulb.position.set(0, spec.h - 0.8, 0.5);

    // Extra Wave B Features for THE BIGGEST HOUSE IN ALL OF LIMPOPO (Polokwane Hilltop Castle)
    let gateSignMesh: THREE.Mesh | undefined;
    let gymPos: [number, number, number] | undefined;
    let cinemaPos: [number, number, number] | undefined;
    let officePos: [number, number, number] | undefined;
    let poolPos: [number, number, number] | undefined;
    let footballPos: [number, number, number] | undefined;
    let helipadPos: [number, number, number] | undefined;
    let jetPadPos: [number, number, number] | undefined;

    if (isCastle) {
      const darkSteel = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.8, roughness: 0.3 });
      const goldTrim = new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.9, roughness: 0.2 });

      // Downstairs Cinema Room (screen + 4 red velvet chairs) on West interior wing
      const cinX = -10.5;
      const cinZ = 2.0;
      const cinemaScreen = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 2.6, 5.2),
        new THREE.MeshStandardMaterial({ color: '#020617', emissive: '#6366f1', emissiveIntensity: 0.65 })
      );
      cinemaScreen.position.set(cinX - 3.6, 2.2, cinZ);
      hg.add(cinemaScreen);
      for (const czOff of [-1.4, 0, 1.4]) {
        const chair = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 0.85, 1.0),
          new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.75 })
        );
        chair.position.set(cinX, 0.55, cinZ + czOff);
        hg.add(chair);
      }
      cinemaPos = [cx + cinX, groundY + 0.2, cz + cinZ];

      // Downstairs Home Gym (rack + bench + barbell) on North-West interior
      const gymX = -6.0;
      const gymZ = -7.5;
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.5, 0.8), darkSteel);
      bench.position.set(gymX, 0.4, gymZ);
      const barbell = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.8, 8), goldTrim);
      barbell.position.set(gymX, 1.35, gymZ);
      for (const wx of [-1.25, 1.25]) {
        const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.14, 12), darkSteel);
        plate.rotation.z = Math.PI / 2;
        plate.position.set(gymX + wx, 1.35, gymZ);
        hg.add(plate);
      }
      hg.add(bench, barbell);
      gymPos = [cx + gymX, groundY + 0.2, cz + gymZ];

      // Upstairs 2nd Floor Interior (10 Bedrooms + 10 Bathrooms + Balcony overlooking Polokwane + Office)
      const f2FloorY = spec.h + 0.55;
      const upFloor = new THREE.Mesh(new THREE.BoxGeometry(spec.hw * 1.4, 0.2, spec.hd * 1.3), houseFloorMat);
      upFloor.position.set(0, f2FloorY, 0);
      const officeDesk = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.9, 1.3), houseWoodMat);
      officeDesk.position.set(5.5, f2FloorY + 0.55, -2.5);
      const officePc = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.85, 0.12),
        new THREE.MeshStandardMaterial({ color: '#020617', emissive: '#22c55e', emissiveIntensity: 0.65 })
      );
      officePc.position.set(5.5, f2FloorY + 1.4, -2.6);
      // 10 Miniature Suite Beds & Bathrooms visible on Upstairs Floor + Terrace Balcony Rail
      for (let bIdx = 0; bIdx < 10; bIdx++) {
        const bx = -10 + (bIdx % 5) * 4.5;
        const bz = bIdx < 5 ? -6.5 : 5.5;
        const suiteBed = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.35, 2.2), houseDuvetMat);
        suiteBed.position.set(bx, f2FloorY + 0.28, bz);
        hg.add(suiteBed);
      }
      const balconyDeck = new THREE.Mesh(new THREE.BoxGeometry(18, 0.25, 5), houseFloorMat);
      balconyDeck.position.set(0, f2FloorY, spec.hd * 0.65 + 2.4);
      hg.add(upFloor, officeDesk, officePc, balconyDeck);
      officePos = [cx + 5.5, groundY + f2FloorY + 0.2, cz - 2.5];

      // Outside Yard: Jacuzzi beside Pool, Braai Area, Football Pitch + Ball, Helipad + Helicopter, Security Gate + 2 Guards!
      const jacuzzi = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 0.75, 16), poolWaterMat);
      jacuzzi.position.set(-spec.hw - 7.0, 0.42, -5.2);
      hg.add(jacuzzi);
      poolPos = [cx - spec.hw - 7.0, groundY + 0.2, cz + 1.5];

      // Outside Football Pitch + Goals + Kickable Football
      const pitchW = 14;
      const pitchD = 9;
      const pitchX = -8;
      const pitchZ = spec.hd + 6.5;
      const fPitch = new THREE.Mesh(
        new THREE.PlaneGeometry(pitchW, pitchD),
        new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.85 })
      );
      fPitch.rotation.x = -Math.PI / 2;
      fPitch.position.set(pitchX, 0.08, pitchZ);
      hg.add(fPitch);
      for (const gx of [-pitchW / 2 + 0.3, pitchW / 2 - 0.3]) {
        const gCross = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.9, 3.2), houseDuvetMat);
        gCross.position.set(pitchX + gx, 0.95, pitchZ);
        hg.add(gCross);
      }
      const football = new THREE.Mesh(
        new THREE.SphereGeometry(0.36, 12, 10),
        new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 })
      );
      football.position.set(cx + pitchX, groundY + 0.38, cz + pitchZ);
      football.castShadow = true;
      scene.add(football);
      castleFootballMesh = football;
      castleFootballHome = [cx + pitchX, groundY + 0.38, cz + pitchZ];
      footballPos = [cx + pitchX, groundY + 0.2, cz + pitchZ];

      // Outside Helipad + 3D Helicopter with Spinning Rotor
      const heliX = 11.5;
      const heliZ = spec.hd + 7.2;
      const hPad = new THREE.Mesh(
        new THREE.CylinderGeometry(4.4, 4.6, 0.22, 20),
        new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.65 })
      );
      hPad.position.set(heliX, 0.11, heliZ);
      const hMark = new THREE.Mesh(
        new THREE.PlaneGeometry(4.5, 4.5),
        new THREE.MeshBasicMaterial({ map: createSignTexture('H', 'CASTLE HELIPAD', '#334155', '#facc15') })
      );
      hMark.rotation.x = -Math.PI / 2;
      hMark.position.set(heliX, 0.24, heliZ);
      const heliBody = new THREE.Mesh(new THREE.SphereGeometry(1.4, 12, 10), darkSteel);
      heliBody.scale.set(0.95, 0.8, 1.75);
      heliBody.position.set(heliX, 1.35, heliZ);
      const rotorGroup = new THREE.Group();
      rotorGroup.position.set(heliX, 2.55, heliZ);
      const blade1 = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.06, 0.24), goldTrim);
      const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 6.6), goldTrim);
      rotorGroup.add(blade1, blade2);
      hg.add(hPad, hMark, heliBody, rotorGroup);
      castleHeliRotor = rotorGroup;
      helipadPos = [cx + heliX, groundY + 0.2, cz + heliZ];
      jetPadPos = [cx + spec.hw + 8.5, groundY + 0.2, cz + 10.0];

      // Southern Driveway Asphalt Ramp leading from R81 (z=-196) straight up to Castle Security Gate (z=-227)
      const rampMesh = new THREE.Mesh(
        new THREE.BoxGeometry(11.5, 0.4, 33.4),
        new THREE.MeshStandardMaterial({ map: textures.asphaltZ, roughness: 0.78 })
      );
      rampMesh.position.set(cx, 6.0, -211.5);
      rampMesh.rotation.x = -Math.atan2(12, 31);
      scene.add(rampMesh);

      // Castle Security Gate Arch + 2 Armed Guards welcoming at z = -227 (top of ramp)
      const gateLocalZ = 27.5;
      for (const gx of [-5.2, 5.2]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.0, 1.4), wallMat);
        pillar.position.set(gx, 2.5, gateLocalZ);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.4, 1.7), goldTrim);
        cap.position.set(gx, 5.1, gateLocalZ);
        hg.add(pillar, cap);
      }
      const gateArch = new THREE.Mesh(new THREE.BoxGeometry(11.8, 1.4, 1.2), darkSteel);
      gateArch.position.set(0, 4.9, gateLocalZ);
      gateSignMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(10.5, 1.4),
        new THREE.MeshBasicMaterial({
          map: createSignTexture(
            'BIGGEST HOUSE IN LIMPOPO',
            'BUY: R9,000,000 FOREVER  |  RENT: R6,000 / MONTH',
            '#0f172a',
            '#facc15'
          ),
        })
      );
      gateSignMesh.position.set(0, 4.9, gateLocalZ + 0.65);
      hg.add(gateArch, gateSignMesh);

      // 2 Security Guards at the Gate
      for (const gx of [-3.6, 3.6]) {
        const guardRig = buildCharacterGroup(
          {
            ...CHARACTER_PRESETS[0].appearance,
            outfit: 'sandton_blazer',
            topColor: '#0f172a',
            pantsColor: '#0f172a',
            hasSunglasses: true,
          },
          textures.contactShadow
        );
        guardRig.group.position.set(gx, 0, gateLocalZ - 1.2);
        hg.add(guardRig.group);
      }
    }

    hg.add(
      rug,
      bedFrame,
      bedHeadboard,
      mattress,
      duvetCover,
      pillowL,
      pillowR,
      wardrobe,
      sofa,
      sofaBack,
      sofaArmL,
      sofaArmR,
      sofaPillowL,
      sofaPillowR,
      table,
      tvConsole,
      tvBezel,
      tv,
      tvSoundbar,
      counter,
      sinkBasin,
      stoveUnit,
      burner1,
      burner2,
      cookPot,
      cookPan,
      fridge,
      showerStall,
      jojo,
      warmBulb
    );
    scene.add(hg);

    houseDoors.push({
      houseId: id,
      houseName: name,
      isPlayerHouse,
      ownerNpcId,
      ownerName,
      ownerRelationship,
      cx,
      cz,
      groundY,
      halfW: spec.hw,
      halfD: spec.hd,
      doorHalfW: spec.dhw,
      pivot: doorPivot,
      open: false,
      openAngle: 0,
      signMesh,
      wallMat: isCastle ? wallMat : undefined,
      gateSignMesh,
      bedPos: [cx + bedX, groundY + 0.9, cz + bedZ],
      couchPos: [cx + sofaX, groundY + 0.2, cz + sofaZ],
      tvPos: [cx + sofaX, groundY + 0.2, cz + tvZ],
      kitchenPos: [cx + kitX, groundY + 0.2, cz + kitZ - 1.1],
      bathPos: [cx + bathX - 1.1, groundY + 0.2, cz + bathZ - 1.1],
      wardrobePos: [cx + wardX + 1.2, groundY + 0.2, cz + wardZ],
      gymPos,
      cinemaPos,
      officePos,
      poolPos,
      footballPos,
      helipadPos,
      jetPadPos,
    });
  };

  for (const h of HOUSE_CATALOG) {
    buildFurnishedHouse({
      id: h.id,
      name: h.name,
      pos: h.position,
      spec: h.footprint,
      isPlayerHouse: true,
      style: h.style,
      price: h.price,
    });
  }

  for (const nh of NPC_HOUSE_CATALOG) {
    buildFurnishedHouse({
      id: nh.id,
      name: nh.houseName,
      pos: nh.position,
      spec: nh.footprint,
      isPlayerHouse: false,
      style: 'double',
      ownerNpcId: nh.ownerNpcId,
      ownerName: nh.ownerName,
      ownerRelationship: nh.relationship,
    });
  }

  // 7B. WHOLE LIMPOPO PROVINCE LANDMARKS & KRUGER / FARM WILDLIFE
  // Lephalale Medupi Power Station Twin Cooling Towers & Smokestack (Waterberg NW)
  for (const [tx, tz, stripeHex] of [
    [-270, -260, '#eab308'],
    [-286, -260, '#ef4444'],
  ] as Array<[number, number, string]>) {
    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(5.8, 8.6, 28, 18, 1, true),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.8, side: THREE.DoubleSide })
    );
    tower.position.set(tx, 14, tz);
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(7.0, 7.5, 5.5, 18),
      new THREE.MeshStandardMaterial({ color: stripeHex, roughness: 0.7 })
    );
    band.position.set(tx, 11, tz);
    scene.add(tower, band);
  }
  const medupiSign = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 4.4),
    new THREE.MeshBasicMaterial({
      map: createSignTexture('MEDUPI POWER STATION', 'LEPHALALE · COAL MINES · WATERBERG', '#0f172a', '#facc15'),
    })
  );
  medupiSign.position.set(-278, 5.5, -242);
  scene.add(medupiSign);

  // Musina Zimbabwe Border Gate (Far North) + University of Venda (Vhembe NE)
  const borderMat = new THREE.MeshStandardMaterial({ color: '#d6bfa3', roughness: 0.78 });
  const borderMain = new THREE.Mesh(new THREE.BoxGeometry(58, 9, 18), borderMat);
  borderMain.position.set(0, 4.5, -360);
  borderMain.castShadow = true;
  const borderSign = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 5),
    new THREE.MeshBasicMaterial({
      map: createSignTexture('MUSINA BORDER POST', 'LIMPOPO RIVER · GATEWAY TO ZIMBABWE', '#1e293b', '#facc15'),
    })
  );
  borderSign.position.set(0, 8.2, -350.8);
  scene.add(borderMain, borderSign);

  const univenMain = new THREE.Mesh(
    new THREE.BoxGeometry(36, 9, 24),
    new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.65 })
  );
  univenMain.position.set(185, 4.5, -360);
  const univenSign = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 4.5),
    new THREE.MeshBasicMaterial({
      map: createSignTexture('THOHOYANDOU · UNIVEN', 'UNIVERSITY OF VENDA · VHEMBE', '#0f172a', '#38bdf8'),
    })
  );
  univenSign.position.set(185, 7.6, -347.8);
  scene.add(univenMain, univenSign);

  // Tzaneen Banana Groves, Phalaborwa Kruger Gate & Burgersfort Platinum Mine
  for (const [bx, bz, title, sub, col] of [
    [265, -110, 'TZANEEN BANANA FARMS', 'MOPANI · MOUNTAINS · CITRUS', '#15803d'],
    [265, -210, 'PHALABORWA KRUGER GATE', 'KRUGER NATIONAL PARK · LIONS & ELEPHANTS', '#78350f'],
    [285, 260, 'BURGERSFORT PLATINUM MINE', 'SEKHUKHUNE · STEELPOORT · TRUCKS', '#475569'],
  ] as Array<[number, number, string, string, string]>) {
    const bMesh = new THREE.Mesh(
      new THREE.BoxGeometry(24, 6, 18),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.78 })
    );
    bMesh.position.set(bx, 3, bz);
    const bSign = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 4.2),
      new THREE.MeshBasicMaterial({ map: createSignTexture(title, sub, '#0f172a', '#facc15') })
    );
    bSign.position.set(bx, 5.2, bz - 9.2);
    bSign.rotation.y = Math.PI;
    scene.add(bMesh, bSign);
  }
  const mineHeadgear = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 5.5, 20, 4), poleMat);
  mineHeadgear.position.set(285, 10, 276);
  scene.add(mineHeadgear);

  // Bela-Bela Warm Baths Steaming Pools (Waterberg South-West)
  const warmPoolRim = new THREE.Mesh(
    new THREE.TorusGeometry(22, 2.8, 10, 24),
    new THREE.MeshStandardMaterial({ color: '#d6cbb8', roughness: 0.85 })
  );
  warmPoolRim.rotation.x = Math.PI / 2;
  warmPoolRim.position.set(-240, 0.6, 295);
  const warmPoolWater = new THREE.Mesh(
    new THREE.CircleGeometry(21, 28),
    new THREE.MeshPhysicalMaterial({
      color: '#06b6d4',
      normalMap: textures.waterNormal,
      normalScale: new THREE.Vector2(0.6, 0.6),
      roughness: 0.1,
      clearcoat: 1,
    })
  );
  warmPoolWater.rotation.x = -Math.PI / 2;
  warmPoolWater.position.set(-240, 0.2, 295);
  waveWaterMeshes.push({ mesh: warmPoolWater, baseY: 0.2, phase: 0.4 });
  const warmBathsSign = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 4),
    new THREE.MeshBasicMaterial({
      map: createSignTexture('BELA-BELA WARM BATHS', 'WATERBERG HOT SPRINGS · HOLIDAY', '#0f172a', '#38bdf8'),
    })
  );
  warmBathsSign.position.set(-240, 4.6, 272);
  warmBathsSign.rotation.y = Math.PI;
  scene.add(warmPoolRim, warmPoolWater, warmBathsSign);

  // === LIMPOPO PROVINCE SIGNATURE ZONES (Shared Geometries & Materials for 60 FPS) ===
  const sharedBarkMat = new THREE.MeshStandardMaterial({ color: '#6b4e37', roughness: 0.96 });
  const sharedBaobabCrownMat = new THREE.MeshStandardMaterial({ color: '#4d7c0f', roughness: 0.9 });
  const sharedAcaciaLeafMat = new THREE.MeshStandardMaterial({ color: '#3f6212', roughness: 0.92 });
  const sharedOrchardLeafMat = new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.85 });
  const sharedOrchardFruitMat = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.5 });
  const sharedKoppieMat = new THREE.MeshStandardMaterial({ color: '#78716c', roughness: 0.94 });
  const sharedThatchMat = new THREE.MeshStandardMaterial({ color: '#b48a46', roughness: 0.95 });
  const sharedClayWallMat = new THREE.MeshStandardMaterial({ color: '#d6b492', roughness: 0.9 });
  const sharedZincFenceMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.55, metalness: 0.45 });
  const sharedTreeShadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  const sharedRondavelShadowGeo = new THREE.PlaneGeometry(10.5, 10.5);
  const sharedTreeShadowGeo = new THREE.PlaneGeometry(8.5, 8.5);
  const sharedAcaciaTrunkGeo = new THREE.CylinderGeometry(0.28, 0.48, 5.2, 7);
  const sharedAcaciaCrownGeo = new THREE.CylinderGeometry(4.2, 3.0, 1.15, 9);
  const sharedOrchardTrunkGeo = new THREE.CylinderGeometry(0.22, 0.3, 2.4, 6);
  const sharedOrchardCrownGeo = new THREE.IcosahedronGeometry(2.1, 0);
  const sharedFruitGeo = new THREE.SphereGeometry(0.18, 6, 5);
  const sharedKoppieRockGeo = new THREE.DodecahedronGeometry(1, 0);
  const sharedRondavelWallGeo = new THREE.CylinderGeometry(3.8, 3.9, 3.2, 16);
  const sharedRondavelRoofGeo = new THREE.ConeGeometry(4.75, 2.8, 16);

  const addFlatShadow = (x: number, y: number, z: number, geo: THREE.BufferGeometry, scale = 1) => {
    const sh = new THREE.Mesh(geo, sharedTreeShadowMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(x + 0.9, y + 0.04, z - 0.6);
    sh.scale.setScalar(scale);
    scene.add(sh);
  };

  // Giant Limpopo Baobab Trees with thick branches & flat angled ground shadows (Musina, Makhado & Kruger)
  for (const [bx, bz] of [
    [-45, -352],
    [45, -352],
    [95, -345],
    [-165, -340],
    [258, -242],
    [228, -268],
  ]) {
    const by = groundHeightAt(bx, bz);
    const baobabTrunk = new THREE.Mesh(
      new THREE.CylinderGeometry(3.0, 4.7, 12.2, 10),
      sharedBarkMat
    );
    baobabTrunk.position.set(bx, by + 6.1, bz);
    const baobabCrown = new THREE.Mesh(
      new THREE.SphereGeometry(7.2, 10, 8),
      sharedBaobabCrownMat
    );
    baobabCrown.scale.set(1.45, 0.56, 1.32);
    baobabCrown.position.set(bx, by + 13.6, bz);
    // Signature upturned baobab limbs
    for (let li = 0; li < 4; li++) {
      const a = (li / 4) * Math.PI * 2 + 0.35;
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.95, 5.4, 6), sharedBarkMat);
      limb.position.set(bx + Math.cos(a) * 2.4, by + 11.4, bz + Math.sin(a) * 2.4);
      limb.rotation.z = -Math.cos(a) * 0.65;
      limb.rotation.x = Math.sin(a) * 0.65;
      scene.add(limb);
    }
    scene.add(baobabTrunk, baobabCrown);
    addFlatShadow(bx, by, bz, sharedTreeShadowGeo, 2.2);
  }

  // Kruger / Bushveld Rocky Granite Koppies & Flat-Topped Acacia Thorn Trees
  for (const [kx, kz, ks] of [
    [252, -210, 1.0],
    [306, -266, 1.25],
    [244, -158, 0.85],
    [362, -165, 1.35],
  ]) {
    const ky = groundHeightAt(kx, kz);
    for (let ri = 0; ri < 4; ri++) {
      const rock = new THREE.Mesh(sharedKoppieRockGeo, sharedKoppieMat);
      const rs = (4.2 - ri * 0.72) * ks;
      rock.scale.set(rs * 1.45, rs * 0.85, rs * 1.2);
      rock.position.set(
        kx + (ri % 2 === 0 ? -1.8 : 1.9) * ri * ks * 0.45,
        ky + rs * 0.42 + ri * 1.1 * ks,
        kz + (ri < 2 ? -1.2 : 1.4) * ks
      );
      rock.rotation.set(ri * 0.4, ri * 1.1, ri * 0.2);
      scene.add(rock);
    }
    addFlatShadow(kx, ky, kz, sharedTreeShadowGeo, 2.4 * ks);
  }

  for (const [ax, az] of [
    [226, -156],
    [238, -225],
    [270, -172],
    [292, -206],
    [310, -158],
    [248, -258],
    [282, -264],
    [314, -226],
  ]) {
    const ay = groundHeightAt(ax, az);
    const trunk = new THREE.Mesh(sharedAcaciaTrunkGeo, sharedBarkMat);
    trunk.position.set(ax, ay + 2.6, az);
    const canopy = new THREE.Mesh(sharedAcaciaCrownGeo, sharedAcaciaLeafMat);
    canopy.position.set(ax, ay + 5.6, az);
    canopy.rotation.y = (ax + az) * 0.1;
    swayTrees.push({ obj: canopy, phase: ax * 0.17 + az * 0.11, amp: 0.045 });
    scene.add(trunk, canopy);
    addFlatShadow(ax, ay, az, sharedTreeShadowGeo, 1.15);
  }

  // Soutpansberg / Tzaneen Lush Citrus & Avocado Orchards + Mountain Waterfall Cascade
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const ox = 224 + col * 13;
      const oz = 46 + row * 12;
      const oy = groundHeightAt(ox, oz);
      const tr = new THREE.Mesh(sharedOrchardTrunkGeo, sharedBarkMat);
      tr.position.set(ox, oy + 1.2, oz);
      const cr = new THREE.Mesh(sharedOrchardCrownGeo, sharedOrchardLeafMat);
      cr.position.set(ox, oy + 3.4, oz);
      cr.scale.set(1.15, 0.88, 1.15);
      swayTrees.push({ obj: cr, phase: ox * 0.21 + oz * 0.13, amp: 0.05 });
      const fruit = new THREE.Mesh(sharedFruitGeo, sharedOrchardFruitMat);
      fruit.position.set(ox + 1.1, oy + 3.2, oz + 1.1);
      scene.add(tr, cr, fruit);
      addFlatShadow(ox, oy, oz, sharedTreeShadowGeo, 0.72);
    }
  }
  {
    const wfX = 290;
    const wfZ = 18;
    const wfCliff = new THREE.Mesh(sharedKoppieRockGeo, sharedKoppieMat);
    wfCliff.scale.set(7.5, 6.2, 4.2);
    wfCliff.position.set(wfX, 5.2, wfZ + 4.5);
    const wfSheet = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 10.5),
      new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.72, side: THREE.DoubleSide })
    );
    wfSheet.position.set(wfX, 5.2, wfZ + 0.4);
    const wfFoam = new THREE.Mesh(
      new THREE.CircleGeometry(4.4, 14),
      new THREE.MeshBasicMaterial({ color: '#f0f9ff', transparent: true, opacity: 0.65, depthWrite: false })
    );
    wfFoam.rotation.x = -Math.PI / 2;
    wfFoam.position.set(wfX, 0.14, wfZ - 1.2);
    scene.add(wfCliff, wfSheet, wfFoam);
  }

  // Rural Village / Township Rondavels with Thatched Roofs & Corrugated Iron Fences
  for (const [rx, rz, tintHex] of [
    [-152, 134, '#d6b492'],
    [-136, 134, '#e7c9a9'],
    [-228, 122, '#cbd5e1'],
    [-244, 128, '#fde68a'],
    [228, 140, '#e5c1a1'],
  ] as Array<[number, number, string]>) {
    const ry = groundHeightAt(rx, rz);
    const wallMatR = tintHex === '#d6b492'
      ? sharedClayWallMat
      : new THREE.MeshStandardMaterial({ color: tintHex, roughness: 0.9 });
    const walls = new THREE.Mesh(sharedRondavelWallGeo, wallMatR);
    walls.position.set(rx, ry + 1.6, rz);
    const roof = new THREE.Mesh(sharedRondavelRoofGeo, sharedThatchMat);
    roof.position.set(rx, ry + 4.5, rz);
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 2.1, 0.2),
      new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.75 })
    );
    door.position.set(rx, ry + 1.05, rz - 3.85);
    const zincFence = new THREE.Mesh(new THREE.BoxGeometry(10.5, 1.3, 0.14), sharedZincFenceMat);
    zincFence.position.set(rx, ry + 0.65, rz + 5.2);
    scene.add(walls, roof, door, zincFence);
    addFlatShadow(rx, ry, rz, sharedRondavelShadowGeo, 1.05);
  }

  // Layered Parallax Distant Blue Mountain Ranges (Soutpansberg / Wolkberg Horizon Silhouettes)
  const farMtnMat = new THREE.MeshBasicMaterial({ color: '#3b5978', transparent: true, opacity: 0.68 });
  const midMtnMat = new THREE.MeshBasicMaterial({ color: '#2e4756', transparent: true, opacity: 0.78 });
  const farMtnGeo = new THREE.ConeGeometry(85, 68, 5);
  for (let mi = 0; mi < 16; mi++) {
    const ang = (mi / 16) * Math.PI * 2;
    const farDist = 520 + (mi % 3) * 28;
    const m = new THREE.Mesh(farMtnGeo, mi % 2 === 0 ? farMtnMat : midMtnMat);
    m.position.set(Math.cos(ang) * farDist, 26 + (mi % 4) * 9, Math.sin(ang) * farDist);
    m.scale.set(1.4 + (mi % 3) * 0.35, 0.8 + (mi % 4) * 0.28, 0.9);
    m.rotation.y = ang + Math.PI / 2;
    scene.add(m);
  }

  // Tibane Stadium Soccer Pitch
  const pitch = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 24),
    new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.9 })
  );
  pitch.rotation.x = -Math.PI / 2;
  pitch.position.set(-45, 0.05, 52);
  const stadiumSign = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 3),
    new THREE.MeshBasicMaterial({
      map: createSignTexture('TIBANE STADIUM', 'CAPRICORN SOCCER GROUND', '#064e3b', '#facc15'),
    })
  );
  stadiumSign.position.set(-45, 3.8, 39);
  stadiumSign.rotation.y = Math.PI;
  scene.add(pitch, stadiumSign);

  // Polokwane Provincial Hospital (70, 0, -68)
  {
    const hosp = new THREE.Group();
    hosp.position.set(70, 0, -68);
    const whiteMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.65, metalness: 0.08 });
    const glassBandMat = new THREE.MeshPhysicalMaterial({
      color: '#1e3a5f',
      roughness: 0.14,
      metalness: 0.72,
      clearcoat: 0.85,
      envMapIntensity: 1.4,
    });
    const redMat = new THREE.MeshStandardMaterial({ color: '#dc2626', emissive: '#991b1b', emissiveIntensity: 0.35, roughness: 0.4 });
    const blueTrimMat = new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.5 });

    const mainWing = new THREE.Mesh(new THREE.BoxGeometry(30, 16, 20), whiteMat);
    mainWing.position.set(0, 8, -2);
    mainWing.castShadow = true;
    mainWing.receiveShadow = true;
    hosp.add(mainWing);

    // Reflective glass window strips
    for (let fl = 0; fl < 3; fl++) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(28.4, 2.1, 20.3), glassBandMat);
      band.position.set(0, 4.5 + fl * 4.2, -2);
      hosp.add(band);
    }

    // Blue top parapet + ambulance canopy
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(30.6, 1.2, 20.6), blueTrimMat);
    parapet.position.set(0, 16.4, -2);
    hosp.add(parapet);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(12, 0.5, 6), blueTrimMat);
    canopy.position.set(0, 4.5, 11);
    canopy.castShadow = true;
    hosp.add(canopy);
    for (const px of [-5, 5]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 4.5, 10), whiteMat);
      pillar.position.set(px, 2.25, 13);
      hosp.add(pillar);
    }

    // Prominent Red Cross Emblem
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.2, 0.35), redMat);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4.2, 0.35), redMat);
    crossH.position.set(0, 13.5, 8.2);
    crossV.position.set(0, 13.5, 8.2);
    hosp.add(crossH, crossV);

    // Rooftop Helipad Ring
    const heliPad = new THREE.Mesh(
      new THREE.CylinderGeometry(5.2, 5.2, 0.25, 24),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85 })
    );
    heliPad.position.set(0, 17.1, -2);
    const heliRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.1, 0.22, 8, 28),
      new THREE.MeshBasicMaterial({ color: '#facc15' })
    );
    heliRing.rotation.x = Math.PI / 2;
    heliRing.position.set(0, 17.28, -2);
    hosp.add(heliPad, heliRing);

    const hospSign = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 2.8),
      new THREE.MeshBasicMaterial({
        map: createSignTexture('POLOKWANE HOSPITAL', 'EMERGENCY · 24H MEDICAL CENTRE', '#0c4a6e', '#fef08a'),
      })
    );
    hospSign.position.set(0, 6.2, 14.1);
    hosp.add(hospSign);
    scene.add(hosp);
  }

  // Polokwane SAPS Police Station (-68, 0, -56)
  {
    const saps = new THREE.Group();
    saps.position.set(-68, 0, -56);
    const wallMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.72 });
    const sapsBlueMat = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.45, metalness: 0.18 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.35, metalness: 0.65 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#0f172a',
      roughness: 0.12,
      metalness: 0.75,
      clearcoat: 0.9,
      envMapIntensity: 1.4,
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(22, 9.5, 16), wallMat);
    body.position.set(0, 4.75, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    saps.add(body);

    const blueBand = new THREE.Mesh(new THREE.BoxGeometry(22.5, 2.2, 16.5), sapsBlueMat);
    blueBand.position.set(0, 8.6, 0);
    const goldStripe = new THREE.Mesh(new THREE.BoxGeometry(22.7, 0.45, 16.7), goldMat);
    goldStripe.position.set(0, 7.35, 0);
    const winRow = new THREE.Mesh(new THREE.BoxGeometry(19.5, 2.4, 16.3), glassMat);
    winRow.position.set(0, 4.8, 0);
    saps.add(blueBand, goldStripe, winRow);

    // Front Police Porch & Glowing Blue Beacon
    const porch = new THREE.Mesh(new THREE.BoxGeometry(8, 0.45, 4.2), sapsBlueMat);
    porch.position.set(0, 3.6, 9.8);
    saps.add(porch);
    const beacon = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.65, 0.8),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#2563eb', emissiveIntensity: 1.8 })
    );
    beacon.position.set(0, 10.1, 7.8);
    saps.add(beacon);

    const sapsSign = new THREE.Mesh(
      new THREE.PlaneGeometry(13.5, 2.8),
      new THREE.MeshBasicMaterial({
        map: createSignTexture('SAPS POLICE STATION', 'POLOKWANE · PROTECT & SERVE', '#1e3a8a', '#facc15'),
      })
    );
    sapsSign.position.set(0, 5.2, 12.1);
    saps.add(sapsSign);
    scene.add(saps);
  }

  // Capricorn High School (152, 0, 64)
  {
    const school = new THREE.Group();
    school.position.set(152, 0, 64);
    const creamBrickMat = new THREE.MeshStandardMaterial({ color: '#e6d5b8', roughness: 0.85 });
    const greenRoofMat = new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.55, metalness: 0.22 });
    const courtMat = new THREE.MeshStandardMaterial({ color: '#4d7c0f', roughness: 0.9 });

    const blockA = new THREE.Mesh(new THREE.BoxGeometry(24, 6.2, 8.5), creamBrickMat);
    blockA.position.set(0, 3.1, 4);
    blockA.castShadow = true;
    blockA.receiveShadow = true;
    const roofA = new THREE.Mesh(new THREE.BoxGeometry(25.2, 0.9, 9.8), greenRoofMat);
    roofA.position.set(0, 6.55, 4);
    roofA.castShadow = true;

    const blockB = new THREE.Mesh(new THREE.BoxGeometry(8, 6.2, 14), creamBrickMat);
    blockB.position.set(-8.5, 3.1, -6);
    blockB.castShadow = true;
    const roofB = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.9, 15.2), greenRoofMat);
    roofB.position.set(-8.5, 6.55, -6);
    roofB.castShadow = true;

    const courtyard = new THREE.Mesh(new THREE.PlaneGeometry(16, 13), courtMat);
    courtyard.rotation.x = -Math.PI / 2;
    courtyard.position.set(4, 0.06, -5);

    // Flagpole with South African Tricolour accent
    const flagPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.14, 9, 8),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.7, roughness: 0.3 })
    );
    flagPole.position.set(4, 4.5, -5);
    const flagMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 1.3, 0.08),
      new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.7 })
    );
    flagMesh.position.set(5.1, 8.1, -5);

    const schoolSign = new THREE.Mesh(
      new THREE.PlaneGeometry(13, 2.6),
      new THREE.MeshBasicMaterial({
        map: createSignTexture('CAPRICORN HIGH SCHOOL', 'POLOKWANE · EDUCATION HUB', '#14532d', '#fef08a'),
      })
    );
    schoolSign.position.set(0, 4.4, -12.6);
    schoolSign.rotation.y = Math.PI;
    school.add(blockA, roofA, blockB, roofB, courtyard, flagPole, flagMesh, schoolSign);
    scene.add(school);
  }

  // Peter Mokaba Stadium (145, 0, 260) — Iconic Polokwane White Girder Arches & Pitch
  {
    const mokaba = new THREE.Group();
    mokaba.position.set(145, 0, 260);
    const concMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.75, metalness: 0.08 });
    const whiteArchMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.32, metalness: 0.28 });
    const turfMat = new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.88 });
    const lineMat = new THREE.MeshBasicMaterial({ color: '#f8fafc' });

    // Outer elliptical tiered concrete bowl
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(23.5, 19.5, 11, 28, 1, true), concMat);
    bowl.scale.set(1.02, 1, 0.84);
    bowl.position.y = 5.5;
    bowl.castShadow = true;
    bowl.receiveShadow = true;
    mokaba.add(bowl);

    // Upper rim ring
    const rim = new THREE.Mesh(new THREE.TorusGeometry(22.8, 1.35, 10, 32), whiteArchMat);
    rim.rotation.x = Math.PI / 2;
    rim.scale.set(1.04, 0.85, 1);
    rim.position.y = 11.2;
    mokaba.add(rim);

    // Iconic Twin Sweeping White Corner Arches
    for (const side of [-1, 1]) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(20, 0.9, 10, 32, Math.PI), whiteArchMat);
      arch.position.set(0, 10.5, side * 14.5);
      arch.rotation.x = side * 0.25;
      arch.castShadow = true;
      mokaba.add(arch);
    }

    // Lush Turf Field + Center Circle + Touchlines
    const turf = new THREE.Mesh(new THREE.PlaneGeometry(34, 24), turfMat);
    turf.rotation.x = -Math.PI / 2;
    turf.position.y = 0.08;
    const centerCircle = new THREE.Mesh(new THREE.RingGeometry(3.2, 3.6, 28), lineMat);
    centerCircle.rotation.x = -Math.PI / 2;
    centerCircle.position.y = 0.1;
    mokaba.add(turf, centerCircle);

    // 4 Corner Floodlight Pylons
    const mastMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.6, roughness: 0.35 });
    const lampMat = new THREE.MeshBasicMaterial({ color: '#fef9c3' });
    for (const [fx, fz] of [[-21, -16], [21, -16], [-21, 16], [21, 16]]) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, 24, 8), mastMat);
      mast.position.set(fx, 12, fz);
      const bank = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.8, 0.9), lampMat);
      bank.position.set(fx, 24, fz);
      bank.lookAt(0, 0, 0);
      mokaba.add(mast, bank);
    }

    const mokabaSign = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 3.4),
      new THREE.MeshBasicMaterial({
        map: createSignTexture('PETER MOKABA STADIUM', 'POLOKWANE · LIMPOPO ARENA', '#0f172a', '#facc15'),
      })
    );
    mokabaSign.position.set(0, 6.2, -21.2);
    mokabaSign.rotation.y = Math.PI;
    mokaba.add(mokabaSign);
    scene.add(mokaba);
  }

  // Animated 3D Limpopo Animals (Lions, Elephants in Kruger Phalaborwa; Cattle & Goats in Villages/Farms)
  const animals: AnimalHandle[] = [];
  const spawnAnimal = (
    type: AnimalHandle['type'],
    homeX: number,
    homeZ: number,
    radius: number,
    speed: number,
    phase: number
  ) => {
    const ag = new THREE.Group();
    const legs: THREE.Group[] = [];
    const scale =
      type === 'elephant'
        ? 1.85
        : type === 'giraffe'
          ? 1.2
          : type === 'lion'
            ? 1.05
            : type === 'cow'
              ? 1.1
              : type === 'impala'
                ? 0.9
                : 0.68;
    const coatHex =
      type === 'elephant'
        ? '#64748b'
        : type === 'giraffe'
          ? '#eab308'
          : type === 'impala'
            ? '#c27038'
            : type === 'lion'
              ? '#d97706'
              : type === 'cow'
                ? '#78350f'
                : '#f1f5f9';
    const coatMat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.88 });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#292524', roughness: 0.85 });
    const ivoryMat = new THREE.MeshStandardMaterial({ color: '#fef9c3', roughness: 0.35 });

    const bodyH = (type === 'giraffe' ? 1.45 : 0.85) * scale;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.65 * scale, 0.56 * scale, (type === 'giraffe' ? 1.15 : 1.35) * scale),
      coatMat
    );
    body.position.y = bodyH;
    body.castShadow = true;
    ag.add(body);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46 * scale, 0.44 * scale, 0.48 * scale), coatMat);
    if (type === 'giraffe') {
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * scale, 0.22 * scale, 2.35 * scale, 8), coatMat);
      neck.position.set(0, bodyH + 1.25 * scale, 0.52 * scale);
      neck.rotation.x = 0.12;
      head.position.set(0, bodyH + 2.45 * scale, 0.72 * scale);
      head.scale.set(0.75, 0.72, 1.15);
      for (const sx of [-0.1 * scale, 0.1 * scale]) {
        const ossi = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * scale, 0.03 * scale, 0.24 * scale, 6), darkMat);
        ossi.position.set(sx, bodyH + 2.75 * scale, 0.65 * scale);
        ag.add(ossi);
      }
      ag.add(neck);
    } else {
      head.position.set(0, bodyH + 0.16 * scale, 0.78 * scale);
    }
    ag.add(head);

    if (type === 'elephant') {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * scale, 0.05 * scale, 0.9 * scale, 8), coatMat);
      trunk.position.set(0, bodyH - 0.14 * scale, 1.08 * scale);
      trunk.rotation.x = 0.35;
      const earGeo = new THREE.BoxGeometry(0.45 * scale, 0.5 * scale, 0.08 * scale);
      const earL = new THREE.Mesh(earGeo, coatMat);
      earL.position.set(-0.38 * scale, bodyH + 0.18 * scale, 0.72 * scale);
      const earR = earL.clone();
      earR.position.x = 0.38 * scale;
      ag.add(trunk, earL, earR);
      for (const tx of [-0.16 * scale, 0.16 * scale]) {
        const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.045 * scale, 0.48 * scale, 6), ivoryMat);
        tusk.position.set(tx, bodyH + 0.0 * scale, 1.05 * scale);
        tusk.rotation.x = Math.PI * 0.42;
        ag.add(tusk);
      }
    } else if (type === 'lion') {
      const mane = new THREE.Mesh(new THREE.SphereGeometry(0.36 * scale, 10, 8), darkMat);
      mane.position.set(0, bodyH + 0.18 * scale, 0.66 * scale);
      ag.add(mane);
    } else if (type === 'impala') {
      for (const hx of [-0.1 * scale, 0.1 * scale]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.03 * scale, 0.42 * scale, 6), darkMat);
        horn.position.set(hx, bodyH + 0.48 * scale, 0.74 * scale);
        horn.rotation.x = -0.35;
        ag.add(horn);
      }
    } else if (type !== 'giraffe') {
      for (const hx of [-0.14 * scale, 0.14 * scale]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.04 * scale, 0.24 * scale, 6), darkMat);
        horn.position.set(hx, bodyH + 0.44 * scale, 0.82 * scale);
        ag.add(horn);
      }
    }

    for (const [lx, lz] of [
      [-0.22 * scale, 0.44 * scale],
      [0.22 * scale, 0.44 * scale],
      [-0.22 * scale, -0.44 * scale],
      [0.22 * scale, -0.44 * scale],
    ]) {
      const lp = new THREE.Group();
      lp.position.set(lx, bodyH - 0.15 * scale, lz);
      const legMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * scale, 0.07 * scale, bodyH - 0.15 * scale, 7), coatMat);
      legMesh.position.y = -(bodyH - 0.15 * scale) / 2;
      lp.add(legMesh);
      ag.add(lp);
      legs.push(lp);
    }

    // Low-cost flat angled ground shadow under every animal
    const aShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.65 * scale, 2.15 * scale),
      sharedTreeShadowMat
    );
    aShadow.rotation.x = -Math.PI / 2;
    aShadow.position.set(0.22 * scale, 0.04, -0.15 * scale);
    ag.add(aShadow);

    ag.position.set(homeX + Math.cos(phase) * radius, 0, homeZ + Math.sin(phase) * radius);
    scene.add(ag);
    animals.push({
      type,
      group: ag,
      legs,
      homeX,
      homeZ,
      x: ag.position.x,
      z: ag.position.z,
      rotY: 0,
      angle: phase,
      radius,
      speed,
      phase,
      aiState: 'graze',
      aiTimer: 2 + (phase % 4),
    });
  };

  spawnAnimal('lion', 284, -182, 12, 0.32, 0.2);
  spawnAnimal('lion', 298, -195, 10, 0.28, 2.1);
  spawnAnimal('elephant', 282, -236, 14, 0.18, 0.8);
  spawnAnimal('elephant', 302, -244, 15, 0.16, 3.4);
  spawnAnimal('giraffe', 262, -212, 13, 0.2, 1.2);
  spawnAnimal('giraffe', 274, -220, 12, 0.18, 4.1);
  spawnAnimal('impala', 248, -192, 10, 0.42, 0.4);
  spawnAnimal('impala', 256, -198, 9, 0.45, 2.7);
  spawnAnimal('impala', 262, -186, 11, 0.4, 5.0);
  spawnAnimal('cow', -144, -76, 9, 0.2, 0.5);
  spawnAnimal('cow', -132, -68, 8, 0.22, 2.4);
  spawnAnimal('goat', 286, 26, 7, 0.36, 1.1);
  spawnAnimal('goat', 294, 34, 6, 0.38, 4.0);

  // 7C. HOTELS & WALK-IN FURNISHED 3D HOTEL ROOM SUITE (Sandton + Coastal Provinces)
  {
    const hotelGroup = new THREE.Group();
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#e7e5e4', roughness: 0.65 });
    const darkTrimMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.3 });
    const suiteGlassMat = new THREE.MeshPhysicalMaterial({
      color: '#38bdf8',
      roughness: 0.12,
      metalness: 0.1,
      transparent: true,
      opacity: 0.45,
    });
    const warmWoodMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.65 });
    const marbleFloorMat = new THREE.MeshStandardMaterial({ color: '#f5f5f4', roughness: 0.35 });
    const rugMat = new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.92 });
    const duvetMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.8 });
    const throwMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.78 });
    const headboardMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.75 });
    const lampShadeMat = new THREE.MeshStandardMaterial({
      color: '#fef3c7',
      emissive: '#f59e0b',
      emissiveIntensity: 1.5,
      roughness: 0.4,
    });

    // 1. Mzansi Grand Hotel Main Tower (x: 48..88, z: -172..-148) with Terracotta & Green City Facades
    const towerBody = new THREE.Mesh(new THREE.BoxGeometry(40, 28, 24), cityBrickMat);
    towerBody.position.set(68, 14, -160);
    towerBody.castShadow = true;
    towerBody.receiveShadow = true;
    const hotelBay = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.2, 27.5, 16), cityGreenMat);
    hotelBay.position.set(68, 13.75, -148);
    const hotelCrown = new THREE.Mesh(new THREE.BoxGeometry(41, 1.2, 25), cityTrimMat);
    hotelCrown.position.set(68, 28.6, -160);
    hotelGroup.add(towerBody, hotelBay, hotelCrown);

    const hotelRoofSign = new THREE.Mesh(
      new THREE.PlaneGeometry(26, 4.8),
      new THREE.MeshBasicMaterial({
        map: createSignTexture('POLOKWANE GRAND HOTEL', 'LUXURY SUITES · ROOM SERVICE', '#0f172a', '#fbbf24'),
      })
    );
    hotelRoofSign.position.set(68, 25.2, -147.8);
    hotelGroup.add(hotelRoofSign);

    // 2. Walk-In Open-Front 3D Hotel Room Suite 101 (x: 56..80, z: -148..-130)
    const suiteFloor = new THREE.Mesh(new THREE.BoxGeometry(24, 0.16, 18), marbleFloorMat);
    suiteFloor.position.set(68, 0.08, -139);
    suiteFloor.receiveShadow = true;
    hotelGroup.add(suiteFloor);

    const suiteRug = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.05, 8.5), rugMat);
    suiteRug.position.set(65.5, 0.18, -140.5);
    hotelGroup.add(suiteRug);

    const suiteRoof = new THREE.Mesh(new THREE.BoxGeometry(24.8, 0.55, 19.2), darkTrimMat);
    suiteRoof.position.set(68, 5.1, -139);
    suiteRoof.castShadow = true;
    hotelGroup.add(suiteRoof);

    // Left & Right Suite Walls + Panoramic Windows
    const wallL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 4.8, 18), stoneMat);
    wallL.position.set(57.1, 2.5, -139);
    const wallR = new THREE.Mesh(new THREE.BoxGeometry(1.4, 4.8, 18), stoneMat);
    wallR.position.set(78.9, 2.5, -139);
    const winL = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.6, 11), suiteGlassMat);
    winL.position.set(57.9, 2.6, -139);
    const winR = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.6, 11), suiteGlassMat);
    winR.position.set(78.1, 2.6, -139);
    hotelGroup.add(wallL, wallR, winL, winR);

    // Front Glass Pillars framing open Walk-In Entrance (x: 59..77 open!)
    for (const px of [58.4, 77.6]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4.8, 1.2), darkTrimMat);
      col.position.set(px, 2.5, -130.6);
      hotelGroup.add(col);
    }
    const suiteEntrySign = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 2.4),
      new THREE.MeshBasicMaterial({
        map: createSignTexture('SUITE 101 · WALK IN', 'KING BED · LOUNGE · PRESS E TO BOOK', '#1e1b4b', '#fde047'),
      })
    );
    suiteEntrySign.position.set(68, 4.4, -129.3);
    hotelGroup.add(suiteEntrySign);

    // Feature Walnut Accent Back Wall & Artwork
    const accentWall = new THREE.Mesh(new THREE.BoxGeometry(19.5, 4.6, 0.35), warmWoodMat);
    accentWall.position.set(68, 2.4, -147.6);
    const artCanvas = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 2.2),
      new THREE.MeshBasicMaterial({
        map: createSignTexture('LIMPOPO ROYAL SUITE', 'POLOKWANE GOLDEN HORIZON', '#451a03', '#fbbf24'),
      })
    );
    artCanvas.position.set(63.5, 2.9, -147.38);
    hotelGroup.add(accentWall, artCanvas);

    // King Size Hotel Bed (x=63.5, z=-143.2)
    const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.45, 5.2), warmWoodMat);
    bedFrame.position.set(63.5, 0.38, -143.2);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.42, 4.9), duvetMat);
    mattress.position.set(63.5, 0.78, -143.2);
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(4.5, 1.8, 0.3), headboardMat);
    headboard.position.set(63.5, 1.15, -145.75);
    const bedThrow = new THREE.Mesh(new THREE.BoxGeometry(4.16, 0.14, 1.55), throwMat);
    bedThrow.position.set(63.5, 0.98, -141.6);
    hotelGroup.add(bedFrame, mattress, headboard, bedThrow);

    for (const px of [62.55, 64.45]) {
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.24, 0.85), duvetMat);
      pillow.position.set(px, 1.08, -145.0);
      hotelGroup.add(pillow);
    }

    // Two Nightstands & Glowing Bedside Lamps
    for (const nx of [60.4, 66.6]) {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.75, 1.0), warmWoodMat);
      stand.position.set(nx, 0.52, -145.2);
      const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.32, 10), darkTrimMat);
      lampBase.position.set(nx, 1.06, -145.2);
      const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.36, 12), lampShadeMat);
      lampShade.position.set(nx, 1.36, -145.2);
      hotelGroup.add(stand, lampBase, lampShade);
    }

    // Modern Lounge Sofa, Coffee Table & Flat-Screen TV
    const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.68, 4.6), headboardMat);
    sofaBase.position.set(71.8, 0.5, -138.8);
    const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.25, 4.6), headboardMat);
    sofaBack.position.set(71.2, 0.8, -138.8);
    const coffeeTable = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.44, 2.4), warmWoodMat);
    coffeeTable.position.set(74.4, 0.38, -138.8);
    const tvScreen = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 1.65, 3.1),
      new THREE.MeshStandardMaterial({ color: '#020617', emissive: '#0ea5e9', emissiveIntensity: 0.45, roughness: 0.2 })
    );
    tvScreen.position.set(78.0, 2.25, -138.8);
    hotelGroup.add(sofaBase, sofaBack, coffeeTable, tvScreen);

    // Warm Ceiling Downlights inside Suite
    for (const lx of [63.5, 73.0]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 1.6), lampShadeMat);
      panel.position.set(lx, 4.78, -140.5);
      hotelGroup.add(panel);
    }
    const suiteWarmLight = new THREE.PointLight('#fbbf24', 1.8, 26);
    suiteWarmLight.position.set(68, 4.2, -139);
    hotelGroup.add(suiteWarmLight);

    // 3. Regional Limpopo Hotels (Tzaneen, Bela-Bela, Phalaborwa Kruger)
    for (const [hx, hz, w, h, d, title, sub, col] of [
      [244, -53, 24, 18, 24, 'TZANEEN MOUNTAIN HOTEL', 'MOPANI FARM SUITES', '#f1f5f9'],
      [-222, 260, 24, 22, 24, 'BELA-BELA WARM BATHS HOTEL', 'HOT SPRINGS RESORT · WATERBERG', '#e2e8f0'],
      [225, -262, 22, 11, 22, 'PHALABORWA KRUGER SAFARI', 'BUSHVELD LODGE SUITES · MOPANI', '#d6bfa3'],
    ] as Array<[number, number, number, number, number, string, string, string]>) {
      const hMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.68 });
      const hBox = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hMat);
      hBox.position.set(hx, h / 2, hz);
      hBox.castShadow = true;
      const hGlass = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, h * 0.42, d + 0.3), glassTowerMat);
      hGlass.position.set(hx, h * 0.56, hz);
      const hSign = new THREE.Mesh(
        new THREE.PlaneGeometry(18, 3.6),
        new THREE.MeshBasicMaterial({ map: createSignTexture(title, sub, '#0f172a', '#fbbf24') })
      );
      const faceFrontZ = hz > 0 ? hz - d / 2 - 0.25 : hz + d / 2 + 0.25;
      hSign.position.set(hx, Math.min(h - 2, 7.5), faceFrontZ);
      if (hz > 0) hSign.rotation.y = Math.PI;
      hotelGroup.add(hBox, hGlass, hSign);
    }

    scene.add(hotelGroup);
  }

  // 7D. 3 LIMPOPO AIRPORTS & POLOKWANE JET DEALERSHIP (Small R2M, Big R5M, LEGEND JET R10M)
  for (const ap of AIRPORT_CATALOG) {
    const [ax, , az] = ap.position;
    const apGroup = new THREE.Group();
    apGroup.position.set(ax, 0, az);

    // Paved Asphalt Runway & Apron
    const runway = new THREE.Mesh(
      new THREE.PlaneGeometry(54, 18),
      new THREE.MeshStandardMaterial({ map: textures.asphaltX, roughness: 0.78 })
    );
    runway.rotation.x = -Math.PI / 2;
    runway.position.set(0, 0.06, 0);
    runway.receiveShadow = true;

    const terminal = new THREE.Mesh(
      new THREE.BoxGeometry(16, ap.hasDealership ? 9 : 6.5, 32),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.55 })
    );
    terminal.position.set(-22, ap.hasDealership ? 4.5 : 3.25, 0);
    terminal.castShadow = true;

    const glassFront = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 5.2, 26),
      showroomGlassMat
    );
    glassFront.position.set(-13.9, 3.0, 0);

    const towerShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 1.8, 16, 10),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.65 })
    );
    towerShaft.position.set(-22, 8, -14);
    const towerCab = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 2.4, 3.0, 10),
      showroomGlassMat
    );
    towerCab.position.set(-22, 17, -14);

    const apSign = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 4.4),
      new THREE.MeshBasicMaterial({
        map: createSignTexture(
          ap.hasDealership ? 'POLOKWANE JET DEALERSHIP' : ap.name.toUpperCase(),
          ap.hasDealership ? 'BUY SMALL R2M · BIG R5M · LEGEND JET R10M' : 'LIMPOPO PRIVATE JET LANDING STRIP',
          '#0f172a',
          '#facc15'
        ),
      })
    );
    apSign.rotation.y = Math.PI / 2;
    apSign.position.set(-13.6, ap.hasDealership ? 7.2 : 5.4, 0);

    apGroup.add(runway, terminal, glassFront, towerShaft, towerCab, apSign);

    // At Polokwane Airport, park display preview models of all 3 Private Jets!
    if (ap.hasDealership) {
      JET_CATALOG.forEach((jDef, idx) => {
        const preview = buildPrivateJetGroup(jDef, textures);
        preview.group.scale.setScalar(0.55);
        preview.group.position.set(4 + idx * 9, 0, -14);
        preview.group.rotation.y = 0.5;
        apGroup.add(preview.group);
      });
    }

    scene.add(apGroup);
  }

  // 8. Instanced Acacia Trees, Wooden Utility Poles, Highway Guardrails, Cat's-Eyes, Boulders & Scrub
  const treeCoords: Array<[number, number, number]> = [];
  for (let i = 0; i < 210; i++) {
    const angle = i * 2.39996;
    const radius = 58 + (i % 38) * 10.2;
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * radius;
    const onRoad = ROAD_SEGMENTS.some(
      (r) => Math.abs(tx - r.x) < r.width / 2 + 5 && Math.abs(tz - r.z) < r.depth / 2 + 5
    );
    const onBuilding = BUILDING_COLLIDERS.some(
      (b) => tx > b.minX - 5 && tx < b.maxX + 5 && tz > b.minZ - 5 && tz < b.maxZ + 5
    );
    const onCastleHill = Math.hypot(tx - 52, tz + 255) < 46;
    const onAirport = AIRPORT_CATALOG.some(
      (ap) => Math.abs(tx - ap.position[0]) < 32 && Math.abs(tz - ap.position[2]) < 24
    );
    const inRiver = Math.abs(tx - 342) < 28;
    if (!onRoad && !onBuilding && !onCastleHill && !onAirport && !inRiver && Math.abs(tx) < 405 && Math.abs(tz) < 405) {
      treeCoords.push([tx, groundHeightAt(tx, tz), tz]);
    }
  }

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  if (treeCoords.length > 0) {
    // Gnarly 2-tier Umbrella Thorn Acacia Trees (authentic Limpopo bushveld silhouette)
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.42, 4.1, 8);
    trunkGeo.translate(0, 2.05, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c4033', roughness: 0.94 });
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
    trunkInst.castShadow = true;

    const canopyLowerGeo = new THREE.CylinderGeometry(3.8, 1.85, 0.95, 11);
    canopyLowerGeo.translate(0, 4.15, 0);
    const canopyUpperGeo = new THREE.CylinderGeometry(4.4, 2.8, 0.85, 11);
    canopyUpperGeo.translate(0.25, 4.95, -0.15);
    const canopyMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      normalMap: textures.grassNormal,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughness: 0.88,
    });
    const canopyLowerInst = new THREE.InstancedMesh(canopyLowerGeo, canopyMat, treeCoords.length);
    const canopyUpperInst = new THREE.InstancedMesh(canopyUpperGeo, canopyMat, treeCoords.length);
    canopyLowerInst.castShadow = true;
    canopyUpperInst.castShadow = true;

    treeCoords.forEach(([tx, ty, tz], idx) => {
      const s = 0.85 + ((idx * 17) % 38) / 100;
      dummy.position.set(tx, ty, tz);
      dummy.rotation.set(0, (idx * 1.1) % (Math.PI * 2), ((idx % 5) - 2) * 0.03);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(idx, dummy.matrix);
      canopyLowerInst.setMatrixAt(idx, dummy.matrix);
      canopyUpperInst.setMatrixAt(idx, dummy.matrix);
      tint.setHSL(0.23 + ((idx % 7) - 3) * 0.016, 0.52, 0.22 + (idx % 5) * 0.025);
      canopyLowerInst.setColorAt(idx, tint);
      tint.offsetHSL(0.01, 0.04, 0.04);
      canopyUpperInst.setColorAt(idx, tint);
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    canopyLowerInst.instanceMatrix.needsUpdate = true;
    canopyUpperInst.instanceMatrix.needsUpdate = true;
    if (canopyLowerInst.instanceColor) canopyLowerInst.instanceColor.needsUpdate = true;
    if (canopyUpperInst.instanceColor) canopyUpperInst.instanceColor.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    canopyLowerInst.computeBoundingSphere();
    canopyUpperInst.computeBoundingSphere();
    scene.add(trunkInst, canopyLowerInst, canopyUpperInst);
  }

  // 8B. Instanced Wooden Township & Road Utility Poles + Crossarms (matching reference Limpopo streets!)
  const utilityCoords: Array<[number, number, number]> = [];
  for (let px = -260; px <= 260; px += 42) {
    utilityCoords.push([px, 114, 0], [px, 84, 0]);
    if (Math.abs(px) > 35) utilityCoords.push([px, -13, 0]);
  }
  for (let pz = -260; pz <= 260; pz += 45) {
    if (Math.abs(pz) > 22) utilityCoords.push([-113, pz, Math.PI / 2], [113, pz, Math.PI / 2]);
  }
  if (utilityCoords.length > 0) {
    const woodPoleGeo = new THREE.CylinderGeometry(0.11, 0.16, 7.6, 8);
    woodPoleGeo.translate(0, 3.8, 0);
    const woodPoleMat = new THREE.MeshStandardMaterial({ color: '#5c4330', roughness: 0.92 });
    const crossArmGeo = new THREE.BoxGeometry(1.75, 0.14, 0.14);
    crossArmGeo.translate(0, 7.15, 0);
    const utilityPoles = new THREE.InstancedMesh(woodPoleGeo, woodPoleMat, utilityCoords.length);
    const utilityArms = new THREE.InstancedMesh(crossArmGeo, woodPoleMat, utilityCoords.length);
    utilityPoles.castShadow = true;
    utilityCoords.forEach(([ux, uz, rot], idx) => {
      dummy.position.set(ux, groundHeightAt(ux, uz), uz);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      utilityPoles.setMatrixAt(idx, dummy.matrix);
      utilityArms.setMatrixAt(idx, dummy.matrix);
    });
    utilityPoles.instanceMatrix.needsUpdate = true;
    utilityArms.instanceMatrix.needsUpdate = true;
    utilityPoles.computeBoundingSphere();
    utilityArms.computeBoundingSphere();
    scene.add(utilityPoles, utilityArms);
  }

  // 8C. Instanced Highway Steel Guardrails & Cat's-Eye Emissive Road Studs on N1 / R71
  const railCoords: Array<[number, number, number]> = [];
  for (let x = -320; x <= 320; x += 12) {
    if (Math.abs(x) < 28 || Math.abs(x + 100) < 18 || Math.abs(x - 105) < 18) continue;
    railCoords.push([x, 9.6, 0], [x, -9.6, 0]);
  }
  if (railCoords.length > 0) {
    const railBeamGeo = new THREE.BoxGeometry(11.6, 0.34, 0.12);
    railBeamGeo.translate(0, 0.72, 0);
    const railPostGeo = new THREE.BoxGeometry(0.12, 0.88, 0.14);
    railPostGeo.translate(0, 0.44, 0);
    const steelMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.75, roughness: 0.35 });
    const railBeams = new THREE.InstancedMesh(railBeamGeo, steelMat, railCoords.length);
    const railPosts = new THREE.InstancedMesh(railPostGeo, poleMat, railCoords.length);
    railCoords.forEach(([rx, rz, rot], idx) => {
      dummy.position.set(rx, groundHeightAt(rx, rz), rz);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      railBeams.setMatrixAt(idx, dummy.matrix);
      railPosts.setMatrixAt(idx, dummy.matrix);
    });
    railBeams.instanceMatrix.needsUpdate = true;
    railPosts.instanceMatrix.needsUpdate = true;
    railBeams.computeBoundingSphere();
    railPosts.computeBoundingSphere();
    scene.add(railBeams, railPosts);
  }

  // Cat's-Eye Reflective Road Studs along Central Boulevards
  const studCoords: Array<[number, number]> = [];
  for (let x = -330; x <= 330; x += 18) {
    if (Math.abs(x) < 14) continue;
    studCoords.push([x, 0]);
  }
  for (let z = -330; z <= 330; z += 18) {
    if (Math.abs(z) < 14) continue;
    studCoords.push([0, z]);
  }
  if (studCoords.length > 0) {
    const studGeo = new THREE.BoxGeometry(0.28, 0.05, 0.28);
    const studMat = new THREE.MeshStandardMaterial({
      color: '#fde047',
      emissive: '#f59e0b',
      emissiveIntensity: 1.35,
      roughness: 0.2,
    });
    const studInst = new THREE.InstancedMesh(studGeo, studMat, studCoords.length);
    studCoords.forEach(([sx, sz], idx) => {
      dummy.position.set(sx, 0.065, sz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      studInst.setMatrixAt(idx, dummy.matrix);
    });
    studInst.instanceMatrix.needsUpdate = true;
    studInst.computeBoundingSphere();
    scene.add(studInst);
  }

  // 8D. N1 & R71 Overhead Highway Route Gantries
  for (const [gx, gz, rotY, title, sub] of [
    [-72, 0, Math.PI / 2, 'R71 · POLOKWANE CBD', 'TIBANE ◄  |  MALL OF THE NORTH ▲'],
    [75, 0, -Math.PI / 2, 'N1 · MUSINA / TZANEEN', 'POLOKWANE CBD ▲  |  CASTLE HILL ►'],
    [0, 68, 0, 'N1 NORTH · LIMPOPO', 'MALL OF THE NORTH ▲  |  THOHOYANDOU ►'],
  ] as Array<[number, number, number, string, string]>) {
    const gantry = new THREE.Group();
    gantry.position.set(gx, 0, gz);
    gantry.rotation.y = rotY;
    for (const sx of [-9.4, 9.4]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 7.6, 8), poleMat);
      col.position.set(sx, 3.8, 0);
      gantry.add(col);
    }
    const truss = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.42, 0.42), poleMat);
    truss.position.set(0, 7.3, 0);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(11.5, 2.4, 0.24),
      new THREE.MeshBasicMaterial({ map: createSignTexture(title, sub, '#065f46', '#f8fafc') })
    );
    board.position.set(0, 7.1, 0);
    gantry.add(truss, board);
    scene.add(gantry);
  }

  // 8E. Instanced Bushveld Granite Boulders & Savannah Grass/Scrub Clusters
  const rockCoords: Array<[number, number, number]> = [];
  for (let i = 0; i < 120; i++) {
    const ang = i * 1.93 + 0.4;
    const rad = 72 + ((i * 23) % 340);
    const rx = Math.cos(ang) * rad;
    const rz = Math.sin(ang) * rad;
    const onRoad = ROAD_SEGMENTS.some(
      (r) => Math.abs(rx - r.x) < r.width / 2 + 4 && Math.abs(rz - r.z) < r.depth / 2 + 4
    );
    const onBuilding = BUILDING_COLLIDERS.some(
      (b) => rx > b.minX - 4 && rx < b.maxX + 4 && rz > b.minZ - 4 && rz < b.maxZ + 4
    );
    if (!onRoad && !onBuilding && Math.abs(rx - 342) > 26 && Math.abs(rx) < 410 && Math.abs(rz) < 410) {
      rockCoords.push([rx, groundHeightAt(rx, rz), rz]);
    }
  }
  if (rockCoords.length > 0) {
    const rockGeo = new THREE.DodecahedronGeometry(1.1, 1);
    const rockMat = new THREE.MeshStandardMaterial({
      map: textures.rockTex,
      roughness: 0.94,
      metalness: 0.04,
    });
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCoords.length);
    rockInst.castShadow = true;
    rockInst.receiveShadow = true;
    rockCoords.forEach(([rx, ry, rz], idx) => {
      const sx = 0.7 + ((idx * 13) % 16) * 0.1;
      const sy = 0.45 + ((idx * 7) % 10) * 0.07;
      const sz = 0.7 + ((idx * 19) % 15) * 0.1;
      dummy.position.set(rx, ry + sy * 0.3, rz);
      dummy.rotation.set((idx % 4) * 0.25, idx * 0.9, (idx % 3) * 0.2);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      rockInst.setMatrixAt(idx, dummy.matrix);
    });
    rockInst.instanceMatrix.needsUpdate = true;
    rockInst.computeBoundingSphere();
    scene.add(rockInst);
  }

  const scrubCoords: Array<[number, number, number]> = [];
  for (let i = 0; i < 240; i++) {
    const ang = i * 2.71 + 1.1;
    const rad = 45 + ((i * 31) % 360);
    const gx = Math.cos(ang) * rad;
    const gz = Math.sin(ang) * rad;
    const onRoad = ROAD_SEGMENTS.some(
      (r) => Math.abs(gx - r.x) < r.width / 2 + 2.5 && Math.abs(gz - r.z) < r.depth / 2 + 2.5
    );
    const onBuilding = BUILDING_COLLIDERS.some(
      (b) => gx > b.minX - 2.5 && gx < b.maxX + 2.5 && gz > b.minZ - 2.5 && gz < b.maxZ + 2.5
    );
    if (!onRoad && !onBuilding && Math.abs(gx - 342) > 24 && Math.abs(gx) < 405 && Math.abs(gz) < 405) {
      scrubCoords.push([gx, groundHeightAt(gx, gz), gz]);
    }
  }
  if (scrubCoords.length > 0) {
    const scrubGeo = new THREE.ConeGeometry(0.65, 0.85, 5);
    scrubGeo.translate(0, 0.4, 0);
    const scrubMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92 });
    const scrubInst = new THREE.InstancedMesh(scrubGeo, scrubMat, scrubCoords.length);
    scrubCoords.forEach(([gx, gy, gz], idx) => {
      const s = 0.65 + (idx % 6) * 0.16;
      dummy.position.set(gx, gy, gz);
      dummy.rotation.set(0, idx * 1.4, 0);
      dummy.scale.set(s * 1.25, s * 0.75, s * 1.25);
      dummy.updateMatrix();
      scrubInst.setMatrixAt(idx, dummy.matrix);
      tint.setHSL(0.18 + (idx % 5) * 0.02, 0.46, 0.28 + (idx % 4) * 0.04);
      scrubInst.setColorAt(idx, tint);
    });
    scrubInst.instanceMatrix.needsUpdate = true;
    if (scrubInst.instanceColor) scrubInst.instanceColor.needsUpdate = true;
    scrubInst.computeBoundingSphere();
    scene.add(scrubInst);
  }

  // 8F. SIGNATURE WORLD UPGRADES: M1/N1 Elevated Viaduct, Terracotta Boulevard & Civic Dome,
  //     Flat-Topped Mountain Peaks + Cruising Airliner, Waterfront Lake & Dense Township Clusters
  const viaductTraffic: Array<{ mesh: THREE.Object3D; dir: 1 | -1; speed: number; minX: number; maxX: number }> = [];

  // Shared materials (low draw calls, high realism)
  const concreteViaductMat = new THREE.MeshStandardMaterial({ color: '#9ca3af', roughness: 0.84, metalness: 0.08 });
  const concreteDarkMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.88, metalness: 0.06 });
  const viaductAsphaltMat = new THREE.MeshStandardMaterial({ map: textures.asphaltX, roughness: 0.66, metalness: 0.1 });
  const terracottaTileMat = new THREE.MeshStandardMaterial({ color: '#b44f2d', roughness: 0.78, metalness: 0.05 });
  const creamWallMat = new THREE.MeshStandardMaterial({ color: '#ebe3d5', roughness: 0.82 });
  const warmStoneMat = new THREE.MeshStandardMaterial({ color: '#c7b9a4', roughness: 0.84 });
  const copperDomeMat = new THREE.MeshStandardMaterial({ color: '#4d7f74', roughness: 0.42, metalness: 0.48 });
  const redAwningMat = new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.72 });
  const winDarkMat = new THREE.MeshPhysicalMaterial({ color: '#1e293b', roughness: 0.16, metalness: 0.72, clearcoat: 0.8 });
  const whiteFrameMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.45, metalness: 0.15 });
  const palmTrunkMat = new THREE.MeshStandardMaterial({ color: '#6e5034', roughness: 0.94 });
  const palmLeafMat = new THREE.MeshStandardMaterial({ color: '#2f6b2e', roughness: 0.78, side: THREE.DoubleSide });
  const crossStripeMat = new THREE.MeshBasicMaterial({ color: '#f8fafc', transparent: true, opacity: 0.85, depthWrite: false });

  // Helper: Compact lush palm tree (for waterfront & township clusters)
  const palmTrunkGeo = new THREE.CylinderGeometry(0.14, 0.24, 5.2, 7);
  const palmFrondGeo = new THREE.ConeGeometry(0.85, 3.1, 4);
  const addPalmTree = (px: number, pz: number, sc = 1.0) => {
    const py = groundHeightAt(px, pz);
    const pGroup = new THREE.Group();
    const t = new THREE.Mesh(palmTrunkGeo, palmTrunkMat);
    t.position.y = 2.6;
    t.rotation.z = Math.sin(px * 0.2) * 0.08;
    pGroup.add(t);
    for (let fi = 0; fi < 5; fi++) {
      const frond = new THREE.Mesh(palmFrondGeo, palmLeafMat);
      const ang = (fi / 5) * Math.PI * 2 + (px + pz) * 0.05;
      frond.position.set(Math.cos(ang) * 0.95, 5.0, Math.sin(ang) * 0.95);
      frond.rotation.set(0, -ang, -Math.PI * 0.42);
      frond.scale.set(0.6, 1.0, 0.22);
      pGroup.add(frond);
    }
    pGroup.position.set(px, py, pz);
    pGroup.scale.setScalar(sc);
    swayTrees.push({ obj: pGroup, phase: px * 0.19 + pz * 0.15, amp: 0.068 });
    scene.add(pGroup);
    addFlatShadow(px, py, pz, sharedTreeShadowGeo, 0.78 * sc);
  };

  // --- (A) ELEVATED M1/N1 DOUBLE-DECKER CONCRETE HIGHWAY VIADUCT (Image 1) ---
  {
    const deckY = 13.0;
    const minX = -195;
    const maxX = 225;
    const spanLen = maxX - minX;
    const centerX = (minX + maxX) / 2;
    const deckWidth = 14.4;

    const viaductGroup = new THREE.Group();
    // Main concrete box-girder slab + asphalt deck surface
    const girder = new THREE.Mesh(new THREE.BoxGeometry(spanLen, 1.25, deckWidth), concreteViaductMat);
    girder.position.set(centerX, deckY - 0.62, 0);
    girder.castShadow = true;
    girder.receiveShadow = true;
    const deckSurface = new THREE.Mesh(new THREE.PlaneGeometry(spanLen, deckWidth - 1.2), viaductAsphaltMat);
    deckSurface.rotation.x = -Math.PI / 2;
    deckSurface.position.set(centerX, deckY + 0.04, 0);
    viaductGroup.add(girder, deckSurface);

    // Concrete jersey parapet walls + median divider
    const wallGeo = new THREE.BoxGeometry(spanLen, 0.95, 0.55);
    for (const wz of [-deckWidth / 2 + 0.28, 0, deckWidth / 2 - 0.28]) {
      const wall = new THREE.Mesh(wallGeo, wz === 0 ? concreteDarkMat : concreteViaductMat);
      wall.scale.y = wz === 0 ? 0.62 : 1.0;
      wall.position.set(centerX, deckY + (wz === 0 ? 0.3 : 0.48), wz);
      viaductGroup.add(wall);
    }

    // Twin cylindrical concrete piers strictly outside the road surface (z = ±10.6, clear of z = -9..9 roadway!)
    const pierGeo = new THREE.CylinderGeometry(0.85, 1.02, deckY - 0.8, 12);
    const capGeo = new THREE.BoxGeometry(2.4, 1.1, deckWidth + 8.6);
    const pierXs = [-165, -135, -75, -45, -18, 18, 48, 82, 122, 156, 205];
    for (const px of pierXs) {
      const cap = new THREE.Mesh(capGeo, concreteDarkMat);
      cap.position.set(px, deckY - 1.55, 0);
      viaductGroup.add(cap);
      for (const pz of [-10.6, 10.6]) {
        const pier = new THREE.Mesh(pierGeo, concreteViaductMat);
        pier.position.set(px, (deckY - 1.5) / 2, pz);
        pier.castShadow = true;
        pier.receiveShadow = true;
        viaductGroup.add(pier);
      }
      // Subtle highway overhead lamp mast above piers
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 5.2, 6), poleMat);
      mast.position.set(px, deckY + 2.6, 0);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 4.4), poleMat);
      bar.position.set(px, deckY + 5.15, 0);
      viaductGroup.add(mast, bar);
    }

    // Sweeping elevated concrete curved connector ramp peeling off near east interchange
    const rampCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(60, deckY - 0.3, 6.2),
      new THREE.Vector3(96, deckY - 2.4, 24),
      new THREE.Vector3(105, 0.4, 48)
    );
    const segCount = 12;
    for (let si = 0; si < segCount; si++) {
      const t0 = si / segCount;
      const t1 = (si + 1) / segCount;
      const p0 = rampCurve.getPoint(t0);
      const p1 = rampCurve.getPoint(t1);
      const mid = p0.clone().add(p1).multiplyScalar(0.5);
      const segLen = p0.distanceTo(p1) + 0.6;
      const seg = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.85, 5.2), concreteViaductMat);
      seg.position.copy(mid);
      seg.lookAt(p1);
      seg.rotateY(Math.PI / 2);
      viaductGroup.add(seg);
      if (si % 3 === 1 && mid.y > 2.2) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, mid.y, 8), concreteDarkMat);
        col.position.set(mid.x, mid.y / 2, mid.z);
        viaductGroup.add(col);
      }
    }

    // Live animated highway traffic (sleek sedans & white cargo box trucks cruising overhead!)
    const tCarColors = [0xf8fafc, 0x0f172a, 0xdc2626, 0x2563eb, 0xf59e0b, 0x64748b];
    const tBodyGeo = new THREE.BoxGeometry(4.2, 1.05, 1.85);
    const tCabGeo = new THREE.BoxGeometry(2.1, 0.65, 1.6);
    const tTruckBoxGeo = new THREE.BoxGeometry(5.6, 2.35, 2.25);
    const tTruckCabGeo = new THREE.BoxGeometry(1.85, 1.9, 2.1);
    const tHeadMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
    const tTailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    for (let i = 0; i < 12; i++) {
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const isTruck = i % 4 === 0;
      const cg = new THREE.Group();
      const bodyMatC = new THREE.MeshStandardMaterial({
        color: isTruck ? 0xe2e8f0 : tCarColors[i % tCarColors.length],
        roughness: 0.3,
        metalness: isTruck ? 0.15 : 0.62,
      });
      if (isTruck) {
        const cargo = new THREE.Mesh(tTruckBoxGeo, bodyMatC);
        cargo.position.set(-0.9, 1.4, 0);
        const cab = new THREE.Mesh(tTruckCabGeo, new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35 }));
        cab.position.set(2.85, 1.15, 0);
        cg.add(cargo, cab);
      } else {
        const body = new THREE.Mesh(tBodyGeo, bodyMatC);
        body.position.y = 0.72;
        const cab = new THREE.Mesh(tCabGeo, winDarkMat);
        cab.position.set(-0.2, 1.45, 0);
        cg.add(body, cab);
      }
      const frontL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 1.4), tHeadMat);
      frontL.position.set(isTruck ? 3.8 : 2.12, 0.75, 0);
      const backL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 1.4), tTailMat);
      backL.position.set(isTruck ? -3.72 : -2.12, 0.75, 0);
      cg.add(frontL, backL);
      const startX = minX + ((i * 37) % spanLen);
      const laneZ = dir > 0 ? -3.4 + (i % 2) * 0.1 : 3.4 - (i % 2) * 0.1;
      cg.position.set(startX, deckY + 0.05, laneZ);
      cg.rotation.y = dir > 0 ? 0 : Math.PI;
      viaductGroup.add(cg);
      viaductTraffic.push({
        mesh: cg,
        dir,
        speed: isTruck ? 15 + (i % 3) * 2.5 : 22 + (i % 4) * 3.8,
        minX,
        maxX,
      });
    }

    scene.add(viaductGroup);
  }

  // --- (B) TERRACOTTA BOULEVARD, RED AWNINGS, DOMED CIVIC TOWER & ZEBRA CROSSWALKS (Image 2) ---
  {
    const addTerracottaBlock = (cx: number, cz: number, w: number, d: number, h: number, awningSideZ: 1 | -1) => {
      const b = new THREE.Group();
      // Cream plaster & brick facade
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), creamWallMat);
      body.position.y = h / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      b.add(body);
      // Warm cornice band
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.45, d + 0.6), warmStoneMat);
      cornice.position.y = h;
      b.add(cornice);
      // Pitched terracotta-tiled hipped roof
      const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.76, 3.4, 4), terracottaTileMat);
      roof.position.y = h + 1.8;
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
      roof.castShadow = true;
      b.add(roof);
      // Striped crimson shopfront awning facing the boulevard
      const awning = new THREE.Mesh(new THREE.BoxGeometry(w - 0.8, 0.16, 2.2), redAwningMat);
      awning.position.set(0, 3.35, awningSideZ * (d / 2 + 0.85));
      awning.rotation.x = awningSideZ * 0.24;
      b.add(awning);
      // Upper-story shuttered window grid
      const cols = Math.max(3, Math.floor(w / 3.2));
      for (let ci = 0; ci < cols; ci++) {
        const wx = -w / 2 + 1.8 + (ci * (w - 3.6)) / Math.max(1, cols - 1);
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.75, 0.15), winDarkMat);
        win.position.set(wx, h - 2.1, awningSideZ * (d / 2 + 0.05));
        b.add(win);
      }
      // Ground-floor dark shopfront glass band
      const shopGlass = new THREE.Mesh(new THREE.BoxGeometry(w - 1.6, 2.35, 0.16), winDarkMat);
      shopGlass.position.set(0, 1.65, awningSideZ * (d / 2 + 0.05));
      b.add(shopGlass);

      b.position.set(cx, 0, cz);
      scene.add(b);
    };

    // North & South boulevard heritage corner shops (matching Image 2 right next to spawn!)
    addTerracottaBlock(46.5, -24.5, 13, 10.5, 8.2, 1);
    addTerracottaBlock(60.0, -24.5, 12, 10.5, 7.2, 1);
    addTerracottaBlock(28.0, 24.5, 16, 11.5, 8.6, -1);
    addTerracottaBlock(45.5, 24.5, 15, 11.0, 7.6, -1);
    addTerracottaBlock(60.0, 24.5, 12, 11.0, 9.2, -1);

    // Domed Stone Civic Clock / Bell Tower Landmark (26, 0, -24)
    const domeTower = new THREE.Group();
    const dtBase = new THREE.Mesh(new THREE.BoxGeometry(11.5, 12, 11.5), warmStoneMat);
    dtBase.position.y = 6;
    dtBase.castShadow = true;
    const dtCollar = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.9, 12.2), creamWallMat);
    dtCollar.position.y = 12.2;
    const dtDrum = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.6, 6.2, 12), creamWallMat);
    dtDrum.position.y = 15.6;
    const dtCupola = new THREE.Mesh(new THREE.SphereGeometry(4.15, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), copperDomeMat);
    dtCupola.position.y = 18.7;
    const dtLantern = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 2.6, 8), warmStoneMat);
    dtLantern.position.y = 23.6;
    const dtSpire = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.4, 8), copperDomeMat);
    dtSpire.position.y = 25.9;
    domeTower.add(dtBase, dtCollar, dtDrum, dtCupola, dtLantern, dtSpire);
    domeTower.position.set(26, 0, -24);
    scene.add(domeTower);

    // Crisp painted white zebra crosswalks at central Polokwane intersections
    const stripeGeo = new THREE.PlaneGeometry(0.85, 3.6);
    for (const ix of [0, 105]) {
      for (const side of [-1, 1]) {
        for (let si = -3; si <= 3; si++) {
          const zStrip = new THREE.Mesh(stripeGeo, crossStripeMat);
          zStrip.rotation.x = -Math.PI / 2;
          zStrip.position.set(ix + si * 1.85, 0.055, side * 11.2);
          scene.add(zStrip);
        }
      }
    }
  }

  // --- (B2) MASSIVE FLAT-TOPPED TABLE / SOUTPANSBERG ROCKY MOUNTAINS + CRUISING AIRLINER (Images 1 & 2) ---
  {
    const massifMat = new THREE.MeshStandardMaterial({ color: '#5c6a74', roughness: 0.94, metalness: 0.04 });
    const massifFlankMat = new THREE.MeshStandardMaterial({ color: '#476246', roughness: 0.92 });
    // Iconic flat-topped Table/Soutpansberg mountain directly framing the northern skyline
    const tableMtn = new THREE.Group();
    const core = new THREE.Mesh(new THREE.CylinderGeometry(72, 138, 128, 10), massifMat);
    core.position.y = 60;
    core.scale.set(1.55, 1.0, 0.72);
    const leftShoulder = new THREE.Mesh(new THREE.ConeGeometry(92, 92, 7), massifFlankMat);
    leftShoulder.position.set(-108, 42, 14);
    leftShoulder.scale.set(1.2, 1, 0.9);
    const rightShoulder = new THREE.Mesh(new THREE.ConeGeometry(84, 78, 7), massifMat);
    rightShoulder.position.set(112, 36, 18);
    rightShoulder.scale.set(1.25, 1, 0.85);
    tableMtn.add(core, leftShoulder, rightShoulder);
    tableMtn.position.set(118, -4, -490);
    scene.add(tableMtn);

    // Secondary dramatic rocky peak west-north skyline (Image 1!)
    const westPeak = new THREE.Mesh(new THREE.ConeGeometry(125, 132, 8), massifMat);
    westPeak.position.set(-195, 58, -475);
    westPeak.scale.set(1.28, 1.0, 0.92);
    scene.add(westPeak);
  }

  // Live Low-Flying Commercial Passenger Jet (Image 2!)
  const airlinerGroup = new THREE.Group();
  {
    const alWhite = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.25, metalness: 0.35 });
    const alBlue = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.3 });
    const alFus = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.95, 14.5, 12), alWhite);
    alFus.rotation.z = Math.PI / 2;
    const alNose = new THREE.Mesh(new THREE.ConeGeometry(1.15, 3.2, 12), alWhite);
    alNose.rotation.z = -Math.PI / 2;
    alNose.position.x = 8.8;
    const alWing = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.22, 16.5), alWhite);
    alWing.position.set(0.4, -0.25, 0);
    const alTail = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.2, 0.24), alBlue);
    alTail.position.set(-6.2, 1.65, 0);
    const alStab = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.18, 5.6), alWhite);
    alStab.position.set(-6.2, 0.25, 0);
    const alEngL = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.38, 2.2, 10), concreteDarkMat);
    alEngL.rotation.z = Math.PI / 2;
    alEngL.position.set(0.9, -0.75, -3.4);
    const alEngR = alEngL.clone();
    alEngR.position.z = 3.4;
    airlinerGroup.add(alFus, alNose, alWing, alTail, alStab, alEngL, alEngR);
    airlinerGroup.position.set(95, 78, -220);
    airlinerGroup.scale.setScalar(1.35);
    scene.add(airlinerGroup);
  }
  const skyAirliner = { group: airlinerGroup, angle: 0.4 };

  // --- (C) AUTHENTIC DENSE TOWNSHIP & INFORMAL SETTLEMENT CLUSTERS (Image 3) ---
  {
    const shackRoofColors = ['#94a3b8', '#8c5332', '#1d4ed8', '#475569', '#a16207', '#6b7280'];
    const shackWallColors = ['#166534', '#2563eb', '#cbd5e1', '#d6c7b2', '#7c2d12', '#e2e8f0'];
    const shackRoofMats = shackRoofColors.map(
      (c) => new THREE.MeshStandardMaterial({ color: c, map: textures.corrugatedZinc, roughness: 0.62, metalness: 0.38 })
    );
    const shackWallMats = shackWallColors.map(
      (c) => new THREE.MeshStandardMaterial({ color: c, map: textures.townshipWall, roughness: 0.88 })
    );
    const jojoBlueMat = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.5 });
    const sandYardMat = new THREE.MeshStandardMaterial({ color: '#bfa682', roughness: 0.96 });
    const dishGeo = new THREE.CylinderGeometry(0.45, 0.12, 0.25, 10);
    const jojoGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.95, 10);

    const buildSettlementCluster = (startX: number, startZ: number, cols: number, rows: number, stepX: number, stepZ: number, seed: number) => {
      const yardPad = new THREE.Mesh(
        new THREE.PlaneGeometry(cols * stepX + 3.5, rows * stepZ + 3.5),
        sandYardMat
      );
      yardPad.rotation.x = -Math.PI / 2;
      yardPad.position.set(startX + ((cols - 1) * stepX) / 2, 0.04, startZ + ((rows - 1) * stepZ) / 2);
      scene.add(yardPad);

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c + seed;
          const x = startX + c * stepX + ((idx * 7) % 3 - 1) * 0.65;
          const z = startZ + r * stepZ + ((idx * 5) % 3 - 1) * 0.55;
          const w = 4.6 + (idx % 3) * 1.1;
          const d = 4.2 + ((idx + 1) % 3) * 0.9;
          const h = 2.6 + (idx % 2) * 0.85;

          const dw = new THREE.Group();
          const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), shackWallMats[idx % shackWallMats.length]);
          walls.position.y = h / 2;
          walls.castShadow = true;
          walls.receiveShadow = true;
          const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.55, 0.22, d + 0.55), shackRoofMats[(idx + 2) % shackRoofMats.length]);
          roof.position.y = h + 0.14;
          roof.rotation.x = (idx % 2 === 0 ? 1 : -1) * 0.08;
          dw.add(walls, roof);

          // Optional side lean-to tin awning (authentic Image 3 silhouette!)
          if (idx % 2 === 0) {
            const lean = new THREE.Mesh(
              new THREE.BoxGeometry(w * 0.65, 0.12, 1.8),
              shackRoofMats[(idx + 4) % shackRoofMats.length]
            );
            lean.position.set(0, h - 0.55, d / 2 + 0.75);
            lean.rotation.x = 0.2;
            dw.add(lean);
          }

          // Occasional rooftop JoJo tank or satellite dish
          if (idx % 3 === 0) {
            const tank = new THREE.Mesh(jojoGeo, jojoBlueMat);
            tank.position.set(w * 0.22, h + 0.72, -d * 0.18);
            dw.add(tank);
          } else if (idx % 3 === 1) {
            const dish = new THREE.Mesh(dishGeo, whiteFrameMat);
            dish.position.set(-w * 0.24, h + 0.45, d * 0.22);
            dish.rotation.x = 0.85;
            dw.add(dish);
          }

          dw.position.set(x, 0, z);
          dw.rotation.y = (idx % 2 === 0 ? 0.04 : -0.05);
          scene.add(dw);
        }
      }

      // Low perimeter cinderblock fence bordering cluster
      const fenceH = 1.25;
      const fx = startX + ((cols - 1) * stepX) / 2;
      const fz = startZ - stepZ * 0.55;
      const fence = new THREE.Mesh(new THREE.BoxGeometry(cols * stepX + 1.5, fenceH, 0.24), concreteDarkMat);
      fence.position.set(fx, fenceH / 2, fz);
      scene.add(fence);

      // Authentic township palm trees tucked between shacks (Image 3!)
      addPalmTree(startX - 1.2, startZ + 1.0, 0.92);
      addPalmTree(startX + cols * stepX - 3.2, startZ + rows * stepZ - 3.0, 1.05);
    };

    // Place in wide-open Tibane & Seshego township blocks (clear of all roads, taxi rank, houses & stadium)
    buildSettlementCluster(-168, 20, 3, 3, 9.2, 8.6, 1); // Tibane West settlement beside taxi rank
    buildSettlementCluster(-84, 21, 3, 2, 9.5, 8.8, 11); // Seshego NE cluster above shisanyama
    buildSettlementCluster(-84, 111, 5, 2, 10.6, 8.6, 23); // Seshego SE dense block above z=145 houses
  }

  // --- (D) SHIMMERING POLOKWANE WATERFRONT LAKE, CONCRETE BRIDGE & WHITE-TRIMMED GLASS TOWERS (Images 1 & 4) ---
  {
    const lakeX = 54;
    const lakeZ = 63;
    const lakeW = 66;
    const lakeD = 40;

    // Sandy rocky shoreline basin rim
    const shorePad = new THREE.Mesh(new THREE.CylinderGeometry(35, 38, 0.35, 24), warmStoneMat);
    shorePad.scale.set(1.06, 1, lakeD / lakeW + 0.08);
    shorePad.position.set(lakeX, 0.02, lakeZ);
    scene.add(shorePad);

    // Clearcoat animated blue-green lake water reusing textures.waterNormal!
    const lakeWater = new THREE.Mesh(
      new THREE.CircleGeometry(33, 28),
      new THREE.MeshPhysicalMaterial({
        color: '#1e6b78',
        normalMap: textures.waterNormal,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughness: 0.12,
        metalness: 0.28,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.65,
      })
    );
    lakeWater.rotation.x = -Math.PI / 2;
    lakeWater.scale.set(1.02, lakeD / lakeW, 1);
    lakeWater.position.set(lakeX, 0.22, lakeZ);
    waveWaterMeshes.push({ mesh: lakeWater, baseY: 0.22, phase: 1.7 });
    scene.add(lakeWater);

    // Curved concrete lakeside bridge spanning the bay corner
    const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(28, 0.65, 5.2), concreteViaductMat);
    bridgeDeck.position.set(lakeX, 1.35, lakeZ + 2.5);
    bridgeDeck.castShadow = true;
    for (const bx of [-10, 0, 10]) {
      const bPier = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 1.4, 8), concreteDarkMat);
      bPier.position.set(lakeX + bx, 0.65, lakeZ + 2.5);
      scene.add(bPier);
    }
    scene.add(bridgeDeck);

    // Sleek White-Trimmed Glass Waterfront Office Towers (Image 4!)
    for (const [tx, tz, th, tw, td] of [
      [26.5, 50, 32, 12.5, 11.5],
      [80.0, 50, 27, 11.5, 11.5],
    ]) {
      const wg = new THREE.Group();
      const glassCore = new THREE.Mesh(new THREE.BoxGeometry(tw - 0.5, th, td - 0.5), glassTowerMat);
      glassCore.position.y = th / 2;
      glassCore.castShadow = true;
      glassCore.receiveShadow = true;
      wg.add(glassCore);
      // Crisp white architectural corner piers & crown frame (signature Image 4 look!)
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const col = new THREE.Mesh(new THREE.BoxGeometry(0.95, th + 0.5, 0.95), whiteFrameMat);
          col.position.set(sx * (tw / 2 - 0.35), th / 2, sz * (td / 2 - 0.35));
          wg.add(col);
        }
      }
      const crown = new THREE.Mesh(new THREE.BoxGeometry(tw + 0.6, 1.4, td + 0.6), whiteFrameMat);
      crown.position.y = th + 0.55;
      wg.add(crown);
      wg.position.set(tx, 0, tz);
      scene.add(wg);
    }

    // Coastal palm trees lining the waterfront promenade
    for (const [px, pz] of [
      [24, 72],
      [34, 80],
      [48, 82],
      [62, 82],
      [74, 80],
      [84, 72],
    ]) {
      addPalmTree(px, pz, 1.0 + ((px % 3) * 0.08));
    }
  }

  // --- (E) GOLDEN COAST BEACHFRONT, INDIAN OCEAN, WOODEN PIER & YACHTS (x: 352..580, z: 26..340) ---
  {
    const beachSandMat = new THREE.MeshStandardMaterial({
      color: '#e6c88a',
      roughness: 0.94,
      metalness: 0.02,
    });
    const wetSandMat = new THREE.MeshStandardMaterial({
      color: '#c8a66a',
      roughness: 0.55,
      metalness: 0.08,
    });
    const oceanWaterMat = new THREE.MeshPhysicalMaterial({
      color: '#0d7b8c',
      normalMap: textures.waterNormal,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.1,
      metalness: 0.25,
      clearcoat: 1.0,
      clearcoatRoughness: 0.07,
      envMapIntensity: 1.7,
    });
    const surfFoamMat = new THREE.MeshBasicMaterial({
      color: '#f0f9ff',
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    const boardwalkWoodMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.85 });

    // Golden Sand Beach strip & damp shoreline apron
    const sandStrip = new THREE.Mesh(new THREE.BoxGeometry(36, 0.28, 282), beachSandMat);
    sandStrip.position.set(369, 0.04, 172);
    sandStrip.receiveShadow = true;
    const wetShore = new THREE.Mesh(new THREE.PlaneGeometry(8, 286), wetSandMat);
    wetShore.rotation.x = -Math.PI / 2;
    wetShore.position.set(385, 0.08, 172);
    scene.add(sandStrip, wetShore);

    // Coastal Boardwalk promenade between x=330 highway and the sand
    const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.24, 276), boardwalkWoodMat);
    boardwalk.position.set(351, 0.14, 172);
    boardwalk.receiveShadow = true;
    scene.add(boardwalk);

    // Vast Turquoise Ocean extending past world boundary so no flat cliff edge ever appears
    const oceanPlane = new THREE.Mesh(new THREE.PlaneGeometry(210, 326), oceanWaterMat);
    oceanPlane.rotation.x = -Math.PI / 2;
    oceanPlane.position.set(489, 0.18, 176);
    waveWaterMeshes.push({ mesh: oceanPlane, baseY: 0.18, phase: 0.4 });
    scene.add(oceanPlane);

    // White breaking surf foam band hugging the coast
    const surfBand = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 290), surfFoamMat);
    surfBand.rotation.x = -Math.PI / 2;
    surfBand.position.set(388, 0.21, 172);
    waveWaterMeshes.push({ mesh: surfBand, baseY: 0.21, phase: 2.3 });
    scene.add(surfBand);

    // Wooden Beach Pier jutting into the ocean waves
    const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(42, 0.4, 6.2), boardwalkWoodMat);
    pierDeck.position.set(403, 1.45, 162);
    pierDeck.castShadow = true;
    scene.add(pierDeck);
    for (const px of [386, 396, 406, 416, 423]) {
      for (const pz of [159.4, 164.6]) {
        const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 2.2, 8), concreteDarkMat);
        piling.position.set(px, 0.65, pz);
        scene.add(piling);
      }
    }

    // Coastal Lifeguard Tower (matches collider beach_lifeguard_tower)
    const lgGroup = new THREE.Group();
    const lgBase = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.6, 4.4), whiteFrameMat);
    lgBase.position.y = 3.8;
    const lgRoof = new THREE.Mesh(
      new THREE.ConeGeometry(3.8, 1.6, 4),
      new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.5 })
    );
    lgRoof.rotation.y = Math.PI / 4;
    lgRoof.position.y = 5.9;
    for (const [lx, lz] of [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.8, 0.32), boardwalkWoodMat);
      leg.position.set(lx, 1.4, lz);
      lgGroup.add(leg);
    }
    lgGroup.add(lgBase, lgRoof);
    lgGroup.position.set(375, 0, 139);
    scene.add(lgGroup);

    // Anchored Speedboats & Luxury Yacht bobbing on the bay
    const yachtHullMat = new THREE.MeshPhysicalMaterial({ color: '#f8fafc', roughness: 0.2, clearcoat: 0.9 });
    const yachtTrimMat = new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.35 });
    for (const [yx, yz, sc, rot] of [
      [434, 145, 1.3, 0.35],
      [446, 196, 1.0, -0.45],
      [428, 92, 0.9, 0.2],
    ] as Array<[number, number, number, number]>) {
      const boat = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.5, 10.5), yachtHullMat);
      hull.position.y = 0.75;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.25, 4.8), glassTowerMat);
      cabin.position.set(0, 1.9, -0.6);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.28, 10.6), yachtTrimMat);
      stripe.position.y = 1.22;
      boat.add(hull, cabin, stripe);
      boat.scale.setScalar(sc);
      boat.rotation.y = rot;
      boat.position.set(yx, 0.15, yz);
      scene.add(boat);
    }

    // Beach Umbrellas, Loungers & Tropical Coconut Palms lining Golden Coast
    const umbrellaColors = ['#ef4444', '#f59e0b', '#0ea5e9', '#10b981'];
    const umbrellaMats = umbrellaColors.map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.65, side: THREE.DoubleSide })
    );
    const loungerMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.6 });
    for (let i = 0; i < 12; i++) {
      const bz = 54 + i * 21;
      const bx = 368 + (i % 2) * 5.5;
      const umb = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.3, 6), whiteFrameMat);
      pole.position.y = 1.15;
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.85, 0.75, 8, 1, true), umbrellaMats[i % umbrellaMats.length]);
      canopy.position.y = 2.25;
      const bed = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.22, 1.9), loungerMat);
      bed.position.set(1.15, 0.2, 0.2);
      umb.add(pole, canopy, bed);
      umb.position.set(bx, 0.12, bz);
      scene.add(umb);
      addPalmTree(356.5, bz + 4, 1.05 + (i % 3) * 0.09);
    }
  }

  // --- (F) LIMPOPO KYALAMI RACEWAY CIRCUIT (center: (-257, -145), asphalt oval + apex kerbs + gantry) ---
  {
    const rx = -257;
    const rz = -145;
    const trackInfield = new THREE.Mesh(
      new THREE.BoxGeometry(118, 0.08, 56),
      new THREE.MeshStandardMaterial({ color: '#2b4d2b', roughness: 0.94 })
    );
    trackInfield.position.set(rx, 0.02, rz);
    scene.add(trackInfield);

    const trackTarMat = new THREE.MeshPhysicalMaterial({
      color: '#1f2937',
      map: textures.asphaltX,
      bumpMap: textures.asphaltBump,
      bumpScale: 0.04,
      roughnessMap: textures.asphaltRoughness,
      roughness: 0.78,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const kerbMat = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.6 });
    const kerbWhiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.6 });

    // North & South straights + East & West semicircular track curves
    const trackW = 10.5;
    const straightLen = 68;
    const curveR = 20;
    for (const sideZ of [-curveR, curveR]) {
      const straight = new THREE.Mesh(new THREE.BoxGeometry(straightLen, 0.12, trackW), trackTarMat);
      straight.position.set(rx, 0.05, rz + sideZ);
      straight.receiveShadow = true;
      scene.add(straight);
    }
    const curveGeo = new THREE.RingGeometry(curveR - trackW / 2, curveR + trackW / 2, 24, 1, -Math.PI / 2, Math.PI);
    const eastCurve = new THREE.Mesh(curveGeo, trackTarMat);
    eastCurve.rotation.x = -Math.PI / 2;
    eastCurve.position.set(rx + straightLen / 2, 0.11, rz);
    const westCurve = new THREE.Mesh(curveGeo, trackTarMat);
    westCurve.rotation.x = -Math.PI / 2;
    westCurve.rotation.z = Math.PI;
    westCurve.position.set(rx - straightLen / 2, 0.11, rz);
    scene.add(eastCurve, westCurve);

    // Red-and-white racing apex kerbs around corners
    for (const cxEnd of [-straightLen / 2, straightLen / 2]) {
      for (let k = 0; k < 8; k++) {
        const ang = (-Math.PI / 2 + (k / 7) * Math.PI) * (cxEnd > 0 ? 1 : -1) + (cxEnd < 0 ? Math.PI : 0);
        const kx = rx + cxEnd + Math.cos(ang) * (curveR + trackW / 2 + 0.55);
        const kz = rz + Math.sin(ang) * (curveR + trackW / 2 + 0.55);
        const kerb = new THREE.Mesh(
          new THREE.BoxGeometry(1.8, 0.16, 1.2),
          k % 2 === 0 ? kerbMat : kerbWhiteMat
        );
        kerb.position.set(kx, 0.09, kz);
        kerb.rotation.y = -ang;
        scene.add(kerb);
      }
    }

    // Starting Grid Overhead Gantry & Checkered Line on South Straight (z = -125)
    const gantry = new THREE.Group();
    const gColL = new THREE.Mesh(new THREE.BoxGeometry(0.7, 7.2, 0.7), poleMat);
    gColL.position.set(0, 3.6, -5.8);
    const gColR = gColL.clone();
    gColR.position.set(0, 3.6, 5.8);
    const gBeam = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.5, 12.6), concreteDarkMat);
    gBeam.position.set(0, 6.8, 0);
    const gBanner = new THREE.Mesh(
      new THREE.PlaneGeometry(11.4, 1.3),
      new THREE.MeshBasicMaterial({
        map: createSignTexture('2K LIMPOPO RACEWAY', 'DRAG & CIRCUIT RACING TRACK', '#090d14', '#facc15'),
      })
    );
    gBanner.rotation.y = Math.PI / 2;
    gBanner.position.set(0.84, 6.8, 0);
    const startLine = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, trackW - 0.6), kerbWhiteMat);
    startLine.position.y = 0.08;
    gantry.add(gColL, gColR, gBeam, gBanner, startLine);
    gantry.position.set(rx, 0, rz + curveR);
    scene.add(gantry);

    // Spectator Grandstand & Pit Garages on North side (matches raceway_grandstand collider)
    const stand = new THREE.Group();
    const tier1 = new THREE.Mesh(new THREE.BoxGeometry(48, 2.2, 7.5), concreteViaductMat);
    tier1.position.y = 1.1;
    const tier2 = new THREE.Mesh(new THREE.BoxGeometry(48, 2.2, 5.2), concreteViaductMat);
    tier2.position.set(0, 3.2, -1.1);
    const standRoof = new THREE.Mesh(
      new THREE.BoxGeometry(50, 0.45, 9.2),
      new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.55 })
    );
    standRoof.position.set(0, 7.6, -0.5);
    for (const px of [-22, 0, 22]) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.6, 7.6, 0.6), poleMat);
      sp.position.set(px, 3.8, -3.5);
      stand.add(sp);
    }
    stand.add(tier1, tier2, standRoof);
    stand.position.set(rx, 0, rz - 28.5);
    scene.add(stand);
  }

  // --- (G) 3 AUTHENTIC SOUTH AFRICAN PETROL STATIONS (Engen, Sasol & Shell Ultra City) ---
  {
    const pumpIslandMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.5 });
    const pumpRedMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.35, metalness: 0.25 });
    const pumpAmberMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.35, metalness: 0.25 });
    const canopyGlowMat = new THREE.MeshStandardMaterial({
      color: '#fef9c3',
      emissive: '#fef08a',
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });

    const petrolSpecs: Array<{
      x: number;
      z: number;
      brand: string;
      sub: string;
      trimHex: string;
    }> = [
      { x: -32, z: -162, brand: 'ENGEN 1-STOP', sub: 'UNLEADED R22.85 · QUICKSHOP', trimHex: '#dc2626' },
      { x: -146, z: 18, brand: 'SASOL TIBANE', sub: 'DIESEL 50PPM · REFUEL & REPAIR', trimHex: '#1d4ed8' },
      { x: 145, z: 166, brand: 'SHELL ULTRA CITY', sub: 'V-POWER · CAR WASH & FAST FOOD', trimHex: '#eab308' },
    ];

    for (const ps of petrolSpecs) {
      const station = new THREE.Group();
      const apron = new THREE.Mesh(new THREE.BoxGeometry(22, 0.14, 15), concreteViaductMat);
      apron.position.y = 0.05;
      apron.receiveShadow = true;
      station.add(apron);

      const trimMat = new THREE.MeshStandardMaterial({ color: ps.trimHex, roughness: 0.38, metalness: 0.25 });
      // Illuminated Forecourt Canopy supported by 4 steel pillars
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(17, 0.85, 11), whiteFrameMat);
      canopy.position.set(0, 5.2, 0);
      canopy.castShadow = true;
      const canopyBand = new THREE.Mesh(new THREE.BoxGeometry(17.2, 0.42, 11.2), trimMat);
      canopyBand.position.set(0, 5.55, 0);
      const canopyLightStrip = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.08, 8.6), canopyGlowMat);
      canopyLightStrip.position.set(0, 4.74, 0);
      station.add(canopy, canopyBand, canopyLightStrip);

      for (const [cx, cz] of [[-7.2, -4.2], [7.2, -4.2], [-7.2, 4.2], [7.2, 4.2]]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 5.0, 10), poleMat);
        col.position.set(cx, 2.5, cz);
        station.add(col);
      }

      // Twin Fuel Pump Islands with Color-Coded Dispensers
      for (const ix of [-3.4, 3.4]) {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.22, 6.2), pumpIslandMat);
        curb.position.set(ix, 0.16, 0);
        station.add(curb);
        for (const iz of [-1.7, 1.7]) {
          const pumpBody = new THREE.Mesh(
            new THREE.BoxGeometry(0.75, 1.75, 0.9),
            ix < 0 ? pumpRedMat : pumpAmberMat
          );
          pumpBody.position.set(ix, 1.05, iz);
          const screen = new THREE.Mesh(new THREE.BoxGeometry(0.79, 0.42, 0.56), canopyGlowMat);
          screen.position.set(ix, 1.45, iz);
          station.add(pumpBody, screen);
        }
      }

      // Convenience QuickShop Kiosk behind the forecourt (matches petrol_*_shop colliders)
      const shopZ = ps.z < 0 ? 14 : -14;
      const shop = new THREE.Mesh(new THREE.BoxGeometry(18, 4.8, 7.5), concreteDarkMat);
      shop.position.set(0, 2.4, shopZ);
      shop.castShadow = true;
      const shopWindow = new THREE.Mesh(new THREE.BoxGeometry(14, 2.5, 7.62), glassTowerMat);
      shopWindow.position.set(0, 2.0, shopZ);
      const shopSign = new THREE.Mesh(
        new THREE.PlaneGeometry(14, 2.0),
        new THREE.MeshBasicMaterial({
          map: createSignTexture(ps.brand, ps.sub, '#0f172a', ps.trimHex),
        })
      );
      shopSign.position.set(0, 4.4, shopZ + (shopZ > 0 ? -3.82 : 3.82));
      if (shopZ > 0) shopSign.rotation.y = Math.PI;
      station.add(shop, shopWindow, shopSign);

      // Tall Price Totem Pole beside highway
      const totemPole = new THREE.Mesh(new THREE.BoxGeometry(1.1, 7.2, 0.5), poleMat);
      totemPole.position.set(-10.2, 3.6, -5.5);
      const totemBoard = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 3.6, 0.65),
        new THREE.MeshBasicMaterial({
          map: createSignTexture(ps.brand, '95: R22.85 | DSL: R21.40', '#090d14', '#facc15'),
        })
      );
      totemBoard.position.set(-10.2, 5.4, -5.5);
      station.add(totemPole, totemBoard);

      station.position.set(ps.x, 0, ps.z);
      scene.add(station);
    }
  }

  // 8B. Family Backyard Playground (Shared Polokwane Mansion), Mall Café Romance Patio & Park Proposal Gazebo
  const swingPivots: Array<{ pivot: THREE.Group; phase: number }> = [];
  const playgroundFixtures: PlaygroundFixtureHandle[] = [];

  {
    const yardX = 181;
    const yardZ = -140;
    const yardG = new THREE.Group();
    const yGround = groundHeightAt(yardX, yardZ);
    yardG.position.set(yardX, yGround, yardZ);

    const lushLawn = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 24),
      new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.9 })
    );
    lushLawn.rotation.x = -Math.PI / 2;
    lushLawn.position.y = 0.04;
    yardG.add(lushLawn);

    const fenceMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.72 });
    const woodMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.78 });
    // White backyard fence along North, East, South
    const fBack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.3, 24), fenceMat);
    fBack.position.set(10, 0.65, 0);
    const fNorth = new THREE.Mesh(new THREE.BoxGeometry(20, 1.3, 0.28), fenceMat);
    fNorth.position.set(0, 0.65, -12);
    const fSouth = new THREE.Mesh(new THREE.BoxGeometry(20, 1.3, 0.28), fenceMat);
    fSouth.position.set(0, 0.65, 12);
    yardG.add(fBack, fNorth, fSouth);

    // 1. Wooden Swing Set with festive bunting flags & animated seats
    const swingFrame = new THREE.Group();
    swingFrame.position.set(2, 0, -7);
    const legGeo = new THREE.CylinderGeometry(0.09, 0.1, 3.2, 8);
    for (const sx of [-2.1, 2.1]) {
      for (const sz of [-0.9, 0.9]) {
        const post = new THREE.Mesh(legGeo, woodMat);
        post.position.set(sx, 1.45, sz * 0.65);
        post.rotation.x = sz > 0 ? -0.28 : 0.28;
        swingFrame.add(post);
      }
    }
    const topBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 4.7, 10), woodMat);
    topBeam.rotation.z = Math.PI / 2;
    topBeam.position.set(0, 2.9, 0);
    swingFrame.add(topBeam);

    const ropeMat = new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.8 });
    const flagColors = ['#3b82f6', '#facc15', '#ef4444', '#22c55e'];
    flagColors.forEach((fc, fi) => {
      const flag = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 0.34, 3),
        new THREE.MeshStandardMaterial({ color: fc, roughness: 0.6 })
      );
      flag.rotation.x = Math.PI;
      flag.position.set(-1.35 + fi * 0.9, 2.68, 0.12);
      swingFrame.add(flag);
    });
    [-0.95, 0.95].forEach((seatX, si) => {
      const pivot = new THREE.Group();
      pivot.position.set(seatX, 2.86, 0);
      for (const rx of [-0.32, 0.32]) {
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.15, 6), ropeMat);
        rope.position.set(rx, -1.08, 0);
        pivot.add(rope);
      }
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.09, 0.36), woodMat);
      seat.position.set(0, -2.14, 0);
      pivot.add(seat);
      swingFrame.add(pivot);
      swingPivots.push({ pivot, phase: si * 1.4 });
    });
    yardG.add(swingFrame);
    playgroundFixtures.push({
      type: 'swing',
      label: 'Family Garden Swing',
      x: yardX + 2,
      z: yardZ - 7,
    });

    // 2. Whale Toddler Slide (Aqua & Sunny Orange)
    const whaleG = new THREE.Group();
    whaleG.position.set(5.8, 0, -0.5);
    const aquaMat = new THREE.MeshStandardMaterial({ color: '#14b8a6', roughness: 0.42 });
    const chuteMat = new THREE.MeshStandardMaterial({ color: '#fb923c', roughness: 0.32 });
    const whaleL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.35, 2.5), aquaMat);
    whaleL.position.set(-0.55, 0.68, 0);
    const whaleR = whaleL.clone();
    whaleR.position.x = 0.55;
    const chute = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 2.35), chuteMat);
    chute.position.set(0, 0.65, 0.12);
    chute.rotation.x = 0.44;
    const whaleStep = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.9, 0.65), aquaMat);
    whaleStep.position.set(0, 0.45, -0.95);
    whaleG.add(whaleL, whaleR, chute, whaleStep);
    yardG.add(whaleG);
    playgroundFixtures.push({
      type: 'slide',
      label: 'Toddler Whale Slide',
      x: yardX + 5.8,
      z: yardZ - 0.5,
    });

    // 3. Foam Playmat, Toy Chest, Building Blocks & Boombox
    const playmat = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.06, 3.2),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.85 })
    );
    playmat.position.set(-1.5, 0.07, 4.5);
    const toyChest = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 0.85, 0.82),
      new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.5 })
    );
    toyChest.position.set(1.6, 0.46, 5.2);
    const toyLid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 1.35, 10, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: '#3b82f6', roughness: 0.45 })
    );
    toyLid.rotation.z = Math.PI / 2;
    toyLid.position.set(1.6, 0.88, 5.2);
    yardG.add(playmat, toyChest, toyLid);
    ['#ef4444', '#facc15', '#22c55e'].forEach((bc, bi) => {
      const blk = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.28, 0.28),
        new THREE.MeshStandardMaterial({ color: bc, roughness: 0.55 })
      );
      blk.position.set(-2.1 + bi * 0.55, 0.21, 4.2 + (bi % 2) * 0.45);
      yardG.add(blk);
    });
    const boombox = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.36, 0.26),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4, metalness: 0.5 })
    );
    boombox.position.set(-3.1, 0.24, 3.2);
    yardG.add(boombox);
    playgroundFixtures.push({
      type: 'playmat',
      label: 'Kids Playmat & Toy Box',
      x: yardX - 1.5,
      z: yardZ + 4.5,
    });

    // 4. Backyard Water Slip-and-Slide
    const slipLane = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.08, 7.2),
      new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.14, metalness: 0.12 })
    );
    slipLane.position.set(5.2, 0.07, 6.8);
    const slipRailL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 7.2, 10),
      new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.28 })
    );
    slipRailL.rotation.x = Math.PI / 2;
    slipRailL.position.set(4.1, 0.14, 6.8);
    const slipRailR = slipRailL.clone();
    slipRailR.position.x = 6.3;
    yardG.add(slipLane, slipRailL, slipRailR);
    playgroundFixtures.push({
      type: 'slip_slide',
      label: 'Water Slip-and-Slide',
      x: yardX + 5.2,
      z: yardZ + 6.8,
    });

    // 5. Patio Deck + Umbrella Bistro Table + Pizza, Sodas & Highchair
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 0.26, 6.2),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.8 })
    );
    deck.position.set(-6.5, 0.13, -4.5);
    const tableTop = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.15, 0.09, 18),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 })
    );
    tableTop.position.set(-6.5, 1.05, -4.5);
    const umbrellaPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 2.8, 8),
      new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.6 })
    );
    umbrellaPole.position.set(-6.5, 2.35, -4.5);
    const umbrellaTop = new THREE.Mesh(
      new THREE.ConeGeometry(2.15, 0.65, 12),
      new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.72 })
    );
    umbrellaTop.position.set(-6.5, 3.65, -4.5);
    const pizza = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.05, 12),
      new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.6 })
    );
    pizza.position.set(-6.5, 1.12, -4.5);
    const highchair = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.95, 0.55),
      new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.55 })
    );
    highchair.position.set(-7.9, 0.65, -4.5);
    yardG.add(deck, tableTop, umbrellaPole, umbrellaTop, pizza, highchair);
    playgroundFixtures.push({
      type: 'patio_table',
      label: 'Family Patio Table',
      x: yardX - 6.5,
      z: yardZ - 4.5,
    });

    scene.add(yardG);

    // 6. Mall of the North Café Date Patio [6, 0, -34]
    const cafeG = new THREE.Group();
    const cafeGround = groundHeightAt(6, -34);
    cafeG.position.set(6, cafeGround, -34);
    const cafeTable = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.95, 0.08, 16),
      new THREE.MeshStandardMaterial({ color: '#292524', roughness: 0.4, metalness: 0.4 })
    );
    cafeTable.position.set(0, 0.85, 0);
    const cafeLeg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.35, 0.82, 10),
      new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.6 })
    );
    cafeLeg.position.set(0, 0.41, 0);
    const cafePizza = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.26, 0.04, 12),
      new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: 0.6 })
    );
    cafePizza.position.set(0, 0.91, 0);
    const cafeSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 1.05, 0.12),
      new THREE.MeshStandardMaterial({
        map: createSignTexture('CAFÉ DATE', 'COFFEE & PIZZA', '#78350f', '#fef3c7'),
      })
    );
    cafeSign.position.set(-1.6, 0.54, 0.8);
    cafeSign.rotation.y = 0.35;
    for (const cxOff of [-1.25, 1.25]) {
      const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.55), woodMat);
      chairSeat.position.set(cxOff, 0.48, 0);
      const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.65, 0.55), woodMat);
      chairBack.position.set(cxOff + Math.sign(cxOff) * 0.24, 0.8, 0);
      cafeG.add(chairSeat, chairBack);
    }
    cafeG.add(cafeTable, cafeLeg, cafePizza, cafeSign);
    scene.add(cafeG);

    // 7. Polokwane Civic Park Romance Proposal Gazebo [48, 0, -4]
    const gazeboG = new THREE.Group();
    const gGround = groundHeightAt(48, -4);
    gazeboG.position.set(48, gGround, -4);
    const whiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.5 });
    const flowerMat = new THREE.MeshStandardMaterial({ color: '#f43f5e', roughness: 0.65 });
    const gPad = new THREE.Mesh(
      new THREE.CylinderGeometry(3.8, 4.0, 0.14, 24),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.75 })
    );
    gPad.position.y = 0.07;
    gazeboG.add(gPad);
    [
      [-2.3, -2.3],
      [2.3, -2.3],
      [-2.3, 2.3],
      [2.3, 2.3],
    ].forEach(([px, pz]) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.2, 10), whiteMat);
      col.position.set(px, 1.6, pz);
      const rose = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), flowerMat);
      rose.position.set(px, 2.95, pz);
      gazeboG.add(col, rose);
    });
    const gRoof = new THREE.Mesh(new THREE.ConeGeometry(4.1, 1.4, 8), whiteMat);
    gRoof.position.y = 3.9;
    const heartLamp = new THREE.PointLight('#fb7185', 1.4, 14);
    heartLamp.position.set(0, 2.8, 0);
    gazeboG.add(gRoof, heartLamp);
    scene.add(gazeboG);
  }

  // 9. Active Mission Checkpoint Beacon Group
  const checkpointGroup = new THREE.Group();
  checkpointGroup.visible = false;
  const checkpointRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.2, 0.22, 10, 32),
    new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#f59e0b',
      emissiveIntensity: 1.4,
    })
  );
  checkpointRing.rotation.x = Math.PI / 2;
  checkpointRing.position.y = 0.25;

  const checkpointBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(1.4, 2.6, 26, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  checkpointBeam.position.y = 13;
  checkpointGroup.add(checkpointRing, checkpointBeam);
  scene.add(checkpointGroup);

  const poiMarkers: THREE.Mesh[] = [];

  return {
    skyDome: { mesh: skyDomeMesh, uniforms: skyUniforms },
    roadMats: [roadMatX, roadMatZ],
    streetLightMeshes: streetLampBulbMat,
    towerMaterial: glassTowerMat,
    cityFacadeMats: [cityBrickMat, cityGreenMat],
    beaconMaterial,
    waterNormal: textures.waterNormal,
    trafficLights: { ewRedMat, ewAmberMat, ewGreenMat, nsRedMat, nsAmberMat, nsGreenMat },
    braaiSmokeParticles,
    checkpointGroup,
    checkpointRing,
    checkpointBeam,
    poiMarkers,
    animals,
    houseDoors,
    showroomCars,
    footballMesh: castleFootballMesh,
    footballHome: castleFootballHome,
    heliRotor: castleHeliRotor,
    viaductTraffic,
    skyAirliner,
    swayTrees,
    waveWaterMeshes,
    swingPivots,
    playgroundFixtures,
  };
}
