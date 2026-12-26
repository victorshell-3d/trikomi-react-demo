import * as THREE from 'three/webgpu';
import { Show } from '@trikomi/core/ui';
import {
  ThreeViewer,
  GridHelperPlugin,
  EnvironmentPlugin,
  MeasurementPlugin,
  AnimationPlugin,
  GLTFPlugin,
  OrbitControlsPlugin,
  TransformGizmoPlugin,
  ExportPlugin,
  modelManager,
} from '@trikomi/core';
import { EighthWallSlamSDK } from '@trikomi/core/8thwall';
import { viewerStore } from '../store';

declare global {
  interface Window {
    __THREE_VIEWER_INSTANCE__?: ThreeViewer;
    __SLAM_SDK_INSTANCE__?: EighthWallSlamSDK;
  }
}

interface WindowWithXR8 extends Window {
  XR8?: object;
}

export const Toolbar = () => {
  let fileInput: HTMLInputElement | null = null;
  let slamSdk: EighthWallSlamSDK | null = null;

  const getViewer = () => viewerStore.viewer as ThreeViewer | null;

  const handleToggle8thAR = () => {
    const viewer = getViewer();
    if (!viewer) return;

    if (viewerStore.isArActive) {
      const instance = slamSdk || window.__SLAM_SDK_INSTANCE__;
      instance?.stop();
      viewerStore.setIsArActive(false);
    } else {
      const win: WindowWithXR8 | null = typeof window !== 'undefined' ? window : null;
      if (!win || !win.XR8) {
        alert('8th Wall WebAR engine is loading or not supported on this browser/device.');
        return;
      }
      if (!slamSdk) {
        slamSdk = new EighthWallSlamSDK(viewer);
        window.__SLAM_SDK_INSTANCE__ = slamSdk;
      }
      slamSdk.initialize();
      viewerStore.setIsArActive(true);
    }
  };

  const handleAddPrimitive = (type: 'box' | 'sphere' | 'cylinder') => {
    const viewer = getViewer();
    if (!viewer) return;

    const geometry =
      type === 'box'
        ? new THREE.BoxGeometry(2, 2, 2)
        : type === 'sphere'
          ? new THREE.SphereGeometry(1.5, 32, 32)
          : new THREE.CylinderGeometry(1, 1, 2, 32);

    const material = new THREE.MeshStandardMaterial({
      color: Math.random() * 0xffffff,
      roughness: 0.2,
      metalness: 0.8,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `${type.charAt(0).toUpperCase() + type.slice(1)}_${Math.floor(Math.random() * 1000)}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.position.set((Math.random() - 0.5) * 4, Math.random() * 2 + 1, (Math.random() - 0.5) * 4);

    const meshNode = modelManager.convert(mesh);
    viewer.runtimeRoot.add(meshNode);
    viewerStore.setCurrentModel(mesh);
  };

  const handleFileChange = (e: Event) => {
    if (!(e.target instanceof HTMLInputElement)) return;
    const file = e.target.files?.[0];
    if (file && file.name.match(/\.(gltf|glb)$/i)) {
      const url = URL.createObjectURL(file);
      const gltfPlugin = getViewer()?.getPlugin(GLTFPlugin);
      if (gltfPlugin) {
        gltfPlugin.loadModel(url, file.name);
      } else {
        console.error('GLTFPlugin not found on viewer');
        viewerStore.setModelError('GLTF Plugin not initialized');
      }
    } else if (file) {
      alert('Please select a valid .gltf or .glb file');
    }
    if (fileInput) fileInput.value = '';
  };

  const handleResetView = () => {
    const orbitPlugin = getViewer()?.getPlugin(OrbitControlsPlugin);
    if (orbitPlugin && typeof orbitPlugin.resetView === 'function') orbitPlugin.resetView();
  };

  const handleExportGLB = () => getViewer()?.getPlugin(ExportPlugin)?.exportGLTF();
  const handleScreenshot = () => getViewer()?.getPlugin(ExportPlugin)?.takeScreenshot();

  return (
    <div class={() => `toolbar-container${viewerStore.showSidebar ? ' with-sidebar' : ''}`}>
      <input
        type="file"
        accept=".gltf,.glb"
        ref={(el) => { fileInput = el; }}
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />

      <button onClick={() => fileInput?.click()} class="toolbar-btn" title="Upload GLTF/GLB Model">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="17 8 12 3 7 8" />
          <line x1="12" y1="3" x2="12" y2="15" />
        </svg>
      </button>

      <button onClick={() => handleAddPrimitive('box')} class="toolbar-btn" title="Add Box Primitive">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
          <line x1="12" y1="22.08" x2="12" y2="12" />
        </svg>
      </button>

      <button onClick={() => handleAddPrimitive('sphere')} class="toolbar-btn" title="Add Sphere Primitive">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
          <path d="M2 12h20" />
        </svg>
      </button>

      <button onClick={() => handleAddPrimitive('cylinder')} class="toolbar-btn" title="Add Cylinder Primitive">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <ellipse cx="12" cy="5" rx="9" ry="3" />
          <path d="M21 5v14c0 1.66-4 3-9 3s-9-1.34-9-3V5" />
        </svg>
      </button>

      <button onClick={handleExportGLB} class="toolbar-btn" title="Export Scene as GLB">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="7 10 12 15 17 10" />
          <line x1="12" y1="15" x2="12" y2="3" />
        </svg>
      </button>

      <button onClick={handleScreenshot} class="toolbar-btn" title="Take High-Res Screenshot">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
          <circle cx="12" cy="13" r="4" />
        </svg>
      </button>

      <Show when={() => (getViewer()?.getPlugin(AnimationPlugin)?.animations.length ?? 0) > 0}>
        <button
          onClick={() => viewerStore.setShowAnimationTimeline(!viewerStore.showAnimationTimeline)}
          class={() => `toolbar-btn ${viewerStore.showAnimationTimeline ? 'active' : ''}`}
          title="Toggle Animation Timeline"
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <rect x="2" y="6" width="20" height="12" rx="2" />
            <path d="M6 12h.01M10 12h.01M14 12h.01M18 12h.01" />
          </svg>
        </button>
      </Show>

      <button
        onClick={() => viewerStore.setShowSidebar(!viewerStore.showSidebar)}
        class={() => `toolbar-btn ${viewerStore.showSidebar ? 'active' : ''}`}
        title="Toggle Left Sidebar"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
          <line x1="9" y1="3" x2="9" y2="21" />
        </svg>
      </button>

      <button
        onClick={() => viewerStore.setShowCameraViews(!viewerStore.showCameraViews)}
        class={() => `toolbar-btn ${viewerStore.showCameraViews ? 'active' : ''}`}
        title="Toggle Camera Views Panel"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
          <path d="M12 9v4" />
          <path d="M10 11h4" />
        </svg>
      </button>

      <button
        onClick={() => {
          const p = getViewer()?.getPlugin(MeasurementPlugin);
          if (p) p.enabled = !p.enabled;
        }}
        class={() => `toolbar-btn ${getViewer()?.getPlugin(MeasurementPlugin)?.enabled ? 'active' : ''}`}
        title="Toggle Measurement Dimensions"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 1 0 2.828 2.828z" />
          <path d="m14 7 3 3" />
          <path d="m11 10 3 3" />
          <path d="m8 13 3 3" />
        </svg>
      </button>

      <button
        onClick={() => {
          const p = getViewer()?.getPlugin(TransformGizmoPlugin);
          if (p) p.editingMode = !p.editingMode;
        }}
        class={() => `toolbar-btn ${getViewer()?.getPlugin(TransformGizmoPlugin)?.editingMode ? 'active' : ''}`}
        title="Toggle Object Editing Mode"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
        </svg>
      </button>

      <Show when={() => Boolean(getViewer()?.getPlugin(TransformGizmoPlugin)?.editingMode)}>
        <div style={{ display: 'flex', flexShrink: '0', background: 'rgba(255,255,255,0.05)', borderRadius: '8px', padding: '2px', marginLeft: '2px' }}>
          <button
            onClick={() => getViewer()?.getPlugin(TransformGizmoPlugin)?.setMode('translate')}
            class={() => `toolbar-btn ${(getViewer()?.getPlugin(TransformGizmoPlugin)?.transformMode ?? 'translate') === 'translate' ? 'active' : ''}`}
            title="Translate (Move)"
            style={{ width: '32px', height: '32px', padding: '0' }}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="5 9 2 12 5 15" />
              <polyline points="9 5 12 2 15 5" />
              <polyline points="19 9 22 12 19 15" />
              <polyline points="9 19 12 22 15 19" />
              <line x1="2" y1="12" x2="22" y2="12" />
              <line x1="12" y1="2" x2="12" y2="22" />
            </svg>
          </button>
          <button
            onClick={() => getViewer()?.getPlugin(TransformGizmoPlugin)?.setMode('rotate')}
            class={() => `toolbar-btn ${getViewer()?.getPlugin(TransformGizmoPlugin)?.transformMode === 'rotate' ? 'active' : ''}`}
            title="Rotate"
            style={{ width: '32px', height: '32px', padding: '0' }}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
            </svg>
          </button>
          <button
            onClick={() => getViewer()?.getPlugin(TransformGizmoPlugin)?.setMode('scale')}
            class={() => `toolbar-btn ${getViewer()?.getPlugin(TransformGizmoPlugin)?.transformMode === 'scale' ? 'active' : ''}`}
            title="Scale"
            style={{ width: '32px', height: '32px', padding: '0' }}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <path d="M21 3L3 21" />
              <path d="M21 15v6h-6" />
              <path d="M3 9V3h6" />
            </svg>
          </button>
        </div>
      </Show>

      <button onClick={handleResetView} class="toolbar-btn" title="Reset Camera View">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
        </svg>
      </button>

      <button
        onClick={() => {
          const p = getViewer()?.getPlugin(GridHelperPlugin);
          if (p) p.enabled = !p.enabled;
        }}
        class={() => `toolbar-btn ${getViewer()?.getPlugin(GridHelperPlugin)?.enabled ? 'active' : ''}`}
        title="Toggle Grid & Axes"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <path d="M9 3v18M15 3v18M3 9h18M3 15h18" />
        </svg>
      </button>

      <button
        onClick={() => {
          const p = getViewer()?.getPlugin(OrbitControlsPlugin);
          if (p) p.autoRotate = !p.autoRotate;
        }}
        class={() => `toolbar-btn ${getViewer()?.getPlugin(OrbitControlsPlugin)?.autoRotate ? 'active' : ''}`}
        title="Toggle Camera Auto-Rotate"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67" />
        </svg>
      </button>

      <button
        onClick={() => {
          const p = getViewer()?.getPlugin(EnvironmentPlugin);
          if (p) p.showEnvironment = !p.showEnvironment;
        }}
        class={() => `toolbar-btn ${getViewer()?.getPlugin(EnvironmentPlugin)?.showEnvironment ? 'active' : ''}`}
        title="Toggle Environment Lighting (IBL)"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
          <path d="M2 12h20" />
        </svg>
      </button>

      <button
        onClick={() => {
          const p = getViewer()?.getPlugin(EnvironmentPlugin);
          if (p) p.useEnvAsBackground = !p.useEnvAsBackground;
        }}
        class={() => `toolbar-btn ${getViewer()?.getPlugin(EnvironmentPlugin)?.useEnvAsBackground ? 'active' : ''}`}
        title="Toggle Environment Background"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <path d="M21 15l-5-5L5 21" />
        </svg>
      </button>

      <button
        onClick={handleToggle8thAR}
        class={() => `toolbar-btn toolbar-btn-ar ${viewerStore.isArActive ? 'ar-active' : ''}`}
        title={() => (viewerStore.isArActive ? 'Exit 8thAR Mode' : 'View Model in Physical Environment (8thAR)')}
        style={{
          background: () => (viewerStore.isArActive ? 'linear-gradient(135deg, #6366f1 0%, #a855f7 100%)' : ''),
          color: () => (viewerStore.isArActive ? '#ffffff' : ''),
          boxShadow: () => (viewerStore.isArActive ? '0 0 12px rgba(168, 85, 247, 0.6)' : ''),
        }}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
          <line x1="12" y1="22.08" x2="12" y2="12" />
        </svg>
        <span style={{ fontSize: '10px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px' }}>8thAR</span>
      </button>
    </div>
  );
};

export default Toolbar;
