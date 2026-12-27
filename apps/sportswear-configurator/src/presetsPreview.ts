import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { T3DLoader } from '@trikomi/core';
import { UVViewportEngine } from '@trikomi/core/studio';
import type { CanonicalUVZone, GarmentPiece } from '@trikomi/core/studio';

interface PresetEntry {
  id: string;
  category: string;
  meshNames: string[];
}

interface PresetManifest {
  topPresets: PresetEntry[];
  bottomPresets: PresetEntry[];
}

interface UVZonesSide {
  zones: Record<string, CanonicalUVZone>;
  meshZoneMap: Record<string, string>;
}

interface UVZonesManifest {
  version: number;
  top: UVZonesSide;
  bottom: UVZonesSide;
}

interface AoManifest {
  version: number;
  top: Record<string, string>;
  bottom: Record<string, string>;
}

type GroupTab = 'top' | 'bottom';

const BASE_URL = import.meta.env.BASE_URL || '/';
const MODELS_URL = `${BASE_URL}models`;
const SESSION_KEY_NAME = 'trikomi_t3d_preview_key';

const keyInput = document.getElementById('t3d-key') as HTMLInputElement;
const loadBtn = document.getElementById('load-btn') as HTMLButtonElement;
const statusEl = document.getElementById('status') as HTMLDivElement;
const tabTopBtn = document.getElementById('tab-top') as HTMLButtonElement;
const tabBottomBtn = document.getElementById('tab-bottom') as HTMLButtonElement;
const searchInput = document.getElementById('search') as HTMLInputElement;
const pairToggle = document.getElementById('pair-toggle') as HTMLInputElement;
const presetListEl = document.getElementById('preset-list') as HTMLDivElement;
const emptyOverlay = document.getElementById('empty-overlay') as HTMLDivElement;
const hudTitle = document.getElementById('hud-title') as HTMLDivElement;
const hudSub = document.getElementById('hud-sub') as HTMLDivElement;
const meshSummary = document.getElementById('mesh-summary') as HTMLElement;
const meshList = document.getElementById('mesh-list') as HTMLUListElement;
const fitBtn = document.getElementById('fit-btn') as HTMLButtonElement;
const wireBtn = document.getElementById('wire-btn') as HTMLButtonElement;
const doubleBtn = document.getElementById('double-btn') as HTMLButtonElement;
const uvCheckerBtn = document.getElementById('uv-checker-btn') as HTMLButtonElement;
const boxGraphicBtn = document.getElementById('box-graphic-btn') as HTMLButtonElement;
const snap4Btn = document.getElementById('snap-4-btn') as HTMLButtonElement;
const aoBtn = document.getElementById('ao-btn') as HTMLButtonElement;
const innerWhiteBtn = document.getElementById('inner-white-btn') as HTMLButtonElement;
const fabricSelect = document.getElementById('fabric-select') as HTMLSelectElement;
const prevBtn = document.getElementById('prev-btn') as HTMLButtonElement;
const nextBtn = document.getElementById('next-btn') as HTMLButtonElement;
const stageEl = document.getElementById('stage') as HTMLElement;
const uvToggleBtn = document.getElementById('uv-toggle-btn') as HTMLButtonElement;
const uvAllBtn = document.getElementById('uv-all-btn') as HTMLButtonElement;
const uvCurrentBtn = document.getElementById('uv-current-btn') as HTMLButtonElement;
const uvFitBtn = document.getElementById('uv-fit-btn') as HTMLButtonElement;
const uvUnitBtn = document.getElementById('uv-unit-btn') as HTMLButtonElement;
const uvBoundsEl = document.getElementById('uv-bounds') as HTMLDivElement;
const canvas = document.getElementById('canvas') as HTMLCanvasElement;
const uvCanvas = document.getElementById('uv-canvas') as HTMLCanvasElement;
const hoverTooltip = document.getElementById('hover-tooltip') as HTMLDivElement;

// Three.js scene setup
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(38, 1, 0.01, 100);
camera.position.set(0, 1.15, 2.2);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.target.set(0, 1.0, 0);

const hemi = new THREE.HemisphereLight(0xffffff, 0x262b3d, 0.9);
scene.add(hemi);

const keyLight = new THREE.DirectionalLight(0xffffff, 1.6);
keyLight.position.set(2.5, 4, 3);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0xc7d2fe, 0.8);
rimLight.position.set(-2.5, 2.5, -3);
scene.add(rimLight);

const grid = new THREE.GridHelper(3, 18, 0x3b4254, 0x1e2433);
scene.add(grid);

// 2D UV Layout Scene powered by @trikomi/core/studio UVViewportEngine
const uvRenderer = new THREE.WebGLRenderer({ canvas: uvCanvas, antialias: true, alpha: false });
uvRenderer.setClearColor(0x0b0e14, 1);
uvRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

const uvScene = new THREE.Scene();
const uvCamera = new THREE.OrthographicCamera(-0.1, 1.1, 1.1, -0.1, -10, 10);
uvCamera.position.set(0.5, 0.5, 5);
uvCamera.lookAt(0.5, 0.5, 0);

const uvControls = new OrbitControls(uvCamera, uvCanvas);
uvControls.enableRotate = false;
uvControls.enableDamping = true;
uvControls.dampingFactor = 0.1;
uvControls.screenSpacePanning = true;
uvControls.target.set(0.5, 0.5, 0);
uvControls.mouseButtons = {
  LEFT: THREE.MOUSE.PAN,
  MIDDLE: THREE.MOUSE.DOLLY,
  RIGHT: THREE.MOUSE.PAN,
};

const uvOverlayRoot = new THREE.Group();
// Studio canonical UV zones use standard Y-up (V=0 bottom, V=1 top)
uvScene.add(uvOverlayRoot);
let uvOverlay: THREE.Group = UVViewportEngine.createZonesOverlayGroup({}, [], 'all');
uvOverlayRoot.add(uvOverlay);
const uvMeshesRoot = new THREE.Group();
uvScene.add(uvMeshesRoot);

let manifest: PresetManifest | null = null;
let zonesManifest: UVZonesManifest | null = null;
let aoManifest: AoManifest | null = null;
let topGroup: THREE.Group | null = null;
let bottomGroup: THREE.Group | null = null;
let topMeshes: THREE.Mesh[] = [];
let bottomMeshes: THREE.Mesh[] = [];
const topUvMeshes = new Map<string, THREE.Mesh>();
const bottomUvMeshes = new Map<string, THREE.Mesh>();
const halfHemUvCache = new Map<string, { du: number; dv: number; uv0: Float32Array; cuffUv: Float32Array }>();
const wireOverlays = new Map<string, THREE.LineSegments>();
const wireMat = new THREE.LineBasicMaterial({ color: 0xa5b4fc, transparent: true, opacity: 0.72 });
let showUvPane = false;
let showAllUvs = true;
let activeTab: GroupTab = 'top';

// Hover picking state (GPU color-ID pick for 3D since CPU buffers are wiped; Raycaster for 2D UV)
const pickTarget = new THREE.WebGLRenderTarget(1, 1);
const pickPixel = new Uint8Array(4);
const pickIdToMesh = new Map<number, { mesh: THREE.Mesh; side: 'top' | 'bottom' }>();
const pickMaterials = new Map<number, THREE.MeshBasicMaterial>();
const uvRaycaster = new THREE.Raycaster();
const uvPointer = new THREE.Vector2();
const uvMeshToMeta = new Map<string, { name: string; zoneLabel: string }>();

function showTooltip(clientX: number, clientY: number, meshName: string, zoneLabel?: string) {
  hoverTooltip.textContent = '';
  const titleNode = document.createElement('span');
  titleNode.textContent = meshName;
  hoverTooltip.appendChild(titleNode);
  if (zoneLabel) {
    const zNode = document.createElement('span');
    zNode.className = 'tt-zone';
    zNode.textContent = zoneLabel;
    hoverTooltip.appendChild(zNode);
  }
  hoverTooltip.style.display = 'block';
  const pad = 14;
  const maxX = window.innerWidth - 260;
  hoverTooltip.style.left = `${Math.min(clientX + pad, Math.max(8, maxX))}px`;
  hoverTooltip.style.top = `${Math.max(8, clientY + pad)}px`;
}

function hideTooltip() {
  hoverTooltip.style.display = 'none';
}

function getZoneLabel(meshName: string, side: 'top' | 'bottom'): string {
  const s = zonesManifest ? (side === 'top' ? zonesManifest.top : zonesManifest.bottom) : null;
  const zid = s?.meshZoneMap?.[baseMeshName(meshName)];
  return (zid && s?.zones?.[zid]?.label) || '';
}

function pick3DMeshAt(clientX: number, clientY: number): { name: string; zoneLabel: string } | null {
  if (pickIdToMesh.size === 0) return null;
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;

  const x = clientX - rect.left;
  const y = clientY - rect.top;
  const fullW = rect.width;
  const fullH = rect.height;

  camera.setViewOffset(fullW, fullH, x, y, 1, 1);

  const savedMaterials = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  const savedGridVis = grid.visible;
  const savedBg = scene.background;
  grid.visible = false;
  scene.background = new THREE.Color(0x000000);

  for (const [id, entry] of pickIdToMesh.entries()) {
    if (!entry.mesh.visible) continue;
    savedMaterials.set(entry.mesh, entry.mesh.material);
    let mat = pickMaterials.get(id);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color: id, side: THREE.DoubleSide });
      pickMaterials.set(id, mat);
    }
    entry.mesh.material = mat;
  }

  const prevTarget = renderer.getRenderTarget();
  renderer.setRenderTarget(pickTarget);
  renderer.clear();
  renderer.render(scene, camera);
  renderer.readRenderTargetPixels(pickTarget, 0, 0, 1, 1, pickPixel);
  renderer.setRenderTarget(prevTarget);

  for (const [mesh, mat] of savedMaterials.entries()) {
    mesh.material = mat;
  }
  grid.visible = savedGridVis;
  scene.background = savedBg;
  camera.clearViewOffset();

  const hitId = (pickPixel[0] << 16) | (pickPixel[1] << 8) | pickPixel[2];
  if (hitId === 0) return null;
  const hit = pickIdToMesh.get(hitId);
  if (!hit) return null;
  return { name: baseMeshName(hit.mesh.name), zoneLabel: getZoneLabel(hit.mesh.name, hit.side) };
}

function pickUvAt(clientX: number, clientY: number): { name: string; zoneLabel: string } | null {
  const rect = uvCanvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  uvPointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  uvPointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  uvRaycaster.setFromCamera(uvPointer, uvCamera);

  const visibleUvMeshes: THREE.Mesh[] = [];
  for (const map of [topUvMeshes, bottomUvMeshes]) {
    for (const m of map.values()) {
      if (m.visible) visibleUvMeshes.push(m);
    }
  }
  if (visibleUvMeshes.length === 0) return null;
  const hits = uvRaycaster.intersectObjects(visibleUvMeshes, false);
  if (hits.length === 0) return null;
  const meta = uvMeshToMeta.get(hits[0].object.uuid);
  return meta || null;
}

canvas.addEventListener('pointermove', (e) => {
  if (e.buttons !== 0) {
    hideTooltip();
    return;
  }
  const hit = pick3DMeshAt(e.clientX, e.clientY);
  if (hit) showTooltip(e.clientX, e.clientY, hit.name, hit.zoneLabel);
  else hideTooltip();
});
canvas.addEventListener('pointerleave', hideTooltip);

uvCanvas.addEventListener('pointermove', (e) => {
  if (e.buttons !== 0) {
    hideTooltip();
    return;
  }
  const hit = pickUvAt(e.clientX, e.clientY);
  if (hit) showTooltip(e.clientX, e.clientY, hit.name, hit.zoneLabel);
  else hideTooltip();
});
uvCanvas.addEventListener('pointerleave', hideTooltip);
let activeTopId: string | null = null;
let activeBottomId: string | null = null;
let wireframe = false;
let doubleSide = true;
let showUvChecker = false;
let showBoxGraphic = false;
let showAo = true;
let innerWhiteEnabled = true;
let selectedFabric = 'auto';
const AO_INTENSITY = 1.3;
const BOTTOM_UV_SCALE = 0.000497 / 0.000627; // top vs bottom globalUvPerMm (~0.793)

interface FabricSpec {
  topRepeat: number;
  scale: number;
}

// Calibrated against real-world sportswear knit density (top 1 UV = 2012 mm; bottom auto-scaled ×0.793)
// Subtle normalScale keeps knits looking light, soft, and woven rather than embossed/heavy
const FABRIC_SPECS: Record<string, FabricSpec> = {
  birdseye: { topRepeat: 64, scale: 0.14 },
  jersey: { topRepeat: 80, scale: 0.12 },
  pique: { topRepeat: 82, scale: 0.16 },
  honeycomb: { topRepeat: 70, scale: 0.15 },
  basketball_mesh: { topRepeat: 56, scale: 0.18 },
  rib_1x1: { topRepeat: 58, scale: 0.20 },
  rib_2x2: { topRepeat: 38, scale: 0.22 },
  french_terry: { topRepeat: 58, scale: 0.20 },
};

function getFabricRepeat(fabricKey: string, side: GroupTab): number {
  const base = FABRIC_SPECS[fabricKey]?.topRepeat ?? 28;
  return side === 'bottom' ? Math.max(1, Math.round(base * BOTTOM_UV_SCALE)) : base;
}

const INNER_FABRIC_COLOR = new THREE.Color('#f1f3f6');
const innerShaderPatched = new WeakSet<THREE.Material>();
const innerShaderUniforms = new WeakMap<
  THREE.Material,
  {
    uInnerEnabled: { value: number };
    uInnerColor: { value: THREE.Color };
    uUseInnerMap: { value: number };
    uInnerMap: { value: THREE.Texture | null };
    uUseInnerNormalMap: { value: number };
    uInnerNormalMap: { value: THREE.Texture | null };
    uInnerNormalScale: { value: number };
  }
>();

const fabricBaseTexCache = new Map<string, THREE.Texture>();
const fabricVariantTexCache = new Map<string, THREE.Texture>();
const fabricPending = new Set<string>();
const innerTerryVariantCache = new Map<GroupTab, THREE.Texture>();
const innerTerryTex = new THREE.TextureLoader().load(`${MODELS_URL}/fabrics/french_terry_inner.webp`, (t) => {
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.needsUpdate = true;
  innerTerryVariantCache.clear();
  applyMaterialFlags([...topMeshes, ...bottomMeshes]);
});

function getInnerTerryTex(side: GroupTab): THREE.Texture {
  if (!innerTerryTex.image) return innerTerryTex;
  let cached = innerTerryVariantCache.get(side);
  if (!cached) {
    cached = innerTerryTex.clone();
    const r = getFabricRepeat('french_terry', side);
    cached.repeat.set(r, r);
    cached.needsUpdate = true;
    innerTerryVariantCache.set(side, cached);
  }
  return cached;
}

function getFabricNormalMap(fabricKey: string, side: GroupTab): THREE.Texture | null {
  if (fabricKey === 'off') return null;
  const variantKey = `${fabricKey}:${side}`;
  const cachedVariant = fabricVariantTexCache.get(variantKey);
  if (cachedVariant) return cachedVariant;

  const base = fabricBaseTexCache.get(fabricKey);
  if (base) {
    const clone = base.clone();
    const r = getFabricRepeat(fabricKey, side);
    clone.repeat.set(r, r);
    clone.needsUpdate = true;
    fabricVariantTexCache.set(variantKey, clone);
    return clone;
  }

  if (!fabricPending.has(fabricKey)) {
    fabricPending.add(fabricKey);
    new THREE.TextureLoader().load(
      `${MODELS_URL}/fabrics/${fabricKey}_normal.webp`,
      (tex) => {
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.colorSpace = THREE.NoColorSpace;
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        fabricBaseTexCache.set(fabricKey, tex);
        fabricPending.delete(fabricKey);
        applyMaterialFlags([...topMeshes, ...bottomMeshes]);
      },
      undefined,
      () => {
        fabricPending.delete(fabricKey);
      }
    );
  }
  return null;
}

function resolveAutoFabric(meshName: string, presetId: string | null): { key: string; scale: number } {
  const n = meshName.toLowerCase();
  const pid = (presetId || '').toLowerCase();
  const isNoHem = pid.includes('nohem');
  const hasLongSleeve = pid.includes('_long') || pid.includes('long_');
  // True rib trims stay rib regardless of garment family (note: middlehem / hem_2_2 / p3 are main body/sleeve fabric, NOT rib!)
  if (/waist|_l_2|_r_2|hem bottom|frontbottom hem|bottm hem|bottom ?hem|bball_.*_1_2/.test(n)) {
    return { key: 'rib_2x2', scale: FABRIC_SPECS.rib_2x2.scale };
  }
  const isHalfSleeveHem = /half_1 \+ hem|half_1 hem/.test(n);
  const isElasticLongCuff = /leftlongsleevehem|right long sleeve hem/.test(n);
  if (
    isElasticLongCuff ||
    (isHalfSleeveHem && !hasLongSleeve && !isNoHem) ||
    /collar round|collar vneck|collar jacket|polo ?collar|bball_.*_1_1_1/.test(n)
  ) {
    return { key: 'rib_1x1', scale: FABRIC_SPECS.rib_1x1.scale };
  }
  // Body + sleeves + overlays share ONE uniform fabric family per active preset
  if (pid.includes('polo') || /polo/.test(n)) {
    return { key: 'pique', scale: FABRIC_SPECS.pique.scale };
  }
  if (pid.includes('basketball') || /bball_/.test(n)) {
    return { key: 'basketball_mesh', scale: FABRIC_SPECS.basketball_mesh.scale };
  }
  if (pid.includes('hoodie') || pid.includes('hoody') || pid.includes('jogger')) {
    return { key: 'french_terry', scale: FABRIC_SPECS.french_terry.scale };
  }
  return { key: 'birdseye', scale: FABRIC_SPECS.birdseye.scale };
}

function resolveInnerFabric(
  meshName: string,
  outerKey: string
): { key: string; scale: number; useTerryColor: boolean } {
  const n = meshName.toLowerCase();
  // Ribbing (1x1 / 2x2) is reversible in real garments — keep identical normal on both sides, no terry color
  if (outerKey === 'rib_1x1' || outerKey === 'rib_2x2') {
    return { key: outerKey, scale: FABRIC_SPECS[outerKey].scale, useTerryColor: false };
  }
  // Hoodies, sweatshirts, joggers, and pants use looped French terry on the inner face
  if (outerKey === 'french_terry' || /hood|jogger|pant/.test(n)) {
    return { key: 'french_terry', scale: FABRIC_SPECS.french_terry.scale, useTerryColor: true };
  }
  // Open basketball mesh shows through both sides, slightly softer on the back
  if (outerKey === 'basketball_mesh') {
    return { key: 'basketball_mesh', scale: 0.4, useTerryColor: false };
  }
  // Polos (piqué) and standard jerseys (birdseye/honeycomb/jersey) have a flatter, softer plain-white knit inside
  return { key: 'jersey', scale: outerKey === 'pique' ? 0.24 : 0.2, useTerryColor: false };
}

function ensureDualSideClothShader(mat: THREE.MeshStandardMaterial) {
  if (innerShaderPatched.has(mat)) return;
  innerShaderPatched.add(mat);
  const uniforms = {
    uInnerEnabled: { value: innerWhiteEnabled ? 1 : 0 },
    uInnerColor: { value: INNER_FABRIC_COLOR.clone() },
    uUseInnerMap: { value: 0 },
    uInnerMap: { value: null as THREE.Texture | null },
    uUseInnerNormalMap: { value: 0 },
    uInnerNormalMap: { value: null as THREE.Texture | null },
    uInnerNormalScale: { value: 0.3 },
  };
  innerShaderUniforms.set(mat, uniforms);
  mat.customProgramCacheKey = () => 'trikomi-garment-dual-side-v2';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uInnerEnabled = uniforms.uInnerEnabled;
    shader.uniforms.uInnerColor = uniforms.uInnerColor;
    shader.uniforms.uUseInnerMap = uniforms.uUseInnerMap;
    shader.uniforms.uInnerMap = uniforms.uInnerMap;
    shader.uniforms.uUseInnerNormalMap = uniforms.uUseInnerNormalMap;
    shader.uniforms.uInnerNormalMap = uniforms.uInnerNormalMap;
    shader.uniforms.uInnerNormalScale = uniforms.uInnerNormalScale;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uInnerEnabled;
uniform vec3 uInnerColor;
uniform float uUseInnerMap;
uniform sampler2D uInnerMap;
uniform float uUseInnerNormalMap;
uniform sampler2D uInnerNormalMap;
uniform float uInnerNormalScale;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
if (uInnerEnabled > 0.5 && !gl_FrontFacing) {
  vec3 innerCol = uInnerColor;
  if (uUseInnerMap > 0.5) {
    #ifdef USE_NORMALMAP
      innerCol *= texture2D(uInnerMap, vNormalMapUv).rgb;
    #else
      #ifdef USE_MAP
        innerCol *= texture2D(uInnerMap, vMapUv).rgb;
      #endif
    #endif
  }
  diffuseColor.rgb = innerCol;
}`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#ifdef USE_NORMALMAP_TANGENTSPACE
  vec3 mapN;
  if (uInnerEnabled > 0.5 && !gl_FrontFacing && uUseInnerNormalMap > 0.5) {
    mapN = texture2D( uInnerNormalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
    mapN.xy *= uInnerNormalScale;
  } else {
    mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
    mapN.xy *= normalScale;
  }
  normal = normalize( tbn * mapN );
#else
  #include <normal_fragment_maps>
#endif`
      )
      .replace(
        '#include <aomap_fragment>',
        `if (uInnerEnabled < 0.5 || gl_FrontFacing) {
  #include <aomap_fragment>
}`
      );
  };
  mat.needsUpdate = true;
}
let cameraDirection = new THREE.Vector3(0, 0.12, 1).normalize();

const originalMatMaps = new Map<THREE.Material, THREE.Texture | null>();
const originalMatColors = new Map<THREE.Material, THREE.Color>();
const aoTextureCache = new Map<string, THREE.Texture | null>();
const aoPending = new Set<string>();
const aoLoader = new THREE.TextureLoader();

function getAoTexture(side: GroupTab, presetId: string | null): THREE.Texture | null {
  if (!presetId) return null;
  const filename = aoManifest?.[side]?.[presetId] || `${side}_${presetId}.webp`;
  if (aoTextureCache.has(filename)) return aoTextureCache.get(filename) || null;
  if (!aoPending.has(filename)) {
    aoPending.add(filename);
    aoLoader.load(
      `${MODELS_URL}/ao/${filename}`,
      (tex) => {
        tex.channel = 0;
        tex.flipY = true;
        tex.colorSpace = THREE.NoColorSpace;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        aoTextureCache.set(filename, tex);
        aoPending.delete(filename);
        applyMaterialFlags([...topMeshes, ...bottomMeshes]);
      },
      undefined,
      () => {
        aoTextureCache.set(filename, null);
        aoPending.delete(filename);
      }
    );
  }
  return null;
}

function createUvCheckerTexture(): THREE.CanvasTexture {
  const size = 1024;
  const cells = 16;
  const step = size / cells;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        const even = (x + y) % 2 === 0;
        const hue = Math.round(((x / cells) * 200 + (y / cells) * 140) % 360);
        ctx.fillStyle = even ? `hsl(${hue}, 38%, 74%)` : `hsl(${hue}, 35%, 28%)`;
        ctx.fillRect(x * step, y * step, step, step);
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x * step + 0.5, y * step + 0.5, step - 1, step - 1);
        ctx.fillStyle = even ? '#111827' : '#f8fafc';
        ctx.font = 'bold 14px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${String.fromCharCode(65 + x)}${y}`, x * step + step / 2, y * step + step / 2);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = true;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const uvCheckerTexture = createUvCheckerTexture();

let boxGraphicTexture: THREE.Texture | null = null;
let boxGraphicLoading = false;

function getBoxGraphicTexture(): THREE.Texture | null {
  if (boxGraphicTexture) return boxGraphicTexture;
  if (!boxGraphicLoading) {
    boxGraphicLoading = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = 2048;
      c.height = 2048;
      const ctx = c.getContext('2d');
      if (ctx) ctx.drawImage(img, 0, 0, 2048, 2048);
      const tex = new THREE.CanvasTexture(c);
      tex.flipY = true;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      boxGraphicTexture = tex;
      boxGraphicLoading = false;
      applyMaterialFlags([...topMeshes, ...bottomMeshes]);
    };
    img.onerror = () => {
      boxGraphicLoading = false;
    };
    img.src = `${MODELS_URL}/patterns/kinetic_apex.svg`;
  }
  return null;
}

function setStatus(msg: string, kind: '' | 'ok' | 'err' = '') {
  statusEl.textContent = msg;
  statusEl.className = kind ? `status ${kind}` : 'status';
}

function resize() {
  const rect = canvas.parentElement?.getBoundingClientRect();
  if (rect && rect.width > 0 && rect.height > 0) {
    renderer.setSize(rect.width, rect.height, false);
    camera.aspect = rect.width / rect.height;
    camera.updateProjectionMatrix();
  }
  if (showUvPane) {
    const uvRect = uvCanvas.parentElement?.getBoundingClientRect();
    if (uvRect && uvRect.width > 0 && uvRect.height > 0) {
      uvRenderer.setSize(uvRect.width, uvRect.height, false);
      const aspect = uvRect.width / uvRect.height;
      const halfH = (uvCamera.top - uvCamera.bottom) / 2;
      const halfW = halfH * aspect;
      const cx = (uvCamera.left + uvCamera.right) / 2;
      uvCamera.left = cx - halfW;
      uvCamera.right = cx + halfW;
      uvCamera.updateProjectionMatrix();
    }
  }
}
window.addEventListener('resize', resize);
resize();

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
  if (showUvPane) {
    uvControls.update();
    uvRenderer.render(uvScene, uvCamera);
  }
}
animate();

function zoneColorForMeshName(name: string): string {
  const n = name.toLowerCase();
  if (/zip|拉链|pattern[5678]_/.test(n)) return '#94a3b8';
  if (/hood|collar/.test(n)) return '#fbbf24';
  if (/pocket/.test(n)) return '#a78bfa';
  if (/hem|waist/.test(n)) return '#f472b6';
  if (/left_sleeve|sleeve.*left|_l_/.test(n)) return '#34d399';
  if (/right_sleeve|sleeve.*right|_r_/.test(n)) return '#2dd4bf';
  if (/back/.test(n)) return '#818cf8';
  return '#38bdf8';
}

function baseMeshName(name: string): string {
  const primIdx = name.lastIndexOf('_prim');
  return primIdx > 0 ? name.slice(0, primIdx) : name;
}

function createZoneLabelSprite(text: string, color: string, zW: number): THREE.Sprite {
  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = 256;
  labelCanvas.height = 40;
  const ctx = labelCanvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, labelCanvas.width, labelCanvas.height);
    ctx.fillStyle = color;
    ctx.font = 'bold 20px Inter, system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 6, 20);
  }
  const tex = new THREE.CanvasTexture(labelCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, opacity: 0.9 });
  const sprite = new THREE.Sprite(mat);
  const scaleX = Math.min(Math.max(zW * 0.65, 0.14), 0.24);
  sprite.scale.set(scaleX, scaleX * (40 / 256), 1);
  return sprite;
}

const uvLabelsRoot = new THREE.Group();
uvScene.add(uvLabelsRoot);

function updateUvOverlayForTab() {
  uvOverlayRoot.remove(uvOverlay);
  while (uvLabelsRoot.children.length > 0) {
    const child = uvLabelsRoot.children[0];
    uvLabelsRoot.remove(child);
    if (child instanceof THREE.Sprite) {
      child.material.map?.dispose();
      child.material.dispose();
    }
  }
  const side = zonesManifest ? (activeTab === 'top' ? zonesManifest.top : zonesManifest.bottom) : null;
  const zones = side ? side.zones : {};
  uvOverlay = UVViewportEngine.createZonesOverlayGroup(zones, [], 'all');
  uvOverlayRoot.add(uvOverlay);

  for (const z of Object.values(zones)) {
    const zW = z.uMax - z.uMin;
    const sprite = createZoneLabelSprite(z.label.toUpperCase(), z.color, zW);
    // Studio Y-up space: V=1 at top, V=0 at bottom
    sprite.position.set(z.uMin + sprite.scale.x * 0.5 + 0.004, z.vMax - sprite.scale.y * 0.5 - 0.004, 0.8);
    uvLabelsRoot.add(sprite);
  }
}

function buildUvMeshesFor(
  meshes: THREE.Mesh[],
  targetMap: Map<string, THREE.Mesh>,
  prefix: string,
  side: UVZonesSide | null
) {
  for (const mesh of meshes) {
    const bn = baseMeshName(mesh.name);
    const zoneId = side?.meshZoneMap?.[bn];
    const assigned = zoneId && side?.zones?.[zoneId] ? side.zones[zoneId] : null;
    const fakeZone: CanonicalUVZone = assigned || {
      id: `${prefix}_${mesh.uuid}`,
      label: mesh.name,
      color: zoneColorForMeshName(mesh.name),
      uMin: 0,
      uMax: 1,
      vMin: 0,
      vMax: 1,
    };
    const fakePiece: GarmentPiece = {
      id: `${prefix}_${mesh.uuid}`,
      name: mesh.name,
      mesh,
      visible: true,
      assignedZoneId: fakeZone.id,
    } as GarmentPiece;
    const uvMesh = UVViewportEngine.createPieceUVMesh(fakePiece, fakeZone);
    if (uvMesh) {
      uvMesh.visible = false;
      uvMesh.geometry.computeBoundingBox();
      if (/packet|pocket|button/i.test(bn)) {
        uvMesh.position.z = 0.25;
        uvMesh.renderOrder = 20;
      }
      uvMeshesRoot.add(uvMesh);
      targetMap.set(mesh.uuid, uvMesh);
      uvMeshToMeta.set(uvMesh.uuid, { name: bn, zoneLabel: assigned?.label || '' });
    }
  }

  // Precompute CUFF_* shift for half_1 + hem (mirrors SportswearPlugin.ts)
  if (prefix === 'top') {
    halfHemUvCache.clear();
    const getUvBox = (m: THREE.Mesh) => {
      const uv = m.geometry.getAttribute('uv');
      let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
      if (uv) {
        for (let i = 0; i < uv.count; i++) {
          const u = uv.getX(i), v = uv.getY(i);
          if (u < u0) u0 = u; if (u > u1) u1 = u;
          if (v < v0) v0 = v; if (v > v1) v1 = v;
        }
      }
      return { u0, u1, v0, v1 };
    };
    const leftCuffRef = meshes.find((m) => m.name.toLowerCase() === 'leftlongsleevehem_front');
    const rightCuffRef = meshes.find((m) => m.name.toLowerCase() === 'right long sleeve hem_front');
    for (const m of meshes) {
      const n = m.name.toLowerCase();
      if (!/half_1 \+ hem|half_1 hem/.test(n)) continue;
      const ref = n.startsWith('left') ? leftCuffRef : rightCuffRef;
      const uvAttr = m.geometry.getAttribute('uv');
      if (!ref || !uvAttr) continue;
      const src = getUvBox(m);
      const dst = getUvBox(ref);
      const du = (dst.u0 + dst.u1) * 0.5 - (src.u0 + src.u1) * 0.5;
      const dv = 0.0400 - src.v0;
      const uv0 = new Float32Array(uvAttr.count * 2);
      const cuffUv = new Float32Array(uvAttr.count * 2);
      for (let i = 0; i < uvAttr.count; i++) {
        const u = uvAttr.getX(i);
        const v = uvAttr.getY(i);
        uv0[i * 2] = u;
        uv0[i * 2 + 1] = v;
        cuffUv[i * 2] = u + du;
        cuffUv[i * 2 + 1] = v + dv;
      }
      halfHemUvCache.set(m.uuid, { du, dv, uv0, cuffUv });
    }
  }
}

function frameUvBox(box: THREE.Box3) {
  if (box.isEmpty()) return;
  const uvRect = uvCanvas.parentElement?.getBoundingClientRect();
  const aspect = uvRect && uvRect.height > 0 ? uvRect.width / uvRect.height : 1;
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const pad = 1.15;
  let halfH = Math.max(size.y * 0.5 * pad, 0.05);
  let halfW = Math.max(size.x * 0.5 * pad, 0.05);
  if (halfW / halfH > aspect) halfH = halfW / aspect;
  else halfW = halfH * aspect;

  uvCamera.position.set(center.x, center.y, 5);
  uvCamera.zoom = 1;
  uvCamera.left = -halfW;
  uvCamera.right = halfW;
  uvCamera.top = halfH;
  uvCamera.bottom = -halfH;
  uvCamera.updateProjectionMatrix();
  uvControls.target.set(center.x, center.y, 0);
  uvControls.update();
}

function fitUvToVisible() {
  const rawBox = new THREE.Box3();
  const displayBox = new THREE.Box3();
  const temp = new THREE.Box3();
  uvMeshesRoot.updateMatrixWorld(true);
  for (const map of [topUvMeshes, bottomUvMeshes]) {
    for (const uvMesh of map.values()) {
      if (!uvMesh.visible || !uvMesh.geometry.boundingBox) continue;
      rawBox.union(uvMesh.geometry.boundingBox);
      temp.copy(uvMesh.geometry.boundingBox).applyMatrix4(uvMeshesRoot.matrixWorld);
      displayBox.union(temp);
    }
  }
  if (!rawBox.isEmpty()) {
    uvBoundsEl.textContent = `U=[${rawBox.min.x.toFixed(2)}..${rawBox.max.x.toFixed(2)}]  V=[${rawBox.min.y.toFixed(2)}..${rawBox.max.y.toFixed(2)}]`;
    frameUvBox(displayBox);
  }
}

function matchesPresetName(meshName: string, nameSet: Set<string>): boolean {
  if (nameSet.has(meshName)) return true;
  // Multi-material GLB primitives were suffixed _prim1, _prim2 during flattening
  const primIdx = meshName.lastIndexOf('_prim');
  if (primIdx > 0) {
    return nameSet.has(meshName.slice(0, primIdx));
  }
  return false;
}

function isTrimMesh(name: string): boolean {
  return /拉链|zipper|pattern[5678]_|pattern13[01]|纽扣|扣眼|buttonhole|lace|^trim[34](_prim\d+)?$/i.test(name);
}

const trimTexCache = new Map<string, THREE.Texture>();
const trimTexPending = new Set<string>();
const trimTexLoader = new THREE.TextureLoader();

function getTrimTexture(file: string, isSRGB: boolean, repeat = false): THREE.Texture | null {
  if (trimTexCache.has(file)) return trimTexCache.get(file) || null;
  if (!trimTexPending.has(file)) {
    trimTexPending.add(file);
    trimTexLoader.load(
      `${MODELS_URL}/trims/${file}`,
      (tex) => {
        // Trims kept original untouched GLB UVs, which use flipY = false
        tex.flipY = false;
        tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
        tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        trimTexCache.set(file, tex);
        trimTexPending.delete(file);
        applyMaterialFlags([...topMeshes, ...bottomMeshes]);
      },
      undefined,
      () => {
        trimTexPending.delete(file);
      }
    );
  }
  return null;
}

function applyTrimMaterial(meshName: string, mat: THREE.MeshStandardMaterial) {
  const n = meshName.toLowerCase();
  if (/zipperpiece|zipper_teeth/.test(n)) {
    const tex = getTrimTexture('zipper_teeth.webp', true, true);
    if (tex) mat.map = tex;
    mat.color.setHex(0xffffff);
    mat.transparent = true;
    mat.alphaTest = 0.15;
    mat.metalness = 0.65;
    mat.roughness = 0.32;
    mat.side = THREE.DoubleSide;
  } else if (/pattern[5678]_|zipper_tape/.test(n)) {
    const tex = getTrimTexture('zipper_tape.webp', true, true);
    if (tex) mat.map = tex;
    mat.color.setHex(0x07182a);
    mat.transparent = false;
    mat.alphaTest = 0;
    mat.metalness = 0;
    mat.roughness = 0.85;
    mat.side = THREE.DoubleSide;
  } else if (/slider|puller|stopper/.test(n)) {
    mat.map = null;
    mat.color.setHex(0x9ca3af);
    mat.transparent = false;
    mat.alphaTest = 0;
    mat.metalness = 0.88;
    mat.roughness = 0.28;
    mat.side = THREE.FrontSide;
  } else if (/buttonhole|扣眼/.test(n)) {
    const tex = getTrimTexture('buttonhole.webp', true, false);
    if (tex) mat.map = tex;
    mat.color.setHex(0xffffff);
    mat.transparent = true;
    mat.alphaTest = 0.1;
    mat.metalness = 0;
    mat.roughness = 0.8;
    mat.side = THREE.DoubleSide;
  } else if (/纽扣/.test(n)) {
    mat.map = null;
    mat.color.setHex(0xe5e7eb);
    mat.transparent = false;
    mat.alphaTest = 0;
    mat.metalness = 0.05;
    mat.roughness = 0.28;
    mat.side = THREE.FrontSide;
  } else if (/lace tip/.test(n)) {
    mat.map = null;
    mat.color.setHex(0xcbd5e1);
    mat.transparent = false;
    mat.alphaTest = 0;
    mat.metalness = 0.85;
    mat.roughness = 0.25;
    mat.side = THREE.DoubleSide;
  } else if (/lace/.test(n)) {
    const baseTex = getTrimTexture('lace_base.webp', true, true);
    const normTex = getTrimTexture('lace_normal.webp', false, true);
    if (baseTex) mat.map = baseTex;
    if (normTex) {
      mat.normalMap = normTex;
      mat.normalScale.set(0.6, 0.6);
    }
    mat.color.setHex(0xffffff);
    mat.transparent = false;
    mat.alphaTest = 0;
    mat.metalness = 0;
    mat.roughness = 0.82;
    mat.side = THREE.DoubleSide;
  }
  mat.needsUpdate = true;
}

function applyMaterialFlags(meshes: THREE.Mesh[]) {
  const topSet = new Set(topMeshes);
  const topAo = showAo ? getAoTexture('top', activeTopId) : null;
  const bottomAo = showAo ? getAoTexture('bottom', activeBottomId) : null;
  for (const mesh of meshes) {
    const isTrim = isTrimMesh(mesh.name);
    const side: GroupTab = topSet.has(mesh) ? 'top' : 'bottom';
    const activeAo = !isTrim && showAo ? (side === 'top' ? topAo : bottomAo) : null;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (mat instanceof THREE.MeshStandardMaterial) {
        if (isTrim) {
          applyTrimMaterial(mesh.name, mat);
          mat.wireframe = false;
          continue;
        }
        if (!originalMatMaps.has(mat)) originalMatMaps.set(mat, mat.map);
        if (!originalMatColors.has(mat)) originalMatColors.set(mat, mat.color.clone());
        const useChecker = showUvChecker;
        const useBoxGraphic = !useChecker && showBoxGraphic && side === 'top';
        const boxTex = useBoxGraphic ? getBoxGraphicTexture() : null;
        if (useChecker) {
          mat.map = uvCheckerTexture;
          mat.color.setHex(0xffffff);
        } else if (boxTex) {
          mat.map = boxTex;
          mat.color.setHex(0xffffff);
        } else {
          mat.map = originalMatMaps.get(mat) || null;
          const orig = originalMatColors.get(mat);
          if (orig) mat.color.copy(orig);
        }
        mat.aoMap = activeAo;
        mat.aoMapIntensity = activeAo ? AO_INTENSITY : 0;
        if (!isTrim) {
          let innerNormTex: THREE.Texture | null = null;
          let innerNormScale = 0.2;
          let useTerryInnerColor = false;
          if (selectedFabric === 'off') {
            mat.normalMap = null;
          } else {
            const presetId = side === 'top' ? activeTopId : activeBottomId;
            const spec = selectedFabric === 'auto'
              ? resolveAutoFabric(mesh.name, presetId)
              : { key: selectedFabric, scale: FABRIC_SPECS[selectedFabric]?.scale ?? 0.3 };
            const nMap = getFabricNormalMap(spec.key, side);
            mat.normalMap = nMap;
            mat.normalScale.set(spec.scale, spec.scale);
            const innerSpec = resolveInnerFabric(mesh.name, spec.key);
            useTerryInnerColor = innerSpec.useTerryColor;
            if (innerSpec.key !== spec.key || innerSpec.scale !== spec.scale) {
              innerNormTex = getFabricNormalMap(innerSpec.key, side);
              innerNormScale = innerSpec.scale;
            }
          }
          // Matte athletic cloth PBR response (eliminates plastic sheen)
          const isMatteKnit = selectedFabric === 'french_terry' || /rib|waist|collar|hem|hood/.test(mesh.name.toLowerCase());
          mat.metalness = 0.0;
          mat.roughness = isMatteKnit ? 0.94 : 0.89;
          mat.envMapIntensity = 0.28;
          ensureDualSideClothShader(mat);
          const u = innerShaderUniforms.get(mat);
          if (u) {
            const terryTex = getInnerTerryTex(side);
            u.uInnerEnabled.value = innerWhiteEnabled ? 1 : 0;
            u.uInnerMap.value = terryTex;
            u.uUseInnerMap.value = useTerryInnerColor && terryTex.image ? 1 : 0;
            u.uInnerNormalMap.value = innerNormTex;
            u.uUseInnerNormalMap.value = innerNormTex ? 1 : 0;
            u.uInnerNormalScale.value = innerNormScale;
          }
        }
        mat.wireframe = false;
        mat.side = doubleSide ? THREE.DoubleSide : THREE.FrontSide;
        mat.needsUpdate = true;
      }
    }
    const wire = wireOverlays.get(mesh.uuid);
    if (wire) wire.visible = wireframe && mesh.visible;
  }
}

function collectMeshes(group: THREE.Group): THREE.Mesh[] {
  const list: THREE.Mesh[] = [];
  group.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      list.push(child);
    }
  });
  return list;
}

function computeVisibleBounds(): THREE.Box3 {
  const box = new THREE.Box3();
  const temp = new THREE.Box3();
  const all = [...topMeshes, ...bottomMeshes];
  for (const mesh of all) {
    if (!mesh.visible) continue;
    mesh.updateMatrixWorld(true);
    if (!mesh.geometry.boundingBox) continue;
    temp.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
    box.union(temp);
  }
  return box;
}

function fitCameraToVisible() {
  const box = computeVisibleBounds();
  if (box.isEmpty()) return;
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 0.2);
  const fovRad = THREE.MathUtils.degToRad(camera.fov);
  const dist = (maxDim / (2 * Math.tan(fovRad / 2))) * 1.45;
  controls.target.copy(center);
  camera.position.copy(center).addScaledVector(cameraDirection, dist);
  controls.update();
}

function applyVisibility(autoFit: boolean) {
  if (!manifest) return;
  const pairMode = pairToggle.checked;

  const topPreset = manifest.topPresets.find((p) => p.id === activeTopId) || null;
  const bottomPreset = manifest.bottomPresets.find((p) => p.id === activeBottomId) || null;

  const showTop = pairMode ? Boolean(topPreset) : activeTab === 'top' && Boolean(topPreset);
  const showBottom = pairMode ? Boolean(bottomPreset) : activeTab === 'bottom' && Boolean(bottomPreset);

  const allTopClothSet = new Set(
    manifest.topPresets.flatMap((p) => p.meshNames).filter((n) => !isTrimMesh(n))
  );
  const allBottomSet = new Set(
    manifest.bottomPresets.flatMap((p) => p.meshNames).filter((n) => !isTrimMesh(n))
  );

  let topVisible = 0;
  let topUvVisible = 0;
  const topSet = new Set(topPreset?.meshNames || []);
  const topHasLongSleeve = Boolean(
    topPreset && topPreset.meshNames.some((n) => /longsleevep2|sleevelongp2/i.test(n))
  );
  const topIsNoHem = Boolean(topPreset && topPreset.id.toLowerCase().includes('nohem'));
  const moveHalfHemToCuff = Boolean(topPreset && !topHasLongSleeve && !topIsNoHem);
  for (const mesh of topMeshes) {
    const vis = showTop && matchesPresetName(mesh.name, topSet);
    mesh.visible = vis;
    const wire = wireOverlays.get(mesh.uuid);
    if (wire) wire.visible = wireframe && vis;
    const isTrim = isTrimMesh(mesh.name);
    const uvVis = !isTrim && (
      showAllUvs
        ? (activeTab === 'top' || pairMode) && matchesPresetName(mesh.name, allTopClothSet)
        : vis
    );
    const uvMesh = topUvMeshes.get(mesh.uuid);
    if (uvMesh) uvMesh.visible = uvVis;
    const cachedHalfHem = halfHemUvCache.get(mesh.uuid);
    if (cachedHalfHem) {
      const useCuff = !showAllUvs && moveHalfHemToCuff;
      const uvAttr = mesh.geometry.getAttribute('uv');
      if (uvAttr instanceof THREE.BufferAttribute) {
        uvAttr.array.set(useCuff ? cachedHalfHem.cuffUv : cachedHalfHem.uv0);
        uvAttr.needsUpdate = true;
      }
      if (uvMesh) {
        uvMesh.position.x = useCuff ? cachedHalfHem.du : 0;
        uvMesh.position.y = useCuff ? cachedHalfHem.dv : 0;
      }
    }
    if (vis) topVisible++;
    if (uvVis) topUvVisible++;
  }

  let bottomVisible = 0;
  let bottomUvVisible = 0;
  const bottomSet = new Set(bottomPreset?.meshNames || []);
  for (const mesh of bottomMeshes) {
    const vis = showBottom && matchesPresetName(mesh.name, bottomSet);
    mesh.visible = vis;
    const wire = wireOverlays.get(mesh.uuid);
    if (wire) wire.visible = wireframe && vis;
    const isTrim = isTrimMesh(mesh.name);
    const uvVis = !isTrim && (
      showAllUvs
        ? (activeTab === 'bottom' || pairMode) && matchesPresetName(mesh.name, allBottomSet)
        : vis
    );
    const uvMesh = bottomUvMeshes.get(mesh.uuid);
    if (uvMesh) uvMesh.visible = uvVis;
    if (vis) bottomVisible++;
    if (uvVis) bottomUvVisible++;
  }

  if (showAllUvs) {
    const countLabel = activeTab === 'top' ? `${topUvVisible} cloth panels` : `${bottomUvVisible} bottom panels`;
    uvBoundsEl.textContent = `Showing all (${countLabel})`;
  } else {
    const countLabel = pairMode
      ? `${topUvVisible + bottomUvVisible} active panels`
      : `${activeTab === 'top' ? topUvVisible : bottomUvVisible} active panels`;
    uvBoundsEl.textContent = `Current set (${countLabel})`;
  }

  const focused = activeTab === 'top' ? topPreset : bottomPreset;
  if (focused) {
    hudTitle.textContent = focused.id;
    hudSub.textContent = pairMode
      ? `Top: ${activeTopId || 'none'} (${topVisible}) · Bottom: ${activeBottomId || 'none'} (${bottomVisible})`
      : `${focused.category} · ${activeTab === 'top' ? topVisible : bottomVisible} visible primitives`;

    meshSummary.textContent = `Matched meshes (${focused.meshNames.length})`;
    meshList.innerHTML = focused.meshNames.map((n) => `<li>${n}</li>`).join('');
  } else {
    hudTitle.textContent = 'Select a preset';
    hudSub.textContent = `${manifest.topPresets.length} top + ${manifest.bottomPresets.length} bottom loaded`;
    meshSummary.textContent = 'Matched meshes (0)';
    meshList.innerHTML = '';
  }

  if (autoFit) {
    fitCameraToVisible();
    fitUvToVisible();
  }
  applyMaterialFlags([...topMeshes, ...bottomMeshes]);
}

function getFilteredPresets(): PresetEntry[] {
  if (!manifest) return [];
  const source = activeTab === 'top' ? manifest.topPresets : manifest.bottomPresets;
  const q = searchInput.value.trim().toLowerCase();
  const filtered = q
    ? source.filter((p) => p.id.toLowerCase().includes(q) || p.category.toLowerCase().includes(q))
    : source;
  return [...filtered].sort((a, b) =>
    a.id.localeCompare(b.id, undefined, { numeric: true, sensitivity: 'base' })
  );
}

function renderPresetList() {
  const list = getFilteredPresets();
  const currentId = activeTab === 'top' ? activeTopId : activeBottomId;
  presetListEl.innerHTML = '';

  for (const preset of list) {
    const btn = document.createElement('button');
    btn.className = preset.id === currentId ? 'preset-item selected' : 'preset-item';
    btn.innerHTML = `<span class="name">${preset.id}</span><span class="meta">${preset.meshNames.length} pcs</span>`;
    btn.addEventListener('click', () => {
      if (activeTab === 'top') activeTopId = preset.id;
      else activeBottomId = preset.id;
      renderPresetList();
      applyVisibility(true);
    });
    presetListEl.appendChild(btn);
  }
}

function stepPreset(delta: number) {
  const list = getFilteredPresets();
  if (list.length === 0) return;
  const currentId = activeTab === 'top' ? activeTopId : activeBottomId;
  const idx = list.findIndex((p) => p.id === currentId);
  const nextIdx = (idx + delta + list.length) % list.length;
  if (activeTab === 'top') activeTopId = list[nextIdx].id;
  else activeBottomId = list[nextIdx].id;
  renderPresetList();
  applyVisibility(true);
  presetListEl.querySelector('.selected')?.scrollIntoView({ block: 'nearest' });
}

function clearModels() {
  for (const grp of [topGroup, bottomGroup]) {
    if (!grp) continue;
    scene.remove(grp);
    grp.traverse((c) => {
      if (c instanceof THREE.Mesh) {
        c.geometry.dispose();
        const mats = Array.isArray(c.material) ? c.material : [c.material];
        mats.forEach((m) => m.dispose());
      }
    });
  }
  for (const map of [topUvMeshes, bottomUvMeshes]) {
    for (const uvMesh of map.values()) {
      uvMeshesRoot.remove(uvMesh);
      uvMesh.geometry.dispose();
      const mats = Array.isArray(uvMesh.material) ? uvMesh.material : [uvMesh.material];
      mats.forEach((m) => m.dispose());
    }
    map.clear();
  }
  for (const wire of wireOverlays.values()) {
    wire.parent?.remove(wire);
    wire.geometry.dispose();
  }
  wireOverlays.clear();
  pickIdToMesh.clear();
  uvMeshToMeta.clear();
  hideTooltip();
  topGroup = null;
  bottomGroup = null;
  topMeshes = [];
  bottomMeshes = [];
}

async function loadAssets(encryptionKey: string) {
  const trimmed = encryptionKey.trim();
  if (!trimmed) {
    setStatus('Please enter your T3D encryption key.', 'err');
    return;
  }

  loadBtn.disabled = true;
  setStatus('Loading manifest & decrypting .t3d v2 assets...');

  try {
    const [manifestRes, zonesRes, aoRes] = await Promise.all([
      fetch(`${MODELS_URL}/garment_presets_manifest.json`),
      fetch(`${MODELS_URL}/uv_zones_manifest.json`),
      fetch(`${MODELS_URL}/ao/ao_manifest.json`),
    ]);
    if (!manifestRes.ok) throw new Error(`Manifest HTTP ${manifestRes.status}`);
    manifest = (await manifestRes.json()) as PresetManifest;
    zonesManifest = zonesRes.ok ? ((await zonesRes.json()) as UVZonesManifest) : null;
    aoManifest = aoRes.ok ? ((await aoRes.json()) as AoManifest) : null;

    const masterRes = await fetch(`${MODELS_URL}/sportswearMaster.t3d`);
    if (!masterRes.ok) throw new Error(`sportswearMaster.t3d HTTP ${masterRes.status}`);
    const masterBuf = await masterRes.arrayBuffer();

    setStatus('Decrypting sportswearMaster.t3d...');
    const mergedGroup = await T3DLoader.parse(masterBuf, { encryptionKey: trimmed, wipeCpuBuffers: false });
    const newTop = new THREE.Group();
    newTop.name = 'T3D_TopGroup';
    const newBottom = new THREE.Group();
    newBottom.name = 'T3D_BottomGroup';
    const bottomNameSet = new Set(manifest.bottomPresets.flatMap((p) => p.meshNames));
    for (const child of [...mergedGroup.children]) {
      const primIdx = child.name.lastIndexOf('_prim');
      const stripped = primIdx > 0 ? child.name.slice(0, primIdx) : child.name;
      const isBottom = bottomNameSet.has(child.name) || bottomNameSet.has(stripped);
      if (isBottom) {
        newBottom.add(child);
      } else {
        newTop.add(child);
      }
    }

    clearModels();
    const MODEL_SCALE = 0.01;
    topGroup = newTop;
    bottomGroup = newBottom;
    topGroup.scale.setScalar(MODEL_SCALE);
    bottomGroup.scale.setScalar(MODEL_SCALE);
    topMeshes = collectMeshes(topGroup);
    bottomMeshes = collectMeshes(bottomGroup);
    // Compute bounds BEFORE first-frame upload wipes CPU buffers so fitCameraToVisible() always frames the garment
    for (const m of [...topMeshes, ...bottomMeshes]) {
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      if (m.material instanceof THREE.MeshStandardMaterial) {
        m.material = m.material.clone();
      }
    }
    for (const wire of wireOverlays.values()) {
    wire.parent?.remove(wire);
    wire.geometry.dispose();
  }
  wireOverlays.clear();
  pickIdToMesh.clear();
    let nextPickId = 1;
    for (const m of topMeshes) pickIdToMesh.set(nextPickId++, { mesh: m, side: 'top' });
    for (const m of bottomMeshes) pickIdToMesh.set(nextPickId++, { mesh: m, side: 'bottom' });
    // Build GPU UV meshes via @trikomi/core/studio BEFORE first frame wipes CPU buffers
    buildUvMeshesFor(topMeshes, topUvMeshes, 'top', zonesManifest?.top || null);
    buildUvMeshesFor(bottomMeshes, bottomUvMeshes, 'bot', zonesManifest?.bottom || null);
    // Pre-build GPU wireframe overlays BEFORE first frame wipes CPU buffers, wiping their CPU arrays on upload too
    for (const m of [...topMeshes, ...bottomMeshes]) {
      const wg = new THREE.WireframeGeometry(m.geometry);
      const posAttr = wg.getAttribute('position');
      if (posAttr instanceof THREE.BufferAttribute && posAttr.array instanceof Float32Array) {
        const arr = posAttr.array;
        posAttr.onUpload(() => {
          arr.fill(0);
        });
      }
      const line = new THREE.LineSegments(wg, wireMat);
      line.name = `${m.name}_wire`;
      line.visible = false;
      line.renderOrder = 2;
      m.add(line);
      wireOverlays.set(m.uuid, line);
    }
    updateUvOverlayForTab();
    applyMaterialFlags([...topMeshes, ...bottomMeshes]);
    scene.add(topGroup);
    scene.add(bottomGroup);

    sessionStorage.setItem(SESSION_KEY_NAME, trimmed);
    tabTopBtn.textContent = `Top (${manifest.topPresets.length})`;
    tabBottomBtn.textContent = `Bottom (${manifest.bottomPresets.length})`;
    activeTopId = manifest.topPresets[0]?.id || null;
    activeBottomId = manifest.bottomPresets[0]?.id || null;
    emptyOverlay.style.display = 'none';

    renderPresetList();
    applyVisibility(true);
    setStatus('Decrypted & CPU buffers wiped on upload.', 'ok');
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    setStatus(msg, 'err');
  } finally {
    loadBtn.disabled = false;
  }
}

loadBtn.addEventListener('click', () => loadAssets(keyInput.value));
keyInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') loadAssets(keyInput.value);
});

tabTopBtn.addEventListener('click', () => {
  activeTab = 'top';
  tabTopBtn.classList.add('active');
  tabBottomBtn.classList.remove('active');
  updateUvOverlayForTab();
  renderPresetList();
  applyVisibility(true);
});

tabBottomBtn.addEventListener('click', () => {
  activeTab = 'bottom';
  tabBottomBtn.classList.add('active');
  tabTopBtn.classList.remove('active');
  updateUvOverlayForTab();
  renderPresetList();
  applyVisibility(true);
});

searchInput.addEventListener('input', renderPresetList);
pairToggle.addEventListener('change', () => applyVisibility(true));
fitBtn.addEventListener('click', fitCameraToVisible);
function setUvMode(all: boolean) {
  showAllUvs = all;
  uvAllBtn.classList.toggle('active', all);
  uvCurrentBtn.classList.toggle('active', !all);
  applyVisibility(false);
  fitUvToVisible();
}
uvAllBtn.addEventListener('click', () => setUvMode(true));
uvCurrentBtn.addEventListener('click', () => setUvMode(false));
uvFitBtn.addEventListener('click', fitUvToVisible);
uvUnitBtn.addEventListener('click', () => {
  frameUvBox(new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 1, 0)));
});
uvToggleBtn.addEventListener('click', () => {
  showUvPane = !showUvPane;
  uvToggleBtn.classList.toggle('active', showUvPane);
  stageEl.classList.toggle('uv-hidden', !showUvPane);
  resize();
  if (showUvPane) fitUvToVisible();
});
prevBtn.addEventListener('click', () => stepPreset(-1));
nextBtn.addEventListener('click', () => stepPreset(1));

wireBtn.addEventListener('click', () => {
  wireframe = !wireframe;
  wireBtn.classList.toggle('active', wireframe);
  applyMaterialFlags([...topMeshes, ...bottomMeshes]);
});

doubleBtn.addEventListener('click', () => {
  doubleSide = !doubleSide;
  doubleBtn.classList.toggle('active', doubleSide);
  applyMaterialFlags([...topMeshes, ...bottomMeshes]);
});

uvCheckerBtn.addEventListener('click', () => {
  showUvChecker = !showUvChecker;
  if (showUvChecker && showBoxGraphic) {
    showBoxGraphic = false;
    boxGraphicBtn.classList.remove('active');
  }
  uvCheckerBtn.classList.toggle('active', showUvChecker);
  applyMaterialFlags([...topMeshes, ...bottomMeshes]);
});

boxGraphicBtn.addEventListener('click', () => {
  showBoxGraphic = !showBoxGraphic;
  if (showBoxGraphic && showUvChecker) {
    showUvChecker = false;
    uvCheckerBtn.classList.remove('active');
  }
  boxGraphicBtn.classList.toggle('active', showBoxGraphic);
  applyMaterialFlags([...topMeshes, ...bottomMeshes]);
});

snap4Btn.addEventListener('click', async () => {
  const presetId = activeTab === 'top' ? activeTopId : activeBottomId;
  if (!presetId) return;
  const dirs: Array<[string, THREE.Vector3]> = [
    ['front', new THREE.Vector3(0, 0.12, 1).normalize()],
    ['back', new THREE.Vector3(0, 0.12, -1).normalize()],
    ['left', new THREE.Vector3(-1, 0.12, 0).normalize()],
    ['right', new THREE.Vector3(1, 0.12, 0).normalize()],
  ];
  const prevDir = cameraDirection.clone();
  let saved = 0;
  for (const [view, dir] of dirs) {
    cameraDirection.copy(dir);
    fitCameraToVisible();
    renderer.render(scene, camera);
    const dataUrl = renderer.domElement.toDataURL('image/png');
    try {
      const res = await fetch(`http://127.0.0.1:4199/save?id=${encodeURIComponent(`${presetId}_${view}`)}`, {
        method: 'POST',
        body: dataUrl,
      });
      if (res.ok) saved++;
    } catch {
      // Receiver unavailable
    }
  }
  cameraDirection.copy(prevDir);
  fitCameraToVisible();
  setStatus(saved === 4 ? `Sent 4 snaps for ${presetId}` : `Saved ${saved}/4 snaps (check receiver on :4199)`, saved === 4 ? 'ok' : 'err');
});

aoBtn.addEventListener('click', () => {
  showAo = !showAo;
  aoBtn.classList.toggle('active', showAo);
  applyMaterialFlags([...topMeshes, ...bottomMeshes]);
});

innerWhiteBtn.addEventListener('click', () => {
  innerWhiteEnabled = !innerWhiteEnabled;
  innerWhiteBtn.classList.toggle('active', innerWhiteEnabled);
  applyMaterialFlags([...topMeshes, ...bottomMeshes]);
});

fabricSelect.addEventListener('change', () => {
  selectedFabric = fabricSelect.value;
  applyMaterialFlags([...topMeshes, ...bottomMeshes]);
});

document.querySelectorAll<HTMLButtonElement>('button[data-cam]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const view = btn.dataset.cam;
    if (view === 'front') cameraDirection.set(0, 0.12, 1).normalize();
    else if (view === 'back') cameraDirection.set(0, 0.12, -1).normalize();
    else if (view === 'side') cameraDirection.set(1, 0.12, 0).normalize();
    fitCameraToVisible();
  });
});

window.addEventListener('keydown', (e) => {
  if (document.activeElement === keyInput || document.activeElement === searchInput) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') stepPreset(1);
  if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') stepPreset(-1);
});

// Auto-fill from URL ?key=... or sessionStorage (never hardcoded in source)
const params = new URLSearchParams(window.location.search);
const initialKey = params.get('key') || sessionStorage.getItem(SESSION_KEY_NAME) || '';
if (initialKey) {
  keyInput.value = initialKey;
  loadAssets(initialKey);
}
