import * as THREE from 'three/webgpu';
import {
  ThreeViewer,
  OrbitControlsPlugin,
  CameraPlugin,
  EnvironmentPlugin,
  ExportPlugin,
  SSGIPlugin,
  ProgressiveShadowPlugin,
  GridHelperPlugin,
  FloorPlugin,
  CenterModelPlugin,
} from '@trikomi/core';
import { BoxPlugin, boxConfigStore as configStore } from '@trikomi/core/box';
import { viewerStore } from './viewerStore';

declare global {
  interface Window {
    __BOX_CONFIG_STORE__?: typeof configStore;
    __THREE__?: typeof THREE;
  }
}

export interface BoxViewportController {
  viewer: ThreeViewer;
  zoom: (factor: number) => void;
  recenterCamera: () => void;
  dispose: () => void;
}

export function createBoxViewport(container: HTMLElement): BoxViewportController {
  let disposed = false;
  const loadedTextures: THREE.Texture[] = [];
  const addedLights: THREE.Light[] = [];

  const assetBaseUrl =
    typeof window !== 'undefined' && window.location.hostname === 'localhost'
      ? '/packages/core/dist/assets/'
      : '../assets/';

  const viewer = new ThreeViewer(container, viewerStore, {
    assetBaseUrl,
    onAuthorized: () => {
      const hemiLight = new THREE.HemisphereLight(0xffffff, 0xd8def0, 1.1);
      const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
      keyLight.position.set(-4, 6, -5);
      const fillLight = new THREE.DirectionalLight(0xeef2ff, 0.7);
      fillLight.position.set(5, 3, -2);
      viewer.scene.add(hemiLight, keyLight, fillLight);
      addedLights.push(hemiLight, keyLight, fillLight);

      const envPlugin = new EnvironmentPlugin(false);
      envPlugin.useEnvAsBackground = true;
      envPlugin.intensity = 2.2;
      viewer.addPlugin(envPlugin);

      const envLoader = new THREE.TextureLoader();
      envLoader.load(`${import.meta.env.BASE_URL}environments/78070459-878f-4cc4-971a-d4887e0b60c6.webp`, (texture) => {
        if (disposed) {
          texture.dispose();
          return;
        }
        texture.mapping = THREE.EquirectangularReflectionMapping;
        texture.colorSpace = THREE.SRGBColorSpace;
        loadedTextures.push(texture);
        envPlugin.changeMap(texture, true, true);
        envPlugin.intensity = 2.2;
      });

      viewer.addPlugin(new ExportPlugin());
      viewer.addPlugin(new SSGIPlugin());
      const shadowPlugin = new ProgressiveShadowPlugin();
      shadowPlugin.enabled = false;
      viewer.addPlugin(shadowPlugin);

      const floorPlugin = new FloorPlugin();
      floorPlugin.reflectionOpacity = 1.0;
      viewer.addPlugin(floorPlugin);
      viewerStore.viewer = viewer;
    },
  });

  window.__THREE_VIEWER_INSTANCE__ = viewer;
  window.__BOX_CONFIG_STORE__ = configStore;
  window.__THREE__ = THREE;

  const orbitPlugin = new OrbitControlsPlugin();
  viewer.addPlugin(orbitPlugin);
  if (orbitPlugin.controls) {
    orbitPlugin.controls.maxDistance = 80;
  }
  viewer.addPlugin(new CameraPlugin());
  viewer.addPlugin(new GridHelperPlugin());
  viewer.addPlugin(new CenterModelPlugin({ center: true, floor: true }));
  viewer.addPlugin(new BoxPlugin(configStore));

  configStore.setViewerInstance(viewer);

  viewer.camera.position.set(-3, 3, -5);
  viewer.camera.lookAt(0, 0, 0);

  const resizeObserver = new ResizeObserver(() => {
    if (viewer && typeof viewer.handleResize === 'function') {
      viewer.handleResize();
    }
  });
  resizeObserver.observe(container);

  const zoom = (factor: number) => {
    const active = viewerStore.viewer;
    if (!active) return;
    const orbit = active.getPlugin(OrbitControlsPlugin);
    const controls = orbit?.controls;
    if (controls) {
      const cam = active.camera;
      const target = controls.target;
      const dir = new THREE.Vector3().subVectors(cam.position, target);
      cam.position.copy(target).addScaledVector(dir, factor);
      controls.update();
    }
  };

  const recenterCamera = () => {
    const active = viewerStore.viewer;
    const boxPlugin = active?.getPlugin(BoxPlugin);
    if (!active || !boxPlugin) return;

    const centerPlugin = active.getPlugin(CenterModelPlugin);
    if (centerPlugin) {
      centerPlugin.center(boxPlugin.builder.root);
    }

    const postBox = new THREE.Box3().setFromObject(boxPlugin.builder.root);
    if (!postBox.isEmpty()) {
      const postCenter = new THREE.Vector3();
      postBox.getCenter(postCenter);
      active.camera.position.copy(postCenter).add(new THREE.Vector3(-3, 3, -5));
      const orbit = active.getPlugin(OrbitControlsPlugin);
      const controls = orbit?.controls;
      if (controls) {
        controls.target.copy(postCenter);
        controls.update();
      } else {
        active.camera.lookAt(postCenter);
      }
    } else {
      active.camera.position.set(-3, 3, -5);
      active.camera.lookAt(0, 0, 0);
    }
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    resizeObserver.disconnect();
    addedLights.forEach((l) => {
      viewer.scene.remove(l);
      l.dispose();
    });
    loadedTextures.forEach((t) => t.dispose());
    if (window.__THREE_VIEWER_INSTANCE__ === viewer) {
      window.__THREE_VIEWER_INSTANCE__ = undefined;
    }
    configStore.setViewerInstance(null);
    viewerStore.viewer = null;
    viewer.dispose();
  };

  return { viewer, zoom, recenterCamera, dispose };
}
