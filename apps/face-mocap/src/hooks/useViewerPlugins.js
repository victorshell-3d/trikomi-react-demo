import { useViewerStore } from '@trikomi/core';
import { FaceMocapPlugin } from '@trikomi/core/face-mocap';

export function useViewerPlugins() {
  const viewerStore = useViewerStore();
  const viewer = viewerStore.viewer;

  return {
    viewerStore,
    viewer,
    faceMocapPlugin: viewer?.getPlugin(FaceMocapPlugin) ?? null,
  };
}
