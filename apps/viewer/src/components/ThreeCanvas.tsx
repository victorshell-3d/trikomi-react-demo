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
        viewerStore.setActiveModelName('Loading ring2.glb...');
        gltfPlugin.loadModel(`${import.meta.env.BASE_URL}models/ring2.glb`, 'ring2.glb').then((model) => {
          viewerStore.setActiveModelName(model.name || 'Ring 2');
        }).catch((err: unknown) => {
          console.error('Failed to load default ring2.glb:', err);
          viewerStore.setActiveModelName('Failed to load ring2.glb');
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
    const envUrls = [
      `${import.meta.env.BASE_URL}environments/studio-env.jpg`,
      `${import.meta.env.BASE_URL}environments/default-env.jpg`,
      `${import.meta.env.BASE_URL}environments/78070459-878f-4cc4-971a-d4887e0b60c6.webp`,
      `${import.meta.env.BASE_URL}environments/4ddc1287-1a10-4faf-aaef-a8543ab4a030.webp`,
      `${import.meta.env.BASE_URL}environments/1c44ef3f-b9c3-49f6-a1ab-f77584056d1c.webp`,
      `${import.meta.env.BASE_URL}environments/88c6b6e9-ef90-4a86-bc48-53c6f1af6282.webp`,
      `${import.meta.env.BASE_URL}environments/b3563c52-0260-4e85-a5bc-615b2bfa0974.webp`,
    ];
    const texLoader = new THREE.TextureLoader();
    const loadedEnvTextures: Array<THREE.Texture | null> = new Array(envUrls.length).fill(null);
    let currentEnvIdx = 0;
    let disposed = false;

    const loadEnvAt = (idx: number) => {
      if (disposed || idx >= envUrls.length) return;
      texLoader.load(envUrls[idx], (texture) => {
        if (disposed) {
          texture.dispose();
          return;
        }
        texture.mapping = THREE.EquirectangularReflectionMapping;
        texture.colorSpace = THREE.SRGBColorSpace;
        loadedEnvTextures[idx] = texture;
        if (viewer.renderer.initialized) {
          viewer.renderer.initTexture(texture);
        }
        if (idx === 0) {
          envPlugin.changeMap(texture, true, true);
        }
        window.setTimeout(() => loadEnvAt(idx + 1), 150);
      });
    };

    loadEnvAt(0);

    const envCycleTimer = window.setInterval(() => {
      if (disposed) return;
      for (let offset = 1; offset <= envUrls.length; offset++) {
        const nextIdx = (currentEnvIdx + offset) % envUrls.length;
        const nextTexture = loadedEnvTextures[nextIdx];
        if (nextTexture) {
          currentEnvIdx = nextIdx;
          envPlugin.transitionMap(nextTexture, 800);
          break;
        }
      }
    }, 5000);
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
      window.clearInterval(envCycleTimer);
      loadedEnvTextures.forEach((tex) => tex?.dispose());
    };
  }, [isAuthComplete, viewer]);

  return (
    <>
      <div
        ref={containerRef}
        style={{ width: '100%', height: '100%', outline: 'none', background: '#03050c' }}
      />

      <div style={{ position: 'absolute', bottom: '20px', left: '20px', display: 'flex', gap: '1rem', alignItems: 'center', pointerEvents: 'none' }}>
        <div style={{ background: 'rgba(0,0,0,0.6)', padding: '5px 12px', borderRadius: '4px', border: '1px solid rgba(0, 242, 254, 0.3)', fontSize: '0.65rem', color: '#00f2fe' }}>
          VST_ENGINE_SHIELD: ACTIVE
        </div>
      </div>
    </>
  );
});
