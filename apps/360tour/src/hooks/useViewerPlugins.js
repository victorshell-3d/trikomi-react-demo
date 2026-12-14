import { useViewerStore, MotionBlurPlugin } from '@trikomi/core';
import { VirtualTourPlugin } from '@trikomi/core/tour';

export function useViewerPlugins() {
  const viewerStore = useViewerStore();
  const viewer = viewerStore.viewer;

  return {
    viewerStore,
    viewer,
    virtualTourPlugin: viewer?.getPlugin(VirtualTourPlugin) ?? null,
    motionBlurPlugin: viewer?.getPlugin(MotionBlurPlugin) ?? null,
  };
}
