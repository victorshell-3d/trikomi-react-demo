import React from 'react';
import { observer } from 'mobx-react-lite';
import { computeManufacturingEstimate } from '@trikomi/core/box';
import { useViewerPlugins } from '../../hooks/useViewerPlugins';
import { configStore } from '../../store/ConfigStore';

const StudioEnvironmentCard = observer(() => {
  const { viewer, envPlugin, cameraPlugin, orbitControlsPlugin, gridHelperPlugin } = useViewerPlugins();
  const [lightIntensity, setLightIntensity] = React.useState(viewer?.lightIntensity ?? 1.0);

  React.useEffect(() => {
    if (viewer) {
      setLightIntensity(viewer.lightIntensity);
    }
  }, [viewer]);

  const envIntensity = envPlugin?.intensity ?? 1.0;
  const envRotationDeg = Math.round(((envPlugin?.rotation ?? 0) * 180) / Math.PI);
  const cameraFov = cameraPlugin?.fov ?? 45;
  const autoRotate = orbitControlsPlugin?.autoRotate ?? false;
  const showGrid = gridHelperPlugin?.enabled ?? false;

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
          value={lightIntensity}
          onChange={e => {
            const val = parseFloat(e.target.value);
            setLightIntensity(val);
            if (viewer) {
              viewer.lightIntensity = val;
            }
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
          value={envIntensity}
          onChange={e => {
            if (envPlugin) {
              envPlugin.intensity = parseFloat(e.target.value);
            }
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
          value={envRotationDeg}
          onChange={e => {
            if (envPlugin) {
              envPlugin.rotation = (parseFloat(e.target.value) * Math.PI) / 180;
            }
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
          value={cameraFov}
          onChange={e => {
            if (cameraPlugin) {
              cameraPlugin.fov = parseInt(e.target.value, 10);
            }
          }}
        />
      </div>

      <div className="toggle-switch-container">
        <span className="toggle-switch-label">Auto-Rotate View</span>
        <label className="toggle-switch">
          <input
            type="checkbox"
            checked={autoRotate}
            onChange={e => {
              if (orbitControlsPlugin) {
                orbitControlsPlugin.autoRotate = e.target.checked;
              }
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
            checked={showGrid}
            onChange={e => {
              if (gridHelperPlugin) {
                gridHelperPlugin.enabled = e.target.checked;
              }
            }}
          />
          <span className="toggle-slider"></span>
        </label>
      </div>
    </div>
  );
});

const MaterialFinishCard = observer(() => {
  const { boxPlugin } = useViewerPlugins();
  const roughness = boxPlugin?.roughness ?? 0.5;
  const metalness = boxPlugin?.metalness ?? 0.1;

  return (
    <div className="control-card">
      <div className="control-card-title">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2L2 7l10 5 10-5-10-5z" />
          <path d="M2 17l10 5 10-5" />
          <path d="M2 12l10 5 10-5" />
        </svg>
        Cardboard Finish & Finish
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '12px' }}>
        <button
          className="camera-btn"
          onClick={() => {
            if (boxPlugin) {
              boxPlugin.roughness = 1.0;
              boxPlugin.metalness = 0.0;
            }
          }}
          style={{ fontSize: '11px', padding: '6px', background: (roughness === 1 && metalness === 0) ? 'rgba(129, 140, 248, 0.15)' : '', borderColor: (roughness === 1 && metalness === 0) ? '#818cf8' : '' }}
        >
          Matte Cardboard
        </button>
        <button
          className="camera-btn"
          onClick={() => {
            if (boxPlugin) {
              boxPlugin.roughness = 0.2;
              boxPlugin.metalness = 0.05;
            }
          }}
          style={{ fontSize: '11px', padding: '6px', background: (roughness === 0.2 && metalness === 0.05) ? 'rgba(129, 140, 248, 0.15)' : '', borderColor: (roughness === 0.2 && metalness === 0.05) ? '#818cf8' : '' }}
        >
          Glossy Coated
        </button>
        <button
          className="camera-btn"
          onClick={() => {
            if (boxPlugin) {
              boxPlugin.roughness = 0.55;
              boxPlugin.metalness = 0.05;
            }
          }}
          style={{ fontSize: '11px', padding: '6px', background: (roughness === 0.55 && metalness === 0.05) ? 'rgba(129, 140, 248, 0.15)' : '', borderColor: (roughness === 0.55 && metalness === 0.05) ? '#818cf8' : '' }}
        >
          Satin Finish
        </button>
        <button
          className="camera-btn"
          onClick={() => {
            if (boxPlugin) {
              boxPlugin.roughness = 0.25;
              boxPlugin.metalness = 0.85;
            }
          }}
          style={{ fontSize: '11px', padding: '6px', background: (roughness === 0.25 && metalness === 0.85) ? 'rgba(129, 140, 248, 0.15)' : '', borderColor: (roughness === 0.25 && metalness === 0.85) ? '#818cf8' : '' }}
        >
          Metallic Foil
        </button>
      </div>

      <div className="control-group">
        <label>Surface Roughness</label>
        <input
          type="range"
          min="0.0"
          max="1.0"
          step="0.05"
          value={roughness}
          onChange={e => {
            if (boxPlugin) {
              boxPlugin.roughness = parseFloat(e.target.value);
            }
          }}
        />
      </div>

      <div className="control-group">
        <label>Metallic Reflection</label>
        <input
          type="range"
          min="0.0"
          max="1.0"
          step="0.05"
          value={metalness}
          onChange={e => {
            if (boxPlugin) {
              boxPlugin.metalness = parseFloat(e.target.value);
            }
          }}
        />
      </div>

      <div className="control-group" style={{ marginTop: '12px' }}>
        <label>Board Thickness</label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginTop: '4px' }}>
          {[
            { label: 'Thin Sheet', val: 0 },
            { label: 'SBS (0.5mm)', val: 0.005 },
            { label: 'E-Flute (1.5mm)', val: 0.015 },
            { label: 'B-Flute (3mm)', val: 0.03 },
          ].map(opt => (
            <button
              key={opt.label}
              className="camera-btn"
              onClick={() => {
                if (boxPlugin) boxPlugin.boardThickness = opt.val;
              }}
              style={{
                fontSize: '11px',
                padding: '5px',
                background: (boxPlugin?.boardThickness ?? 0.015) === opt.val ? 'rgba(129, 140, 248, 0.15)' : '',
                borderColor: (boxPlugin?.boardThickness ?? 0.015) === opt.val ? '#818cf8' : ''
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="control-group" style={{ marginTop: '10px' }}>
        <label>Inner Liner Material</label>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginTop: '4px' }}>
          {[
            { name: 'Kraft', color: '#c8a878', edge: '#9e7b4f' },
            { name: 'White', color: '#f1f5f9', edge: '#cbd5e1' },
            { name: 'Black', color: '#1e293b', edge: '#0f172a' },
          ].map(preset => (
            <button
              key={preset.name}
              className="camera-btn"
              onClick={() => {
                if (boxPlugin) {
                  boxPlugin.innerColor = preset.color;
                  boxPlugin.edgeColor = preset.edge;
                }
              }}
              style={{
                flex: 1,
                fontSize: '11px',
                padding: '5px',
                background: (boxPlugin?.innerColor ?? '#c8a878') === preset.color ? 'rgba(129, 140, 248, 0.15)' : '',
                borderColor: (boxPlugin?.innerColor ?? '#c8a878') === preset.color ? '#818cf8' : ''
              }}
            >
              {preset.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
});

const AdvancedShadersCard = observer(() => {
  const { progressiveShadowPlugin, ssrPlugin, ssgiPlugin } = useViewerPlugins();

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
            checked={progressiveShadowPlugin?.enabled ?? true}
            onChange={e => {
              if (progressiveShadowPlugin) {
                progressiveShadowPlugin.enabled = e.target.checked;
              }
            }}
          />
          <span className="toggle-slider"></span>
        </label>
      </div>

      <div className="toggle-switch-container">
        <span className="toggle-switch-label">Screen Space Reflections (SSR)</span>
        <label className="toggle-switch">
          <input
            type="checkbox"
            checked={ssrPlugin?.enabled ?? false}
            onChange={e => {
              if (ssrPlugin) {
                ssrPlugin.enabled = e.target.checked;
              }
            }}
          />
          <span className="toggle-slider"></span>
        </label>
      </div>

      <div className="toggle-switch-container">
        <span className="toggle-switch-label">Global Illumination (SSGI)</span>
        <label className="toggle-switch">
          <input
            type="checkbox"
            checked={ssgiPlugin?.enabled ?? false}
            onChange={e => {
              if (ssgiPlugin) {
                ssgiPlugin.enabled = e.target.checked;
              }
            }}
          />
          <span className="toggle-slider"></span>
        </label>
      </div>
    </div>
  );
});

const ViewportBackgroundsCard = observer(() => {
  const { envPlugin } = useViewerPlugins();
  const backgroundColor = envPlugin?.backgroundColor ?? '#ffffff';

  const backdrops = [
    { name: 'Dark Space', color: '#0a0b0d' },
    { name: 'Slate Gray', color: '#1f2937' },
    { name: 'Clean White', color: '#ffffff' },
    { name: 'Transparent', color: 'transparent' }
  ];

  return (
    <div className="control-card">
      <div className="control-card-title">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
          <path d="M2 12h20"></path>
        </svg>
        3D View Background
      </div>
      <div className="color-swatch-grid">
        {backdrops.map(bd => (
          <div
            key={bd.name}
            className={`color-swatch-item ${backgroundColor === bd.color ? 'active' : ''}`}
            style={{ backgroundColor: bd.color === 'transparent' ? '#2d3748' : bd.color }}
            onClick={() => {
              if (envPlugin) {
                envPlugin.useEnvAsBackground = false;
                envPlugin.backgroundColor = bd.color;
              }
            }}
            title={bd.name}
          >
            {bd.color === 'transparent' && (
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, background: 'linear-gradient(45deg, transparent 45%, #ef4444 45%, #ef4444 55%, transparent 55%)' }} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
});

const CameraViewportsCard = observer(() => {
  const { orbitControlsPlugin } = useViewerPlugins();

  const snapCamera = (view: 'reset' | 'X' | '-X' | 'Y' | '-Y' | 'Z' | '-Z') => {
    if (!orbitControlsPlugin) return;
    if (view === 'reset') {
      orbitControlsPlugin.resetView();
    } else {
      orbitControlsPlugin.setView(view);
    }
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
});

const ManufacturingEstimatorCard = observer(() => {
  const { boxPlugin } = useViewerPlugins();
  const [quantity, setQuantity] = React.useState(500);

  const hasSpecialFinish = configStore.designElements.some(
    (el) => el.finish && el.finish !== 'standard'
  );
  const est = computeManufacturingEstimate({
    flattenedLayout: configStore.flattenedLayout,
    layoutBounds: configStore.layoutBounds,
    assemblies: configStore.assemblies,
    boardThickness: boxPlugin?.boardThickness ?? 0.015,
    quantity,
    hasSpecialFinish,
  });

  return (
    <div className="control-card">
      <div className="control-card-title">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
          <line x1="8" y1="21" x2="16" y2="21" />
          <line x1="12" y1="17" x2="12" y2="21" />
        </svg>
        Manufacturing & Cost Estimator
      </div>

      <div className="control-group">
        <label>Run Quantity</label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px', marginTop: '4px' }}>
          {[100, 500, 1000, 5000].map((q) => (
            <button
              key={q}
              className="camera-btn"
              onClick={() => setQuantity(q)}
              style={{
                fontSize: '11px',
                padding: '4px',
                background: quantity === q ? 'rgba(129, 140, 248, 0.15)' : '',
                borderColor: quantity === q ? '#818cf8' : '',
              }}
            >
              {q.toLocaleString()}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginTop: '10px', fontSize: '11px', color: '#cbd5e1' }}>
        <div style={{ background: 'rgba(15, 23, 42, 0.45)', padding: '6px 8px', borderRadius: '6px' }}>
          <div style={{ color: '#94a3b8', fontSize: '10px' }}>Blank Size</div>
          <div>{est.blankWidthCm.toFixed(1)} × {est.blankHeightCm.toFixed(1)} cm</div>
        </div>
        <div style={{ background: 'rgba(15, 23, 42, 0.45)', padding: '6px 8px', borderRadius: '6px' }}>
          <div style={{ color: '#94a3b8', fontSize: '10px' }}>Net / Sheet Area</div>
          <div>{est.netPanelAreaCm2.toFixed(0)} / {est.boundingAreaCm2.toFixed(0)} cm²</div>
        </div>
        <div style={{ background: 'rgba(15, 23, 42, 0.45)', padding: '6px 8px', borderRadius: '6px' }}>
          <div style={{ color: '#94a3b8', fontSize: '10px' }}>B1 Sheet Nesting</div>
          <div>{est.unitsPerSheet} / sheet ({est.sheetUtilizationPct.toFixed(0)}%)</div>
        </div>
        <div style={{ background: 'rgba(15, 23, 42, 0.45)', padding: '6px 8px', borderRadius: '6px' }}>
          <div style={{ color: '#94a3b8', fontSize: '10px' }}>{est.stockLabel}</div>
          <div style={{ color: '#34d399', fontWeight: 600 }}>
            ${est.unitCostUsd.toFixed(2)}/ea · ${est.totalCostUsd.toFixed(0)}
          </div>
        </div>
      </div>
    </div>
  );
});

export const RenderTab = observer(() => {
  return (
    <>
      <StudioEnvironmentCard />
      <MaterialFinishCard />
      <ManufacturingEstimatorCard />
      <AdvancedShadersCard />
      <ViewportBackgroundsCard />
      <CameraViewportsCard />
    </>
  );
});
