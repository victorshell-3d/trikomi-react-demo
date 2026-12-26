import { createState, watch } from '@trikomi/core/ui';
import { getViewerPlugins } from '../../hooks/useViewerPlugins';

function StudioEnvironmentCard() {
  const state = createState({
    lightIntensity: getViewerPlugins().viewer?.lightIntensity ?? 1.0,
  });

  watch(
    () => getViewerPlugins().viewer,
    (viewer) => {
      if (viewer) {
        state.lightIntensity = viewer.lightIntensity;
      }
    },
    { immediate: true }
  );

  return (
    <div className="control-card">
      <div className="control-card-title">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="5" />
          <line x1="12" y1="1" x2="12" y2="3" />
          <line x1="12" y1="21" x2="12" y2="23" />
          <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
          <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
          <line x1="1" y1="12" x2="3" y2="12" />
          <line x1="21" y1="12" x2="23" y2="12" />
          <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
          <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
        </svg>
        Studio Environment
      </div>

      <div className="control-group">
        <label>Direct Light Intensity</label>
        <input
          type="range"
          min="0.5"
          max="4.0"
          step="0.1"
          value={() => state.lightIntensity}
          onInput={(e) => {
            const val = parseFloat((e.currentTarget as HTMLInputElement).value);
            state.lightIntensity = val;
            const { viewer } = getViewerPlugins();
            if (viewer) viewer.lightIntensity = val;
          }}
        />
      </div>

      <div className="control-group">
        <label>Reflected Light Intensity</label>
        <input
          type="range"
          min="0.0"
          max="3.0"
          step="0.1"
          value={() => getViewerPlugins().envPlugin?.intensity ?? 1.0}
          onInput={(e) => {
            const { envPlugin } = getViewerPlugins();
            if (envPlugin) envPlugin.intensity = parseFloat((e.currentTarget as HTMLInputElement).value);
          }}
        />
      </div>

      <div className="control-group">
        <label>Reflected Light Angle</label>
        <input
          type="range"
          min="0"
          max="360"
          step="5"
          value={() => Math.round(((getViewerPlugins().envPlugin?.rotation ?? 0) * 180) / Math.PI)}
          onInput={(e) => {
            const { envPlugin } = getViewerPlugins();
            if (envPlugin) envPlugin.rotation = (parseFloat((e.currentTarget as HTMLInputElement).value) * Math.PI) / 180;
          }}
        />
      </div>

      <div className="control-group">
        <label>Camera Field of View</label>
        <input
          type="range"
          min="20"
          max="90"
          step="1"
          value={() => getViewerPlugins().cameraPlugin?.fov ?? 45}
          onInput={(e) => {
            const { cameraPlugin } = getViewerPlugins();
            if (cameraPlugin) cameraPlugin.fov = parseInt((e.currentTarget as HTMLInputElement).value, 10);
          }}
        />
      </div>

      <div className="toggle-switch-container">
        <span className="toggle-switch-label">Auto-Rotate View</span>
        <label className="toggle-switch">
          <input
            type="checkbox"
            checked={() => getViewerPlugins().orbitControlsPlugin?.autoRotate ?? false}
            onChange={(e) => {
              const { orbitControlsPlugin } = getViewerPlugins();
              if (orbitControlsPlugin) orbitControlsPlugin.autoRotate = (e.currentTarget as HTMLInputElement).checked;
            }}
          />
          <span className="toggle-slider"></span>
        </label>
      </div>

      <div className="toggle-switch-container">
        <span className="toggle-switch-label">Floor Grid</span>
        <label className="toggle-switch">
          <input
            type="checkbox"
            checked={() => getViewerPlugins().gridHelperPlugin?.enabled ?? false}
            onChange={(e) => {
              const { gridHelperPlugin } = getViewerPlugins();
              if (gridHelperPlugin) gridHelperPlugin.enabled = (e.currentTarget as HTMLInputElement).checked;
            }}
          />
          <span className="toggle-slider"></span>
        </label>
      </div>
    </div>
  );
}

function AdvancedShadersCard() {
  return (
    <div className="control-card">
      <div className="control-card-title">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="12 2 2 22 22 22 12 2" />
        </svg>
        Advanced Shaders & Effects
      </div>

      <div className="toggle-switch-container">
        <span className="toggle-switch-label">Soft Shadows</span>
        <label className="toggle-switch">
          <input
            type="checkbox"
            checked={() => getViewerPlugins().progressiveShadowPlugin?.enabled ?? true}
            onChange={(e) => {
              const { progressiveShadowPlugin } = getViewerPlugins();
              if (progressiveShadowPlugin) progressiveShadowPlugin.enabled = (e.currentTarget as HTMLInputElement).checked;
            }}
          />
          <span className="toggle-slider"></span>
        </label>
      </div>

      {() => {
        const progressiveShadowPlugin = getViewerPlugins().progressiveShadowPlugin;
        if (!progressiveShadowPlugin?.enabled) return null;
        return (
          <div className="control-group">
            <label>{() => `Shadow Strength (${progressiveShadowPlugin.opacity.toFixed(2)})`}</label>
            <input
              type="range"
              min="0.0"
              max="1.0"
              step="0.05"
              value={() => progressiveShadowPlugin.opacity}
              onInput={(e) => {
                progressiveShadowPlugin.opacity = parseFloat((e.currentTarget as HTMLInputElement).value);
              }}
            />
          </div>
        );
      }}

      <div className="toggle-switch-container">
        <span className="toggle-switch-label">Floor Reflection</span>
        <label className="toggle-switch">
          <input
            type="checkbox"
            checked={() => getViewerPlugins().floorPlugin?.enabled ?? true}
            onChange={(e) => {
              const { floorPlugin } = getViewerPlugins();
              if (floorPlugin) floorPlugin.enabled = (e.currentTarget as HTMLInputElement).checked;
            }}
          />
          <span className="toggle-slider"></span>
        </label>
      </div>

      {() => {
        const floorPlugin = getViewerPlugins().floorPlugin;
        if (!floorPlugin?.enabled) return null;
        return (
          <div className="control-group">
            <label>{() => `Reflection Strength (${floorPlugin.reflectionOpacity.toFixed(2)})`}</label>
            <input
              type="range"
              min="0.0"
              max="1.0"
              step="0.05"
              value={() => floorPlugin.reflectionOpacity}
              onInput={(e) => {
                floorPlugin.reflectionOpacity = parseFloat((e.currentTarget as HTMLInputElement).value);
              }}
            />
          </div>
        );
      }}

      <div className="toggle-switch-container">
        <span className="toggle-switch-label">Global Illumination (SSGI)</span>
        <label className="toggle-switch">
          <input
            type="checkbox"
            checked={() => getViewerPlugins().ssgiPlugin?.enabled ?? false}
            onChange={(e) => {
              const { ssgiPlugin } = getViewerPlugins();
              if (ssgiPlugin) ssgiPlugin.enabled = (e.currentTarget as HTMLInputElement).checked;
            }}
          />
          <span className="toggle-slider"></span>
        </label>
      </div>
    </div>
  );
}

function CameraViewportsCard() {
  const snapCamera = (view: 'reset' | 'X' | '-X' | 'Y' | '-Y' | 'Z' | '-Z') => {
    const { orbitControlsPlugin } = getViewerPlugins();
    if (!orbitControlsPlugin) return;
    if (view === 'reset') orbitControlsPlugin.resetView();
    else orbitControlsPlugin.setView(view);
  };

  return (
    <div className="control-card">
      <div className="control-card-title">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
          <circle cx="12" cy="13" r="4"></circle>
        </svg>
        Camera Viewports
      </div>
      <div className="camera-grid">
        <button className="camera-btn" onClick={() => snapCamera('reset')}>Perspective</button>
        <button className="camera-btn" onClick={() => snapCamera('Y')}>Top View</button>
        <button className="camera-btn" onClick={() => snapCamera('Z')}>Front View</button>
        <button className="camera-btn" onClick={() => snapCamera('X')}>Side View</button>
      </div>
    </div>
  );
}

export function RenderTab() {
  return (
    <>
      <StudioEnvironmentCard />
      <AdvancedShadersCard />
      <CameraViewportsCard />
    </>
  );
}
