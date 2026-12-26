import { createState } from '@trikomi/core/ui';
import { boxConfigStore as configStore } from '@trikomi/core/box';
import { uiStore } from '../store/uiStore';

export function LandingPage() {
  const state = createState({
    workflowTab: 'pick' as 'pick' | 'dieline' | 'export',
    previewBoxId: 'box-tuck-end' as 'box-tuck-end' | 'box-mailer' | 'multi-sweet-box',
  });

  const openTemplate = (tplId: string) => {
    configStore.loadBoxTemplate(tplId);
    uiStore.setLandingPageOpen(false);
    const url = new URL(window.location.href);
    url.searchParams.set('template', tplId);
    window.history.replaceState(null, '', url.toString());
  };

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const firstId = configStore.boxTemplates[0]?.id ?? 'box-tuck-end';
  const heroBg = `${import.meta.env.BASE_URL}images/hero-bg.webp`;
  const previewOptions: Array<{ id: 'box-tuck-end' | 'box-mailer' | 'multi-sweet-box'; label: string }> = [
    { id: 'box-tuck-end', label: 'Tuck End' },
    { id: 'box-mailer', label: 'Mailer' },
    { id: 'multi-sweet-box', label: 'Sweet Box' },
  ];

  return (
    <>
      {() => {
        if (!uiStore.landingPageOpen) return null;
        return (
          <div className="landing-page bs-page-wrapper">
            <div className="bs-hero-backdrop">
              <div
                className="bs-hero-bg-layer"
                style={{ backgroundImage: `url(${heroBg})` }}
              />
              <div className="bs-hero-bg-vignette" />
              {/* Top Navigation */}
              <header className="bs-container">
                <nav className="bs-navbar">
                  <a
                    href="#templates"
                    className="bs-brand"
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection('templates');
                    }}
                  >
                    <span className="bs-brand-icon">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                        <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                        <line x1="12" y1="22.08" x2="12" y2="12" />
                      </svg>
                    </span>
                    <span>Box Studio</span>
                  </a>

                  <ul className="bs-nav-links">
                    <li>
                      <a
                        href="#templates"
                        className="bs-nav-link active"
                        onClick={(e) => {
                          e.preventDefault();
                          scrollToSection('templates');
                        }}
                      >
                        Templates
                      </a>
                    </li>
                    <li>
                      <a
                        href="#features"
                        className="bs-nav-link"
                        onClick={(e) => {
                          e.preventDefault();
                          scrollToSection('features');
                        }}
                      >
                        Features
                      </a>
                    </li>
                    <li>
                      <a
                        href="#how-it-works"
                        className="bs-nav-link"
                        onClick={(e) => {
                          e.preventDefault();
                          scrollToSection('how-it-works');
                        }}
                      >
                        How It Works
                      </a>
                    </li>
                  </ul>

                  <button
                    type="button"
                    className="bs-btn-primary"
                    onClick={() => openTemplate(firstId)}
                  >
                    Start Designing
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="5" y1="12" x2="19" y2="12" />
                      <polyline points="12 5 19 12 12 19" />
                    </svg>
                  </button>
                </nav>
              </header>

              <div className="bs-container">
                {/* Hero Section */}
                <section className="bs-hero">
                  <div className="bs-hero-content">
                    <span className="bs-eyebrow">3D Packaging Configurator</span>
                    <h1 className="bs-hero-title">
                      Design Your<br />
                      <span className="bs-hero-title-accent">Perfect</span> Box
                    </h1>
                    <p className="bs-hero-subtitle">
                      {`Explore ${configStore.boxTemplates.length} pre-engineered box templates, customize in real-time 2D & 3D, and download production-ready designs.`}
                    </p>
                    <div className="bs-hero-actions">
                      <button
                        type="button"
                        className="bs-btn-primary bs-btn-primary-lg"
                        onClick={() => scrollToSection('templates')}
                      >
                        Start Customizing
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <line x1="5" y1="12" x2="19" y2="12" />
                          <polyline points="12 5 19 12 12 19" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        className="bs-btn-ghost"
                        onClick={() => openTemplate('box-mailer')}
                      >
                        <span className="bs-play-circle">
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="#ffffff">
                            <polygon points="6 4 20 12 6 20 6 4" />
                          </svg>
                        </span>
                        <span>Open Live 3D</span>
                      </button>
                    </div>
                  </div>
                </section>
              </div>
            </div>

            <main className="bs-container">
              {/* Templates Gallery Section */}
              <section id="templates" className="bs-templates-section">
                <div className="bs-section-header-center">
                  <span className="bs-eyebrow">Premium Templates</span>
                  <h2 className="bs-section-title">Choose a Box Style</h2>
                  <p className="bs-section-subtitle">
                    Start with a ready-made template and make it yours.
                  </p>
                </div>

                <div className="bs-templates-grid">
                  {configStore.boxTemplates.map((tpl, idx) => (
                    <article
                      className="bs-template-card"
                      onClick={() => openTemplate(tpl.id)}
                    >
                      <div className="bs-card-stage">
                        <span className="bs-card-index">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <img
                          src={`${import.meta.env.BASE_URL}thumbnails/${tpl.id}.webp`}
                          alt={tpl.name}
                          className="bs-card-img"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).style.display = 'none';
                          }}
                        />
                      </div>
                      <div className="bs-card-footer">
                        <div className="bs-card-meta">
                          <h3 className="bs-card-title">{tpl.name}</h3>
                          <p className="bs-card-desc">
                            {tpl.description || 'Customizable 3D structural dieline'}
                          </p>
                        </div>
                        <span className="bs-card-arrow-btn" aria-hidden="true">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="5" y1="12" x2="19" y2="12" />
                            <polyline points="12 5 19 12 12 19" />
                          </svg>
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              </section>

              {/* Feature Strip Bar */}
              <section id="features" className="bs-features-strip">
                <div className="bs-feature-item">
                  <div className="bs-feature-icon-box">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                    </svg>
                  </div>
                  <div className="bs-feature-text">
                    <h4>Real-Time 3D</h4>
                    <p>Instant fold &amp; light preview</p>
                  </div>
                </div>

                <div className="bs-feature-item">
                  <div className="bs-feature-icon-box">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                    </svg>
                  </div>
                  <div className="bs-feature-text">
                    <h4>Custom Dielines</h4>
                    <p>Editable panels &amp; shapes</p>
                  </div>
                </div>

                <div className="bs-feature-item">
                  <div className="bs-feature-icon-box">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                  </div>
                  <div className="bs-feature-text">
                    <h4>Print-Ready Export</h4>
                    <p>SVG, PDF &amp; 3D GLB assets</p>
                  </div>
                </div>

                <div className="bs-feature-item">
                  <div className="bs-feature-icon-box">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
                      <line x1="8" y1="21" x2="16" y2="21" />
                      <line x1="12" y1="17" x2="12" y2="21" />
                    </svg>
                  </div>
                  <div className="bs-feature-text">
                    <h4>Cost Estimator</h4>
                    <p>Live sheet nesting &amp; pricing</p>
                  </div>
                </div>
              </section>

              {/* How It Works */}
              <section id="how-it-works" className="bs-how-it-works">
                <div>
                  <span className="bs-eyebrow">Workflow</span>
                  <h2 className="bs-steps-title">From Concept to Production</h2>
                  <div className="bs-steps-row">
                    <div className="bs-step-item">
                      <div className="bs-step-header">
                        <span className="bs-step-badge">1</span>
                        <span className="bs-step-heading">Pick a Template</span>
                      </div>
                      <p className="bs-step-copy">
                        {`Choose from ${configStore.boxTemplates.length} verified structural presets or clone your own.`}
                      </p>
                    </div>
                    <svg className="bs-step-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                    <div className="bs-step-item">
                      <div className="bs-step-header">
                        <span className="bs-step-badge">2</span>
                        <span className="bs-step-heading">Customize 2D/3D</span>
                      </div>
                      <p className="bs-step-copy">
                        Tune dimensions, materials, cutouts, and artwork live with full undo/redo.
                      </p>
                    </div>
                    <svg className="bs-step-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                    <div className="bs-step-item">
                      <div className="bs-step-header">
                        <span className="bs-step-badge">3</span>
                        <span className="bs-step-heading">Export &amp; Ship</span>
                      </div>
                      <p className="bs-step-copy">
                        Review cost estimates and download production-ready dielines &amp; renders.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="bs-btn-primary bs-btn-primary-lg"
                    onClick={() => openTemplate(firstId)}
                  >
                    Launch Configurator
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="5" y1="12" x2="19" y2="12" />
                      <polyline points="12 5 19 12 12 19" />
                    </svg>
                  </button>
                </div>
                <div className="bs-steps-visual">
                  <div className="bs-workflow-card">
                    <div className="bs-workflow-topbar">
                      <div className="bs-workflow-dots" aria-hidden="true">
                        <span />
                        <span />
                        <span />
                      </div>
                      <div className="bs-workflow-tabs" role="tablist" aria-label="Workflow preview">
                        <button
                          type="button"
                          role="tab"
                          aria-selected={() => state.workflowTab === 'pick'}
                          className={() => `bs-workflow-tab ${state.workflowTab === 'pick' ? 'active' : ''}`}
                          onClick={() => { state.workflowTab = 'pick'; }}
                        >
                          01 Pick
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={() => state.workflowTab === 'dieline'}
                          className={() => `bs-workflow-tab ${state.workflowTab === 'dieline' ? 'active' : ''}`}
                          onClick={() => { state.workflowTab = 'dieline'; }}
                        >
                          02 Dieline
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={() => state.workflowTab === 'export'}
                          className={() => `bs-workflow-tab ${state.workflowTab === 'export' ? 'active' : ''}`}
                          onClick={() => { state.workflowTab = 'export'; }}
                        >
                          03 Export
                        </button>
                      </div>
                    </div>

                    <div className="bs-workflow-body">
                      {() => state.workflowTab === 'pick' && (
                        <div className="bs-workflow-pick">
                          <div className="bs-workflow-stage">
                            <img
                              src={() => `${import.meta.env.BASE_URL}thumbnails/${state.previewBoxId}.webp`}
                              alt={() => state.previewBoxId}
                              className="bs-workflow-thumb"
                            />
                          </div>
                          <div className="bs-workflow-pills">
                            {previewOptions.map((opt) => (
                              <button
                                type="button"
                                className={() => `bs-workflow-pill ${state.previewBoxId === opt.id ? 'active' : ''}`}
                                onClick={() => { state.previewBoxId = opt.id; }}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {() => state.workflowTab === 'dieline' && (
                        <div className="bs-workflow-dieline">
                          <svg viewBox="0 0 320 180" fill="none" className="bs-dieline-svg" aria-label="2D Dieline Preview">
                            <rect x="8" y="8" width="304" height="164" rx="10" fill="rgba(12,16,36,0.6)" stroke="rgba(148,163,184,0.12)" />
                            <path d="M40 60 L58 52 L58 128 L40 120 Z" stroke="#38bdf8" strokeWidth="1.5" fill="rgba(56,189,248,0.08)" />
                            <rect x="58" y="52" width="54" height="76" stroke="#38bdf8" strokeWidth="1.5" fill="rgba(124,77,255,0.08)" />
                            <rect x="112" y="52" width="76" height="76" stroke="#38bdf8" strokeWidth="1.5" fill="rgba(124,77,255,0.14)" />
                            <rect x="188" y="52" width="54" height="76" stroke="#38bdf8" strokeWidth="1.5" fill="rgba(124,77,255,0.08)" />
                            <rect x="242" y="52" width="38" height="76" stroke="#38bdf8" strokeWidth="1.5" fill="rgba(56,189,248,0.06)" />
                            <path d="M112 52 L112 26 Q112 18 120 18 L180 18 Q188 18 188 26 L188 52" stroke="#38bdf8" strokeWidth="1.5" fill="rgba(56,189,248,0.08)" />
                            <path d="M112 128 L112 154 Q112 162 120 162 L180 162 Q188 162 188 154 L188 128" stroke="#38bdf8" strokeWidth="1.5" fill="rgba(56,189,248,0.08)" />
                            <path d="M58 52 L64 30 L106 30 L112 52" stroke="#38bdf8" strokeWidth="1.3" fill="rgba(124,77,255,0.05)" />
                            <path d="M188 52 L194 30 L236 30 L242 52" stroke="#38bdf8" strokeWidth="1.3" fill="rgba(124,77,255,0.05)" />
                            <line x1="58" y1="52" x2="58" y2="128" stroke="#a78bfa" strokeWidth="1.4" strokeDasharray="4 3" />
                            <line x1="112" y1="52" x2="112" y2="128" stroke="#a78bfa" strokeWidth="1.4" strokeDasharray="4 3" />
                            <line x1="188" y1="52" x2="188" y2="128" stroke="#a78bfa" strokeWidth="1.4" strokeDasharray="4 3" />
                            <line x1="242" y1="52" x2="242" y2="128" stroke="#a78bfa" strokeWidth="1.4" strokeDasharray="4 3" />
                            <line x1="112" y1="52" x2="188" y2="52" stroke="#a78bfa" strokeWidth="1.4" strokeDasharray="4 3" />
                            <line x1="112" y1="128" x2="188" y2="128" stroke="#a78bfa" strokeWidth="1.4" strokeDasharray="4 3" />
                            <text x="150" y="94" textAnchor="middle" fill="#e2e8f0" fontSize="10" fontWeight="600">FRONT</text>
                            <text x="85" y="94" textAnchor="middle" fill="#94a3b8" fontSize="8">SIDE</text>
                            <text x="215" y="94" textAnchor="middle" fill="#94a3b8" fontSize="8">SIDE</text>
                          </svg>
                          <div className="bs-dieline-legend">
                            <span><i className="bs-dot-cut" /> Cut Line</span>
                            <span><i className="bs-dot-fold" /> Fold / Crease</span>
                            <span className="bs-dieline-dim">L × W × H Live</span>
                          </div>
                        </div>
                      )}

                      {() => state.workflowTab === 'export' && (
                        <div className="bs-workflow-export">
                          <div className="bs-export-row">
                            <span className="bs-export-badge">SVG</span>
                            <div className="bs-export-info">
                              <strong>Production Dieline</strong>
                              <span>Vector cut &amp; crease layers</span>
                            </div>
                            <span className="bs-export-check">Ready</span>
                          </div>
                          <div className="bs-export-row">
                            <span className="bs-export-badge">PDF</span>
                            <div className="bs-export-info">
                              <strong>Print-Ready Proof</strong>
                              <span>Bleed, marks &amp; finish map</span>
                            </div>
                            <span className="bs-export-check">Ready</span>
                          </div>
                          <div className="bs-export-row">
                            <span className="bs-export-badge">GLB</span>
                            <div className="bs-export-info">
                              <strong>3D Model Asset</strong>
                              <span>PBR textures &amp; hierarchy</span>
                            </div>
                            <span className="bs-export-check">Ready</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            </main>
          </div>
        );
      }}
    </>
  );
}
