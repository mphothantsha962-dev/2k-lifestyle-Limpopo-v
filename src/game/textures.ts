import * as THREE from 'three';

export interface WorldTextures {
  asphaltX: THREE.CanvasTexture;
  asphaltZ: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  sidewalkNormal: THREE.CanvasTexture;
  crosswalk: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  grassNormal: THREE.CanvasTexture;
  buildingGlass: THREE.CanvasTexture;
  buildingEmissive: THREE.CanvasTexture;
  buildingNormal: THREE.CanvasTexture;
  cityBrickFacade: THREE.CanvasTexture;
  cityGreenFacade: THREE.CanvasTexture;
  cityFacadeEmissive: THREE.CanvasTexture;
  townshipWall: THREE.CanvasTexture;
  corrugatedZinc: THREE.CanvasTexture;
  zincNormal: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  skinNormal: THREE.CanvasTexture;
  fabricNormal: THREE.CanvasTexture;
  hairBump: THREE.CanvasTexture;
  rockTex: THREE.CanvasTexture;
  particleSoft: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  taxiStripe: THREE.CanvasTexture;
  licensePlate: THREE.CanvasTexture;
  grilleMesh: THREE.CanvasTexture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

function finalizeDataTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

/** Convert a grayscale height array [0..1] into a tangent-space RGB normal map canvas */
function heightToNormalCanvas(
  height: Float32Array,
  size: number,
  strength: number
): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const sample = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return height[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const nz = 1.0;
      const len = Math.hypot(dX, dY, nz) || 1;
      const nx = -dX / len;
      const ny = -dY / len;
      const iz = nz / len;

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((iz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

// Deterministic pseudo-random helper for crisp repeatable AAA textures
function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise2D(x: number, y: number, period: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % period) + period) % period;
  const y0 = ((yi % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y1 = (y0 + 1) % period;
  const a = hash2(x0, y0);
  const b = hash2(x1, y0);
  const c = hash2(x0, y1);
  const d = hash2(x1, y1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function createWorldTextures(renderer: THREE.WebGLRenderer): WorldTextures {
  const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy());

  // 1. Clean 4-Lane Asphalt with Double Solid Yellow Centerlines & Dashed White Lane Dividers
  const paintAsphaltBase = (ctx: CanvasRenderingContext2D, w: number, h: number, horizontal: boolean) => {
    ctx.fillStyle = '#2c313a';
    ctx.fillRect(0, 0, w, h);

    // Subtle tire wear lanes across 4 lanes
    if (horizontal) {
      const grad1 = ctx.createLinearGradient(0, 0, 0, h);
      grad1.addColorStop(0, 'rgba(56, 62, 72, 0.36)');
      grad1.addColorStop(0.14, 'rgba(26, 30, 38, 0.48)');
      grad1.addColorStop(0.25, 'rgba(52, 58, 68, 0.24)');
      grad1.addColorStop(0.38, 'rgba(26, 30, 38, 0.48)');
      grad1.addColorStop(0.5, 'rgba(50, 56, 66, 0.28)');
      grad1.addColorStop(0.62, 'rgba(26, 30, 38, 0.48)');
      grad1.addColorStop(0.75, 'rgba(52, 58, 68, 0.24)');
      grad1.addColorStop(0.86, 'rgba(26, 30, 38, 0.48)');
      grad1.addColorStop(1, 'rgba(56, 62, 72, 0.36)');
      ctx.fillStyle = grad1;
      ctx.fillRect(0, 0, w, h);
    } else {
      const grad1 = ctx.createLinearGradient(0, 0, w, 0);
      grad1.addColorStop(0, 'rgba(56, 62, 72, 0.36)');
      grad1.addColorStop(0.14, 'rgba(26, 30, 38, 0.48)');
      grad1.addColorStop(0.25, 'rgba(52, 58, 68, 0.24)');
      grad1.addColorStop(0.38, 'rgba(26, 30, 38, 0.48)');
      grad1.addColorStop(0.5, 'rgba(50, 56, 66, 0.28)');
      grad1.addColorStop(0.62, 'rgba(26, 30, 38, 0.48)');
      grad1.addColorStop(0.75, 'rgba(52, 58, 68, 0.24)');
      grad1.addColorStop(0.86, 'rgba(26, 30, 38, 0.48)');
      grad1.addColorStop(1, 'rgba(56, 62, 72, 0.36)');
      ctx.fillStyle = grad1;
      ctx.fillRect(0, 0, w, h);
    }

    // Subtle weathered asphalt tonal patches for depth (no flat plastic look)
    for (let p = 0; p < 18; p++) {
      const px = hash2(p * 3.1, horizontal ? 1.7 : 9.3) * w;
      const py = hash2(p * 7.4, horizontal ? 5.2 : 2.9) * h;
      const pw = 50 + hash2(p, 11) * 140;
      const ph = 30 + hash2(p, 17) * 90;
      const darkPatch = p % 2 === 0;
      ctx.fillStyle = darkPatch ? 'rgba(18, 22, 28, 0.16)' : 'rgba(72, 80, 92, 0.11)';
      ctx.fillRect(px, py, pw, ph);
    }

    // Deterministic high-density stone aggregate grain
    for (let i = 0; i < 20000; i++) {
      const x = hash2(i * 1.13, 0.71) * w;
      const y = hash2(i * 2.41, 4.37) * h;
      const v = 30 + Math.floor(hash2(i, 9.1) * 46);
      ctx.fillStyle = `rgba(${v},${v + 2},${v + 6},0.58)`;
      ctx.fillRect(x, y, i % 4 === 0 ? 2 : 1.35, i % 5 === 0 ? 2 : 1.35);
    }

    // Double solid yellow center lines + dashed white lane dividers + crisp white edge shoulders + dark gutter shadow
    if (horizontal) {
      // Subtle curb gutter AO along both road edges
      const gTop = ctx.createLinearGradient(0, 0, 0, 26);
      gTop.addColorStop(0, 'rgba(8, 10, 14, 0.52)');
      gTop.addColorStop(1, 'rgba(8, 10, 14, 0)');
      ctx.fillStyle = gTop;
      ctx.fillRect(0, 0, w, 26);
      const gBot = ctx.createLinearGradient(0, h, 0, h - 26);
      gBot.addColorStop(0, 'rgba(8, 10, 14, 0.52)');
      gBot.addColorStop(1, 'rgba(8, 10, 14, 0)');
      ctx.fillStyle = gBot;
      ctx.fillRect(0, h - 26, w, 26);

      // Crisp outer white edge lines
      ctx.fillStyle = 'rgba(241, 245, 249, 0.9)';
      ctx.fillRect(0, 14, w, 6);
      ctx.fillRect(0, h - 20, w, 6);

      // Double solid yellow center lines
      ctx.fillStyle = '#eab308';
      ctx.fillRect(0, h / 2 - 14, w, 9);
      ctx.fillRect(0, h / 2 + 5, w, 9);
      ctx.fillStyle = 'rgba(254, 240, 138, 0.55)';
      ctx.fillRect(0, h / 2 - 13, w, 2);
      ctx.fillRect(0, h / 2 + 6, w, 2);

      // Dashed white lane dividers on top & bottom carriageways
      ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
      for (let x = 28; x < w; x += 144) {
        ctx.fillRect(x, h * 0.26 - 4, 72, 8);
        ctx.fillRect(x, h * 0.74 - 4, 72, 8);
      }
    } else {
      const gLeft = ctx.createLinearGradient(0, 0, 26, 0);
      gLeft.addColorStop(0, 'rgba(8, 10, 14, 0.52)');
      gLeft.addColorStop(1, 'rgba(8, 10, 14, 0)');
      ctx.fillStyle = gLeft;
      ctx.fillRect(0, 0, 26, h);
      const gRight = ctx.createLinearGradient(w, 0, w - 26, 0);
      gRight.addColorStop(0, 'rgba(8, 10, 14, 0.52)');
      gRight.addColorStop(1, 'rgba(8, 10, 14, 0)');
      ctx.fillStyle = gRight;
      ctx.fillRect(w - 26, 0, 26, h);

      ctx.fillStyle = 'rgba(241, 245, 249, 0.9)';
      ctx.fillRect(14, 0, 6, h);
      ctx.fillRect(w - 20, 0, 6, h);

      ctx.fillStyle = '#eab308';
      ctx.fillRect(w / 2 - 14, 0, 9, h);
      ctx.fillRect(w / 2 + 5, 0, 9, h);
      ctx.fillStyle = 'rgba(254, 240, 138, 0.55)';
      ctx.fillRect(w / 2 - 13, 0, 2, h);
      ctx.fillRect(w / 2 + 6, 0, 2, h);

      ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
      for (let y = 28; y < h; y += 144) {
        ctx.fillRect(w * 0.26 - 4, y, 8, 72);
        ctx.fillRect(w * 0.74 - 4, y, 8, 72);
      }
    }
  };

  const [roadCanvasX, rCtxX] = makeCanvas(1024, 512);
  paintAsphaltBase(rCtxX, 1024, 512, true);
  const asphaltX = finalizeColorTexture(roadCanvasX, maxAniso, 22, 1);

  const [roadCanvasZ, rCtxZ] = makeCanvas(512, 1024);
  paintAsphaltBase(rCtxZ, 512, 1024, false);
  const asphaltZ = finalizeColorTexture(roadCanvasZ, maxAniso, 1, 22);

  // Asphalt micro-aggregate bump + puddle-variation roughness map (512x512)
  const [bumpCanvas, bMapCtx] = makeCanvas(512, 512);
  const [roughCanvas, roughCtx] = makeCanvas(512, 512);
  bMapCtx.fillStyle = '#808080';
  bMapCtx.fillRect(0, 0, 512, 512);
  roughCtx.fillStyle = '#d4d4d4';
  roughCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 4) {
    for (let x = 0; x < 512; x += 4) {
      const patch = valueNoise2D(x * 0.025, y * 0.025, 16);
      const rVal = Math.round(165 + patch * 75);
      roughCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      roughCtx.fillRect(x, y, 4, 4);
    }
  }
  for (let i = 0; i < 20000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 78 + Math.floor(Math.random() * 96);
    bMapCtx.fillStyle = `rgb(${v},${v},${v})`;
    bMapCtx.fillRect(x, y, 2, 2);
  }
  const asphaltBump = finalizeDataTexture(bumpCanvas, maxAniso, 24, 24);
  const asphaltRoughness = finalizeDataTexture(roughCanvas, maxAniso, 12, 12);

  // Terracotta Red-Brick Sidewalk Pavers with Grey Concrete Curb + Matching Normal Map
  const [swCanvas, swCtx] = makeCanvas(512, 512);
  const swH = new Float32Array(512 * 512);
  swCtx.fillStyle = '#b65a4b';
  swCtx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 16; row++) {
    const y0 = row * 32;
    const offset = row % 2 === 0 ? 0 : 32;
    for (let col = -1; col < 9; col++) {
      const x0 = col * 64 + offset;
      const shade = hash2(col + 10, row + 3);
      const r = Math.round(164 + shade * 30);
      const g = Math.round(76 + shade * 20);
      const b = Math.round(64 + shade * 16);
      swCtx.fillStyle = `rgb(${r},${g},${b})`;
      swCtx.fillRect(x0 + 2, y0 + 2, 60, 28);
    }
  }
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const row = Math.floor(y / 32);
      const offset = row % 2 === 0 ? 0 : 32;
      const gx = (x + offset) % 64;
      const gy = y % 32;
      const bevel = gx < 3 || gx > 61 || gy < 3 || gy > 29 ? 0.16 : 0.74;
      swH[y * 512 + x] = bevel + hash2(x, y) * 0.14;
    }
  }
  // Subtle sand/mineral flecks across terracotta bricks
  for (let i = 0; i < 4800; i++) {
    const v = 140 + Math.floor(Math.random() * 55);
    swCtx.fillStyle = `rgba(${v},${Math.round(v * 0.65)},${Math.round(v * 0.55)},0.28)`;
    swCtx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  const sidewalk = finalizeColorTexture(swCanvas, maxAniso, 12, 1);
  const sidewalkNormal = finalizeDataTexture(heightToNormalCanvas(swH, 512, 1.9), maxAniso, 12, 1);

  // Zebra Crosswalk Stripe
  const [cwCanvas, cwCtx] = makeCanvas(512, 256);
  cwCtx.clearRect(0, 0, 512, 256);
  cwCtx.fillStyle = '#f8fafc';
  for (let x = 20; x < 492; x += 64) {
    cwCtx.fillRect(x, 22, 36, 212);
  }
  const crosswalk = finalizeColorTexture(cwCanvas, maxAniso, 1, 1);

  // 2. Highveld Savannah & Red Limpopo Soil Texture + Matching Normal Map (512x512)
  const [grassCanvas, gCtx] = makeCanvas(512, 512);
  const grassH = new Float32Array(512 * 512);
  const gImg = gCtx.createImageData(512, 512);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const macro = valueNoise2D(x * 0.022, y * 0.022, 12);
      const mid = valueNoise2D(x * 0.08, y * 0.08, 42);
      const micro = hash2(x, y);
      const soilMix = Math.max(0, Math.min(1, (macro - 0.36) * 2.1));
      // Blend rich bushveld olive grass (#4f6132) with warm Limpopo red-ochre earth (#8b623f)
      const r = Math.round(78 + soilMix * 62 + (mid - 0.5) * 26 + (micro - 0.5) * 18);
      const g = Math.round(97 + soilMix * 12 + (mid - 0.5) * 24 + (micro - 0.5) * 16);
      const b = Math.round(48 + soilMix * 16 + (mid - 0.5) * 14 + (micro - 0.5) * 12);
      const idx = (y * 512 + x) * 4;
      gImg.data[idx] = Math.max(0, Math.min(255, r));
      gImg.data[idx + 1] = Math.max(0, Math.min(255, g));
      gImg.data[idx + 2] = Math.max(0, Math.min(255, b));
      gImg.data[idx + 3] = 255;
      grassH[y * 512 + x] = macro * 0.55 + mid * 0.3 + micro * 0.15;
    }
  }
  gCtx.putImageData(gImg, 0, 0);
  // Crisp grass blade & pebble micro strokes
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    gCtx.fillStyle = i % 3 === 0 ? 'rgba(138, 112, 68, 0.35)' : 'rgba(65, 84, 38, 0.42)';
    gCtx.fillRect(x, y, 1.5, 3 + (i % 3));
  }
  const grass = finalizeColorTexture(grassCanvas, maxAniso, 36, 36);
  const grassNormal = finalizeDataTexture(heightToNormalCanvas(grassH, 512, 1.6), maxAniso, 36, 36);

  // 3. High-Res Curtain-Wall Skyscraper Glass Facade + Night Emissive + Mullion Normal Map (512x1024)
  const [glassCanvas, bCtx] = makeCanvas(512, 1024);
  const [emisCanvas, eCtx] = makeCanvas(512, 1024);
  const bldgH = new Float32Array(512 * 512);
  bCtx.fillStyle = '#0f1726';
  bCtx.fillRect(0, 0, 512, 1024);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, 512, 1024);

  const cols = 10;
  const rows = 20;
  const cw = 512 / cols;
  const rh = 1024 / rows;
  for (let r = 0; r < rows; r++) {
    // Structural floor spandrel band
    bCtx.fillStyle = '#1b2638';
    bCtx.fillRect(0, r * rh, 512, 8);
    for (let c = 0; c < cols; c++) {
      const litRoll = hash2(c * 7 + 3, r * 13 + 5);
      const lit = litRoll > 0.52;
      const gx = c * cw + 4;
      const gy = r * rh + 9;
      const gw = cw - 8;
      const gh = rh - 13;

      const paneGrad = bCtx.createLinearGradient(gx, gy, gx, gy + gh);
      paneGrad.addColorStop(0, lit ? '#5f7e9e' : '#253c59');
      paneGrad.addColorStop(1, lit ? '#334d6b' : '#122236');
      bCtx.fillStyle = paneGrad;
      bCtx.fillRect(gx, gy, gw, gh);

      // Subtle interior venetian blind / ceiling tube hint
      bCtx.fillStyle = 'rgba(255,255,255,0.08)';
      bCtx.fillRect(gx + 3, gy + 3, gw - 6, 4);

      if (lit) {
        eCtx.fillStyle = litRoll > 0.85 ? '#fef08a' : litRoll > 0.68 ? '#f59e0b' : '#93c5fd';
        eCtx.fillRect(gx + 3, gy + 4, gw - 6, gh - 8);
      }
    }
  }
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const u = (x % Math.floor(512 / cols)) < 5;
      const v = (y % Math.floor(512 / rows)) < 5;
      bldgH[y * 512 + x] = u || v ? 0.85 : 0.25;
    }
  }
  const buildingGlass = finalizeColorTexture(glassCanvas, maxAniso, 1, 1);
  const buildingEmissive = finalizeColorTexture(emisCanvas, maxAniso, 1, 1);
  const buildingNormal = finalizeDataTexture(heightToNormalCanvas(bldgH, 512, 2.2), maxAniso, 1, 1);

  // 3B. Terracotta Brick & Forest-Green City Apartment/Office Facades + Warm Lit Windows
  const buildCityFacade = (baseHex: string, darkHex: string, isBrick: boolean) => {
    const [fCanvas, fCtx] = makeCanvas(512, 512);
    fCtx.fillStyle = baseHex;
    fCtx.fillRect(0, 0, 512, 512);

    if (isBrick) {
      for (let by = 0; by < 512; by += 8) {
        const offset = ((by / 8) % 2) * 10;
        for (let bx = -10; bx < 512; bx += 20) {
          const tone = ((bx * 7 + by * 13) % 5) - 2;
          fCtx.fillStyle = tone > 0 ? 'rgba(255,215,195,0.08)' : 'rgba(25,8,5,0.12)';
          fCtx.fillRect(bx + offset, by, 18, 6);
        }
        fCtx.fillStyle = 'rgba(215,195,180,0.14)';
        fCtx.fillRect(0, by + 6, 512, 2);
      }
    } else {
      for (let x = 0; x < 512; x += 16) {
        fCtx.fillStyle = (x / 16) % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
        fCtx.fillRect(x, 0, 16, 512);
      }
    }

    const fCols = 8;
    const fRows = 6;
    const cellW = 512 / fCols;
    const cellH = 512 / fRows;

    const [eWinCanvas, eWinCtx] = makeCanvas(512, 512);
    eWinCtx.fillStyle = '#000000';
    eWinCtx.fillRect(0, 0, 512, 512);

    for (let r = 0; r < fRows; r++) {
      // Concrete spandrel floor band
      fCtx.fillStyle = '#d6d3d1';
      fCtx.fillRect(0, r * cellH, 512, 8);
      fCtx.fillStyle = darkHex;
      fCtx.fillRect(0, r * cellH + 8, 512, 3);

      for (let c = 0; c < fCols; c++) {
        const wx = c * cellW + 10;
        const wy = r * cellH + 16;
        const ww = cellW - 20;
        const wh = cellH - 24;

        // Crisp white/concrete window surround
        fCtx.fillStyle = '#e7e5e4';
        fCtx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);

        const litRoll = hash2(c * 13 + (isBrick ? 1 : 9), r * 17 + 3);
        const lit = litRoll > 0.56;
        const paneGrad = fCtx.createLinearGradient(wx, wy, wx, wy + wh);
        paneGrad.addColorStop(0, lit ? '#475569' : '#1e293b');
        paneGrad.addColorStop(1, lit ? '#334155' : '#0f172a');
        fCtx.fillStyle = paneGrad;
        fCtx.fillRect(wx, wy, ww, wh);

        // Center vertical & horizontal window mullions
        fCtx.fillStyle = '#cbd5e1';
        fCtx.fillRect(wx + ww / 2 - 1, wy, 2, wh);
        fCtx.fillRect(wx, wy + wh * 0.45, ww, 2);

        if (lit) {
          eWinCtx.fillStyle = litRoll > 0.84 ? '#fef08a' : '#fde047';
          eWinCtx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
        }
      }
    }
    return {
      colorTex: finalizeColorTexture(fCanvas, maxAniso, 1, 1),
      emissiveTex: finalizeColorTexture(eWinCanvas, maxAniso, 1, 1),
    };
  };

  const brickFacade = buildCityFacade('#8f4c3e', '#5c2d23', true);
  const greenFacade = buildCityFacade('#2f5b3f', '#1b3826', false);
  const cityBrickFacade = brickFacade.colorTex;
  const cityGreenFacade = greenFacade.colorTex;
  const cityFacadeEmissive = brickFacade.emissiveTex;

  // 4. Township Textured Plaster Wall & Weathered Corrugated Zinc + Zinc Normal Map
  const [wallCanvas, wCtx] = makeCanvas(512, 512);
  wCtx.fillStyle = '#e5dccb';
  wCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 12000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    wCtx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.055)' : 'rgba(255,255,255,0.08)';
    wCtx.fillRect(x, y, 2.5, 2.5);
  }
  // Subtle lower wall ground splash patina
  const wallPatina = wCtx.createLinearGradient(0, 400, 0, 512);
  wallPatina.addColorStop(0, 'rgba(110, 82, 54, 0)');
  wallPatina.addColorStop(1, 'rgba(110, 82, 54, 0.26)');
  wCtx.fillStyle = wallPatina;
  wCtx.fillRect(0, 400, 512, 112);
  const townshipWall = finalizeColorTexture(wallCanvas, maxAniso, 2, 2);

  const [zincCanvas, zCtx] = makeCanvas(512, 512);
  const zincH = new Float32Array(512 * 512);
  zCtx.fillStyle = '#64748b';
  zCtx.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x++) {
    const wave = Math.sin((x / 16) * Math.PI * 2) * 0.5 + 0.5;
    const shade = Math.round(72 + wave * 82);
    zCtx.fillStyle = `rgb(${shade},${shade + 8},${shade + 18})`;
    zCtx.fillRect(x, 0, 1, 512);
    for (let y = 0; y < 512; y++) {
      zincH[y * 512 + x] = wave;
    }
  }
  // Subtle rust flecks on corrugated sheets
  for (let i = 0; i < 420; i++) {
    zCtx.fillStyle = 'rgba(120, 62, 24, 0.22)';
    zCtx.fillRect(Math.random() * 512, Math.random() * 512, 4 + (i % 6), 12 + (i % 18));
  }
  const corrugatedZinc = finalizeColorTexture(zincCanvas, maxAniso, 3, 2);
  const zincNormal = finalizeDataTexture(heightToNormalCanvas(zincH, 512, 2.6), maxAniso, 3, 2);

  // 5. Water Wave Normal Map (512x512 seamless ripple height)
  const waterH = new Float32Array(512 * 512);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const w1 = valueNoise2D(x * 0.045, y * 0.045, 24);
      const w2 = valueNoise2D(x * 0.11 + 5, y * 0.09 + 2, 48);
      const ripple = Math.sin((x / 512) * Math.PI * 16 + w1 * 3.0) * 0.12;
      waterH[y * 512 + x] = w1 * 0.55 + w2 * 0.33 + ripple;
    }
  }
  const waterNormal = finalizeDataTexture(heightToNormalCanvas(waterH, 512, 2.4), maxAniso, 6, 16);

  // 6. Micro-Pore Skin Normal Map + Cotton Fabric Weave Normal Map + Curly Hair Bump Map
  const skinH = new Float32Array(256 * 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      skinH[y * 256 + x] =
        valueNoise2D(x * 0.22, y * 0.22, 56) * 0.6 + hash2(x, y) * 0.4;
    }
  }
  const skinNormal = finalizeDataTexture(heightToNormalCanvas(skinH, 256, 0.45), maxAniso, 3, 3);

  const fabH = new Float32Array(256 * 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const warp = Math.sin((x / 4) * Math.PI) * 0.5;
      const weft = Math.sin((y / 4) * Math.PI) * 0.5;
      fabH[y * 256 + x] = 0.5 + (warp + weft) * 0.25 + hash2(x, y) * 0.1;
    }
  }
  const fabricNormal = finalizeDataTexture(heightToNormalCanvas(fabH, 256, 1.1), maxAniso, 6, 6);

  const [hairCanvas, hrCtx] = makeCanvas(256, 256);
  hrCtx.fillStyle = '#555555';
  hrCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const v = 50 + Math.floor(Math.random() * 170);
    hrCtx.fillStyle = `rgb(${v},${v},${v})`;
    hrCtx.beginPath();
    hrCtx.arc(Math.random() * 256, Math.random() * 256, 1.6 + (i % 2), 0, Math.PI * 2);
    hrCtx.fill();
  }
  const hairBump = finalizeDataTexture(hairCanvas, maxAniso, 3, 3);

  // 7. Bushveld Rock / Mountain Stone Texture
  const [rockCanvas, rkCtx] = makeCanvas(512, 512);
  const rkImg = rkCtx.createImageData(512, 512);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const n1 = valueNoise2D(x * 0.03, y * 0.03, 16);
      const n2 = valueNoise2D(x * 0.12, y * 0.12, 64);
      const v = Math.round(76 + n1 * 48 + n2 * 26);
      const idx = (y * 512 + x) * 4;
      rkImg.data[idx] = Math.min(255, v + 12);
      rkImg.data[idx + 1] = Math.min(255, v + 4);
      rkImg.data[idx + 2] = Math.min(255, v - 4);
      rkImg.data[idx + 3] = 255;
    }
  }
  rkCtx.putImageData(rkImg, 0, 0);
  const rockTex = finalizeColorTexture(rockCanvas, maxAniso, 4, 4);

  // 8. Soft Radial Particle Texture (for smoke, exhaust, dust, nitro, mist)
  const [partCanvas, ptCtx] = makeCanvas(128, 128);
  const pGrad = ptCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
  pGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  pGrad.addColorStop(0.35, 'rgba(255, 255, 255, 0.72)');
  pGrad.addColorStop(0.75, 'rgba(255, 255, 255, 0.18)');
  pGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ptCtx.fillStyle = pGrad;
  ptCtx.fillRect(0, 0, 128, 128);
  const particleSoft = new THREE.CanvasTexture(partCanvas);
  particleSoft.needsUpdate = true;

  // 9. Soft Radial Contact Shadow
  const [shadowCanvas, sCtx] = makeCanvas(128, 128);
  const grad = sCtx.createRadialGradient(64, 64, 10, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);
  contactShadow.needsUpdate = true;

  // 10. South African Quantum Taxi Stripe Livery
  const [taxiCanvas, tCtx] = makeCanvas(256, 128);
  tCtx.fillStyle = '#f8fafc';
  tCtx.fillRect(0, 0, 256, 128);
  tCtx.fillStyle = '#1d4ed8';
  tCtx.fillRect(0, 72, 256, 14);
  tCtx.fillStyle = '#eab308';
  tCtx.fillRect(0, 86, 256, 10);
  tCtx.fillStyle = '#0f172a';
  tCtx.fillRect(0, 96, 256, 4);
  const taxiStripe = finalizeColorTexture(taxiCanvas, maxAniso, 1, 1);

  // 11. South African Gauteng GP License Plate
  const [plateCanvas, pCtx] = makeCanvas(256, 64);
  pCtx.fillStyle = '#f8fafc';
  pCtx.fillRect(0, 0, 256, 64);
  pCtx.strokeStyle = '#1e293b';
  pCtx.lineWidth = 4;
  pCtx.strokeRect(3, 3, 250, 58);
  pCtx.fillStyle = '#1d4ed8';
  pCtx.fillRect(204, 6, 44, 52);
  pCtx.fillStyle = '#facc15';
  pCtx.fillRect(204, 6, 44, 10);
  pCtx.fillStyle = '#ffffff';
  pCtx.font = 'bold 20px sans-serif';
  pCtx.textAlign = 'center';
  pCtx.textBaseline = 'middle';
  pCtx.fillText('GP', 226, 38);
  pCtx.fillStyle = '#0f172a';
  pCtx.font = 'bold 30px monospace';
  pCtx.fillText('2K 88 MZ', 105, 34);
  const licensePlate = finalizeColorTexture(plateCanvas, maxAniso, 1, 1);

  // 12. Automotive Honeycomb / Slatted Grille Mesh Texture
  const [grilleCanvas, grCtx] = makeCanvas(256, 128);
  grCtx.fillStyle = '#090b0f';
  grCtx.fillRect(0, 0, 256, 128);
  grCtx.strokeStyle = '#2a303c';
  grCtx.lineWidth = 3;
  for (let y = 6; y < 128; y += 12) {
    grCtx.beginPath();
    grCtx.moveTo(0, y);
    grCtx.lineTo(256, y);
    grCtx.stroke();
  }
  for (let x = 0; x < 256; x += 20) {
    grCtx.beginPath();
    grCtx.moveTo(x, 0);
    grCtx.lineTo(x + 10, 128);
    grCtx.stroke();
  }
  const grilleMesh = finalizeColorTexture(grilleCanvas, maxAniso, 2, 1);

  return {
    asphaltX,
    asphaltZ,
    asphaltBump,
    asphaltRoughness,
    sidewalk,
    sidewalkNormal,
    crosswalk,
    grass,
    grassNormal,
    buildingGlass,
    buildingEmissive,
    buildingNormal,
    cityBrickFacade,
    cityGreenFacade,
    cityFacadeEmissive,
    townshipWall,
    corrugatedZinc,
    zincNormal,
    waterNormal,
    skinNormal,
    fabricNormal,
    hairBump,
    rockTex,
    particleSoft,
    contactShadow,
    taxiStripe,
    licensePlate,
    grilleMesh,
  };
}

export function createSignTexture(title: string, subtitle: string, bg: string, accent: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 144);

  ctx.fillStyle = accent;
  ctx.font = 'bold 44px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 64);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subtitle, 256, 114);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
