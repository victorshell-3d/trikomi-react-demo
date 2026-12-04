import React, { useState } from 'react';
import { VictorShellLogo } from './VictorShellLogo';
import { VictorShellBrandFooter } from './VictorShellBrandFooter';

export interface Product360LandingPageProps {
  /** Callback to launch the interactive 3D studio / 360 product viewer. */
  onExploreDemo: () => void;
  /** Destination route for the demo. Defaults to '#demo'. */
  exploreDemoHref?: string;
  /** Active theme accent. Preserved for API compatibility. */
  theme?: 'violet' | 'indigo' | 'orchid';
  /** Additional CSS class names. */
  className?: string;
}

const PRODUCT360_CATEGORIES = [
  {
    id: '3d-viewer',
    label: '3D Viewer',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
        <path d="m4.3 7.7 7.7 4.4 7.7-4.4M12 21v-8.9" />
      </svg>
    )
  },
  {
    id: '360-viewer',
    label: '360° Viewer',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="8" />
        <path d="M12 2v3m0 14v3M2 12h3m14 0h3" />
      </svg>
    )
  },
  {
    id: 'mocap',
    label: 'Mocap',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="5" r="2" />
        <path d="M12 7v7m-5-4 5 1 5-1m-5 4-3 6m3-6 3 6" />
      </svg>
    )
  },
  {
    id: 'model-viewer',
    label: 'Model Viewer',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m12 3 9 5-9 5-9-5 9-5Z" />
        <path d="m3 12 9 5 9-5M3 16l9 5 9-5" />
      </svg>
    )
  },
  {
    id: 'animation',
    label: 'Animation',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3 3 8l9 5 9-5-9-5Z" />
        <path d="m3 12 9 5 9-5" />
      </svg>
    )
  },
  {
    id: 'motion-capture',
    label: 'Motion Capture',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="m12 8 3 4-3 4-3-4 3-4Z" />
      </svg>
    )
  },
  {
    id: 'export',
    label: 'Export',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5" />
        <path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
      </svg>
    )
  }
];

const PRODUCT360_SHOWCASE_CARDS = [
  {
    id: 'front-angle',
    tone: 'orange' as const,
    imageSrc: '/images/p360-card-left.jpg',
    imageAlt: '360° headphones product angle 1 on luminous orange studio card'
  },
  {
    id: 'rear-angle',
    tone: 'dark' as const,
    imageSrc: '/images/p360-card-center.jpg',
    imageAlt: '360° headphones product angle 2 on dark obsidian studio card'
  },
  {
    id: 'profile-angle',
    tone: 'orange' as const,
    imageSrc: '/images/p360-card-right.jpg',
    imageAlt: '360° headphones product angle 3 on luminous orange studio card'
  }
];

export const Product360LandingPage: React.FC<Product360LandingPageProps> = ({
  onExploreDemo,
  exploreDemoHref = '#demo',
  className = ''
}) => {
  const [activeCategory, setActiveCategory] = useState<string>('360-viewer');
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
    <div className={`tk-p360-page ${className}`.trim()} data-testid="trikomi-product360-landing">
      {/* 1. Floating Dark Header */}
      <header className="tk-p360-navbar" data-testid="p360-header">
        <div className="tk-p360-container tk-p360-navbar__inner">
          <a href="#overview" className="tk-p360-brand" aria-label="VictorShell Home">
            <VictorShellLogo variant="navbar" className="tk-p360-brand__logo" />
          </a>

          <nav className="tk-p360-nav" aria-label="Primary navigation">
            <a href="#overview" className="tk-p360-nav__link is-active">
              3D Studio
            </a>
            <a href="#solutions" className="tk-p360-nav__link">
              Industries
            </a>
            <a href="#experience" className="tk-p360-nav__link">
              Resources
            </a>
          </nav>

          <div className="tk-p360-actions">
            <button
              type="button"
              className="tk-p360-icon-btn"
              aria-label="Explore 360° capabilities"
              onClick={() => scrollToSection('categories')}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
            </button>

            <button
              type="button"
              className="tk-p360-cta-pill"
              onClick={handleLaunchDemo}
              data-testid="p360-nav-launch"
            >
              <span>Launch Studio</span>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </button>

            <button
              type="button"
              className="tk-p360-mobile-toggle"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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
          <div className="tk-p360-mobile-drawer">
            <a href="#overview" onClick={() => setMobileMenuOpen(false)}>
              3D Studio
            </a>
            <a href="#solutions" onClick={() => setMobileMenuOpen(false)}>
              Industries
            </a>
            <a href="#experience" onClick={() => setMobileMenuOpen(false)}>
              Resources
            </a>
            <button type="button" className="tk-p360-btn-primary" onClick={handleLaunchDemo}>
              Launch Studio
            </button>
          </div>
        )}
      </header>

      {/* 2. Hero Section (Single Large Right-Side Visual) */}
      <section className="tk-p360-hero" id="overview" data-testid="p360-hero-section">
        <div className="tk-p360-container">
          <div className="tk-p360-hero__grid">
            <div className="tk-p360-hero__copy">
              <span className="tk-p360-badge">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="8" />
                  <path d="M12 2v3m0 14v3M2 12h3m14 0h3" />
                </svg>
                360° PRODUCT VIEWER
              </span>

              <h1 className="tk-p360-hero__title">
                Interactive <span>360° Product</span>
                <br />
                Viewing <span>Experience</span>
              </h1>

              <p className="tk-p360-hero__desc">
                A powerful 360° viewer to explore, inspect and showcase your products from every angle in high quality.
              </p>

              <div className="tk-p360-hero__cta-row">
                <button
                  type="button"
                  className="tk-p360-btn-primary"
                  onClick={handleLaunchDemo}
                  data-testid="p360-hero-launch-btn"
                >
                  <span>Launch Studio</span>
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </button>

                <button
                  type="button"
                  className="tk-p360-btn-secondary"
                  onClick={() => scrollToSection('solutions')}
                >
                  Explore Capabilities
                </button>
              </div>

              <div className="tk-p360-indicators" aria-label="360 Viewer highlights">
                <span className="tk-p360-indicator">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
                    <path d="M21 3v5h-5" />
                  </svg>
                  360° Rotation
                </span>
                <span className="tk-p360-indicator">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="10.5" cy="10.5" r="6.5" />
                    <path d="m15.5 15.5 5 5M10.5 7.5v6m-3-3h6" />
                  </svg>
                  Zoom &amp; Pan
                </span>
                <span className="tk-p360-indicator">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M18 11V6a2 2 0 0 0-4 0v4M14 10V4a2 2 0 0 0-4 0v6M10 10V5a2 2 0 0 0-4 0v9" />
                    <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2a8 8 0 0 1-6.9-4l-2.6-4.5a2 2 0 0 1 3.4-2L8 14" />
                  </svg>
                  Interactive View
                </span>
              </div>
            </div>

            <div
              className="tk-p360-visual"
              role="button"
              tabIndex={0}
              title="Click to launch 360° Product Viewer"
              onClick={handleLaunchDemo}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleLaunchDemo();
                }
              }}
            >
              <div className="tk-p360-scene">
                <img
                  src="/images/p360-hero-headphones.jpg"
                  alt="Premium black over-ear headphones with warm orange metallic accents"
                  className="tk-p360-hero-img"
                  loading="eager"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Product Category / Navigation Bar */}
      <section className="tk-p360-categories" id="categories" aria-label="3D Studio experiences">
        <div className="tk-p360-container">
          <div className="tk-p360-categories__bar">
            <div className="tk-p360-categories__intro">
              <h2 className="tk-p360-categories__title">
                One Studio,
                <br />
                Multiple 3D Experiences
              </h2>
              <span className="tk-p360-categories__divider" aria-hidden="true" />
            </div>

            <div className="tk-p360-categories__tabs" role="tablist" aria-label="3D experiences">
              {PRODUCT360_CATEGORIES.map((category) => {
                const isActive = activeCategory === category.id;
                return (
                  <button
                    key={category.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`tk-p360-tab ${isActive ? 'is-active' : ''}`}
                    onClick={() => setActiveCategory(category.id)}
                  >
                    <span className="tk-p360-tab__icon">{category.icon}</span>
                    <span className="tk-p360-tab__label">{category.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 4. 360° Product Showcase + Studio Capabilities */}
      <section className="tk-p360-showcase-section" id="solutions" aria-labelledby="p360-capabilities-heading">
        <div className="tk-p360-container">
          <div className="tk-p360-capabilities-row">
            <div className="tk-p360-showcase-stage">
              <div className="tk-p360-showcase-floor-glow" aria-hidden="true" />
              <div className="tk-p360-showcase-grid">
                {PRODUCT360_SHOWCASE_CARDS.map((card, index) => (
                  <article
                    key={card.id}
                    className={`tk-p360-showcase-card tk-p360-showcase-card--${card.tone} tk-p360-showcase-card--${index + 1}`}
                    role="button"
                    tabIndex={0}
                    onClick={handleLaunchDemo}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleLaunchDemo();
                      }
                    }}
                    data-testid={`p360-showcase-${card.id}`}
                  >
                    <img
                      src={card.imageSrc}
                      alt={card.imageAlt}
                      className="tk-p360-showcase-card__image"
                      loading="eager"
                    />
                  </article>
                ))}
              </div>
            </div>

            <div className="tk-p360-capabilities">
              <span className="tk-p360-eyebrow">STUDIO CAPABILITIES</span>
              <h2 className="tk-p360-heading" id="p360-capabilities-heading">
                Explore Products from
                <br />
                <span>Every Angle in 360°</span>
              </h2>
              <p className="tk-p360-description">
                A complete set of 360° tools to view, rotate, zoom and inspect your products with realistic, high-quality visualization.
              </p>

              <div className="tk-p360-feature-bar" role="group" aria-label="Studio capabilities">
                <div className="tk-p360-feature">
                  <span className="tk-p360-feature__icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
                      <path d="m4.3 7.7 7.7 4.4 7.7-4.4M12 21v-8.9" />
                    </svg>
                  </span>
                  <h3 className="tk-p360-feature__label">
                    360°
                    <br />
                    Rotation
                  </h3>
                </div>
                <span className="tk-p360-feature-separator" aria-hidden="true" />
                <div className="tk-p360-feature">
                  <span className="tk-p360-feature__icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="10.5" cy="10.5" r="6.5" />
                      <path d="m15.5 15.5 5 5M10.5 7.5v6m-3-3h6" />
                    </svg>
                  </span>
                  <h3 className="tk-p360-feature__label">
                    Zoom
                    <br />
                    &amp; Pan
                  </h3>
                </div>
                <span className="tk-p360-feature-separator" aria-hidden="true" />
                <div className="tk-p360-feature">
                  <span className="tk-p360-feature__icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M18 11V6a2 2 0 0 0-4 0v4M14 10V4a2 2 0 0 0-4 0v6M10 10V5a2 2 0 0 0-4 0v9" />
                      <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2a8 8 0 0 1-6.9-4l-2.6-4.5a2 2 0 0 1 3.4-2L8 14" />
                    </svg>
                  </span>
                  <h3 className="tk-p360-feature__label">
                    Interactive
                    <br />
                    Product View
                  </h3>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Real-Time 360° Studio Section */}
      <section className="tk-p360-studio-section" id="experience" aria-labelledby="p360-studio-heading">
        <div className="tk-p360-container">
          <div className="tk-p360-studio-row">
            <div
              className="tk-p360-laptop-stage"
              role="button"
              tabIndex={0}
              title="Click to launch 360° Studio"
              onClick={handleLaunchDemo}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleLaunchDemo();
                }
              }}
              data-testid="p360-studio-preview"
            >
              <div className="tk-p360-laptop-visual">
                <img
                  src="/images/p360-studio-laptop.jpg"
                  alt="VictorShell 360° Viewer interface on a laptop showing rotating headphones and angle presets"
                  className="tk-p360-laptop-img"
                  loading="eager"
                />
              </div>
            </div>

            <div className="tk-p360-studio-content">
              <span className="tk-p360-studio-eyebrow">REAL-TIME 360° STUDIO</span>
              <h2 className="tk-p360-studio-title" id="p360-studio-heading">
                Create, View &amp; Showcase
                <br />
                Products <span>in 360°</span>
              </h2>
              <p className="tk-p360-studio-description">
                Build interactive 360° product views for eCommerce, marketing and presentations with ease.
              </p>

              <button
                type="button"
                className="tk-p360-studio-cta"
                onClick={handleLaunchDemo}
                data-testid="p360-studio-launch"
              >
                <span>Launch Studio</span>
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 6. CTA Banner */}
      <section className="tk-p360-cta-section" id="cta" aria-labelledby="p360-cta-heading" data-testid="p360-cta-section">
        <div className="tk-p360-container">
          <div className="tk-p360-cta-card">
            <div className="tk-p360-cta-content">
              <span className="tk-p360-cta-eyebrow">READY TO SHOWCASE YOUR PRODUCTS?</span>
              <h2 className="tk-p360-cta-title" id="p360-cta-heading">
                Bring Your Products to Life with 360° Viewing
              </h2>
              <button
                type="button"
                className="tk-p360-cta-button"
                onClick={handleLaunchDemo}
                data-testid="p360-final-cta-launch"
              >
                <span>Launch Studio</span>
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </button>
            </div>

            <div className="tk-p360-cta-artwork" aria-hidden="true">
              <img
                src="/images/p360-cta-wave.svg"
                alt=""
                className="tk-p360-cta-wave"
                loading="lazy"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 7. VictorShell Brand Footer */}
      <VictorShellBrandFooter
        id="footer"
        ariaLabel="VictorShell footer"
        className="tk-p360-footer"
        containerClassName="tk-p360-container"
        footerTestId="p360-footer"
        logoLinkTestId="p360-footer-logo-link"
        logoTestId="p360-footer-logo"
        copyrightTestId="p360-footer-copyright"
        socialTestIdPrefix="p360-footer-social"
      />
    </div>
  );
};

export default Product360LandingPage;
