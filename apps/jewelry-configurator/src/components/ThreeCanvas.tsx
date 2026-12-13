import { useEffect, useRef } from 'react';
import * as THREE from 'three/webgpu';
import { observer } from 'mobx-react-lite';
import {
  ThreeViewer,
  OrbitControlsPlugin,
  EnvironmentPlugin,
  SSRPlugin,
  SSGIPlugin,
  ProgressiveShadowPlugin,
  BloomPlugin,
  DiamondPlugin,
  ExportPlugin,
  FloorPlugin,
  GLTFPlugin,
  CenterModelPlugin,
  CinematicPlugin,
  useViewerStore,
  StatsPlugin
} from '@trikomi/core';

export const ThreeCanvas = observer(() => {
  const viewerStore = useViewerStore();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    let disposed = false;
    let loadedEnvTexture: THREE.Texture | null = null;
    let loadedBgTexture: THREE.Texture | null = null;

    // 1. Initialize ThreeViewer with plugins
    const assetBaseUrl = import.meta.env.PROD ? '../assets/' : '/assets/';
    const viewer = new ThreeViewer(containerRef.current, viewerStore, {
      assetBaseUrl,
      onAuthorized: () => {
        viewer.addPlugin(new SSGIPlugin());
        viewer.addPlugin(new SSRPlugin());
        const progressiveShadowPlugin = new ProgressiveShadowPlugin();
        progressiveShadowPlugin.enabled = false;
        viewer.addPlugin(progressiveShadowPlugin);
        viewer.addPlugin(new FloorPlugin());
        viewer.addPlugin(new ExportPlugin());
        viewer.addPlugin(new CinematicPlugin());
      }
    });

    // Attach core rendering plugins directly
    const envPlugin = new EnvironmentPlugin(false);
    envPlugin.backgroundColor = '#3a0ca3';
    viewer.addPlugin(envPlugin);
    const envLoader = new THREE.TextureLoader();
    envLoader.load(`${import.meta.env.BASE_URL}environments/default-env.jpg`, (texture) => {
      if (disposed) {
        texture.dispose();
        return;
      }
      texture.mapping = THREE.EquirectangularReflectionMapping;
      texture.colorSpace = THREE.SRGBColorSpace;
      loadedEnvTexture = texture;
      envPlugin.changeMap(texture, false, true);
    });
    envLoader.load(`${import.meta.env.BASE_URL}environments/7c976fbb-8a0f-483c-90b7-250c853c9759.webp`, (bgTexture) => {
      if (disposed) {
        bgTexture.dispose();
        return;
      }
      bgTexture.mapping = THREE.EquirectangularReflectionMapping;
      bgTexture.colorSpace = THREE.SRGBColorSpace;
      loadedBgTexture = bgTexture;
      envPlugin.changeMap(bgTexture, true, false);
    });

    viewer.addPlugin(new BloomPlugin());
    viewer.addPlugin(new OrbitControlsPlugin());
    viewer.addPlugin(new GLTFPlugin());
    viewer.addPlugin(new DiamondPlugin());
    viewer.addPlugin(new CenterModelPlugin());
    const statsPlugin = new StatsPlugin();
    statsPlugin.showStats = true;
    viewer.addPlugin(statsPlugin);

    // Assign viewerStore.viewer after all addPlugin() calls complete
    viewerStore.viewer = viewer;

    // Setup initial camera
    viewer.camera.position.set(0, 2.5, 4.5);
    viewer.camera.lookAt(0, 0, 0);

    // Load initial ring.glb or custom model from widget options
    const modelToLoad =
      typeof viewerStore.options.model === 'string'
        ? viewerStore.options.model
        : `${import.meta.env.BASE_URL}models/ring.glb`;
    const gltfPlugin = viewer.getPlugin(GLTFPlugin);
    if (gltfPlugin) {
      gltfPlugin.loadModel(modelToLoad, 'jewelry_model').then(() => {
        viewer.getPlugin(OrbitControlsPlugin)?.resetView();
      }).catch(err => console.error(`Failed to load ${modelToLoad}`, err));
    }

    return () => {
      disposed = true;
      loadedEnvTexture?.dispose();
      loadedBgTexture?.dispose();
      viewerStore.viewer = null;
      viewer.dispose();
    };
  }, [viewerStore]);

  useEffect(() => {
    viewerStore.backgroundColor = '#3a0ca3';
  }, [viewerStore]);

  return (
    <div
      className="canvas-container"
      ref={containerRef}
    />
  );
});
