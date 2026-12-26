import { createState, For, Show } from '@trikomi/core/ui';
import { getViewerPlugins } from '../hooks/useViewerPlugins';
import { viewerStore } from '../store';
import { SceneGraphNode } from './SceneGraphNode';

function ToggleRow(props: {
  label: string;
  checked: () => boolean;
  onToggle: () => void;
  style?: Record<string, string>;
}) {
  return (
    <div class="toggle-row" style={props.style}>
      <span>{props.label}</span>
      <button
        onClick={props.onToggle}
        class={() => `toggle-btn ${props.checked() ? 'active' : ''}`}
      >
        {() => (props.checked() ? 'ON' : 'OFF')}
      </button>
    </div>
  );
}

function SliderRow(props: {
  label: string;
  valueText: () => string;
  min: number;
  max: number;
  step: number;
  value: () => number;
  onInput: (val: number) => void;
  style?: Record<string, string>;
}) {
  return (
    <>
      <div class="control-header" style={props.style}>
        <span class="param-label">{props.label}</span>
        <span class="value-label">{props.valueText}</span>
      </div>
      <input
        type="range"
        min={String(props.min)}
        max={String(props.max)}
        step={String(props.step)}
        value={() => String(props.value())}
        onInput={(e) => {
          if (e.target instanceof HTMLInputElement) {
            props.onInput(parseFloat(e.target.value));
          }
        }}
        class="slider"
      />
    </>
  );
}

export const Sidebar = () => {
  const state = createState({
    lightIntensity: viewerStore.viewer?.lightIntensity ?? 2.0,
  });

  const env = () => getViewerPlugins().envPlugin;
  const cam = () => getViewerPlugins().cameraPlugin;
  const dof = () => getViewerPlugins().dofPlugin;
  const ssgi = () => getViewerPlugins().ssgiPlugin;
  const ssr = () => getViewerPlugins().ssrPlugin;
  const bloom = () => getViewerPlugins().bloomPlugin;
  const cine = () => getViewerPlugins().cinematicPlugin;
  const psm = () => getViewerPlugins().progressiveShadowPlugin;
  const blender = () => getViewerPlugins().blenderPlugin;
  const root = () => {
    void viewerStore.sceneGraphVersion;
    return getViewerPlugins().runtimeRoot;
  };

  return (
    <Show when={() => viewerStore.showSidebar}>
      <div class="sidebar-container">
        <div class="sidebar-header" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <img src={`${import.meta.env.BASE_URL}logos/trikomi.png`} style={{ height: '36px', width: 'auto', objectFit: 'contain' }} alt="Viewer Logo" />
          <div>
            <h2 class="title-gradient" style={{ margin: '0', fontSize: '1.25rem', lineHeight: '1.1' }}>Trikomi 3D Viewer</h2>
            <span class="subtitle" style={{ margin: '0' }}>Powered by @trikomi/core</span>
          </div>
        </div>

        <hr class="divider" />

        {/* Model Info Section */}
        <div class="section">
          <span class="section-label">Active Model</span>
          <div class="model-badge">
            <div class="status-indicator active" />
            <span class="model-name">{() => root()?.object?.name || 'Scene Root'}</span>
          </div>
          <Show when={() => viewerStore.loadingProgress < 100}>
            <div class="progress-bar-container">
              <div class="progress-bar-fill" style={{ width: () => `${viewerStore.loadingProgress}%` }} />
              <span class="progress-text">{() => `Loading Assets: ${viewerStore.loadingProgress}%`}</span>
            </div>
          </Show>
        </div>

        {/* Scene Graph Explorer */}
        <Show when={() => (root()?.children.length ?? 0) > 0}>
          <div class="section">
            <span class="section-label">Scene Hierarchy</span>
            <div style={{
              maxHeight: '300px',
              overflowY: 'auto',
              background: 'rgba(0,0,0,0.2)',
              borderRadius: '6px',
              padding: '8px 4px',
              marginTop: '8px',
              border: '1px solid rgba(255,255,255,0.05)',
            }}>
              <For each={() => root()?.children ?? []} key={(n) => n.object.uuid}>
                {(node) => <SceneGraphNode node={node.object} />}
              </For>
            </div>
          </div>
        </Show>

        {/* Environment & Lighting Controls (IBL) */}
        <div class="section">
          <span class="section-label">Environment (HDRI)</span>
          <ToggleRow
            label="Show Environment"
            checked={() => Boolean(env()?.showEnvironment)}
            onToggle={() => {
              const p = env();
              if (p) p.showEnvironment = !p.showEnvironment;
            }}
          />
          <Show when={() => Boolean(env()?.showEnvironment)}>
            <div class="ssgi-params-panel">
              <ToggleRow
                label="Use as Background"
                style={{ marginBottom: '8px' }}
                checked={() => Boolean(env()?.useEnvAsBackground)}
                onToggle={() => {
                  const p = env();
                  if (p) p.useEnvAsBackground = !p.useEnvAsBackground;
                }}
              />
              <SliderRow
                label="Rotation"
                valueText={() => `${((env()?.rotation ?? 0) * (180 / Math.PI)).toFixed(0)}°`}
                min={0}
                max={Math.PI * 2}
                step={0.01}
                value={() => env()?.rotation ?? 0}
                onInput={(v) => { const p = env(); if (p) p.rotation = v; }}
              />
              <SliderRow
                label="Intensity"
                style={{ marginTop: '8px' }}
                valueText={() => `${(env()?.intensity ?? 1).toFixed(1)}x`}
                min={0}
                max={5}
                step={0.1}
                value={() => env()?.intensity ?? 1}
                onInput={(v) => { const p = env(); if (p) p.intensity = v; }}
              />
              <Show when={() => Boolean(env()?.useEnvAsBackground)}>
                <SliderRow
                  label="BG Blurriness"
                  style={{ marginTop: '8px' }}
                  valueText={() => (env()?.blur ?? 0).toFixed(2)}
                  min={0}
                  max={1}
                  step={0.01}
                  value={() => env()?.blur ?? 0}
                  onInput={(v) => { const p = env(); if (p) p.blur = v; }}
                />
              </Show>
            </div>
          </Show>
        </div>

        {/* Lighting Controls */}
        <div class="section">
          <div class="control-header">
            <span class="section-label">Direct Light Intensity</span>
            <span class="value-label">{() => `${state.lightIntensity.toFixed(1)}x`}</span>
          </div>
          <input
            type="range"
            min="0"
            max="4"
            step="0.1"
            value={() => String(state.lightIntensity)}
            onInput={(e) => {
              if (!(e.target instanceof HTMLInputElement)) return;
              const val = parseFloat(e.target.value);
              state.lightIntensity = val;
              if (viewerStore.viewer) viewerStore.viewer.lightIntensity = val;
            }}
            class="slider"
          />
        </div>

        {/* Camera & Lens */}
        <div class="section">
          <span class="section-label">Camera & Lens</span>
          <SliderRow
            label="Field of View"
            valueText={() => `${cam()?.fov ?? 45}°`}
            min={20}
            max={120}
            step={1}
            value={() => cam()?.fov ?? 45}
            onInput={(v) => { const p = cam(); if (p) p.fov = Math.round(v); }}
          />
          <ToggleRow
            label="Depth of Field (Bokeh)"
            style={{ marginTop: '8px' }}
            checked={() => Boolean(dof()?.enabled)}
            onToggle={() => { const p = dof(); if (p) p.enabled = !p.enabled; }}
          />
          <Show when={() => Boolean(dof()?.enabled)}>
            <div class="ssgi-params-panel">
              <SliderRow label="Focus Distance" valueText={() => (dof()?.focusDistance ?? 0).toFixed(1)} min={0.1} max={50} step={0.1} value={() => dof()?.focusDistance ?? 0.1} onInput={(v) => { const p = dof(); if (p) p.focusDistance = v; }} />
              <SliderRow label="Focal Length" style={{ marginTop: '8px' }} valueText={() => (dof()?.focalLength ?? 0).toFixed(1)} min={1} max={50} step={1} value={() => dof()?.focalLength ?? 1} onInput={(v) => { const p = dof(); if (p) p.focalLength = v; }} />
              <SliderRow label="Bokeh Scale" style={{ marginTop: '8px' }} valueText={() => (dof()?.bokehScale ?? 0).toFixed(1)} min={1} max={20} step={0.5} value={() => dof()?.bokehScale ?? 1} onInput={(v) => { const p = dof(); if (p) p.bokehScale = v; }} />
            </div>
          </Show>
        </div>

        {/* SSGI Controls */}
        <div class="section">
          <span class="section-label">Screen Space Global Illumination</span>
          <ToggleRow
            label="Enable SSGI (WebGPU)"
            checked={() => Boolean(ssgi()?.enabled)}
            onToggle={() => { const p = ssgi(); if (p) p.enabled = !p.enabled; }}
          />
          <Show when={() => Boolean(ssgi()?.enabled)}>
            <div class="ssgi-params-panel" id="ssgi-params">
              <SliderRow label="Slice Count" valueText={() => String(ssgi()?.sliceCount ?? 1)} min={1} max={4} step={1} value={() => ssgi()?.sliceCount ?? 1} onInput={(v) => { const p = ssgi(); if (p) p.sliceCount = Math.round(v); }} />
              <SliderRow label="Step Count" style={{ marginTop: '8px' }} valueText={() => String(ssgi()?.stepCount ?? 1)} min={1} max={32} step={1} value={() => ssgi()?.stepCount ?? 1} onInput={(v) => { const p = ssgi(); if (p) p.stepCount = Math.round(v); }} />
              <SliderRow label="Radius" style={{ marginTop: '8px' }} valueText={() => String(ssgi()?.radius ?? 1)} min={1} max={25} step={1} value={() => ssgi()?.radius ?? 1} onInput={(v) => { const p = ssgi(); if (p) p.radius = Math.round(v); }} />
              <SliderRow label="Thickness" style={{ marginTop: '8px' }} valueText={() => (ssgi()?.thickness ?? 0).toFixed(2)} min={0.01} max={10} step={0.05} value={() => ssgi()?.thickness ?? 0.01} onInput={(v) => { const p = ssgi(); if (p) p.thickness = v; }} />
              <SliderRow label="GI Intensity" style={{ marginTop: '8px' }} valueText={() => (ssgi()?.giIntensity ?? 0).toFixed(1)} min={0} max={10} step={0.1} value={() => ssgi()?.giIntensity ?? 0} onInput={(v) => { const p = ssgi(); if (p) p.giIntensity = v; }} />
              <SliderRow label="AO Intensity" style={{ marginTop: '8px' }} valueText={() => (ssgi()?.aoIntensity ?? 0).toFixed(1)} min={0} max={4} step={0.1} value={() => ssgi()?.aoIntensity ?? 0} onInput={(v) => { const p = ssgi(); if (p) p.aoIntensity = v; }} />
              <ToggleRow label="Temporal Filtering (TRAA)" style={{ marginTop: '12px' }} checked={() => Boolean(ssgi()?.temporalFiltering)} onToggle={() => { const p = ssgi(); if (p) p.temporalFiltering = !p.temporalFiltering; }} />
            </div>
          </Show>
        </div>

        {/* SSR Controls */}
        <div class="section">
          <span class="section-label">Screen Space Reflections (SSR)</span>
          <ToggleRow label="Enable SSR" checked={() => Boolean(ssr()?.enabled)} onToggle={() => { const p = ssr(); if (p) p.enabled = !p.enabled; }} />
          <Show when={() => Boolean(ssr()?.enabled)}>
            <div class="ssgi-params-panel" id="ssr-params">
              <SliderRow label="Max Distance" valueText={() => (ssr()?.maxDistance ?? 0).toFixed(2)} min={0.1} max={5.0} step={0.1} value={() => ssr()?.maxDistance ?? 0.1} onInput={(v) => { const p = ssr(); if (p) p.maxDistance = v; }} />
              <SliderRow label="Opacity" style={{ marginTop: '8px' }} valueText={() => (ssr()?.opacity ?? 0).toFixed(2)} min={0} max={1} step={0.05} value={() => ssr()?.opacity ?? 0} onInput={(v) => { const p = ssr(); if (p) p.opacity = v; }} />
              <SliderRow label="Thickness" style={{ marginTop: '8px' }} valueText={() => (ssr()?.thickness ?? 0).toFixed(2)} min={0.01} max={1} step={0.01} value={() => ssr()?.thickness ?? 0.01} onInput={(v) => { const p = ssr(); if (p) p.thickness = v; }} />
            </div>
          </Show>
        </div>

        {/* Bloom Controls */}
        <div class="section">
          <span class="section-label">Bloom Post-Processing</span>
          <ToggleRow label="Enable Bloom" checked={() => Boolean(bloom()?.enabled)} onToggle={() => { const p = bloom(); if (p) p.enabled = !p.enabled; }} />
          <Show when={() => Boolean(bloom()?.enabled)}>
            <div class="ssgi-params-panel" id="bloom-params">
              <SliderRow label="Strength" valueText={() => (bloom()?.strength ?? 0).toFixed(2)} min={0} max={3} step={0.05} value={() => bloom()?.strength ?? 0} onInput={(v) => { const p = bloom(); if (p) p.strength = v; }} />
              <SliderRow label="Radius" style={{ marginTop: '8px' }} valueText={() => (bloom()?.radius ?? 0).toFixed(2)} min={0} max={1} step={0.05} value={() => bloom()?.radius ?? 0} onInput={(v) => { const p = bloom(); if (p) p.radius = v; }} />
              <SliderRow label="Threshold" style={{ marginTop: '8px' }} valueText={() => (bloom()?.threshold ?? 0).toFixed(2)} min={0} max={2} step={0.05} value={() => bloom()?.threshold ?? 0} onInput={(v) => { const p = bloom(); if (p) p.threshold = v; }} />
              <SliderRow label="Smooth Width" style={{ marginTop: '8px' }} valueText={() => (bloom()?.smoothWidth ?? 0).toFixed(3)} min={0} max={0.5} step={0.005} value={() => bloom()?.smoothWidth ?? 0} onInput={(v) => { const p = bloom(); if (p) p.smoothWidth = v; }} />
            </div>
          </Show>
        </div>

        {/* Cinematic Post-Processing */}
        <div class="section">
          <span class="section-label">Cinematic Post-Processing</span>
          <ToggleRow label="Enable Cinematic Effects" checked={() => Boolean(cine()?.enabled)} onToggle={() => { const p = cine(); if (p) p.enabled = !p.enabled; }} />
          <Show when={() => Boolean(cine()?.enabled)}>
            <div class="ssgi-params-panel" id="cinematic-params">
              <SliderRow label="Vignette Intensity" valueText={() => (cine()?.vignette ?? 0).toFixed(2)} min={0} max={2} step={0.05} value={() => cine()?.vignette ?? 0} onInput={(v) => { const p = cine(); if (p) p.vignette = v; }} />
              <SliderRow label="Chromatic Aberration" style={{ marginTop: '8px' }} valueText={() => (cine()?.aberration ?? 0).toFixed(2)} min={0} max={2} step={0.05} value={() => cine()?.aberration ?? 0} onInput={(v) => { const p = cine(); if (p) p.aberration = v; }} />
              <SliderRow label="Film Grain Intensity" style={{ marginTop: '8px' }} valueText={() => (cine()?.grain ?? 0).toFixed(2)} min={0} max={1} step={0.01} value={() => cine()?.grain ?? 0} onInput={(v) => { const p = cine(); if (p) p.grain = v; }} />
              <SliderRow label="Exposure (Color Grading)" style={{ marginTop: '8px' }} valueText={() => (cine()?.exposure ?? 0).toFixed(2)} min={0} max={3} step={0.05} value={() => cine()?.exposure ?? 0} onInput={(v) => { const p = cine(); if (p) p.exposure = v; }} />
              <SliderRow label="Contrast (Color Grading)" style={{ marginTop: '8px' }} valueText={() => (cine()?.contrast ?? 0).toFixed(2)} min={0} max={3} step={0.05} value={() => cine()?.contrast ?? 0} onInput={(v) => { const p = cine(); if (p) p.contrast = v; }} />
              <SliderRow label="Saturation (Color Grading)" style={{ marginTop: '8px' }} valueText={() => (cine()?.saturation ?? 0).toFixed(2)} min={0} max={3} step={0.05} value={() => cine()?.saturation ?? 0} onInput={(v) => { const p = cine(); if (p) p.saturation = v; }} />
              <div class="toggle-row" style={{ marginTop: '12px' }}>
                <span class="param-label">Enable 3D LUT (Remy 24)</span>
                <label class="switch">
                  <input
                    type="checkbox"
                    checked={() => Boolean(cine()?.lutEnabled)}
                    onChange={(e) => {
                      const p = cine();
                      if (p && e.target instanceof HTMLInputElement) p.lutEnabled = e.target.checked;
                    }}
                  />
                  <span class="slider-round" />
                </label>
              </div>
              <Show when={() => Boolean(cine()?.lutEnabled)}>
                <SliderRow label="3D LUT Intensity" style={{ marginTop: '8px' }} valueText={() => (cine()?.lutIntensity ?? 0).toFixed(2)} min={0} max={1} step={0.05} value={() => cine()?.lutIntensity ?? 0} onInput={(v) => { const p = cine(); if (p) p.lutIntensity = v; }} />
              </Show>
            </div>
          </Show>
        </div>

        {/* Progressive Shadow Map */}
        <div class="section">
          <span class="section-label">Progressive Shadow Map</span>
          <ToggleRow label="Enable Progressive Shadows" checked={() => Boolean(psm()?.enabled)} onToggle={() => { const p = psm(); if (p) p.enabled = !p.enabled; }} />
          <Show when={() => Boolean(psm()?.enabled)}>
            <div class="ssgi-params-panel" id="progressive-shadow-params">
              <SliderRow label="Blend Window" valueText={() => String(psm()?.blendWindow ?? 1)} min={1} max={500} step={1} value={() => psm()?.blendWindow ?? 1} onInput={(v) => { const p = psm(); if (p) p.blendWindow = Math.round(v); }} />
              <SliderRow label="Light Radius" style={{ marginTop: '8px' }} valueText={() => String(psm()?.lightRadius ?? 0)} min={0} max={200} step={5} value={() => psm()?.lightRadius ?? 0} onInput={(v) => { const p = psm(); if (p) p.lightRadius = Math.round(v); }} />
            </div>
          </Show>
        </div>

        {/* Blender Shortcuts */}
        <div class="section">
          <span class="section-label">Blender Tools (G / R / S)</span>
          <ToggleRow label="Enable Blender Shortcuts" checked={() => Boolean(blender()?.enabled)} onToggle={() => { const p = blender(); if (p) p.enabled = !p.enabled; }} />
        </div>

        <div class="sidebar-footer">
          <div class="footer-stats">
            <span>Engine: Three.js WebGPU</span>
            <span>UI: @trikomi/core/ui</span>
          </div>
        </div>
      </div>
    </Show>
  );
};

export default Sidebar;
