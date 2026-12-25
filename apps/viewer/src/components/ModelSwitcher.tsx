import React, { useState } from 'react';
import { observer } from 'mobx-react-lite';
import {
  GLTFPlugin,
  OrbitControlsPlugin,
  useViewerStore,
} from '@trikomi/core';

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

export const ModelSwitcher: React.FC = observer(() => {
  const viewerStore = useViewerStore();
  const [activeId, setActiveId] = useState<string>(VIEWER_MODEL_PRESETS[0].id);
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const handleSelect = async (preset: ViewerModelPreset) => {
    const viewer = viewerStore.viewer;
    const gltfPlugin = viewer?.getPlugin(GLTFPlugin);
    if (!viewer || !gltfPlugin || loadingId === preset.id) return;

    setActiveId(preset.id);
    setLoadingId(preset.id);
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
      setLoadingId(null);
    }
  };

  return (
    <nav
      className={`model-switcher${viewerStore.showSidebar ? ' with-sidebar' : ''}`}
      aria-label="Switch 3D Preset Model"
    >
      {VIEWER_MODEL_PRESETS.map((preset) => {
        const isActive = activeId === preset.id;
        return (
          <button
            key={preset.id}
            type="button"
            className={`model-switcher-item${isActive ? ' active' : ''}`}
            onClick={() => void handleSelect(preset)}
            title={`Load ${preset.label} Preset`}
            aria-label={`Load ${preset.label} Preset`}
            aria-pressed={isActive}
          >
            <img
              src={preset.thumb}
              alt={preset.label}
              className="model-switcher-thumb"
            />
            <span className="model-switcher-label">
              {loadingId === preset.id ? '...' : preset.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
});

export default ModelSwitcher;
