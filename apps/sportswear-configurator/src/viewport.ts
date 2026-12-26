import { reaction } from 'mobx';
import * as THREE from 'three/webgpu';
import {
  EnvironmentPlugin,
  ExportPlugin,
  OrbitControlsPlugin,
  ThreeViewer,
  viewerStore,
} from '@trikomi/core';
import { SportswearPlugin, type T3DFabricMode } from '@trikomi/core/sportswear';
import { getPatternSvgForCategory } from './catalog/garmentCatalog';
import { ENV_MAP_OPTIONS, type AoManifest, type PresetManifest } from './catalog/garmentPresets';
import { configStore } from './store/ConfiguratorStore';

export interface SportswearViewportHandle {
  viewer: ThreeViewer;
  plugin: SportswearPlugin;
  setView: (angle: 'front' | 'back' | 'left' | 'right') => void;
  resetView: () => void;
  dispose: () => void;
}

export interface SportswearViewportOptions {
  baseUrl?: string;
  envBaseUrl?: string;
  encryptionKey?: string;
}

const DEFAULT_T3D_KEY = 'moni9391!';

/**
 * Pure 3D viewport controller for `sportswear-configurator` (zero React imports).
 * Loads encrypted `.t3d` garment presets, tracks MobX reactions for preset/fabric/AO/env updates,
 * and disposes cleanly.
 */
export function mountSportswearViewport(
  mountEl: HTMLElement,
  options: SportswearViewportOptions = {}
): SportswearViewportHandle {
  const baseUrl = options.baseUrl ?? (import.meta.env.BASE_URL || '/');
  const envBaseUrl = options.envBaseUrl ?? `${baseUrl}environments/`;
  const modelsUrl = `${baseUrl}models`;
  const encryptionKey = options.encryptionKey ?? DEFAULT_T3D_KEY;

  viewerStore.backgroundColor = 'transparent';

  let disposed = false;
  let loaded = false;
  let manifests: { manifest: PresetManifest; aoManifest: AoManifest | null } | null = null;

  const viewer = new ThreeViewer(mountEl, viewerStore);

  const envPlugin = new EnvironmentPlugin(false);
  envPlugin.backgroundColor = 'transparent';
  viewer.addPlugin(envPlugin);
  const opt = ENV_MAP_OPTIONS.find((e) => e.id === configStore.envMapId) ?? ENV_MAP_OPTIONS[0];
  new THREE.TextureLoader().load(`${envBaseUrl}${opt.file}`, (tex) => {
    if (disposed) {
      tex.dispose();
      return;
    }
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    envPlugin.changeMap(tex, configStore.showEnvMap, true);
  });

  viewer.scene.add(new THREE.AmbientLight(0xffffff, 0.65));
  viewer.scene.add(new THREE.HemisphereLight(0xf8fafc, 0x334155, 0.8));

  const orbitPlugin = new OrbitControlsPlugin();
  viewer.addPlugin(orbitPlugin);
  viewer.addPlugin(new ExportPlugin());

  const plugin = new SportswearPlugin({
    textureBasePath: `${baseUrl}textures/`,
    materialName: 'main',
  });
  viewer.addPlugin(plugin);

  viewer.camera.position.set(0, 1, 3);
  viewer.directionalLight.position.set(2, 5, 3);
  viewer.directionalLight.intensity = 1.1;
  viewerStore.viewer = viewer;

  const applyActivePreset = () => {
    if (!loaded || !manifests || disposed) return;
    const side = configStore.garmentCategory;
    const list = side === 'top' ? manifests.manifest.topPresets : manifests.manifest.bottomPresets;
    const preset = list.find((p) => p.id === configStore.activePresetId) ?? list[0];
    if (!preset) return;
    const aoFile = manifests.aoManifest?.[side]?.[preset.id];
    plugin.setActiveT3DPreset({
      side,
      presetId: preset.id,
      meshNames: preset.meshNames,
      aoFile,
    });
  };

  const applyFabricOptions = () => {
    if (!loaded || disposed) return;
    plugin.setT3DFabricMode?.(configStore.fabricMode as T3DFabricMode);
    plugin.setT3DShowAo?.(configStore.showAo);
    plugin.setT3DInnerWhite?.(configStore.innerWhite);
    plugin.setT3DShowStitches?.(configStore.showStitches);
  };

  void (async () => {
    try {
      const [manifestRes, aoRes] = await Promise.all([
        fetch(`${modelsUrl}/garment_presets_manifest.json`),
        fetch(`${modelsUrl}/ao/ao_manifest.json`),
      ]);
      if (!manifestRes.ok) {
        throw new Error(`Manifest HTTP ${manifestRes.status}`);
      }
      const manifest = (await manifestRes.json()) as PresetManifest;
      const aoManifest = aoRes.ok ? ((await aoRes.json()) as AoManifest) : null;
      if (disposed) return;
      manifests = { manifest, aoManifest };

      const initialSvg = getPatternSvgForCategory(
        configStore.selectedPatternId,
        configStore.garmentCategory
      );

      await plugin.loadT3DPresets({
        topUrl: `${modelsUrl}/master6.t3d`,
        bottomUrl: `${modelsUrl}/bottomWearMaster.t3d`,
        encryptionKey,
        fabricsBaseUrl: `${modelsUrl}/fabrics`,
        trimsBaseUrl: `${modelsUrl}/trims`,
        aoBaseUrl: `${modelsUrl}/ao`,
        svg: initialSvg,
      });
      if (disposed) return;

      loaded = true;
      if (
        configStore.garmentCategory === 'top' &&
        !plugin.logos.some((l) => l.isText && l.role === 'playerNumber')
      ) {
        plugin.applyRosterPlayer('', '09');
      }
      applyActivePreset();
      applyFabricOptions();
      // OrbitControlsPlugin initializes `controls` asynchronously; re-frame once ready
      // so the default (0,0,0) target cannot pull the camera away from the garment (Y≈12.5).
      const frameWhenControlsReady = (tries = 0) => {
        if (disposed) return;
        plugin.setView('front', true);
        if (orbitPlugin.controls) {
          const gBox = new THREE.Box3();
          viewer.scene.traverse((obj) => {
            if (obj instanceof THREE.Mesh && obj.visible) gBox.expandByObject(obj);
          });
          if (!gBox.isEmpty()) {
            const center = gBox.getCenter(new THREE.Vector3());
            orbitPlugin.controls.target.copy(center);
            orbitPlugin.controls.update();
          }
          return;
        }
        if (tries < 60) {
          requestAnimationFrame(() => frameWhenControlsReady(tries + 1));
        }
      };
      frameWhenControlsReady();
    } catch (err) {
      console.error('[sportswear viewport] Failed to load .t3d presets:', err);
    }
  })();

  const disposers: Array<() => void> = [];
  disposers.push(
    reaction(
      () => [configStore.garmentCategory, configStore.activePresetId],
      () => applyActivePreset()
    )
  );
  disposers.push(
    reaction(
      () => [
        configStore.fabricMode,
        configStore.showAo,
        configStore.innerWhite,
        configStore.showStitches,
      ],
      () => applyFabricOptions()
    )
  );
  disposers.push(
    reaction(
      () => configStore.selectedPatternId,
      (patternId) => {
        if (!loaded || disposed || patternId === 'custom') return;
        const svg = getPatternSvgForCategory(patternId, configStore.garmentCategory);
        void plugin.setPattern(svg, true);
      }
    )
  );
  disposers.push(
    reaction(
      () => configStore.showEnvMap,
      (show) => {
        if (envPlugin) {
          envPlugin.useEnvAsBackground = show;
        }
      }
    )
  );

  const resizeObserver = new ResizeObserver(() => {
    viewer.handleResize?.();
  });
  resizeObserver.observe(mountEl);

  return {
    viewer,
    plugin,
    setView: (angle) => {
      plugin.setView(angle);
    },
    resetView: () => {
      plugin.setView('front', true);
    },
    dispose: () => {
      disposed = true;
      disposers.forEach((d) => d());
      resizeObserver.disconnect();
      viewerStore.viewer = null;
      viewer.dispose();
    },
  };
}
