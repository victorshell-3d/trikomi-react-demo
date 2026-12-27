import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three/webgpu';
import { reaction } from 'mobx';
import { observer } from 'mobx-react-lite';
import {
  ThreeViewer,
  EnvironmentPlugin,
  OrbitControlsPlugin,
  ExportPlugin,
  useViewerStore,
} from '@trikomi/core';
import { SportswearPlugin, type T3DFabricMode } from '@trikomi/core/sportswear';
import { useConfigStore } from '../store/ConfiguratorStore';
import { getPatternSvgForCategory } from '../catalog/garmentCatalog';
import { getLogoPlacements } from '../catalog/logoPlacements';
import { ALL_PRESET_CYCLE, ENV_MAP_OPTIONS, resolveTopPresetId, type AoManifest, type PresetManifest } from '../catalog/garmentPresets';
import { useViewerPlugins } from '../hooks/useViewerPlugins';

const BASE_URL = import.meta.env.BASE_URL || '/';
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

export const ThreeCanvas: React.FC = observer(() => {
  const viewerStore = useViewerStore();
  const configStore = useConfigStore();
  const { sportswearPlugin } = useViewerPlugins();
  const containerRef = useRef<HTMLDivElement>(null);
  const envPluginRef = useRef<EnvironmentPlugin | null>(null);
  const envTexCacheRef = useRef<Map<string, THREE.Texture>>(new Map());
  const envLoadedOnceRef = useRef<boolean>(false);
  const manifestsRef = useRef<{ manifest: PresetManifest; aoManifest: AoManifest | null } | null>(null);

  const [unlocked, setUnlocked] = useState<boolean>(false);
  const [unlockError, setUnlockError] = useState<string>('');
  const [unlockBusy, setUnlockBusy] = useState<boolean>(false);

  const unlockAndLoad = async (secret: string) => {
    const trimmed = secret.trim();
    const plugin = viewerStore.viewer?.getPlugin(SportswearPlugin);
    if (!trimmed || !plugin) return;

    setUnlockBusy(true);
    setUnlockError('');
    try {
      const [manifestRes, aoRes] = await Promise.all([
        fetch(`${MODELS_URL}/garment_presets_manifest.json`),
        fetch(`${MODELS_URL}/ao/ao_manifest.json`),
      ]);
      if (!manifestRes.ok) throw new Error(`Manifest HTTP ${manifestRes.status}`);
      const manifest = (await manifestRes.json()) as PresetManifest;
      const aoManifest = aoRes.ok ? ((await aoRes.json()) as AoManifest) : null;
      manifestsRef.current = { manifest, aoManifest };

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

      // Restore saved logos & texts (or seed default back number "09" for top wear on first visit)
      const saved = loadSavedOverlays();
      if (saved) {
        plugin.logos.splice(0, plugin.logos.length, ...saved.logos);
      } else if (
        configStore.garmentCategory === 'top' &&
        !plugin.logos.some((l) => l.isText && l.role === 'playerNumber')
      ) {
        plugin.applyRosterPlayer('', '09');
      }

      setUnlocked(true);
    } catch (err) {
      setUnlockError(err instanceof Error ? err.message : 'Failed to decrypt .t3d garments');
      setUnlocked(false);
    } finally {
      setUnlockBusy(false);
    }
  };

  // Mount ThreeViewer + SportswearPlugin once (pure core engine)
  useEffect(() => {
    if (!containerRef.current) return;

    viewerStore.backgroundColor = 'transparent';

    const viewer = new ThreeViewer(containerRef.current, viewerStore, {
      onAuthorized: () => {
        const envPlugin = new EnvironmentPlugin(false);
        envPlugin.backgroundColor = 'transparent';
        envPluginRef.current = envPlugin;
        viewer.addPlugin(envPlugin);
        const opt = ENV_MAP_OPTIONS.find((e) => e.id === configStore.envMapId) ?? ENV_MAP_OPTIONS[0];
        new THREE.TextureLoader().load(`${BASE_URL}environments/${opt.file}`, (tex) => {
          tex.mapping = THREE.EquirectangularReflectionMapping;
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.needsUpdate = true;
          envTexCacheRef.current.set(opt.id, tex);
          if (envPluginRef.current === envPlugin) {
            envLoadedOnceRef.current = true;
            envPlugin.changeMap(tex, configStore.showEnvMap, true);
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
      envPluginRef.current = null;
      envLoadedOnceRef.current = false;
      envTexCacheRef.current.forEach((tex) => tex.dispose());
      envTexCacheRef.current.clear();
      viewerStore.viewer = null;
      viewer.dispose();
    };
  }, []);

  // Sync EnvironmentPlugin map & background visibility toggle
  const envMapId = configStore.envMapId;
  const showEnvMap = configStore.showEnvMap;
  useEffect(() => {
    const envPlugin = envPluginRef.current;
    if (!envPlugin) return;
    envPlugin.useEnvAsBackground = showEnvMap;
    const opt = ENV_MAP_OPTIONS.find((e) => e.id === envMapId) ?? ENV_MAP_OPTIONS[0];
    const applyTex = (tex: THREE.Texture) => {
      if (envPluginRef.current !== envPlugin) return;
      if (!envLoadedOnceRef.current) {
        envLoadedOnceRef.current = true;
        envPlugin.changeMap(tex, showEnvMap, true);
      } else {
        envPlugin.transitionMap(tex, 600);
        envPlugin.useEnvAsBackground = showEnvMap;
      }
    };
    const cached = envTexCacheRef.current.get(opt.id);
    if (cached) {
      applyTex(cached);
      return;
    }
    let cancelled = false;
    new THREE.TextureLoader().load(`${BASE_URL}environments/${opt.file}`, (tex) => {
      tex.mapping = THREE.EquirectangularReflectionMapping;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      envTexCacheRef.current.set(opt.id, tex);
      if (!cancelled) applyTex(tex);
    });
    return () => {
      cancelled = true;
    };
  }, [envMapId, showEnvMap]);

  // Sync active preset visibility, AO, and fabric whenever user toggles builder options
  const side = configStore.garmentCategory;
  const presetId = configStore.activePresetId;
  const fabricMode = configStore.fabricMode;
  const showAo = configStore.showAo;
  const innerWhite = configStore.innerWhite;
  const showStitches = configStore.showStitches;

  const prevSideRef = useRef<'top' | 'bottom' | null>(null);
  const selectedPatternId = configStore.selectedPatternId;

  useEffect(() => {
    if (!unlocked || !sportswearPlugin || !manifestsRef.current) return;
    const { manifest, aoManifest } = manifestsRef.current;
    const list = side === 'top' ? manifest.topPresets : manifest.bottomPresets;
    const preset = list.find((p) => p.id === presetId) ?? list[0];
    if (!preset) return;
    const aoFile = aoManifest?.[side]?.[preset.id];
    sportswearPlugin.setActiveT3DPreset({
      side,
      presetId: preset.id,
      meshNames: preset.meshNames,
      aoFile,
    });
    if (prevSideRef.current !== null && prevSideRef.current !== side && selectedPatternId !== 'custom') {
      void sportswearPlugin.setPattern(getPatternSvgForCategory(selectedPatternId, side), true);
    }
    prevSideRef.current = side;
    const showLogoGuides = new URLSearchParams(window.location.search).get('logos') === 'true';
    sportswearPlugin.setT3DDebugPlacementGuides(
      showLogoGuides
        ? getLogoPlacements(configStore.garmentCategory, configStore.topConfig, configStore.bottomStyle)
        : []
    );
  }, [unlocked, sportswearPlugin, side, presetId, selectedPatternId]);

  // QA shortcut: when ?logos=true, Left/Right arrows cycle through all 40 presets (37 top + 3 bottom)
  useEffect(() => {
    if (!unlocked) return;
    if (new URLSearchParams(window.location.search).get('logos') !== 'true') return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const target = e.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      ) {
        return;
      }
      e.preventDefault();
      const curId =
        configStore.garmentCategory === 'top'
          ? resolveTopPresetId(configStore.topConfig)
          : configStore.bottomStyle;
      const curIdx = ALL_PRESET_CYCLE.findIndex(
        (p) => p.category === configStore.garmentCategory && p.id === curId
      );
      const delta = e.key === 'ArrowRight' ? 1 : -1;
      const nextIdx =
        curIdx === -1
          ? 0
          : (curIdx + delta + ALL_PRESET_CYCLE.length) % ALL_PRESET_CYCLE.length;
      const next = ALL_PRESET_CYCLE[nextIdx];
      if (next.category === 'top') {
        configStore.setGarmentCategory('top');
        configStore.updateTopConfig(next.top);
      } else {
        configStore.setGarmentCategory('bottom');
        configStore.setBottomStyle(next.id);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [unlocked, configStore]);

  // Persist all logos/texts AND connect full overlay Undo/Redo bridge
  useEffect(() => {
    if (!unlocked || !sportswearPlugin) return;
    const serializeOverlays = () =>
      sportswearPlugin.logos.map((l) => ({
        id: l.id,
        src: l.src,
        x: l.x,
        y: l.y,
        width: l.width,
        height: l.height,
        rotation: l.rotation,
        isText: l.isText,
        role: l.role,
        text: l.text,
        fontFamily: l.fontFamily,
        textColor: l.textColor,
        strokeColor: l.strokeColor,
        strokeWidth: l.strokeWidth,
        outlineOffset: l.outlineOffset,
        outlineGap: l.outlineGap,
      }));

    let lastJson = JSON.stringify({ logos: serializeOverlays() });
    let lastSnapshot = serializeOverlays();
    let restoringOverlay = false;

    configStore.registerOverlayBridge({
      get: serializeOverlays,
      set: (items) => {
        restoringOverlay = true;
        sportswearPlugin.logos.splice(0, sportswearPlugin.logos.length, ...items.map((it) => ({ ...it })));
        lastSnapshot = items.map((it) => ({ ...it }));
        lastJson = JSON.stringify({ logos: lastSnapshot });
        try {
          window.localStorage.setItem(OVERLAYS_STORAGE_KEY, lastJson);
        } catch {
          // Ignore quota errors
        }
        restoringOverlay = false;
      },
    });

    const dispose = reaction(
      () => JSON.stringify({ logos: serializeOverlays() }),
      (serialized) => {
        if (restoringOverlay) return;
        if (serialized !== lastJson) {
          configStore.recordExternalChange(lastSnapshot);
          lastJson = serialized;
          lastSnapshot = (JSON.parse(serialized) as SavedOverlayState).logos;
        }
        try {
          window.localStorage.setItem(OVERLAYS_STORAGE_KEY, serialized);
        } catch {
          // Ignore storage quota overflow for very large uploaded images
        }
      },
      { delay: 250 }
    );

    return () => {
      dispose();
      configStore.registerOverlayBridge(null);
    };
  }, [unlocked, sportswearPlugin, configStore]);

  useEffect(() => {
    if (!unlocked || !sportswearPlugin) return;
    sportswearPlugin.setT3DFabricMode(fabricMode as T3DFabricMode);
  }, [unlocked, sportswearPlugin, fabricMode]);

  useEffect(() => {
    if (!unlocked || !sportswearPlugin) return;
    sportswearPlugin.setT3DShowAo(showAo);
  }, [unlocked, sportswearPlugin, showAo]);

  useEffect(() => {
    if (!unlocked || !sportswearPlugin) return;
    sportswearPlugin.setT3DInnerWhite(innerWhite);
  }, [unlocked, sportswearPlugin, innerWhite]);

  useEffect(() => {
    if (!unlocked || !sportswearPlugin) return;
    sportswearPlugin.setT3DShowStitches(showStitches);
  }, [unlocked, sportswearPlugin, showStitches]);

  const isLoading = unlockBusy || (sportswearPlugin?.isLoading ?? false);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />

      {unlockError && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(15, 23, 42, 0.42)',
            color: '#fecaca',
            fontSize: 13,
            fontWeight: 600,
            zIndex: 20,
          }}
        >
          {unlockError}
        </div>
      )}

      {!unlocked && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 50,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '10px',
              padding: '10px 18px',
              borderRadius: '999px',
              border: '1px solid rgba(15, 23, 42, 0.14)',
              background: 'rgba(15, 23, 42, 0.84)',
              backdropFilter: 'blur(10px)',
              color: 'rgba(255, 255, 255, 0.94)',
              fontSize: '0.82rem',
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
            }}
          >
            <span className="loading-spinner-dot" />
            <span>Initializing...</span>
          </div>
        </div>
      )}

      {isLoading && unlocked && (
        <div className="canvas-loading-pill" role="status" aria-live="polite">
          <span className="loading-spinner-dot" />
          <span>Updating Garment…</span>
        </div>
      )}
    </div>
  );
});
