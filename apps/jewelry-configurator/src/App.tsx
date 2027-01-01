import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CATALOG,
  GEM_ORDER,
  GEMS,
  getPieceThumb,
  METAL_ORDER,
  METALS,
  PEARL_ORDER,
  PEARL_TONES,
  STUDIO_MOODS,
  type GemId,
  type MetalId,
  type PearlId,
  type PieceGemTypes,
} from './catalog';
import { AtelierViewport, type AtelierViewportHandle } from './components/AtelierViewport';

interface ConfigState {
  metal: MetalId;
  gem: GemId;
  diamond: GemId;
  pearl: PearlId;
  ringIndex: number;
  polish: number;
  fire: number;
  light: number;
}

const DEFAULT_STATE: ConfigState = {
  metal: 'platinum',
  gem: 'lavender',
  diamond: 'diamond',
  pearl: 'ivory',
  ringIndex: 0,
  polish: 90,
  fire: 72,
  light: 85,
};

function isMetalId(v: string | undefined): v is MetalId {
  return v === 'platinum' || v === 'yellow' || v === 'rose';
}

function isGemId(v: string | undefined): v is GemId {
  return v === 'lavender' || v === 'diamond' || v === 'emerald' || v === 'sapphire';
}

function isPearlId(v: string | undefined): v is PearlId {
  return v === 'ivory' || v === 'champagne' || v === 'blush' || v === 'tahitian';
}

function readInitialState(): ConfigState {
  const params = new URLSearchParams(window.location.search);
  const pieceParam = params.get('piece');
  if (pieceParam) {
    const idx = CATALOG.findIndex((p) => p.id === pieceParam);
    if (idx >= 0) {
      return {
        ...DEFAULT_STATE,
        ringIndex: idx,
        gem: CATALOG[idx].defaultGem,
      };
    }
  }
  const hash = window.location.hash.replace('#', '');
  if (hash) {
    const [pieceId, metal, gem, diamond, pearl, polishStr, fireStr, lightStr] = hash.split('-');
    const idx = CATALOG.findIndex((p) => p.id === pieceId);
    if (idx >= 0) {
      const parseSlider = (v: string | undefined, fallback: number) => {
        if (v === undefined || v === '') return fallback;
        const n = Number(v);
        return Number.isFinite(n) && n >= 0 && n <= 100 ? n : fallback;
      };
      return {
        ...DEFAULT_STATE,
        ringIndex: idx,
        metal: isMetalId(metal) ? metal : DEFAULT_STATE.metal,
        gem: isGemId(gem) ? gem : CATALOG[idx].defaultGem,
        diamond: isGemId(diamond) ? diamond : DEFAULT_STATE.diamond,
        pearl: isPearlId(pearl) ? pearl : DEFAULT_STATE.pearl,
        polish: parseSlider(polishStr, DEFAULT_STATE.polish),
        fire: parseSlider(fireStr, DEFAULT_STATE.fire),
        light: parseSlider(lightStr, DEFAULT_STATE.light),
      };
    }
  }
  return DEFAULT_STATE;
}

interface HistoryState {
  items: ConfigState[];
  index: number;
}

function createInitialHistory(): HistoryState {
  return { items: [readInitialState()], index: 0 };
}

export default function App() {
  const [historyState, setHistoryState] = useState<HistoryState>(createInitialHistory);
  const [draft, setDraft] = useState<ConfigState | null>(null);
  const committedState = historyState.items[historyState.index] ?? DEFAULT_STATE;
  const state = draft ?? committedState;
  const historyPointer = historyState.index;
  const historyLength = historyState.items.length;
  const [fineTuneOpen, setFineTuneOpen] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [moodIndex, setMoodIndex] = useState(0);
  const [activeTool, setActiveTool] = useState<'geometry' | 'materials' | 'lighting' | 'camera'>('materials');
  const [wireframe, setWireframe] = useState(false);
  const [uiHidden, setUiHidden] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [gemTypes, setGemTypes] = useState<PieceGemTypes>({
    hasDiamond: true,
    hasColored: true,
    coloredLabel: 'Gemstone',
    hasPearl: false,
  });
  const [toast, setToast] = useState<{ msg: string; show: boolean }>({ msg: 'Ready', show: false });

  const toastTimerRef = useRef<number | undefined>(undefined);
  const viewportRef = useRef<AtelierViewportHandle>(null);
  const dockListRef = useRef<HTMLDivElement>(null);

  const showToast = useCallback((msg: string) => {
    setToast({ msg, show: true });
    if (toastTimerRef.current !== undefined) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => ({ ...prev, show: false }));
    }, 2300);
  }, []);

  const commitState = useCallback((next: ConfigState) => {
    setDraft(null);
    setHistoryState((prev) => {
      const current = prev.items[prev.index];
      if (current && JSON.stringify(current) === JSON.stringify(next)) return prev;
      const sliced = prev.items.slice(0, prev.index + 1);
      sliced.push(next);
      return { items: sliced, index: sliced.length - 1 };
    });
  }, []);

  const handleUndo = useCallback(() => {
    setDraft(null);
    setHistoryState((prev) => (prev.index > 0 ? { ...prev, index: prev.index - 1 } : prev));
  }, []);

  const handleRedo = useCallback(() => {
    setDraft(null);
    setHistoryState((prev) =>
      prev.index < prev.items.length - 1 ? { ...prev, index: prev.index + 1 } : prev,
    );
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))
      ) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  const activePiece = CATALOG[state.ringIndex] ?? CATALOG[0];
  const activeMetal = METALS[state.metal];
  const activeGem = GEMS[state.gem];
  const activeDiamond = GEMS[state.diamond];
  const activePearl = PEARL_TONES[state.pearl];

  // Sync live studio CSS variables & body classes
  const ambientSource = gemTypes.hasColored ? activeGem : activeDiamond;
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--ambient-tint', ambientSource.tint);
    root.style.setProperty('--ambient-horizon', ambientSource.horizon);
    root.style.setProperty('--polish-gloss', (state.polish / 100).toFixed(2));
    root.style.setProperty('--fire-dispersion', (state.fire / 100).toFixed(2));
    root.style.setProperty('--light-intensity', (state.light / 100).toFixed(2));
  }, [ambientSource, state.polish, state.fire, state.light]);

  // Keep URL query param synced with active piece
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get('piece') !== activePiece.id) {
      url.searchParams.set('piece', activePiece.id);
      window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    }
  }, [activePiece.id]);

  useEffect(() => {
    document.body.setAttribute('data-mood', STUDIO_MOODS[moodIndex]);
  }, [moodIndex]);

  useEffect(() => {
    document.body.classList.toggle('wireframe-on', wireframe);
  }, [wireframe]);

  useEffect(() => {
    document.body.classList.toggle('ui-hidden', uiHidden);
  }, [uiHidden]);

  // Keep active specimen tab scrolled into view
  useEffect(() => {
    const container = dockListRef.current;
    if (!container) return;
    const activeTab = container.querySelector<HTMLElement>('.specimen-tab.active');
    activeTab?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [state.ringIndex]);

  const selectSpecimen = useCallback((index: number) => {
    const wrapped = (index + CATALOG.length) % CATALOG.length;
    const nextPiece = CATALOG[wrapped];
    commitState({
      ...state,
      ringIndex: wrapped,
      gem: nextPiece.defaultGem,
      diamond: 'diamond',
      pearl: 'ivory',
    });
  }, [commitState, state]);

  const handleToolClick = (tool: 'geometry' | 'materials' | 'lighting' | 'camera') => {
    setActiveTool(tool);
    if (tool === 'lighting') {
      const nextMood = (moodIndex + 1) % STUDIO_MOODS.length;
      setMoodIndex(nextMood);
      showToast(`Studio lighting: ${STUDIO_MOODS[nextMood]}`);
    } else if (tool === 'camera') {
      const ok = viewportRef.current?.captureSnapshot(`trikomi-${activePiece.id}-${state.metal}-${state.gem}.png`);
      showToast(ok ? 'High-resolution snapshot captured' : 'Renderer warming up...');
    } else if (tool === 'geometry') {
      const nextWire = !wireframe;
      setWireframe(nextWire);
      showToast(nextWire ? 'Geometry wireframe enabled' : 'Geometry shaded view');
    } else {
      setWireframe(false);
      showToast('Materials & gemstones active');
    }
  };

  const handleShare = () => {
    const base = window.location.href.split('#')[0].split('?')[0];
    const link = `${base}#${activePiece.id}-${state.metal}-${state.gem}-${state.diamond}-${state.pearl}-${state.polish}-${state.fire}-${state.light}`;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(link);
    } else {
      const tmp = document.createElement('input');
      tmp.value = link;
      document.body.appendChild(tmp);
      tmp.select();
      document.execCommand('copy');
      document.body.removeChild(tmp);
    }
    showToast('Share link copied to clipboard');
  };

  const handleSave = () => {
    showToast(`Saved ${activePiece.model} · ${activeMetal.label}`);
  };

  const handleReset = () => {
    commitState({
      ...DEFAULT_STATE,
      ringIndex: state.ringIndex,
      gem: activePiece.defaultGem,
    });
    setWireframe(false);
    showToast(`Reset ${activePiece.name} to default`);
  };

  const handleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.();
    } else {
      void document.exitFullscreen?.();
    }
  };

  return (
    <>
      {/* Obsidian 3D Viewport Stage */}
      <div className="studio-stage">
        <AtelierViewport
          ref={viewportRef}
          piece={activePiece}
          metalId={state.metal}
          gemId={state.gem}
          diamondId={state.diamond}
          pearlId={state.pearl}
          polish={state.polish}
          fire={state.fire}
          light={state.light}
          wireframe={wireframe}
          onReady={() => setIsReady(true)}
          onGemTypesChange={setGemTypes}
        />
        <div className="stage-ambient-glow" />
        <div className="stage-horizon" />
        <div className="stage-wireframe-grid" />

        {/* Architectural Corner Registration Ticks */}
        <div className="reg-tick reg-tick--tl" />
        <div className="reg-tick reg-tick--tr" />
        <div className="reg-tick reg-tick--bl" />
        <div className="reg-tick reg-tick--br" />
      </div>

      {/* Top-Center Toast */}
      <div className={`atelier-glass toast${toast.show ? ' show' : ''}`}>
        {toast.msg}
      </div>

      {/* Floating Atelier HUD */}
      <div className="hud">
        {/* 1. Top Navigation Bar */}
        <header className="top-bar">
          <div className="brand hud-interactive" title="TRIKOMI Atelier">
            <img
              src={`${import.meta.env.BASE_URL}logos/jewel.png`}
              className="brand-mark"
              style={{ height: '28px', width: 'auto', objectFit: 'contain' }}
              alt="Jewelry Logo"
            />
            <span className="brand-wordmark">TRIKOMI</span>
          </div>

          <div className="atelier-glass model-pill hud-interactive">
            <button
              type="button"
              className="model-select-btn"
              title="Cycle Model"
              onClick={() => selectSpecimen(state.ringIndex + 1)}
            >
              <span className="model-pill-dot" />
              <span>{activePiece.model}</span>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" style={{ opacity: 0.6 }}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            <div className="pill-divider" />

            <div className="history-group">
              <button
                type="button"
                className="history-btn"
                title="Undo (Ctrl+Z)"
                disabled={historyPointer <= 0}
                onClick={handleUndo}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 14L4 9m0 0l5-5M4 9h10.5a5.5 5.5 0 015.5 5.5v0a5.5 5.5 0 01-5.5 5.5H11" />
                </svg>
              </button>
              <button
                type="button"
                className="history-btn"
                title="Redo (Ctrl+Y)"
                disabled={historyPointer >= historyLength - 1}
                onClick={handleRedo}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 14l5-5m0 0l-5-5m5 5H9.5A5.5 5.5 0 004 14.5v0A5.5 5.5 0 009.5 20H13" />
                </svg>
              </button>
            </div>
          </div>

          <div className="header-actions hud-interactive">
            <button
              type="button"
              className={`atelier-glass mobile-materials-btn${mobileInspectorOpen ? ' active' : ''}`}
              aria-expanded={mobileInspectorOpen}
              onClick={() => setMobileInspectorOpen((v) => !v)}
            >
              {mobileInspectorOpen ? 'Close' : 'Materials'}
            </button>

            <button type="button" className="atelier-glass icon-circle-btn" title="Copy Share Link" onClick={handleShare}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
              </svg>
            </button>

            <button type="button" className="btn-save" onClick={handleSave}>
              Save design
            </button>
          </div>
        </header>

        {/* 2. Middle Workspace */}
        <main className="middle-row">
          <aside className="atelier-glass tool-rail hud-interactive" aria-label="Studio Tools">
            <button
              type="button"
              className={`tool-btn${activeTool === 'geometry' || wireframe ? ' active' : ''}`}
              data-tooltip="Geometry"
              aria-label="Geometry"
              onClick={() => handleToolClick('geometry')}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9" />
              </svg>
            </button>

            <button
              type="button"
              className={`tool-btn${activeTool === 'materials' && !wireframe ? ' active' : ''}`}
              data-tooltip="Materials"
              aria-label="Materials"
              onClick={() => handleToolClick('materials')}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 3h12l4 6-10 12L2 9l4-6z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M2 9h20" />
              </svg>
            </button>

            <button
              type="button"
              className={`tool-btn${activeTool === 'lighting' ? ' active' : ''}`}
              data-tooltip="Studio Lighting"
              aria-label="Studio Lighting"
              onClick={() => handleToolClick('lighting')}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z" />
              </svg>
            </button>

            <button
              type="button"
              className={`tool-btn${activeTool === 'camera' ? ' active' : ''}`}
              data-tooltip="Snapshot"
              aria-label="Snapshot"
              onClick={() => handleToolClick('camera')}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
                <circle cx="12" cy="13" r="3.25" />
              </svg>
            </button>
          </aside>

          {/* Right Floating Inspector Panel (bottom sheet on <= 780px when toggled) */}
          <aside className={`atelier-glass inspector hud-interactive${mobileInspectorOpen ? ' mobile-open' : ''}`}>
            <div className="inspector-header">
              <h2 className="inspector-title">Materials</h2>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <button type="button" className="reset-btn" title="Reset to Default" onClick={handleReset}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
                  </svg>
                </button>
                <button
                  type="button"
                  className="mobile-inspector-close"
                  aria-label="Close Materials"
                  onClick={() => setMobileInspectorOpen(false)}
                >
                  ×
                </button>
              </div>
            </div>

            <div className="mobile-quick-tools">
              <button type="button" className="mobile-qt-btn" disabled={historyPointer <= 0} onClick={handleUndo}>Undo</button>
              <button type="button" className="mobile-qt-btn" disabled={historyPointer >= historyLength - 1} onClick={handleRedo}>Redo</button>
              <button type="button" className={`mobile-qt-btn${wireframe ? ' active' : ''}`} onClick={() => handleToolClick('geometry')}>Wire</button>
              <button type="button" className="mobile-qt-btn" onClick={() => handleToolClick('lighting')}>Light</button>
              <button type="button" className="mobile-qt-btn" onClick={() => handleToolClick('camera')}>Snap</button>
            </div>

            <section className="control-section">
              <div className="section-head">
                <span className="section-label">Metal</span>
                <span className="section-value">{activeMetal.label}</span>
              </div>

              <div className="metal-grid">
                {METAL_ORDER.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className={`metal-swatch metal--${id}${state.metal === id ? ' active' : ''}`}
                    title={METALS[id].title}
                    onClick={() => commitState({ ...state, metal: id })}
                  />
                ))}
              </div>
            </section>

            {gemTypes.hasColored && (
              <>
                <div className="hairline-sep" />
                <section className="control-section">
                  <div className="section-head">
                    <span className="section-label">{gemTypes.coloredLabel}</span>
                    <span className="section-value">{activeGem.label}</span>
                  </div>

                  <div className="gem-grid">
                    {GEM_ORDER.map((id) => (
                      <button
                        key={id}
                        type="button"
                        className={`gem-swatch${state.gem === id ? ' active' : ''}`}
                        title={GEMS[id].title}
                        onClick={() => commitState({ ...state, gem: id })}
                      >
                        <div className={`emerald-cut gem--${id}`} />
                      </button>
                    ))}
                  </div>
                </section>
              </>
            )}

            {gemTypes.hasDiamond && (
              <>
                <div className="hairline-sep" />
                <section className="control-section">
                  <div className="section-head">
                    <span className="section-label">Diamonds</span>
                    <span className="section-value">{activeDiamond.label}</span>
                  </div>

                  <div className="gem-grid">
                    {GEM_ORDER.map((id) => (
                      <button
                        key={id}
                        type="button"
                        className={`gem-swatch${state.diamond === id ? ' active' : ''}`}
                        title={GEMS[id].title}
                        onClick={() => commitState({ ...state, diamond: id })}
                      >
                        <div className={`emerald-cut gem--${id}`} />
                      </button>
                    ))}
                  </div>
                </section>
              </>
            )}

            {gemTypes.hasPearl && (
              <>
                <div className="hairline-sep" />
                <section className="control-section">
                  <div className="section-head">
                    <span className="section-label">Pearl</span>
                    <span className="section-value">{activePearl.label}</span>
                  </div>

                  <div className="gem-grid">
                    {PEARL_ORDER.map((id) => (
                      <button
                        key={id}
                        type="button"
                        className={`gem-swatch${state.pearl === id ? ' active' : ''}`}
                        title={PEARL_TONES[id].title}
                        onClick={() => commitState({ ...state, pearl: id })}
                      >
                        <div
                          className="pearl-orb"
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: '50%',
                            background: PEARL_TONES[id].css,
                            boxShadow: 'inset -3px -4px 8px rgba(0,0,0,0.28), 0 2px 6px rgba(0,0,0,0.35)',
                          }}
                        />
                      </button>
                    ))}
                  </div>
                </section>
              </>
            )}

            <div className="hairline-sep" />

            <section>
              <button
                type="button"
                className="accordion-btn"
                aria-expanded={fineTuneOpen}
                onClick={() => setFineTuneOpen((v) => !v)}
              >
                <span>Fine tune</span>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              <div className={`accordion-body${fineTuneOpen ? ' open' : ''}`}>
                <div className="accordion-inner">
                  <div className="slider-item">
                    <div className="slider-meta">
                      <span>Polish / Roughness</span>
                      <span>{state.polish}%</span>
                    </div>
                    <input
                      type="range"
                      className="atelier-range"
                      aria-label="Polish / Roughness"
                      min={10}
                      max={100}
                      value={state.polish}
                      onChange={(e) => setDraft({ ...state, polish: Number(e.target.value) })}
                      onPointerUp={(e) => commitState({ ...state, polish: Number(e.currentTarget.value) })}
                      onKeyUp={(e) => commitState({ ...state, polish: Number(e.currentTarget.value) })}
                    />
                  </div>

                  <div className="slider-item">
                    <div className="slider-meta">
                      <span>Dispersion / Fire</span>
                      <span>{state.fire}%</span>
                    </div>
                    <input
                      type="range"
                      className="atelier-range"
                      aria-label="Dispersion / Fire"
                      min={0}
                      max={100}
                      value={state.fire}
                      onChange={(e) => setDraft({ ...state, fire: Number(e.target.value) })}
                      onPointerUp={(e) => commitState({ ...state, fire: Number(e.currentTarget.value) })}
                      onKeyUp={(e) => commitState({ ...state, fire: Number(e.currentTarget.value) })}
                    />
                  </div>

                  <div className="slider-item">
                    <div className="slider-meta">
                      <span>Lighting Intensity</span>
                      <span>{state.light}%</span>
                    </div>
                    <input
                      type="range"
                      className="atelier-range"
                      aria-label="Lighting Intensity"
                      min={20}
                      max={100}
                      value={state.light}
                      onChange={(e) => setDraft({ ...state, light: Number(e.target.value) })}
                      onPointerUp={(e) => commitState({ ...state, light: Number(e.currentTarget.value) })}
                      onKeyUp={(e) => commitState({ ...state, light: Number(e.currentTarget.value) })}
                    />
                  </div>
                </div>
              </div>
            </section>
          </aside>
        </main>

        {/* 3. Bottom Bar */}
        <footer className="bottom-bar">
          <div className="hero-title">
            <span className="hero-eyebrow">{activePiece.eyebrow}</span>
            <h1 className="hero-name">{activePiece.name}</h1>
            <p className="hero-spec">
              {isReady
                ? [
                    activeMetal.full,
                    gemTypes.hasColored ? activeGem.full : null,
                    gemTypes.hasPearl ? `${activePearl.label} Pearl` : null,
                    gemTypes.hasDiamond ? activeDiamond.full : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : 'Initializing Atelier...'}
            </p>
          </div>

          <nav className="atelier-glass specimen-dock hud-interactive" aria-label="Jewelry Specimen Selector">
            <button
              type="button"
              className="dock-arrow"
              title="Previous Specimen"
              onClick={() => selectSpecimen(state.ringIndex - 1)}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>

            <div className="specimen-list" ref={dockListRef}>
              {CATALOG.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  className={`specimen-tab${idx === state.ringIndex ? ' active' : ''}`}
                  onClick={() => selectSpecimen(idx)}
                  title={item.design.title}
                >
                  <img
                    className="specimen-thumb"
                    src={getPieceThumb(item.id)}
                    alt={item.name}
                    loading="lazy"
                  />
                  <span className="specimen-num">{item.num}</span>
                  <span className="specimen-label">{item.name}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              className="dock-arrow"
              title="Next Specimen"
              onClick={() => selectSpecimen(state.ringIndex + 1)}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </nav>

          <div className="utility-cluster hud-interactive">
            <button
              type="button"
              className={`atelier-glass utility-btn${uiHidden ? ' active' : ''}`}
              title="Hide / Show UI"
              onClick={() => {
                const next = !uiHidden;
                setUiHidden(next);
                showToast(next ? 'HUD hidden — click eye to restore' : 'HUD restored');
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </button>

            <button
              type="button"
              className="atelier-glass utility-btn"
              title="Toggle Fullscreen"
              onClick={handleFullscreen}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
              </svg>
            </button>
          </div>
        </footer>
      </div>
    </>
  );
}
