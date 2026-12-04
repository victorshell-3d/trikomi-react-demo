import React, { useState } from 'react';
import { VictorShellLogo } from './VictorShellLogo';
import { VictorShellBrandFooter } from './VictorShellBrandFooter';

export interface EyewearLandingPageProps {
  /** Callback to launch the actual Eyewear Try-On 3D demo. */
  onExploreDemo: () => void;
  /** Destination route for the demo. Defaults to '/apps/eyewear-tryon/index.html#demo'. */
  exploreDemoHref?: string;
  /** Active theme accent. Preserved for API compatibility. */
  theme?: 'violet' | 'indigo' | 'orchid';
  /** Additional CSS class names. */
  className?: string;
}

const EYEWEAR_CATEGORIES = [
  {
    id: 'virtual-try-on',
    label: 'Virtual Try-On',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M2 12c0-1.1.9-2 2-2h3.5c1.1 0 2 .9 2 2v1a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-1Z" />
        <path d="M14.5 12c0-1.1.9-2 2-2H20c1.1 0 2 .9 2 2v1a3 3 0 0 1-3 3h-1.5a3 3 0 0 1-3-3v-1Z" />
        <path d="M9.5 12h5" />
      </svg>
    )
  },
  {
    id: 'frame-customization',
    label: 'Frame Customization',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 10h6l1.5 2h3L15 10h6" />
        <rect x="3" y="10" width="6.5" height="5" rx="1.5" />
        <rect x="14.5" y="10" width="6.5" height="5" rx="1.5" />
      </svg>
    )
  },
  {
    id: 'lens-options',
    label: 'Lens Options',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="8" />
        <path d="M9 9a4.2 4.2 0 0 1 6 0" />
      </svg>
    )
  },
  {
    id: 'material-finish',
    label: 'Material & Finish',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3 3 8l9 5 9-5-9-5Z" />
        <path d="m3 12 9 5 9-5M3 16l9 5 9-5" />
      </svg>
    )
  },
  {
    id: '360-view',
    label: '360° View',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
        <path d="M21 3v5h-5" />
      </svg>
    )
  },
  {
    id: 'compare-styles',
    label: 'Compare Styles',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3v18M3 7h18M6 7l-3 7h6l-3-7Zm12 0-3 7h6l-3-7Z" />
      </svg>
    )
  }
];

const EYEWEAR_SHOWCASE_CARDS = [
  {
    id: 'sunglasses',
    title: 'Sunglasses',
    tone: 'orange' as const,
    imageSrc: '/images/eyewear-card-sunglasses.jpg',
    imageAlt: 'Classic matte-black sunglasses with dark tinted lenses'
  },
  {
    id: 'optical',
    title: 'Optical Frames',
    tone: 'dark' as const,
    imageSrc: '/images/eyewear-card-optical.jpg',
    imageAlt: 'Crystal-clear rectangular optical eyeglasses frames'
  },
  {
    id: 'sports',
    title: 'Sports Eyewear',
    tone: 'orange' as const,
    imageSrc: '/images/eyewear-card-sports.jpg',
    imageAlt: 'Aerodynamic matte-black sports eyewear with orange mirrored shield lens'
  },
  {
    id: 'fashion',
    title: 'Fashion Eyewear',
    tone: 'dark' as const,
    imageSrc: '/images/eyewear-card-fashion.jpg',
    imageAlt: 'Translucent rose-pink designer fashion eyewear frames'
  }
];

export const EyewearLandingPage: React.FC<EyewearLandingPageProps> = ({
  onExploreDemo,
  exploreDemoHref = '#demo',
  className = ''
}) => {
  const [activeCategory, setActiveCategory] = useState<string>('virtual-try-on');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLaunchDemo = () => {
    setMobileMenuOpen(false);
    if (onExploreDemo) {
      onExploreDemo();
    } else if (exploreDemoHref) {
      window.location.hash = exploreDemoHref;
    }
  };

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className={`tk-eyewear-page ${className}`.trim()} data-testid="trikomi-eyewear-landing">
      {/* 1. Floating Dark Header */}
      <header className="tk-ey02-navbar" data-testid="eyewear-header">
        <div className="tk-ey02-container tk-ey02-navbar__inner">
          <a href="#overview" className="tk-ey02-brand" aria-label="VictorShell Home">
            <VictorShellLogo variant="navbar" className="tk-ey02-brand__logo" />
          </a>

          <nav className="tk-ey02-nav" aria-label="Primary navigation">
            <a href="#overview" className="tk-ey02-nav__link is-active">
              Eyewear
            </a>
            <a href="#solutions" className="tk-ey02-nav__link">
              Industries
            </a>
            <a href="#experience" className="tk-ey02-nav__link">
              Resources
            </a>
          </nav>

          <div className="tk-ey02-actions">
            <button
              type="button"
              className="tk-ey02-icon-btn"
              aria-label="Explore eyewear styles"
              onClick={() => scrollToSection('categories')}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
            </button>

            <button
              type="button"
              className="tk-ey02-cta-pill"
              onClick={handleLaunchDemo}
              data-testid="eyewear-nav-launch"
            >
              <span>Launch Configurator</span>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </button>

            <button
              type="button"
              className="tk-ey02-mobile-toggle"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                {mobileMenuOpen ? (
                  <path d="M18 6 6 18M6 6l12 12" />
                ) : (
                  <path d="M4 7h16M4 12h16M4 17h16" />
                )}
              </svg>
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="tk-ey02-mobile-drawer">
            <a href="#overview" onClick={() => setMobileMenuOpen(false)}>
              Eyewear
            </a>
            <a href="#solutions" onClick={() => setMobileMenuOpen(false)}>
              Industries
            </a>
            <a href="#experience" onClick={() => setMobileMenuOpen(false)}>
              Resources
            </a>
            <button type="button" className="tk-ey02-btn-primary" onClick={handleLaunchDemo}>
              Launch Configurator
            </button>
          </div>
        )}
      </header>

      {/* 2. Hero Section */}
      <section className="tk-ey02-hero" id="overview" data-testid="eyewear-hero-section">
        <div className="tk-ey02-container">
          <div className="tk-ey02-hero__grid">
            <div className="tk-ey02-hero__copy">
              <span className="tk-ey02-badge">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M2 12c0-1.1.9-2 2-2h3.5c1.1 0 2 .9 2 2v1a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-1Z" />
                  <path d="M14.5 12c0-1.1.9-2 2-2H20c1.1 0 2 .9 2 2v1a3 3 0 0 1-3 3h-1.5a3 3 0 0 1-3-3v-1Z" />
                  <path d="M9.5 12h5" />
                </svg>
                VIRTUAL TRY-ON
              </span>

              <h1 className="tk-ey02-hero__title">
                Try, Customize &amp; Visualize Eyewear in <span>Real-Time</span>
              </h1>

              <p className="tk-ey02-hero__desc">
                A powerful 3D Eyewear Configurator with virtual try-on, style customization and realistic visualization.
              </p>

              <div className="tk-ey02-hero__cta-row">
                <button
                  type="button"
                  className="tk-ey02-btn-primary"
                  onClick={handleLaunchDemo}
                  data-testid="eyewear-hero-launch-btn"
                >
                  <span>Launch Configurator</span>
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </button>

                <button
                  type="button"
                  className="tk-ey02-btn-secondary"
                  onClick={() => scrollToSection('solutions')}
                >
                  Explore Features
                </button>
              </div>

              <div className="tk-ey02-indicators" aria-label="Eyewear highlights">
                <span className="tk-ey02-indicator">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M2 12c0-1.1.9-2 2-2h3.5c1.1 0 2 .9 2 2v1a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-1Z" />
                    <path d="M14.5 12c0-1.1.9-2 2-2H20c1.1 0 2 .9 2 2v1a3 3 0 0 1-3 3h-1.5a3 3 0 0 1-3-3v-1Z" />
                    <path d="M9.5 12h5" />
                  </svg>
                  Virtual Try-On
                </span>
                <span className="tk-ey02-indicator">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
                    <path d="m4.3 7.7 7.7 4.4 7.7-4.4M12 21v-8.9" />
                  </svg>
                  Realistic 3D
                </span>
                <span className="tk-ey02-indicator">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" />
                  </svg>
                  Custom Styles
                </span>
              </div>
            </div>

            <div
              className="tk-ey02-visual"
              role="button"
              tabIndex={0}
              title="Click to launch Eyewear Virtual Try-On"
              onClick={handleLaunchDemo}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleLaunchDemo();
                }
              }}
            >
              <div className="tk-ey02-scene">
                <img
                  src="/images/eyewear-hero-model.jpg"
                  alt="Female model wearing black sunglasses with orange reflective lenses framed by a glowing orange neon halo and illuminated circular platform"
                  className="tk-ey02-hero-img"
                  loading="eager"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Category Bar */}
      <section className="tk-ey03-categories" id="categories" aria-label="Eyewear capabilities">
        <div className="tk-ey02-container">
          <div className="tk-ey03-categories__bar">
            <div className="tk-ey03-categories__intro">
              <h2 className="tk-ey03-categories__title">
                One Platform,
                <br />
                Multiple Possibilities
              </h2>
              <span className="tk-ey03-categories__divider" aria-hidden="true" />
            </div>

            <div className="tk-ey03-categories__tabs" role="tablist" aria-label="Eyewear features">
              {EYEWEAR_CATEGORIES.map((category) => {
                const isActive = activeCategory === category.id;
                return (
                  <button
                    key={category.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`tk-ey03-tab ${isActive ? 'is-active' : ''}`}
                    onClick={() => setActiveCategory(category.id)}
                  >
                    <span className="tk-ey03-tab__icon">{category.icon}</span>
                    <span className="tk-ey03-tab__label">{category.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Showcase + Capabilities */}
      <section className="tk-ey04-showcase-section" id="solutions" aria-labelledby="eyewear-capabilities-heading">
        <div className="tk-ey02-container">
          <div className="tk-ey04-capabilities-row">
            <div className="tk-ey04-showcase-stage">
              <div className="tk-ey04-showcase-floor-glow" aria-hidden="true" />
              <div className="tk-ey04-showcase-grid">
                {EYEWEAR_SHOWCASE_CARDS.map((card, index) => (
                  <article
                    key={card.id}
                    className={`tk-ey04-showcase-card tk-ey04-showcase-card--${card.tone} tk-ey04-showcase-card--${index + 1}`}
                    role="button"
                    tabIndex={0}
                    onClick={handleLaunchDemo}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleLaunchDemo();
                      }
                    }}
                    data-testid={`eyewear-showcase-${card.id}`}
                  >
                    <img
                      src={card.imageSrc}
                      alt={card.imageAlt}
                      className="tk-ey04-showcase-card__image"
                      loading="eager"
                    />
                    <div className="tk-ey04-showcase-card__caption">
                      <h3>{card.title}</h3>
                    </div>
                  </article>
                ))}
              </div>
            </div>

            <div className="tk-ey04-capabilities">
              <span className="tk-ey04-eyebrow">VIEWER CAPABILITIES</span>
              <h2 className="tk-ey04-heading" id="eyewear-capabilities-heading">
                From Model to
                <br />
                <span>Realistic Visualization</span>
              </h2>
              <p className="tk-ey04-description">
                Explore eyewear models with detailed materials, realistic lighting and full interactive control.
              </p>

              <div className="tk-ey04-feature-bar" role="group" aria-label="Viewer capabilities">
                <div className="tk-ey04-feature">
                  <span className="tk-ey04-feature__icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
                      <path d="m4.3 7.7 7.7 4.4 7.7-4.4M12 21v-8.9" />
                    </svg>
                  </span>
                  <h3 className="tk-ey04-feature__label">
                    Model
                    <br />
                    Viewing
                  </h3>
                </div>
                <span className="tk-ey04-feature-separator" aria-hidden="true" />
                <div className="tk-ey04-feature">
                  <span className="tk-ey04-feature__icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m12 3 9 5-9 5-9-5 9-5Z" />
                      <path d="m3 12 9 5 9-5M3 16l9 5 9-5" />
                    </svg>
                  </span>
                  <h3 className="tk-ey04-feature__label">
                    Material
                    <br />
                    Preview
                  </h3>
                </div>
                <span className="tk-ey04-feature-separator" aria-hidden="true" />
                <div className="tk-ey04-feature">
                  <span className="tk-ey04-feature__icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="4" />
                      <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
                    </svg>
                  </span>
                  <h3 className="tk-ey04-feature__label">
                    Lighting
                    <br />
                    &amp; Environment
                  </h3>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Real-Time 3D Studio */}
      <section className="tk-ey05-studio-section" id="experience" aria-labelledby="eyewear-studio-heading">
        <div className="tk-ey02-container">
          <div className="tk-ey05-studio-row">
            <div
              className="tk-ey05-laptop-stage"
              role="button"
              tabIndex={0}
              title="Click to launch Eyewear Configurator"
              onClick={handleLaunchDemo}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleLaunchDemo();
                }
              }}
              data-testid="eyewear-studio-preview"
            >
              <div className="tk-ey05-laptop-visual">
                <img
                  src="/images/eyewear-studio-laptop.jpg"
                  alt="VictorShell Eyewear 3D configurator preview on a laptop showing sunglasses customization with frame, lens color, and material controls"
                  className="tk-ey05-laptop-img"
                  loading="eager"
                />
              </div>
            </div>

            <div className="tk-ey05-studio-content">
              <span className="tk-ey05-studio-eyebrow">REAL-TIME 3D STUDIO</span>
              <h2 className="tk-ey05-studio-title" id="eyewear-studio-heading">
                Inspect with <span>Confidence</span>
              </h2>
              <p className="tk-ey05-studio-description">
                Evaluate frames, lenses, materials, surface quality, and exact measurements in real-time.
              </p>

              <button
                type="button"
                className="tk-ey05-studio-cta"
                onClick={handleLaunchDemo}
                data-testid="eyewear-studio-launch"
              >
                <span>Launch 3D Studio</span>
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 6. CTA Banner */}
      <section className="tk-ey06-cta-section" id="cta" aria-labelledby="eyewear-cta-heading" data-testid="eyewear-cta-section">
        <div className="tk-ey02-container">
          <div className="tk-ey06-cta-card">
            <div className="tk-ey06-cta-content">
              <h2 className="tk-ey06-cta-title" id="eyewear-cta-heading">
                Bring Your <span>Eyewear</span> Ideas to Life
              </h2>
              <p className="tk-ey06-cta-description">
                Customize, visualize and experience your eyewear in 3D with real-time try-on.
              </p>
              <button
                type="button"
                className="tk-ey06-cta-button"
                onClick={handleLaunchDemo}
                data-testid="eyewear-final-cta-launch"
              >
                <span>Launch Configurator</span>
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </button>
            </div>

            <div className="tk-ey06-cta-artwork" aria-hidden="true">
              <img
                src="/images/sportswear-cta-wave.jpg"
                alt=""
                className="tk-ey06-cta-wave"
                loading="lazy"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 7. VictorShell Brand Footer */}
      <VictorShellBrandFooter
        id="footer"
        ariaLabel="Site Footer"
        footerTestId="eyewear-footer"
        logoLinkTestId="eyewear-footer-logo-link"
        logoTestId="eyewear-footer-logo"
        copyrightTestId="eyewear-footer-copyright"
        socialTestIdPrefix="eyewear-footer-social"
      />
    </div>
  );
};

export default EyewearLandingPage;
