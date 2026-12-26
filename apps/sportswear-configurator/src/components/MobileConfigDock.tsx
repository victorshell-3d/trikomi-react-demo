import { For, Show } from '@trikomi/core/ui';
import { createMobileConfigDockStore } from './MobileConfigDock.store';
import {
  configStore,
  GARMENT_SIZES,
  type GarmentSize,
} from '../store/ConfiguratorStore';
import {
  getPatternsForCategory,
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
import {
  buildPatternSVG,
  CURATED_PALETTES,
  ENGINE_CATALOG,
  svgToDataUrl,
  viewerStore,
  type EngineId,
  type GeneratorMode,
  type PatternConfig,
  type RhythmProfile,
  type SymmetryMode,
} from '@trikomi/core';
import { SportswearPlugin } from '@trikomi/core/sportswear';

const dockUiStore = createMobileConfigDockStore();

const COLOR_PALETTE = [
  '#ffffff', '#0f172a', '#dc2626', '#ea580c', '#eab308',
  '#16a34a', '#0284c7', '#4f46e5', '#9333ea', '#db2777',
];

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
  if (category === 'bottom') return cx < 512 || cx > 1536 ? 'back' : 'front';
  if (cy > 1020) return cx < 560 ? 'left' : 'right';
  return cx > 980 ? 'back' : 'front';
}

export interface MobileConfigDockProps {
  onOpenUVEditor?: () => void;
}

export const MobileConfigDock = ({ onOpenUVEditor }: MobileConfigDockProps) => {
  let fileInput: HTMLInputElement | null = null;
  const getPlugin = () => viewerStore.viewer?.getPlugin(SportswearPlugin) ?? null;

  const applyCustomPattern = (next: PatternConfig) => {
    dockUiStore.setCustomPattern(next);
    configStore.setSelectedPattern('custom');
    const url = svgToDataUrl(buildPatternSVG(next, 'sw-'));
    void getPlugin()?.setPattern(url, true);
  };

  const handleSelectPattern = (pattern: DesignPattern) => {
    dockUiStore.setShowCustomPattern(false);
    configStore.setSelectedPattern(pattern.id);
    void getPlugin()?.setPattern(pattern.svg, true);
  };

  const handleFileUpload = (e: Event) => {
    if (!(e.target instanceof HTMLInputElement)) return;
    const file = e.target.files?.[0];
    const plugin = getPlugin();
    if (!file || !plugin) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const src = event.target?.result;
      if (typeof src !== 'string') return;
      const newId = `logo-${Date.now()}`;
      const size = configStore.garmentCategory === 'bottom' ? 140 : 240;
      const dc = configStore.garmentCategory === 'bottom' ? DEFAULT_BOTTOM_CENTER : DEFAULT_TOP_CENTER;
      const addWithDimensions = (natW: number, natH: number) => {
        const aspect = natW > 0 && natH > 0 ? natW / natH : 1;
        const width = aspect >= 1 ? size : Math.round(size * aspect);
        const height = aspect >= 1 ? Math.round(size / aspect) : size;
        plugin.addLogo({ id: newId, src, x: dc.x - width / 2, y: dc.y - height / 2, width, height, rotation: 0 });
        plugin.selectedLogoId = newId;
        plugin.setView('front');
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
    const plugin = getPlugin();
    const text = dockUiStore.newTextStr.trim();
    if (!text || !plugin) return;
    const newId = `text-${Date.now()}`;
    const height = configStore.garmentCategory === 'bottom' ? 72 : 100;
    const dc = configStore.garmentCategory === 'bottom' ? DEFAULT_BOTTOM_CENTER : DEFAULT_TOP_CENTER;
    plugin.addText({ id: newId, text, fontFamily: dockUiStore.selectedFont, color: dockUiStore.selectedTextColor, x: dc.x, y: dc.y - height / 2, height, rotation: 0, role: 'custom' });
    const added = plugin.logos.find((l) => l.id === newId);
    if (added) plugin.updateLogo(newId, { x: dc.x - added.width / 2, y: dc.y - added.height / 2 });
    plugin.selectedLogoId = newId;
    plugin.setView('front');
    dockUiStore.setNewTextStr('');
  };

  const handleTextColorSelect = (hex: string) => {
    dockUiStore.setSelectedTextColor(hex);
    const plugin = getPlugin();
    if (plugin?.selectedTextId) plugin.updateText(plugin.selectedTextId, { color: hex });
  };

  const handleAddRosterPlayer = () => {
    if (!dockUiStore.rosterName.trim() && !dockUiStore.rosterNumber.trim()) return;
    const entry = configStore.addRosterPlayer(dockUiStore.rosterName, dockUiStore.rosterNumber, dockUiStore.rosterSize);
    getPlugin()?.applyRosterPlayer(entry.name, entry.number);
    dockUiStore.setRosterName('');
    dockUiStore.setRosterNumber('');
  };

  const getParts = () => getPlugin()?.parts ?? [];
  const getActivePartId = () => getPlugin()?.activePartId ?? '';
  const getActivePart = () => getParts().find((p) => p.id === getActivePartId()) ?? getParts()[0];
  const getLogos = () => (getPlugin()?.logos ?? []).filter((l) => !l.isText);
  const getTexts = () => getPlugin()?.texts ?? [];
  const getSelectedLogoId = () => getPlugin()?.selectedLogoId ?? null;
  const getSelectedText = () => getTexts().find((t) => t.id === getSelectedLogoId()) ?? null;

  const applyTextPatch = (patch: Parameters<SportswearPlugin['updateText']>[1]) => {
    const activeText = getSelectedText();
    const plugin = getPlugin();
    if (!activeText || !plugin) return;
    const prevCx = activeText.x + activeText.width / 2;
    const prevCy = activeText.y + activeText.height / 2;
    plugin.updateText(activeText.id, patch);
    const updated = plugin.logos.find((l) => l.id === activeText.id);
    if (updated) plugin.updateLogo(activeText.id, { x: prevCx - updated.width / 2, y: prevCy - updated.height / 2 });
  };

  return (
    <>
      <Show when={() => Boolean(dockUiStore.activePanel)}>
        <div class={() => `dock-tooltip-bubble animate-spring-up ${dockUiStore.activePanel === 'color' ? 'is-color-rail' : ''}`}>
          {/* 1. GARMENT */}
          <Show when={() => dockUiStore.activePanel === 'wear'}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', minWidth: '310px', maxWidth: '460px' }}>
              <div style={{ display: 'flex', gap: '6px' }}>
                <For each={() => ['top', 'bottom'] as const} key={(c) => c}>
                  {(cat) => (
                    <button type="button" class={() => `micro-pill-btn ${configStore.garmentCategory === cat ? 'active' : ''}`} onClick={() => configStore.setGarmentCategory(cat)} style={{ flex: '1', justifyContent: 'center' }}>
                      <span class="pill-text">{cat === 'top' ? 'Top Wear (33)' : 'Bottom Wear (3)'}</span>
                    </button>
                  )}
                </For>
              </div>

              <Show
                when={() => configStore.garmentCategory === 'top'}
                fallback={() => (
                  <div>
                    <div style={{ fontSize: '10px', fontWeight: '700', letterSpacing: '0.08em', textTransform: 'uppercase', color: '#64748b', marginBottom: '4px' }}>Bottom Style</div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <For each={() => BOTTOM_STYLE_OPTIONS} key={(o) => o.id}>
                        {(opt) => (
                          <button type="button" class={() => `micro-pill-btn ${configStore.bottomStyle === opt.id ? 'active' : ''}`} onClick={() => configStore.setBottomStyle(opt.id)}>
                            <span class="pill-text">{opt.label}</span>
                          </button>
                        )}
                      </For>
                    </div>
                  </div>
                )}
              >
                <>
                  <div>
                    <div style={{ fontSize: '10px', fontWeight: '700', letterSpacing: '0.08em', textTransform: 'uppercase', color: '#64748b', marginBottom: '4px' }}>Style</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                      <For each={() => TOP_STYLE_OPTIONS} key={(o) => o.id}>
                        {(opt) => (
                          <button type="button" class={() => `micro-pill-btn ${configStore.topConfig.style === opt.id ? 'active' : ''}`} onClick={() => configStore.updateTopConfig({ style: opt.id })}>
                            <span class="pill-text">{opt.label}</span>
                          </button>
                        )}
                      </For>
                    </div>
                  </div>

                  <Show when={() => getAllowedCuts(configStore.topConfig.style).length > 1}>
                    <div>
                      <div style={{ fontSize: '10px', fontWeight: '700', letterSpacing: '0.08em', textTransform: 'uppercase', color: '#64748b', marginBottom: '4px' }}>Shoulder Cut</div>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <For each={() => getAllowedCuts(configStore.topConfig.style)} key={(c) => c}>
                          {(cut) => (
                            <button type="button" class={() => `micro-pill-btn ${configStore.topConfig.cut === cut ? 'active' : ''}`} onClick={() => configStore.updateTopConfig({ cut })}>
                              <span class="pill-text">{cut === 'raglan' ? 'Raglan' : 'Set-In'}</span>
                            </button>
                          )}
                        </For>
                      </div>
                    </div>
                  </Show>

                  <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
                    <Show when={() => getAllowedSleeves(configStore.topConfig.style).length > 1}>
                      <div>
                        <div style={{ fontSize: '10px', fontWeight: '700', letterSpacing: '0.08em', textTransform: 'uppercase', color: '#64748b', marginBottom: '4px' }}>Sleeve</div>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <For each={() => getAllowedSleeves(configStore.topConfig.style)} key={(s) => s}>
                            {(sl) => (
                              <button type="button" class={() => `micro-pill-btn ${configStore.topConfig.sleeve === sl ? 'active' : ''}`} onClick={() => configStore.updateTopConfig({ sleeve: sl })}>
                                <span class="pill-text">{sl === 'long' ? 'Long Sleeve' : 'Half Sleeve'}</span>
                              </button>
                            )}
                          </For>
                        </div>
                      </div>
                    </Show>
                    <Show when={() => getAllowedHems(configStore.topConfig.style).length > 1}>
                      <div>
                        <div style={{ fontSize: '10px', fontWeight: '700', letterSpacing: '0.08em', textTransform: 'uppercase', color: '#64748b', marginBottom: '4px' }}>Hem</div>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <For each={() => getAllowedHems(configStore.topConfig.style)} key={(h) => h}>
                            {(hm) => (
                              <button type="button" class={() => `micro-pill-btn ${configStore.topConfig.hem === hm ? 'active' : ''}`} onClick={() => configStore.updateTopConfig({ hem: hm })}>
                                <span class="pill-text">{hm === 'allhem' ? 'All Hem' : 'No Hem'}</span>
                              </button>
                            )}
                          </For>
                        </div>
                      </div>
                    </Show>
                  </div>
                </>
              </Show>

              <div style={{ fontSize: '11px', color: '#475569', borderTop: '1px solid #e2e8f0', paddingTop: '6px', display: 'flex', justifyContent: 'space-between', gap: '10px' }}>
                <strong style={{ color: '#0f172a' }}>{() => configStore.activePresetLabel}</strong>
                <code style={{ fontSize: '10px', color: '#6366f1' }}>{() => configStore.activePresetId}</code>
              </div>
            </div>
          </Show>

          {/* 2. PATTERN */}
          <Show when={() => dockUiStore.activePanel === 'pattern'}>
            <div class="pattern-gen-wrap">
              <Show when={() => Boolean(onOpenUVEditor)}>
                <button type="button" class="uv-launch-btn uv-launch-btn-dock" onClick={() => { dockUiStore.setActivePanel(null); onOpenUVEditor?.(); }}>
                  Open 2D UV Pattern Studio
                </button>
              </Show>
              <div class="thumb-cards-row">
                <button
                  type="button"
                  class={() => `thumb-card ${configStore.selectedPatternId === 'custom' || dockUiStore.showCustomPattern ? 'active' : ''}`}
                  onClick={() => {
                    const nextOpen = !dockUiStore.showCustomPattern;
                    dockUiStore.setShowCustomPattern(nextOpen);
                    if (nextOpen && configStore.selectedPatternId !== 'custom') applyCustomPattern(dockUiStore.customPattern);
                  }}
                >
                  <img src={() => svgToDataUrl(buildPatternSVG(dockUiStore.customPattern, 'swprev-'))} alt="Custom Generator" class="thumb-card-img pattern-thumb" />
                  <span class="thumb-card-label">Generator</span>
                </button>
                <For each={() => getPatternsForCategory(configStore.garmentCategory)} key={(p) => p.id}>
                  {(pattern) => (
                    <button class={() => `thumb-card ${configStore.selectedPatternId === pattern.id ? 'active' : ''}`} onClick={() => handleSelectPattern(pattern)}>
                      <img src={pattern.thumb} alt={pattern.name} class="thumb-card-img pattern-thumb" />
                      <span class="thumb-card-label">{pattern.name}</span>
                    </button>
                  )}
                </For>
              </div>

              <Show when={() => dockUiStore.showCustomPattern}>
                <div class="pattern-gen-panel">
                  <label class="pattern-gen-field">
                    <span class="pattern-gen-label">Engine</span>
                    <select class="pattern-gen-select" value={() => dockUiStore.customPattern.engine} onChange={(e) => { if (e.target instanceof HTMLSelectElement) applyCustomPattern({ ...dockUiStore.customPattern, engine: e.target.value as EngineId }); }}>
                      <For each={() => ENGINE_CATALOG} key={(eng) => eng.id}>
                        {(eng) => <option value={eng.id}>{eng.name}</option>}
                      </For>
                    </select>
                  </label>
                  <label class="pattern-gen-field">
                    <span class="pattern-gen-label">Mode</span>
                    <select class="pattern-gen-select" value={() => dockUiStore.customPattern.mode} onChange={(e) => { if (e.target instanceof HTMLSelectElement) applyCustomPattern({ ...dockUiStore.customPattern, mode: e.target.value as GeneratorMode }); }}>
                      <option value="swatch">Seamless Swatch</option>
                      <option value="framed">Framed Split</option>
                    </select>
                  </label>
                  <label class="pattern-gen-field">
                    <span class="pattern-gen-label">Rhythm</span>
                    <select class="pattern-gen-select" value={() => dockUiStore.customPattern.rhythm} onChange={(e) => { if (e.target instanceof HTMLSelectElement) applyCustomPattern({ ...dockUiStore.customPattern, rhythm: e.target.value as RhythmProfile }); }}>
                      <option value="uniform">Uniform</option>
                      <option value="taper">Taper</option>
                      <option value="cadence">Cadence</option>
                      <option value="cascade">Cascade</option>
                    </select>
                  </label>
                  <label class="pattern-gen-field">
                    <span class="pattern-gen-label">Symmetry</span>
                    <select class="pattern-gen-select" value={() => dockUiStore.customPattern.symmetry} onChange={(e) => { if (e.target instanceof HTMLSelectElement) applyCustomPattern({ ...dockUiStore.customPattern, symmetry: e.target.value as SymmetryMode }); }}>
                      <option value="seamless">Seamless</option>
                      <option value="axis-mirror">Axis Mirror</option>
                      <option value="quad-mirror">Quad Mirror</option>
                      <option value="glide-shift">Glide Shift</option>
                    </select>
                  </label>
                  <div class="pattern-gen-palettes">
                    <For each={() => CURATED_PALETTES.slice(0, 5)} key={(p) => p.id}>
                      {(pal) => (
                        <button
                          type="button"
                          title={pal.name}
                          class={() => `pattern-gen-palette-btn ${dockUiStore.customPattern.colors.base.toLowerCase() === pal.base.toLowerCase() && dockUiStore.customPattern.colors.primary.toLowerCase() === pal.primary.toLowerCase() ? 'active' : ''}`}
                          onClick={() => applyCustomPattern({ ...dockUiStore.customPattern, colors: { base: pal.base, primary: pal.primary, accent: pal.accent } })}
                          style={{ background: `linear-gradient(110deg, ${pal.base} 0 38%, ${pal.primary} 38% 76%, ${pal.accent} 76% 100%)` }}
                        />
                      )}
                    </For>
                  </div>
                  <label class="pattern-gen-field">
                    <span class="pattern-gen-label">{() => `Density: ${dockUiStore.customPattern.density}`}</span>
                    <input class="pattern-gen-range" type="range" min="3" max="16" step="1" value={() => String(dockUiStore.customPattern.density)} onInput={(e) => { if (e.target instanceof HTMLInputElement) applyCustomPattern({ ...dockUiStore.customPattern, density: Number(e.target.value) }); }} />
                  </label>
                  <label class="pattern-gen-field">
                    <span class="pattern-gen-label">{() => `Wave: ${dockUiStore.customPattern.waveBend}%`}</span>
                    <input class="pattern-gen-range" type="range" min="0" max="100" step="2" value={() => String(dockUiStore.customPattern.waveBend)} onInput={(e) => { if (e.target instanceof HTMLInputElement) applyCustomPattern({ ...dockUiStore.customPattern, waveBend: Number(e.target.value) }); }} />
                  </label>
                  <div class="pattern-gen-footer">
                    <input class="pattern-gen-color" type="color" value={() => dockUiStore.customPattern.colors.base} onInput={(e) => { if (e.target instanceof HTMLInputElement) applyCustomPattern({ ...dockUiStore.customPattern, colors: { ...dockUiStore.customPattern.colors, base: e.target.value } }); }} title="Base Color" />
                    <input class="pattern-gen-color" type="color" value={() => dockUiStore.customPattern.colors.primary} onInput={(e) => { if (e.target instanceof HTMLInputElement) applyCustomPattern({ ...dockUiStore.customPattern, colors: { ...dockUiStore.customPattern.colors, primary: e.target.value } }); }} title="Primary Color" />
                    <input class="pattern-gen-color" type="color" value={() => dockUiStore.customPattern.colors.accent} onInput={(e) => { if (e.target instanceof HTMLInputElement) applyCustomPattern({ ...dockUiStore.customPattern, colors: { ...dockUiStore.customPattern.colors, accent: e.target.value } }); }} title="Accent Color" />
                    <button type="button" class="pattern-gen-seed-btn" onClick={() => applyCustomPattern({ ...dockUiStore.customPattern, seed: Math.floor(1000 + Math.random() * 8999) })}>
                      {() => `Roll Seed #${dockUiStore.customPattern.seed}`}
                    </button>
                  </div>
                </div>
              </Show>
            </div>
          </Show>

          {/* 3. COLOR */}
          <Show when={() => dockUiStore.activePanel === 'color'}>
            <div class="tooltip-color-wrap">
              <Show when={() => getParts().length > 0} fallback={() => <div style={{ fontSize: '12px', color: '#64748b', padding: '4px 2px' }}>Select a pattern to edit its colors.</div>}>
                <div class="swatch-ribbon">
                  <For each={() => COLOR_PALETTE} key={(h) => h}>
                    {(hex) => (
                      <button
                        class={() => `micro-swatch ${(getParts().find((p) => p.id === getActivePartId())?.color ?? '').toLowerCase() === hex.toLowerCase() ? 'selected' : ''}`}
                        style={{ backgroundColor: hex }}
                        onClick={() => {
                          const plugin = getPlugin();
                          const id = getActivePartId();
                          if (plugin && id) plugin.setPartColor(id, hex);
                        }}
                      />
                    )}
                  </For>
                  <Show when={() => Boolean(getActivePartId())}>
                    <label class="native-picker-trigger" title="Custom Color">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 5v14M5 12h14" /></svg>
                      <input type="color" value={() => getParts().find((p) => p.id === getActivePartId())?.color || '#ffffff'} onInput={(e) => { if (e.target instanceof HTMLInputElement) getPlugin()?.setPartColor(getActivePartId(), e.target.value); }} class="hidden-color-input" />
                    </label>
                  </Show>
                </div>
              </Show>
            </div>
          </Show>

          {/* 4. FABRIC */}
          <Show when={() => dockUiStore.activePanel === 'texture'}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxWidth: '420px' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                <For each={() => FABRIC_OPTIONS} key={(o) => o.id}>
                  {(opt) => (
                    <button type="button" class={() => `micro-pill-btn ${configStore.fabricMode === opt.id ? 'active' : ''}`} onClick={() => configStore.setFabricMode(opt.id)}>
                      <span class="pill-text">{opt.label}</span>
                    </button>
                  )}
                </For>
              </div>
              <div style={{ display: 'flex', gap: '6px', borderTop: '1px solid #e2e8f0', paddingTop: '6px' }}>
                <button type="button" class={() => `micro-pill-btn ${configStore.showAo ? 'active' : ''}`} onClick={() => configStore.setShowAo(!configStore.showAo)}><span class="pill-text">Baked AO</span></button>
                <button type="button" class={() => `micro-pill-btn ${configStore.innerWhite ? 'active' : ''}`} onClick={() => configStore.setInnerWhite(!configStore.innerWhite)}><span class="pill-text">Inner White Lining</span></button>
                <button type="button" class={() => `micro-pill-btn ${configStore.showStitches ? 'active' : ''}`} onClick={() => configStore.setShowStitches(!configStore.showStitches)}><span class="pill-text">Hem Stitches</span></button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', borderTop: '1px solid #e2e8f0', paddingTop: '6px' }}>
                <button type="button" class={() => `micro-pill-btn ${configStore.showEnvMap ? 'active' : ''}`} onClick={() => configStore.setShowEnvMap(!configStore.showEnvMap)}>
                  <span class="pill-text">{() => (configStore.showEnvMap ? 'Show Envmap: On' : 'Show Envmap: Off')}</span>
                </button>
                <For each={() => ENV_MAP_OPTIONS} key={(e) => e.id}>
                  {(envOpt) => (
                    <button type="button" class={() => `micro-pill-btn ${configStore.envMapId === envOpt.id ? 'active' : ''}`} onClick={() => configStore.setEnvMapId(envOpt.id)}>
                      <span class="pill-text">{envOpt.label}</span>
                    </button>
                  )}
                </For>
              </div>
            </div>
          </Show>

          {/* 5. LOGO */}
          <Show when={() => dockUiStore.activePanel === 'logo'}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: '300px', maxWidth: '440px' }}>
              <input ref={(el) => { fileInput = el; }} type="file" accept="image/*,.svg" style={{ display: 'none' }} onChange={handleFileUpload} />
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button type="button" class="micro-upload-btn" onClick={() => fileInput?.click()}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 5v14M5 12h14" /></svg>
                  <span>Upload Logo</span>
                </button>
              </div>
              <div>
                <div style={{ fontSize: '10px', fontWeight: '700', letterSpacing: '0.08em', textTransform: 'uppercase', color: '#64748b', marginBottom: '4px' }}>Placement Zone</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                  <For each={() => getLogoPlacements(configStore.garmentCategory, configStore.topConfig, configStore.bottomStyle)} key={(p) => p.id}>
                    {(p) => (
                      <button
                        type="button"
                        class={() => `micro-pill-btn ${configStore.activePlacementId === p.id ? 'active' : ''}`}
                        title={p.label}
                        onClick={() => {
                          configStore.setActivePlacement(p.id);
                          const plugin = getPlugin();
                          const selId = getSelectedLogoId();
                          if (plugin && selId) {
                            const existing = plugin.logos.find((l) => l.id === selId && !l.isText);
                            if (existing) {
                              const aspect = existing.height > 0 ? existing.width / existing.height : 1;
                              const nextW = aspect >= 1 ? p.size : Math.round(p.size * aspect);
                              const nextH = aspect >= 1 ? Math.round(p.size / aspect) : p.size;
                              plugin.updateLogo(existing.id, { x: p.x - nextW / 2, y: p.y - nextH / 2, width: nextW, height: nextH });
                            }
                          }
                          plugin?.setView(p.cameraView);
                        }}
                      >
                        <span class="pill-text">{p.shortLabel}</span>
                      </button>
                    )}
                  </For>
                </div>
              </div>
              <Show when={() => getLogos().length > 0}>
                <div class="chips-scroller">
                  <For each={getLogos} key={(l) => l.id}>
                    {(logo) => (
                      <div
                        class={() => `micro-chip ${getSelectedLogoId() === logo.id ? 'active' : ''}`}
                        onClick={() => {
                          const plugin = getPlugin();
                          if (!plugin) return;
                          plugin.selectedLogoId = logo.id;
                          plugin.setView(getViewForOverlay(logo, configStore.garmentCategory));
                        }}
                      >
                        <img src={logo.src} alt="" class="chip-img" />
                        <button type="button" class="chip-del" onClick={(e) => { e.stopPropagation(); getPlugin()?.removeLogo(logo.id); }}>✕</button>
                      </div>
                    )}
                  </For>
                </div>
              </Show>
            </div>
          </Show>

          {/* 6. TEXT */}
          <Show when={() => dockUiStore.activePanel === 'text'}>
            <div class="tooltip-text-wrap">
              <Show when={() => configStore.garmentCategory === 'top'}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '8px' }}>
                  <button
                    type="button"
                    class={() => `micro-pill-btn ${getTexts().some((t) => t.role === 'playerNumber') ? 'active' : ''}`}
                    onClick={() => {
                      const plugin = getPlugin();
                      if (!plugin) return;
                      const numItem = getTexts().find((t) => t.role === 'playerNumber');
                      if (numItem) plugin.removeText(numItem.id);
                      else {
                        plugin.applyRosterPlayer('', '09');
                        const added = plugin.logos.find((l) => l.isText && l.role === 'playerNumber');
                        if (added) plugin.selectedLogoId = added.id;
                        plugin.setView('back');
                      }
                    }}
                  >
                    <span class="pill-text">{() => (getTexts().some((t) => t.role === 'playerNumber') ? 'Number: 09 On' : 'Number: 09 Off')}</span>
                  </button>
                  <button
                    type="button"
                    class={() => `micro-pill-btn ${getTexts().some((t) => t.role === 'playerName') ? 'active' : ''}`}
                    onClick={() => {
                      const plugin = getPlugin();
                      if (!plugin) return;
                      const nameItem = getTexts().find((t) => t.role === 'playerName');
                      if (nameItem) plugin.removeText(nameItem.id);
                      else {
                        plugin.applyRosterPlayer('PLAYER', '');
                        const added = plugin.logos.find((l) => l.isText && l.role === 'playerName');
                        if (added) plugin.selectedLogoId = added.id;
                        plugin.setView('back');
                      }
                    }}
                  >
                    <span class="pill-text">{() => (getTexts().some((t) => t.role === 'playerName') ? 'Player Name On' : '+ Player Name')}</span>
                  </button>
                </div>
              </Show>

              <Show when={() => getSelectedText() !== null}>
                <div class="text-inline-form" style={{ marginBottom: '8px' }}>
                  <input
                    type="text"
                    value={() => getSelectedText()?.text || ''}
                    onInput={(e) => {
                      const sel = getSelectedText();
                      if (!sel || !(e.target instanceof HTMLInputElement)) return;
                      const val = sel.role === 'playerName' ? e.target.value.toUpperCase() : e.target.value;
                      applyTextPatch({ text: val || ' ' });
                    }}
                    placeholder="Edit Text"
                    class="micro-text-input"
                  />
                </div>
              </Show>

              <div class="text-inline-form">
                <input
                  type="text"
                  value={() => dockUiStore.newTextStr}
                  onInput={(e) => { if (e.target instanceof HTMLInputElement) dockUiStore.setNewTextStr(e.target.value); }}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleAddText(); }}
                  placeholder="Custom Text"
                  class="micro-text-input"
                  autofocus
                />
                <button class="micro-add-btn" onClick={handleAddText} title="Add Text">+</button>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginTop: '8px' }}>
                <For each={() => SPORTS_FONTS} key={(f) => f.id}>
                  {(f) => (
                    <button
                      type="button"
                      class={() => `micro-pill-btn ${(getSelectedText()?.fontFamily || dockUiStore.selectedFont) === f.id ? 'active' : ''}`}
                      style={{ fontFamily: `"${f.id}", sans-serif` }}
                      onClick={() => {
                        dockUiStore.setSelectedFont(f.id);
                        applyTextPatch({ fontFamily: f.id });
                      }}
                    >
                      <span class="pill-text">{f.label}</span>
                    </button>
                  )}
                </For>
              </div>

              <div class="swatch-ribbon" style={{ marginTop: '8px' }}>
                <For each={() => COLOR_PALETTE} key={(h) => h}>
                  {(hex) => (
                    <button
                      class={() => `micro-swatch ${(getSelectedText()?.textColor || dockUiStore.selectedTextColor).toLowerCase() === hex.toLowerCase() ? 'selected' : ''}`}
                      style={{ backgroundColor: hex }}
                      onClick={() => handleTextColorSelect(hex)}
                      title={hex}
                    />
                  )}
                </For>
              </div>

              <Show when={() => getTexts().length > 0}>
                <div class="chips-scroller" style={{ marginTop: '8px' }}>
                  <For each={getTexts} key={(t) => t.id}>
                    {(textItem) => (
                      <div
                        class={() => `micro-chip text-chip ${getSelectedLogoId() === textItem.id ? 'active' : ''}`}
                        onClick={() => {
                          const plugin = getPlugin();
                          if (!plugin) return;
                          plugin.selectedLogoId = textItem.id;
                          plugin.setView(getViewForOverlay(textItem, configStore.garmentCategory));
                        }}
                      >
                        <span
                          class="chip-color-dot"
                          style={{
                            width: '8px',
                            height: '8px',
                            borderRadius: '50%',
                            backgroundColor: () => getTexts().find((t) => t.id === textItem.id)?.textColor || textItem.textColor || '#ffffff',
                            display: 'inline-block',
                            marginRight: '4px',
                          }}
                        />
                        <span class="chip-label">{() => getTexts().find((t) => t.id === textItem.id)?.text || textItem.text}</span>
                        <button class="chip-del" onClick={(e) => { e.stopPropagation(); getPlugin()?.removeText(textItem.id); }}>✕</button>
                      </div>
                    )}
                  </For>
                </div>
              </Show>
            </div>
          </Show>

          {/* 7. ROSTER */}
          <Show when={() => dockUiStore.activePanel === 'roster'}>
            <div class="tooltip-roster-wrap">
              <div class="roster-add-row">
                <input type="text" value={() => dockUiStore.rosterName} onInput={(e) => { if (e.target instanceof HTMLInputElement) dockUiStore.setRosterName(e.target.value); }} onKeyDown={(e) => { if (e.key === 'Enter') handleAddRosterPlayer(); }} placeholder="Player Name" class="micro-text-input roster-name-input" />
                <input type="text" value={() => dockUiStore.rosterNumber} onInput={(e) => { if (e.target instanceof HTMLInputElement) dockUiStore.setRosterNumber(e.target.value); }} onKeyDown={(e) => { if (e.key === 'Enter') handleAddRosterPlayer(); }} placeholder="#" maxlength="3" class="micro-text-input roster-num-input" />
                <select value={() => dockUiStore.rosterSize} onChange={(e) => { if (e.target instanceof HTMLSelectElement) dockUiStore.setRosterSize(e.target.value as GarmentSize); }} class="roster-size-select" aria-label="Size">
                  <For each={() => GARMENT_SIZES} key={(sz) => sz}>
                    {(sz) => <option value={sz}>{sz}</option>}
                  </For>
                </select>
                <button class="micro-add-btn" onClick={handleAddRosterPlayer} title="Add Player">+</button>
              </div>
              <div class="roster-size-summary">
                <For each={() => GARMENT_SIZES} key={(sz) => sz}>
                  {(sz) => (
                    <span class="size-count-pill"><strong>{sz}</strong>{() => ` ${configStore.sizeBreakdown[sz]}`}</span>
                  )}
                </For>
              </div>
              <div class="roster-list">
                <For each={() => configStore.roster} key={(entry) => entry.id}>
                  {(entry) => (
                    <div class={() => `roster-row ${configStore.activeRosterId === entry.id ? 'active' : ''}`} onClick={() => { configStore.setActiveRosterId(entry.id); getPlugin()?.applyRosterPlayer(entry.name, entry.number); }}>
                      <span class="roster-badge">{`#${entry.number}`}</span>
                      <span class="roster-player-name">{entry.name}</span>
                      <select value={entry.size} onClick={(e) => e.stopPropagation()} onChange={(e) => { if (e.target instanceof HTMLSelectElement) configStore.updateRosterPlayer(entry.id, { size: e.target.value as GarmentSize }); }} class="roster-row-size" aria-label={`Size for ${entry.name}`}>
                        <For each={() => GARMENT_SIZES} key={(sz) => sz}>
                          {(sz) => <option value={sz}>{sz}</option>}
                        </For>
                      </select>
                      <button class="chip-del" onClick={(e) => { e.stopPropagation(); configStore.removeRosterPlayer(entry.id); }} title="Remove Player">✕</button>
                    </div>
                  )}
                </For>
              </div>
            </div>
          </Show>

          {/* 8. FINISHING */}
          <Show when={() => dockUiStore.activePanel === 'finishing'}>
            <div class="tooltip-finishing-wrap">
              <button
                class="micro-order-btn"
                onClick={() => {
                  dockUiStore.setActivePanel(null);
                  const plugin = getPlugin();
                  if (plugin) configStore.setOrderScreenshots(plugin.generateScreenshots());
                  configStore.setShowOrderForm(true);
                }}
              >
                <span>{() => `Finish & Order (${configStore.roster.length} pcs)`}</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M12 5l7 7-7 7" /></svg>
              </button>
            </div>
          </Show>
        </div>
      </Show>

      {/* Bottom Dock */}
      <nav class="alive-bottom-dock">
        <button class={() => `mobile-dock-btn ${dockUiStore.activePanel === 'wear' ? 'active' : ''}`} onClick={() => dockUiStore.togglePanel('wear')} aria-label="Garment">
          <div class="dock-icon-wrap">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20.38 3.46L16 2a4 4 0 01-8 0L3.62 3.46a2 2 0 00-1.34 2.23l.58 3.47a1 1 0 00.99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 002-2V10h2.15a1 1 0 00.99-.84l.58-3.47a2 2 0 00-1.34-2.23z" />
            </svg>
          </div>
          <span class="dock-label">Garment</span>
        </button>
        <button class={() => `mobile-dock-btn ${dockUiStore.activePanel === 'pattern' ? 'active' : ''}`} onClick={() => dockUiStore.togglePanel('pattern')} aria-label="Pattern">
          <div class="dock-icon-wrap"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /></svg></div>
          <span class="dock-label">Pattern</span>
        </button>
        <button class={() => `mobile-dock-btn ${dockUiStore.activePanel === 'color' ? 'active' : ''}`} onClick={() => dockUiStore.togglePanel('color')} aria-label="Color">
          <div class="dock-icon-wrap"><span class="live-color-badge" style={{ backgroundColor: () => getActivePart()?.color || '#ffffff' }} /></div>
          <span class="dock-label">Color</span>
        </button>
        <button class={() => `mobile-dock-btn ${dockUiStore.activePanel === 'texture' ? 'active' : ''}`} onClick={() => dockUiStore.togglePanel('texture')} aria-label="Fabric">
          <div class="dock-icon-wrap"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2" /><polyline points="2 17 12 22 22 17" /></svg></div>
          <span class="dock-label">Fabric</span>
        </button>
        <button class={() => `mobile-dock-btn ${dockUiStore.activePanel === 'logo' ? 'active' : ''}`} onClick={() => dockUiStore.togglePanel('logo')} aria-label="Logo">
          <div class="dock-icon-wrap has-badge">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" /></svg>
            <Show when={() => getLogos().length > 0}><span class="live-count-pill">{() => getLogos().length}</span></Show>
          </div>
          <span class="dock-label">Logo</span>
        </button>
        <button class={() => `mobile-dock-btn ${dockUiStore.activePanel === 'text' ? 'active' : ''}`} onClick={() => dockUiStore.togglePanel('text')} aria-label="Text">
          <div class="dock-icon-wrap has-badge">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 7 4 4 20 4 20 7" /><line x1="9" y1="20" x2="15" y2="20" /><line x1="12" y1="4" x2="12" y2="20" /></svg>
            <Show when={() => getTexts().length > 0}><span class="live-count-pill">{() => getTexts().length}</span></Show>
          </div>
          <span class="dock-label">Text</span>
        </button>
        <button class={() => `mobile-dock-btn ${dockUiStore.activePanel === 'roster' ? 'active' : ''}`} onClick={() => dockUiStore.togglePanel('roster')} aria-label="Roster">
          <div class="dock-icon-wrap has-badge">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 00-3-3.87" /><path d="M16 3.13a4 4 0 010 7.75" /></svg>
            <Show when={() => configStore.roster.length > 0}><span class="live-count-pill">{() => configStore.roster.length}</span></Show>
          </div>
          <span class="dock-label">Roster</span>
        </button>
        <button class={() => `mobile-dock-btn finishing ${dockUiStore.activePanel === 'finishing' ? 'active' : ''}`} onClick={() => dockUiStore.togglePanel('finishing')} aria-label="Finish">
          <div class="dock-icon-wrap"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12" /></svg></div>
          <span class="dock-label">Finish</span>
        </button>
      </nav>

      <Show when={() => getParts().length > 0}>
        <div class="quick-design-colors-row" role="region" aria-label="Design Colors">
          <For each={getParts} key={(p) => p.id}>
            {(part, idx) => (
              <button
                type="button"
                class={() => `quick-part-pill ${part.id === getActivePart()?.id ? 'active' : ''}`}
                onClick={() => {
                  const plugin = getPlugin();
                  if (plugin) plugin.activePartId = part.id;
                  dockUiStore.setActivePanel('color');
                }}
                title={part.name || `Color ${idx + 1}`}
              >
                <span
                  class="quick-part-dot"
                  style={{
                    backgroundColor: () => getParts().find((p) => p.id === part.id)?.color || part.color,
                  }}
                />
                <span>{part.name || `Color ${idx + 1}`}</span>
              </button>
            )}
          </For>
        </div>
      </Show>

      <div class="quick-pattern-strip" role="region" aria-label="Quick Patterns">
        <For each={() => getPatternsForCategory(configStore.garmentCategory)} key={(p) => p.id}>
          {(pattern) => (
            <button type="button" class={() => `quick-pattern-btn ${configStore.selectedPatternId === pattern.id ? 'active' : ''}`} title={pattern.name} onClick={() => handleSelectPattern(pattern)}>
              <img src={pattern.thumb} alt={pattern.name} class="quick-pattern-img" />
            </button>
          )}
        </For>
      </div>
    </>
  );
};
