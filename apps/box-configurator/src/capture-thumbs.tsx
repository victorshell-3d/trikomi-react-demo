import { createRoot, render, createState, onMount, onCleanup } from '@trikomi/core/ui';
import * as THREE from 'three/webgpu';
import {
  ThreeViewer,
  OrbitControlsPlugin,
  CameraPlugin,
  EnvironmentPlugin,
  ProgressiveShadowPlugin,
  GridHelperPlugin,
  FloorPlugin,
  CenterModelPlugin,
} from '@trikomi/core';
import { BoxPlugin, boxConfigStore as configStore, BoxTemplatesData } from '@trikomi/core/box';
import { viewerStore } from './viewerStore';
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

  const dir = new THREE.Vector3(-0.76, 0.56, -1.0).normalize();
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize();
  const up = new THREE.Vector3().crossVectors(dir, right).normalize();

  const half = size.clone().multiplyScalar(0.5);
  const projW = Math.abs(right.x) * half.x + Math.abs(right.y) * half.y + Math.abs(right.z) * half.z;
  const projH = Math.abs(up.x) * half.x + Math.abs(up.y) * half.y + Math.abs(up.z) * half.z;
  const projD = Math.abs(dir.x) * half.x + Math.abs(dir.y) * half.y + Math.abs(dir.z) * half.z;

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
  let containerEl: HTMLDivElement | null = null;
  let stopRequested = false;

  const state = createState({
    viewerReady: false,
    receiverOk: null as boolean | null,
    running: false,
    currentLabel: 'Idle',
    done: 0,
    total: configStore.boxTemplates.length,
    thumbs: [] as CapturedThumb[],
  });

  const checkReceiver = async () => {
    try {
      const res = await fetch(`${RECEIVER_URL}/health`);
      state.receiverOk = res.ok;
    } catch {
      state.receiverOk = false;
    }
  };

  onMount(() => {
    void checkReceiver();
    if (!containerEl) return;

    let disposed = false;
    const loadedTextures: THREE.Texture[] = [];
    const addedLights: THREE.Light[] = [];

    const assetBaseUrl =
      typeof window !== 'undefined' && window.location.hostname === 'localhost'
        ? '/packages/core/dist/assets/'
        : '../assets/';

    const viewer = new ThreeViewer(containerEl, viewerStore, {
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

        const floorPlugin = new FloorPlugin();
        floorPlugin.enabled = false;
        floorPlugin.reflectionOpacity = 0;
        viewer.addPlugin(floorPlugin);

        viewerStore.viewer = viewer;
        if (!disposed) state.viewerReady = true;
      },
    });

    viewer.addPlugin(new OrbitControlsPlugin());
    const gridPlugin = new GridHelperPlugin();
    gridPlugin.enabled = false;
    viewer.addPlugin(gridPlugin);
    viewer.addPlugin(new CameraPlugin());
    viewer.addPlugin(new CenterModelPlugin({ center: true, floor: true }));
    viewer.addPlugin(new BoxPlugin(configStore));
    configStore.setViewerInstance(viewer);

    onCleanup(() => {
      disposed = true;
      addedLights.forEach((l) => {
        viewer.scene.remove(l);
        l.dispose();
      });
      loadedTextures.forEach((t) => t.dispose());
      configStore.setViewerInstance(null);
      viewerStore.viewer = null;
      viewer.dispose();
    });
  });

  const captureSnapshot = (viewer: ThreeViewer): string => {
    const out = document.createElement('canvas');
    out.width = SNAP_SIZE;
    out.height = SNAP_SIZE;
    const ctx = out.getContext('2d');
    if (!ctx) throw new Error('Could not create 2D capture context');
    ctx.clearRect(0, 0, SNAP_SIZE, SNAP_SIZE);
    ctx.drawImage(viewer.renderer.domElement, 0, 0, SNAP_SIZE, SNAP_SIZE);
    return out.toDataURL('image/webp', 0.92);
  };

  const runCapture = async () => {
    const viewer = viewerStore.viewer;
    if (!viewer || state.running) return;

    const boxPlugin = viewer.getPlugin(BoxPlugin);
    const centerPlugin = viewer.getPlugin(CenterModelPlugin);
    const shadowPlugin = viewer.getPlugin(ProgressiveShadowPlugin);
    const floorPlugin = viewer.getPlugin(FloorPlugin);
    const envPlugin = viewer.getPlugin(EnvironmentPlugin);
    const orbitPlugin = viewer.getPlugin(OrbitControlsPlugin);
    const gridPlugin = viewer.getPlugin(GridHelperPlugin);

    if (!boxPlugin) {
      state.currentLabel = 'BoxPlugin missing';
      return;
    }

    stopRequested = false;
    state.running = true;
    state.thumbs = [];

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
    state.done = 0;
    state.total = templates.length;

    for (let i = 0; i < templates.length; i += 1) {
      if (stopRequested) {
        state.currentLabel = `Stopped at ${i}/${templates.length}`;
        break;
      }

      const tpl = templates[i];
      state.currentLabel = `[${i + 1}/${templates.length}] Rendering ${tpl.name} (${tpl.id})...`;

      configStore.loadBoxTemplate(tpl.id);
      configStore.setUnfoldProgress(0);

      await waitMs(480);
      await nextFrame();
      await nextFrame();

      if (centerPlugin) centerPlugin.center(boxPlugin.builder.root);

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

      state.thumbs = [...state.thumbs, { id: tpl.id, name: tpl.name, dataUrl, status, message }];
      state.done = i + 1;
    }

    if (!stopRequested) {
      state.currentLabel = `Done! Captured ${templates.length} thumbnails.`;
    }
    state.running = false;
  };

  return (
    <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      <h1 style={{ fontSize: '22px', marginBottom: '8px' }}>Box Thumbnail Capture (300×300)</h1>
      <p style={{ color: '#94a3b8', fontSize: '13px', marginBottom: '18px' }}>
        {`Transparent background · Contact shadows ON · Ground reflection OFF · POSTs WebP to ${RECEIVER_URL}/save`}
      </p>

      <div style={{ display: 'flex', gap: '24px', alignItems: 'flex-start', flexWrap: 'wrap', marginBottom: '24px' }}>
        <div
          className="checker"
          style={{
            width: `${SNAP_SIZE}px`,
            height: `${SNAP_SIZE}px`,
            borderRadius: '12px',
            border: '1px solid rgba(255,255,255,0.2)',
            overflow: 'hidden',
            flexShrink: 0,
          }}
        >
          <div ref={(el) => { containerEl = el; }} style={{ width: `${SNAP_SIZE}px`, height: `${SNAP_SIZE}px` }} />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', minWidth: '280px' }}>
          <div style={{ fontSize: '13px' }}>
            Viewer: <strong style={() => ({ color: state.viewerReady ? '#4ade80' : '#facc15' })}>{() => (state.viewerReady ? 'Ready' : 'Initializing...')}</strong>
          </div>
          <div style={{ fontSize: '13px' }}>
            {`Receiver (${RECEIVER_URL}): `}
            <strong style={() => ({ color: state.receiverOk ? '#4ade80' : state.receiverOk === false ? '#f87171' : '#facc15' })}>
              {() => (state.receiverOk ? 'Connected' : state.receiverOk === false ? 'Offline' : 'Checking...')}
            </strong>{' '}
            <button onClick={() => void checkReceiver()} style={{ marginLeft: '8px', padding: '3px 8px', fontSize: '11px' }}>
              Recheck
            </button>
          </div>
          <div style={{ fontSize: '13px' }}>
            Progress: <strong>{() => String(state.done)}</strong>{() => ` / ${state.total}`}
          </div>
          <div style={{ fontSize: '12px', color: '#cbd5e1' }}>{() => state.currentLabel}</div>

          <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
            <button
              className="primary-btn"
              disabled={() => !state.viewerReady || state.running}
              onClick={() => void runCapture()}
            >
              {() => (state.running ? 'Capturing...' : `Capture All ${configStore.boxTemplates.length} Thumbnails`)}
            </button>
            {() => state.running && (
              <button onClick={() => { stopRequested = true; }}>Stop</button>
            )}
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '12px' }}>
        {() => state.thumbs.map((t) => (
          <div
            style={{
              background: '#111528',
              border: `1px solid ${t.status === 'saved' ? 'rgba(74,222,128,0.4)' : 'rgba(248,113,113,0.6)'}`,
              borderRadius: '10px',
              padding: '8px',
            }}
          >
            <div className="checker" style={{ borderRadius: '6px', overflow: 'hidden', aspectRatio: '1 / 1' }}>
              <img src={t.dataUrl} alt={t.name} style={{ width: '100%', height: '100%', display: 'block' }} />
            </div>
            <div style={{ fontSize: '11px', fontWeight: 600, marginTop: '6px', color: '#f8fafc' }}>{t.id}</div>
            <div style={{ fontSize: '10px', color: t.status === 'saved' ? '#4ade80' : '#f87171' }}>
              {t.status === 'saved' ? 'Saved' : `Error: ${t.message}`}
            </div>
          </div>
        ))}
      </div>

      <div
        style={{
          position: 'fixed',
          left: '-9999px',
          top: '-9999px',
          width: '900px',
          height: '700px',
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

const root = document.getElementById('root');
if (root) {
  createRoot(() => {
    render(root, <CaptureApp />);
  });
}
