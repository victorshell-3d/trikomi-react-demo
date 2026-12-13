import { useViewerStore, StatsPlugin } from '@trikomi/core';
import { EyewearPlugin } from '@trikomi/core/eyewear';
import { FaceMocapPlugin } from '@trikomi/core/face-mocap';

export function useViewerPlugins() {
  const viewerStore = useViewerStore();
  const viewer = viewerStore.viewer;

  return {
    viewerStore,
    viewer,
    eyewearPlugin: viewer?.getPlugin(EyewearPlugin) ?? null,
    faceMocapPlugin: viewer?.getPlugin(FaceMocapPlugin) ?? null,
    statsPlugin: viewer?.getPlugin(StatsPlugin) ?? null,
  };
}
