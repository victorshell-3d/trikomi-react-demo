import React, { useState, useRef, useEffect } from 'react';
import { observer } from 'mobx-react-lite';
import {
  GARMENT_SIZES,
  type GarmentSize,
  useConfigStore,
} from '../store/ConfiguratorStore';
import {
  getPatternsForCategory,
  getWearById,
  type DesignPattern,
} from '../catalog/garmentCatalog';
import {
  BOTTOM_STYLE_OPTIONS,
  ENV_MAP_OPTIONS,
  FABRIC_OPTIONS,
  getAllowedCuts,
  getAllowedHems,
  getAllowedSleeves,
  TOP_STYLE_OPTIONS,
} from '../catalog/garmentPresets';
import { getLogoPlacements } from '../catalog/logoPlacements';
import { useViewerPlugins } from '../hooks/useViewerPlugins';
import {
  buildPatternSVG,
  CURATED_PALETTES,
  DEFAULT_PATTERN_CONFIG,
  ENGINE_CATALOG,
  svgToDataUrl,
  type EngineId,
  type GeneratorMode,
  type PatternConfig,
  type RhythmProfile,
  type SymmetryMode,
} from '@trikomi/core';

type ActivePanel =
  | 'wear'
  | 'pattern'
  | 'color'
  | 'texture'
  | 'appearance'
  | 'logo'
  | 'text'
  | 'roster'
  | 'finishing'
  | null;

const COLOR_PALETTE = [
  '#ffffff', '#0f172a', '#dc2626', '#ea580c', '#eab308',
  '#16a34a', '#0284c7', '#4f46e5', '#9333ea', '#db2777',
];

interface MobileConfigDockProps {
  onOpenUVEditor?: () => void;
}

const SPORTS_FONTS: Array<{ id: string; label: string }> = [
  { id: 'Anton', label: 'Anton' },
  { id: 'Bebas Neue', label: 'Bebas' },
  { id: 'Graduate', label: 'Varsity' },
  { id: 'Oswald', label: 'Oswald' },
  { id: 'Teko', label: 'Teko' },
];

const DEFAULT_TOP_CENTER = { x: 461, y: 382 };
const DEFAULT_BOTTOM_CENTER = { x: 715, y: 740 };

function getViewForOverlay(
  item: { x: number; y: number; width: number; height: number },
  category: 'top' | 'bottom' = 'top'
): 'front' | 'back' | 'left' | 'right' {
  const cx = item.x + item.width / 2;
  const cy = item.y + item.height / 2;
  if (category === 'bottom') {
    return cx < 512 || cx > 1536 ? 'back' : 'front';
  }
  if (cy > 1020) return cx < 560 ? 'left' : 'right';
  return cx > 980 ? 'back' : 'front';
}

export const MobileConfigDock: React.FC<MobileConfigDockProps> = observer(({ onOpenUVEditor }) => {
  const configStore = useConfigStore();
  const { sportswearPlugin } = useViewerPlugins();
  const [activePanel, setActivePanel] = useState<ActivePanel>('color');
  const popupRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const patternRowRef = useRef<HTMLDivElement>(null);
  const quickPatternStripRef = useRef<HTMLDivElement>(null);

  const [newTextStr, setNewTextStr] = useState('');
  const [selectedFont, setSelectedFont] = useState('Anton');
  const [selectedTextColor, setSelectedTextColor] = useState('#ffffff');

  const [rosterName, setRosterName] = useState('');
  const [rosterNumber, setRosterNumber] = useState('');
  const [rosterSize, setRosterSize] = useState<GarmentSize>('L');

  // Keep the selected pattern scrolled into view in both the Pattern panel and quick strip
  useEffect(() => {
    const scrollActiveIntoView = (container: HTMLDivElement | null) => {
      if (!container) return;
      const activeEl = container.querySelector<HTMLElement>('.active');
      if (!activeEl) return;
      const targetLeft = activeEl.offsetLeft - (container.clientWidth - activeEl.offsetWidth) / 2;
      container.scrollLeft = Math.max(0, targetLeft);
    };
    const raf = requestAnimationFrame(() => {
      if (activePanel === 'pattern') {
        scrollActiveIntoView(patternRowRef.current);
      }
      scrollActiveIntoView(quickPatternStripRef.current);
    });
    return () => cancelAnimationFrame(raf);
  }, [activePanel, configStore.selectedPatternId, configStore.garmentCategory]);

  const togglePanel = (panel: ActivePanel) => {
    setActivePanel((prev) => (prev === panel ? null : panel));
  };

  const [showCustomPattern, setShowCustomPattern] = useState(false);
  const [customPattern, setCustomPattern] = useState<PatternConfig>(() => ({
    ...DEFAULT_PATTERN_CONFIG,
    colors: { ...DEFAULT_PATTERN_CONFIG.colors },
    frame: { ...DEFAULT_PATTERN_CONFIG.frame },
  }));

  const applyCustomPattern = (next: PatternConfig) => {
    setCustomPattern(next);
    configStore.setSelectedPattern('custom');
    const url = svgToDataUrl(buildPatternSVG(next, 'sw-'));
    configStore.setCustomPatternSvg(url);
    void sportswearPlugin?.setPattern(url, true);
  };

  const handleSelectPattern = (pattern: DesignPattern) => {
    setShowCustomPattern(false);
    configStore.setSelectedPattern(pattern.id);
    void sportswearPlugin?.setPattern(pattern.svg, true);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !sportswearPlugin) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const src = event.target?.result;
      if (typeof src !== 'string') return;
      const newId = `logo-${Date.now()}`;
      const size = configStore.garmentCategory === 'bottom' ? 140 : 240;
      const defaultCenter =
        configStore.garmentCategory === 'bottom' ? DEFAULT_BOTTOM_CENTER : DEFAULT_TOP_CENTER;
      const cx = defaultCenter.x;
      const cy = defaultCenter.y;
      const addWithDimensions = (natW: number, natH: number) => {
        const aspect = natW > 0 && natH > 0 ? natW / natH : 1;
        let width = size;
        let height = size;
        if (aspect >= 1) {
          height = Math.round(size / aspect);
        } else {
          width = Math.round(size * aspect);
        }
        sportswearPlugin.addLogo({
          id: newId,
          src,
          x: cx - width / 2,
          y: cy - height / 2,
          width,
          height,
          rotation: 0,
        });
        sportswearPlugin.selectedLogoId = newId;
        sportswearPlugin.setView('front');
      };

      const img = new Image();
      img.onload = () => addWithDimensions(img.naturalWidth, img.naturalHeight);
      img.onerror = () => addWithDimensions(1, 1);
      img.src = src;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAddText = () => {
    if (!newTextStr.trim() || !sportswearPlugin) return;
    const text = newTextStr.trim();
    const newId = `text-${Date.now()}`;
    const height = configStore.garmentCategory === 'bottom' ? 72 : 100;
    const defaultCenter =
      configStore.garmentCategory === 'bottom' ? DEFAULT_BOTTOM_CENTER : DEFAULT_TOP_CENTER;
    const cx = defaultCenter.x;
    const cy = defaultCenter.y;
    sportswearPlugin.addText({
      id: newId,
      text,
      fontFamily: selectedFont,
      color: selectedTextColor,
      x: cx,
      y: cy - height / 2,
      height,
      rotation: 0,
      role: 'custom',
    });
    const added = sportswearPlugin.logos.find((l) => l.id === newId);
    if (added) {
      sportswearPlugin.updateLogo(newId, {
        x: cx - added.width / 2,
        y: cy - added.height / 2,
      });
    }
    sportswearPlugin.selectedLogoId = newId;
    sportswearPlugin.setView('front');
    setNewTextStr('');
  };

  const handleTextColorSelect = (hex: string) => {
    setSelectedTextColor(hex);
    if (sportswearPlugin?.selectedTextId) {
      sportswearPlugin.updateText(sportswearPlugin.selectedTextId, { color: hex });
    }
  };

  const handleAddRosterPlayer = () => {
    if (!rosterName.trim() && !rosterNumber.trim()) return;
    const entry = configStore.addRosterPlayer(rosterName, rosterNumber, rosterSize);
    sportswearPlugin?.applyRosterPlayer(entry.name, entry.number);
    setRosterName('');
    setRosterNumber('');
  };

  const currentWear = getWearById(configStore.selectedWearId);
  const parts = sportswearPlugin?.parts ?? [];

  const hasModifiedColors = parts.some(
    (p) => p.originalColor && p.color.toUpperCase() !== p.originalColor.toUpperCase()
  );

  const handleResetColors = () => {
    if (!sportswearPlugin || parts.length === 0) return;
    parts.forEach((p) => {
      if (p.originalColor) {
        sportswearPlugin.setPartColor(p.id, p.originalColor);
      }
    });
    configStore.setCategoryColors(
      sportswearPlugin.parts.map((p) => p.color),
      configStore.garmentCategory
    );
  };
  const activePartId = sportswearPlugin?.activePartId ?? '';
  const activePart = parts.find((p) => p.id === activePartId) || parts[0];
  const logos = (sportswearPlugin?.logos ?? []).filter((l) => !l.isText);
  const texts = sportswearPlugin?.texts ?? [];
  const selectedLogoId = sportswearPlugin?.selectedLogoId ?? null;
  const logoCount = logos.length;
  const validPlacements = getLogoPlacements(
    configStore.garmentCategory,
    configStore.topConfig,
    configStore.bottomStyle
  );
  const textCount = texts.length;
  const rosterCount = configStore.roster.length;
  const allowedCuts = getAllowedCuts(configStore.topConfig.style);
  const allowedHems = getAllowedHems(configStore.topConfig.style);
  const allowedSleeves = getAllowedSleeves(configStore.topConfig.style);

  return (
    <>
      {/* Dynamic Popover Bubble */}
      {activePanel && (
        <div
          ref={popupRef}
          className={`dock-tooltip-bubble animate-spring-up ${activePanel === 'color' ? 'is-color-rail' : ''}`}
        >
          {/* 1. SMART TOGGLEABLE GARMENT BUILDER */}
          {activePanel === 'wear' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%', minWidth: 0, maxWidth: '100%', boxSizing: 'border-box' }}>
              {/* Category switch: Top vs Bottom */}
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {(['top', 'bottom'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`micro-pill-btn ${configStore.garmentCategory === cat ? 'active' : ''}`}
                    onClick={() => configStore.setGarmentCategory(cat)}
                    style={{ flex: '1 1 0', minWidth: 0, justifyContent: 'center', whiteSpace: 'nowrap', padding: '7px 10px' }}
                  >
                    <span className="pill-text">{cat === 'top' ? 'Top Wear (37)' : 'Bottom Wear (3)'}</span>
                  </button>
                ))}
              </div>

              {configStore.garmentCategory === 'top' ? (
                <>
                  {/* Style toggles */}
                  <div>
                    <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#64748b', marginBottom: 4 }}>
                      Style
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                      {TOP_STYLE_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          className={`micro-pill-btn ${configStore.topConfig.style === opt.id ? 'active' : ''}`}
                          onClick={() => configStore.updateTopConfig({ style: opt.id })}
                        >
                          <span className="pill-text">{opt.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Cut toggles (only shown when style supports choice) */}
                  {allowedCuts.length > 1 && (
                    <div>
                      <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#64748b', marginBottom: 4 }}>
                        Shoulder Cut
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {allowedCuts.map((cut) => (
                          <button
                            key={cut}
                            type="button"
                            className={`micro-pill-btn ${configStore.topConfig.cut === cut ? 'active' : ''}`}
                            onClick={() => configStore.updateTopConfig({ cut })}
                          >
                            <span className="pill-text">{cut === 'raglan' ? 'Raglan' : 'Set-In'}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Sleeve & Hem row */}
                  {(allowedSleeves.length > 1 || allowedHems.length > 1) && (
                    <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                      {allowedSleeves.length > 1 && (
                        <div>
                          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#64748b', marginBottom: 4 }}>
                            Sleeve
                          </div>
                          <div style={{ display: 'flex', gap: 6 }}>
                            {allowedSleeves.map((sl) => (
                              <button
                                key={sl}
                                type="button"
                                className={`micro-pill-btn ${configStore.topConfig.sleeve === sl ? 'active' : ''}`}
                                onClick={() => configStore.updateTopConfig({ sleeve: sl })}
                              >
                                <span className="pill-text">{sl === 'long' ? 'Long Sleeve' : 'Half Sleeve'}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      {allowedHems.length > 1 && (
                        <div>
                          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#64748b', marginBottom: 4 }}>
                            Hem
                          </div>
                          <div style={{ display: 'flex', gap: 6 }}>
                            {allowedHems.map((hm) => (
                              <button
                                key={hm}
                                type="button"
                                className={`micro-pill-btn ${configStore.topConfig.hem === hm ? 'active' : ''}`}
                                onClick={() => configStore.updateTopConfig({ hem: hm })}
                              >
                                <span className="pill-text">{hm === 'allhem' ? 'All Hem' : 'No Hem'}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div>
                  <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#64748b', marginBottom: 4 }}>
                    Bottom Style
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {BOTTOM_STYLE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        className={`micro-pill-btn ${configStore.bottomStyle === opt.id ? 'active' : ''}`}
                        onClick={() => configStore.setBottomStyle(opt.id)}
                      >
                        <span className="pill-text">{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Live resolved preset badge */}
              <div style={{ fontSize: 11, color: '#475569', borderTop: '1px solid #e2e8f0', paddingTop: 6, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '4px 10px', minWidth: 0 }}>
                <strong style={{ color: '#0f172a', whiteSpace: 'nowrap' }}>{configStore.activePresetLabel}</strong>
                <code style={{ fontSize: 10, color: '#6366f1', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{configStore.activePresetId}</code>
              </div>
            </div>
          )}

          {/* 2. DESIGN PATTERN PANEL */}
          {activePanel === 'pattern' && (
            <div className="pattern-gen-wrap">
              {onOpenUVEditor && (
                <button
                  type="button"
                  className="uv-launch-btn uv-launch-btn-dock"
                  onClick={() => {
                    setActivePanel(null);
                    onOpenUVEditor();
                  }}
                >
                  Open 2D UV Pattern Studio
                </button>
              )}
              <div className="thumb-cards-row" ref={patternRowRef}>
                <button
                  type="button"
                  className={`thumb-card ${configStore.selectedPatternId === 'custom' || showCustomPattern ? 'active' : ''}`}
                  onClick={() => {
                    const nextOpen = !showCustomPattern;
                    setShowCustomPattern(nextOpen);
                    if (nextOpen && configStore.selectedPatternId !== 'custom') {
                      applyCustomPattern(customPattern);
                    }
                  }}
                >
                  <img
                    src={svgToDataUrl(buildPatternSVG(customPattern, 'swprev-'))}
                    alt="Custom Generator"
                    className="thumb-card-img pattern-thumb"
                  />
                  <span className="thumb-card-label">Generator</span>
                </button>
                {getPatternsForCategory(configStore.garmentCategory).map((pattern) => {
                  const isSelected = configStore.selectedPatternId === pattern.id;
                  return (
                    <button
                      key={pattern.id}
                      className={`thumb-card ${isSelected ? 'active' : ''}`}
                      onClick={() => handleSelectPattern(pattern)}
                    >
                      <img src={pattern.thumb} alt={pattern.name} className="thumb-card-img pattern-thumb" />
                      <span className="thumb-card-label">{pattern.name}</span>
                    </button>
                  );
                })}
              </div>

              {showCustomPattern && (
                <div className="pattern-gen-panel">
                  <label className="pattern-gen-field">
                    <span className="pattern-gen-label">Engine</span>
                    <select
                      className="pattern-gen-select"
                      value={customPattern.engine}
                      onChange={(e) => applyCustomPattern({ ...customPattern, engine: e.target.value as EngineId })}
                    >
                      {ENGINE_CATALOG.map((eng) => (
                        <option key={eng.id} value={eng.id}>{eng.name}</option>
                      ))}
                    </select>
                  </label>

                  <label className="pattern-gen-field">
                    <span className="pattern-gen-label">Mode</span>
                    <select
                      className="pattern-gen-select"
                      value={customPattern.mode}
                      onChange={(e) => applyCustomPattern({ ...customPattern, mode: e.target.value as GeneratorMode })}
                    >
                      <option value="swatch">Seamless Swatch</option>
                      <option value="framed">Framed Split</option>
                    </select>
                  </label>

                  <label className="pattern-gen-field">
                    <span className="pattern-gen-label">Rhythm</span>
                    <select
                      className="pattern-gen-select"
                      value={customPattern.rhythm}
                      onChange={(e) => applyCustomPattern({ ...customPattern, rhythm: e.target.value as RhythmProfile })}
                    >
                      <option value="uniform">Uniform</option>
                      <option value="taper">Taper</option>
                      <option value="cadence">Cadence</option>
                      <option value="cascade">Cascade</option>
                    </select>
                  </label>

                  <label className="pattern-gen-field">
                    <span className="pattern-gen-label">Symmetry</span>
                    <select
                      className="pattern-gen-select"
                      value={customPattern.symmetry}
                      onChange={(e) => applyCustomPattern({ ...customPattern, symmetry: e.target.value as SymmetryMode })}
                    >
                      <option value="seamless">Seamless</option>
                      <option value="axis-mirror">Axis Mirror</option>
                      <option value="quad-mirror">Quad Mirror</option>
                      <option value="glide-shift">Glide Shift</option>
                    </select>
                  </label>

                  <div className="pattern-gen-palettes">
                    {CURATED_PALETTES.slice(0, 5).map((pal) => {
                      const isActivePal =
                        customPattern.colors.base.toLowerCase() === pal.base.toLowerCase() &&
                        customPattern.colors.primary.toLowerCase() === pal.primary.toLowerCase() &&
                        customPattern.colors.accent.toLowerCase() === pal.accent.toLowerCase();
                      return (
                        <button
                          key={pal.id}
                          type="button"
                          title={pal.name}
                          className={`pattern-gen-palette-btn ${isActivePal ? 'active' : ''}`}
                          onClick={() =>
                            applyCustomPattern({
                              ...customPattern,
                              colors: { base: pal.base, primary: pal.primary, accent: pal.accent },
                            })
                          }
                          style={{
                            background: `linear-gradient(110deg, ${pal.base} 0 38%, ${pal.primary} 38% 76%, ${pal.accent} 76% 100%)`,
                          }}
                        />
                      );
                    })}
                  </div>

                  <label className="pattern-gen-field">
                    <span className="pattern-gen-label">Density: {customPattern.density}</span>
                    <input
                      className="pattern-gen-range"
                      type="range"
                      min={3}
                      max={16}
                      step={1}
                      value={customPattern.density}
                      onChange={(e) => applyCustomPattern({ ...customPattern, density: Number(e.target.value) })}
                    />
                  </label>

                  <label className="pattern-gen-field">
                    <span className="pattern-gen-label">Wave: {customPattern.waveBend}%</span>
                    <input
                      className="pattern-gen-range"
                      type="range"
                      min={0}
                      max={100}
                      step={2}
                      value={customPattern.waveBend}
                      onChange={(e) => applyCustomPattern({ ...customPattern, waveBend: Number(e.target.value) })}
                    />
                  </label>

                  <div className="pattern-gen-footer">
                    <input
                      className="pattern-gen-color"
                      type="color"
                      value={customPattern.colors.base}
                      onChange={(e) => applyCustomPattern({ ...customPattern, colors: { ...customPattern.colors, base: e.target.value } })}
                      title="Base Color"
                    />
                    <input
                      className="pattern-gen-color"
                      type="color"
                      value={customPattern.colors.primary}
                      onChange={(e) => applyCustomPattern({ ...customPattern, colors: { ...customPattern.colors, primary: e.target.value } })}
                      title="Primary Color"
                    />
                    <input
                      className="pattern-gen-color"
                      type="color"
                      value={customPattern.colors.accent}
                      onChange={(e) => applyCustomPattern({ ...customPattern, colors: { ...customPattern.colors, accent: e.target.value } })}
                      title="Accent Color"
                    />
                    <button
                      type="button"
                      className="pattern-gen-seed-btn"
                      onClick={() => applyCustomPattern({ ...customPattern, seed: Math.floor(1000 + Math.random() * 8999) })}
                    >
                      Roll Seed #{customPattern.seed}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 3. COLOR PANEL */}
          {activePanel === 'color' && (
            <div className="tooltip-color-wrap">
              {parts.length === 0 ? (
                <div style={{ fontSize: 12, color: '#64748b', padding: '4px 2px' }}>
                  Select a pattern to edit its colors.
                </div>
              ) : (
                <>
                  <div className="swatch-ribbon">
                    {COLOR_PALETTE.map((hex) => {
                      const currentPart = parts.find((p) => p.id === activePartId);
                      const isSelected = currentPart?.color.toLowerCase() === hex.toLowerCase();
                      return (
                        <button
                          key={hex}
                          type="button"
                          className={`micro-swatch ${isSelected ? 'selected' : ''}`}
                          disabled={!activePartId}
                          style={{
                            backgroundColor: hex,
                            opacity: activePartId ? 1 : 0.45,
                            cursor: activePartId ? 'pointer' : 'not-allowed',
                          }}
                          title={activePartId ? hex : 'Select a color part first'}
                          onClick={() => {
                            if (sportswearPlugin && activePartId) {
                              sportswearPlugin.setPartColor(activePartId, hex);
                            }
                          }}
                        />
                      );
                    })}

                    {activePartId && (
                      <label className="native-picker-trigger" title="Custom Color">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                          <path d="M12 5v14M5 12h14" />
                        </svg>
                        <input
                          type="color"
                          value={parts.find((p) => p.id === activePartId)?.color || '#ffffff'}
                          onChange={(e) => {
                            if (sportswearPlugin) sportswearPlugin.setPartColor(activePartId, e.target.value);
                          }}
                          className="hidden-color-input"
                        />
                      </label>
                    )}

                    <button
                      type="button"
                      className="quick-part-pill"
                      onClick={handleResetColors}
                      disabled={!hasModifiedColors}
                      title="Reset colors to original pattern"
                      style={{ opacity: hasModifiedColors ? 1 : 0.45 }}
                    >
                      ↺ Reset
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* 4. FABRIC PANEL */}
          {activePanel === 'texture' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%', minWidth: 0, maxWidth: 420 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                {FABRIC_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`micro-pill-btn ${configStore.fabricMode === opt.id ? 'active' : ''}`}
                    onClick={() => configStore.setFabricMode(opt.id)}
                  >
                    <span className="pill-text">{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 4b. APPEARANCE PANEL */}
          {activePanel === 'appearance' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%', minWidth: 0, maxWidth: 420 }}>
              <div>
                <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#64748b', marginBottom: 5 }}>
                  Details
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  <button
                    type="button"
                    className={`micro-pill-btn ${configStore.showAo ? 'active' : ''}`}
                    onClick={() => configStore.setShowAo(!configStore.showAo)}
                  >
                    <span className="pill-text">Baked AO</span>
                  </button>
                  <button
                    type="button"
                    className={`micro-pill-btn ${configStore.innerWhite ? 'active' : ''}`}
                    onClick={() => configStore.setInnerWhite(!configStore.innerWhite)}
                  >
                    <span className="pill-text">Inner White Lining</span>
                  </button>
                  <button
                    type="button"
                    className={`micro-pill-btn ${configStore.showStitches ? 'active' : ''}`}
                    onClick={() => configStore.setShowStitches(!configStore.showStitches)}
                  >
                    <span className="pill-text">Hem Stitches</span>
                  </button>
                </div>
              </div>
              <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 8 }}>
                <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#64748b', marginBottom: 5 }}>
                  Environment
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  <button
                    type="button"
                    className={`micro-pill-btn ${configStore.showEnvMap ? 'active' : ''}`}
                    onClick={() => configStore.setShowEnvMap(!configStore.showEnvMap)}
                  >
                    <span className="pill-text">{configStore.showEnvMap ? 'Show Envmap: On' : 'Show Envmap: Off'}</span>
                  </button>
                  {ENV_MAP_OPTIONS.map((envOpt) => (
                    <button
                      key={envOpt.id}
                      type="button"
                      className={`micro-pill-btn ${configStore.envMapId === envOpt.id ? 'active' : ''}`}
                      onClick={() => configStore.setEnvMapId(envOpt.id)}
                    >
                      <span className="pill-text">{envOpt.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 5. LOGO PANEL */}
          {activePanel === 'logo' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 300, maxWidth: 440 }}>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.svg"
                style={{ display: 'none' }}
                onChange={handleFileUpload}
              />

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button
                  type="button"
                  className="micro-upload-btn"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                  <span>Upload Logo</span>
                </button>
              </div>

              {/* Preset-aware placement zones */}
              <div>
                <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#64748b', marginBottom: 4 }}>
                  Placement Zone
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                  {validPlacements.map((p) => {
                    const hasActiveLogo = Boolean(
                      selectedLogoId && logos.some((l) => l.id === selectedLogoId)
                    );
                    const isAct = hasActiveLogo && configStore.activePlacementId === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        className={`micro-pill-btn ${isAct ? 'active' : ''}`}
                        disabled={!hasActiveLogo}
                        style={{
                          opacity: hasActiveLogo ? 1 : 0.45,
                          cursor: hasActiveLogo ? 'pointer' : 'not-allowed',
                        }}
                        title={hasActiveLogo ? p.label : 'Select or upload a logo first'}
                        onClick={() => {
                          if (!hasActiveLogo || !sportswearPlugin || !selectedLogoId) return;
                          configStore.setActivePlacement(p.id);
                          const existing = sportswearPlugin.logos.find(
                            (l) => l.id === selectedLogoId && !l.isText
                          );
                          if (existing) {
                            const aspect = existing.height > 0 ? existing.width / existing.height : 1;
                            const nextW = aspect >= 1 ? p.size : Math.round(p.size * aspect);
                            const nextH = aspect >= 1 ? Math.round(p.size / aspect) : p.size;
                            sportswearPlugin.updateLogo(existing.id, {
                              x: p.x - nextW / 2,
                              y: p.y - nextH / 2,
                              width: nextW,
                              height: nextH,
                            });
                          }
                          sportswearPlugin.setView(p.cameraView);
                        }}
                      >
                        <span className="pill-text">{p.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {logoCount > 0 && (
                <div className="chips-scroller">
                  {logos.map((logo) => {
                    const isSelected = selectedLogoId === logo.id;
                    return (
                      <div
                        key={logo.id}
                        className={`micro-chip ${isSelected ? 'active' : ''}`}
                        onClick={() => {
                          if (!sportswearPlugin) return;
                          sportswearPlugin.selectedLogoId = logo.id;
                          sportswearPlugin.setView(getViewForOverlay(logo, configStore.garmentCategory));
                        }}
                      >
                        <img src={logo.src} alt="" className="chip-img" />
                        <button
                          type="button"
                          className="chip-del"
                          onClick={(e) => {
                            e.stopPropagation();
                            sportswearPlugin?.removeLogo(logo.id);
                          }}
                        >
                          ✕
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 6. TEXT PANEL */}
          {activePanel === 'text' && (
            <div className="tooltip-text-wrap">
              {/* Quick Back Number & Player Name placement toggles (top wear only) */}
              {configStore.garmentCategory === 'top' && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                {(() => {
                  const numItem = texts.find((t) => t.role === 'playerNumber');
                  const nameItem = texts.find((t) => t.role === 'playerName');
                  return (
                    <>
                      <button
                        type="button"
                        className={`micro-pill-btn ${numItem ? 'active' : ''}`}
                        onClick={() => {
                          if (!sportswearPlugin) return;
                          if (numItem) {
                            sportswearPlugin.removeText(numItem.id);
                          } else {
                            sportswearPlugin.applyRosterPlayer('', '09');
                            const added = sportswearPlugin.logos.find((l) => l.isText && l.role === 'playerNumber');
                            if (added) sportswearPlugin.selectedLogoId = added.id;
                            sportswearPlugin.setView('back');
                          }
                        }}
                      >
                        <span className="pill-text">{numItem ? 'Number: 09 On' : 'Number: 09 Off'}</span>
                      </button>
                      <button
                        type="button"
                        className={`micro-pill-btn ${nameItem ? 'active' : ''}`}
                        onClick={() => {
                          if (!sportswearPlugin) return;
                          if (nameItem) {
                            sportswearPlugin.removeText(nameItem.id);
                          } else {
                            sportswearPlugin.applyRosterPlayer('PLAYER', '');
                            const added = sportswearPlugin.logos.find((l) => l.isText && l.role === 'playerName');
                            if (added) sportswearPlugin.selectedLogoId = added.id;
                            sportswearPlugin.setView('back');
                          }
                        }}
                      >
                        <span className="pill-text">{nameItem ? 'Player Name On' : '+ Player Name'}</span>
                      </button>
                    </>
                  );
                })()}
              </div>
              )}

              {(() => {
                const selectedText = texts.find((t) => t.id === selectedLogoId);
                if (!selectedText) return null;
                const label =
                  selectedText.role === 'playerNumber'
                    ? 'Edit Number'
                    : selectedText.role === 'playerName'
                      ? 'Edit Player Name'
                      : 'Edit Text';
                return (
                  <div className="text-inline-form" style={{ marginBottom: 8 }}>
                    <input
                      type="text"
                      value={selectedText.text || ''}
                      onChange={(e) => {
                        const val = selectedText.role === 'playerName' ? e.target.value.toUpperCase() : e.target.value;
                        const prevCx = selectedText.x + selectedText.width / 2;
                        const prevCy = selectedText.y + selectedText.height / 2;
                        sportswearPlugin?.updateText(selectedText.id, { text: val || ' ' });
                        const updated = sportswearPlugin?.logos.find((l) => l.id === selectedText.id);
                        if (updated && sportswearPlugin) {
                          sportswearPlugin.updateLogo(selectedText.id, {
                            x: prevCx - updated.width / 2,
                            y: prevCy - updated.height / 2,
                          });
                        }
                      }}
                      placeholder={label}
                      className="micro-text-input"
                      title={label}
                    />
                  </div>
                );
              })()}

              <div className="text-inline-form">
                <input
                  type="text"
                  value={newTextStr}
                  onChange={(e) => setNewTextStr(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddText()}
                  placeholder="Custom Text"
                  className="micro-text-input"
                  autoFocus
                />
                <button className="micro-add-btn" onClick={handleAddText} title="Add Text">
                  +
                </button>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 8 }}>
                {SPORTS_FONTS.map((f) => {
                  const activeText = texts.find((t) => t.id === selectedLogoId);
                  const curFont = activeText?.fontFamily || selectedFont;
                  const isSel = Boolean(activeText) && curFont === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      className={`micro-pill-btn ${isSel ? 'active' : ''}`}
                      disabled={!activeText}
                      style={{
                        fontFamily: `"${f.id}", sans-serif`,
                        opacity: activeText ? 1 : 0.45,
                        cursor: activeText ? 'pointer' : 'not-allowed',
                      }}
                      title={activeText ? f.label : 'Select a text overlay first'}
                      onClick={() => {
                        if (!activeText || !sportswearPlugin) return;
                        setSelectedFont(f.id);
                        const prevCx = activeText.x + activeText.width / 2;
                        const prevCy = activeText.y + activeText.height / 2;
                        sportswearPlugin.updateText(activeText.id, { fontFamily: f.id });
                        const updated = sportswearPlugin.logos.find((l) => l.id === activeText.id);
                        if (updated) {
                          sportswearPlugin.updateLogo(activeText.id, {
                            x: prevCx - updated.width / 2,
                            y: prevCy - updated.height / 2,
                          });
                        }
                      }}
                    >
                      <span className="pill-text">{f.label}</span>
                    </button>
                  );
                })}
              </div>

              {(() => {
                const activeText = texts.find((t) => t.id === selectedLogoId);
                const curMode: 'none' | 'outline' | 'halo' | 'xy' = !activeText
                  ? 'none'
                  : (activeText.outlineGap ?? 0) > 0
                    ? 'halo'
                    : (activeText.outlineOffset ?? 0) > 0
                      ? 'xy'
                      : (activeText.strokeWidth ?? 0) > 0
                        ? 'outline'
                        : 'none';

                const applyTextPatch = (patch: Parameters<NonNullable<typeof sportswearPlugin>['updateText']>[1]) => {
                  if (!activeText || !sportswearPlugin) return;
                  const prevCx = activeText.x + activeText.width / 2;
                  const prevCy = activeText.y + activeText.height / 2;
                  sportswearPlugin.updateText(activeText.id, patch);
                  const updated = sportswearPlugin.logos.find((l) => l.id === activeText.id);
                  if (updated) {
                    sportswearPlugin.updateLogo(activeText.id, {
                      x: prevCx - updated.width / 2,
                      y: prevCy - updated.height / 2,
                    });
                  }
                };

                const MODES: Array<{ id: 'none' | 'outline' | 'halo' | 'xy'; label: string }> = [
                  { id: 'none', label: 'None' },
                  { id: 'outline', label: 'Outline' },
                  { id: 'halo', label: 'Halo' },
                  { id: 'xy', label: 'XY Offset' },
                ];

                const SIZE_PRESETS: Array<{ label: string; outline: number; halo: number; xy: number }> = [
                  { label: 'Sm', outline: 6, halo: 5, xy: 6 },
                  { label: 'Md', outline: 12, halo: 9, xy: 12 },
                  { label: 'Lg', outline: 20, halo: 14, xy: 18 },
                ];

                const curSizeVal =
                  curMode === 'halo'
                    ? (activeText?.outlineGap ?? 0)
                    : curMode === 'xy'
                      ? (activeText?.outlineOffset ?? 0)
                      : (activeText?.strokeWidth ?? 0);

                return (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 5, marginTop: 8 }}>
                      <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#64748b' }}>
                        Outline
                      </span>
                      {MODES.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          className={`micro-pill-btn ${activeText && curMode === m.id ? 'active' : ''}`}
                          disabled={!activeText}
                          style={{
                            opacity: activeText ? 1 : 0.45,
                            cursor: activeText ? 'pointer' : 'not-allowed',
                          }}
                          title={activeText ? m.label : 'Select a text overlay first'}
                          onClick={() => {
                            if (!activeText) return;
                            if (m.id === 'none') {
                              applyTextPatch({ strokeWidth: 0, outlineGap: 0, outlineOffset: 0 });
                            } else if (m.id === 'outline') {
                              applyTextPatch({ strokeWidth: 12, outlineGap: 0, outlineOffset: 0 });
                            } else if (m.id === 'halo') {
                              applyTextPatch({ strokeWidth: 8, outlineGap: 9, outlineOffset: 0 });
                            } else {
                              applyTextPatch({ strokeWidth: 0, outlineGap: 0, outlineOffset: 12 });
                            }
                          }}
                        >
                          <span className="pill-text">{m.label}</span>
                        </button>
                      ))}
                    </div>

                    {curMode !== 'none' && activeText && (
                      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 5, marginTop: 6 }}>
                        <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#64748b' }}>
                          Size
                        </span>
                        {SIZE_PRESETS.map((sp) => {
                          const targetVal =
                            curMode === 'halo' ? sp.halo : curMode === 'xy' ? sp.xy : sp.outline;
                          return (
                            <button
                              key={sp.label}
                              type="button"
                              className={`micro-pill-btn ${curSizeVal === targetVal ? 'active' : ''}`}
                              onClick={() => {
                                if (curMode === 'outline') {
                                  applyTextPatch({ strokeWidth: sp.outline, outlineGap: 0, outlineOffset: 0 });
                                } else if (curMode === 'halo') {
                                  applyTextPatch({ strokeWidth: 8, outlineGap: sp.halo, outlineOffset: 0 });
                                } else {
                                  applyTextPatch({ strokeWidth: 0, outlineGap: 0, outlineOffset: sp.xy });
                                }
                              }}
                            >
                              <span className="pill-text">{sp.label}</span>
                            </button>
                          );
                        })}
                        <label className="native-picker-trigger" title="Outline Color" style={{ width: 24, height: 24, marginLeft: 4 }}>
                          <span
                            style={{
                              width: 14,
                              height: 14,
                              borderRadius: '50%',
                              backgroundColor: activeText.strokeColor || '#07182a',
                              border: '1px solid rgba(15,23,42,0.2)',
                            }}
                          />
                          <input
                            type="color"
                            value={activeText.strokeColor || '#07182a'}
                            onInput={(e) => {
                              applyTextPatch({ strokeColor: (e.currentTarget as HTMLInputElement).value });
                            }}
                            onChange={(e) => {
                              applyTextPatch({ strokeColor: e.target.value });
                            }}
                            className="hidden-color-input"
                          />
                        </label>
                      </div>
                    )}
                  </>
                );
              })()}

              {(() => {
                const activeText = texts.find((t) => t.id === selectedLogoId);
                return (
                  <div className="swatch-ribbon" style={{ marginTop: '8px' }}>
                    {COLOR_PALETTE.map((hex) => {
                      const currentHex = activeText?.textColor || selectedTextColor;
                      const isSelected = Boolean(activeText) && currentHex.toLowerCase() === hex.toLowerCase();
                      return (
                        <button
                          key={hex}
                          type="button"
                          className={`micro-swatch ${isSelected ? 'selected' : ''}`}
                          disabled={!activeText}
                          style={{
                            backgroundColor: hex,
                            opacity: activeText ? 1 : 0.45,
                            cursor: activeText ? 'pointer' : 'not-allowed',
                          }}
                          onClick={() => {
                            if (!activeText) return;
                            handleTextColorSelect(hex);
                          }}
                          title={activeText ? hex : 'Select a text overlay first'}
                        />
                      );
                    })}

                    <label
                      className="native-picker-trigger"
                      title={activeText ? 'Custom Text Color' : 'Select a text overlay first'}
                      style={{
                        opacity: activeText ? 1 : 0.45,
                        cursor: activeText ? 'pointer' : 'not-allowed',
                        pointerEvents: activeText ? 'auto' : 'none',
                      }}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <path d="M12 5v14M5 12h14" />
                      </svg>
                      <input
                        type="color"
                        disabled={!activeText}
                        value={activeText?.textColor || selectedTextColor}
                        onInput={(e) => {
                          if (!activeText) return;
                          handleTextColorSelect((e.currentTarget as HTMLInputElement).value);
                        }}
                        onChange={(e) => {
                          if (!activeText) return;
                          handleTextColorSelect(e.target.value);
                        }}
                        className="hidden-color-input"
                      />
                    </label>
                  </div>
                );
              })()}

              {textCount > 0 && (
                <div className="chips-scroller" style={{ marginTop: '8px' }}>
                  {texts.map((textItem) => {
                    const isSelected = selectedLogoId === textItem.id;
                    return (
                      <div
                        key={textItem.id}
                        className={`micro-chip text-chip ${isSelected ? 'active' : ''}`}
                        onClick={() => {
                          if (!sportswearPlugin) return;
                          sportswearPlugin.selectedLogoId = textItem.id;
                          sportswearPlugin.setView(getViewForOverlay(textItem, configStore.garmentCategory));
                        }}
                      >
                        <span
                          className="chip-color-dot"
                          style={{
                            width: '8px',
                            height: '8px',
                            borderRadius: '50%',
                            backgroundColor: textItem.textColor || '#ffffff',
                            display: 'inline-block',
                            marginRight: '4px',
                          }}
                        />
                        <span className="chip-label">{textItem.text}</span>
                        <button
                          className="chip-del"
                          onClick={(e) => {
                            e.stopPropagation();
                            sportswearPlugin?.removeText(textItem.id);
                          }}
                        >
                          ✕
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 7. SIZES & TEAM ROSTER PANEL */}
          {activePanel === 'roster' && (
            <div className="tooltip-roster-wrap">
              <div className="roster-add-row">
                <input
                  type="text"
                  value={rosterName}
                  onChange={(e) => setRosterName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddRosterPlayer()}
                  placeholder="Player Name"
                  className="micro-text-input roster-name-input"
                />
                <input
                  type="text"
                  value={rosterNumber}
                  onChange={(e) => setRosterNumber(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddRosterPlayer()}
                  placeholder="#"
                  maxLength={3}
                  className="micro-text-input roster-num-input"
                />
                <select
                  value={rosterSize}
                  onChange={(e) => setRosterSize(e.target.value as GarmentSize)}
                  className="roster-size-select"
                  aria-label="Size"
                >
                  {GARMENT_SIZES.map((sz) => (
                    <option key={sz} value={sz}>
                      {sz}
                    </option>
                  ))}
                </select>
                <button className="micro-add-btn" onClick={handleAddRosterPlayer} title="Add Player">
                  +
                </button>
              </div>

              <div className="roster-size-summary">
                {GARMENT_SIZES.map((sz) => (
                  <span key={sz} className="size-count-pill">
                    <strong>{sz}</strong> {configStore.sizeBreakdown[sz]}
                  </span>
                ))}
              </div>

              <div className="roster-list">
                {configStore.roster.map((entry) => {
                  const isActive = configStore.activeRosterId === entry.id;
                  return (
                    <div
                      key={entry.id}
                      className={`roster-row ${isActive ? 'active' : ''}`}
                      onClick={() => {
                        configStore.setActiveRosterId(entry.id);
                        sportswearPlugin?.applyRosterPlayer(entry.name, entry.number);
                      }}
                    >
                      <span className="roster-badge">#{entry.number}</span>
                      <span className="roster-player-name">{entry.name}</span>
                      <select
                        value={entry.size}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          configStore.updateRosterPlayer(entry.id, {
                            size: e.target.value as GarmentSize,
                          })
                        }
                        className="roster-row-size"
                        aria-label={`Size for ${entry.name}`}
                      >
                        {GARMENT_SIZES.map((sz) => (
                          <option key={sz} value={sz}>
                            {sz}
                          </option>
                        ))}
                      </select>
                      <button
                        className="chip-del"
                        onClick={(e) => {
                          e.stopPropagation();
                          configStore.removeRosterPlayer(entry.id);
                        }}
                        title="Remove Player"
                      >
                        ✕
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 8. FINISHING PANEL */}
          {activePanel === 'finishing' && (
            <div className="tooltip-finishing-wrap">
              <button
                className="micro-order-btn"
                onClick={() => {
                  setActivePanel(null);
                  if (sportswearPlugin) {
                    configStore.setOrderScreenshots(sportswearPlugin.generateScreenshots());
                  }
                  configStore.setShowOrderForm(true);
                }}
              >
                <span>Finish &amp; Order ({rosterCount} pcs)</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M5 12h14M12 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Dynamic Interactive Dock */}
      <nav className="alive-bottom-dock">
        {/* 1. Garment Button (dynamic top/bottom icon) */}
        <button
          className={`mobile-dock-btn ${activePanel === 'wear' ? 'active' : ''}`}
          onClick={() => togglePanel('wear')}
          aria-label="Garment"
        >
          <div className="dock-icon-wrap">
            {configStore.garmentCategory === 'bottom' ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 3h12l1 18h-5l-2-9-2 9H5L6 3z" />
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20.38 3.46L16 2a4 4 0 01-8 0L3.62 3.46a2 2 0 00-1.34 2.23l.58 3.47a1 1 0 00.99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 002-2V10h2.15a1 1 0 00.99-.84l.58-3.47a2 2 0 00-1.34-2.23z" />
              </svg>
            )}
          </div>
          <span className="dock-label">Garment</span>
        </button>

        {/* 2. Pattern Button */}
        <button
          className={`mobile-dock-btn ${activePanel === 'pattern' ? 'active' : ''}`}
          onClick={() => togglePanel('pattern')}
          aria-label="Pattern"
        >
          <div className="dock-icon-wrap">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="7" height="7" />
              <rect x="14" y="3" width="7" height="7" />
              <rect x="14" y="14" width="7" height="7" />
              <rect x="3" y="14" width="7" height="7" />
            </svg>
          </div>
          <span className="dock-label">Pattern</span>
        </button>

        {/* 3. Color Button */}
        <button
          className={`mobile-dock-btn ${activePanel === 'color' ? 'active' : ''}`}
          onClick={() => togglePanel('color')}
          aria-label="Color"
        >
          <div className="dock-icon-wrap">
            <span
              className="live-color-badge"
              style={{ backgroundColor: activePart?.color || '#ffffff' }}
            />
          </div>
          <span className="dock-label">Color</span>
        </button>

        {/* 4. Fabric Button */}
        <button
          className={`mobile-dock-btn ${activePanel === 'texture' ? 'active' : ''}`}
          onClick={() => togglePanel('texture')}
          aria-label="Fabric"
        >
          <div className="dock-icon-wrap">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="12 2 2 7 12 12 22 7 12 2" />
              <polyline points="2 17 12 22 22 17" />
            </svg>
          </div>
          <span className="dock-label">Fabric</span>
        </button>

        {/* 4b. Appearance Button */}
        <button
          className={`mobile-dock-btn ${activePanel === 'appearance' ? 'active' : ''}`}
          onClick={() => togglePanel('appearance')}
          aria-label="Appearance"
        >
          <div className="dock-icon-wrap">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
            </svg>
          </div>
          <span className="dock-label">Appearance</span>
        </button>

        {/* 5. Logo Button */}
        <button
          className={`mobile-dock-btn ${activePanel === 'logo' ? 'active' : ''}`}
          onClick={() => togglePanel('logo')}
          aria-label="Logo"
        >
          <div className="dock-icon-wrap has-badge">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <polyline points="21 15 16 10 5 21" />
            </svg>
            {logoCount > 0 && <span className="live-count-pill">{logoCount}</span>}
          </div>
          <span className="dock-label">Logo</span>
        </button>

        {/* 6. Text Button */}
        <button
          className={`mobile-dock-btn ${activePanel === 'text' ? 'active' : ''}`}
          onClick={() => togglePanel('text')}
          aria-label="Text"
        >
          <div className="dock-icon-wrap has-badge">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="4 7 4 4 20 4 20 7" />
              <line x1="9" y1="20" x2="15" y2="20" />
              <line x1="12" y1="4" x2="12" y2="20" />
            </svg>
            {textCount > 0 && <span className="live-count-pill">{textCount}</span>}
          </div>
          <span className="dock-label">Text</span>
        </button>

        {/* 7. Roster & Sizes Button */}
        <button
          className={`mobile-dock-btn ${activePanel === 'roster' ? 'active' : ''}`}
          onClick={() => togglePanel('roster')}
          aria-label="Roster"
        >
          <div className="dock-icon-wrap has-badge">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 00-3-3.87" />
              <path d="M16 3.13a4 4 0 010 7.75" />
            </svg>
            {rosterCount > 0 && <span className="live-count-pill">{rosterCount}</span>}
          </div>
          <span className="dock-label">Roster</span>
        </button>

        {/* 8. Finish Button */}
        <button
          className={`mobile-dock-btn finishing ${activePanel === 'finishing' ? 'active' : ''}`}
          onClick={() => togglePanel('finishing')}
          aria-label="Finish"
        >
          <div className="dock-icon-wrap">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <span className="dock-label">Finish</span>
        </button>
      </nav>

      {/* Bottom-Center Design Color Selector Row (above patterns) */}
      {parts.length > 0 && (
        <div className="quick-design-colors-row" role="region" aria-label="Design Colors">
          {parts.map((part, idx) => {
            const isSel = part.id === activePart?.id;
            return (
              <button
                key={part.id}
                type="button"
                className={`quick-part-pill ${isSel ? 'active' : ''}`}
                onClick={() => {
                  if (sportswearPlugin) sportswearPlugin.activePartId = part.id;
                  setActivePanel('color');
                }}
                title={part.name || `Color ${idx + 1}`}
              >
                <span
                  className="quick-part-dot"
                  style={{ backgroundColor: part.color }}
                />
                <span>{part.name || `Color ${idx + 1}`}</span>
              </button>
            );
          })}
          <button
            type="button"
            className="quick-part-pill"
            onClick={handleResetColors}
            disabled={!hasModifiedColors}
            title="Reset colors to original pattern"
            style={{ opacity: hasModifiedColors ? 1 : 0.45 }}
          >
            ↺ Reset
          </button>
        </div>
      )}

      {/* Bottom-Center Auto-Width Quick WebP Pattern Swatch Strip */}
      <div className="quick-pattern-strip" ref={quickPatternStripRef} role="region" aria-label="Quick Patterns">
        {getPatternsForCategory(configStore.garmentCategory).map((pattern) => {
          const isSelected = configStore.selectedPatternId === pattern.id;
          return (
            <button
              key={pattern.id}
              type="button"
              className={`quick-pattern-btn ${isSelected ? 'active' : ''}`}
              title={pattern.name}
              onClick={() => handleSelectPattern(pattern)}
            >
              <img src={pattern.thumb} alt={pattern.name} className="quick-pattern-img" />
            </button>
          );
        })}
      </div>
    </>
  );
});
