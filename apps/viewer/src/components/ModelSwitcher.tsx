import { createState, For } from '@trikomi/core/ui';
import { GLTFPlugin, OrbitControlsPlugin } from '@trikomi/core';
import { viewerStore } from '../store';

export interface ViewerModelPreset {
  id: string;
  label: string;
  url: string;
  thumb: string;
}

export const VIEWER_MODEL_PRESETS: ViewerModelPreset[] = [
  {
    id: 'jewelry',
    label: 'Jewelry',
    url: `${import.meta.env.BASE_URL}models/viewer/jewelry-ring.glb`,
    thumb: `${import.meta.env.BASE_URL}thumbs/viewer-jewelry.png`,
  },
  {
    id: 'eyewear',
    label: 'Eyewear',
    url: `${import.meta.env.BASE_URL}models/viewer/eyewear-studio.glb`,
    thumb: `${import.meta.env.BASE_URL}thumbs/viewer-eyewear.png`,
  },
  {
    id: 'box',
    label: 'Box',
    url: `${import.meta.env.BASE_URL}models/viewer/box-packaging.glb`,
    thumb: `${import.meta.env.BASE_URL}thumbnails/box-tuck-end.webp`,
  },
  {
    id: 'sportswear',
    label: 'Sportswear',
    url: `${import.meta.env.BASE_URL}models/viewer/sportswear-jersey.glb`,
    thumb: `${import.meta.env.BASE_URL}thumbs/viewer-sportswear.png`,
  },
];

export const ModelSwitcher = () => {
  const state = createState({
    activeId: VIEWER_MODEL_PRESETS[0].id,
    loadingId: null as string | null,
  });

  const handleSelect = async (preset: ViewerModelPreset) => {
    const viewer = viewerStore.viewer;
    const gltfPlugin = viewer?.getPlugin(GLTFPlugin);
    if (!viewer || !gltfPlugin || state.loadingId === preset.id) return;

    state.activeId = preset.id;
    state.loadingId = preset.id;
    viewerStore.setActiveModelName(`Loading ${preset.label}...`);
    try {
      const model = await gltfPlugin.loadModel(preset.url, preset.label);
      viewerStore.setActiveModelName(model.name || preset.label);
      const orbitPlugin = viewer.getPlugin(OrbitControlsPlugin);
      if (orbitPlugin && typeof orbitPlugin.resetView === 'function') {
        orbitPlugin.resetView();
      }
    } catch (err) {
      console.error(`Failed to load ${preset.url}:`, err);
      viewerStore.setActiveModelName(`Failed to load ${preset.label}`);
    } finally {
      state.loadingId = null;
    }
  };

  return (
    <nav
      class={() => `model-switcher${viewerStore.showSidebar ? ' with-sidebar' : ''}`}
      aria-label="Switch 3D Preset Model"
    >
      <For each={() => VIEWER_MODEL_PRESETS} key={(p) => p.id}>
        {(preset) => (
          <button
            type="button"
            class={() => `model-switcher-item${state.activeId === preset.id ? ' active' : ''}`}
            onClick={() => void handleSelect(preset)}
            title={`Load ${preset.label} Preset`}
            aria-label={`Load ${preset.label} Preset`}
            aria-pressed={() => String(state.activeId === preset.id)}
          >
            <img
              src={preset.thumb}
              alt={preset.label}
              class="model-switcher-thumb"
            />
            <span class="model-switcher-label">
              {() => (state.loadingId === preset.id ? '...' : preset.label)}
            </span>
          </button>
        )}
      </For>
    </nav>
  );
};

export default ModelSwitcher;
