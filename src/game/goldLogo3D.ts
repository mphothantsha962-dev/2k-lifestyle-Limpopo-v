import * as THREE from 'three';

/**
 * Clean geometric stroke-based glyph builder returning extruded 3D beveled shapes
 * for "2K LIFESTYLE" with zero external font files or network fetches.
 */
type RectDef = [number, number, number, number]; // [x, y, w, h] in 0..1 width, 0..1.4 height
type GlyphDef = {
  width: number;
  rects: RectDef[];
  polys?: Array<Array<[number, number]>>;
};

const T = 0.21; // crisp bold stroke thickness
const H = 1.4;  // cap height

const GLYPHS: Record<string, GlyphDef> = {
  '2': {
    width: 0.96,
    rects: [
      [0, H - T, 0.96, T],
      [0.96 - T, H * 0.5 - T * 0.4, T, H * 0.5 + T * 0.4],
      [0, H * 0.5 - T * 0.5, 0.96, T],
      [0, 0, T, H * 0.5 + T * 0.4],
      [0, 0, 0.96, T],
    ],
  },
  K: {
    width: 0.98,
    rects: [[0, 0, T, H]],
    polys: [
      [
        [T * 0.85, H * 0.52],
        [0.72, H],
        [0.98, H],
        [T * 0.95 + 0.14, H * 0.5],
      ],
      [
        [T * 0.95, H * 0.54],
        [T * 0.95 + 0.22, H * 0.62],
        [0.98, 0],
        [0.72, 0],
      ],
    ],
  },
  L: {
    width: 0.84,
    rects: [
      [0, 0, T, H],
      [0, 0, 0.84, T],
    ],
  },
  I: {
    width: 0.34,
    rects: [
      [0.065, 0, T, H],
      [0, H - T * 0.82, 0.34, T * 0.82],
      [0, 0, 0.34, T * 0.82],
    ],
  },
  F: {
    width: 0.84,
    rects: [
      [0, 0, T, H],
      [0, H - T, 0.84, T],
      [0, H * 0.5 - T * 0.45, 0.68, T * 0.92],
    ],
  },
  E: {
    width: 0.86,
    rects: [
      [0, 0, T, H],
      [0, H - T, 0.86, T],
      [0, H * 0.5 - T * 0.45, 0.7, T * 0.92],
      [0, 0, 0.86, T],
    ],
  },
  S: {
    width: 0.92,
    rects: [
      [0, H - T, 0.92, T],
      [0, H * 0.5 - T * 0.35, T, H * 0.5 + T * 0.35],
      [0, H * 0.5 - T * 0.5, 0.92, T],
      [0.92 - T, 0, T, H * 0.5 + T * 0.4],
      [0, 0, 0.92, T],
    ],
  },
  T: {
    width: 0.92,
    rects: [
      [0, H - T, 0.92, T],
      [0.46 - T * 0.5, 0, T, H],
    ],
  },
  Y: {
    width: 0.96,
    rects: [[0.48 - T * 0.5, 0, T, H * 0.56]],
    polys: [
      [
        [0, H],
        [0.24, H],
        [0.54, H * 0.48],
        [0.36, H * 0.48],
      ],
      [
        [0.72, H],
        [0.96, H],
        [0.6, H * 0.48],
        [0.42, H * 0.48],
      ],
    ],
  },
};

function shapeFromRect([x, y, w, h]: RectDef): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(x, y);
  s.lineTo(x + w, y);
  s.lineTo(x + w, y + h);
  s.lineTo(x, y + h);
  s.closePath();
  return s;
}

function shapeFromPoly(pts: Array<[number, number]>): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    s.lineTo(pts[i][0], pts[i][1]);
  }
  s.closePath();
  return s;
}

function createGoldGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(256, 128, 12, 256, 128, 250);
    grad.addColorStop(0, 'rgba(255, 224, 128, 0.72)');
    grad.addColorStop(0.32, 'rgba(245, 178, 38, 0.34)');
    grad.addColorStop(0.68, 'rgba(180, 96, 8, 0.1)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface GoldLogoRig {
  group: THREE.Group;
  goldMat: THREE.MeshPhysicalMaterial;
  trimMat: THREE.MeshStandardMaterial;
  haloMat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function buildGoldLogo3D(): GoldLogoRig {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];

  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xffd25a,
    metalness: 0.96,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    emissive: 0xd98200,
    emissiveIntensity: 0.42,
    envMapIntensity: 1.65,
    transparent: true,
    opacity: 1,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xffe89e,
    metalness: 0.95,
    roughness: 0.22,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.75,
    transparent: true,
    opacity: 1,
  });

  const extrudeSettings: THREE.ExtrudeGeometryOptions = {
    depth: 0.34,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.045,
    bevelThickness: 0.05,
  };

  const buildWordLine = (word: string, scale: number, tracking: number): THREE.Group => {
    const lineGroup = new THREE.Group();
    let cursorX = 0;

    for (let i = 0; i < word.length; i++) {
      const ch = word[i];
      if (ch === ' ') {
        cursorX += 0.55 * scale;
        continue;
      }
      const def = GLYPHS[ch];
      if (!def) continue;

      const shapes: THREE.Shape[] = def.rects.map(shapeFromRect);
      if (def.polys) {
        for (const poly of def.polys) shapes.push(shapeFromPoly(poly));
      }

      const letterGroup = new THREE.Group();
      for (const sh of shapes) {
        const geo = new THREE.ExtrudeGeometry(sh, extrudeSettings);
        geometries.push(geo);
        const mesh = new THREE.Mesh(geo, goldMat);
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        letterGroup.add(mesh);
      }

      letterGroup.scale.setScalar(scale);
      letterGroup.position.x = cursorX;
      lineGroup.add(letterGroup);
      cursorX += (def.width + tracking) * scale;
    }

    const totalW = Math.max(0.1, cursorX - tracking * scale);
    lineGroup.position.x = -totalW / 2;
    return lineGroup;
  };

  // Hero stacked lockup: "2K" big on top + "LIFESTYLE" sleek wide below
  const twoK = buildWordLine('2K', 1.48, 0.2);
  twoK.position.y = 0.22;
  twoK.position.z = -0.17;
  group.add(twoK);

  const lifestyle = buildWordLine('LIFESTYLE', 0.54, 0.24);
  lifestyle.position.y = -0.82;
  lifestyle.position.z = -0.12;
  group.add(lifestyle);

  // Sleek beveled gold accent bar flanking the lockup
  const barGeo = new THREE.BoxGeometry(6.2, 0.055, 0.14);
  geometries.push(barGeo);
  const bar = new THREE.Mesh(barGeo, trimMat);
  bar.position.set(0, -0.02, 0.02);
  group.add(bar);

  // Soft diamond divider on center bar
  const gemGeo = new THREE.OctahedronGeometry(0.11, 0);
  geometries.push(gemGeo);
  const gem = new THREE.Mesh(gemGeo, trimMat);
  gem.scale.set(1.2, 1.0, 0.45);
  gem.position.set(0, -0.02, 0.08);
  group.add(gem);

  // Additive golden halo glow behind letters (zero shadowBlur!)
  const haloTex = createGoldGlowTexture();
  const haloMat = new THREE.MeshBasicMaterial({
    map: haloTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const haloGeo = new THREE.PlaneGeometry(11.5, 5.4);
  geometries.push(haloGeo);
  const halo = new THREE.Mesh(haloGeo, haloMat);
  halo.position.set(0, 0.35, -0.75);
  group.add(halo);

  return {
    group,
    goldMat,
    trimMat,
    haloMat,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      goldMat.dispose();
      trimMat.dispose();
      haloMat.dispose();
      haloTex.dispose();
    },
  };
}
