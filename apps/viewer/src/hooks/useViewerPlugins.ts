import {
  ProgressiveShadowPlugin,
  BloomPlugin,
  SSRPlugin,
  SSGIPlugin,
  CinematicPlugin,
  DOFPlugin,
  EnvironmentPlugin,
  CameraPlugin,
  BlenderPlugin,
} from '@trikomi/core';
import { viewerStore } from '../store';

export function getViewerPlugins() {
  const viewer = viewerStore.viewer;
  return {
    progressiveShadowPlugin: viewer?.getPlugin(ProgressiveShadowPlugin),
    bloomPlugin: viewer?.getPlugin(BloomPlugin),
    ssrPlugin: viewer?.getPlugin(SSRPlugin),
    ssgiPlugin: viewer?.getPlugin(SSGIPlugin),
    cinematicPlugin: viewer?.getPlugin(CinematicPlugin),
    dofPlugin: viewer?.getPlugin(DOFPlugin),
    envPlugin: viewer?.getPlugin(EnvironmentPlugin),
    cameraPlugin: viewer?.getPlugin(CameraPlugin),
    blenderPlugin: viewer?.getPlugin(BlenderPlugin),
    runtimeRoot: viewer?.runtimeRoot,
  };
}
