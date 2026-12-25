import { useEffect, useRef } from 'react';
import * as THREE from 'three/webgpu';
import { reaction } from 'mobx';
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
import { createVelvetPedestal, PEDESTAL_HEIGHT } from '../scene/createVelvetPedestal';

export const ThreeCanvas = observer(() => {
  const viewerStore = useViewerStore();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    let disposed = false;
    const loadedTextures: THREE.Texture[] = [];

    // 1. Initialize ThreeViewer with plugins
    const assetBaseUrl = import.meta.env.PROD ? '../assets/' : '/assets/';
    const viewer = new ThreeViewer(containerRef.current, viewerStore, {
      assetBaseUrl,
      onAuthorized: () => {
        viewer.addPlugin(new SSGIPlugin());
        viewer.addPlugin(new SSRPlugin());
        viewer.addPlugin(new ProgressiveShadowPlugin());
        viewer.addPlugin(new FloorPlugin());
        const shadowCatcher = viewer.scene.getObjectByName('ProgressiveShadowCatcher');
        if (shadowCatcher) shadowCatcher.position.y = PEDESTAL_HEIGHT - 0.001;
        const floorMesh = viewer.scene.getObjectByName('Floor');
        if (floorMesh) floorMesh.position.y = PEDESTAL_HEIGHT - 0.001;
        viewer.addPlugin(new ExportPlugin());
        viewer.addPlugin(new CinematicPlugin());
      }
    });

    // Attach core rendering plugins directly
    const envPlugin = new EnvironmentPlugin(false);
    envPlugin.backgroundColor = '#3a0ca3';
    envPlugin.intensity = 1.6;
    viewer.addPlugin(envPlugin);
    const envLoader = new THREE.TextureLoader();
   
    envLoader.load(`${import.meta.env.BASE_URL}environments/7c976fbb-8a0f-483c-90b7-250c853c9759.webp`, (bgTexture) => {
      if (disposed) {
        bgTexture.dispose();
        return;
      }
      bgTexture.mapping = THREE.EquirectangularReflectionMapping;
      bgTexture.colorSpace = THREE.SRGBColorSpace;
      loadedTextures.push(bgTexture);
      envPlugin.changeMap(bgTexture, true, true);
    });

    viewer.addPlugin(new BloomPlugin());
    viewer.addPlugin(new OrbitControlsPlugin());
    viewer.addPlugin(new GLTFPlugin());
    viewer.addPlugin(new DiamondPlugin());
    viewer.addPlugin(new CenterModelPlugin());
    const statsPlugin = new StatsPlugin();
    statsPlugin.showStats = true;
    viewer.addPlugin(statsPlugin);
    const orbitcontrols = viewer.getPlugin(OrbitControlsPlugin);
    if(orbitcontrols && orbitcontrols.controls){
      orbitcontrols.controls.maxDistance = 80;
    }

    // Assign viewerStore.viewer after all addPlugin() calls complete
    viewerStore.viewer = viewer;

    // Setup initial camera
    viewer.camera.position.set(0, 2.5, 4.5);
    viewer.camera.lookAt(0, 0, 0);

    // Add procedural royal red velvet display desk/pedestal (bottom at y = 0, top at PEDESTAL_HEIGHT)
    const pedestal = createVelvetPedestal(PEDESTAL_HEIGHT);
    viewer.scene.add(pedestal.group);

    // Load initial ring.glb or custom model from widget options
    const modelToLoad =
      typeof viewerStore.options.model === 'string'
        ? viewerStore.options.model
        : `${import.meta.env.BASE_URL}models/ring.glb`;
    const gltfPlugin = viewer.getPlugin(GLTFPlugin);
    let disposeModelReaction: (() => void) | undefined;
    if (gltfPlugin) {
      disposeModelReaction = reaction(
        () => gltfPlugin.loadedModel,
        (model) => {
          if (!model) return;
          model.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(model);
          if (!box.isEmpty()) {
            model.position.y += PEDESTAL_HEIGHT - box.min.y;
            model.updateMatrixWorld(true);
          }
          viewer.getPlugin(OrbitControlsPlugin)?.resetView();
        }
      );

      gltfPlugin.loadModel(modelToLoad, 'jewelry_model').catch(err => console.error(`Failed to load ${modelToLoad}`, err));
    }

    return () => {
      disposed = true;
      disposeModelReaction?.();
      loadedTextures.forEach((t) => t.dispose());
      viewer.scene.remove(pedestal.group);
      pedestal.dispose();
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
