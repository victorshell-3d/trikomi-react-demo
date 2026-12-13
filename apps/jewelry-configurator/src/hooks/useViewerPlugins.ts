import {
  useViewerStore,
  GLTFPlugin,
  OrbitControlsPlugin,
  DiamondPlugin,
  ExportPlugin,
} from '@trikomi/core';

export function useViewerPlugins() {
  const viewerStore = useViewerStore();
  const viewer = viewerStore.viewer;

  return {
    viewerStore,
    viewer,
    gltfPlugin: viewer?.getPlugin(GLTFPlugin) ?? null,
    orbitControlsPlugin: viewer?.getPlugin(OrbitControlsPlugin) ?? null,
    diamondPlugin: viewer?.getPlugin(DiamondPlugin) ?? null,
    exportPlugin: viewer?.getPlugin(ExportPlugin) ?? null,
  };
}
