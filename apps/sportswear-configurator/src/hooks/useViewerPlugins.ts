import { useViewerStore, OrbitControlsPlugin, CenterModelPlugin } from '@trikomi/core';
import { SportswearPlugin } from '@trikomi/core/sportswear';

export function useViewerPlugins() {
  const viewerStore = useViewerStore();
  const viewer = viewerStore.viewer;

  return {
    viewerStore,
    viewer,
    sportswearPlugin: viewer?.getPlugin(SportswearPlugin) ?? null,
    orbitControlsPlugin: viewer?.getPlugin(OrbitControlsPlugin) ?? null,
    centerModelPlugin: viewer?.getPlugin(CenterModelPlugin) ?? null,
  };
}
