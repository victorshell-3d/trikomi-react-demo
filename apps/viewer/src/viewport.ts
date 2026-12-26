import { reaction } from 'mobx';
import { viewerUiStore, type ViewerUiStore } from './store';

export interface ViewerControllerLifecycle {
  dispose: () => void;
}

/**
 * Pure MobX lifecycle bridge for the 3D Viewer.
 * Tracks reactive subscriptions so React and Vanilla share identical cleanup semantics.
 */
export function createViewerLifecycle(
  onPresetChange?: (presetUrl: string, label: string) => void,
  store: ViewerUiStore = viewerUiStore,
): ViewerControllerLifecycle {
  const disposers: Array<() => void> = [];

  if (onPresetChange) {
    disposers.push(
      reaction(
        () => store.activePresetId,
        () => {
          const preset = store.activePreset;
          onPresetChange(preset.url, preset.label);
        },
      ),
    );
  }

  return {
    dispose: () => {
      for (const d of disposers) d();
    },
  };
}
