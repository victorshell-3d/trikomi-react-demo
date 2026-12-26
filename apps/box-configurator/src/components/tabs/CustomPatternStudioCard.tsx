import { boxConfigStore as configStore } from '@trikomi/core/box';
import {
  buildPatternSVG,
  CURATED_PALETTES,
  ENGINE_CATALOG,
  exportPatternPNG,
  exportPatternSVG,
  LATTICE_SLOPES,
  STUDIO_PRESETS,
  svgToDataUrl,
  type BoundaryStyle,
  type CornerAnchor,
  type EdgeSide,
  type EngineId,
  type FrameAlignment,
  type FrameLayout,
  type OppositePair,
  type RhythmProfile,
  type SymmetryMode,
} from '@trikomi/core';

const inputStyle = {
  background: '#1f2937',
  color: 'white',
  border: '1px solid var(--color-border)',
  padding: '5px 8px',
  borderRadius: '6px',
  fontSize: '0.78rem',
  outline: 'none',
  cursor: 'pointer',
  width: '100%',
};

const labelStyle = {
  fontSize: '0.7rem',
  color: 'var(--color-text-muted)',
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
};

const segBtn = (active: boolean) => ({
  flex: 1,
  padding: '5px 8px',
  fontSize: '0.72rem',
  fontWeight: active ? 600 : 400,
  borderRadius: '5px',
  border: active ? '1px solid #818cf8' : '1px solid var(--color-border)',
  background: active ? 'rgba(129, 140, 248, 0.2)' : '#1a1d24',
  color: active ? '#e0e7ff' : 'var(--color-text-muted)',
  cursor: 'pointer',
});

export function CustomPatternStudioCard() {
  const getPreviewUrl = () => svgToDataUrl(buildPatternSVG(configStore.customPattern, 'vfprev-'));
  const getPatternLayers = () => configStore.designElements.filter((e) => e.type === 'pattern');

  return (
    <div className="control-card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div className="control-card-title" style={{ justifyContent: 'space-between', width: '100%' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="7" height="7" />
            <rect x="14" y="3" width="7" height="7" />
            <rect x="14" y="14" width="7" height="7" />
            <rect x="3" y="14" width="7" height="7" />
          </svg>
          Pattern Generator
        </span>
        <span style={{ fontSize: '0.68rem', fontFamily: 'monospace', color: 'var(--color-text-muted)' }}>
          {() => `#${configStore.customPattern.seed}`}
        </span>
      </div>

      {/* Live Preview Tile */}
      <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
        <img
          src={getPreviewUrl}
          alt="Generated pattern preview"
          style={() => ({
            width: '76px',
            height: '76px',
            borderRadius: '8px',
            border: '1px solid var(--color-border)',
            objectFit: 'cover',
            flexShrink: 0,
            background: configStore.customPattern.colors.base,
          })}
        />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1, minWidth: '0' }}>
          <div style={{ display: 'flex', gap: '4px' }}>
            <button
              type="button"
              style={() => segBtn(configStore.customPattern.mode === 'swatch')}
              onClick={() => configStore.setCustomPattern({ mode: 'swatch' })}
            >
              Swatch
            </button>
            <button
              type="button"
              style={() => segBtn(configStore.customPattern.mode === 'framed')}
              onClick={() => configStore.setCustomPattern({ mode: 'framed' })}
            >
              Framed
            </button>
          </div>
          <div style={{ display: 'flex', gap: '4px' }}>
            <button
              type="button"
              onClick={() => configStore.rollCustomPatternSeed()}
              style={{ ...segBtn(false), flex: 1 }}
              title="Roll a new deterministic seed"
            >
              Roll Seed
            </button>
            <button
              type="button"
              onClick={() => exportPatternSVG(configStore.customPattern, 'trikomi-box')}
              style={{ ...segBtn(false), flex: 0, whiteSpace: 'nowrap' }}
              title="Download SVG"
            >
              SVG
            </button>
            <button
              type="button"
              onClick={() => { void exportPatternPNG(configStore.customPattern, 2048, 'trikomi-box'); }}
              style={{ ...segBtn(false), flex: 0, whiteSpace: 'nowrap' }}
              title="Download 2048px PNG"
            >
              PNG
            </button>
          </div>
        </div>
      </div>

      {/* Placement Actions */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
          padding: '8px',
          borderRadius: '7px',
          background: 'rgba(129, 140, 248, 0.08)',
          border: '1px solid rgba(129, 140, 248, 0.25)',
        }}
      >
        {() => {
          const patternLayers = getPatternLayers();
          const hasPatternLayer = patternLayers.length > 0;
          const selectedPatternLayer = configStore.selectedDesignElementId
            ? patternLayers.find((e) => e.id === configStore.selectedDesignElementId)
            : undefined;
          const selectedLayout = configStore.selectedNodeId
            ? configStore.flattenedLayout[configStore.selectedNodeId]
            : undefined;
          const selectedNode = selectedLayout?.node;

          return (
            <>
              <div style={{ fontSize: '0.68rem', color: '#c7d2fe', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>
                  {selectedPatternLayer
                    ? 'Selected Infographic'
                    : hasPatternLayer
                      ? `${patternLayers.length} Infographic Layer(s)`
                      : 'Place as Infographic'}
                </span>
                <span style={{ opacity: 0.75 }}>Logos preserved</span>
              </div>
              {hasPatternLayer && (
                <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.68rem', color: 'var(--color-text-muted)', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={configStore.autoSyncPatternLayers}
                    onChange={(e) => configStore.setAutoSyncPatternLayers((e.currentTarget as HTMLInputElement).checked)}
                  />
                  Live-update infographic layers
                </label>
              )}
              <div style={{ display: 'flex', gap: '4px' }}>
                <button
                  type="button"
                  style={{ ...segBtn(hasPatternLayer), flex: 1 }}
                  onClick={() => configStore.replacePatternLayer()}
                  title="Replaces only pattern infographic layers; keeps logos and text untouched"
                >
                  {selectedPatternLayer
                    ? 'Replace Selected'
                    : hasPatternLayer
                      ? `Replace All (${patternLayers.length})`
                      : '+ Add Infographic'}
                </button>
                {hasPatternLayer && (
                  <button
                    type="button"
                    style={{ ...segBtn(false), flex: 0, whiteSpace: 'nowrap' }}
                    onClick={() => configStore.addPatternLayer()}
                    title="Add another infographic layer"
                  >
                    + Add
                  </button>
                )}
              </div>

              {selectedNode ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', paddingTop: '4px', borderTop: '1px solid rgba(129, 140, 248, 0.2)' }}>
                  <div style={{ fontSize: '0.68rem', color: 'var(--color-text-muted)', display: 'flex', justifyContent: 'space-between' }}>
                    <span>Panel: <strong style={{ color: '#e0e7ff' }}>{selectedNode.name}</strong></span>
                    {selectedNode.pattern && (
                      <button
                        type="button"
                        onClick={() => configStore.setNodePattern(selectedNode.id, null)}
                        style={{ background: 'transparent', border: 'none', color: '#fca5a5', fontSize: '0.68rem', cursor: 'pointer', padding: '0' }}
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    <button
                      type="button"
                      style={{ ...segBtn(Boolean(selectedNode.pattern) && (selectedNode.patternFit ?? 'fit') === 'fit'), flex: 1 }}
                      onClick={() => configStore.setNodePattern(selectedNode.id, configStore.customPattern, 'fit')}
                    >
                      Panel Fit
                    </button>
                    <button
                      type="button"
                      style={{ ...segBtn(Boolean(selectedNode.pattern) && selectedNode.patternFit === 'tile'), flex: 1 }}
                      onClick={() => configStore.setNodePattern(selectedNode.id, configStore.customPattern, 'tile')}
                    >
                      Panel Tile
                    </button>
                  </div>
                </div>
              ) : (
                <div style={{ fontSize: '0.66rem', color: 'var(--color-text-muted)' }}>
                  Tip: Click a panel on the 2D dieline to apply only to that panel.
                </div>
              )}
            </>
          );
        }}
      </div>

      {/* Quick Presets */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <label style={labelStyle}>Studio Presets</label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '4px' }}>
          {STUDIO_PRESETS.map((preset) => (
            <button
              type="button"
              onClick={() => configStore.applyCustomPatternPreset(preset)}
              style={{
                padding: '4px 6px',
                fontSize: '0.68rem',
                borderRadius: '5px',
                border: '1px solid var(--color-border)',
                background: '#1a1d24',
                color: 'var(--color-text-main)',
                cursor: 'pointer',
                textAlign: 'left',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {preset.name}
            </button>
          ))}
        </div>
      </div>

      {/* Engine */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <label style={labelStyle}>Pattern Engine</label>
        <select
          value={() => configStore.customPattern.engine}
          onChange={(e) => configStore.setCustomPattern({ engine: (e.currentTarget as HTMLSelectElement).value as EngineId })}
          style={inputStyle}
        >
          {ENGINE_CATALOG.map((eng) => (
            <option value={eng.id}>{eng.name}</option>
          ))}
        </select>
      </div>

      {/* Curated Palettes */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <label style={labelStyle}>Palette</label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '4px' }}>
          {CURATED_PALETTES.map((pal) => (
            <button
              type="button"
              title={pal.name}
              onClick={() =>
                configStore.setCustomPattern({
                  colors: { base: pal.base, primary: pal.primary, accent: pal.accent },
                })
              }
              style={() => {
                const c = configStore.customPattern.colors;
                const active =
                  c.base.toLowerCase() === pal.base.toLowerCase() &&
                  c.primary.toLowerCase() === pal.primary.toLowerCase() &&
                  c.accent.toLowerCase() === pal.accent.toLowerCase();
                return {
                  height: '20px',
                  padding: '0',
                  borderRadius: '4px',
                  border: active ? '2px solid #818cf8' : '1px solid rgba(255,255,255,0.18)',
                  background: `linear-gradient(110deg, ${pal.base} 0 38%, ${pal.primary} 38% 76%, ${pal.accent} 76% 100%)`,
                  cursor: 'pointer',
                };
              }}
            />
          ))}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', marginTop: '4px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.68rem', color: 'var(--color-text-muted)' }}>
            <input
              type="color"
              value={() => configStore.customPattern.colors.base}
              onInput={(e) => configStore.setCustomPattern({ colors: { base: (e.currentTarget as HTMLInputElement).value } })}
              style={{ width: '24px', height: '20px', padding: '0', border: 'none', background: 'transparent', cursor: 'pointer' }}
            />
            Base
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.68rem', color: 'var(--color-text-muted)' }}>
            <input
              type="color"
              value={() => configStore.customPattern.colors.primary}
              onInput={(e) => configStore.setCustomPattern({ colors: { primary: (e.currentTarget as HTMLInputElement).value } })}
              style={{ width: '24px', height: '20px', padding: '0', border: 'none', background: 'transparent', cursor: 'pointer' }}
            />
            Primary
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.68rem', color: 'var(--color-text-muted)' }}>
            <input
              type="color"
              value={() => configStore.customPattern.colors.accent}
              onInput={(e) => configStore.setCustomPattern({ colors: { accent: (e.currentTarget as HTMLInputElement).value } })}
              style={{ width: '24px', height: '20px', padding: '0', border: 'none', background: 'transparent', cursor: 'pointer' }}
            />
            Accent
          </label>
        </div>
      </div>

      {/* Rhythm / Symmetry / Slope */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
          <label style={labelStyle}>Rhythm</label>
          <select
            value={() => configStore.customPattern.rhythm}
            onChange={(e) => configStore.setCustomPattern({ rhythm: (e.currentTarget as HTMLSelectElement).value as RhythmProfile })}
            style={inputStyle}
          >
            <option value="uniform">Uniform</option>
            <option value="taper">Taper</option>
            <option value="cadence">Cadence</option>
            <option value="cascade">Cascade</option>
          </select>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
          <label style={labelStyle}>Symmetry</label>
          <select
            value={() => configStore.customPattern.symmetry}
            onChange={(e) => configStore.setCustomPattern({ symmetry: (e.currentTarget as HTMLSelectElement).value as SymmetryMode })}
            style={inputStyle}
          >
            <option value="seamless">Seamless</option>
            <option value="axis-mirror">Axis Mirror</option>
            <option value="quad-mirror">Quad Mirror</option>
            <option value="glide-shift">Glide Shift</option>
          </select>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
        <label style={labelStyle}>Angle Slope</label>
        <select
          value={() => configStore.customPattern.slopeId}
          onChange={(e) => configStore.setCustomPattern({ slopeId: (e.currentTarget as HTMLSelectElement).value })}
          style={inputStyle}
        >
          {LATTICE_SLOPES.map((s) => (
            <option value={s.id}>{s.label}</option>
          ))}
        </select>
      </div>

      {/* Geometry Sliders */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <label style={labelStyle}>
          <span>Density</span>
          <span>{() => String(configStore.customPattern.density)}</span>
        </label>
        <input
          type="range"
          min={3}
          max={16}
          step={1}
          value={() => configStore.customPattern.density}
          onInput={(e) => configStore.setCustomPattern({ density: Number((e.currentTarget as HTMLInputElement).value) })}
          style={{ width: '100%' }}
        />

        <label style={labelStyle}>
          <span>Fill Ratio</span>
          <span>{() => `${Math.round(configStore.customPattern.fillRatio * 100)}%`}</span>
        </label>
        <input
          type="range"
          min={0.18}
          max={0.92}
          step={0.02}
          value={() => configStore.customPattern.fillRatio}
          onInput={(e) => configStore.setCustomPattern({ fillRatio: Number((e.currentTarget as HTMLInputElement).value) })}
          style={{ width: '100%' }}
        />

        <label style={labelStyle}>
          <span>Wave Bend</span>
          <span>{() => `${configStore.customPattern.waveBend}%`}</span>
        </label>
        <input
          type="range"
          min={0}
          max={100}
          step={2}
          value={() => configStore.customPattern.waveBend}
          onInput={(e) => configStore.setCustomPattern({ waveBend: Number((e.currentTarget as HTMLInputElement).value) })}
          style={{ width: '100%' }}
        />
      </div>

      {/* Tonal Shading & Accent */}
      <div style={{ display: 'flex', gap: '10px', alignItems: 'center', fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={() => configStore.customPattern.tonalShading}
            onChange={(e) => configStore.setCustomPattern({ tonalShading: (e.currentTarget as HTMLInputElement).checked })}
          />
          Tonal Shade
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={() => configStore.customPattern.useAccent}
            onChange={(e) => configStore.setCustomPattern({ useAccent: (e.currentTarget as HTMLInputElement).checked })}
          />
          Use Accent
        </label>
      </div>

      {() => configStore.customPattern.useAccent && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
          <label style={labelStyle}>
            <span>Accent Every Nth</span>
            <span>{() => String(configStore.customPattern.accentStride)}</span>
          </label>
          <input
            type="range"
            min={2}
            max={8}
            step={1}
            value={() => configStore.customPattern.accentStride}
            onInput={(e) => configStore.setCustomPattern({ accentStride: Number((e.currentTarget as HTMLInputElement).value) })}
            style={{ width: '100%' }}
          />
        </div>
      )}

      {/* Framed Controls */}
      {() => {
        const cfg = configStore.customPattern;
        if (cfg.mode !== 'framed') return null;
        return (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              paddingTop: '6px',
              borderTop: '1px solid var(--color-border)',
            }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                <label style={labelStyle}>Frame Layout</label>
                <select
                  value={cfg.frame.layout}
                  onChange={(e) =>
                    configStore.setCustomPattern({ frame: { layout: (e.currentTarget as HTMLSelectElement).value as FrameLayout } })
                  }
                  style={inputStyle}
                >
                  <option value="half-diagonal">Half Diagonal</option>
                  <option value="single-corner">Single Corner</option>
                  <option value="opposite-corners">Opposite Corners</option>
                  <option value="edge-band">Edge Band</option>
                </select>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                <label style={labelStyle}>Alignment</label>
                <select
                  value={cfg.frame.alignment}
                  onChange={(e) =>
                    configStore.setCustomPattern({ frame: { alignment: (e.currentTarget as HTMLSelectElement).value as FrameAlignment } })
                  }
                  style={inputStyle}
                >
                  <option value="parallel">Parallel</option>
                  <option value="perpendicular">Perpendicular</option>
                  <option value="chevron45">Chevron 45°</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                <label style={labelStyle}>Boundary</label>
                <select
                  value={cfg.frame.boundaryStyle}
                  onChange={(e) =>
                    configStore.setCustomPattern({ frame: { boundaryStyle: (e.currentTarget as HTMLSelectElement).value as BoundaryStyle } })
                  }
                  style={inputStyle}
                >
                  <option value="sharp-trim">Sharp Trim</option>
                  <option value="stair-step">Stair Step</option>
                  <option value="soft-fade">Soft Fade</option>
                </select>
              </div>
              {cfg.frame.layout === 'single-corner' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <label style={labelStyle}>Corner</label>
                  <select
                    value={cfg.frame.corner}
                    onChange={(e) =>
                      configStore.setCustomPattern({ frame: { corner: (e.currentTarget as HTMLSelectElement).value as CornerAnchor } })
                    }
                    style={inputStyle}
                  >
                    <option value="tl">Top Left</option>
                    <option value="tr">Top Right</option>
                    <option value="bl">Bottom Left</option>
                    <option value="br">Bottom Right</option>
                  </select>
                </div>
              )}
              {cfg.frame.layout === 'opposite-corners' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <label style={labelStyle}>Pair</label>
                  <select
                    value={cfg.frame.oppositePair}
                    onChange={(e) =>
                      configStore.setCustomPattern({ frame: { oppositePair: (e.currentTarget as HTMLSelectElement).value as OppositePair } })
                    }
                    style={inputStyle}
                  >
                    <option value="tl-br">TL + BR</option>
                    <option value="tr-bl">TR + BL</option>
                  </select>
                </div>
              )}
              {cfg.frame.layout === 'edge-band' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <label style={labelStyle}>Edge</label>
                  <select
                    value={cfg.frame.edgeSide}
                    onChange={(e) =>
                      configStore.setCustomPattern({ frame: { edgeSide: (e.currentTarget as HTMLSelectElement).value as EdgeSide } })
                    }
                    style={inputStyle}
                  >
                    <option value="top">Top</option>
                    <option value="bottom">Bottom</option>
                    <option value="left">Left</option>
                    <option value="right">Right</option>
                  </select>
                </div>
              )}
            </div>

            <label style={labelStyle}>
              <span>Coverage</span>
              <span>{`${cfg.frame.coverage}%`}</span>
            </label>
            <input
              type="range"
              min={18}
              max={85}
              step={1}
              value={cfg.frame.coverage}
              onInput={(e) => configStore.setCustomPattern({ frame: { coverage: Number((e.currentTarget as HTMLInputElement).value) } })}
              style={{ width: '100%' }}
            />
          </div>
        );
      }}
    </div>
  );
}
