import { useCallback, useEffect, useRef } from 'react';
import { observer } from 'mobx-react-lite';
import {
  CATALOG,
  GEM_ORDER,
  GEMS,
  getPieceThumb,
  METAL_ORDER,
  METALS,
  PEARL_ORDER,
  PEARL_TONES,
} from './catalog';
import { AtelierViewport } from './components/AtelierViewport';
import { jewelryStore as store } from './store';
import type { AtelierViewportController } from './viewport';

const App = observer(function App() {
  const controllerRef = useRef<AtelierViewportController | null>(null);
  const dockListRef = useRef<HTMLDivElement>(null);

  const handleControllerReady = useCallback((controller: AtelierViewportController | null) => {
    controllerRef.current = controller;
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        store.undo();
      } else if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))
      ) {
        e.preventDefault();
        store.redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const s = store.state;
  const activePiece = store.activePiece;
  const activeMetal = store.activeMetal;
  const activeGem = store.activeGem;
  const activeDiamond = store.activeDiamond;
  const activePearl = store.activePearl;
  const ambientSource = store.ambientSource;

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--ambient-tint', ambientSource.tint);
    root.style.setProperty('--ambient-horizon', ambientSource.horizon);
    root.style.setProperty('--polish-gloss', (s.polish / 100).toFixed(2));
    root.style.setProperty('--fire-dispersion', (s.fire / 100).toFixed(2));
    root.style.setProperty('--light-intensity', (s.light / 100).toFixed(2));
  }, [ambientSource, s.polish, s.fire, s.light]);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get('piece') !== activePiece.id) {
      url.searchParams.set('piece', activePiece.id);
      window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    }
  }, [activePiece.id]);

  useEffect(() => {
    document.body.setAttribute('data-mood', store.mood);
  }, [store.mood]);

  useEffect(() => {
    document.body.classList.toggle('wireframe-on', store.wireframe);
  }, [store.wireframe]);

  useEffect(() => {
    document.body.classList.toggle('ui-hidden', store.uiHidden);
  }, [store.uiHidden]);

  useEffect(() => {
    const container = dockListRef.current;
    if (!container) return;
    const activeTab = container.querySelector<HTMLElement>('.specimen-tab.active');
    activeTab?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [s.ringIndex]);

  const handleToolClick = (tool: 'geometry' | 'materials' | 'lighting' | 'camera') => {
    store.setTool(tool);
    if (tool === 'lighting') {
      store.cycleLighting();
    } else if (tool === 'camera') {
      const ok = controllerRef.current?.captureSnapshot(
        `trikomi-${activePiece.id}-${s.metal}-${s.gem}.png`,
      );
      store.showToast(ok ? 'High-resolution snapshot captured' : 'Renderer warming up...');
    } else if (tool === 'geometry') {
      store.toggleWireframe();
    } else {
      store.setWireframe(false);
      store.showToast('Materials & gemstones active');
    }
  };

  const handleShare = () => {
    const link = store.shareUrl;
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
    store.showToast('Share link copied to clipboard');
  };

  const handleSave = () => {
    store.showToast(`Saved ${activePiece.model} · ${activeMetal.label}`);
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
      <div className="studio-stage">
        <AtelierViewport store={store} onControllerReady={handleControllerReady} />
        <div className="stage-ambient-glow" />
        <div className="stage-horizon" />
        <div className="stage-wireframe-grid" />
        <div className="reg-tick reg-tick--tl" />
        <div className="reg-tick reg-tick--tr" />
        <div className="reg-tick reg-tick--bl" />
        <div className="reg-tick reg-tick--br" />
      </div>

      <div id="toast" className={`atelier-glass toast${store.toastVisible ? ' show' : ''}`}>
        {store.toastMessage}
      </div>

      <div className="hud">
        <header className="top-bar">
          <div className="brand hud-interactive" title="TRIKOMI Atelier">
            <svg className="brand-mark" viewBox="0 0 32 32" fill="none">
              <defs>
                <linearGradient id="prismFill" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#f4f1ea" />
                  <stop offset="52%" stopColor="#c8b6ff" />
                  <stop offset="100%" stopColor="#7c7591" />
                </linearGradient>
              </defs>
              <polygon points="16,3 29,26 3,26" stroke="url(#prismFill)" strokeWidth="1.2" fill="none" />
              <line x1="16" y1="3" x2="16" y2="26" stroke="url(#prismFill)" strokeWidth="0.9" opacity="0.65" />
              <polygon points="16,12 22,22 10,22" fill="url(#prismFill)" opacity="0.32" />
            </svg>
            <span className="brand-wordmark">TRIKOMI</span>
          </div>

          <div className="atelier-glass model-pill hud-interactive">
            <button
              type="button"
              id="btn-cycle-model"
              className="model-select-btn"
              title="Cycle Model"
              onClick={() => store.selectSpecimen(s.ringIndex + 1)}
            >
              <span className="model-pill-dot" />
              <span id="model-pill-label">{activePiece.model}</span>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" style={{ opacity: 0.6 }}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            <div className="pill-divider" />

            <div className="history-group">
              <button
                type="button"
                id="btn-undo"
                className="history-btn"
                title="Undo (Ctrl+Z)"
                disabled={!store.canUndo}
                onClick={() => store.undo()}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 14L4 9m0 0l5-5M4 9h10.5a5.5 5.5 0 015.5 5.5v0a5.5 5.5 0 01-5.5 5.5H11" />
                </svg>
              </button>
              <button
                type="button"
                id="btn-redo"
                className="history-btn"
                title="Redo (Ctrl+Y)"
                disabled={!store.canRedo}
                onClick={() => store.redo()}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 14l5-5m0 0l-5-5m5 5H9.5A5.5 5.5 0 004 14.5v0A5.5 5.5 0 009.5 20H13" />
                </svg>
              </button>
            </div>
          </div>

          <div className="header-actions hud-interactive">
            <button type="button" id="btn-share" className="atelier-glass icon-circle-btn" title="Copy Share Link" onClick={handleShare}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
              </svg>
            </button>

            <button type="button" id="btn-save" className="btn-save" onClick={handleSave}>
              Save design
            </button>
          </div>
        </header>

        <main className="middle-row">
          <aside className="atelier-glass tool-rail hud-interactive" aria-label="Studio Tools">
            <button
              type="button"
              className={`tool-btn${store.activeTool === 'geometry' || store.wireframe ? ' active' : ''}`}
              data-tool="geometry"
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
              className={`tool-btn${store.activeTool === 'materials' && !store.wireframe ? ' active' : ''}`}
              data-tool="materials"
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
              className={`tool-btn${store.activeTool === 'lighting' ? ' active' : ''}`}
              data-tool="lighting"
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
              className={`tool-btn${store.activeTool === 'camera' ? ' active' : ''}`}
              data-tool="camera"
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

          <aside className="atelier-glass inspector hud-interactive">
            <div className="inspector-header">
              <h2 className="inspector-title">Materials</h2>
              <button type="button" id="btn-reset" className="reset-btn" title="Reset to Default" onClick={() => store.reset()}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
                </svg>
              </button>
            </div>

            <section className="control-section">
              <div className="section-head">
                <span className="section-label">Metal</span>
                <span id="metal-value" className="section-value">{activeMetal.label}</span>
              </div>

              <div id="metal-grid" className="metal-grid">
                {METAL_ORDER.map((id) => (
                  <button
                    key={id}
                    type="button"
                    data-metal={id}
                    className={`metal-swatch metal--${id}${s.metal === id ? ' active' : ''}`}
                    title={METALS[id].title}
                    onClick={() => store.setMetal(id)}
                  />
                ))}
              </div>
            </section>

            {store.gemTypes.hasColored && (
              <div id="colored-gem-block">
                <div className="hairline-sep" />
                <section className="control-section">
                  <div className="section-head">
                    <span id="colored-gem-label" className="section-label">{store.gemTypes.coloredLabel}</span>
                    <span id="gem-value" className="section-value">{activeGem.label}</span>
                  </div>

                  <div id="gem-grid" className="gem-grid">
                    {GEM_ORDER.map((id) => (
                      <button
                        key={id}
                        type="button"
                        data-gem={id}
                        className={`gem-swatch${s.gem === id ? ' active' : ''}`}
                        title={GEMS[id].title}
                        onClick={() => store.setGem(id)}
                      >
                        <div className={`emerald-cut gem--${id}`} />
                      </button>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {store.gemTypes.hasDiamond && (
              <div id="diamond-block">
                <div className="hairline-sep" />
                <section className="control-section">
                  <div className="section-head">
                    <span className="section-label">Diamonds</span>
                    <span id="diamond-value" className="section-value">{activeDiamond.label}</span>
                  </div>

                  <div id="diamond-grid" className="gem-grid">
                    {GEM_ORDER.map((id) => (
                      <button
                        key={id}
                        type="button"
                        data-diamond={id}
                        className={`gem-swatch${s.diamond === id ? ' active' : ''}`}
                        title={GEMS[id].title}
                        onClick={() => store.setDiamond(id)}
                      >
                        <div className={`emerald-cut gem--${id}`} />
                      </button>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {store.gemTypes.hasPearl && (
              <div id="pearl-block">
                <div className="hairline-sep" />
                <section className="control-section">
                  <div className="section-head">
                    <span className="section-label">Pearl</span>
                    <span id="pearl-value" className="section-value">{activePearl.label}</span>
                  </div>

                  <div id="pearl-grid" className="gem-grid">
                    {PEARL_ORDER.map((id) => (
                      <button
                        key={id}
                        type="button"
                        data-pearl={id}
                        className={`gem-swatch${s.pearl === id ? ' active' : ''}`}
                        title={PEARL_TONES[id].title}
                        onClick={() => store.setPearl(id)}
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
              </div>
            )}

            <div className="hairline-sep" />

            <section>
              <button
                type="button"
                id="btn-fine-tune"
                className="accordion-btn"
                aria-expanded={store.fineTuneOpen}
                onClick={() => store.toggleFineTune()}
              >
                <span>Fine tune</span>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              <div id="fine-tune-body" className={`accordion-body${store.fineTuneOpen ? ' open' : ''}`}>
                <div className="accordion-inner">
                  <div className="slider-item">
                    <div className="slider-meta">
                      <span>Polish / Roughness</span>
                      <span id="polish-value">{s.polish}%</span>
                    </div>
                    <input
                      id="slider-polish"
                      type="range"
                      className="atelier-range"
                      aria-label="Polish / Roughness"
                      min={10}
                      max={100}
                      value={s.polish}
                      onChange={(e) => store.setDraftParam('polish', Number(e.target.value))}
                      onPointerUp={(e) => store.commitParam('polish', Number(e.currentTarget.value))}
                      onKeyUp={(e) => store.commitParam('polish', Number(e.currentTarget.value))}
                    />
                  </div>

                  <div className="slider-item">
                    <div className="slider-meta">
                      <span>Dispersion / Fire</span>
                      <span id="fire-value">{s.fire}%</span>
                    </div>
                    <input
                      id="slider-fire"
                      type="range"
                      className="atelier-range"
                      aria-label="Dispersion / Fire"
                      min={0}
                      max={100}
                      value={s.fire}
                      onChange={(e) => store.setDraftParam('fire', Number(e.target.value))}
                      onPointerUp={(e) => store.commitParam('fire', Number(e.currentTarget.value))}
                      onKeyUp={(e) => store.commitParam('fire', Number(e.currentTarget.value))}
                    />
                  </div>

                  <div className="slider-item">
                    <div className="slider-meta">
                      <span>Lighting Intensity</span>
                      <span id="light-value">{s.light}%</span>
                    </div>
                    <input
                      id="slider-light"
                      type="range"
                      className="atelier-range"
                      aria-label="Lighting Intensity"
                      min={20}
                      max={100}
                      value={s.light}
                      onChange={(e) => store.setDraftParam('light', Number(e.target.value))}
                      onPointerUp={(e) => store.commitParam('light', Number(e.currentTarget.value))}
                      onKeyUp={(e) => store.commitParam('light', Number(e.currentTarget.value))}
                    />
                  </div>
                </div>
              </div>
            </section>
          </aside>
        </main>

        <footer className="bottom-bar">
          <div className="hero-title">
            <span id="hero-eyebrow" className="hero-eyebrow">{activePiece.eyebrow}</span>
            <h1 id="hero-name" className="hero-name">{activePiece.name}</h1>
            <p id="hero-spec" className="hero-spec">{store.specText}</p>
          </div>

          <nav className="atelier-glass specimen-dock hud-interactive" aria-label="Jewelry Specimen Selector">
            <button
              type="button"
              id="btn-prev-specimen"
              className="dock-arrow"
              title="Previous Specimen"
              onClick={() => store.selectSpecimen(s.ringIndex - 1)}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>

            <div id="specimen-list" className="specimen-list" ref={dockListRef}>
              {CATALOG.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  data-specimen-index={idx}
                  className={`specimen-tab${idx === s.ringIndex ? ' active' : ''}`}
                  onClick={() => store.selectSpecimen(idx)}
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
              id="btn-next-specimen"
              className="dock-arrow"
              title="Next Specimen"
              onClick={() => store.selectSpecimen(s.ringIndex + 1)}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </nav>

          <div className="utility-cluster hud-interactive">
            <button
              type="button"
              id="btn-toggle-ui"
              className={`atelier-glass utility-btn${store.uiHidden ? ' active' : ''}`}
              title="Hide / Show UI"
              onClick={() => store.toggleUiHidden()}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </button>

            <button
              type="button"
              id="btn-fullscreen"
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
});

export default App;
