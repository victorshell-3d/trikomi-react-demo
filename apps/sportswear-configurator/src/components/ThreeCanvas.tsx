import * as THREE from 'three/webgpu';
import { onMount, Show, watch } from '@trikomi/core/ui';
import {
  ThreeViewer,
  EnvironmentPlugin,
  OrbitControlsPlugin,
  ExportPlugin,
  viewerStore,
} from '@trikomi/core';
import { SportswearPlugin, type T3DFabricMode } from '@trikomi/core/sportswear';
import { configStore } from '../store/ConfiguratorStore';
import { getPatternSvgForCategory } from '../catalog/garmentCatalog';
import { getLogoPlacements } from '../catalog/logoPlacements';
import { ALL_PRESET_CYCLE, ENV_MAP_OPTIONS, resolveTopPresetId, type AoManifest, type PresetManifest } from '../catalog/garmentPresets';
import { createThreeCanvasStore } from './ThreeCanvas.store';

const canvasUiStore = createThreeCanvasStore();

const BASE_URL =
  (typeof window !== 'undefined' &&
    (window as { trikomi_config?: { baseUrl?: string } }).trikomi_config?.baseUrl) ||
  import.meta.env.BASE_URL ||
  '/';
const MODELS_URL = `${BASE_URL}models`;
const OVERLAYS_STORAGE_KEY = 'trikomi_sportswear_overlays_v1';
const lover = 'moni9391!';

interface SavedOverlayState {
  logos: Array<{
    id: string;
    src: string;
    x: number;
    y: number;
    width: number;
    height: number;
    rotation: number;
    isText?: boolean;
    role?: 'playerName' | 'playerNumber' | 'custom';
    text?: string;
    fontFamily?: string;
    textColor?: string;
    strokeColor?: string;
    strokeWidth?: number;
    outlineOffset?: number;
    outlineGap?: number;
  }>;
}

function loadSavedOverlays(): SavedOverlayState | null {
  try {
    const raw = window.localStorage.getItem(OVERLAYS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedOverlayState>;
    if (!Array.isArray(parsed.logos)) return null;
    return { logos: parsed.logos };
  } catch {
    return null;
  }
}

export const ThreeCanvas = () => {
  let container: HTMLDivElement | null = null;
  let envPlugin: EnvironmentPlugin | null = null;
  const envTexCache = new Map<string, THREE.Texture>();
  let envLoadedOnce = false;
  let manifests: { manifest: PresetManifest; aoManifest: AoManifest | null } | null = null;
  let prevSide: 'top' | 'bottom' | null = null;

  const getPlugin = () => viewerStore.viewer?.getPlugin(SportswearPlugin) ?? null;

  const unlockAndLoad = async (secret: string) => {
    const trimmed = secret.trim();
    const plugin = getPlugin();
    if (!trimmed || !plugin) return;

    canvasUiStore.setUnlockBusy(true);
    canvasUiStore.setUnlockError('');
    try {
      const [manifestRes, aoRes] = await Promise.all([
        fetch(`${MODELS_URL}/garment_presets_manifest.json`),
        fetch(`${MODELS_URL}/ao/ao_manifest.json`),
      ]);
      if (!manifestRes.ok) throw new Error(`Manifest HTTP ${manifestRes.status}`);
      const manifest = (await manifestRes.json()) as PresetManifest;
      const aoManifest = aoRes.ok ? ((await aoRes.json()) as AoManifest) : null;
      manifests = { manifest, aoManifest };

      const initialSvg = getPatternSvgForCategory(
        configStore.selectedPatternId,
        configStore.garmentCategory
      );

      await plugin.loadT3DPresets({
        topUrl: `${MODELS_URL}/master6.t3d`,
        bottomUrl: `${MODELS_URL}/bottomWearMaster.t3d`,
        encryptionKey: trimmed,
        fabricsBaseUrl: `${MODELS_URL}/fabrics`,
        trimsBaseUrl: `${MODELS_URL}/trims`,
        aoBaseUrl: `${MODELS_URL}/ao`,
        svg: initialSvg,
      });

      const saved = loadSavedOverlays();
      if (saved) {
        plugin.logos.splice(0, plugin.logos.length, ...saved.logos);
      } else if (
        configStore.garmentCategory === 'top' &&
        !plugin.logos.some((l) => l.isText && l.role === 'playerNumber')
      ) {
        plugin.applyRosterPlayer('', '09');
      }

      canvasUiStore.setUnlocked(true);
    } catch (err) {
      canvasUiStore.setUnlockError(err instanceof Error ? err.message : 'Failed to decrypt .t3d garments');
      canvasUiStore.setUnlocked(false);
    } finally {
      canvasUiStore.setUnlockBusy(false);
    }
  };

  onMount(() => {
    if (!container) return;
    viewerStore.backgroundColor = 'transparent';

    const viewer = new ThreeViewer(container, viewerStore, {
      onAuthorized: () => {
        const ep = new EnvironmentPlugin(false);
        ep.backgroundColor = 'transparent';
        envPlugin = ep;
        viewer.addPlugin(ep);
        const opt = ENV_MAP_OPTIONS.find((e) => e.id === configStore.envMapId) ?? ENV_MAP_OPTIONS[0];
        new THREE.TextureLoader().load(`${BASE_URL}environments/${opt.file}`, (tex) => {
          tex.mapping = THREE.EquirectangularReflectionMapping;
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.needsUpdate = true;
          envTexCache.set(opt.id, tex);
          if (envPlugin === ep) {
            envLoadedOnce = true;
            ep.changeMap(tex, configStore.showEnvMap, true);
          }
        });
      },
    });

    viewer.addPlugin(new OrbitControlsPlugin());
    viewer.addPlugin(new ExportPlugin());

    const sportswear = new SportswearPlugin({
      textureBasePath: `${BASE_URL}textures/`,
      materialName: 'main',
    });
    viewer.addPlugin(sportswear);

    viewer.camera.position.set(0, 1, 3);
    viewer.directionalLight.position.set(2, 5, 3);
    viewer.directionalLight.intensity = 1.1;

    viewerStore.viewer = viewer;
    void unlockAndLoad(lover);

    return () => {
      envPlugin = null;
      envLoadedOnce = false;
      envTexCache.forEach((tex) => tex.dispose());
      envTexCache.clear();
      viewerStore.viewer = null;
      viewer.dispose();
    };
  });

  // Environment sync
  watch(
    () => [configStore.envMapId, configStore.showEnvMap] as const,
    ([envMapId, showEnvMap]) => {
      const ep = envPlugin;
      if (!ep) return;
      ep.useEnvAsBackground = showEnvMap;
      const opt = ENV_MAP_OPTIONS.find((e) => e.id === envMapId) ?? ENV_MAP_OPTIONS[0];
      const applyTex = (tex: THREE.Texture) => {
        if (envPlugin !== ep) return;
        if (!envLoadedOnce) {
          envLoadedOnce = true;
          ep.changeMap(tex, showEnvMap, true);
        } else {
          ep.transitionMap(tex, 600);
          ep.useEnvAsBackground = showEnvMap;
        }
      };
      const cached = envTexCache.get(opt.id);
      if (cached) { applyTex(cached); return; }
      let cancelled = false;
      new THREE.TextureLoader().load(`${BASE_URL}environments/${opt.file}`, (tex) => {
        tex.mapping = THREE.EquirectangularReflectionMapping;
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        envTexCache.set(opt.id, tex);
        if (!cancelled) applyTex(tex);
      });
      return () => { cancelled = true; };
    }
  );

  // Active preset visibility & AO sync
  watch(
    () => [canvasUiStore.unlocked, configStore.garmentCategory, configStore.activePresetId, configStore.selectedPatternId] as const,
    ([unlocked, side, presetId, selectedPatternId]) => {
      const plugin = getPlugin();
      if (!unlocked || !plugin || !manifests) return;
      const list = side === 'top' ? manifests.manifest.topPresets : manifests.manifest.bottomPresets;
      const preset = list.find((p) => p.id === presetId) ?? list[0];
      if (!preset) return;
      const aoFile = manifests.aoManifest?.[side]?.[preset.id];
      plugin.setActiveT3DPreset({ side, presetId: preset.id, meshNames: preset.meshNames, aoFile });
      if (prevSide !== null && prevSide !== side && selectedPatternId !== 'custom') {
        void plugin.setPattern(getPatternSvgForCategory(selectedPatternId, side), true);
      }
      prevSide = side;
      const showLogoGuides = new URLSearchParams(window.location.search).get('logos') === 'true';
      plugin.setT3DDebugPlacementGuides(
        showLogoGuides ? getLogoPlacements(configStore.garmentCategory, configStore.topConfig, configStore.bottomStyle) : []
      );
    }
  );

  // QA shortcut (?logos=true arrow cycling)
  watch(
    () => canvasUiStore.unlocked,
    (unlocked) => {
      if (!unlocked) return;
      if (new URLSearchParams(window.location.search).get('logos') !== 'true') return;
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        const t = e.target;
        if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement) return;
        e.preventDefault();
        const curId = configStore.garmentCategory === 'top' ? resolveTopPresetId(configStore.topConfig) : configStore.bottomStyle;
        const curIdx = ALL_PRESET_CYCLE.findIndex((p) => p.category === configStore.garmentCategory && p.id === curId);
        const nextIdx = curIdx === -1 ? 0 : (curIdx + (e.key === 'ArrowRight' ? 1 : -1) + ALL_PRESET_CYCLE.length) % ALL_PRESET_CYCLE.length;
        const next = ALL_PRESET_CYCLE[nextIdx];
        if (next.category === 'top') { configStore.setGarmentCategory('top'); configStore.updateTopConfig(next.top); }
        else { configStore.setGarmentCategory('bottom'); configStore.setBottomStyle(next.id); }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }
  );

  // Overlay Undo/Redo + localStorage persistence (debounced)
  let overlayLastJson = '';
  let overlayLastSnapshot: SavedOverlayState['logos'] = [];
  let restoringOverlay = false;

  watch(
    () => canvasUiStore.unlocked,
    (unlocked) => {
      const plugin = getPlugin();
      if (!unlocked || !plugin) return;
      const serialize = () => plugin.logos.map((l) => ({
        id: l.id, src: l.src, x: l.x, y: l.y, width: l.width, height: l.height,
        rotation: l.rotation, isText: l.isText, role: l.role, text: l.text,
        fontFamily: l.fontFamily, textColor: l.textColor, strokeColor: l.strokeColor,
        strokeWidth: l.strokeWidth, outlineOffset: l.outlineOffset, outlineGap: l.outlineGap,
      }));
      overlayLastSnapshot = serialize();
      overlayLastJson = JSON.stringify({ logos: overlayLastSnapshot });
      configStore.registerOverlayBridge({
        get: serialize,
        set: (items) => {
          restoringOverlay = true;
          plugin.logos.splice(0, plugin.logos.length, ...items.map((it) => ({ ...it })));
          overlayLastSnapshot = items.map((it) => ({ ...it }));
          overlayLastJson = JSON.stringify({ logos: overlayLastSnapshot });
          try { window.localStorage.setItem(OVERLAYS_STORAGE_KEY, overlayLastJson); } catch { /* noop */ }
          restoringOverlay = false;
        },
      });
      return () => configStore.registerOverlayBridge(null);
    }
  );

  watch(
    () => {
      const plugin = getPlugin();
      if (!canvasUiStore.unlocked || !plugin) return '';
      return JSON.stringify({
        logos: plugin.logos.map((l) => ({
          id: l.id, src: l.src, x: l.x, y: l.y, width: l.width, height: l.height,
          rotation: l.rotation, isText: l.isText, role: l.role, text: l.text,
          fontFamily: l.fontFamily, textColor: l.textColor, strokeColor: l.strokeColor,
          strokeWidth: l.strokeWidth, outlineOffset: l.outlineOffset, outlineGap: l.outlineGap,
        })),
      });
    },
    (serialized) => {
      if (!serialized || restoringOverlay) return;
      const timer = window.setTimeout(() => {
        if (restoringOverlay) return;
        if (serialized !== overlayLastJson) {
          configStore.recordExternalChange(overlayLastSnapshot);
          overlayLastJson = serialized;
          overlayLastSnapshot = (JSON.parse(serialized) as SavedOverlayState).logos;
        }
        try { window.localStorage.setItem(OVERLAYS_STORAGE_KEY, serialized); } catch { /* noop */ }
      }, 250);
      return () => window.clearTimeout(timer);
    }
  );

  watch(() => [canvasUiStore.unlocked, configStore.fabricMode] as const, ([u, mode]) => {
    if (u) getPlugin()?.setT3DFabricMode(mode as T3DFabricMode);
  });
  watch(() => [canvasUiStore.unlocked, configStore.showAo] as const, ([u, val]) => {
    if (u) getPlugin()?.setT3DShowAo(val);
  });
  watch(() => [canvasUiStore.unlocked, configStore.innerWhite] as const, ([u, val]) => {
    if (u) getPlugin()?.setT3DInnerWhite(val);
  });
  watch(() => [canvasUiStore.unlocked, configStore.showStitches] as const, ([u, val]) => {
    if (u) getPlugin()?.setT3DShowStitches(val);
  });

  const isLoading = () => canvasUiStore.unlockBusy || (getPlugin()?.isLoading ?? false);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div ref={(el) => { container = el; }} style={{ width: '100%', height: '100%' }} />

      <Show when={() => Boolean(canvasUiStore.unlockError)}>
        <div
          style={{
            position: 'absolute',
            inset: '0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(15, 23, 42, 0.42)',
            color: '#fecaca',
            fontSize: '13px',
            fontWeight: '600',
            zIndex: '20',
          }}
        >
          {() => canvasUiStore.unlockError}
        </div>
      </Show>

      <Show when={() => isLoading() && canvasUiStore.unlocked}>
        <div class="canvas-loading-pill" role="status" aria-live="polite">
          <span class="loading-spinner-dot" />
          <span>Updating Garment…</span>
        </div>
      </Show>
    </div>
  );
};
