import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  ShieldCheck,
  SlidersHorizontal,
  User,
  X,
} from 'lucide-react';
import { PROTAGONISTS } from '../game/catalog';
import { buildCharacterGroup } from '../game/models';
import { createSignTexture, createWorldTextures, WorldTextures } from '../game/textures';
import { CharacterPresetDef, ProtagonistDef } from '../game/types';
import { PROTAGONIST_PORTRAITS } from './protagonistPortraits';

function protagonistToPreset(p: ProtagonistDef): CharacterPresetDef {
  return {
    id: p.id,
    title: p.name,
    origin: p.origin,
    gender: p.appearance.gender || 'boy',
    tagline: p.quote,
    starterOutfit: p.starterOutfits[0],
    appearance: p.appearance,
  };
}

interface ChoosePlayerScreenProps {
  initialName: string;
  onSelectCharacter: (preset: CharacterPresetDef, playerName: string) => void;
}

function getTraitsForPreset(preset: CharacterPresetDef): string[] {
  switch (preset.id) {
    case 'tibane_boy':
      return ['RESILIENT', 'RESOURCEFUL', 'COMMUNITY-MINDED'];
    case 'polokwane_girl':
      return ['TRENDSETTER', 'AMBITIOUS', 'CITY-SMART'];
    case 'venda_boy':
      return ['PROUD HERITAGE', 'DISCIPLINED', 'FEARLESS'];
    case 'tsonga_girl':
      return ['VIBRANT SPIRIT', 'ENTREPRENEURIAL', 'CHARISMATIC'];
    case 'pedi_boy':
      return ['ATHLETIC BUILD', 'LOYAL', 'HARDWORKING'];
    case 'farm_boy':
      return ['BUSHVELD TOUGH', 'EARTH-WISE', 'STEADY HANDS'];
    case 'kasi_girl':
      return ['STREET SAVVY', 'BOLD STYLE', 'QUICK REFLEXES'];
    case 'rich_boy':
      return ['HIGH ROLLER', 'CONNECTED', 'SHARP NEGOTIATOR'];
    case 'taxi_driver':
      return ['RANK LEGEND', 'PRECISION DRIVER', 'FAST HUSTLER'];
    case 'soccer_star':
      return ['PRO STAMINA', 'AGILE SPRINTER', 'CROWD FAVORITE'];
    default:
      return ['RESILIENT', 'RESOURCEFUL', 'COMMUNITY-MINDED'];
  }
}

function createSkyBackdropTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#10243d');
  grad.addColorStop(0.32, '#3a688c');
  grad.addColorStop(0.62, '#9eb6bf');
  grad.addColorStop(0.84, '#dfb88b');
  grad.addColorStop(1.0, '#c28b59');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildTownshipBackdrop(textures: WorldTextures): {
  group: THREE.Group;
  signTex: THREE.CanvasTexture;
  skyTex: THREE.CanvasTexture;
} {
  const group = new THREE.Group();

  // Warm Limpopo dust road + ochre terrain
  const groundMat = new THREE.MeshStandardMaterial({
    color: '#b88355',
    map: textures.grass,
    normalMap: textures.grassNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.94,
    metalness: 0.02,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(110, 90), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Dusty township road strip leading into the village
  const roadMat = new THREE.MeshStandardMaterial({
    color: '#9e6f46',
    normalMap: textures.sidewalkNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.92,
  });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 55), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.008, -14);
  road.receiveShadow = true;
  group.add(road);

  // Subtle tire ruts on dusty road
  const rutMat = new THREE.MeshStandardMaterial({ color: '#7e5534', roughness: 0.95 });
  for (const rx of [-1.25, 1.25]) {
    const rut = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 50), rutMat);
    rut.rotation.x = -Math.PI / 2;
    rut.position.set(rx, 0.011, -13);
    rut.receiveShadow = true;
    group.add(rut);
  }

  // Helper: Authentic corrugated-zinc Limpopo township house
  const makeTownshipHouse = (
    w: number,
    h: number,
    d: number,
    wallHex: string,
    roofHex: string
  ) => {
    const house = new THREE.Group();
    const wallMat = new THREE.MeshStandardMaterial({
      color: wallHex,
      map: textures.townshipWall,
      normalMap: textures.buildingNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.88,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    house.add(body);

    const roofMat = new THREE.MeshStandardMaterial({
      color: roofHex,
      map: textures.corrugatedZinc,
      normalMap: textures.zincNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.58,
      metalness: 0.35,
    });
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.55, 0.14, d + 0.55), roofMat);
    roof.position.y = h + 0.08;
    roof.rotation.x = 0.06;
    roof.castShadow = true;
    house.add(roof);

    // Timber doorway & shuttered windows
    const doorMat = new THREE.MeshStandardMaterial({ color: '#422817', roughness: 0.8 });
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.72, 0.08), doorMat);
    door.position.set(-w * 0.2, 0.86, d / 2 + 0.02);
    house.add(door);

    const winFrameMat = new THREE.MeshStandardMaterial({ color: '#3b2416', roughness: 0.75 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.2,
      metalness: 0.65,
    });
    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.8, 0.08), winFrameMat);
    winFrame.position.set(w * 0.22, h * 0.54, d / 2 + 0.02);
    const winPane = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.64, 0.09), glassMat);
    winPane.position.copy(winFrame.position);
    house.add(winFrame, winPane);

    return house;
  };

  // Left: Weathered Blue Township House
  const blueHouse = makeTownshipHouse(4.4, 2.55, 3.6, '#5c93b0', '#8d5d40');
  blueHouse.position.set(-3.15, 0, -7.8);
  blueHouse.rotation.y = 0.24;
  group.add(blueHouse);

  // Far Left: Zinc Shack Edge
  const leftShack = makeTownshipHouse(3.2, 2.3, 3.2, '#7c5d46', '#6b5344');
  leftShack.position.set(-6.4, 0, -5.2);
  leftShack.rotation.y = 0.42;
  group.add(leftShack);

  // Center-Right: Warm Yellow Township House
  const yellowHouse = makeTownshipHouse(4.2, 2.5, 3.5, '#d5a84b', '#7b5e4b');
  yellowHouse.position.set(3.25, 0, -9.8);
  yellowHouse.rotation.y = -0.22;
  group.add(yellowHouse);

  // Right Background: Authentic Spaza Shop with hand-painted sign
  const spaza = makeTownshipHouse(3.8, 2.45, 3.2, '#d8c9a8', '#8a4b32');
  spaza.position.set(6.9, 0, -12.6);
  spaza.rotation.y = -0.34;
  const signTex = createSignTexture('SPAZA SHOP', 'BREAD · AIR TIME · DRINKS', '#f6e7c8', '#5c2d16');
  const signMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 0.72),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.75 })
  );
  signMesh.position.set(0, 2.68, 1.72);
  spaza.add(signMesh);
  group.add(spaza);

  // Corrugated fence line & washing line poles between houses
  const zincFenceMat = new THREE.MeshStandardMaterial({
    color: '#737982',
    map: textures.corrugatedZinc,
    normalMap: textures.zincNormal,
    roughness: 0.65,
    metalness: 0.4,
  });
  const fenceLeft = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.35, 0.08), zincFenceMat);
  fenceLeft.position.set(-5.0, 0.68, -6.4);
  fenceLeft.rotation.y = 0.2;
  fenceLeft.castShadow = true;
  group.add(fenceLeft);

  // Wooden Utility Poles & Overhead Power Lines
  const poleMat = new THREE.MeshStandardMaterial({ color: '#4b3626', roughness: 0.9 });
  const wireMat = new THREE.MeshBasicMaterial({ color: '#1f2937' });
  const polePositions: Array<[number, number]> = [
    [4.4, -7.2],
    [8.2, -14.8],
    [-8.4, -14.5],
  ];
  polePositions.forEach(([px, pz]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 5.4, 8), poleMat);
    pole.position.set(px, 2.7, pz);
    pole.castShadow = true;
    const cross = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.08), poleMat);
    cross.position.set(px, 5.05, pz);
    group.add(pole, cross);
  });

  // Overhead power cables spanning diagonally across township sky
  for (const offset of [-0.25, 0.25]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-8.4, 5.0 + offset * 0.2, -14.5),
      new THREE.Vector3(-2.0, 4.45 + offset * 0.2, -10.8),
      new THREE.Vector3(4.4 + offset, 5.05, -7.2),
      new THREE.Vector3(8.2 + offset, 5.05, -14.8),
    ]);
    const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.015, 4, false), wireMat);
    group.add(wire);
  }

  // Umbrella Bushveld Acacia Trees
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#4c3828', roughness: 0.92 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: '#586939', roughness: 0.88 });
  const addAcacia = (tx: number, tz: number, scale: number) => {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * scale, 0.22 * scale, 2.9 * scale, 8), trunkMat);
    trunk.position.y = 1.45 * scale;
    trunk.rotation.z = 0.05;
    trunk.castShadow = true;
    const crown1 = new THREE.Mesh(new THREE.CylinderGeometry(2.1 * scale, 1.5 * scale, 0.68 * scale, 12), canopyMat);
    crown1.position.y = 3.05 * scale;
    crown1.castShadow = true;
    const crown2 = new THREE.Mesh(new THREE.CylinderGeometry(1.45 * scale, 1.05 * scale, 0.52 * scale, 10), canopyMat);
    crown2.position.set(0.35 * scale, 3.48 * scale, -0.2 * scale);
    tree.add(trunk, crown1, crown2);
    tree.position.set(tx, 0, tz);
    group.add(tree);
  };
  addAcacia(-6.8, -11.8, 1.25);
  addAcacia(7.9, -10.2, 1.05);
  addAcacia(1.2, -16.5, 1.35);

  // Distant Limpopo Bushveld Hills
  const hillMat = new THREE.MeshStandardMaterial({
    color: '#7c6b53',
    map: textures.rockTex,
    roughness: 0.95,
  });
  const hillSpecs: Array<[number, number, number, number]> = [
    [-18, -32, 14, 5.2],
    [0, -35, 18, 6.4],
    [19, -31, 15, 5.5],
  ];
  hillSpecs.forEach(([hx, hz, hr, hh]) => {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(hr, hh, 12), hillMat);
    hill.position.set(hx, hh * 0.42, hz);
    hill.scale.set(1.4, 1, 0.75);
    group.add(hill);
  });

  // Scatter subtle granite rocks & dry veld tufts beside road
  const rockMat = new THREE.MeshStandardMaterial({ color: '#7a6856', map: textures.rockTex, roughness: 0.9 });
  for (let i = 0; i < 16; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const rx = side * (2.6 + ((i * 1.37) % 4.5));
    const rz = -1.5 - i * 1.15;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11 + (i % 3) * 0.05, 0), rockMat);
    rock.position.set(rx, 0.04, rz);
    rock.scale.set(1.3, 0.6, 1.1);
    rock.rotation.y = i * 0.8;
    group.add(rock);
  }

  const skyTex = createSkyBackdropTexture();
  return { group, signTex, skyTex };
}

export const ChoosePlayerScreen: React.FC<ChoosePlayerScreenProps> = ({
  initialName,
  onSelectCharacter,
}) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [playerName, setPlayerName] = useState(initialName || PROTAGONISTS[0].name);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const previewMountRef = useRef<HTMLDivElement | null>(null);
  const actorHolderRef = useRef<THREE.Group | null>(null);
  const texturesRef = useRef<WorldTextures | null>(null);
  const dragStateRef = useRef<{ active: boolean; lastX: number; idleTimer: number }>({
    active: false,
    lastX: 0,
    idleTimer: 0,
  });

  const activeProtagonist = PROTAGONISTS[selectedIndex] || PROTAGONISTS[0];
  const currentPreset = useMemo(
    () => protagonistToPreset(activeProtagonist),
    [activeProtagonist]
  );
  const traits = useMemo(() => activeProtagonist.traits, [activeProtagonist]);

  useEffect(() => {
    const mount = previewMountRef.current;
    if (!mount) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(mount.clientWidth || window.innerWidth, mount.clientHeight || window.innerHeight);
    mount.appendChild(renderer.domElement);

    let contextLost = false;
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const handleContextRestored = () => {
      contextLost = false;
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const textures = createWorldTextures(renderer);
    texturesRef.current = textures;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2('#c89f76', 0.021);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      38,
      (mount.clientWidth || window.innerWidth) / (mount.clientHeight || window.innerHeight),
      0.1,
      90
    );
    camera.position.set(0, 1.46, 4.1);
    camera.lookAt(0, 1.08, 0);

    // Warm Limpopo Golden-Hour Lighting + Rim Separation
    const hemi = new THREE.HemisphereLight('#fde68a', '#6d4c33', 0.95);
    scene.add(hemi);

    const sunLight = new THREE.DirectionalLight('#fff2d6', 2.5);
    sunLight.position.set(-4.5, 6.8, 4.2);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 0.5;
    sunLight.shadow.camera.far = 26;
    sunLight.shadow.camera.left = -8;
    sunLight.shadow.camera.right = 8;
    sunLight.shadow.camera.top = 7;
    sunLight.shadow.camera.bottom = -4;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    sunLight.shadow.radius = 2.4;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight('#7dd3fc', 0.9);
    rimLight.position.set(4.5, 3.2, -3.6);
    scene.add(rimLight);

    const { group: backdropGroup, signTex, skyTex } = buildTownshipBackdrop(textures);
    scene.background = skyTex;
    scene.add(backdropGroup);

    const holder = new THREE.Group();
    scene.add(holder);
    actorHolderRef.current = holder;

    const handleResize = () => {
      if (!mount) return;
      const w = mount.clientWidth || window.innerWidth;
      const h = mount.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let rafId = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      if (!dragStateRef.current.active) {
        if (dragStateRef.current.idleTimer > 0) {
          dragStateRef.current.idleTimer = Math.max(0, dragStateRef.current.idleTimer - dt);
        } else {
          holder.rotation.y += dt * 0.22;
        }
      }
      if (!contextLost) {
        renderer.render(scene, camera);
      }
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      // Dispose per-character materials (never dispose shared cached character geometries)
      holder.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh && mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => m.dispose());
        }
      });
      backdropGroup.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry?.dispose();
          if (mesh.material) {
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            mats.forEach((m) => m.dispose());
          }
        }
      });
      envTarget.dispose();
      signTex.dispose();
      skyTex.dispose();
      Object.values(textures).forEach((t) => {
        if (t && typeof t.dispose === 'function') t.dispose();
      });
      texturesRef.current = null;
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Rebuild sculpted 3D character whenever selected preset changes
  useEffect(() => {
    const holder = actorHolderRef.current;
    const textures = texturesRef.current;
    if (!holder || !textures) return;
    while (holder.children.length > 0) {
      const old = holder.children[0];
      old.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh && mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => m.dispose());
        }
      });
      holder.remove(old);
    }
    const rig = buildCharacterGroup(currentPreset.appearance, textures.contactShadow, textures);
    rig.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    holder.add(rig.group);
    holder.rotation.y = 0.08;
    dragStateRef.current.idleTimer = 1.6;
  }, [currentPreset]);

  const handlePrev = () => {
    setSelectedIndex((prev) => {
      const next = (prev - 1 + PROTAGONISTS.length) % PROTAGONISTS.length;
      setPlayerName(PROTAGONISTS[next].name);
      return next;
    });
  };

  const handleNext = () => {
    setSelectedIndex((prev) => {
      const next = (prev + 1) % PROTAGONISTS.length;
      setPlayerName(PROTAGONISTS[next].name);
      return next;
    });
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStateRef.current.active = true;
    dragStateRef.current.lastX = e.clientX;
    dragStateRef.current.idleTimer = 2.4;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic pointer errors
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active || !actorHolderRef.current) return;
    const dx = e.clientX - dragStateRef.current.lastX;
    dragStateRef.current.lastX = e.clientX;
    actorHolderRef.current.rotation.y += dx * 0.012;
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStateRef.current.active = false;
    dragStateRef.current.idleTimer = 2.4;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-[#080d14] select-none">
      {/* Fullscreen 3D Limpopo Township Stage (drag to rotate character) */}
      <div
        ref={previewMountRef}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerUp}
        className="absolute inset-0 cursor-grab active:cursor-grabbing touch-none"
        title="Drag left or right to rotate character"
      />

      {/* Subtle Vignette Frame (no blur over WebGL) */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, transparent 45%, rgba(6, 11, 18, 0.58) 100%)',
        }}
      />

      {/* TOP HEADER BAR */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 z-10 flex items-start justify-between px-4 sm:px-8 pt-3 sm:pt-5">
        <div className="hidden sm:block w-36 text-[10px] font-mono-num tracking-widest text-cyan-300/75 uppercase">
          LIMPOPO SECTOR V
        </div>

        <div className="relative mx-auto px-6 sm:px-10 py-1.5 sm:py-2 bg-[#0a131f]/85 border border-cyan-400/35">
          <span className="absolute -top-0.5 -left-0.5 w-2.5 h-2.5 border-t-2 border-l-2 border-cyan-300" />
          <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 border-t-2 border-r-2 border-cyan-300" />
          <span className="absolute -bottom-0.5 -left-0.5 w-2.5 h-2.5 border-b-2 border-l-2 border-cyan-300" />
          <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 border-b-2 border-r-2 border-cyan-300" />
          <h1 className="font-display text-lg sm:text-3xl font-extrabold tracking-[0.14em] text-white text-center">
            CHARACTER SELECTION
          </h1>
        </div>

        <div className="w-36 text-right font-mono-num text-[11px] sm:text-xs font-bold tracking-wider text-slate-100">
          {selectedIndex + 1}/{PROTAGONISTS.length} LEGENDS
        </div>
      </div>

      {/* CENTER HERO VIEWFINDER BRACKETS & PREV/NEXT ARROWS */}
      <div className="pointer-events-none absolute inset-x-0 top-[14%] bottom-[17%] flex items-center justify-center">
        <div className="relative w-[250px] sm:w-[320px] h-full max-h-[500px]">
          <span className="absolute top-0 left-0 w-7 h-7 border-t-2 border-l-2 border-white/75" />
          <span className="absolute top-0 right-0 w-7 h-7 border-t-2 border-r-2 border-white/75" />
          <span className="absolute bottom-0 left-0 w-7 h-7 border-b-2 border-l-2 border-white/75" />
          <span className="absolute bottom-0 right-0 w-7 h-7 border-b-2 border-r-2 border-white/75" />

          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous character"
            className="pointer-events-auto absolute -left-11 sm:-left-14 top-1/2 -translate-y-1/2 p-2.5 rounded-lg bg-[#08101a]/88 border border-cyan-400/40 hover:border-cyan-300 text-white cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next character"
            className="pointer-events-auto absolute -right-11 sm:-right-14 top-1/2 -translate-y-1/2 p-2.5 rounded-lg bg-[#08101a]/88 border border-cyan-400/40 hover:border-cyan-300 text-white cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* LEFT TACTICAL PLAYER DOSSIER PANEL */}
      <div className="hidden md:flex absolute left-6 lg:left-10 top-1/2 -translate-y-1/2 z-10 w-[290px] lg:w-[310px] flex-col bg-[#08111b]/90 border border-cyan-400/35 p-5 shadow-2xl">
        <span className="absolute -top-0.5 -left-0.5 w-3 h-3 border-t-2 border-l-2 border-cyan-300" />
        <span className="absolute -top-0.5 -right-0.5 w-3 h-3 border-t-2 border-r-2 border-cyan-300" />
        <span className="absolute -bottom-0.5 -left-0.5 w-3 h-3 border-b-2 border-l-2 border-cyan-300" />
        <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 border-b-2 border-r-2 border-cyan-300" />

        <div className="border-b border-cyan-400/25 pb-2.5 mb-3 flex items-center gap-3">
          <img
            src={PROTAGONIST_PORTRAITS[activeProtagonist.id]}
            alt={activeProtagonist.name}
            referrerPolicy="no-referrer"
            className="w-12 h-14 object-cover object-top rounded-md border shrink-0"
            style={{ borderColor: activeProtagonist.accentHex }}
          />
          <div className="min-w-0">
            <div className="font-display text-lg font-extrabold tracking-wide text-white truncate">
              {activeProtagonist.name}
            </div>
            <div className="text-[10px] font-semibold tracking-wider truncate" style={{ color: activeProtagonist.accentHex }}>
              {activeProtagonist.age}y · {activeProtagonist.role}
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              {activeProtagonist.origin}
            </div>
          </div>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label
              htmlFor="choose-player-name"
              className="flex items-center justify-between text-[10px] font-bold tracking-wider text-slate-400 uppercase mb-1"
            >
              <span>NAME:</span>
              <MapPin className="w-3.5 h-3.5 text-cyan-300" />
            </label>
            <div className="relative">
              <User className="w-3.5 h-3.5 text-cyan-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                id="choose-player-name"
                type="text"
                maxLength={22}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="PLAYER"
                className="w-full rounded border border-cyan-500/35 bg-[#060c13] pl-8 pr-2.5 py-1.5 text-xs font-bold tracking-wider text-white uppercase placeholder-slate-500 focus:border-cyan-300 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-400 font-semibold">LOCATION:</span>
            <span className="text-white font-bold tracking-wide">LIMPOPO, SOUTH AFRICA</span>
          </div>

          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-400 font-semibold">STATUS:</span>
            <span className="flex items-center gap-1.5 text-emerald-300 font-bold tracking-wide">
              READY
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
            </span>
          </div>

          <div className="pt-1 border-t border-slate-800">
            <div className="text-[11px] font-bold text-slate-300 tracking-wide mb-1.5">TRAITS:</div>
            <ul className="space-y-1 text-[11px] font-bold text-slate-100 tracking-wide">
              {traits.map((trait) => (
                <li key={trait}>- {trait}</li>
              ))}
            </ul>
          </div>

          <div className="pt-1 border-t border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-300 font-bold">LEVEL: 1</span>
              <span className="text-[10px] text-amber-300 font-semibold">LOCKED ON CONFIRM</span>
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                <span className="text-slate-300">HEALTH:</span>
                <span className="font-mono-num text-white">100/100</span>
              </div>
              <div className="h-2 bg-slate-800 border border-slate-700 overflow-hidden">
                <div className="h-full w-full bg-emerald-400" />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                <span className="text-slate-300">STAMINA:</span>
                <span className="font-mono-num text-white">100/100</span>
              </div>
              <div className="h-2 bg-slate-800 border border-slate-700 overflow-hidden">
                <div className="h-full w-full bg-cyan-400" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* MOBILE COMPACT NAME + CHARACTER CHIP (on small screens where dossier hides) */}
      <div className="md:hidden absolute top-16 left-3 right-3 z-10 flex items-center justify-between gap-2 bg-[#08111b]/90 border border-cyan-400/35 px-3 py-2">
        <div className="min-w-0">
          <div className="text-xs font-extrabold text-cyan-300 truncate">{currentPreset.title}</div>
          <div className="text-[10px] text-slate-300 truncate">{currentPreset.origin}</div>
        </div>
        <input
          type="text"
          maxLength={22}
          value={playerName}
          onChange={(e) => setPlayerName(e.target.value)}
          aria-label="Player Name"
          className="w-32 rounded border border-cyan-500/40 bg-[#060c13] px-2 py-1 text-xs font-bold text-white uppercase focus:outline-none"
        />
      </div>

      {/* RIGHT SLIDE-OUT ROSTER DRAWER (OPENED VIA [ CUSTOMIZE ]) */}
      {customizeOpen && (
        <div className="absolute right-4 sm:right-8 top-20 bottom-24 z-20 w-[300px] sm:w-[340px] flex flex-col bg-[#08111b]/95 border border-cyan-400/45 p-4 shadow-2xl">
          <div className="flex items-center justify-between border-b border-cyan-400/25 pb-2.5 mb-3">
            <div className="flex items-center gap-2 text-xs font-extrabold tracking-wider text-cyan-300 uppercase">
              <SlidersHorizontal className="w-4 h-4" />
              <span>Main Crew ({PROTAGONISTS.length})</span>
            </div>
            <button
              type="button"
              onClick={() => setCustomizeOpen(false)}
              className="p-1 text-slate-400 hover:text-white cursor-pointer"
              aria-label="Close roster"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="text-[11px] text-emerald-200 bg-emerald-500/10 border border-emerald-500/35 px-2.5 py-2 mb-3">
            Switch between Legend, Bra T, and Naledi anytime inside Limpopo using the Character Wheel (or hold Alt).
          </div>

          <div className="grid grid-cols-1 gap-2 overflow-y-auto pr-1 flex-1">
            {PROTAGONISTS.map((p, idx) => {
              const selected = idx === selectedIndex;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedIndex(idx);
                    setPlayerName(p.name);
                  }}
                  className="p-2.5 border text-left transition-colors cursor-pointer flex items-center gap-2.5"
                  style={{
                    borderColor: selected ? p.accentHex : 'rgba(51,65,85,0.8)',
                    backgroundColor: selected ? `${p.accentHex}22` : '#060b12',
                  }}
                >
                  <img
                    src={PROTAGONIST_PORTRAITS[p.id]}
                    alt={p.name}
                    referrerPolicy="no-referrer"
                    className="w-11 h-14 object-cover object-top rounded border border-white/20 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-white">{p.name}</span>
                      <span className="text-[10px] font-bold" style={{ color: p.accentHex }}>{p.age}y</span>
                    </div>
                    <div className="text-[10px] text-slate-300">{p.role} · {p.district}</div>
                    <div className="text-[10px] text-slate-400 truncate mt-0.5">{p.homeLabel}</div>
                    <div className="text-[10px] text-slate-400 truncate">{p.carLabel}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* BOTTOM 3-PROTAGONIST PORTRAIT STRIP + ACTION BAR */}
      <div className="absolute bottom-0 left-0 right-0 z-10 flex flex-col items-center px-4 sm:px-10 pb-4 sm:pb-6 gap-2.5">
        <div className="flex items-center justify-center gap-2 sm:gap-3">
          {PROTAGONISTS.map((p, idx) => {
            const active = idx === selectedIndex;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSelectedIndex(idx);
                  setPlayerName(p.name);
                }}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-left cursor-pointer transition-transform duration-150 hover:scale-[1.03]"
                style={{
                  backgroundColor: active ? 'rgba(10, 18, 28, 0.94)' : 'rgba(6, 10, 16, 0.84)',
                  borderColor: active ? p.accentHex : 'rgba(148,163,184,0.32)',
                }}
              >
                <img
                  src={PROTAGONIST_PORTRAITS[p.id]}
                  alt={p.name}
                  referrerPolicy="no-referrer"
                  className="w-8 h-9 rounded object-cover object-top border border-white/25 shrink-0"
                />
                <div className="leading-tight hidden sm:block">
                  <div className="text-[11px] font-extrabold text-white">{p.name}</div>
                  <div className="text-[9px] text-slate-300">{p.role}</div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="w-full max-w-5xl grid grid-cols-3 gap-3 sm:gap-8">
          <button
            type="button"
            onClick={() => {
              if (customizeOpen) {
                setCustomizeOpen(false);
              } else {
                handlePrev();
              }
            }}
            className="relative py-2.5 sm:py-3 px-3 bg-[#09121d]/90 border border-slate-500/60 hover:border-cyan-300 text-xs sm:text-sm font-extrabold tracking-[0.14em] text-white cursor-pointer whitespace-nowrap"
          >
            [ BACK ]
          </button>

          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="relative py-2.5 sm:py-3 px-3 bg-cyan-600/85 hover:bg-cyan-500 border border-cyan-300 text-xs sm:text-sm font-extrabold tracking-[0.14em] text-white shadow-lg shadow-cyan-500/20 cursor-pointer whitespace-nowrap"
          >
            [ SELECT ]
          </button>

          <button
            type="button"
            onClick={() => setCustomizeOpen((prev) => !prev)}
            className={`relative py-2.5 sm:py-3 px-3 border text-xs sm:text-sm font-extrabold tracking-[0.14em] cursor-pointer whitespace-nowrap ${
              customizeOpen
                ? 'bg-amber-500/25 border-amber-300 text-amber-200'
                : 'bg-[#09121d]/90 border-slate-500/60 hover:border-cyan-300 text-white'
            }`}
          >
            [ CUSTOMIZE ]
          </button>
        </div>
      </div>

      {/* Confirmation Dialog: Are You Sure? You Cannot Change! */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md border border-cyan-400/60 bg-[#0a131f] p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-cyan-500/15 border border-cyan-400/40">
                <ShieldCheck className="w-6 h-6 text-cyan-300" />
              </div>
              <div>
                <h2 className="font-display text-lg font-extrabold text-white">Start as {activeProtagonist.name}?</h2>
                <p className="text-xs font-semibold" style={{ color: activeProtagonist.accentHex }}>
                  Switch Anytime Between Legend, Bra T &amp; Naledi
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Begin in <strong className="text-white">{activeProtagonist.homeLabel}</strong> with your{' '}
              <strong className="text-white">{activeProtagonist.carLabel}</strong> and{' '}
              <strong className="text-cyan-300">{activeProtagonist.phoneName}</strong>. Just like GTA V, you can switch between all 3 protagonists anytime in Limpopo.
            </p>
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="py-2.5 px-4 border border-slate-700 bg-[#070d15] hover:bg-slate-800 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
              >
                Go Back
              </button>
              <button
                type="button"
                onClick={() => onSelectCharacter(currentPreset, playerName.trim() || activeProtagonist.name)}
                className="py-2.5 px-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer whitespace-nowrap"
              >
                Enter Limpopo!
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
