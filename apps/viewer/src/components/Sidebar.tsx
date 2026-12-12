import React from 'react';
import { observer } from 'mobx-react-lite';
import { useViewerStore, ProgressiveShadowPlugin, BloomPlugin, SSRPlugin, SSGIPlugin, CinematicPlugin, DOFPlugin, EnvironmentPlugin, CameraPlugin, GLTFPlugin } from '@trikomi/core';
import { SceneGraphNode } from './SceneGraphNode';

export const Sidebar: React.FC = observer(() => {
  const viewerStore = useViewerStore();
  const progressiveShadowPlugin = viewerStore.viewer?.getPlugin(ProgressiveShadowPlugin);
  const bloomPlugin = viewerStore.viewer?.getPlugin(BloomPlugin);
  const ssrPlugin = viewerStore.viewer?.getPlugin(SSRPlugin);
  const ssgiPlugin = viewerStore.viewer?.getPlugin(SSGIPlugin);
  const cinematicPlugin = viewerStore.viewer?.getPlugin(CinematicPlugin);
  const dofPlugin = viewerStore.viewer?.getPlugin(DOFPlugin);
  const envPlugin = viewerStore.viewer?.getPlugin(EnvironmentPlugin);
  const cameraPlugin = viewerStore.viewer?.getPlugin(CameraPlugin);
  const runtimeRoot = viewerStore.viewer?.runtimeRoot;
  const [lightIntensity, setLightIntensity] = React.useState(viewerStore.viewer?.lightIntensity ?? 2.0);
  if (!viewerStore.showSidebar) return null;

  // React to sceneGraphVersion changes to re-render the tree root when objects are added/removed
  const __version = viewerStore.sceneGraphVersion;

  return (
    <div className="sidebar-container">
      <div className="sidebar-header" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <img src={`${import.meta.env.BASE_URL}logos/trikomi.png`} style={{ height: '36px', width: 'auto', objectFit: 'contain' }} alt="Viewer Logo" />
        <div>
          <h2 className="title-gradient" style={{ margin: 0, fontSize: '1.25rem', lineHeight: 1.1 }}>Trikomi 3D Viewer</h2>
          <span className="subtitle" style={{ margin: 0 }}>Powered by @trikomi/core</span>
        </div>
      </div>

      <hr className="divider" />

      {/* Model Info Section */}
      <div className="section">
        <span className="section-label">Active Model</span>
        <div className="model-badge">
          <div className="status-indicator active" />
          <span className="model-name">{runtimeRoot?.object?.name || 'Scene Root'}</span>
        </div>
        {viewerStore.loadingProgress < 100 && (
          <div className="progress-bar-container">
            <div className="progress-bar-fill" style={{ width: `${viewerStore.loadingProgress}%` }} />
            <span className="progress-text">Loading Assets: {viewerStore.loadingProgress}%</span>
          </div>
        )}
      </div>

      {/* Scene Graph Explorer */}
      {runtimeRoot?.object && (
        <div className="section">
          <span className="section-label">Scene Hierarchy</span>
          <div style={{
            maxHeight: '300px',
            overflowY: 'auto',
            background: 'rgba(0,0,0,0.2)',
            borderRadius: '6px',
            padding: '8px 4px',
            marginTop: '8px',
            border: '1px solid rgba(255,255,255,0.05)'
          }}>
            {runtimeRoot.object.children
              .filter(
                (child) =>
                  !('isLight' in child && child.isLight) &&
                  !('isCamera' in child && child.isCamera) &&
                  child.type !== 'GridHelper' &&
                  child.type !== 'AxesHelper' &&
                  child.name !== 'Floor' &&
                  child.name !== 'FloorShadow' &&
                  !child.name.startsWith('ProgressiveShadow')
              )
              .map((child) => (
                <SceneGraphNode key={child.uuid} node={child} />
              ))}
          </div>
        </div>
      )}

      {/* Environment & Lighting Controls (IBL) */}
      <div className="section">
        <span className="section-label">Environment (HDRI)</span>
        
        <div className="toggle-row">
          <span>Show Environment</span>
          <button
            onClick={() => {
              if (envPlugin) {
                envPlugin.showEnvironment = !envPlugin.showEnvironment;
              }
            }}
            className={`toggle-btn ${envPlugin?.showEnvironment ? 'active' : ''}`}
          >
            {envPlugin?.showEnvironment ? 'ON' : 'OFF'}
          </button>
        </div>

        {envPlugin?.showEnvironment && (
          <div className="ssgi-params-panel">
            <div className="toggle-row" style={{ marginBottom: '8px' }}>
              <span>Use as Background</span>
              <button
                onClick={() => {
                  envPlugin.useEnvAsBackground = !envPlugin.useEnvAsBackground;
                }}
                className={`toggle-btn ${envPlugin.useEnvAsBackground ? 'active' : ''}`}
              >
                {envPlugin.useEnvAsBackground ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="control-header">
              <span className="param-label">Rotation</span>
              <span className="value-label">{(envPlugin.rotation * (180 / Math.PI)).toFixed(0)}°</span>
            </div>
            <input
              type="range"
              min="0"
              max={Math.PI * 2}
              step="0.01"
              value={envPlugin.rotation}
              onChange={(e) => {
                envPlugin.rotation = parseFloat(e.target.value);
              }}
              className="slider"
            />

            <div className="control-header" style={{ marginTop: '8px' }}>
              <span className="param-label">Intensity</span>
              <span className="value-label">{envPlugin.intensity.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min="0"
              max="5"
              step="0.1"
              value={envPlugin.intensity}
              onChange={(e) => {
                envPlugin.intensity = parseFloat(e.target.value);
              }}
              className="slider"
            />

            {envPlugin.useEnvAsBackground && (
              <>
                <div className="control-header" style={{ marginTop: '8px' }}>
                  <span className="param-label">BG Blurriness</span>
                  <span className="value-label">{envPlugin.blur.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={envPlugin.blur}
                  onChange={(e) => {
                    envPlugin.blur = parseFloat(e.target.value);
                  }}
                  className="slider"
                />
              </>
            )}
          </div>
        )}
      </div>

      {/* Lighting Controls */}
      <div className="section">
        <div className="control-header">
          <span className="section-label">Direct Light Intensity</span>
          <span className="value-label">{lightIntensity.toFixed(1)}x</span>
        </div>
        <input
          type="range"
          min="0"
          max="4"
          step="0.1"
          value={lightIntensity}
          onChange={(e) => {
            const val = parseFloat(e.target.value);
            setLightIntensity(val);
            if (viewerStore.viewer) {
              viewerStore.viewer.lightIntensity = val;
            }
          }}
          className="slider"
        />
      </div>

      {/* Camera & Lens */}
      <div className="section">
        <span className="section-label">Camera & Lens</span>
        <div className="control-header">
          <span className="param-label">Field of View</span>
          <span className="value-label">{cameraPlugin?.fov ?? 45}°</span>
        </div>
        <input
          type="range"
          min="20"
          max="120"
          step="1"
          value={cameraPlugin?.fov ?? 45}
          onChange={(e) => {
            if (cameraPlugin) {
              cameraPlugin.fov = parseInt(e.target.value);
            }
          }}
          className="slider"
        />

        <div className="toggle-row" style={{ marginTop: '8px' }}>
          <span>Depth of Field (Bokeh)</span>
          <button
            onClick={() => {
              if (dofPlugin) {
                dofPlugin.enabled = !dofPlugin.enabled;
              }
            }}
            className={`toggle-btn ${dofPlugin?.enabled ? 'active' : ''}`}
          >
            {dofPlugin?.enabled ? 'ON' : 'OFF'}
          </button>
        </div>

        {dofPlugin?.enabled && (
          <div className="ssgi-params-panel">
            <div className="control-header">
              <span className="param-label">Focus Distance</span>
              <span className="value-label">{dofPlugin.focusDistance.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min="0.1"
              max="50"
              step="0.1"
              value={dofPlugin.focusDistance}
              onChange={(e) => {
                dofPlugin.focusDistance = parseFloat(e.target.value);
              }}
              className="slider"
            />

            <div className="control-header" style={{ marginTop: '8px' }}>
              <span className="param-label">Focal Length</span>
              <span className="value-label">{dofPlugin.focalLength.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min="1"
              max="50"
              step="1"
              value={dofPlugin.focalLength}
              onChange={(e) => {
                dofPlugin.focalLength = parseFloat(e.target.value);
              }}
              className="slider"
            />

            <div className="control-header" style={{ marginTop: '8px' }}>
              <span className="param-label">Bokeh Scale</span>
              <span className="value-label">{dofPlugin.bokehScale.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min="1"
              max="20"
              step="0.5"
              value={dofPlugin.bokehScale}
              onChange={(e) => {
                dofPlugin.bokehScale = parseFloat(e.target.value);
              }}
              className="slider"
            />
          </div>
        )}
      </div>





      {/* SSGI Controls */}
      <div className="section">
        <span className="section-label">Screen Space Global Illumination</span>

        <div className="toggle-row">
          <span>Enable SSGI (WebGPU)</span>
          <button
            onClick={() => {
              if (ssgiPlugin) {
                ssgiPlugin.enabled = !ssgiPlugin.enabled;
              }
            }}
            className={`toggle-btn ${ssgiPlugin?.enabled ? 'active' : ''}`}
          >
            {ssgiPlugin?.enabled ? 'ON' : 'OFF'}
          </button>
        </div>

        {ssgiPlugin?.enabled && (
          <div className="ssgi-params-panel" id="ssgi-params">
            <div className="control-header">
              <span className="param-label">Slice Count</span>
              <span className="value-label">{ssgiPlugin.sliceCount}</span>
            </div>
            <input
              type="range"
              min="1"
              max="4"
              step="1"
              value={ssgiPlugin.sliceCount}
              onChange={(e) => {
                ssgiPlugin.sliceCount = parseInt(e.target.value);
              }}
              className="slider"
            />

            <div className="control-header" style={{ marginTop: '8px' }}>
              <span className="param-label">Step Count</span>
              <span className="value-label">{ssgiPlugin.stepCount}</span>
            </div>
            <input
              type="range"
              min="1"
              max="32"
              step="1"
              value={ssgiPlugin.stepCount}
              onChange={(e) => {
                ssgiPlugin.stepCount = parseInt(e.target.value);
              }}
              className="slider"
            />

            <div className="control-header" style={{ marginTop: '8px' }}>
              <span className="param-label">Radius</span>
              <span className="value-label">{ssgiPlugin.radius}</span>
            </div>
            <input
              type="range"
              min="1"
              max="25"
              step="1"
              value={ssgiPlugin.radius}
              onChange={(e) => {
                ssgiPlugin.radius = parseInt(e.target.value);
              }}
              className="slider"
            />

            <div className="control-header" style={{ marginTop: '8px' }}>
              <span className="param-label">Thickness</span>
              <span className="value-label">{ssgiPlugin.thickness.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.01"
              max="10"
              step="0.05"
              value={ssgiPlugin.thickness}
              onChange={(e) => {
                ssgiPlugin.thickness = parseFloat(e.target.value);
              }}
              className="slider"
            />

            <div className="control-header" style={{ marginTop: '8px' }}>
              <span className="param-label">GI Intensity</span>
              <span className="value-label">{ssgiPlugin.giIntensity.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min="0"
              max="10"
              step="0.1"
              value={ssgiPlugin.giIntensity}
              onChange={(e) => {
                ssgiPlugin.giIntensity = parseFloat(e.target.value);
              }}
              className="slider"
            />

            <div className="control-header" style={{ marginTop: '8px' }}>
              <span className="param-label">AO Intensity</span>
              <span className="value-label">{ssgiPlugin.aoIntensity.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min="0"
              max="4"
              step="0.1"
              value={ssgiPlugin.aoIntensity}
              onChange={(e) => {
                ssgiPlugin.aoIntensity = parseFloat(e.target.value);
              }}
              className="slider"
            />

            <div className="toggle-row" style={{ marginTop: '12px' }}>
              <span>Temporal Filtering (TRAA)</span>
              <button
                onClick={() => {
                  ssgiPlugin.temporalFiltering = !ssgiPlugin.temporalFiltering;
                }}
                className={`toggle-btn ${ssgiPlugin.temporalFiltering ? 'active' : ''}`}
              >
                {ssgiPlugin.temporalFiltering ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* SSR Controls */}
      <div className="section">
        <span className="section-label">Screen Space Reflections (SSR)</span>

        <div className="toggle-row">
          <span>Enable SSR</span>
          <button
            onClick={() => {
              if (ssrPlugin) {
                ssrPlugin.enabled = !ssrPlugin.enabled;
              }
            }}
            className={`toggle-btn ${ssrPlugin?.enabled ? 'active' : ''}`}
          >
            {ssrPlugin?.enabled ? 'ON' : 'OFF'}
          </button>
        </div>

        {ssrPlugin?.enabled && (
          <div className="ssgi-params-panel" id="ssr-params">
            <div className="control-header">
              <span className="param-label">Max Distance</span>
              <span className="value-label">{ssrPlugin.maxDistance.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.1"
              max="5.0"
              step="0.1"
              value={ssrPlugin.maxDistance}
              onChange={(e) => {
                ssrPlugin.maxDistance = parseFloat(e.target.value);
              }}
              className="slider"
            />

            <div className="control-header" style={{ marginTop: '8px' }}>
              <span className="param-label">Opacity</span>
              <span className="value-label">{ssrPlugin.opacity.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.0"
              max="1.0"
              step="0.05"
              value={ssrPlugin.opacity}
              onChange={(e) => {
                ssrPlugin.opacity = parseFloat(e.target.value);
              }}
              className="slider"
            />

            <div className="control-header" style={{ marginTop: '8px' }}>
              <span className="param-label">Thickness</span>
              <span className="value-label">{ssrPlugin.thickness.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.01"
              max="1.0"
              step="0.01"
              value={ssrPlugin.thickness}
              onChange={(e) => {
                ssrPlugin.thickness = parseFloat(e.target.value);
              }}
              className="slider"
            />
          </div>
        )}
      </div>

      {/* Bloom Controls */}
      <div className="section">
        <span className="section-label">Bloom Post-Processing</span>

        <div className="toggle-row">
          <span>Enable Bloom</span>
          <button
            onClick={() => {
              if (bloomPlugin) {
                bloomPlugin.enabled = !bloomPlugin.enabled;
              }
            }}
            className={`toggle-btn ${bloomPlugin?.enabled ? 'active' : ''}`}
          >
            {bloomPlugin?.enabled ? 'ON' : 'OFF'}
          </button>
        </div>

        {bloomPlugin?.enabled && (
          <div className="ssgi-params-panel" id="bloom-params">
            <div className="control-header">
              <span className="param-label">Strength</span>
              <span className="value-label">{bloomPlugin.strength.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.0"
              max="3.0"
              step="0.05"
              value={bloomPlugin.strength}
              onChange={(e) => {
                bloomPlugin.strength = parseFloat(e.target.value);
              }}
              className="slider"
            />

            <div className="control-header" style={{ marginTop: '8px' }}>
              <span className="param-label">Radius</span>
              <span className="value-label">{bloomPlugin.radius.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.0"
              max="1.0"
              step="0.05"
              value={bloomPlugin.radius}
              onChange={(e) => {
                bloomPlugin.radius = parseFloat(e.target.value);
              }}
              className="slider"
            />

            <div className="control-header" style={{ marginTop: '8px' }}>
              <span className="param-label">Threshold</span>
              <span className="value-label">{bloomPlugin.threshold.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.0"
              max="2.0"
              step="0.05"
              value={bloomPlugin.threshold}
              onChange={(e) => {
                bloomPlugin.threshold = parseFloat(e.target.value);
              }}
              className="slider"
            />

            <div className="control-header" style={{ marginTop: '8px' }}>
              <span className="param-label">Smooth Width</span>
              <span className="value-label">{bloomPlugin.smoothWidth.toFixed(3)}</span>
            </div>
            <input
              type="range"
              min="0.0"
              max="0.5"
              step="0.005"
              value={bloomPlugin.smoothWidth}
              onChange={(e) => {
                bloomPlugin.smoothWidth = parseFloat(e.target.value);
              }}
              className="slider"
            />
          </div>
        )}
      </div>
      
      {/* Cinematic Post-Processing Controls */}
      <div className="section">
        <span className="section-label">Cinematic Post-Processing</span>

        <div className="toggle-row">
          <span>Enable Cinematic Effects</span>
          <button
            onClick={() => {
              if (cinematicPlugin) {
                cinematicPlugin.enabled = !cinematicPlugin.enabled;
              }
            }}
            className={`toggle-btn ${cinematicPlugin?.enabled ? 'active' : ''}`}
          >
            {cinematicPlugin?.enabled ? 'ON' : 'OFF'}
          </button>
        </div>

        {cinematicPlugin?.enabled && (
          <div className="ssgi-params-panel" id="cinematic-params">
            <div className="control-header">
              <span className="param-label">Vignette Intensity</span>
              <span className="value-label">{cinematicPlugin.vignette.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.0"
              max="2.0"
              step="0.05"
              value={cinematicPlugin.vignette}
              onChange={(e) => {
                cinematicPlugin.vignette = parseFloat(e.target.value);
              }}
              className="slider"
            />

            <div className="control-header" style={{ marginTop: '8px' }}>
              <span className="param-label">Chromatic Aberration</span>
              <span className="value-label">{cinematicPlugin.aberration.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.0"
              max="2.0"
              step="0.05"
              value={cinematicPlugin.aberration}
              onChange={(e) => {
                cinematicPlugin.aberration = parseFloat(e.target.value);
              }}
              className="slider"
            />

            <div className="control-header" style={{ marginTop: '8px' }}>
              <span className="param-label">Film Grain Intensity</span>
              <span className="value-label">{cinematicPlugin.grain.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.0"
              max="1.0"
              step="0.01"
              value={cinematicPlugin.grain}
              onChange={(e) => {
                cinematicPlugin.grain = parseFloat(e.target.value);
              }}
              className="slider"
            />

            <div className="control-header" style={{ marginTop: '8px' }}>
              <span className="param-label">Exposure (Color Grading)</span>
              <span className="value-label">{cinematicPlugin.exposure.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.0"
              max="3.0"
              step="0.05"
              value={cinematicPlugin.exposure}
              onChange={(e) => {
                cinematicPlugin.exposure = parseFloat(e.target.value);
              }}
              className="slider"
            />

            <div className="control-header" style={{ marginTop: '8px' }}>
              <span className="param-label">Contrast (Color Grading)</span>
              <span className="value-label">{cinematicPlugin.contrast.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.0"
              max="3.0"
              step="0.05"
              value={cinematicPlugin.contrast}
              onChange={(e) => {
                cinematicPlugin.contrast = parseFloat(e.target.value);
              }}
              className="slider"
            />

            <div className="control-header" style={{ marginTop: '8px' }}>
              <span className="param-label">Saturation (Color Grading)</span>
              <span className="value-label">{cinematicPlugin.saturation.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.0"
              max="3.0"
              step="0.05"
              value={cinematicPlugin.saturation}
              onChange={(e) => {
                cinematicPlugin.saturation = parseFloat(e.target.value);
              }}
              className="slider"
            />

            <div className="toggle-row" style={{ marginTop: '12px' }}>
              <span className="param-label">Enable 3D LUT (Remy 24)</span>
              <label className="switch">
                <input
                  type="checkbox"
                  checked={cinematicPlugin.lutEnabled}
                  onChange={(e) => {
                    cinematicPlugin.lutEnabled = e.target.checked;
                  }}
                />
                <span className="slider-round"></span>
              </label>
            </div>

            {cinematicPlugin.lutEnabled && (
              <>
                <div className="control-header" style={{ marginTop: '8px' }}>
                  <span className="param-label">3D LUT Intensity</span>
                  <span className="value-label">{cinematicPlugin.lutIntensity.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="0.0"
                  max="1.0"
                  step="0.05"
                  value={cinematicPlugin.lutIntensity}
                  onChange={(e) => {
                    cinematicPlugin.lutIntensity = parseFloat(e.target.value);
                  }}
                  className="slider"
                />
              </>
            )}
          </div>
        )}
      </div>

      {/* Progressive Shadow Map Controls */}
      <div className="section">
        <span className="section-label">Progressive Shadow Map</span>

        <div className="toggle-row">
          <span>Enable Progressive Shadows</span>
          <button
            onClick={() => {
              if (progressiveShadowPlugin) {
                progressiveShadowPlugin.enabled = !progressiveShadowPlugin.enabled;
              }
            }}
            className={`toggle-btn ${progressiveShadowPlugin?.enabled ? 'active' : ''}`}
          >
            {progressiveShadowPlugin?.enabled ? 'ON' : 'OFF'}
          </button>
        </div>

        {progressiveShadowPlugin?.enabled && (
          <div className="ssgi-params-panel" id="progressive-shadow-params">
            <div className="control-header">
              <span className="param-label">Blend Window</span>
              <span className="value-label">{progressiveShadowPlugin.blendWindow}</span>
            </div>
            <input
              type="range"
              min="1"
              max="500"
              step="1"
              value={progressiveShadowPlugin.blendWindow}
              onChange={(e) => {
                progressiveShadowPlugin.blendWindow = parseInt(e.target.value);
              }}
              className="slider"
            />

            <div className="control-header" style={{ marginTop: '8px' }}>
              <span className="param-label">Light Radius</span>
              <span className="value-label">{progressiveShadowPlugin.lightRadius}</span>
            </div>
            <input
              type="range"
              min="0"
              max="200"
              step="5"
              value={progressiveShadowPlugin.lightRadius}
              onChange={(e) => {
                progressiveShadowPlugin.lightRadius = parseInt(e.target.value);
              }}
              className="slider"
            />

            <div className="control-header" style={{ marginTop: '8px' }}>
              <span className="param-label">Ambient Weight (AO)</span>
              <span className="value-label">{progressiveShadowPlugin.ambientWeight.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={progressiveShadowPlugin.ambientWeight}
              onChange={(e) => {
                progressiveShadowPlugin.ambientWeight = parseFloat(e.target.value);
              }}
              className="slider"
            />

            <div className="toggle-row" style={{ marginTop: '12px' }}>
              <span>Blur Edges</span>
              <button
                onClick={() => {
                  progressiveShadowPlugin.blurEdges = !progressiveShadowPlugin.blurEdges;
                }}
                className={`toggle-btn ${progressiveShadowPlugin.blurEdges ? 'active' : ''}`}
              >
                {progressiveShadowPlugin.blurEdges ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="sidebar-footer">
        <div className="footer-stats">
          <span>Engine: Three.js r165</span>
          <span>State: MobX 6</span>
        </div>
      </div>
    </div>
  );
});
export default Sidebar;
