import { boxConfigStore as configStore, formatCmyk } from '@trikomi/core/box';
import { getViewerPlugins } from '../../hooks/useViewerPlugins';
import { CustomPatternStudioCard } from './CustomPatternStudioCard';

function BoxMaterialThemeCard() {
  return (
    <>
      <div className="control-card">
        <div className="control-card-title">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 17h-2v-2h2v2zm2.07-7.75l-.9.92C13.45 12.9 13 13.5 13 15h-2v-.5c0-1.1.45-2.1 1.17-2.83l1.24-1.26c.37-.36.59-.86.59-1.41 0-1.1-.9-2-2-2s-2 .9-2 2H7c0-2.76 2.24-5 5-5s5 2.24 5 5c0 1.04-.42 1.99-1.07 2.75z" />
          </svg>
          Box Material & Theme
        </div>

        <div className="control-group" style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <label style={{ fontSize: '0.75rem' }}>Global Paint Color</label>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <input
              type="color"
              value={() => configStore.rootNode.color || '#ffffff'}
              onInput={(e) => { configStore.setGlobalBoxColor((e.currentTarget as HTMLInputElement).value); }}
              style={{ padding: '0', height: '28px', width: '36px', border: 'none', background: 'transparent', cursor: 'pointer', outline: 'none' }}
            />
            <span style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)', fontFamily: 'monospace' }}>
              {() => formatCmyk(configStore.rootNode.color || '#ffffff')}
            </span>
          </div>
        </div>

        <div className="control-group" style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '8px' }}>
          <label style={{ fontSize: '0.75rem' }}>Material Pattern Texture</label>
          <select
            value={() => configStore.activePattern}
            onChange={(e) => { configStore.setActivePattern((e.currentTarget as HTMLSelectElement).value); }}
            style={{
              background: '#1f2937',
              color: 'white',
              border: '1px solid var(--color-border)',
              padding: '6px 12px',
              borderRadius: '6px',
              fontSize: '0.85rem',
              outline: 'none',
              cursor: 'pointer',
              width: '100%'
            }}
          >
            <option value="none">Solid Color Finish</option>
            <option value="kraft">Natural Kraft Cardboard</option>
            <option value="grid">Blueprint Grid Paper</option>
            <option value="dots">Polka Dots</option>
            <option value="stripes">Diagonal Stripes</option>
            <option value="custom">Custom Pattern Studio (VectorFlow)</option>
          </select>
        </div>
      </div>
      <CustomPatternStudioCard />
    </>
  );
}

function GraphicsOverlayCard() {
  return (
    <div className="control-card">
      <div className="control-card-title">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
          <line x1="12" y1="3" x2="12" y2="21" />
          <line x1="3" y1="12" x2="21" y2="12" />
        </svg>
        Graphics Overlay
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <button
          onClick={() => {
            const id = Date.now().toString();
            const b = configStore.layoutBounds;
            configStore.designElements.push({
              id,
              type: 'text',
              text: 'New Text',
              x: b.minX + b.width / 2,
              y: b.minY + b.height / 2,
              scale: 1,
              color: '#000000',
              fontSize: 24,
              fontFamily: 'sans-serif',
              rotation: 0
            });
            configStore.setSelectedDesignElementId(id);
            configStore.setSelectedNodeId(null);
          }}
          style={{ width: '100%' }}
        >
          + Add Text Layer
        </button>
        <label className="nav-button" style={{ cursor: 'pointer', width: '100%' }}>
          + Add Image Layer
          <input
            type="file"
            hidden
            accept="image/*"
            onChange={(e) => {
              const file = (e.currentTarget as HTMLInputElement).files?.[0];
              if (file) {
                const reader = new FileReader();
                reader.onload = () => {
                  const img = new window.Image();
                  img.onload = () => {
                    const id = Date.now().toString();
                    const b = configStore.layoutBounds;
                    const targetWidth = 150;
                    const scale = targetWidth / img.width;
                    const targetHeight = img.height * scale;

                    configStore.designElements.push({
                      id,
                      type: 'logo',
                      src: reader.result as string,
                      x: b.minX + b.width / 2 - targetWidth / 2,
                      y: b.minY + b.height / 2 - targetHeight / 2,
                      width: targetWidth,
                      height: targetHeight,
                      scale: 1,
                      rotation: 0
                    });
                    configStore.setSelectedDesignElementId(id);
                    configStore.setSelectedNodeId(null);
                  };
                  img.src = reader.result as string;
                };
                reader.readAsDataURL(file);
              }
            }}
          />
        </label>
      </div>
    </div>
  );
}

function ActiveLayersCard() {
  return (
    <>
      {() => {
        if (configStore.designElements.length === 0) return null;
        return (
          <div className="control-card">
            <div className="control-card-title">Active Layers</div>
            <div className="graphics-list" style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' }}>
              {configStore.designElements.map((el, i) => (
                <div
                  className={() => `graphics-item ${configStore.selectedDesignElementId === el.id ? 'active' : ''}`}
                  onClick={() => {
                    configStore.setSelectedDesignElementId(el.id);
                    configStore.setSelectedNodeId(null);
                  }}
                  style={() => ({
                    cursor: 'pointer',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    border: '1px solid ' + (configStore.selectedDesignElementId === el.id ? '#818cf8' : 'transparent'),
                    background: configStore.selectedDesignElementId === el.id ? 'rgba(129, 140, 248, 0.15)' : 'rgba(255, 255, 255, 0.02)',
                  })}
                >
                  <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', maxWidth: '180px', fontSize: '0.8rem', color: 'var(--color-text-main)' }}>
                    {el.type === 'text'
                      ? `Text: "${el.text}"`
                      : el.type === 'pattern'
                        ? 'Pattern Infographic'
                        : 'Uploaded Logo'}
                  </span>
                  <button
                    className="graphics-delete-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      configStore.designElements.splice(i, 1);
                      if (configStore.selectedDesignElementId === el.id) {
                        configStore.setSelectedDesignElementId(null);
                      }
                    }}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: '#fc8181',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '4px',
                      borderRadius: '4px'
                    }}
                  >
                    <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="3 6 5 6 21 6"></polyline>
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          </div>
        );
      }}
    </>
  );
}

function SelectedLayerEditorCard() {
  return (
    <>
      {() => {
        if (!configStore.selectedDesignElementId) return null;
        const el = configStore.designElements.find((item) => item.id === configStore.selectedDesignElementId);
        if (!el) return null;

        return (
          <div className="control-card">
            <div className="control-card-title">Edit Selected Layer</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '8px' }}>
              {el.type === 'text' && (
                <>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Text Content</label>
                    <input
                      type="text"
                      value={el.text || ''}
                      onInput={(e) => { el.text = (e.currentTarget as HTMLInputElement).value; }}
                      style={{ width: '100%', background: '#1a1d24', color: 'white', border: '1px solid var(--color-border)', borderRadius: '4px', padding: '6px' }}
                    />
                  </div>
                  <div style={{ display: 'flex', gap: '12px' }}>
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <label style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Font Size (px)</label>
                      <input
                        type="number"
                        min="8"
                        max="120"
                        value={el.fontSize || 24}
                        onInput={(e) => { el.fontSize = parseInt((e.currentTarget as HTMLInputElement).value, 10) || 24; }}
                        style={{ width: '100%', background: '#1a1d24', color: 'white', border: '1px solid var(--color-border)', borderRadius: '4px', padding: '6px' }}
                      />
                    </div>
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <label style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Text Color</label>
                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                        <input
                          type="color"
                          value={el.color || '#000000'}
                          onInput={(e) => { el.color = (e.currentTarget as HTMLInputElement).value; }}
                          style={{ padding: '0', height: '32px', width: '40px', border: 'none', background: 'transparent', cursor: 'pointer' }}
                        />
                        <span style={{ fontSize: '0.75rem', color: 'var(--color-text-main)', fontFamily: 'monospace' }}>{() => el.color}</span>
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Font Family</label>
                    <select
                      value={el.fontFamily || 'sans-serif'}
                      onChange={(e) => { el.fontFamily = (e.currentTarget as HTMLSelectElement).value; }}
                      style={{ width: '100%', background: '#1a1d24', color: 'white', border: '1px solid var(--color-border)', borderRadius: '4px', padding: '6px' }}
                    >
                      <option value="sans-serif">Sans-Serif</option>
                      <option value="serif">Serif</option>
                      <option value="monospace">Monospace</option>
                      <option value="cursive">Cursive</option>
                      <option value="Outfit">Outfit</option>
                      <option value="Inter">Inter</option>
                      <option value="Impact">Impact</option>
                    </select>
                  </div>
                </>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Print Finish</label>
                <div style={{ display: 'flex', gap: '6px' }}>
                  {([
                    { id: 'standard', label: 'Standard' },
                    { id: 'spot-uv', label: 'Spot UV' },
                    { id: 'metallic-foil', label: 'Metallic Foil' },
                  ] as const).map((opt) => (
                    <button
                      type="button"
                      onClick={() => { el.finish = opt.id; }}
                      style={() => {
                        const active = (el.finish ?? 'standard') === opt.id;
                        return {
                          flex: 1,
                          padding: '6px 4px',
                          fontSize: '0.72rem',
                          borderRadius: '4px',
                          cursor: 'pointer',
                          border: '1px solid ' + (active ? '#818cf8' : 'var(--color-border)'),
                          background: active ? 'rgba(129, 140, 248, 0.18)' : '#1a1d24',
                          color: active ? '#e0e7ff' : 'var(--color-text-muted)',
                          fontWeight: active ? 600 : 400,
                        };
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {(el.type === 'logo' || el.type === 'pattern') && (
                <div style={{ display: 'flex', gap: '12px' }}>
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Width (px)</label>
                    <input
                      type="number"
                      min="10"
                      max="1000"
                      value={Math.round(el.width || 100)}
                      onInput={(e) => { el.width = parseInt((e.currentTarget as HTMLInputElement).value, 10) || 100; }}
                      style={{ width: '100%', background: '#1a1d24', color: 'white', border: '1px solid var(--color-border)', borderRadius: '4px', padding: '6px' }}
                    />
                  </div>
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Height (px)</label>
                    <input
                      type="number"
                      min="10"
                      max="1000"
                      value={Math.round(el.height || 100)}
                      onInput={(e) => { el.height = parseInt((e.currentTarget as HTMLInputElement).value, 10) || 100; }}
                      style={{ width: '100%', background: '#1a1d24', color: 'white', border: '1px solid var(--color-border)', borderRadius: '4px', padding: '6px' }}
                    />
                  </div>
                </div>
              )}

              {el.type === 'pattern' && el.patternConfig && (
                <button
                  type="button"
                  onClick={() => configStore.setCustomPattern(el.patternConfig!, false)}
                  style={{
                    width: '100%',
                    padding: '6px 10px',
                    borderRadius: '6px',
                    border: '1px solid #818cf8',
                    background: 'rgba(129, 140, 248, 0.16)',
                    color: '#e0e7ff',
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                  }}
                >
                  Load into Pattern Generator
                </button>
              )}

              <div style={{ display: 'flex', gap: '12px' }}>
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <label style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Rotation (°)</label>
                  <input
                    type="range"
                    min="0"
                    max="360"
                    value={() => Math.round(((el.rotation || 0) % 360 + 360) % 360)}
                    onInput={(e) => { el.rotation = ((parseInt((e.currentTarget as HTMLInputElement).value, 10) || 0) % 360 + 360) % 360; }}
                    style={{ width: '100%', accentColor: '#818cf8' }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>
                    <span>0°</span>
                    <span style={{ fontWeight: 'bold', color: '#a5b4fc' }}>{() => `${Math.round(((el.rotation || 0) % 360 + 360) % 360)}°`}</span>
                    <span>360°</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      }}
    </>
  );
}

function MaterialFinishCard() {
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
        {[
          { label: 'Matte Cardboard', r: 1.0, m: 0.0 },
          { label: 'Glossy Coated', r: 0.2, m: 0.05 },
          { label: 'Satin Finish', r: 0.55, m: 0.05 },
          { label: 'Metallic Foil', r: 0.25, m: 0.85 },
        ].map((preset) => (
          <button
            className="camera-btn"
            onClick={() => {
              const { boxPlugin } = getViewerPlugins();
              if (boxPlugin) {
                boxPlugin.roughness = preset.r;
                boxPlugin.metalness = preset.m;
              }
            }}
            style={() => {
              const { boxPlugin } = getViewerPlugins();
              const active = (boxPlugin?.roughness ?? 0.5) === preset.r && (boxPlugin?.metalness ?? 0.1) === preset.m;
              return {
                fontSize: '11px',
                padding: '6px',
                background: active ? 'rgba(129, 140, 248, 0.15)' : '',
                borderColor: active ? '#818cf8' : '',
              };
            }}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="control-group">
        <label>Surface Roughness</label>
        <input
          type="range"
          min="0.0"
          max="1.0"
          step="any"
          value={() => getViewerPlugins().boxPlugin?.roughness ?? 0.5}
          onInput={(e) => {
            const { boxPlugin } = getViewerPlugins();
            if (boxPlugin) boxPlugin.roughness = parseFloat((e.currentTarget as HTMLInputElement).value);
          }}
        />
      </div>

      <div className="control-group">
        <label>Metallic Reflection</label>
        <input
          type="range"
          min="0.0"
          max="1.0"
          step="any"
          value={() => getViewerPlugins().boxPlugin?.metalness ?? 0.1}
          onInput={(e) => {
            const { boxPlugin } = getViewerPlugins();
            if (boxPlugin) boxPlugin.metalness = parseFloat((e.currentTarget as HTMLInputElement).value);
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
          ].map((opt) => (
            <button
              className="camera-btn"
              onClick={() => {
                const { boxPlugin } = getViewerPlugins();
                if (boxPlugin) boxPlugin.boardThickness = opt.val;
              }}
              style={() => {
                const active = (getViewerPlugins().boxPlugin?.boardThickness ?? 0.015) === opt.val;
                return {
                  fontSize: '11px',
                  padding: '5px',
                  background: active ? 'rgba(129, 140, 248, 0.15)' : '',
                  borderColor: active ? '#818cf8' : '',
                };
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
          ].map((preset) => (
            <button
              className="camera-btn"
              onClick={() => {
                const { boxPlugin } = getViewerPlugins();
                if (boxPlugin) {
                  boxPlugin.innerColor = preset.color;
                  boxPlugin.edgeColor = preset.edge;
                }
              }}
              style={() => {
                const active = (getViewerPlugins().boxPlugin?.innerColor ?? '#c8a878') === preset.color;
                return {
                  flex: 1,
                  fontSize: '11px',
                  padding: '5px',
                  background: active ? 'rgba(129, 140, 248, 0.15)' : '',
                  borderColor: active ? '#818cf8' : '',
                };
              }}
            >
              {preset.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AppearanceTab() {
  return (
    <>
      <BoxMaterialThemeCard />
      <MaterialFinishCard />
      <GraphicsOverlayCard />
      <ActiveLayersCard />
      <SelectedLayerEditorCard />
    </>
  );
}
