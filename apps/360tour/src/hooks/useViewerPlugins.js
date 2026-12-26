import { MotionBlurPlugin } from '@trikomi/core';
import { VirtualTourPlugin } from '@trikomi/core/tour';
import { viewerStore } from '../viewerStore';

export function getViewerPlugins() {
  const viewer = viewerStore.viewer;
  return {
    viewerStore,
    viewer,
    virtualTourPlugin: viewer?.getPlugin(VirtualTourPlugin) ?? null,
    motionBlurPlugin: viewer?.getPlugin(MotionBlurPlugin) ?? null,
  };
}
