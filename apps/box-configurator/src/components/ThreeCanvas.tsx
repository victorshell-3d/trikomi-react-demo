import { useEffect, useRef, useState } from 'react';
import { observer } from 'mobx-react-lite';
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
  modelManager,
  useViewerStore,
} from '@trikomi/core';
import { BoxPlugin } from '@trikomi/core/box';
import { boxConfigStore as configStore } from '@trikomi/core/box';
import { useViewerPlugins } from '../hooks/useViewerPlugins';
import { ManufacturingEstimatorOverlay } from './ManufacturingEstimatorOverlay';

declare global {
  interface Window {
    __BOX_CONFIG_STORE__?: typeof configStore;
    __THREE__?: typeof THREE;
  }
}

const ThreeCanvasToolbar = observer(({
  handleZoom,
  handleRecenterCamera,
  showEstimator,
  onToggleEstimator,
}: {
  handleZoom: (f: number) => void;
  handleRecenterCamera: () => void;
  showEstimator: boolean;
  onToggleEstimator: () => void;
}) => {
  const { viewer, gridHelperPlugin, envPlugin, exportPlugin, boxPlugin } = useViewerPlugins();
  const activeEnvPlugin = envPlugin ?? viewer?.getPlugin(EnvironmentPlugin) ?? null;
  const activeExportPlugin = exportPlugin ?? viewer?.getPlugin(ExportPlugin) ?? null;
  const showGrid = gridHelperPlugin?.enabled ?? false;
  const useEnvAsBackground = activeEnvPlugin?.useEnvAsBackground ?? false;

  useEffect(() => {
    const t = window.setTimeout(() => configStore.clearHistory(), 1500);
    return () => window.clearTimeout(t);
  }, []);
  const wireframe = boxPlugin?.wireframe ?? false;
  const showDimensions3D = boxPlugin?.showDimensions3D ?? false;

  return (
    <div
      className="three-canvas-toolbar"
      style={{
        position: 'absolute',
        bottom: 'max(16px, env(safe-area-inset-bottom, 0px))',
        left: '50%',
        transform: 'translateX(-50%)',
        maxWidth: 'calc(100% - 24px)',
        overflowX: 'auto',
        overflowY: 'hidden',
        whiteSpace: 'nowrap',
        scrollbarWidth: 'none',
        WebkitOverflowScrolling: 'touch',
        background: 'rgba(26, 29, 36, 0.85)',
        backdropFilter: 'blur(8px)',
        border: '1px solid var(--color-border)',
        borderRadius: '24px',
        padding: '6px 16px',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        boxShadow: '0 10px 25px -5px rgba(0,0,0,0.5)',
        zIndex: 5
      }}
    >
      {/* Zoom Out Button */}
      <button
        onClick={() => handleZoom(1.2)}
        title="Zoom Out"
        style={{
          background: 'transparent',
          border: 'none',
          color: 'var(--color-text-muted)',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '6px',
          borderRadius: '50%',
          outline: 'none'
        }}
        onMouseEnter={(e) => { e.currentTarget.style.color = 'white'; e.currentTarget.style.background = 'rgba(255,255,255,0.05)'; }}
        onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--color-text-muted)'; e.currentTarget.style.background = 'transparent'; }}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2.5" fill="none">
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      </button>

      {/* Zoom In Button */}
      <button
        onClick={() => handleZoom(0.8)}
        title="Zoom In"
        style={{
          background: 'transparent',
          border: 'none',
          color: 'var(--color-text-muted)',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '6px',
          borderRadius: '50%',
          outline: 'none'
        }}
        onMouseEnter={(e) => { e.currentTarget.style.color = 'white'; e.currentTarget.style.background = 'rgba(255,255,255,0.05)'; }}
        onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--color-text-muted)'; e.currentTarget.style.background = 'transparent'; }}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2.5" fill="none">
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      </button>

      {/* Vertical Divider */}
      <div style={{ width: '1px', height: '16px', background: 'var(--color-border)' }} />


      {/* Recenter Camera Button */}
      <button
        onClick={handleRecenterCamera}
        title="Recenter Camera"
        style={{
          background: 'transparent',
          border: 'none',
          color: 'var(--color-text-muted)',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '6px',
          borderRadius: '50%',
          outline: 'none'
        }}
        onMouseEnter={(e) => { e.currentTarget.style.color = 'white'; e.currentTarget.style.background = 'rgba(255,255,255,0.05)'; }}
        onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--color-text-muted)'; e.currentTarget.style.background = 'transparent'; }}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      </button>

      {/* Vertical Divider */}
      <div style={{ width: '1px', height: '16px', background: 'var(--color-border)' }} />


      {/* Toggle Grid Button */}
      <button
        onClick={() => {
          if (gridHelperPlugin) {
            gridHelperPlugin.enabled = !gridHelperPlugin.enabled;
          }
        }}
        title="Toggle Grid"
        style={{
          background: showGrid ? 'rgba(129, 140, 248, 0.15)' : 'transparent',
          border: '1px solid ' + (showGrid ? '#818cf8' : 'rgba(255,255,255,0.15)'),
          color: showGrid ? '#a5b4fc' : 'var(--color-text-muted)',
          padding: '6px',
          borderRadius: '50%',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'all 0.2s ease',
          outline: 'none'
        }}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2.5" fill="none">
          <path d="M3 3h18v18H3z" />
          <path d="M9 3v18M15 3v18M3 9h18M3 15h18" />
        </svg>
      </button>

      {/* Toggle Wireframe Button */}
      <button
        onClick={() => {
          if (boxPlugin) {
            boxPlugin.wireframe = !boxPlugin.wireframe;
          }
        }}
        title="Toggle Wireframe"
        style={{
          background: wireframe ? 'rgba(129, 140, 248, 0.15)' : 'transparent',
          border: '1px solid ' + (wireframe ? '#818cf8' : 'rgba(255,255,255,0.15)'),
          color: wireframe ? '#a5b4fc' : 'var(--color-text-muted)',
          padding: '6px',
          borderRadius: '50%',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'all 0.2s ease',
          outline: 'none'
        }}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2.2" fill="none">
          <polygon points="12 2 22 8.5 22 15.5 12 22 2 15.5 2 8.5 12 2" />
          <line x1="12" y1="2" x2="12" y2="22" />
          <line x1="2" y1="8.5" x2="22" y2="15.5" />
          <line x1="22" y1="8.5" x2="2" y2="15.5" />
        </svg>
      </button>

      {/* Toggle 3D Dimensions Button */}
      <button
        onClick={() => {
          if (boxPlugin) {
            boxPlugin.showDimensions3D = !boxPlugin.showDimensions3D;
          }
        }}
        title="Toggle 3D Piece Dimensions"
        style={{
          background: showDimensions3D ? 'rgba(96, 165, 250, 0.15)' : 'transparent',
          border: '1px solid ' + (showDimensions3D ? '#60a5fa' : 'rgba(255,255,255,0.15)'),
          color: showDimensions3D ? '#93c5fd' : 'var(--color-text-muted)',
          padding: '6px',
          borderRadius: '50%',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'all 0.2s ease',
          outline: 'none'
        }}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 6H3" />
          <path d="M6 3v6" />
          <path d="M18 3v6" />
          <path d="M3 18h18" />
          <path d="M6 15v6" />
          <path d="M18 15v6" />
        </svg>
      </button>

      {/* Toggle Environment / Transparent Background Button */}
      <button
        onClick={() => {
          const env = activeEnvPlugin ?? viewer?.getPlugin(EnvironmentPlugin);
          if (!env) return;
          const nextUseEnvBg = !env.useEnvAsBackground;
          env.useEnvAsBackground = nextUseEnvBg;
          if (!nextUseEnvBg) {
            env.backgroundColor = 'transparent';
          }
        }}
        title="Toggle Environment Background"
        style={{
          background: useEnvAsBackground ? 'rgba(129, 140, 248, 0.15)' : 'transparent',
          border: '1px solid ' + (useEnvAsBackground ? '#818cf8' : 'rgba(255,255,255,0.15)'),
          color: useEnvAsBackground ? '#a5b4fc' : 'var(--color-text-muted)',
          padding: '6px',
          borderRadius: '50%',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'all 0.2s ease',
          outline: 'none'
        }}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 17l10 5 10-5M2 12l10 5 10-5M12 2L2 7l10 5 10-5-10-5z" />
        </svg>
      </button>

      {/* Toggle Manufacturing & Cost Estimator Overlay */}
      <button
        onClick={onToggleEstimator}
        title="Toggle Manufacturing & Cost Estimator"
        style={{
          background: showEstimator ? 'rgba(129, 140, 248, 0.15)' : 'transparent',
          border: '1px solid ' + (showEstimator ? '#818cf8' : 'rgba(255,255,255,0.15)'),
          color: showEstimator ? '#a5b4fc' : 'var(--color-text-muted)',
          padding: '6px',
          borderRadius: '50%',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'all 0.2s ease',
          outline: 'none'
        }}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
          <line x1="8" y1="21" x2="16" y2="21" />
          <line x1="12" y1="17" x2="12" y2="21" />
        </svg>
      </button>

      {/* Vertical Divider */}
      <div style={{ width: '1px', height: '16px', background: 'var(--color-border)' }} />

      {/* Undo / Redo */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
        <button
          onClick={() => configStore.undo()}
          disabled={!configStore.canUndo}
          title="Undo (Ctrl+Z)"
          style={{
            background: 'transparent',
            border: '1px solid rgba(255,255,255,0.15)',
            color: configStore.canUndo ? 'var(--color-text)' : 'var(--color-text-muted)',
            opacity: configStore.canUndo ? 1 : 0.4,
            padding: '5px',
            borderRadius: '50%',
            cursor: configStore.canUndo ? 'pointer' : 'not-allowed',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            outline: 'none'
          }}
        >
          <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="9 14 4 9 9 4" />
            <path d="M20 20v-7a4 4 0 0 0-4-4H4" />
          </svg>
        </button>
        <button
          onClick={() => configStore.redo()}
          disabled={!configStore.canRedo}
          title="Redo (Ctrl+Y)"
          style={{
            background: 'transparent',
            border: '1px solid rgba(255,255,255,0.15)',
            color: configStore.canRedo ? 'var(--color-text)' : 'var(--color-text-muted)',
            opacity: configStore.canRedo ? 1 : 0.4,
            padding: '5px',
            borderRadius: '50%',
            cursor: configStore.canRedo ? 'pointer' : 'not-allowed',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            outline: 'none'
          }}
        >
          <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 14 20 9 15 4" />
            <path d="M4 20v-7a4 4 0 0 1 4-4h12" />
          </svg>
        </button>
      </div>

      {/* Clone Preset / Update Custom Preset */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
        {configStore.isCustomPreset(configStore.activeBoxTemplateId) && (
          <button
            onClick={() => {
              const active = configStore.boxTemplates.find((t) => t.id === configStore.activeBoxTemplateId);
              if (!active) return;
              const name = window.prompt('Update custom preset name:', active.name);
              if (!name) return;
              const saved = configStore.saveCustomPreset(name, active.id);
              const url = new URL(window.location.href);
              url.searchParams.set('template', saved.id);
              window.history.replaceState({}, '', url.toString());
            }}
            title="Update Custom Preset"
            style={{
              background: 'rgba(16, 185, 129, 0.15)',
              border: '1px solid #10b981',
              color: '#a7f3d0',
              padding: '5px 8px',
              borderRadius: '999px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '11px',
              fontWeight: 500,
              outline: 'none'
            }}
          >
            <svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
              <polyline points="17 21 17 13 7 13 7 21" />
              <polyline points="7 3 7 8 15 8" />
            </svg>
            Update
          </button>
        )}
        <button
          onClick={() => {
            const active = configStore.boxTemplates.find((t) => t.id === configStore.activeBoxTemplateId);
            const defaultName = active ? `${active.name} (Copy)` : 'Custom Box Preset';
            const name = window.prompt('Clone preset as:', defaultName);
            if (!name) return;
            const saved = configStore.saveCustomPreset(name);
            const url = new URL(window.location.href);
            url.searchParams.set('template', saved.id);
            window.history.replaceState({}, '', url.toString());
          }}
          title="Clone Preset as New Custom Preset"
          style={{
            background: 'rgba(99, 102, 241, 0.15)',
            border: '1px solid #6366f1',
            color: '#c7d2fe',
            padding: '5px 8px',
            borderRadius: '999px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            fontSize: '11px',
            fontWeight: 500,
            outline: 'none'
          }}
        >
          <svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
          </svg>
          Clone
        </button>
      </div>

      {/* Vertical Divider */}
      <div style={{ width: '1px', height: '16px', background: 'var(--color-border)' }} />

      {/* Switch Box Templates (Prev / Next) */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
        <button
          onClick={() => {
            const list = configStore.boxTemplates;
            if (!list.length) return;
            const idx = list.findIndex((t) => t.id === configStore.activeBoxTemplateId);
            const prevIdx = (idx - 1 + list.length) % list.length;
            const prevId = list[prevIdx].id;
            configStore.loadBoxTemplate(prevId);
            const url = new URL(window.location.href);
            url.searchParams.set('template', prevId);
            window.history.replaceState({}, '', url.toString());
          }}
          title="Previous Box Template"
          style={{
            background: 'transparent',
            border: '1px solid rgba(255,255,255,0.15)',
            color: 'var(--color-text-muted)',
            padding: '5px',
            borderRadius: '50%',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            outline: 'none'
          }}
        >
          <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>
        <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', minWidth: '34px', textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>
          {Math.max(1, configStore.boxTemplates.findIndex((t) => t.id === configStore.activeBoxTemplateId) + 1)}/{configStore.boxTemplates.length}
        </span>
        <button
          onClick={() => {
            const list = configStore.boxTemplates;
            if (!list.length) return;
            const idx = list.findIndex((t) => t.id === configStore.activeBoxTemplateId);
            const nextIdx = (idx + 1) % list.length;
            const nextId = list[nextIdx].id;
            configStore.loadBoxTemplate(nextId);
            const url = new URL(window.location.href);
            url.searchParams.set('template', nextId);
            window.history.replaceState({}, '', url.toString());
          }}
          title="Next Box Template"
          style={{
            background: 'transparent',
            border: '1px solid rgba(255,255,255,0.15)',
            color: 'var(--color-text-muted)',
            padding: '5px',
            borderRadius: '50%',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            outline: 'none'
          }}
        >
          <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>
      </div>

      {/* Vertical Divider */}
      <div style={{ width: '1px', height: '16px', background: 'var(--color-border)' }} />

      {/* Take Screenshot (PNG) */}
      <button
        onClick={() => (activeExportPlugin ?? viewer?.getPlugin(ExportPlugin))?.takeScreenshot()}
        title="Take PNG Screenshot"
        style={{
          background: 'rgba(34, 197, 94, 0.15)',
          border: '1px solid #22c55e',
          color: '#86efac',
          padding: '6px',
          borderRadius: '50%',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'all 0.2s ease',
          outline: 'none'
        }}
        onMouseEnter={(e) => { e.currentTarget.style.background = '#22c55e'; e.currentTarget.style.color = 'white'; }}
        onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(34, 197, 94, 0.15)'; e.currentTarget.style.color = '#86efac'; }}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
          <circle cx="12" cy="13" r="4"></circle>
        </svg>
      </button>

      {/* Export GLB */}
      <button
        onClick={() => (activeExportPlugin ?? viewer?.getPlugin(ExportPlugin))?.exportGLTF()}
        title="Export GLB Model"
        style={{
          background: 'rgba(255, 255, 255, 0.05)',
          border: '1px solid rgba(255, 255, 255, 0.15)',
          color: 'var(--color-text-muted)',
          padding: '6px',
          borderRadius: '50%',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'all 0.2s ease',
          outline: 'none'
        }}
        onMouseEnter={(e) => { e.currentTarget.style.color = 'white'; e.currentTarget.style.background = 'rgba(255,255,255,0.1)'; }}
        onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--color-text-muted)'; e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)'; }}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="21 15 16 10 5 21" />
          <path d="M12 2L2 7l10 5 10-5-10-5z" />
        </svg>
      </button>
    </div>
  );
});

export const ThreeCanvas = observer(() => {
  const viewerStore = useViewerStore();
  const containerRef = useRef<HTMLDivElement>(null);
  const [showEstimator, setShowEstimator] = useState(true);
  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
    if (!containerRef.current) return;
    let disposed = false;
    const loadedTextures: THREE.Texture[] = [];
    const addedLights: THREE.Light[] = [];

    // 1. Initialize Viewer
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
      }
    });
    window.__THREE_VIEWER_INSTANCE__ = viewer;
    window.__BOX_CONFIG_STORE__ = configStore;
    window.__THREE__ = THREE;

    // 2. Add Free Plugins
    const orbitPlugin = new OrbitControlsPlugin();
    viewer.addPlugin(orbitPlugin);
    if (orbitPlugin.controls) {
      orbitPlugin.controls.maxDistance = 80;
    }
    viewer.addPlugin(new CameraPlugin());
    viewer.addPlugin(new GridHelperPlugin());
    viewer.addPlugin(new CenterModelPlugin({ center: true, floor: true }));
    const boxPlugin = new BoxPlugin(configStore);
    viewer.addPlugin(boxPlugin);

    configStore.setViewerInstance(viewer);

    viewer.runtimeRoot.clear();
    viewer.runtimeRoot.add(modelManager.convert(boxPlugin.builder.root));
    orbitPlugin.resetView();
    if (orbitPlugin.controls) {
      const t = orbitPlugin.controls.target;
      viewer.camera.position.set(
        t.x - (viewer.camera.position.x - t.x),
        viewer.camera.position.y,
        t.z - (viewer.camera.position.z - t.z)
      );
      orbitPlugin.controls.update();
    }
    requestAnimationFrame(() => {
      if (!disposed) setIsInitializing(false);
    });

    const resizeObserver = new ResizeObserver(() => {
      if (viewer && typeof viewer.handleResize === 'function') {
        viewer.handleResize();
      }
    });
    resizeObserver.observe(containerRef.current);

    return () => {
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
  }, [viewerStore]);

  const handleZoom = (factor: number) => {
    const viewer = viewerStore.viewer;
    if (!viewer) return;
    const orbitPlugin = viewer.getPlugin(OrbitControlsPlugin);
    const controls = orbitPlugin?.controls;
    if (controls) {
      const cam = viewer.camera;
      const target = controls.target;
      const dir = new THREE.Vector3().subVectors(cam.position, target);
      cam.position.copy(target).addScaledVector(dir, factor);
      controls.update();
    }
  };

  const handleRecenterCamera = () => {
    const viewer = viewerStore.viewer;
    const boxPlugin = viewer?.getPlugin(BoxPlugin);
    if (!viewer || !boxPlugin) return;

    const centerPlugin = viewer.getPlugin(CenterModelPlugin);
    if (centerPlugin) {
      centerPlugin.center(boxPlugin.builder.root);
    }

    const postBox = new THREE.Box3().setFromObject(boxPlugin.builder.root);
    if (!postBox.isEmpty()) {
      const postCenter = new THREE.Vector3();
      postBox.getCenter(postCenter);

      viewer.camera.position.copy(postCenter).add(new THREE.Vector3(-3, 3, -5));

      const orbitPlugin = viewer.getPlugin(OrbitControlsPlugin);
      const controls = orbitPlugin?.controls;
      if (controls) {
        controls.target.copy(postCenter);
        controls.update();
      } else {
        viewer.camera.lookAt(postCenter);
      }
    } else {
      viewer.camera.position.set(-3, 3, -5);
      viewer.camera.lookAt(0, 0, 0);
    }
  };

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', background: 'radial-gradient(circle at center, #ffffff 0%, #e2e8f0 100%)' }}>
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />

      {isInitializing && (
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

      <ThreeCanvasToolbar
        handleZoom={handleZoom}
        handleRecenterCamera={handleRecenterCamera}
        showEstimator={showEstimator}
        onToggleEstimator={() => setShowEstimator((v) => !v)}
      />
      {showEstimator && <ManufacturingEstimatorOverlay />}
    </div>
  );
});
