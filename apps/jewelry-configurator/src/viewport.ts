import { reaction } from 'mobx';
import {
  DiamondTSLMaterial,
  JewelryBuilder,
  SecureWasmSdk,
  THREE,
} from '@trikomi/core';
import type { JewelryBuildResult } from '@trikomi/core';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js';
import { GEMS, METALS, PEARL_TONES, type ProceduralPiece } from './catalog';
import type { JewelryStore } from './store';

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

interface CachedPiece {
  result: JewelryBuildResult;
  whiteMats: DiamondMaterialInstance[];
  coloredMats: DiamondMaterialInstance[];
  hasPearl: boolean;
  coloredLabel: string;
  targetCenter: THREE.Vector3;
  targetDist: number;
}

interface ViewportInternals {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGPURenderer;
  controls: OrbitControls;
  secureSdk: SecureWasmSdk;
  diamondEnvTex: THREE.Texture | null;
  pearlEnvTex: THREE.Texture | null;
  studioEnvTex: THREE.CanvasTexture;
  goldMat: THREE.MeshStandardMaterial;
  pearlMat: THREE.MeshPhysicalMaterial;
  keyLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  baseDiamondMat: DiamondMaterialInstance;
  baseColoredGemMat: DiamondMaterialInstance;
  pieceCache: Map<string, CachedPiece>;
  activeResult: JewelryBuildResult | null;
  activeWhiteMats: DiamondMaterialInstance[];
  activeColoredMats: DiamondMaterialInstance[];
  activePieceId: string | null;
}

export interface AtelierViewportController {
  captureSnapshot: (filename: string) => boolean;
  dispose: () => void;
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
  if ('trikomi_config' in window && typeof window.trikomi_config === 'object' && window.trikomi_config !== null) {
    return window.trikomi_config as TrikomiWindowConfig;
  }
  return undefined;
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

const nextTwoFrames = (): Promise<void> =>
  new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });

export function createAtelierViewport(
  container: HTMLElement,
  store: JewelryStore,
): AtelierViewportController {
  let disposed = false;
  let buildToken = 0;
  let internals: ViewportInternals | null = null;
  let removeResize: (() => void) | undefined;
  const disposers: Array<() => void> = [];

  const applyMaterialParams = (vp: ViewportInternals): void => {
    const s = store.state;
    const metal = METALS[s.metal];
    const gem = GEMS[s.gem];
    const diamond = GEMS[s.diamond];
    const pearl = PEARL_TONES[s.pearl];
    const lightFactor = s.light / 100;
    const polishFactor = s.polish / 100;
    const roughness = Math.max(0.03, 0.52 - polishFactor * (0.52 - metal.baseRoughness));
    const fireFactor = s.fire / 100;

    vp.goldMat.color.setHex(metal.hex);
    vp.goldMat.roughness = roughness;
    vp.goldMat.envMapIntensity = 0.75 + lightFactor * 0.95;
    vp.pearlMat.color.setHex(pearl.hex);
    vp.pearlMat.envMapIntensity = 1.25 + lightFactor * 0.95;
    if (vp.goldMat.wireframe !== store.wireframe) {
      vp.goldMat.wireframe = store.wireframe;
      vp.goldMat.needsUpdate = true;
    }

    vp.keyLight.intensity = 0.65 + lightFactor * 1.15;
    vp.rimLight.intensity = 0.35 + lightFactor * 0.75;
    vp.hemiLight.intensity = 0.25 + lightFactor * 0.45;

    for (const m of vp.activeWhiteMats) {
      m.color.value.setHex(s.diamond === 'diamond' ? 0xffffff : diamond.hex);
      m.refractiveIndex.value = diamond.refractiveIndex;
      m.dispersion.value = 0.2 + fireFactor * 2.1;
      m.envIntensity.value = 0.55 + lightFactor * 0.65;
    }
    for (const m of vp.activeColoredMats) {
      m.color.value.setHex(gem.hex);
      m.refractiveIndex.value = gem.refractiveIndex;
      m.dispersion.value = 0.1 + fireFactor * 1.1;
      m.envIntensity.value = 0.6 + lightFactor * 0.75;
    }
    vp.baseColoredGemMat.color.value.setHex(gem.hex);
  };

  const applyCachedPiece = (vp: ViewportInternals, pieceId: string, cached: CachedPiece): void => {
    if (vp.activeResult && vp.activeResult !== cached.result) {
      vp.scene.remove(vp.activeResult.root);
    }
    if (cached.result.root.parent !== vp.scene) {
      vp.scene.add(cached.result.root);
    }
    vp.activeResult = cached.result;
    vp.activeWhiteMats = cached.whiteMats;
    vp.activeColoredMats = cached.coloredMats;
    vp.activePieceId = pieceId;

    vp.camera.position.set(
      cached.targetCenter.x,
      cached.targetCenter.y,
      cached.targetCenter.z + cached.targetDist,
    );
    vp.controls.target.copy(cached.targetCenter);
    vp.controls.update();

    applyMaterialParams(vp);

    store.setGemTypes({
      hasDiamond: cached.whiteMats.length > 0,
      hasColored: cached.coloredMats.length > 0,
      coloredLabel: cached.coloredLabel || 'Gemstone',
      hasPearl: cached.hasPearl,
    });
  };

  const loadPieceIntoScene = async (
    vp: ViewportInternals,
    targetPiece: ProceduralPiece,
    skipYield = false,
  ): Promise<void> => {
    const token = ++buildToken;
    const existing = vp.pieceCache.get(targetPiece.id);
    if (existing) {
      applyCachedPiece(vp, targetPiece.id, existing);
      store.setBuilding(false);
      return;
    }

    if (!skipYield) {
      store.setBuilding(true);
      await nextTwoFrames();
      if (buildToken !== token || internals !== vp) return;
    }

    const builder = new JewelryBuilder({
      gold: vp.goldMat,
      diamond: vp.baseDiamondMat,
      coloredGem: vp.baseColoredGemMat,
    });
    targetPiece.build(builder);
    const result = builder.build();

    const gem = GEMS[store.state.gem];
    const byKey = new Map<string, DiamondMaterialInstance>();
    const whiteMats: DiamondMaterialInstance[] = [];
    const coloredMats: DiamondMaterialInstance[] = [];
    let hasPearl = false;
    let coloredLabel = '';
    result.root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (obj.name === 'Pearl') {
        obj.material = vp.pearlMat;
        hasPearl = true;
        return;
      }
      const isWhite = obj.material === vp.baseDiamondMat;
      const isColored = obj.material === vp.baseColoredGemMat;
      if (!isWhite && !isColored) return;
      if (isColored && !coloredLabel && obj.name) {
        coloredLabel = obj.name;
      }

      const geo = obj.geometry;
      const key = `${isColored ? 'c' : 'w'}:${geo.uuid}`;
      let mat = byKey.get(key);
      if (!mat) {
        if (!geo.boundingSphere) geo.computeBoundingSphere();
        const bs = geo.boundingSphere;
        mat = createDiamondMaterial(
          vp.secureSdk,
          vp.diamondEnvTex,
          isColored ? gem.hex : 0xffffff,
          isColored
            ? { refractiveIndex: gem.refractiveIndex, dispersion: 0.45, envIntensity: 1.15 }
            : { refractiveIndex: 2.417, dispersion: 1.5, envIntensity: 1.0 },
        );
        if (bs) {
          mat.radius.value = Math.max(0.001, bs.radius);
          mat.localCenterOffset.value.copy(bs.center);
        }
        byKey.set(key, mat);
        if (isColored) coloredMats.push(mat);
        else whiteMats.push(mat);
      }
      obj.material = mat;
    });

    const [rx, ry, rz, dist] = targetPiece.design.camera;
    result.root.rotation.set(rx, ry, rz);

    result.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(result.root);
    const targetCenter = new THREE.Vector3(0, 0, 0);
    let targetDist = dist;
    if (!box.isEmpty()) {
      const size = box.getSize(new THREE.Vector3());
      box.getCenter(targetCenter);
      const vFov = THREE.MathUtils.degToRad(vp.camera.fov);
      const hFov = 2 * Math.atan(Math.tan(vFov / 2) * Math.max(0.1, vp.camera.aspect));
      const fitHeight = size.y / 0.58 / (2 * Math.tan(vFov / 2));
      const fitWidth = size.x / 0.62 / (2 * Math.tan(hFov / 2));
      const fittedDist = Math.max(fitHeight, fitWidth) + size.z * 0.5;
      targetDist = Math.max(dist, fittedDist);
    }

    const cached: CachedPiece = {
      result,
      whiteMats,
      coloredMats,
      hasPearl,
      coloredLabel,
      targetCenter,
      targetDist,
    };
    vp.pieceCache.set(targetPiece.id, cached);

    if (buildToken !== token || internals !== vp) return;
    applyCachedPiece(vp, targetPiece.id, cached);
    store.setBuilding(false);
  };

  // Drive the 3D scene directly from MobX reactions (single source of truth for React & Vanilla)
  disposers.push(
    reaction(
      () => store.activePiece,
      (piece) => {
        if (internals && internals.activePieceId !== piece.id) {
          void loadPieceIntoScene(internals, piece);
        }
      },
    ),
  );

  disposers.push(
    reaction(
      () => {
        const s = store.state;
        return [s.metal, s.gem, s.diamond, s.pearl, s.polish, s.fire, s.light, store.wireframe];
      },
      () => {
        if (internals) applyMaterialParams(internals);
      },
    ),
  );

  const init = async (): Promise<void> => {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      32,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      200,
    );
    camera.position.set(0, 0, 23);

    const renderer = new THREE.WebGPURenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);
    await renderer.init();
    if (disposed) {
      renderer.dispose();
      return;
    }

    const secureSdk = new SecureWasmSdk();
    const cfg = getTrikomiConfig();
    await secureSdk.init(cfg?.fallbackJwt ?? '');

    const exrLoader = new EXRLoader();
    const texLoader = new THREE.TextureLoader();
    const [diamondEnvTex, pearlEnvTex] = await Promise.all([
      exrLoader.loadAsync('/environments/diamond_env.exr').catch(() => null),
      texLoader.loadAsync('/environments/afc401b1-755d-4c92-a16c-29fc8a318432.webp').catch(() => null),
    ]);

    const studioEnvTex = createProceduralStudioEnvMap();

    if (disposed) {
      diamondEnvTex?.dispose();
      pearlEnvTex?.dispose();
      studioEnvTex.dispose();
      renderer.dispose();
      return;
    }

    if (diamondEnvTex) {
      diamondEnvTex.mapping = THREE.EquirectangularReflectionMapping;
    }
    if (pearlEnvTex) {
      pearlEnvTex.colorSpace = THREE.SRGBColorSpace;
      pearlEnvTex.mapping = THREE.EquirectangularReflectionMapping;
    }
    scene.environment = studioEnvTex;

    const hemiLight = new THREE.HemisphereLight(0xfff7e6, 0x201d28, 0.6);
    const keyLight = new THREE.DirectionalLight(0xfff2dc, 1.4);
    keyLight.position.set(16, 20, 18);
    const rimLight = new THREE.DirectionalLight(0xc8d8ff, 0.9);
    rimLight.position.set(-18, 12, -16);
    scene.add(hemiLight, keyLight, rimLight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.autoRotate = false;

    const goldMat = new THREE.MeshStandardMaterial({
      color: METALS[store.state.metal].hex,
      metalness: 1,
      roughness: METALS[store.state.metal].baseRoughness,
      envMapIntensity: 1.45,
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

    const baseDiamondMat = createDiamondMaterial(secureSdk, diamondEnvTex, 0xffffff, {
      refractiveIndex: 2.417,
      dispersion: 1.5,
      envIntensity: 1.0,
    });
    const baseColoredGemMat = createDiamondMaterial(
      secureSdk,
      diamondEnvTex,
      GEMS[store.state.gem].hex,
      { refractiveIndex: 1.77, dispersion: 0.45, envIntensity: 1.15 },
    );

    const vp: ViewportInternals = {
      scene,
      camera,
      renderer,
      controls,
      secureSdk,
      diamondEnvTex,
      pearlEnvTex,
      studioEnvTex,
      goldMat,
      pearlMat,
      keyLight,
      rimLight,
      hemiLight,
      baseDiamondMat,
      baseColoredGemMat,
      pieceCache: new Map<string, CachedPiece>(),
      activeResult: null,
      activeWhiteMats: [],
      activeColoredMats: [],
      activePieceId: null,
    };
    internals = vp;

    await loadPieceIntoScene(vp, store.activePiece, true);

    renderer.setAnimationLoop(() => {
      controls.update();
      renderer.render(scene, camera);
    });

    const handleResize = (): void => {
      camera.aspect = container.clientWidth / Math.max(1, container.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', handleResize);
    removeResize = () => window.removeEventListener('resize', handleResize);
    store.setReady(true);
  };

  void init();

  return {
    captureSnapshot: (filename: string): boolean => {
      if (!internals) return false;
      internals.renderer.render(internals.scene, internals.camera);
      const url = internals.renderer.domElement.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      return true;
    },
    dispose: (): void => {
      disposed = true;
      buildToken += 1;
      for (const d of disposers) d();
      removeResize?.();
      const vp = internals;
      if (vp) {
        vp.renderer.setAnimationLoop(null);
        vp.pieceCache.forEach((cached) => {
          if (cached.result.root.parent === vp.scene) {
            vp.scene.remove(cached.result.root);
          }
          cached.result.dispose();
          for (const m of cached.whiteMats) m.dispose();
          for (const m of cached.coloredMats) m.dispose();
        });
        vp.pieceCache.clear();
        vp.activeResult = null;
        vp.activeWhiteMats = [];
        vp.activeColoredMats = [];
        vp.baseDiamondMat.dispose();
        vp.baseColoredGemMat.dispose();
        vp.goldMat.dispose();
        vp.pearlMat.dispose();
        vp.diamondEnvTex?.dispose();
        vp.pearlEnvTex?.dispose();
        vp.studioEnvTex.dispose();
        vp.scene.environment = null;
        vp.controls.dispose();
        vp.renderer.dispose();
        if (vp.renderer.domElement.parentNode === container) {
          container.removeChild(vp.renderer.domElement);
        }
        internals = null;
      }
    },
  };
}
