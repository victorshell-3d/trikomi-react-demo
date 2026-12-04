import React, { useState } from 'react';
import { VictorShellLogo } from './VictorShellLogo';
import { VictorShellBrandFooter } from './VictorShellBrandFooter';

export interface FaceMocapLandingPageProps {
  /** Callback to launch the actual Face Mocap 3D demo. */
  onExploreDemo: () => void;
  /** Destination route for the demo. Defaults to '/apps/face-mocap/index.html#demo'. */
  exploreDemoHref?: string;
  /** Active theme accent. Preserved for API compatibility. */
  theme?: 'violet' | 'indigo' | 'orchid';
  /** Additional CSS class names. */
  className?: string;
}

const MOCAP_CATEGORIES = [
  {
    id: 'face-tracking',
    label: 'Face Tracking',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M4 16v2a2 2 0 0 0 2 2h2M16 20h2a2 2 0 0 0 2-2v-2" />
        <circle cx="9.5" cy="10.5" r="0.8" fill="currentColor" />
        <circle cx="14.5" cy="10.5" r="0.8" fill="currentColor" />
        <path d="M9.5 15a4 4 0 0 0 5 0" />
      </svg>
    )
  },
  {
    id: 'expression-capture',
    label: 'Expression Capture',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M9 10h.01M15 10h.01M8.5 14.5a4.5 4.5 0 0 0 7 0" />
      </svg>
    )
  },
  {
    id: 'live-preview',
    label: 'Live Preview',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <polygon points="10 8.5 16 12 10 15.5 10 8.5" fill="currentColor" stroke="none" />
      </svg>
    )
  },
  {
    id: 'character-mapping',
    label: 'Character Mapping',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3 3 8l9 5 9-5-9-5Z" />
        <path d="m3 12 9 5 9-5M3 16l9 5 9-5" />
      </svg>
    )
  },
  {
    id: 'data-export',
    label: 'Data Export',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3v12m0 0-4-4m4 4 4-4" />
        <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
      </svg>
    )
  },
  {
    id: 'real-time-sync',
    label: 'Real-Time Sync',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 12a9 9 0 0 0-15.5-6.3L3 8" />
        <path d="M3 3v5h5M3 12a9 9 0 0 0 15.5 6.3L21 16" />
        <path d="M16 16h5v5" />
      </svg>
    )
  }
];

const MOCAP_STUDIO_FEATURES = [
  {
    num: '01',
    title: 'Live Face Tracking',
    description: 'Detect and map facial movements instantly.'
  },
  {
    num: '02',
    title: 'Expression Control',
    description: 'Fine-tune and preview expressions in real-time.'
  },
  {
    num: '03',
    title: 'Seamless Integration',
    description: 'Use with 3D avatars, games and virtual production.'
  }
];

export const FaceMocapLandingPage: React.FC<FaceMocapLandingPageProps> = ({
  onExploreDemo,
  exploreDemoHref = '#demo',
  className = ''
}) => {
  const [activeCategory, setActiveCategory] = useState<string>('face-tracking');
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
    <div className={`tk-mocap-page ${className}`.trim()} data-testid="trikomi-facemocap-landing">
      {/* 1. Floating Dark Header */}
      <header className="tk-fm02-navbar" data-testid="mocap-header">
        <div className="tk-fm02-container tk-fm02-navbar__inner">
          <a href="#overview" className="tk-fm02-brand" aria-label="VictorShell Home">
            <VictorShellLogo variant="navbar" className="tk-fm02-brand__logo" />
          </a>

          <nav className="tk-fm02-nav" aria-label="Primary navigation">
            <a href="#overview" className="tk-fm02-nav__link is-active">
              Face Mocap
            </a>
            <a href="#solutions" className="tk-fm02-nav__link">
              Industries
            </a>
            <a href="#experience" className="tk-fm02-nav__link">
              Resources
            </a>
          </nav>

          <div className="tk-fm02-actions">
            <button
              type="button"
              className="tk-fm02-icon-btn"
              aria-label="Explore Face Mocap capabilities"
              onClick={() => scrollToSection('categories')}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
            </button>

            <button
              type="button"
              className="tk-fm02-cta-pill"
              onClick={handleLaunchDemo}
              data-testid="mocap-nav-launch"
            >
              <span>Launch Mocap</span>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </button>

            <button
              type="button"
              className="tk-fm02-mobile-toggle"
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
          <div className="tk-fm02-mobile-drawer">
            <a href="#overview" onClick={() => setMobileMenuOpen(false)}>
              Face Mocap
            </a>
            <a href="#solutions" onClick={() => setMobileMenuOpen(false)}>
              Industries
            </a>
            <a href="#experience" onClick={() => setMobileMenuOpen(false)}>
              Resources
            </a>
            <button type="button" className="tk-fm02-btn-primary" onClick={handleLaunchDemo}>
              Launch Mocap
            </button>
          </div>
        )}
      </header>

      {/* 2. Hero Section */}
      <section className="tk-fm02-hero" id="overview" data-testid="mocap-hero-section">
        <div className="tk-fm02-container">
          <div className="tk-fm02-hero__grid">
            <div className="tk-fm02-hero__copy">
              <span className="tk-fm02-badge">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M4 16v2a2 2 0 0 0 2 2h2M16 20h2a2 2 0 0 0 2-2v-2" />
                  <circle cx="9.5" cy="10.5" r="0.8" fill="currentColor" />
                  <circle cx="14.5" cy="10.5" r="0.8" fill="currentColor" />
                  <path d="M9.5 15a4 4 0 0 0 5 0" />
                </svg>
                FACE MOCAP
              </span>

              <h1 className="tk-fm02-hero__title">
                Capture, Track &amp; Animate Facial Expressions in <span>Real-Time</span>
              </h1>

              <p className="tk-fm02-hero__desc">
                A powerful Face Mocap solution to capture natural facial movement and bring realistic expressions to your 3D characters.
              </p>

              <div className="tk-fm02-hero__cta-row">
                <button
                  type="button"
                  className="tk-fm02-btn-primary"
                  onClick={handleLaunchDemo}
                  data-testid="mocap-hero-launch-btn"
                >
                  <span>Launch Mocap</span>
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </button>

                <button
                  type="button"
                  className="tk-fm02-btn-secondary"
                  onClick={() => scrollToSection('solutions')}
                >
                  Explore Features
                </button>
              </div>

              <div className="tk-fm02-indicators" aria-label="Face Mocap highlights">
                <span className="tk-fm02-indicator">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="9" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                  Real-Time Tracking
                </span>
                <span className="tk-fm02-indicator">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
                    <path d="m4.3 7.7 7.7 4.4 7.7-4.4M12 21v-8.9" />
                  </svg>
                  High Accuracy
                </span>
                <span className="tk-fm02-indicator">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                  </svg>
                  Live Animation
                </span>
              </div>
            </div>

            <div
              className="tk-fm02-visual"
              role="button"
              tabIndex={0}
              title="Click to launch Face Mocap"
              onClick={handleLaunchDemo}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleLaunchDemo();
                }
              }}
            >
              <div className="tk-fm02-scene">
                <img
                  src="/images/mocap-hero-face.jpg"
                  alt="Split realistic human face and glowing orange 3D facial wireframe inside a neon halo and illuminated platform"
                  className="tk-fm02-hero-img"
                  loading="eager"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Category Bar */}
      <section className="tk-fm03-categories" id="categories" aria-label="Face Mocap capabilities">
        <div className="tk-fm02-container">
          <div className="tk-fm03-categories__bar">
            <div className="tk-fm03-categories__intro">
              <h2 className="tk-fm03-categories__title">
                One Platform,
                <br />
                Multiple Possibilities
              </h2>
              <span className="tk-fm03-categories__divider" aria-hidden="true" />
            </div>

            <div className="tk-fm03-categories__tabs" role="tablist" aria-label="Mocap features">
              {MOCAP_CATEGORIES.map((category) => {
                const isActive = activeCategory === category.id;
                return (
                  <button
                    key={category.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`tk-fm03-tab ${isActive ? 'is-active' : ''}`}
                    onClick={() => setActiveCategory(category.id)}
                  >
                    <span className="tk-fm03-tab__icon">{category.icon}</span>
                    <span className="tk-fm03-tab__label">{category.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Showcase + Mocap Capabilities */}
      <section className="tk-fm04-showcase-section" id="solutions" aria-labelledby="mocap-capabilities-heading">
        <div className="tk-fm02-container">
          <div className="tk-fm04-capabilities-row">
            <div className="tk-fm04-showcase-stage">
              <div className="tk-fm04-showcase-floor-glow" aria-hidden="true" />
              <div
                className="tk-fm04-showcase-banner-wrap"
                role="button"
                tabIndex={0}
                title="Click to launch Face Motion Capture"
                onClick={handleLaunchDemo}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleLaunchDemo();
                  }
                }}
                data-testid="mocap-showcase-banner"
              >
                <img
                  src="/images/facemocap-showcase-panels.jpg"
                  alt="Face Mocap capabilities: Facial Tracking, Expression Capture, Character Animation, and Avatar Integration"
                  className="tk-fm04-showcase-banner-img"
                  loading="eager"
                />
              </div>
            </div>

            <div className="tk-fm04-capabilities">
              <span className="tk-fm04-eyebrow">MOCAP CAPABILITIES</span>
              <h2 className="tk-fm04-heading" id="mocap-capabilities-heading">
                From Real Face to
                <br />
                <span>Animated Character</span>
              </h2>
              <p className="tk-fm04-description">
                Capture real facial movements, map expressions, and drive lifelike animations for your 3D models.
              </p>

              <div className="tk-fm04-feature-bar" role="group" aria-label="Mocap capabilities">
                <div className="tk-fm04-feature">
                  <span className="tk-fm04-feature__icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M4 16v2a2 2 0 0 0 2 2h2M16 20h2a2 2 0 0 0 2-2v-2" />
                      <circle cx="9.5" cy="10.5" r="0.8" fill="currentColor" />
                      <circle cx="14.5" cy="10.5" r="0.8" fill="currentColor" />
                      <path d="M9.5 15a4 4 0 0 0 5 0" />
                    </svg>
                  </span>
                  <h3 className="tk-fm04-feature__label">
                    Face
                    <br />
                    Tracking
                  </h3>
                </div>
                <span className="tk-fm04-feature-separator" aria-hidden="true" />
                <div className="tk-fm04-feature">
                  <span className="tk-fm04-feature__icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m12 3 9 5-9 5-9-5 9-5Z" />
                      <path d="m3 12 9 5 9-5M3 16l9 5 9-5" />
                    </svg>
                  </span>
                  <h3 className="tk-fm04-feature__label">
                    Expression
                    <br />
                    Mapping
                  </h3>
                </div>
                <span className="tk-fm04-feature-separator" aria-hidden="true" />
                <div className="tk-fm04-feature">
                  <span className="tk-fm04-feature__icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="9" />
                      <polygon points="10 8.5 16 12 10 15.5 10 8.5" fill="currentColor" stroke="none" />
                    </svg>
                  </span>
                  <h3 className="tk-fm04-feature__label">
                    Real-Time
                    <br />
                    Animation
                  </h3>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Real-Time Motion Capture Studio */}
      <section className="tk-fm05-studio-section" id="experience" aria-labelledby="mocap-studio-heading">
        <div className="tk-fm02-container">
          <div className="tk-fm05-studio-row">
            <div
              className="tk-fm05-laptop-stage"
              role="button"
              tabIndex={0}
              title="Click to launch Face Mocap Studio"
              onClick={handleLaunchDemo}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleLaunchDemo();
                }
              }}
              data-testid="mocap-studio-preview"
            >
              <div className="tk-fm05-laptop-visual">
                <img
                  src="/images/mocap-studio-laptop.jpg"
                  alt="VictorShell Face Mocap studio preview on a laptop showing live webcam facial tracking, 3D animated character head, and expression sliders"
                  className="tk-fm05-laptop-img"
                  loading="eager"
                />
              </div>
            </div>

            <div className="tk-fm05-studio-content">
              <span className="tk-fm05-studio-eyebrow">REAL-TIME MOTION CAPTURE</span>
              <h2 className="tk-fm05-studio-title" id="mocap-studio-heading">
                Bring Expressions
                <br />
                to Life in <span>Real-Time</span>
              </h2>
              <p className="tk-fm05-studio-description">
                Track, capture and stream facial expressions with high precision and low latency.
              </p>

              <ul className="tk-fm05-benefits" aria-label="Motion capture studio features">
                {MOCAP_STUDIO_FEATURES.map((feat) => (
                  <li key={feat.num} className="tk-fm05-benefit">
                    <span className="tk-fm05-benefit-num">{feat.num} —</span>
                    <span className="tk-fm05-benefit-copy">
                      <strong>{feat.title}</strong>
                      <span>{feat.description}</span>
                    </span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                className="tk-fm05-studio-cta"
                onClick={handleLaunchDemo}
                data-testid="mocap-studio-launch"
              >
                <span>Launch Mocap</span>
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 6. CTA Banner */}
      <section className="tk-fm06-cta-section" id="cta" aria-labelledby="mocap-cta-heading" data-testid="mocap-cta-section">
        <div className="tk-fm02-container">
          <div className="tk-fm06-cta-card">
            <div className="tk-fm06-cta-content">
              <h2 className="tk-fm06-cta-title" id="mocap-cta-heading">
                Create Lifelike Characters
                <br />
                with <span>Face Mocap</span>
              </h2>
              <p className="tk-fm06-cta-description">
                Capture real expressions, animate 3D characters and elevate your digital experiences.
              </p>
              <button
                type="button"
                className="tk-fm06-cta-button"
                onClick={handleLaunchDemo}
                data-testid="mocap-final-cta-launch"
              >
                <span>Launch Mocap</span>
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </button>
            </div>

            <div className="tk-fm06-cta-artwork" aria-hidden="true">
              <img
                src="/images/sportswear-cta-wave.jpg"
                alt=""
                className="tk-fm06-cta-wave"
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
        footerTestId="mocap-footer"
        logoLinkTestId="mocap-footer-logo-link"
        logoTestId="mocap-footer-logo"
        copyrightTestId="mocap-footer-copyright"
        socialTestIdPrefix="mocap-footer-social"
      />
    </div>
  );
};

export default FaceMocapLandingPage;
