import React, { useEffect, useRef, useState } from 'react';
import ReactDOM from 'react-dom/client';
import * as THREE from 'three/webgpu';
import {
  ThreeViewer,
  ViewerStore,
  ViewerStoreContext,
  OrbitControlsPlugin,
  CameraPlugin,
  EnvironmentPlugin,
  ProgressiveShadowPlugin,
  GridHelperPlugin,
  FloorPlugin,
  CenterModelPlugin,
  useViewerStore,
} from '@trikomi/core';
import { BoxPlugin, boxConfigStore as configStore, BoxTemplatesData } from '@trikomi/core/box';
import templatesData from './data/templates.json';
import { Editor2D } from './components/Editor2D';
import './index.css';

const RECEIVER_URL = 'http://127.0.0.1:3333';
const SNAP_SIZE = 300;
const SHADOW_BLEND_WINDOW = 48;

configStore.setTemplates(templatesData as BoxTemplatesData);

interface CapturedThumb {
  id: string;
  name: string;
  dataUrl: string;
  status: 'saved' | 'error';
  message?: string;
}

const waitMs = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

function frameCameraToObject(
  camera: THREE.PerspectiveCamera,
  targetObject: THREE.Object3D,
  controls?: { target: THREE.Vector3; update: () => void } | null
) {
  const box = new THREE.Box3().setFromObject(targetObject);
  if (box.isEmpty()) {
    camera.position.set(-3, 2.5, -4);
    camera.lookAt(0, 0, 0);
    return;
  }

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  // Clean 3/4 hero direction facing front (-Z) & left side (-X)
  const dir = new THREE.Vector3(-0.76, 0.56, -1.0).normalize();
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize();
  const up = new THREE.Vector3().crossVectors(dir, right).normalize();

  const half = size.clone().multiplyScalar(0.5);
  const projW =
    Math.abs(right.x) * half.x + Math.abs(right.y) * half.y + Math.abs(right.z) * half.z;
  const projH =
    Math.abs(up.x) * half.x + Math.abs(up.y) * half.y + Math.abs(up.z) * half.z;
  const projD =
    Math.abs(dir.x) * half.x + Math.abs(dir.y) * half.y + Math.abs(dir.z) * half.z;

  const vFovRad = THREE.MathUtils.degToRad(camera.fov);
  const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * camera.aspect);

  const fillFactor = 0.76;
  const distV = projH / (fillFactor * Math.tan(vFovRad / 2));
  const distH = projW / (fillFactor * Math.tan(hFovRad / 2));
  const distance = Math.max(distV, distH) + projD * 0.9;

  const aimTarget = center.clone().add(new THREE.Vector3(0, -size.y * 0.08, 0));
  camera.position.copy(aimTarget).addScaledVector(dir, distance);
  camera.near = Math.max(0.05, distance * 0.02);
  camera.far = Math.max(50, distance * 10);
  camera.updateProjectionMatrix();

  if (controls) {
    controls.target.copy(aimTarget);
    controls.update();
  } else {
    camera.lookAt(aimTarget);
  }
}

function CaptureApp() {
  const viewerStore = useViewerStore();
  const containerRef = useRef<HTMLDivElement>(null);
  const stopRef = useRef(false);

  const [viewerReady, setViewerReady] = useState(false);
  const [receiverOk, setReceiverOk] = useState<boolean | null>(null);
  const [running, setRunning] = useState(false);
  const [currentLabel, setCurrentLabel] = useState('Idle');
  const [progress, setProgress] = useState({ done: 0, total: configStore.boxTemplates.length });
  const [thumbs, setThumbs] = useState<CapturedThumb[]>([]);

  const checkReceiver = async () => {
    try {
      const res = await fetch(`${RECEIVER_URL}/health`);
      setReceiverOk(res.ok);
    } catch {
      setReceiverOk(false);
    }
  };

  useEffect(() => {
    checkReceiver();
  }, []);

  useEffect(() => {
    if (!containerRef.current) return;
    let disposed = false;
    const loadedTextures: THREE.Texture[] = [];
    const addedLights: THREE.Light[] = [];

    const assetBaseUrl = import.meta.env.PROD ? '../assets/' : '/packages/core/dist/assets/';
    const viewer = new ThreeViewer(containerRef.current, viewerStore, {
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
        envPlugin.useEnvAsBackground = false;
        envPlugin.backgroundColor = 'transparent';
        envPlugin.intensity = 2.2;
        viewer.addPlugin(envPlugin);

        const envLoader = new THREE.TextureLoader();
        envLoader.load(
          `${import.meta.env.BASE_URL}environments/78070459-878f-4cc4-971a-d4887e0b60c6.webp`,
          (texture) => {
            if (disposed) {
              texture.dispose();
              return;
            }
            texture.mapping = THREE.EquirectangularReflectionMapping;
            texture.colorSpace = THREE.SRGBColorSpace;
            loadedTextures.push(texture);
            envPlugin.changeMap(texture, false, true);
            envPlugin.intensity = 2.2;
            envPlugin.useEnvAsBackground = false;
            envPlugin.backgroundColor = 'transparent';
          }
        );

        const shadowPlugin = new ProgressiveShadowPlugin({
          resolution: 512,
          size: 14,
          blendWindow: SHADOW_BLEND_WINDOW,
          lightRadius: 0.35,
          opacity: 0.65,
        });
        shadowPlugin.enabled = true;
        viewer.addPlugin(shadowPlugin);

        // Disable ground reflection; FloorPlugin still renders shadows when ProgressiveShadowPlugin is enabled
        const floorPlugin = new FloorPlugin();
        floorPlugin.enabled = false;
        floorPlugin.reflectionOpacity = 0;
        viewer.addPlugin(floorPlugin);

        viewerStore.viewer = viewer;
        if (!disposed) {
          setViewerReady(true);
        }
      },
    });

    const orbitPlugin = new OrbitControlsPlugin();
    viewer.addPlugin(orbitPlugin);
    const gridPlugin = new GridHelperPlugin();
    gridPlugin.enabled = false;
    viewer.addPlugin(gridPlugin);
    viewer.addPlugin(new CameraPlugin());
    viewer.addPlugin(new CenterModelPlugin({ center: true, floor: true }));
    viewer.addPlugin(new BoxPlugin(configStore));

    configStore.setViewerInstance(viewer);

    return () => {
      disposed = true;
      addedLights.forEach((l) => {
        viewer.scene.remove(l);
        l.dispose();
      });
      loadedTextures.forEach((t) => t.dispose());
      configStore.setViewerInstance(null);
      viewerStore.viewer = null;
      viewer.dispose();
    };
  }, [viewerStore]);

  const captureSnapshot = (viewer: ThreeViewer): string => {
    const out = document.createElement('canvas');
    out.width = SNAP_SIZE;
    out.height = SNAP_SIZE;
    const ctx = out.getContext('2d');
    if (!ctx) {
      throw new Error('Could not create 2D capture context');
    }
    ctx.clearRect(0, 0, SNAP_SIZE, SNAP_SIZE);
    const srcCanvas = viewer.renderer.domElement;
    ctx.drawImage(srcCanvas, 0, 0, SNAP_SIZE, SNAP_SIZE);
    return out.toDataURL('image/webp', 0.92);
  };

  const runCapture = async () => {
    const viewer = viewerStore.viewer;
    if (!viewer || running) return;

    const boxPlugin = viewer.getPlugin(BoxPlugin);
    const centerPlugin = viewer.getPlugin(CenterModelPlugin);
    const shadowPlugin = viewer.getPlugin(ProgressiveShadowPlugin);
    const floorPlugin = viewer.getPlugin(FloorPlugin);
    const envPlugin = viewer.getPlugin(EnvironmentPlugin);
    const orbitPlugin = viewer.getPlugin(OrbitControlsPlugin);
    const gridPlugin = viewer.getPlugin(GridHelperPlugin);

    if (!boxPlugin) {
      setCurrentLabel('BoxPlugin missing');
      return;
    }

    stopRef.current = false;
    setRunning(true);
    setThumbs([]);

    if (gridPlugin) gridPlugin.enabled = false;
    if (envPlugin) {
      envPlugin.useEnvAsBackground = false;
      envPlugin.backgroundColor = 'transparent';
      envPlugin.intensity = 2.2;
    }
    if (floorPlugin) {
      floorPlugin.enabled = false;
      floorPlugin.reflectionOpacity = 0;
    }
    if (shadowPlugin) {
      shadowPlugin.enabled = true;
      shadowPlugin.blendWindow = SHADOW_BLEND_WINDOW;
      shadowPlugin.opacity = 0.65;
    }

    const templates = configStore.boxTemplates;
    setProgress({ done: 0, total: templates.length });

    for (let i = 0; i < templates.length; i += 1) {
      if (stopRef.current) {
        setCurrentLabel(`Stopped at ${i}/${templates.length}`);
        break;
      }

      const tpl = templates[i];
      setCurrentLabel(`[${i + 1}/${templates.length}] Rendering ${tpl.name} (${tpl.id})...`);

      configStore.loadBoxTemplate(tpl.id);
      configStore.setUnfoldProgress(0);

      await waitMs(480);
      await nextFrame();
      await nextFrame();

      if (centerPlugin) {
        centerPlugin.center(boxPlugin.builder.root);
      }

      const camera = viewer.camera as THREE.PerspectiveCamera;
      camera.aspect = 1;
      frameCameraToObject(camera, boxPlugin.builder.root, orbitPlugin?.controls);

      if (shadowPlugin) {
        shadowPlugin.resetAccumulation();
        const startTime = performance.now();
        while (shadowPlugin.progress < 100 && performance.now() - startTime < 6000) {
          viewer.needsRender = true;
          await nextFrame();
        }
      } else {
        viewer.needsRender = true;
        await nextFrame();
        await nextFrame();
      }

      viewer.needsRender = true;
      await nextFrame();

      const dataUrl = captureSnapshot(viewer);

      let status: 'saved' | 'error' = 'saved';
      let message: string | undefined;

      try {
        const res = await fetch(`${RECEIVER_URL}/save`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: tpl.id, dataUrl }),
        });
        if (!res.ok) {
          status = 'error';
          message = `HTTP ${res.status}`;
        }
      } catch (err) {
        status = 'error';
        message = String(err);
      }

      setThumbs((prev) => [...prev, { id: tpl.id, name: tpl.name, dataUrl, status, message }]);
      setProgress({ done: i + 1, total: templates.length });
    }

    if (!stopRef.current) {
      setCurrentLabel(`Done! Captured ${templates.length} thumbnails.`);
    }
    setRunning(false);
  };

  return (
    <div style={{ padding: 24, maxWidth: 1200, margin: '0 auto' }}>
      <h1 style={{ fontSize: 22, marginBottom: 8 }}>Box Thumbnail Capture (300×300)</h1>
      <p style={{ color: '#94a3b8', fontSize: 13, marginBottom: 18 }}>
        Transparent background · Contact shadows ON · Ground reflection OFF · POSTs WebP to{' '}
        <code>{RECEIVER_URL}/save</code>
      </p>

      <div style={{ display: 'flex', gap: 24, alignItems: 'flex-start', flexWrap: 'wrap', marginBottom: 24 }}>
        <div
          className="checker"
          style={{
            width: SNAP_SIZE,
            height: SNAP_SIZE,
            borderRadius: 12,
            border: '1px solid rgba(255,255,255,0.2)',
            overflow: 'hidden',
            flexShrink: 0,
          }}
        >
          <div ref={containerRef} style={{ width: SNAP_SIZE, height: SNAP_SIZE }} />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 280 }}>
          <div style={{ fontSize: 13 }}>
            Viewer: <strong style={{ color: viewerReady ? '#4ade80' : '#facc15' }}>{viewerReady ? 'Ready' : 'Initializing...'}</strong>
          </div>
          <div style={{ fontSize: 13 }}>
            Receiver ({RECEIVER_URL}):{' '}
            <strong style={{ color: receiverOk ? '#4ade80' : receiverOk === false ? '#f87171' : '#facc15' }}>
              {receiverOk ? 'Connected' : receiverOk === false ? 'Offline' : 'Checking...'}
            </strong>{' '}
            <button onClick={checkReceiver} style={{ marginLeft: 8, padding: '3px 8px', fontSize: 11 }}>
              Recheck
            </button>
          </div>
          <div style={{ fontSize: 13 }}>
            Progress: <strong>{progress.done}</strong> / {progress.total}
          </div>
          <div style={{ fontSize: 12, color: '#cbd5e1' }}>{currentLabel}</div>

          <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
            <button
              className="primary-btn"
              disabled={!viewerReady || running}
              onClick={runCapture}
            >
              {running ? 'Capturing...' : `Capture All ${configStore.boxTemplates.length} Thumbnails`}
            </button>
            {running && (
              <button
                onClick={() => {
                  stopRef.current = true;
                }}
              >
                Stop
              </button>
            )}
          </div>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
          gap: 12,
        }}
      >
        {thumbs.map((t) => (
          <div
            key={t.id}
            style={{
              background: '#111528',
              border: `1px solid ${t.status === 'saved' ? 'rgba(74,222,128,0.4)' : 'rgba(248,113,113,0.6)'}`,
              borderRadius: 10,
              padding: 8,
            }}
          >
            <div className="checker" style={{ borderRadius: 6, overflow: 'hidden', aspectRatio: '1 / 1' }}>
              <img src={t.dataUrl} alt={t.name} style={{ width: '100%', height: '100%', display: 'block' }} />
            </div>
            <div style={{ fontSize: 11, fontWeight: 600, marginTop: 6, color: '#f8fafc' }}>{t.id}</div>
            <div style={{ fontSize: 10, color: t.status === 'saved' ? '#4ade80' : '#f87171' }}>
              {t.status === 'saved' ? 'Saved' : `Error: ${t.message}`}
            </div>
          </div>
        ))}
      </div>

      <div
        style={{
          position: 'fixed',
          left: -9999,
          top: -9999,
          width: 900,
          height: 700,
          opacity: 0,
          pointerEvents: 'none',
          overflow: 'hidden',
        }}
      >
        <Editor2D />
      </div>
    </div>
  );
}

const store = new ViewerStore();

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <ViewerStoreContext.Provider value={store}>
    <CaptureApp />
  </ViewerStoreContext.Provider>
);
