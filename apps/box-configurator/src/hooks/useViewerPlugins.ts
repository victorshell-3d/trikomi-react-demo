import {
  useViewerStore,
  EnvironmentPlugin,
  OrbitControlsPlugin,
  CameraPlugin,
  GridHelperPlugin,
  ProgressiveShadowPlugin,
  SSRPlugin,
  SSGIPlugin,
  FloorPlugin,
  ExportPlugin,
  CenterModelPlugin,
} from '@trikomi/core';
import { BoxPlugin } from '@trikomi/core/box';

export function useViewerPlugins() {
  const viewerStore = useViewerStore();
  const viewer = viewerStore.viewer;

  return {
    viewerStore,
    viewer,
    envPlugin: viewer?.getPlugin(EnvironmentPlugin) ?? null,
    orbitControlsPlugin: viewer?.getPlugin(OrbitControlsPlugin) ?? null,
    cameraPlugin: viewer?.getPlugin(CameraPlugin) ?? null,
    gridHelperPlugin: viewer?.getPlugin(GridHelperPlugin) ?? null,
    progressiveShadowPlugin: viewer?.getPlugin(ProgressiveShadowPlugin) ?? null,
    ssrPlugin: viewer?.getPlugin(SSRPlugin) ?? null,
    ssgiPlugin: viewer?.getPlugin(SSGIPlugin) ?? null,
    floorPlugin: viewer?.getPlugin(FloorPlugin) ?? null,
    exportPlugin: viewer?.getPlugin(ExportPlugin) ?? null,
    centerModelPlugin: viewer?.getPlugin(CenterModelPlugin) ?? null,
    boxPlugin: viewer?.getPlugin(BoxPlugin) ?? null,
  };
}
