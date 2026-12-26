import * as THREE from 'three/webgpu';
import { onMount } from '@trikomi/core/ui';
import {
  ThreeViewer,
  OrbitControlsPlugin,
  GridHelperPlugin,
  CenterModelPlugin,
  GLTFPlugin,
  EnvironmentPlugin,
  SSGIPlugin,
  SSRPlugin,
  ProgressiveShadowPlugin,
  FloorPlugin,
  BloomPlugin,
  BlenderPlugin,
  DiamondPlugin,
  DOFPlugin,
  CameraPlugin,
  MaterialRaycasterPlugin,
  TransformGizmoPlugin,
  AnimationPlugin,
  ExportPlugin,
  OutlinePlugin,
  MeasurementPlugin,
  CinematicPlugin,
} from '@trikomi/core';
import { viewerStore } from '../store';

declare global {
  interface Window {
    __THREE_VIEWER_INSTANCE__?: ThreeViewer;
  }
}

export const ThreeCanvas = () => {
  let container: HTMLDivElement | null = null;

  onMount(() => {
    if (!container) return;

    let disposed = false;
    const loadedEnvTextures: Array<THREE.Texture | null> = [];
    const assetBaseUrl = `${import.meta.env.BASE_URL}assets/`;

    const viewer = new ThreeViewer(container, viewerStore, {
      assetBaseUrl,
      onAuthorized: () => {
        if (disposed) return;
        const envPlugin = new EnvironmentPlugin(false);
        viewer.addPlugin(envPlugin);

        const envUrl = `${import.meta.env.BASE_URL}environments/default-env.jpg`;
        const texLoader = new THREE.TextureLoader();
        texLoader.load(envUrl, (texture) => {
          if (disposed) {
            texture.dispose();
            return;
          }
          texture.mapping = THREE.EquirectangularReflectionMapping;
          texture.colorSpace = THREE.SRGBColorSpace;
          loadedEnvTextures.push(texture);
          if (viewer.renderer.initialized) {
            viewer.renderer.initTexture(texture);
          }
          envPlugin.changeMap(texture, true, true);
        });

        viewer.addPlugin(new SSGIPlugin());
        viewer.addPlugin(new SSRPlugin());
        viewer.addPlugin(new ProgressiveShadowPlugin());
        viewer.addPlugin(new FloorPlugin());
        viewer.addPlugin(new BloomPlugin());
        viewer.addPlugin(new DiamondPlugin());
        viewer.addPlugin(new DOFPlugin());
        viewer.addPlugin(new CameraPlugin());
        viewer.addPlugin(new MaterialRaycasterPlugin());
        viewer.addPlugin(new TransformGizmoPlugin());
        viewer.addPlugin(new AnimationPlugin());
        viewer.addPlugin(new ExportPlugin());
        viewer.addPlugin(new OutlinePlugin());
        viewer.addPlugin(new MeasurementPlugin());
        viewer.addPlugin(new CinematicPlugin());
        viewer.addPlugin(new BlenderPlugin());

        viewerStore.viewer = viewer;
      },
    });

    // Attach basic plugins (no license required)
    viewer.addPlugin(new OrbitControlsPlugin());
    viewer.addPlugin(new GridHelperPlugin());
    viewer.addPlugin(new CenterModelPlugin());
    viewer.addPlugin(new GLTFPlugin());

    const gltfPlugin = viewer.getPlugin(GLTFPlugin);
    if (gltfPlugin) {
      if (viewerStore.options.model && typeof viewerStore.options.model === 'string') {
        viewerStore.setActiveModelName('Loading custom model...');
        gltfPlugin.loadModel(viewerStore.options.model).then((model) => {
          viewerStore.setActiveModelName(model.name || 'Custom Model');
        });
      } else {
        const defaultUrl = `${import.meta.env.BASE_URL}models/viewer/jewelry-ring.glb`;
        viewerStore.setActiveModelName('Loading Jewelry...');
        gltfPlugin
          .loadModel(defaultUrl, 'Jewelry')
          .then((model) => {
            viewerStore.setActiveModelName(model.name || 'Jewelry');
          })
          .catch((err: unknown) => {
            console.error('Failed to load default jewelry preset:', err);
            viewerStore.setActiveModelName('Failed to load Jewelry');
          });
      }
    }

    return () => {
      disposed = true;
      loadedEnvTextures.forEach((tex) => tex?.dispose());
      viewerStore.viewer = null;
      viewer.dispose?.();
    };
  });

  return (
    <>
      <div
        ref={(el) => { container = el; }}
        style={{ width: '100%', height: '100%', outline: 'none', background: '#03050c' }}
      />

      <div style={{ position: 'absolute', bottom: '16px', right: '16px', display: 'flex', gap: '1rem', alignItems: 'center', pointerEvents: 'none', zIndex: 5 }}>
        <div style={{ background: 'rgba(0,0,0,0.6)', padding: '5px 12px', borderRadius: '4px', border: '1px solid rgba(0, 242, 254, 0.3)', fontSize: '0.65rem', color: '#00f2fe' }}>
          VST_ENGINE_SHIELD: ACTIVE
        </div>
      </div>
    </>
  );
};
