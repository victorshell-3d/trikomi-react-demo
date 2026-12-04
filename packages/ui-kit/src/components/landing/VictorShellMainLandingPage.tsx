import React, { useEffect, useState } from 'react';
import { VictorShellThemeProvider, useVictorShellTheme } from '../../theme/ThemeProvider';
import { VictorShellBrandFooter } from './VictorShellBrandFooter';
import { VictorShellLogo } from './VictorShellLogo';

export interface ConfiguratorCardItem {
  id: string;
  title: string;
  description: string;
  badge: string;
  imageUrl: string;
  href: string;
}

export const VICTORSHELL_CONFIGURATORS: readonly ConfiguratorCardItem[] = [
  {
    id: 'jewelry',
    title: 'Jewelry Configurator',
    description: 'Real-time spectral light dispersion and diamond customization.',
    badge: 'ABBE 58.6',
    imageUrl: '/images/jewelry/jewelry-hero-ring.webp',
    href: '/apps/jewelry-configurator/index.html'
  },
  {
    id: 'eyewear',
    title: 'Eyewear Virtual Try-On',
    description: '3D facial tracking with PD calibration and depth occlusion.',
    badge: 'MEDIAPIPE AR',
    imageUrl: '/images/eyewear-hero-model.jpg',
    href: '/apps/eyewear-tryon/index.html'
  },
  {
    id: 'sportswear',
    title: 'Sportswear Configurator',
    description: 'Custom teamwear with fabric shaders and sublimation export.',
    badge: 'VECTOR DECALS',
    imageUrl: '/images/sportswear-hero-cinematic.jpg',
    href: '/apps/sportswear-configurator/index.html'
  },
  {
    id: 'packaging',
    title: 'Packaging Configurator',
    description: 'Parametric folding, DIM scaling and CAD DXF export.',
    badge: 'PARAMETRIC',
    imageUrl: '/images/box-card-drawer.jpg',
    href: '/apps/box-configurator/index.html'
  },
  {
    id: 'facemocap',
    title: 'Face Motion Capture',
    description: '60 FPS facial motion capture with Unreal LiveLink & Unity.',
    badge: '52 ARKIT',
    imageUrl: '/images/mocap-hero-face.jpg',
    href: '/apps/face-mocap/index.html'
  },
  {
    id: 'viewer',
    title: '3D Product Viewer',
    description: 'CAD inspection with physically based lighting and 4K snapshots.',
    badge: 'WEBGPU PBR',
    imageUrl: '/images/viewer-card-chair.jpg',
    href: '/apps/viewer/index.html'
  },
  {
    id: 'product360',
    title: 'Product 360 Viewer',
    description: 'Interactive 360° viewing and immersive showcases.',
    badge: 'PRODUCT SHOWCASE',
    imageUrl: '/images/p360-hero-headphones.jpg',
    href: '/apps/viewer/index.html#360-viewer'
  }
];

const STATS_STRIP_ITEMS = [
  { top: '7', bottom: 'Configurators' },
  { top: 'Real-Time', bottom: 'Rendering' },
  { top: 'Unified', bottom: 'UI Kit' },
  { top: 'Light & Dark', bottom: 'Themes' },
  { top: 'WebGPU / Three.js', bottom: 'Powered' }
] as const;

const NAV_LINKS = [
  { label: 'Home', href: '#hero' },
  { label: 'About', href: '#stats' },
  { label: 'Configurators', href: '#configurators' },
  { label: 'Features', href: '#features' },
  { label: 'Contact', href: '#footer' }
] as const;

const MainLandingContent: React.FC = () => {
  const { themeMode, toggleThemeMode, setThemeMode } = useVictorShellTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const [activeNav, setActiveNav] = useState<string>('#hero');

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
        setDemoModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleNavClick = (href: string) => {
    setActiveNav(href);
    setMobileMenuOpen(false);
  };

  return (
    <div className="tk-main-page" data-testid="main-landing-page">
      <div className="tk-main-ambient" aria-hidden="true">
        <div className="tk-main-ambient__orb tk-main-ambient__orb--top" />
        <div className="tk-main-ambient__orb tk-main-ambient__orb--mid" />
      </div>

      {/* A. Navbar */}
      <header className="tk-main-header" role="banner">
        <div className="tk-main-container tk-main-header__inner">
          <a
            href="#hero"
            className="tk-main-logo-link"
            aria-label="VictorShell 3D Studios Home"
            onClick={() => handleNavClick('#hero')}
          >
            <VictorShellLogo
              variant="navbar"
              className="tk-main-logo"
              ariaLabel="VictorShell 3D Studios"
            />
          </a>

          <nav className="tk-main-nav" aria-label="Primary navigation">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className={`tk-main-nav__link ${activeNav === item.href ? 'is-active' : ''}`}
                onClick={() => handleNavClick(item.href)}
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="tk-main-header__actions">
            <div className="tk-main-theme-pill" role="group" aria-label="Theme switcher">
              <button
                type="button"
                className={`tk-main-theme-pill__btn ${themeMode === 'light' ? 'is-active' : ''}`}
                onClick={() => setThemeMode('light')}
                aria-label="Switch to light theme"
                aria-pressed={themeMode === 'light'}
                title="Light theme"
                data-testid="main-theme-light"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                </svg>
              </button>
              <button
                type="button"
                className={`tk-main-theme-pill__btn ${themeMode === 'dark' ? 'is-active' : ''}`}
                onClick={() => setThemeMode('dark')}
                aria-label="Switch to dark theme"
                aria-pressed={themeMode === 'dark'}
                title="Dark theme"
                data-testid="main-theme-toggle"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                </svg>
              </button>
            </div>

            <a
              href="#configurators"
              className="tk-main-header__cta"
              data-testid="main-header-get-started"
              onClick={() => handleNavClick('#configurators')}
            >
              Get Started <span aria-hidden="true">→</span>
            </a>

            <button
              type="button"
              className="tk-main-burger"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              data-testid="main-mobile-menu-toggle"
            >
              {mobileMenuOpen ? (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              ) : (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                  <path d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav className="tk-main-drawer" aria-label="Mobile navigation">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="tk-main-drawer__link"
                onClick={() => handleNavClick(item.href)}
              >
                <span>{item.label}</span>
                <span aria-hidden="true">→</span>
              </a>
            ))}
            <button
              type="button"
              className="tk-main-drawer__link"
              onClick={toggleThemeMode}
              data-testid="main-mobile-theme-toggle"
            >
              <span>Theme: {themeMode === 'dark' ? 'Dark Mode' : 'Light Mode'}</span>
              <span>Switch</span>
            </button>
            <a
              href="#configurators"
              className="tk-main-btn tk-main-btn--primary tk-main-drawer__cta"
              onClick={() => handleNavClick('#configurators')}
            >
              Get Started →
            </a>
          </nav>
        )}
      </header>

      <main role="main">
        {/* B. Hero Section */}
        <section id="hero" className="tk-main-hero">
          <div className="tk-main-container tk-main-hero__grid">
            <div className="tk-main-hero__content">
              <div className="tk-main-badge">VICTORSHELL UI KIT V4.0</div>

              <h1 className="tk-main-hero__title">
                VictorShell <span className="tk-main-hero__title-accent">3D Studios</span>
              </h1>

              <p className="tk-main-hero__desc">
                A unified suite of seven interactive 3D configurators for product visualization, customization, and real-time experiences.
              </p>

              <div className="tk-main-hero__actions">
                <a
                  href="#configurators"
                  className="tk-main-btn tk-main-btn--primary"
                  data-testid="hero-explore-configurators"
                >
                  Explore Configurators
                  <span aria-hidden="true">→</span>
                </a>
                <button
                  type="button"
                  className="tk-main-btn tk-main-btn--secondary"
                  onClick={() => setDemoModalOpen(true)}
                  data-testid="hero-watch-demo"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="1.8" />
                    <path d="M10 8.5v7l6-3.5z" />
                  </svg>
                  Watch Demo
                </button>
              </div>
            </div>

            <div className="tk-main-hero__visual" aria-label="VictorShell 3D V Cube showcase">
              <img
                src="/images/victorshell-hero-vcube.jpg"
                alt="VictorShell glowing orange neon 3D V cube showcasing 3D Visualization, Product Customization, Real-Time Interaction, and Light & Dark Themes"
                className="tk-main-hero__img"
                loading="eager"
              />
            </div>
          </div>
        </section>

        {/* C. Statistics Strip */}
        <section id="stats" className="tk-main-stats" aria-label="Platform highlights">
          <div className="tk-main-container" id="features">
            <div className="tk-main-stats__bar">
              {STATS_STRIP_ITEMS.map((item) => (
                <div key={item.top + item.bottom} className="tk-main-stat">
                  <span className="tk-main-stat__icon" aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                      <polygon points="12 2 22 8.5 22 15.5 12 22 2 15.5 2 8.5 12 2" />
                      <line x1="12" y1="22" x2="12" y2="15.5" />
                      <polyline points="22 8.5 12 15.5 2 8.5" />
                    </svg>
                  </span>
                  <div className="tk-main-stat__text">
                    <span className="tk-main-stat__top">{item.top}</span>
                    <span className="tk-main-stat__bottom">{item.bottom}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* D. Seven Configurator Cards */}
        <section id="configurators" className="tk-main-section">
          <div className="tk-main-container">
            <div className="tk-main-section__header">
              <div className="tk-main-section__eyebrow-wrap">
                <span className="tk-main-section__line" aria-hidden="true" />
                <span className="tk-main-section__eyebrow">OUR EXPERIENCES</span>
                <span className="tk-main-section__line tk-main-section__line--right" aria-hidden="true" />
              </div>
              <h2 className="tk-main-section__title">Seven 3D Configurators</h2>
              <p className="tk-main-section__subtitle">
                Explore purpose-built 3D product experiences, each designed for a specific industry use case.
              </p>
            </div>

            <div className="tk-main-cards-grid" data-testid="configurators-grid">
              {VICTORSHELL_CONFIGURATORS.map((item) => (
                <a
                  key={item.id}
                  href={item.href}
                  className="tk-main-card"
                  id={`nav-${item.id}`}
                  data-testid={`configurator-card-${item.id}`}
                >
                  <div className="tk-main-card__media">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="tk-main-card__img"
                      loading="lazy"
                    />
                  </div>
                  <div className="tk-main-card__body">
                    <span className="tk-main-card__badge">{item.badge}</span>
                    <h3 className="tk-main-card__title">{item.title}</h3>
                    <p className="tk-main-card__desc">{item.description}</p>
                  </div>
                </a>
              ))}
            </div>
          </div>
        </section>

        {/* E. CTA Section */}
        <section id="cta" className="tk-main-cta">
          <div className="tk-main-container">
            <div className="tk-main-cta__card">
              <div className="tk-main-cta__emblem" aria-hidden="true">
                <div className="tk-main-cta__tile tk-main-cta__tile--back" />
                <div className="tk-main-cta__tile tk-main-cta__tile--front">
                  <span>V</span>
                </div>
              </div>

              <div className="tk-main-cta__content">
                <h2 className="tk-main-cta__title">Ready to Build Your 3D Experience?</h2>
                <p className="tk-main-cta__desc">
                  Use the VictorShell UI Kit v4.0 and create stunning, real-time product configurators.
                </p>
              </div>

              <a
                href="#configurators"
                className="tk-main-btn tk-main-btn--primary"
                data-testid="cta-get-started-now"
              >
                Get Started Now
                <span aria-hidden="true">→</span>
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* F. Unified VictorShell Footer */}
      <VictorShellBrandFooter
        id="footer"
        ariaLabel="Site Footer"
        socialHeading="Connect with VictorShell"
        copyrightText="© 2026 VictorShell. All rights reserved."
        footerTestId="main-footer"
        logoLinkTestId="main-footer-logo-link"
        logoTestId="main-footer-logo"
        copyrightTestId="main-footer-copyright"
        socialTestIdPrefix="main-footer-social"
      />

      {demoModalOpen && (
        <div
          className="tk-main-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="demo-modal-title"
          onClick={() => setDemoModalOpen(false)}
        >
          <div className="tk-main-modal" onClick={(e) => e.stopPropagation()}>
            <div className="tk-main-modal__head">
              <h3 id="demo-modal-title" className="tk-main-modal__title">
                Launch a Live 3D Studio Demo
              </h3>
              <button
                type="button"
                className="tk-main-modal__close"
                aria-label="Close demo selector"
                onClick={() => setDemoModalOpen(false)}
              >
                ×
              </button>
            </div>
            <p className="tk-main-card__desc">
              Select any of the seven real-time WebGPU studios below to jump straight into its interactive landing page and live 3D workspace:
            </p>
            <div className="tk-main-modal__list">
              {VICTORSHELL_CONFIGURATORS.map((item) => (
                <a key={item.id} href={item.href} className="tk-main-modal__item">
                  <span>{item.title}</span>
                  <span aria-hidden="true">→</span>
                </a>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const VictorShellMainLandingPage: React.FC = () => {
  return (
    <VictorShellThemeProvider initialThemeMode="dark">
      <MainLandingContent />
    </VictorShellThemeProvider>
  );
};

export default VictorShellMainLandingPage;
