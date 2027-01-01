import {
  AQUAMARINE_PENDANT_008_DESIGN,
  BANGLE_022_DESIGN,
  buildAquamarinePendant008,
  buildBangle022,
  buildCircularBangle002,
  buildCitrineRing009,
  buildCluster023,
  buildCushionHaloEarring001,
  buildDrops025,
  buildEmeraldDrops010,
  buildEmeraldRing004,
  buildFloralNecklace003,
  buildPearlDrops021,
  buildRing026,
  buildRubyBracelet006,
  buildRubyCuff007,
  buildRubyScrollDrops011,
  buildSapphireDrops005,
  buildSapphireNecklace012,
  CIRCULAR_BANGLE_002_DESIGN,
  CITRINE_RING_009_DESIGN,
  CLUSTER_023_DESIGN,
  CUSHION_HALO_EARRING_001_DESIGN,
  DiamondTSLMaterial,
  DROPS_025_DESIGN,
  EMERALD_DROPS_010_DESIGN,
  EMERALD_RING_004_DESIGN,
  FLORAL_NECKLACE_003_DESIGN,
  JewelryBuilder,
  PEARL_DROPS_021_DESIGN,
  RING_026_DESIGN,
  RUBY_BRACELET_006_DESIGN,
  RUBY_CUFF_007_DESIGN,
  RUBY_SCROLL_DROPS_011_DESIGN,
  SAPPHIRE_DROPS_005_DESIGN,
  SAPPHIRE_NECKLACE_012_DESIGN,
  SecureWasmSdk,
  THREE,
} from '@trikomi/core';
import type { JewelryBuildResult, JewelryDesignConfig } from '@trikomi/core';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js';

interface TrikomiWindowConfig {
  apiKey?: string;
  fallbackJwt?: string;
}

interface DiamondUniformNode<T> {
  value: T;
}

interface DiamondMaterialInstance extends THREE.Material {
  isDiamondMaterial: boolean;
  dispersion: DiamondUniformNode<number>;
  phase: DiamondUniformNode<number>;
  refractiveIndex: DiamondUniformNode<number>;
  envIntensity: DiamondUniformNode<number>;
  useEnv: DiamondUniformNode<number>;
  envMapNode: { value: THREE.Texture };
  radius: DiamondUniformNode<number>;
  localCenterOffset: DiamondUniformNode<THREE.Vector3>;
  color: DiamondUniformNode<THREE.Color>;
}

interface PresetPiece {
  id: string;
  design: JewelryDesignConfig;
  build: (builder: JewelryBuilder) => void;
}

interface ColorPreset {
  id: string;
  label: string;
  hex: number;
  css: string;
  roughness?: number;
}

const METAL_PRESETS: ColorPreset[] = [
  { id: 'yellow', label: '18K Yellow Gold', hex: 0xffba59, css: 'linear-gradient(135deg,#f8df90,#b87d1e)', roughness: 0.14 },
  { id: 'rose', label: 'Rose Gold', hex: 0xd08978, css: 'linear-gradient(135deg,#f0b9aa,#9c5646)', roughness: 0.15 },
  { id: 'platinum', label: 'Platinum', hex: 0xd9dde2, css: 'linear-gradient(135deg,#f5f7fa,#8c939d)', roughness: 0.12 },
  { id: 'rhodium', label: 'Black Rhodium', hex: 0x3a3e46, css: 'linear-gradient(135deg,#666d78,#1f2228)', roughness: 0.2 },
];

const GEM_PRESETS: ColorPreset[] = [
  { id: 'tanzanite', label: 'Tanzanite', hex: 0x3026d1, css: 'radial-gradient(circle at 30% 30%,#a6a3ff,#2820b8)' },
  { id: 'sapphire', label: 'Sapphire', hex: 0x041694, css: 'radial-gradient(circle at 30% 30%,#7da6ff,#0c297a)' },
  { id: 'emerald', label: 'Emerald', hex: 0x02783b, css: 'radial-gradient(circle at 30% 30%,#74f2b8,#075c35)' },
  { id: 'ruby', label: 'Ruby', hex: 0x97010e, css: 'radial-gradient(circle at 30% 30%,#ff758d,#6e0619)' },
  { id: 'canary', label: 'Canary Diamond', hex: 0xf2c94c, css: 'radial-gradient(circle at 30% 30%,#fff3a1,#a67c08)' },
  { id: 'white', label: 'White Diamond', hex: 0xf3f7ff, css: 'radial-gradient(circle at 30% 30%,#ffffff,#b8c5db)' },
];

const PIECES: PresetPiece[] = [
  { id: '026', design: RING_026_DESIGN, build: buildRing026 },
  { id: '025', design: DROPS_025_DESIGN, build: buildDrops025 },
  { id: '023', design: CLUSTER_023_DESIGN, build: buildCluster023 },
  { id: '022', design: BANGLE_022_DESIGN, build: buildBangle022 },
  { id: '021', design: PEARL_DROPS_021_DESIGN, build: buildPearlDrops021 },
  { id: '012', design: SAPPHIRE_NECKLACE_012_DESIGN, build: buildSapphireNecklace012 },
  { id: '011', design: RUBY_SCROLL_DROPS_011_DESIGN, build: buildRubyScrollDrops011 },
  { id: '010', design: EMERALD_DROPS_010_DESIGN, build: buildEmeraldDrops010 },
  { id: '009', design: CITRINE_RING_009_DESIGN, build: buildCitrineRing009 },
  { id: '008', design: AQUAMARINE_PENDANT_008_DESIGN, build: buildAquamarinePendant008 },
  { id: '007', design: RUBY_CUFF_007_DESIGN, build: buildRubyCuff007 },
  { id: '006', design: RUBY_BRACELET_006_DESIGN, build: buildRubyBracelet006 },
  { id: '005', design: SAPPHIRE_DROPS_005_DESIGN, build: buildSapphireDrops005 },
  { id: '004', design: EMERALD_RING_004_DESIGN, build: buildEmeraldRing004 },
  { id: '003', design: FLORAL_NECKLACE_003_DESIGN, build: buildFloralNecklace003 },
  { id: '002', design: CIRCULAR_BANGLE_002_DESIGN, build: buildCircularBangle002 },
  { id: '001', design: CUSHION_HALO_EARRING_001_DESIGN, build: buildCushionHaloEarring001 },
];

function tintToHex([r, g, b]: [number, number, number]): number {
  return new THREE.Color(r, g, b).getHex();
}

function createProceduralStudioEnvMap(width = 256, height = 128, phase = 0.384): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(width, height);
    const smoothstep = (e0: number, e1: number, x: number): number => {
      const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    };
    for (let py = 0; py < height; py++) {
      const v = (py + 0.5) / height;
      const theta = v * Math.PI;
      const ry = Math.cos(theta);
      const sinT = Math.sin(theta);
      for (let px = 0; px < width; px++) {
        const u = (px + 0.5) / width;
        const phi = (u - 0.5) * Math.PI * 2;
        const rx = sinT * Math.cos(phi);
        const rz = sinT * Math.sin(phi);
        const a = Math.atan2(rz, rx) + phase;
        const h = ry + 0.18 * Math.sin(3 * a);
        let k = 0.045 + 0.24 * Math.pow(Math.abs(Math.sin(3 * a)), 4) + 0.45 * Math.max(h, 0);
        k += 1.6 * smoothstep(0.18, 0.22, h) * (1 - smoothstep(0.47, 0.6, h));
        k += 0.95 * Math.exp(-90 * Math.pow(Math.abs(h + 0.58), 2));
        k += 2.3 * Math.pow(Math.abs(Math.cos(2 * a + 0.3)), 42);
        const tone = (x: number): number => Math.min(255, Math.max(0, Math.round(255 * (1 - Math.exp(-x * 0.75)))));
        const idx = (py * width + px) * 4;
        img.data[idx] = tone(k * 1.0);
        img.data[idx + 1] = tone(k * 0.98);
        img.data[idx + 2] = tone(k * 0.95 + Math.max(k - 1, 0) * 0.18);
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.needsUpdate = true;
  return tex;
}

function getTrikomiConfig(): TrikomiWindowConfig | undefined {
  return (window as Window & { trikomi_config?: TrikomiWindowConfig }).trikomi_config;
}

function createDiamondMaterial(
  secureSdk: SecureWasmSdk,
  envTex: THREE.Texture | null,
  colorHex: number,
  options: { refractiveIndex: number; dispersion: number; envIntensity: number },
): DiamondMaterialInstance {
  const mat = new DiamondTSLMaterial({ secureSdk }) as DiamondMaterialInstance;
  mat.color.value.setHex(colorHex);
  mat.refractiveIndex.value = options.refractiveIndex;
  mat.dispersion.value = options.dispersion;
  mat.envIntensity.value = options.envIntensity;
  if (envTex) {
    mat.envMapNode.value = envTex;
    mat.useEnv.value = 1.0;
  }
  return mat;
}

async function init(): Promise<void> {
  const container = document.getElementById('app');
  const pieceListEl = document.getElementById('piece-list');
  const metalRowEl = document.getElementById('metal-swatches');
  const gemRowEl = document.getElementById('gem-swatches');
  const auditEl = document.getElementById('audit');
  const autoRotateEl = document.getElementById('auto-rotate') as HTMLInputElement | null;
  const metalWireframeEl = document.getElementById('metal-wireframe') as HTMLInputElement | null;
  const metalDoubleSidedEl = document.getElementById('metal-double-sided') as HTMLInputElement | null;

  if (!container || !pieceListEl || !metalRowEl || !gemRowEl || !auditEl) return;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.1, 200);
  camera.position.set(0, 0, 23);

  const renderer = new THREE.WebGPURenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  container.appendChild(renderer.domElement);
  await renderer.init();

  // Initialize WASM security SDK so DiamondTSLMaterial unlocks the analytic shader.
  const secureSdk = new SecureWasmSdk();
  const cfg = getTrikomiConfig();
  await secureSdk.init(cfg?.fallbackJwt ?? '');

  // Load EXR diamond envmap and pearl-only webp envmap in parallel.
  const exrLoader = new EXRLoader();
  const texLoader = new THREE.TextureLoader();
  const [diamondEnvTex, pearlEnvTex] = await Promise.all([
    exrLoader.loadAsync(`${import.meta.env.BASE_URL}environments/diamond_env.exr`).catch(() => null),
    texLoader.loadAsync(`${import.meta.env.BASE_URL}environments/afc401b1-755d-4c92-a16c-29fc8a318432.webp`).catch(() => null),
  ]);

  if (diamondEnvTex) {
    diamondEnvTex.mapping = THREE.EquirectangularReflectionMapping;
  }
  if (pearlEnvTex) {
    pearlEnvTex.colorSpace = THREE.SRGBColorSpace;
    pearlEnvTex.mapping = THREE.EquirectangularReflectionMapping;
  }
  scene.environment = createProceduralStudioEnvMap();

  // Subtle fill lights alongside the HDR environment map for gold speculars.
  const hemi = new THREE.HemisphereLight(0xfff7e6, 0x201d28, 0.6);
  const key = new THREE.DirectionalLight(0xfff2dc, 1.4);
  key.position.set(16, 20, 18);
  const rim = new THREE.DirectionalLight(0xc8d8ff, 0.9);
  rim.position.set(-18, 12, -16);
  scene.add(hemi, key, rim);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.autoRotate = false;
  controls.autoRotateSpeed = 1.2;
  if (autoRotateEl) {
    autoRotateEl.checked = false;
    autoRotateEl.addEventListener('change', () => {
      controls.autoRotate = autoRotateEl.checked;
    });
  }

  const goldMat = new THREE.MeshStandardMaterial({
    color: METAL_PRESETS[0].hex,
    metalness: 1,
    roughness: METAL_PRESETS[0].roughness ?? 0.14,
    envMapIntensity: 1.45,
    wireframe: metalWireframeEl?.checked ?? false,
    side: metalDoubleSidedEl?.checked ? THREE.DoubleSide : THREE.FrontSide,
  });

  const pearlMat = new THREE.MeshPhysicalMaterial({
    color: 0xf6f1e8,
    metalness: 0.2,
    roughness: 0.09,
    specularIntensity: 1.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    iridescence: 0.9,
    iridescenceIOR: 1.45,
    iridescenceThicknessRange: [180, 420],
    envMap: pearlEnvTex,
    envMapIntensity: 1.85,
  });

  if (metalWireframeEl) {
    metalWireframeEl.addEventListener('change', () => {
      goldMat.wireframe = metalWireframeEl.checked;
      goldMat.needsUpdate = true;
    });
  }
  if (metalDoubleSidedEl) {
    metalDoubleSidedEl.addEventListener('change', () => {
      goldMat.side = metalDoubleSidedEl.checked ? THREE.DoubleSide : THREE.FrontSide;
      goldMat.needsUpdate = true;
    });
  }

  // Base sentinel materials passed into JewelryBuilder; swapped per geometry
  // inside showPiece() so every cut gets exact bounding-sphere radius & center.
  const baseDiamondMat = createDiamondMaterial(secureSdk, diamondEnvTex, 0xffffff, {
    refractiveIndex: 2.417,
    dispersion: 1.5,
    envIntensity: 1.0,
  });
  const baseColoredGemMat = createDiamondMaterial(
    secureSdk,
    diamondEnvTex,
    tintToHex(PIECES[0].design.gemTint),
    {
      refractiveIndex: 1.77,
      dispersion: 0.45,
      envIntensity: 1.15,
    },
  );

  let activeResult: JewelryBuildResult | null = null;
  let activePieceId = PIECES[0].id;
  let activeColoredMats: DiamondMaterialInstance[] = [];

  const updateAudit = (result: JewelryBuildResult, piece: PresetPiece): void => {
    let meshes = 0;
    let triangles = 0;
    result.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        meshes++;
        const geo = obj.geometry;
        if (geo.index) {
          triangles += geo.index.count / 3;
        } else if (geo.attributes.position) {
          triangles += geo.attributes.position.count / 3;
        }
      }
    });
    const maxChordError = result.sweepAudit.reduce((acc, s) => Math.max(acc, s.maxError), 0);
    auditEl.innerHTML = [
      `<strong>#${piece.design.template} ${piece.design.header}</strong>`,
      `Meshes: ${meshes}`,
      `Swept Tubes: ${result.sweepAudit.length}`,
      `Triangles: ${Math.round(triangles).toLocaleString()}`,
      `Max Chord Error: ${maxChordError.toFixed(4)}`,
      `Shader: ${secureSdk.isInitialised ? 'DiamondTSL (WASM)' : 'Fallback'}`,
    ].join('<br>');
  };

  const applyPerGeometryDiamondMaterials = (root: THREE.Group, gemHex: number): void => {
    for (const m of activeColoredMats) m.dispose();
    activeColoredMats = [];

    const byKey = new Map<string, DiamondMaterialInstance>();
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (obj.name === 'Pearl') {
        obj.material = pearlMat;
        return;
      }
      const isWhite = obj.material === baseDiamondMat;
      const isColored = obj.material === baseColoredGemMat;
      if (!isWhite && !isColored) return;

      const geo = obj.geometry;
      const key = `${isColored ? 'c' : 'w'}:${geo.uuid}`;
      let mat = byKey.get(key);
      if (!mat) {
        if (!geo.boundingSphere) geo.computeBoundingSphere();
        const bs = geo.boundingSphere;
        mat = createDiamondMaterial(
          secureSdk,
          diamondEnvTex,
          isColored ? gemHex : 0xffffff,
          isColored
            ? { refractiveIndex: 1.77, dispersion: 0.45, envIntensity: 1.15 }
            : { refractiveIndex: 2.417, dispersion: 1.5, envIntensity: 1.0 },
        );
        if (bs) {
          mat.radius.value = Math.max(0.001, bs.radius);
          mat.localCenterOffset.value.copy(bs.center);
        }
        byKey.set(key, mat);
        if (isColored) activeColoredMats.push(mat);
      }
      obj.material = mat;
    });
  };

  const showPiece = (piece: PresetPiece): void => {
    activePieceId = piece.id;
    if (activeResult) {
      scene.remove(activeResult.root);
      activeResult.dispose();
      activeResult = null;
    }

    const builder = new JewelryBuilder({
      gold: goldMat,
      diamond: baseDiamondMat,
      coloredGem: baseColoredGemMat,
    });
    piece.build(builder);
    const result = builder.build();

    const gemHex = tintToHex(piece.design.gemTint);
    applyPerGeometryDiamondMaterials(result.root, gemHex);

    const [rx, ry, rz, dist] = piece.design.camera;
    result.root.rotation.set(rx, ry, rz);
    scene.add(result.root);
    activeResult = result;

    camera.position.set(0, 0, dist);
    controls.target.set(0, 0, 0);
    controls.update();

    updateAudit(result, piece);

    pieceListEl.querySelectorAll('.piece-btn').forEach((btn) => {
      btn.classList.toggle('active', (btn as HTMLElement).dataset.id === activePieceId);
    });
  };

  for (const piece of PIECES) {
    const btn = document.createElement('button');
    btn.className = 'piece-btn';
    btn.dataset.id = piece.id;
    btn.innerHTML = `<div class="piece-title">${piece.design.header}</div><div class="piece-sub">${piece.design.title}</div>`;
    btn.addEventListener('click', () => showPiece(piece));
    pieceListEl.appendChild(btn);
  }

  METAL_PRESETS.forEach((preset, idx) => {
    const sw = document.createElement('button');
    sw.className = `swatch${idx === 0 ? ' active' : ''}`;
    sw.title = preset.label;
    sw.style.background = preset.css;
    sw.addEventListener('click', () => {
      goldMat.color.setHex(preset.hex);
      goldMat.roughness = preset.roughness ?? 0.14;
      metalRowEl.querySelectorAll('.swatch').forEach((el) => el.classList.remove('active'));
      sw.classList.add('active');
    });
    metalRowEl.appendChild(sw);
  });

  GEM_PRESETS.forEach((preset, idx) => {
    const sw = document.createElement('button');
    sw.className = `swatch${idx === 0 ? ' active' : ''}`;
    sw.title = preset.label;
    sw.style.background = preset.css;
    sw.addEventListener('click', () => {
      for (const mat of activeColoredMats) {
        mat.color.value.setHex(preset.hex);
      }
      baseColoredGemMat.color.value.setHex(preset.hex);
      gemRowEl.querySelectorAll('.swatch').forEach((el) => el.classList.remove('active'));
      sw.classList.add('active');
    });
    gemRowEl.appendChild(sw);
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  const params = new URLSearchParams(window.location.search);
  const initialId = params.get('piece');
  const initialPiece = PIECES.find((p) => p.id === initialId) ?? PIECES[0];
  showPiece(initialPiece);

  renderer.setAnimationLoop(() => {
    controls.update();
    renderer.render(scene, camera);
  });
}

void init();
