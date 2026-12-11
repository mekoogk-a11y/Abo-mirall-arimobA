import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { ChevronDown, ChevronUp, RotateCw } from 'lucide-react';
import type { AppLang, PaintFinishId } from '../types';

interface Tucson3DViewportProps {
  mode: 'splash' | 'showcase';
  lang: AppLang;
  className?: string;
}

type CameraPresetId = 'hero' | 'front' | 'side' | 'rear';

const PAINT_FINISHES: Record<
  PaintFinishId,
  { hex: number; metalness: number; roughness: number; labelAr: string; labelEn: string; swatch: string }
> = {
  obsidian: {
    hex: 0x13161d,
    metalness: 0.88,
    roughness: 0.18,
    labelAr: 'أسود معدني',
    labelEn: 'Obsidian Black',
    swatch: '#13161D',
  },
  chrome: {
    hex: 0xbac2cc,
    metalness: 0.92,
    roughness: 0.14,
    labelAr: 'فضي كرومي',
    labelEn: 'Chrome Silver',
    swatch: '#BAC2CC',
  },
  crimson: {
    hex: 0xb91c1c,
    metalness: 0.84,
    roughness: 0.16,
    labelAr: 'أحمر رياضي',
    labelEn: 'Racing Red',
    swatch: '#B91C1C',
  },
  pearl: {
    hex: 0xf1f5f9,
    metalness: 0.52,
    roughness: 0.16,
    labelAr: 'أبيض ناصع',
    labelEn: 'Pearl White',
    swatch: '#F1F5F9',
  },
};

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { pos: [number, number, number]; target: [number, number, number]; labelAr: string; labelEn: string }
> = {
  hero: { pos: [4.3, 1.85, 4.6], target: [0, 0.72, 0], labelAr: 'منظور كامل', labelEn: 'Hero 3/4' },
  front: { pos: [0.0, 1.35, 5.4], target: [0, 0.72, 0], labelAr: 'الشبك الأمامي', labelEn: 'Front DRL' },
  side: { pos: [5.5, 1.35, 0.2], target: [0, 0.7, 0], labelAr: 'جانبي', labelEn: 'Profile' },
  rear: { pos: [-2.8, 1.65, -4.7], target: [0, 0.75, 0], labelAr: 'الإضاءة الخلفية', labelEn: 'Rear LED' },
};

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createRadialShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
  grad.addColorStop(0, 'rgba(0,0,0,0.88)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.45)');
  grad.addColorStop(1, 'rgba(0,0,0,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStudioFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0c0e13';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(212,216,223,0.06)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function buildHyundaiTucsonGroup(paintMaterial: THREE.MeshPhysicalMaterial) {
  const tucson = new THREE.Group();
  tucson.name = 'HyundaiTucsonNX4';

  const darkCladdingMat = new THREE.MeshStandardMaterial({
    color: 0x171920,
    roughness: 0.78,
    metalness: 0.15,
  });

  const wheelWellMat = new THREE.MeshStandardMaterial({
    color: 0x060709,
    roughness: 0.95,
    metalness: 0.05,
  });

  const chromeTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee6,
    roughness: 0.14,
    metalness: 0.96,
  });

  const darkChromeGrilleMat = new THREE.MeshStandardMaterial({
    color: 0x262b35,
    roughness: 0.18,
    metalness: 0.92,
  });

  const cabinGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0a0f17,
    roughness: 0.06,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.92,
  });

  const pillarBlackMat = new THREE.MeshStandardMaterial({
    color: 0x0d0f14,
    roughness: 0.35,
    metalness: 0.25,
  });

  const drlLedMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe0f2fe,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });

  const tailLedMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 2.4,
    roughness: 0.2,
  });

  const tireRubberMat = new THREE.MeshStandardMaterial({
    color: 0x121316,
    roughness: 0.86,
    metalness: 0.05,
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.32,
    metalness: 0.6,
  });

  // 1. Primary SUV Lower Body Hull (exact longitudinal Z = shape.x, Y = shape.y)
  const lowerShape = new THREE.Shape();
  lowerShape.moveTo(-2.14, 0.37);
  lowerShape.lineTo(2.14, 0.37);
  lowerShape.lineTo(2.22, 0.56);
  lowerShape.lineTo(2.15, 0.95); // Nose / Grille upper edge
  lowerShape.lineTo(1.18, 1.11); // Hood cowl / windshield base
  lowerShape.lineTo(-1.92, 1.15); // Rear beltline / tailgate shoulder
  lowerShape.lineTo(-2.18, 0.78); // Rear fascia
  lowerShape.closePath();

  const lowerDepth = 1.76;
  const lowerGeo = new THREE.ExtrudeGeometry(lowerShape, {
    depth: lowerDepth,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.045,
    bevelSegments: 4,
  });
  lowerGeo.translate(0, 0, -lowerDepth / 2);
  lowerGeo.rotateY(-Math.PI / 2);
  lowerGeo.computeVertexNormals();
  const mainBody = new THREE.Mesh(lowerGeo, paintMaterial);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  tucson.add(mainBody);

  // 2. Sculpted Hood Center Power Bulge & Side Shoulder Belt Flanks
  const hoodCrease = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.05, 0.92), paintMaterial);
  hoodCrease.position.set(0, 1.07, 1.60);
  hoodCrease.rotation.x = 0.14;
  tucson.add(hoodCrease);

  const sideCrease = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.24, 2.24), paintMaterial);
  sideCrease.position.set(0, 0.76, -0.02);
  sideCrease.castShadow = true;
  tucson.add(sideCrease);

  // 3. Upper Cabin Greenhouse Roof Frame (tapered inward for realistic SUV tumblehome)
  const roofFrameShape = new THREE.Shape();
  roofFrameShape.moveTo(1.15, 1.07);
  roofFrameShape.lineTo(0.40, 1.56); // Sleek A-pillar slope
  roofFrameShape.lineTo(-1.26, 1.54); // Roofline
  roofFrameShape.lineTo(-1.88, 1.12); // Fastback D-pillar hatch
  roofFrameShape.closePath();

  const roofDepth = 1.44;
  const roofGeo = new THREE.ExtrudeGeometry(roofFrameShape, {
    depth: roofDepth,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.035,
    bevelSegments: 3,
  });
  roofGeo.translate(0, 0, -roofDepth / 2);
  roofGeo.rotateY(-Math.PI / 2);
  roofGeo.computeVertexNormals();
  const roofFrame = new THREE.Mesh(roofGeo, paintMaterial);
  roofFrame.castShadow = true;
  tucson.add(roofFrame);

  // 4. Flush Tinted Cabin Glass Wrap (windshield + side daylight opening + rear tailgate glass)
  const glassShape = new THREE.Shape();
  glassShape.moveTo(1.12, 1.11); // Base of windshield flush on cowl
  glassShape.lineTo(0.43, 1.515); // Top of windshield just below roof header
  glassShape.lineTo(-1.23, 1.495); // Rear roof edge
  glassShape.lineTo(-1.84, 1.14); // Base of rear hatch window
  glassShape.closePath();

  const glassDepth = 1.48;
  const glassGeo = new THREE.ExtrudeGeometry(glassShape, {
    depth: glassDepth,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  glassGeo.translate(0, 0, -glassDepth / 2);
  glassGeo.rotateY(-Math.PI / 2);
  glassGeo.computeVertexNormals();
  const cabinGlass = new THREE.Mesh(glassGeo, cabinGlassMat);
  tucson.add(cabinGlass);

  // Gloss Black B-pillar & C-pillar vertical dividers + flush panoramic sunroof
  [-0.785, 0.785].forEach((px) => {
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.36, 0.14), pillarBlackMat);
    bPillar.position.set(px, 1.33, -0.04);
    tucson.add(bPillar);

    const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.34, 0.16), pillarBlackMat);
    cPillar.position.set(px, 1.32, -0.92);
    cPillar.rotation.x = 0.24;
    tucson.add(cPillar);
  });

  const panoramicRoof = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.025, 1.34), cabinGlassMat);
  panoramicRoof.position.set(0, 1.585, -0.42);
  tucson.add(panoramicRoof);

  // 5. Lower Cladding Rocker Sills & Front/Rear Skid Plates
  const lowerSkirt = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.15, 4.34), darkCladdingMat);
  lowerSkirt.position.set(0, 0.35, 0);
  lowerSkirt.castShadow = true;
  tucson.add(lowerSkirt);

  const frontSkid = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.08, 0.20), chromeTrimMat);
  frontSkid.position.set(0, 0.32, 2.20);
  tucson.add(frontSkid);

  const rearSkid = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.09, 0.20), chromeTrimMat);
  rearSkid.position.set(0, 0.32, -2.18);
  tucson.add(rearSkid);

  // 6. Chrome DLO Window Trim + Roof Rails + Mirrors + Spoiler + Shark Fin
  [-0.79, 0.79].forEach((xSign) => {
    const dloStrip = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.032, 1.92), chromeTrimMat);
    dloStrip.position.set(xSign, 1.505, -0.44);
    tucson.add(dloStrip);

    const roofRail = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.05, 1.62), chromeTrimMat);
    roofRail.position.set(xSign * 0.84, 1.615, -0.46);
    tucson.add(roofRail);

    const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.14), paintMaterial);
    mirrorArm.position.set(xSign * 1.18, 1.13, 0.76);
    tucson.add(mirrorArm);

    const mirrorTurnLed = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.03), drlLedMat);
    mirrorTurnLed.position.set(xSign * 1.20, 1.13, 0.83);
    tucson.add(mirrorTurnLed);
  });

  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.065, 0.32), paintMaterial);
  spoiler.position.set(0, 1.545, -1.58);
  spoiler.rotation.x = 0.14;
  tucson.add(spoiler);

  const sharkFin = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.13, 4), paintMaterial);
  sharkFin.position.set(0, 1.64, -1.16);
  sharkFin.rotation.x = -0.35;
  tucson.add(sharkFin);

  // 7. Signature Hyundai Tucson Parametric Dark Chrome Grille & Geometric Jewel DRLs
  const grilleBase = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.36, 0.12), darkChromeGrilleMat);
  grilleBase.position.set(0, 0.74, 2.18);
  tucson.add(grilleBase);

  for (let gx = -0.36; gx <= 0.36; gx += 0.18) {
    for (let gy = 0; gy < 3; gy++) {
      const jewel = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.065, 0.04), darkChromeGrilleMat);
      jewel.position.set(gx, 0.84 - gy * 0.095, 2.235);
      jewel.rotation.z = 0.18;
      tucson.add(jewel);
    }
  }

  for (const side of [-1, 1]) {
    for (let row = 0; row < 3; row++) {
      const drlWing = new THREE.Mesh(new THREE.BoxGeometry(0.19 - row * 0.02, 0.055, 0.06), drlLedMat);
      drlWing.position.set(side * (0.64 - row * 0.055), 0.85 - row * 0.085, 2.23);
      drlWing.rotation.z = side * -0.18;
      tucson.add(drlWing);
    }
    const lowerHeadlight = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.08), drlLedMat);
    lowerHeadlight.position.set(side * 0.75, 0.57, 2.20);
    tucson.add(lowerHeadlight);
  }

  const frontEmblem = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.085, 0.05), chromeTrimMat);
  frontEmblem.position.set(0, 0.82, 2.245);
  tucson.add(frontEmblem);

  // 8. Full-Width Rear Tucson Fang LED Light Bar + Dual Chrome Exhausts
  const rearLightBar = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.045, 0.07), tailLedMat);
  rearLightBar.position.set(0, 1.02, -2.17);
  tucson.add(rearLightBar);

  for (const side of [-1, 1]) {
    const outerFang = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.08), tailLedMat);
    outerFang.position.set(side * 0.78, 0.91, -2.16);
    outerFang.rotation.z = side * 0.18;
    tucson.add(outerFang);

    const innerFang = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.17, 0.08), tailLedMat);
    innerFang.position.set(side * 0.62, 0.93, -2.16);
    innerFang.rotation.z = side * 0.12;
    tucson.add(innerFang);

    const exhaustTip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.16, 16),
      chromeTrimMat
    );
    exhaustTip.rotation.x = Math.PI / 2;
    exhaustTip.position.set(side * 0.58, 0.30, -2.21);
    tucson.add(exhaustTip);
  }

  // 9. 4x Wheel Assemblies + Dark Wheel Wells + Wheel Arch Cladding
  const wheelOffsets: Array<[number, number, number]> = [
    [0.90, 0.37, 1.35],
    [-0.90, 0.37, 1.35],
    [0.90, 0.37, -1.35],
    [-0.90, 0.37, -1.35],
  ];

  const tireGeo = new THREE.CylinderGeometry(0.37, 0.37, 0.25, 32);
  tireGeo.rotateZ(Math.PI / 2);
  const rimRingGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.26, 24);
  rimRingGeo.rotateZ(Math.PI / 2);
  const brakeDiscGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.06, 20);
  brakeDiscGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.27, 0.035, 0.44);
  const archGeo = new THREE.TorusGeometry(0.43, 0.06, 10, 24, Math.PI);
  const wheelWellGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.04, 24);
  wheelWellGeo.rotateZ(Math.PI / 2);

  wheelOffsets.forEach(([wx, wy, wz]) => {
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(wx, wy, wz);

    const tire = new THREE.Mesh(tireGeo, tireRubberMat);
    tire.castShadow = true;
    wheelGroup.add(tire);

    const rimBarrel = new THREE.Mesh(rimRingGeo, darkChromeGrilleMat);
    wheelGroup.add(rimBarrel);

    for (let s = 0; s < 5; s++) {
      const spoke = new THREE.Mesh(spokeGeo, chromeTrimMat);
      spoke.rotation.x = (s * Math.PI) / 5;
      wheelGroup.add(spoke);
    }

    const disc = new THREE.Mesh(brakeDiscGeo, chromeTrimMat);
    wheelGroup.add(disc);

    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.12, 0.08), caliperMat);
    caliper.position.set(wx > 0 ? 0.06 : -0.06, 0.08, -0.10);
    wheelGroup.add(caliper);

    tucson.add(wheelGroup);

    const wheelWell = new THREE.Mesh(wheelWellGeo, wheelWellMat);
    wheelWell.position.set(wx > 0 ? 0.91 : -0.91, 0.39, wz);
    tucson.add(wheelWell);

    const arch = new THREE.Mesh(archGeo, darkCladdingMat);
    arch.rotation.y = Math.PI / 2;
    arch.position.set(wx > 0 ? 0.93 : -0.93, 0.41, wz);
    tucson.add(arch);
  });

  return tucson;
}

export const Tucson3DViewport: React.FC<Tucson3DViewportProps> = ({ mode, lang, className = '' }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [paint, setPaint] = useState<PaintFinishId>('obsidian');
  const [preset, setPreset] = useState<CameraPresetId>('hero');
  const [autoSpin, setAutoSpin] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  const paintMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const targetCameraPosRef = useRef<THREE.Vector3 | null>(null);
  const targetLookAtRef = useRef<THREE.Vector3 | null>(null);
  const autoSpinRef = useRef(true);
  const requestRenderRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    autoSpinRef.current = autoSpin;
    requestRenderRef.current?.();
  }, [autoSpin]);

  useEffect(() => {
    const mat = paintMatRef.current;
    if (!mat) return;
    const spec = PAINT_FINISHES[paint];
    mat.color.setHex(spec.hex);
    mat.metalness = spec.metalness;
    mat.roughness = spec.roughness;
    requestRenderRef.current?.();
  }, [paint]);

  const applyCameraPreset = (id: CameraPresetId) => {
    setPreset(id);
    const cfg = CAMERA_PRESETS[id];
    targetCameraPosRef.current = new THREE.Vector3(...cfg.pos);
    targetLookAtRef.current = new THREE.Vector3(...cfg.target);
    requestRenderRef.current?.();
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 260);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090a0d);
    scene.fog = new THREE.FogExp2(0x090a0d, 0.048);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 60);
    if (mode === 'splash') {
      camera.position.set(5.4, 2.0, 5.2);
    } else {
      camera.position.set(...CAMERA_PRESETS.hero.pos);
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.72, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.minDistance = 3.2;
    controls.maxDistance = 8.2;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minPolarAngle = 0.25;
    if (mode === 'splash') {
      controls.enableZoom = false;
    }

    // 3-point warm/cool studio lighting rig
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x111318, 0.65);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e6, 2.2);
    keyLight.position.set(5, 8, 5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -4;
    keyLight.shadow.camera.right = 4;
    keyLight.shadow.camera.top = 4;
    keyLight.shadow.camera.bottom = -4;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe11d48, 1.45);
    rimLight.position.set(-5, 3.5, -5.5);
    scene.add(rimLight);

    const coolFill = new THREE.DirectionalLight(0x93c5fd, 1.05);
    coolFill.position.set(-4.5, 2.5, 4.5);
    scene.add(coolFill);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const overheadSoftbox = new THREE.RectAreaLight(0xffffff, 4.2, 6, 2.2);
      overheadSoftbox.position.set(0, 4.6, 0.4);
      overheadSoftbox.lookAt(0, 0.8, 0);
      scene.add(overheadSoftbox);
    }

    // Grounded studio floor & turntable plinth
    const floorTex = createStudioFloorTexture(renderer.capabilities.getMaxAnisotropy());
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: floorTex,
      roughness: 0.45,
      metalness: 0.35,
    });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(24, 48), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x13161e,
      roughness: 0.25,
      metalness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 2.95, 0.04, 48), plinthMat);
    plinth.position.y = 0.02;
    plinth.receiveShadow = true;
    scene.add(plinth);

    const redAccentRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.87, 0.014, 12, 64),
      new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        emissive: 0xdc2626,
        emissiveIntensity: 1.4,
      })
    );
    redAccentRing.rotation.x = Math.PI / 2;
    redAccentRing.position.y = 0.042;
    scene.add(redAccentRing);

    // Soft radial contact shadow under vehicle
    const shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 5.2),
      new THREE.MeshBasicMaterial({
        map: createRadialShadowTexture(),
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
      })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.045;
    scene.add(shadowDisc);

    // Hero Hyundai Tucson 3D Model
    const initialPaint = PAINT_FINISHES[paint];
    const paintMat = new THREE.MeshPhysicalMaterial({
      color: initialPaint.hex,
      metalness: initialPaint.metalness,
      roughness: initialPaint.roughness,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    paintMatRef.current = paintMat;

    const tucsonGroup = buildHyundaiTucsonGroup(paintMat);
    tucsonGroup.position.y = 0.04;
    scene.add(tucsonGroup);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let lastTimeMs = performance.now();

    const onControlStart = () => {
      targetCameraPosRef.current = null;
      targetLookAtRef.current = null;
    };
    controls.addEventListener('start', onControlStart);

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function stepScene(delta: number) {
      if (mode === 'splash') {
        tucsonGroup.rotation.y += delta * 0.42;
        _targetPos.set(...CAMERA_PRESETS.hero.pos);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 1.8, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 1.8, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 1.8, delta);
      } else if (autoSpinRef.current && !targetCameraPosRef.current) {
        tucsonGroup.rotation.y += delta * 0.22;
      }

      if (targetCameraPosRef.current && targetLookAtRef.current) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCameraPosRef.current.x, 5.5, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCameraPosRef.current.y, 5.5, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCameraPosRef.current.z, 5.5, delta);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, targetLookAtRef.current.x, 5.5, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, targetLookAtRef.current.y, 5.5, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, targetLookAtRef.current.z, 5.5, delta);

        if (camera.position.distanceTo(targetCameraPosRef.current) < 0.04) {
          targetCameraPosRef.current = null;
          targetLookAtRef.current = null;
        }
      }
      controls.update();
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const nowMs = performance.now();
        const delta = Math.min((nowMs - lastTimeMs) / 1000, 0.1);
        lastTimeMs = nowMs;
        stepScene(delta);
        renderer.render(scene, camera);

        const needsContinuous =
          mode === 'splash' || autoSpinRef.current || Boolean(targetCameraPosRef.current);

        const done = () => {
          renderBusy = false;
          if (!disposed && (renderDirty || needsContinuous)) {
            requestRender();
          }
        };

        if (isSoftwareGl) {
          afterDraw(done);
        } else {
          done();
        }
      });
    }

    requestRenderRef.current = requestRender;
    controls.addEventListener('change', requestRender);
    requestRender();

    const handleResize = () => {
      if (!container || disposed) return;
      const w = Math.max(container.clientWidth, 320);
      const h = Math.max(container.clientHeight, 260);
      const aspect = w / h;
      camera.aspect = aspect;
      camera.fov = aspect < 1.25 ? 46 : 38;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    const resizeObs = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObs?.observe(container);

    return () => {
      disposed = true;
      requestRenderRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObs?.disconnect();
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [mode]);

  return (
    <div className={`relative w-full h-full overflow-hidden bg-[#090A0D] ${className}`}>
      <div
        ref={mountRef}
        data-testid={mode === 'splash' ? 'tucson-3d-splash' : 'tucson-3d-showcase'}
        className="w-full h-full cursor-grab active:cursor-grabbing"
      />

      {mode === 'showcase' && (
        <div
          className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 w-[min(94%,740px)] flex flex-col items-center pointer-events-none"
        >
          <button
            type="button"
            onClick={() => setDockCollapsed((c) => !c)}
            className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded-t-lg border border-b-0 border-white/15 bg-[#12141B]/95 px-3 py-1 text-[11px] font-semibold text-slate-300 hover:text-white transition-colors whitespace-nowrap"
          >
            {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>
              {dockCollapsed
                ? lang === 'ar'
                  ? 'عرض أدوات السيارة'
                  : 'Show 3D Controls'
                : lang === 'ar'
                  ? 'إخفاء الأدوات'
                  : 'Hide Controls'}
            </span>
          </button>

          {!dockCollapsed && (
            <div className="pointer-events-auto w-full rounded-xl border border-white/15 bg-[#11131A]/95 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
              {/* Paint Swatches */}
              <div className="flex items-center gap-2">
                {(Object.keys(PAINT_FINISHES) as PaintFinishId[]).map((id) => {
                  const f = PAINT_FINISHES[id];
                  const active = paint === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setPaint(id)}
                      aria-label={lang === 'ar' ? f.labelAr : f.labelEn}
                      title={lang === 'ar' ? f.labelAr : f.labelEn}
                      className={`w-6 h-6 rounded-full border-2 transition-transform ${
                        active ? 'border-red-500 scale-110' : 'border-white/25 hover:border-white/60'
                      }`}
                      style={{ backgroundColor: f.swatch }}
                    />
                  );
                })}
              </div>

              {/* Camera Presets */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((id) => {
                  const cfg = CAMERA_PRESETS[id];
                  const active = preset === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => applyCameraPreset(id)}
                      className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-red-600 text-white'
                          : 'bg-[#1B1E28] text-slate-300 hover:text-white hover:bg-[#232735]'
                      }`}
                    >
                      {lang === 'ar' ? cfg.labelAr : cfg.labelEn}
                    </button>
                  );
                })}
              </div>

              {/* Turntable Toggle */}
              <button
                type="button"
                onClick={() => setAutoSpin((s) => !s)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  autoSpin
                    ? 'bg-white/15 text-white border border-white/20'
                    : 'bg-[#1B1E28] text-slate-400 hover:text-white'
                }`}
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'دوران' : 'Spin'}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
