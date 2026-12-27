import { useEffect, useState, useRef } from 'react';
import * as THREE from 'three/webgpu';
import { observer } from 'mobx-react-lite';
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
  modelManager,
  useViewerStore
} from '@trikomi/core';

declare global {
  interface Window {
    __THREE_VIEWER_INSTANCE__?: ThreeViewer;
  }
}

export const ThreeCanvas = observer(() => {
  // Read the store from Context — provided by TrikomiViewerElement (widget)
  // or by the standalone dev entry point (main.tsx)
  const viewerStore = useViewerStore();
  const containerRef = useRef<HTMLDivElement>(null);
  const [viewer, setViewer] = useState<ThreeViewer | null>(null);
  const [isAuthComplete, setIsAuthComplete] = useState(false);


  // 1. Engine Instance Initialization
  useEffect(() => {
    if (!containerRef.current) return;

    const assetBaseUrl = import.meta.env.PROD ? '../assets/' : '/assets/';
    // Create a fresh viewer per mount — store from Context is already per-widget instance
    const v = new ThreeViewer(containerRef.current, viewerStore, {
      assetBaseUrl,
      onAuthorized: () => setIsAuthComplete(true)
    });
    // Publish into the store so sibling components (Toolbar, CameraViews, etc.)
    // can reach this viewer through their own Context store, not through window globals.
    setViewer(v);

    return () => {
      viewerStore.viewer = null;
      v.dispose?.();
    };
  }, []);



  // 2. Basic Engine Activation & Scene Setup (No license required)
  useEffect(() => {
    if (!viewer) return;

    // Attach basic plugins (No license required)
    viewer.addPlugin(new OrbitControlsPlugin());
    viewer.addPlugin(new GridHelperPlugin());
    viewer.addPlugin(new CenterModelPlugin());
    viewer.addPlugin(new GLTFPlugin());

    // Scene Setup
    if (viewerStore.options.model) {
      // Load user-provided model
      const gltfPlugin = viewer.getPlugin(GLTFPlugin);
      if (gltfPlugin && typeof viewerStore.options.model === 'string') {
        viewerStore.setActiveModelName('Loading custom model...');
        gltfPlugin.loadModel(viewerStore.options.model).then(model => {
          viewerStore.setActiveModelName(model.name || 'Custom Model');
        });
      }
    } else {
      const gltfPlugin = viewer.getPlugin(GLTFPlugin);
      if (gltfPlugin) {
        const defaultUrl = `${import.meta.env.BASE_URL}models/viewer/jewelry-ring.glb`;
        viewerStore.setActiveModelName('Loading Jewelry...');
        gltfPlugin.loadModel(defaultUrl, 'Jewelry').then((model) => {
          viewerStore.setActiveModelName(model.name || 'Jewelry');
        }).catch((err: unknown) => {
          console.error('Failed to load default jewelry preset:', err);
          viewerStore.setActiveModelName('Failed to load Jewelry');
        });
      }
    }
  }, [viewer]);

  // 3. Premium Plugin Activation (Requires license authorization)
  useEffect(() => {
    if (!isAuthComplete || !viewer) return;

    // Attach premium modules (Gated by license in ThreeViewer.ts)
    const envPlugin = new EnvironmentPlugin(false);
    viewer.addPlugin(envPlugin);
    // Temporarily disable multi-env cycling/transitions — load Classic Studio env once
    const envUrls = [
      `${import.meta.env.BASE_URL}environments/default-env.jpg`,
    ];
    const texLoader = new THREE.TextureLoader();
    const loadedEnvTextures: Array<THREE.Texture | null> = new Array(envUrls.length).fill(null);
    let disposed = false;

    texLoader.load(envUrls[0], (texture) => {
      if (disposed) {
        texture.dispose();
        return;
      }
      texture.mapping = THREE.EquirectangularReflectionMapping;
      texture.colorSpace = THREE.SRGBColorSpace;
      loadedEnvTextures[0] = texture;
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
    return () => {
      disposed = true;
      loadedEnvTextures.forEach((tex) => tex?.dispose());
    };
  }, [isAuthComplete, viewer]);

  return (
    <>
      <div
        ref={containerRef}
        style={{ width: '100%', height: '100%', outline: 'none', background: '#03050c' }}
      />

      {!isAuthComplete && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 30,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '10px',
              padding: '10px 18px',
              borderRadius: '999px',
              border: '1px solid rgba(255, 255, 255, 0.14)',
              background: 'rgba(12, 11, 18, 0.78)',
              backdropFilter: 'blur(10px)',
              color: 'rgba(255, 255, 255, 0.92)',
              fontSize: '0.82rem',
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
            }}
          >
            Initializing...
          </div>
        </div>
      )}

      <div style={{ position: 'absolute', bottom: '20px', left: '20px', display: 'flex', gap: '1rem', alignItems: 'center', pointerEvents: 'none' }}>
        <div style={{ background: 'rgba(0,0,0,0.6)', padding: '5px 12px', borderRadius: '4px', border: '1px solid rgba(0, 242, 254, 0.3)', fontSize: '0.65rem', color: '#00f2fe' }}>
          VST_ENGINE_SHIELD: ACTIVE
        </div>
      </div>
    </>
  );
});
