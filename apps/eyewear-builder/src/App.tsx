import React, { useEffect, useMemo, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { GpuProfileCanvas } from './components/GpuProfileCanvas';
import { Eyewear3DView } from './components/Eyewear3DView';
import { VectorCanvas } from './components/VectorCanvas';
import {
  eyewearStore,
  mirrorPathPoints,
  FRAME_PRESETS,
  TEMPLE_PRESETS,
  FRAME_MATERIALS,
  LENS_MATERIALS,
  MATERIAL_COMBOS,
  getFrameMaterial,
  getLensMaterial
} from '@trikomi/core/eyewear';

type CatalogTab = 'frames' | 'materials' | 'tune';
type FrameCategory = 'all' | 'dual' | 'double-bridge' | 'monoshield' | 'half-rim' | 'rimless';
type ViewMode = '2d' | 'split' | '3d' | 'studio';

export const App: React.FC = observer(() => {
  const [viewMode, setViewMode] = useState<ViewMode>('3d');
  const [activeTab, setActiveTab] = useState<CatalogTab>('frames');
  const [catalogOpen, setCatalogOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState<FrameCategory>('all');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 2600);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        eyewearStore.undo();
      } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
        e.preventDefault();
        eyewearStore.redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const filteredPresets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return FRAME_PRESETS.filter((fp) => {
      const mode = fp.frameMode ?? 'dual';
      if (category !== 'all' && mode !== category) return false;
      if (q && !fp.name.toLowerCase().includes(q) && !fp.id.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [searchQuery, category]);

  const activePreset = FRAME_PRESETS.find((p) => p.id === eyewearStore.activeFrameId);

  return (
    <div className={`builder-shell ${viewMode === 'studio' ? 'builder-shell--studio' : ''}`}>
      <div className="builder-backdrop" aria-hidden="true">
        <div className="builder-backdrop__glow builder-backdrop__glow--top" />
        <div className="builder-backdrop__glow builder-backdrop__glow--bottom" />
        <svg
          className="builder-backdrop__ribbons"
          viewBox="0 0 1440 810"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="bSilverArc1" x1="650" y1="0" x2="1200" y2="600" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#f2f5ff" stopOpacity="0.65" />
              <stop offset="40%" stopColor="#9ca3c9" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#06060b" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="bSilverArc2" x1="0" y1="680" x2="620" y2="520" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#e4e9fa" stopOpacity="0.55" />
              <stop offset="50%" stopColor="#7c82a8" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#06060b" stopOpacity="0" />
            </linearGradient>
            <filter id="bSoftBlur" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="16" />
            </filter>
          </defs>
          <path d="M 1180 -80 C 960 60, 920 340, 1080 560 C 1180 700, 1340 760, 1520 740" stroke="url(#bSilverArc1)" strokeWidth="115" strokeLinecap="round" filter="url(#bSoftBlur)" />
          <path d="M -80 760 C 120 620, 380 570, 590 730" stroke="url(#bSilverArc2)" strokeWidth="130" strokeLinecap="round" filter="url(#bSoftBlur)" />
        </svg>
      </div>

      <header className="builder-header">
        <div className="builder-title">
          <span>Trikomi Eyewear Studio</span>
          <span className="builder-badge">{eyewearStore.frameMode}</span>
          {activePreset && (
            <span style={{ fontSize: '12px', color: '#94a3b8', fontWeight: 500 }}>
              {activePreset.name}
            </span>
          )}
        </div>
        <div className="header-actions">
          <div className="view-mode-group" role="group" aria-label="View Mode">
            {(
              [
                { id: '2d', label: '2D' },
                { id: 'split', label: 'Split' },
                { id: '3d', label: '3D' },
                { id: 'studio', label: 'Studio' }
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                className={`view-mode-btn ${viewMode === m.id ? 'active' : ''}`}
                onClick={() => setViewMode(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className={`hdr-btn ${catalogOpen ? 'active' : ''}`}
            onClick={() => setCatalogOpen((v) => !v)}
          >
            {catalogOpen ? 'Hide Catalog' : 'Show Catalog'}
          </button>
          <button
            type="button"
            className="hdr-btn"
            disabled={!eyewearStore.canUndo}
            onClick={() => eyewearStore.undo()}
            title="Undo (Ctrl+Z)"
          >
            Undo
          </button>
          <button
            type="button"
            className="hdr-btn"
            disabled={!eyewearStore.canRedo}
            onClick={() => eyewearStore.redo()}
            title="Redo (Ctrl+Y / Ctrl+Shift+Z)"
          >
            Redo
          </button>
          <button
            type="button"
            className={`hdr-btn ${eyewearStore.wireframe ? 'active' : ''}`}
            onClick={() => eyewearStore.setParam('wireframe', !eyewearStore.wireframe)}
          >
            {eyewearStore.wireframe ? 'Wireframe: ON' : 'Wireframe'}
          </button>
          <button
            type="button"
            className="hdr-btn"
            onClick={() => eyewearStore.resetDefaults()}
          >
            Reset
          </button>
        </div>
      </header>

      <main
        className={`studio-workspace ${viewMode !== 'split' ? 'view-single' : ''} ${
          catalogOpen ? '' : 'catalog-hidden'
        }`}
      >
        {catalogOpen && (
          <aside className="catalog-sidebar">
            <div className="catalog-tabs">
              <button
                type="button"
                className={`catalog-tab ${activeTab === 'frames' ? 'active' : ''}`}
                onClick={() => setActiveTab('frames')}
              >
                Frames ({FRAME_PRESETS.length})
              </button>
              <button
                type="button"
                className={`catalog-tab ${activeTab === 'materials' ? 'active' : ''}`}
                onClick={() => setActiveTab('materials')}
              >
                Materials
              </button>
              <button
                type="button"
                className={`catalog-tab ${activeTab === 'tune' ? 'active' : ''}`}
                onClick={() => setActiveTab('tune')}
              >
                Tune
              </button>
            </div>

            <div className="catalog-body">
              {activeTab === 'frames' && (
                <>
                  <input
                    type="text"
                    className="catalog-search"
                    placeholder={`Search ${FRAME_PRESETS.length} frame styles...`}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  <div className="filter-pills">
                    {(
                      [
                        { id: 'all', label: `All (${FRAME_PRESETS.length})` },
                        { id: 'dual', label: 'Dual Rim' },
                        { id: 'monoshield', label: 'Shield' },
                        { id: 'double-bridge', label: 'Aviator' },
                        { id: 'half-rim', label: 'Half-Rim' },
                        { id: 'rimless', label: 'Rimless' }
                      ] as const
                    ).map((pill) => (
                      <button
                        key={pill.id}
                        type="button"
                        className={`filter-pill ${category === pill.id ? 'active' : ''}`}
                        onClick={() => setCategory(pill.id)}
                      >
                        {pill.label}
                      </button>
                    ))}
                  </div>

                  <div>
                    <div className="section-label">Frame Shapes</div>
                    <div className="preset-grid">
                      {filteredPresets.map((fp) => {
                        const isActive = eyewearStore.activeFrameId === fp.id;
                        return (
                          <button
                            key={fp.id}
                            type="button"
                            title={fp.name}
                            className={`preset-card ${isActive ? 'active' : ''}`}
                            onClick={() =>
                              eyewearStore.applyFramePreset(fp.lensPoints, fp.framePoints, fp.rimCenterX, {
                                id: fp.id,
                                frameMode: fp.frameMode,
                                upperBridgePoints: fp.upperBridgePoints,
                                templeJoint: fp.templeJoint
                              })
                            }
                          >
                            <svg viewBox={fp.svgViewBox} width={76} height={32}>
                              {fp.thumbPaths.map((p, idx) => (
                                <path
                                  key={idx}
                                  d={p.d}
                                  fill={p.role === 'lens' ? 'rgba(255,255,255,0.22)' : 'rgba(56,189,248,0.28)'}
                                  stroke={p.role === 'lens' ? '#e2e8f0' : '#38bdf8'}
                                  strokeWidth={2.2}
                                />
                              ))}
                            </svg>
                            <span className="preset-card-name">{fp.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="section-label">Temple Arms</div>
                    <div className="temple-grid">
                      {TEMPLE_PRESETS.map((tp) => {
                        const isActive = eyewearStore.activeTempleId === tp.id;
                        return (
                          <button
                            key={tp.id}
                            type="button"
                            className={`preset-card ${isActive ? 'active' : ''}`}
                            onClick={() => eyewearStore.applyTemplePreset(tp.templePoints, tp.id)}
                          >
                            <svg viewBox={tp.svgViewBox} width={72} height={24}>
                              {tp.thumbPaths.map((p, idx) => (
                                <path
                                  key={idx}
                                  d={p.d}
                                  fill="rgba(96,165,250,0.35)"
                                  stroke="#60a5fa"
                                  strokeWidth={4}
                                />
                              ))}
                            </svg>
                            <span className="preset-card-name">{tp.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'materials' && (
                <>
                  <div>
                    <div className="section-label">Curated Studio Combos</div>
                    <div className="combo-grid">
                      {MATERIAL_COMBOS.map((mc) => {
                        const fSpec = getFrameMaterial(mc.frameMaterialId);
                        const tSpec = getFrameMaterial(mc.templeMaterialId);
                        const lSpec = getLensMaterial(mc.lensMaterialId);
                        const active = eyewearStore.activeComboId === mc.id;
                        return (
                          <button
                            key={mc.id}
                            type="button"
                            className={`combo-card ${active ? 'active' : ''}`}
                            onClick={() => eyewearStore.applyMaterialCombo(mc.id)}
                          >
                            <div className="swatch-trio">
                              <span
                                className="swatch-dot"
                                style={{ background: fSpec.attenuationColor ?? fSpec.color }}
                                title="Rim"
                              />
                              <span
                                className="swatch-dot"
                                style={{ background: tSpec.attenuationColor ?? tSpec.color }}
                                title="Temple"
                              />
                              <span
                                className="swatch-dot"
                                style={{
                                  background: lSpec.gradientBottomColor
                                    ? `linear-gradient(180deg, ${lSpec.color}, ${lSpec.gradientBottomColor})`
                                    : lSpec.color
                                }}
                                title="Lens"
                              />
                            </div>
                            <span className="preset-card-name" style={{ textAlign: 'left' }}>
                              {mc.name}
                            </span>
                            <span className="material-sub" style={{ textAlign: 'left', fontSize: 10 }}>
                              {mc.tagline}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="section-label">Rim Material</div>
                    <div className="material-list">
                      {FRAME_MATERIALS.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          className={`material-row ${eyewearStore.frameMaterialId === m.id ? 'active' : ''}`}
                          onClick={() => eyewearStore.setFrameMaterial(m.id)}
                        >
                          <span className="swatch-dot" style={{ background: m.color, width: 18, height: 18 }} />
                          <div className="material-meta">
                            <span className="material-name">{m.name}</span>
                            <span className="material-sub">{m.realWorldType}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="section-label">Temple Material</div>
                    <div className="material-list">
                      {FRAME_MATERIALS.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          className={`material-row ${eyewearStore.templeMaterialId === m.id ? 'active' : ''}`}
                          onClick={() => eyewearStore.setTempleMaterial(m.id)}
                        >
                          <span className="swatch-dot" style={{ background: m.color, width: 18, height: 18 }} />
                          <div className="material-meta">
                            <span className="material-name">{m.name}</span>
                            <span className="material-sub">{m.realWorldType}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    {(
                      [
                        ['optical', 'Optical & Photochromic'],
                        ['sun', 'Sunglass Solid Tints'],
                        ['gradient', 'Sunglass Gradients'],
                        ['mirror', 'Flash & Iridium Mirrors']
                      ] as const
                    ).map(([cat, title]) => (
                      <div key={cat} style={{ marginBottom: 10 }}>
                        <div className="section-label">{title}</div>
                        <div className="material-list">
                          {LENS_MATERIALS.filter((m) => m.category === cat).map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              className={`material-row ${eyewearStore.lensMaterialId === m.id ? 'active' : ''}`}
                              onClick={() => eyewearStore.setLensMaterial(m.id)}
                            >
                              <span
                                className="swatch-dot"
                                style={{
                                  background: m.gradientBottomColor
                                    ? `linear-gradient(180deg, ${m.color}, ${m.gradientBottomColor})`
                                    : m.color,
                                  width: 18,
                                  height: 18
                                }}
                              />
                              <div className="material-meta">
                                <span className="material-name">{m.name}</span>
                                <span className="material-sub">{m.realWorldType}</span>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {activeTab === 'tune' && (
                <>
                  <div className="tune-card">
                    <div className="control-item-row" style={{ fontSize: '11px', color: '#94a3b8' }}>
                      <span>Optical Stamp</span>
                      <span className="control-value">
                        {Math.round(eyewearStore.lensWidth)} □ {Math.round(eyewearStore.bridgeWidth)} -{' '}
                        {Math.round(eyewearStore.templeLength)}
                      </span>
                    </div>

                    {eyewearStore.frameMode !== 'monoshield' && (
                      <div className="control-item">
                        <div className="control-item-row">
                          <span>Construction</span>
                          <span className="control-value">{eyewearStore.frameMode}</span>
                        </div>
                        <div className="filter-pills" style={{ marginTop: 4 }}>
                          {(
                            [
                              { id: 'dual', label: 'Full Rim' },
                              { id: 'rimless', label: 'Rimless / Drill-Mount' }
                            ] as const
                          ).map((modeOpt) => (
                            <button
                              key={modeOpt.id}
                              type="button"
                              className={`filter-pill ${eyewearStore.frameMode === modeOpt.id ? 'active' : ''}`}
                              onClick={() => eyewearStore.setFrameMode(modeOpt.id)}
                            >
                              {modeOpt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <label
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: '11px',
                        color: '#cbd5e1',
                        cursor: 'pointer'
                      }}
                    >
                      <span>Silicone Nose Pads &amp; Arms</span>
                      <input
                        type="checkbox"
                        checked={eyewearStore.showNosePads}
                        onChange={(e) => eyewearStore.setParam('showNosePads', e.target.checked)}
                        style={{ accentColor: '#38bdf8', width: 15, height: 15 }}
                      />
                    </label>

                    <label
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: '11px',
                        color: '#cbd5e1',
                        cursor: 'pointer'
                      }}
                    >
                      <span>Endpiece Lugs (Thin Rim)</span>
                      <input
                        type="checkbox"
                        checked={eyewearStore.showEndpieceLugs}
                        onChange={(e) => eyewearStore.setParam('showEndpieceLugs', e.target.checked)}
                        style={{ accentColor: '#38bdf8', width: 15, height: 15 }}
                      />
                    </label>

                    <label
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: '11px',
                        color: '#cbd5e1',
                        cursor: 'pointer'
                      }}
                    >
                      <span>Gradient Sun Lens</span>
                      <input
                        type="checkbox"
                        checked={eyewearStore.gradientLens}
                        onChange={(e) => eyewearStore.setParam('gradientLens', e.target.checked)}
                        style={{ accentColor: '#38bdf8', width: 15, height: 15 }}
                      />
                    </label>

                    <div className="control-item">
                      <div className="control-item-row">
                        <span>Rim Thickness</span>
                        <span className="control-value">{eyewearStore.rimThickness.toFixed(1)} mm</span>
                      </div>
                      <input
                        type="range"
                        min={1.8}
                        max={6.0}
                        step={0.1}
                        value={eyewearStore.rimThickness}
                        onChange={(e) => eyewearStore.setParam('rimThickness', parseFloat(e.target.value))}
                      />
                    </div>

                    <div className="control-item">
                      <div className="control-item-row">
                        <span>Temple Length</span>
                        <span className="control-value">{eyewearStore.templeLength.toFixed(0)} mm</span>
                      </div>
                      <input
                        type="range"
                        min={120}
                        max={160}
                        step={1}
                        value={eyewearStore.templeLength}
                        onChange={(e) => eyewearStore.setParam('templeLength', parseFloat(e.target.value))}
                      />
                    </div>

                    <div className="control-item">
                      <div className="control-item-row">
                        <span>Lens Opacity</span>
                        <span className="control-value">{Math.round(eyewearStore.lensOpacity * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0.05}
                        max={0.9}
                        step={0.05}
                        value={eyewearStore.lensOpacity}
                        onChange={(e) => eyewearStore.setParam('lensOpacity', parseFloat(e.target.value))}
                      />
                    </div>

                    <div className="control-item">
                      <div className="control-item-row">
                        <span>Half-Rim Crop</span>
                        <span className="control-value">{Math.round(eyewearStore.frameCrop * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={0.85}
                        step={0.05}
                        value={eyewearStore.frameCrop}
                        onChange={(e) => eyewearStore.setParam('frameCrop', parseFloat(e.target.value))}
                      />
                    </div>
                  </div>

                  <div className="shortcut-box">
                    <div className="section-label">2D Editor Controls</div>
                    <div><strong>Drag Rose Dot</strong> — Move Temple Hinge</div>
                    <div><strong>Alt + Click</strong> — Add Bezier Point</div>
                    <div><strong>Right-Click</strong> — Remove Point</div>
                    <div><strong>K / J / L</strong> — Sharp / Left / Right Handle</div>
                    <div><strong>Ctrl + Shift + Drag</strong> — Pan View</div>
                  </div>
                </>
              )}
            </div>
          </aside>
        )}

        {viewMode !== '3d' && (
          <div className="editors-column">
            <div style={{ flex: 7, minHeight: 0, borderBottom: '1px solid #1e293b' }}>
              <GpuProfileCanvas />
            </div>
            <div style={{ flex: 3, minHeight: 0 }}>
              <VectorCanvas
                layers={[
                  {
                    id: 'wrap-left',
                    points: mirrorPathPoints(eyewearStore.wrapPoints),
                    color: '#f59e0b',
                    closed: false,
                    editable: false
                  },
                  {
                    id: 'wrap',
                    points: eyewearStore.wrapPoints,
                    color: '#f59e0b',
                    closed: false,
                    editable: true,
                    lockEndsX: false
                  }
                ]}
                label="Top Wrap Curve (Z vs X)"
                onUpdatePoint={(_, idx, patch) => {
                  eyewearStore.updatePoint('wrap', idx, idx === 0 ? { ...patch, x: 0 } : patch);
                }}
                onInsertPoint={(_, afterIdx, x, y) => {
                  eyewearStore.insertPoint('wrap', afterIdx, x, y);
                }}
                onRemovePoint={(_, idx) => {
                  eyewearStore.removePoint('wrap', idx);
                }}
                onSetHandleMode={(_, idx, mode) => {
                  eyewearStore.setHandleMode('wrap', idx, mode);
                }}
                onCommit={() => eyewearStore.pushHistory()}
              />
            </div>
          </div>
        )}

        {viewMode !== '2d' && (
          <div style={{ display: 'flex', minHeight: 0, minWidth: 0, position: 'relative' }}>
            <Eyewear3DView studioMode={viewMode === 'studio'} onToast={showToast} />
          </div>
        )}
      </main>

      {toastMessage && (
        <div className="builder-toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </div>
  );
});

export default App;
