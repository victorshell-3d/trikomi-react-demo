import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  DiamondTSLMaterial,
  JewelryBuilder,
  SecureWasmSdk,
  THREE,
} from '@trikomi/core';
import type { JewelryBuildResult } from '@trikomi/core';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js';
import {
  GEMS,
  METALS,
  PEARL_TONES,
  type GemId,
  type MetalId,
  type PearlId,
  type PieceGemTypes,
  type ProceduralPiece,
} from '../catalog';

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

export interface AtelierViewportHandle {
  captureSnapshot: (filename: string) => boolean;
}

export interface AtelierViewportProps {
  piece: ProceduralPiece;
  metalId: MetalId;
  gemId: GemId;
  diamondId: GemId;
  pearlId: PearlId;
  polish: number;
  fire: number;
  light: number;
  wireframe: boolean;
  onReady?: () => void;
  onGemTypesChange?: (types: PieceGemTypes) => void;
}

interface CachedPiece {
  result: JewelryBuildResult;
  whiteMats: DiamondMaterialInstance[];
  coloredMats: DiamondMaterialInstance[];
  hasPearl: boolean;
  coloredLabel: string;
  targetCenter: THREE.Vector3;
  boxSize: THREE.Vector3;
  baseDist: number;
}

function computeFrameDistance(
  camera: THREE.PerspectiveCamera,
  boxSize: THREE.Vector3,
  baseDist: number,
): number {
  const fovRad = THREE.MathUtils.degToRad(camera.fov || 32);
  const aspect = camera.aspect > 0 ? camera.aspect : 1;
  const tanHalfV = Math.tan(fovRad / 2);
  const tanHalfH = tanHalfV * aspect;
  const distV = boxSize.y / (2 * tanHalfV);
  const distH = Math.max(boxSize.x, boxSize.z) / (2 * tanHalfH);
  const fitDist = Math.max(distV, distH);
  // Generous margin on portrait phones so the piece stays clear of top/bottom controls
  const pad = aspect < 0.85 ? 1.55 : 1.35;
  return Math.max(baseDist, fitDist * pad) + Math.max(boxSize.x, boxSize.z) * 0.25;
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

const nextTwoFrames = (): Promise<void> =>
  new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });

export const AtelierViewport = forwardRef<AtelierViewportHandle, AtelierViewportProps>(
  function AtelierViewport(
    { piece, metalId, gemId, diamondId, pearlId, polish, fire, light, wireframe, onReady, onGemTypesChange },
    ref,
  ) {
    const mountRef = useRef<HTMLDivElement>(null);
    const internalsRef = useRef<ViewportInternals | null>(null);
    const buildTokenRef = useRef<number>(0);
    const [isBuilding, setIsBuilding] = useState(false);
    const latestPropsRef = useRef({ piece, metalId, gemId, diamondId, pearlId, polish, fire, light, wireframe });
    latestPropsRef.current = { piece, metalId, gemId, diamondId, pearlId, polish, fire, light, wireframe };
    const onGemTypesChangeRef = useRef(onGemTypesChange);
    onGemTypesChangeRef.current = onGemTypesChange;

    const applyMaterialParams = (state: ViewportInternals): void => {
      const p = latestPropsRef.current;
      const metal = METALS[p.metalId];
      const gem = GEMS[p.gemId];
      const diamond = GEMS[p.diamondId];
      const pearl = PEARL_TONES[p.pearlId];
      const lightFactor = p.light / 100;
      const polishFactor = p.polish / 100;
      const roughness = Math.max(0.03, 0.52 - polishFactor * (0.52 - metal.baseRoughness));
      const fireFactor = p.fire / 100;

      state.goldMat.color.setHex(metal.hex);
      state.goldMat.roughness = roughness;
      state.goldMat.envMapIntensity = 0.75 + lightFactor * 0.95;
      state.pearlMat.color.setHex(pearl.hex);
      state.pearlMat.envMapIntensity = 1.25 + lightFactor * 0.95;
      if (state.goldMat.wireframe !== p.wireframe) {
        state.goldMat.wireframe = p.wireframe;
        state.goldMat.needsUpdate = true;
      }

      state.keyLight.intensity = 0.65 + lightFactor * 1.15;
      state.rimLight.intensity = 0.35 + lightFactor * 0.75;
      state.hemiLight.intensity = 0.25 + lightFactor * 0.45;

      for (const m of state.activeWhiteMats) {
        m.color.value.setHex(p.diamondId === 'diamond' ? 0xffffff : diamond.hex);
        m.refractiveIndex.value = diamond.refractiveIndex;
        m.dispersion.value = 0.2 + fireFactor * 2.1;
        m.envIntensity.value = 0.55 + lightFactor * 0.65;
      }
      for (const m of state.activeColoredMats) {
        m.color.value.setHex(gem.hex);
        m.refractiveIndex.value = gem.refractiveIndex;
        m.dispersion.value = 0.1 + fireFactor * 1.1;
        m.envIntensity.value = 0.6 + lightFactor * 0.75;
      }
      state.baseColoredGemMat.color.value.setHex(gem.hex);
    };

    const applyCachedPiece = (state: ViewportInternals, pieceId: string, cached: CachedPiece): void => {
      if (state.activeResult && state.activeResult !== cached.result) {
        state.scene.remove(state.activeResult.root);
      }
      if (cached.result.root.parent !== state.scene) {
        state.scene.add(cached.result.root);
      }
      state.activeResult = cached.result;
      state.activeWhiteMats = cached.whiteMats;
      state.activeColoredMats = cached.coloredMats;
      state.activePieceId = pieceId;

      const framedDist = computeFrameDistance(state.camera, cached.boxSize, cached.baseDist);
      state.camera.position.set(
        cached.targetCenter.x,
        cached.targetCenter.y,
        cached.targetCenter.z + framedDist,
      );
      state.controls.target.copy(cached.targetCenter);
      state.controls.update();

      applyMaterialParams(state);

      onGemTypesChangeRef.current?.({
        hasDiamond: cached.whiteMats.length > 0,
        hasColored: cached.coloredMats.length > 0,
        coloredLabel: cached.coloredLabel || 'Gemstone',
        hasPearl: cached.hasPearl,
      });
    };

    const loadPieceIntoScene = async (
      state: ViewportInternals,
      targetPiece: ProceduralPiece,
      skipYield = false,
    ): Promise<void> => {
      const token = ++buildTokenRef.current;
      const existing = state.pieceCache.get(targetPiece.id);
      if (existing) {
        applyCachedPiece(state, targetPiece.id, existing);
        setIsBuilding(false);
        return;
      }

      if (!skipYield) {
        setIsBuilding(true);
        await nextTwoFrames();
        if (buildTokenRef.current !== token || internalsRef.current !== state) return;
      }

      const builder = new JewelryBuilder({
        gold: state.goldMat,
        diamond: state.baseDiamondMat,
        coloredGem: state.baseColoredGemMat,
      });
      targetPiece.build(builder);
      const result = builder.build();

      const gem = GEMS[latestPropsRef.current.gemId];
      const byKey = new Map<string, DiamondMaterialInstance>();
      const whiteMats: DiamondMaterialInstance[] = [];
      const coloredMats: DiamondMaterialInstance[] = [];
      let hasPearl = false;
      let coloredLabel = '';
      result.root.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        if (obj.name === 'Pearl') {
          obj.material = state.pearlMat;
          hasPearl = true;
          return;
        }
        const isWhite = obj.material === state.baseDiamondMat;
        const isColored = obj.material === state.baseColoredGemMat;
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
            state.secureSdk,
            state.diamondEnvTex,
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

      // Auto-frame oversized pieces using their rotated Box3 bounds and viewport aspect
      result.root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(result.root);
      const targetCenter = new THREE.Vector3(0, 0, 0);
      const boxSize = new THREE.Vector3(10, 10, 10);
      if (!box.isEmpty()) {
        box.getSize(boxSize);
        box.getCenter(targetCenter);
      }

      const cached: CachedPiece = {
        result,
        whiteMats,
        coloredMats,
        hasPearl,
        coloredLabel,
        targetCenter,
        boxSize,
        baseDist: dist,
      };
      state.pieceCache.set(targetPiece.id, cached);

      if (buildTokenRef.current !== token || internalsRef.current !== state) return;
      applyCachedPiece(state, targetPiece.id, cached);
      setIsBuilding(false);
    };

    useImperativeHandle(ref, () => ({
      captureSnapshot: (filename: string): boolean => {
        const state = internalsRef.current;
        if (!state) return false;
        state.renderer.render(state.scene, state.camera);
        const url = state.renderer.domElement.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        return true;
      },
    }));

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;
      let disposed = false;

      const init = async (): Promise<(() => void) | undefined> => {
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
          exrLoader.loadAsync(`${import.meta.env.BASE_URL}environments/diamond_env.exr`).catch(() => null),
          texLoader.loadAsync(`${import.meta.env.BASE_URL}environments/afc401b1-755d-4c92-a16c-29fc8a318432.webp`).catch(() => null),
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
          color: METALS[latestPropsRef.current.metalId].hex,
          metalness: 1,
          roughness: METALS[latestPropsRef.current.metalId].baseRoughness,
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
          GEMS[latestPropsRef.current.gemId].hex,
          { refractiveIndex: 1.77, dispersion: 0.45, envIntensity: 1.15 },
        );

        const state: ViewportInternals = {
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
        internalsRef.current = state;

        await loadPieceIntoScene(state, latestPropsRef.current.piece, true);

        renderer.setAnimationLoop(() => {
          controls.update();
          renderer.render(scene, camera);
        });

        const handleResize = (): void => {
          if (!container) return;
          camera.aspect = container.clientWidth / Math.max(1, container.clientHeight);
          camera.updateProjectionMatrix();
          renderer.setSize(container.clientWidth, container.clientHeight);
        };
        window.addEventListener('resize', handleResize);
        onReady?.();

        return () => {
          window.removeEventListener('resize', handleResize);
        };
      };

      let removeResize: (() => void) | undefined;
      void init().then((cleanup) => {
        removeResize = cleanup;
      });

      return () => {
        disposed = true;
        buildTokenRef.current += 1;
        removeResize?.();
        const state = internalsRef.current;
        if (state) {
          state.renderer.setAnimationLoop(null);
          state.pieceCache.forEach((cached) => {
            if (cached.result.root.parent === state.scene) {
              state.scene.remove(cached.result.root);
            }
            cached.result.dispose();
            for (const m of cached.whiteMats) m.dispose();
            for (const m of cached.coloredMats) m.dispose();
          });
          state.pieceCache.clear();
          state.activeResult = null;
          state.activeWhiteMats = [];
          state.activeColoredMats = [];
          state.baseDiamondMat.dispose();
          state.baseColoredGemMat.dispose();
          state.goldMat.dispose();
          state.pearlMat.dispose();
          state.diamondEnvTex?.dispose();
          state.pearlEnvTex?.dispose();
          state.studioEnvTex.dispose();
          state.scene.environment = null;
          state.controls.dispose();
          state.renderer.dispose();
          if (state.renderer.domElement.parentNode === container) {
            container.removeChild(state.renderer.domElement);
          }
          internalsRef.current = null;
        }
      };
    }, []);

    useEffect(() => {
      const state = internalsRef.current;
      if (!state) return;
      if (state.activePieceId !== piece.id) {
        void loadPieceIntoScene(state, piece);
      }
    }, [piece]);

    useEffect(() => {
      const state = internalsRef.current;
      if (!state) return;
      applyMaterialParams(state);
    }, [metalId, gemId, diamondId, pearlId, polish, fire, light, wireframe]);

    return (
      <div id="three-viewport-mount" ref={mountRef}>
        {isBuilding && (
          <div
            role="status"
            aria-live="polite"
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none',
              zIndex: 20,
            }}
          >
            <div
              style={{
                padding: '8px 14px',
                borderRadius: '999px',
                background: 'rgba(15, 23, 42, 0.72)',
                color: '#f8fafc',
                fontSize: '12px',
                fontWeight: 500,
                letterSpacing: '0.04em',
                backdropFilter: 'blur(8px)',
                boxShadow: '0 8px 24px rgba(0,0,0,0.22)',
              }}
            >
              Building piece…
            </div>
          </div>
        )}
      </div>
    );
  },
);
