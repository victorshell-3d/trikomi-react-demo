import { useViewerStore } from '@trikomi/core';
import { EyewearPlugin } from '@trikomi/core/eyewear';
import { EighthWallSDK } from '@trikomi/core/8thwall';

export function useViewerPlugins() {
  const viewerStore = useViewerStore();
  const viewer = viewerStore.viewer;

  return {
    viewerStore,
    viewer,
    eyewearPlugin: viewer?.getPlugin(EyewearPlugin) ?? null,
    eighthWallSdk: viewer?.getPlugin(EighthWallSDK) ?? null,
  };
}
