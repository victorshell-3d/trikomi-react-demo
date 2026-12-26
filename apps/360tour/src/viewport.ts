import { ThreeViewer, MotionBlurPlugin } from '@trikomi/core';
import { VirtualTourPlugin } from '@trikomi/core/tour';
import { viewerStore } from './viewerStore';

export interface TourViewportController {
  viewer: ThreeViewer;
  virtualTourPlugin: VirtualTourPlugin;
  motionBlurPlugin: MotionBlurPlugin;
  dispose: () => void;
}

export function createTourViewport(container: HTMLElement): TourViewportController {
  const viewer = new ThreeViewer(container, viewerStore, {
    assetBaseUrl: './assets/',
  });
  const virtualTourPlugin = new VirtualTourPlugin();
  const motionBlurPlugin = new MotionBlurPlugin();
  viewer.addPlugin(virtualTourPlugin);
  viewer.addPlugin(motionBlurPlugin);
  viewerStore.viewer = viewer;

  return {
    viewer,
    virtualTourPlugin,
    motionBlurPlugin,
    dispose: () => {
      if (viewerStore.viewer === viewer) {
        viewerStore.viewer = null;
      }
      viewer.dispose();
    },
  };
}
