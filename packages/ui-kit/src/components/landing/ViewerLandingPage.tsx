import React, { useEffect, useRef, useState } from 'react';
import { VictorShellLogo } from './VictorShellLogo';
import { VictorShellBrandFooter } from './VictorShellBrandFooter';

const VIEWER_CAPABILITY_CATEGORIES = [
  {
    id: 'viewing',
    label: '3D Viewing',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
        <path d="m4.3 7.7 7.7 4.4 7.7-4.4M12 21v-8.9" />
      </svg>
    )
  },
  {
    id: 'upload',
    label: 'Model Upload',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5" />
        <path d="M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" />
      </svg>
    )
  },
  {
    id: 'materials',
    label: 'Materials & Textures',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3 3 8l9 5 9-5-9-5Z" />
        <path d="m3 12 9 5 9-5M3 16l9 5 9-5" />
      </svg>
    )
  },
  {
    id: 'lighting',
    label: 'Lighting & Scene',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
      </svg>
    )
  },
  {
    id: 'zoom-rotate',
    label: 'Zoom & Rotate',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m15.5 15.5 5 5M10.5 7.5v6m-3-3h6" />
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
] as const;

const VIEWER_SHOWCASE_CARDS = [
  {
    id: 'sneaker',
    title: 'Sneaker Visualization',
    description: 'High-detail engineered mesh and foam athletic footwear model.',
    imageSrc: '/images/viewer-card-sneaker.jpg',
    imageAlt: 'Photorealistic grey, charcoal, white, and burnt-orange running sneaker rendered on an orange studio backdrop.',
    accent: 'orange'
  },
  {
    id: 'headphones',
    title: 'Headphone Visualization',
    description: 'Studio headphones with perforated acoustic mesh and anodized sliders.',
    imageSrc: '/images/viewer-card-headphones.jpg',
    imageAlt: 'Photorealistic matte-black wireless studio headphones with copper-orange circular rim illumination on a dark studio floor.',
    accent: 'dark'
  },
  {
    id: 'wheel',
    title: 'Automotive Visualization',
    description: 'Forged split-spoke gloss-black alloy wheel with perforated brake rotor.',
    imageSrc: '/images/viewer-card-wheel.jpg',
    imageAlt: 'Photorealistic forged black split-spoke sports car alloy wheel and tire on a vivid orange studio backdrop.',
    accent: 'orange'
  },
  {
    id: 'furniture',
    title: 'Furniture Visualization',
    description: 'Modern burnt-orange leather and matte-black shell swivel armchair.',
    imageSrc: '/images/viewer-card-chair.jpg',
    imageAlt: 'Photorealistic modern burnt-orange leather swivel armchair with matte-black outer shell on a dark studio floor.',
    accent: 'dark'
  }
] as const;

type ViewerCapabilityCategoryId = typeof VIEWER_CAPABILITY_CATEGORIES[number]['id'];

export interface ViewerLandingPageProps {
  /** Callback to launch the actual 3D Viewer application. */
  onExploreDemo: () => void;
  /** Destination route for the demo. Defaults to '#demo'. */
  exploreDemoHref?: string;
  /** Active theme accent. Defaults to 'violet'. */
  theme?: 'violet' | 'indigo' | 'orchid';
  /** Additional CSS class names. */
  className?: string;
}

/**
 * ViewerLandingPage
 *
 * VictorShell 3D Viewer landing page.
 * Matches the Neon Orange & Obsidian 3D Viewer studio reference design cleanly.
 */

export const ViewerLandingPage: React.FC<ViewerLandingPageProps> = ({
  onExploreDemo,
  exploreDemoHref = '#demo',
  theme = 'violet',
  className = ''
}) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeCapability, setActiveCapability] = useState<ViewerCapabilityCategoryId>('viewing');
  const mobileToggleRef = useRef<HTMLButtonElement>(null);
  const mobileDrawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleScroll = () => {
      if (typeof window !== 'undefined') {
        setIsScrolled(window.scrollY > 20);
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const getFocusableElements = () => Array.from(
      mobileDrawerRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
      ) ?? []
    );
    getFocusableElements()[0]?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
        mobileToggleRef.current?.focus();
        return;
      }

      if (event.key !== 'Tab') return;

      const focusableElements = getFocusableElements();
      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      if (!firstElement || !lastElement) return;

      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      mobileToggleRef.current?.focus();
    };
  }, [mobileMenuOpen]);

  const handleLaunchDemo = (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    if (onExploreDemo) {
      onExploreDemo();
    } else if (typeof window !== 'undefined') {
      window.location.hash = exploreDemoHref;
    }
  };

  const handleScrollTo = (id: string, e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    if (typeof document !== 'undefined') {
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  return (
    <div
      className={`tk-viewer-page ${className}`}
      data-theme="dark"
      data-accent={theme}
      data-testid="trikomi-viewer-landing"
    >
      {/* Dynamic Ambient Background Glow Orbs */}
      <div className="tk-viewer-ambient" aria-hidden="true">
        <div className="tk-ambient-orb-1" />
        <div className="tk-ambient-orb-2" />
        <div className="tk-ambient-orb-3" />
        <div className="tk-ambient-orb-4" />
      </div>

      {/* ----------------------------------------------------------------------
          1. Header / Navbar
          ---------------------------------------------------------------------- */}
      <header
        className={`tk-vp02-navbar ${isScrolled ? 'is-scrolled' : ''}`}
        data-testid="viewer-header"
      >
        <div className="tk-vp02-container">
          <div className="tk-vp02-navbar__inner">
            {/* Brand Logo */}
            <a
              href="#hero"
              className="tk-vp02-brand"
              onClick={(e) => {
                  handleScrollTo('hero', e);
              }}
              aria-label="VictorShell home"
              data-testid="viewer-header-logo-link"
            >
              <VictorShellLogo variant="navbar" className="tk-vp02-brand__logo" />
            </a>

            <nav className="tk-vp02-nav" aria-label="Main navigation">
              <ul className="tk-vp02-nav__links">
                  <li>
                    <a
                      href="#hero"
                      className="tk-vp02-nav__link is-active"
                      aria-current="page"
                      onClick={(e) => handleScrollTo('hero', e)}
                    >
                      3D Viewer
                    </a>
                  </li>
                  <li>
                    <a
                      href="#solutions"
                      className="tk-vp02-nav__link"
                      onClick={(e) => handleScrollTo('solutions', e)}
                    >
                      Industries
                    </a>
                  </li>
                  <li>
                    <a
                      href="#stats"
                      className="tk-vp02-nav__link"
                      onClick={(e) => handleScrollTo('stats', e)}
                    >
                      Resources
                    </a>
                  </li>
              </ul>
            </nav>

            <div className="tk-vp02-nav-actions">
              <span
                  className="tk-vp02-search"
                  role="img"
                  aria-label="Search is unavailable"
                  title="Search is not available on this page"
              >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="11" cy="11" r="7" />
                    <line x1="20" y1="20" x2="16" y2="16" />
                  </svg>
              </span>
              <button
                type="button"
                  className="tk-vp02-launch"
                onClick={handleLaunchDemo}
                  data-testid="viewer-navbar-launch-btn"
              >
                  <span>Launch Viewer</span>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </button>
              <button
                type="button"
                  ref={mobileToggleRef}
                  className="tk-vp02-mobile-toggle"
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileMenuOpen}
                  aria-controls="viewer-mobile-drawer"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                  data-testid="viewer-mobile-nav-toggle"
              >
                {mobileMenuOpen ? (
                  <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="3" y1="12" x2="21" y2="12" />
                    <line x1="3" y1="6" x2="21" y2="6" />
                    <line x1="3" y1="18" x2="21" y2="18" />
                  </svg>
                )}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Drawer Navigation Panel */}
      {mobileMenuOpen && (
        <div
          id="viewer-mobile-drawer"
          ref={mobileDrawerRef}
          className="tk-vp02-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Viewer navigation"
          data-testid="viewer-mobile-drawer"
        >
          <div
            className="tk-vp02-drawer__backdrop"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="tk-vp02-drawer__panel">
            <div className="tk-vp02-drawer__header">
              <VictorShellLogo variant="mobile" className="tk-vp02-drawer__logo" />
              <button
                type="button"
                className="tk-vp02-drawer__close"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
              >
                <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <nav className="tk-vp02-drawer__nav" aria-label="Mobile navigation links">
              <a
                href="#hero"
                className="tk-vp02-drawer__link is-active"
                onClick={(e) => {
                  setMobileMenuOpen(false);
                  handleScrollTo('hero', e);
                }}
              >
                3D Viewer
              </a>
              <a
                href="#solutions"
                className="tk-vp02-drawer__link"
                onClick={(e) => {
                  setMobileMenuOpen(false);
                  handleScrollTo('solutions', e);
                }}
              >
                Industries
              </a>
              <a
                href="#stats"
                className="tk-vp02-drawer__link"
                onClick={(e) => {
                  setMobileMenuOpen(false);
                  handleScrollTo('stats', e);
                }}
              >
                Resources
              </a>
            </nav>

            <div className="tk-vp02-drawer__footer">
              <button
                type="button"
                className="tk-vp02-launch tk-vp02-launch--full"
                onClick={(e) => {
                  setMobileMenuOpen(false);
                  handleLaunchDemo(e);
                }}
                data-testid="viewer-drawer-launch-btn"
              >
                <span>Launch Viewer</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------------------------
          2. Hero Section — Viewer Overview
          ---------------------------------------------------------------------- */}
      <section className="tk-vp02-hero" id="hero" data-testid="viewer-hero-section">
        <div className="tk-vp02-container">
          <div className="tk-vp02-hero__grid">
            <div className="tk-vp02-hero__content">
              <div className="tk-vp02-eyebrow">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 2 3.5 6.8v10.4L12 22l8.5-4.8V6.8L12 2Z" />
                  <path d="m3.8 7 8.2 4.7L20.2 7M12 21.5V12" />
                </svg>
                <span>INTERACTIVE 3D VIEWER</span>
              </div>

              <h1 className="tk-vp02-hero__title">
                Visualize, Inspect &amp;
                <br />
                Interact with Your
                <br />
                3D Models in <span className="tk-vp02-highlight">Real-Time</span>
              </h1>

              <p className="tk-vp02-hero__description">
                A powerful 3D Viewer to load, explore and showcase 3D models with realistic rendering, materials and lighting.
              </p>

              <div className="tk-vp02-hero__actions">
                <button
                  type="button"
                  className="tk-vp02-button tk-vp02-button--primary"
                  onClick={handleLaunchDemo}
                  data-testid="viewer-hero-launch-btn"
                >
                  <span>Launch Viewer</span>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <line x1="5" y1="12" x2="19" y2="12" />
                    <polyline points="12 5 19 12 12 19" />
                  </svg>
                </button>

                <a
                  href="#solutions"
                  className="tk-vp02-button tk-vp02-button--secondary"
                  onClick={(e) => handleScrollTo('solutions', e)}
                  data-testid="viewer-hero-features-link"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
                    <path d="m12 3 9 5-9 5-9-5 9-5Z" />
                    <path d="m3 12 9 5 9-5M3 16l9 5 9-5" />
                  </svg>
                  <span>Explore Features</span>
                </a>
              </div>

              <ul className="tk-vp02-indicators" aria-label="Viewer highlights">
                <li>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 2 3.5 6.8v10.4L12 22l8.5-4.8V6.8L12 2Z" />
                    <path d="m3.8 7 8.2 4.7L20.2 7M12 21.5V12" />
                  </svg>
                  <span>Real-Time 3D</span>
                </li>
                <li>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />
                    <path d="m19 16 .9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9L19 16Z" />
                  </svg>
                  <span>High-Quality Render</span>
                </li>
                <li>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 12a8 8 0 0 1 13.7-5.7L20 8" />
                    <path d="M20 4v4h-4M20 12a8 8 0 0 1-13.7 5.7L4 16" />
                    <path d="M4 20v-4h4" />
                  </svg>
                  <span>Interactive Control</span>
                </li>
              </ul>
            </div>

            <div
              className="tk-vp02-visual"
              data-testid="viewer-hero-visual"
              onClick={handleLaunchDemo}
              role="button"
              tabIndex={0}
              title="Click to launch 3D Viewer"
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleLaunchDemo();
                }
              }}
            >
              <div className="tk-vp02-scene">
                <img
                  src="/images/viewer-hero-sneaker.jpg"
                  alt="3D Viewer interactive visualization showing a grey and burnt-orange sneaker hovering over a glowing neon-orange circular platform with Material, Lighting, and Environment settings"
                  className="tk-vp02-reference-preview"
                  fetchPriority="high"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------------------------
          3. Viewer Capability Categories
          ---------------------------------------------------------------------- */}
      <section className="tk-vp03-categories" aria-label="Viewer capabilities">
        <div className="tk-vp02-container">
          <div className="tk-vp03-categories__bar">
            <h2 className="tk-vp03-categories__title">
              One Viewer,
              <br />
              Multiple Capabilities
            </h2>
            <div className="tk-vp03-categories__divider" aria-hidden="true" />
            <div className="tk-vp03-categories__list" role="group" aria-label="Select a viewer capability">
              {VIEWER_CAPABILITY_CATEGORIES.map((category) => {
                const isActive = activeCapability === category.id;
                return (
                  <button
                    key={category.id}
                    type="button"
                    className={`tk-vp03-category ${isActive ? 'is-active' : ''}`}
                    aria-pressed={isActive}
                    onClick={() => setActiveCapability(category.id)}
                    data-testid={`viewer-capability-${category.id}`}
                  >
                    <span className="tk-vp03-category__icon">{category.icon}</span>
                    <span className="tk-vp03-category__label">{category.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------------------------
          4. Product Showcase and Viewer Capabilities
          ---------------------------------------------------------------------- */}
      <section className="tk-vp04-showcase-section" id="solutions">
        <div className="tk-vp02-container">
          <div className="tk-vp04-capabilities-row">
            <div className="tk-vp04-showcase-stage" aria-label="3D product showcase">
              <span className="tk-vp04-showcase-floor-glow" aria-hidden="true" />
              <div className="tk-vp04-showcase-grid">
                {VIEWER_SHOWCASE_CARDS.map((card, index) => (
                  <article
                    key={card.id}
                    className={`tk-vp04-showcase-card tk-vp04-showcase-card--${card.accent} tk-vp04-showcase-card--${index + 1}`}
                    aria-label={`${card.title}. ${card.description}`}
                    title={card.title}
                    role="button"
                    tabIndex={0}
                    onClick={handleLaunchDemo}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleLaunchDemo();
                      }
                    }}
                    data-testid={`viewer-showcase-${card.id}`}
                  >
                    <div className="tk-vp04-showcase-card__media">
                      <img
                        src={card.imageSrc}
                        alt={card.imageAlt}
                        className={`tk-vp04-showcase-card__image tk-vp04-showcase-card__image--${card.id}`}
                        loading="eager"
                      />
                    </div>
                  </article>
                ))}
              </div>
            </div>

            <div className="tk-vp04-capabilities">
              <span className="tk-vp04-eyebrow">VIEWER CAPABILITIES</span>
              <h2 className="tk-vp04-heading">
                From Model to
                <br />
                <span>Realistic Visualization</span>
              </h2>
              <p className="tk-vp04-description">
                Explore 3D models with detailed materials, realistic lighting and full interactive control.
              </p>

              <div className="tk-vp04-feature-bar" role="group" aria-label="Viewer capabilities">
                <div className="tk-vp04-feature">
                  <span className="tk-vp04-feature__icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
                      <path d="m4.3 7.7 7.7 4.4 7.7-4.4M12 21v-8.9" />
                    </svg>
                  </span>
                  <h3 className="tk-vp04-feature__label">
                    Model
                    <br />
                    Viewing
                  </h3>
                </div>
                <span className="tk-vp04-feature-separator" aria-hidden="true" />
                <div className="tk-vp04-feature">
                  <span className="tk-vp04-feature__icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m12 3 9 5-9 5-9-5 9-5Z" />
                      <path d="m3 12 9 5 9-5M3 16l9 5 9-5" />
                    </svg>
                  </span>
                  <h3 className="tk-vp04-feature__label">
                    Material
                    <br />
                    Preview
                  </h3>
                </div>
                <span className="tk-vp04-feature-separator" aria-hidden="true" />
                <div className="tk-vp04-feature">
                  <span className="tk-vp04-feature__icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="4" />
                      <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
                    </svg>
                  </span>
                  <h3 className="tk-vp04-feature__label">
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

      {/* ----------------------------------------------------------------------
          5. Real-Time 3D Viewer Studio
          ---------------------------------------------------------------------- */}
      <section className="tk-vp05-studio-section" id="experience">
        <div className="tk-vp02-container">
          <div className="tk-vp05-studio-row">
            <div
              className="tk-vp05-laptop-stage"
              data-testid="viewer-studio-preview"
              onClick={handleLaunchDemo}
              role="button"
              tabIndex={0}
              title="Click to launch 3D Viewer"
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleLaunchDemo();
                }
              }}
            >
              <div className="tk-vp05-laptop-visual">
                <img
                  src="/images/viewer-studio-laptop.jpg"
                  alt="VictorShell 3D Viewer studio laptop preview featuring an athletic sneaker on an illuminated orange circular pedestal with material spheres, lighting slider, and environment controls"
                  className="tk-vp05-laptop-img"
                  loading="eager"
                />
              </div>
            </div>

            <div className="tk-vp05-studio-content">
              <span className="tk-vp05-studio-eyebrow">REAL-TIME 3D STUDIO</span>
              <h2 className="tk-vp05-studio-title">
                Inspect with <span>Confidence</span>
              </h2>
              <p className="tk-vp05-studio-description">
                Evaluate lighting, materials, surface quality, and exact measurements in real-time.
              </p>

              <button
                type="button"
                className="tk-vp05-studio-cta"
                onClick={handleLaunchDemo}
                data-testid="viewer-studio-launch"
              >
                <span>Launch 3D Studio</span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------------------------
          6. Final CTA Banner
          ---------------------------------------------------------------------- */}
      <section
        className="tk-vp06-cta-section"
        id="cta"
        aria-labelledby="viewer-final-cta-heading"
        data-testid="viewer-cta-section"
      >
        <div className="tk-vp02-container">
          <div className="tk-vp06-cta-card">
            <div className="tk-vp06-cta-content">
              <span className="tk-vp06-cta-eyebrow">
                READY TO VISUALIZE YOUR 3D MODELS?
              </span>
              <h2 id="viewer-final-cta-heading" className="tk-vp06-cta-title">
                Bring Your 3D Ideas to Life
              </h2>
              <button
                type="button"
                className="tk-vp06-cta-button"
                onClick={handleLaunchDemo}
                data-testid="viewer-final-cta-launch"
              >
                <span>Launch Viewer</span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </button>
            </div>
            <div className="tk-vp06-cta-artwork" aria-hidden="true">
              <img
                src="/images/sportswear-cta-wave.jpg"
                alt=""
                className="tk-vp06-cta-wave"
                loading="lazy"
                decoding="async"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------------------------
          8. VictorShell Official Brand Footer
          ---------------------------------------------------------------------- */}
      <VictorShellBrandFooter
        id="footer"
        ariaLabel="Site Footer"
        footerTestId="viewer-footer"
        logoLinkTestId="viewer-footer-logo-link"
        logoTestId="viewer-footer-logo"
        copyrightTestId="viewer-footer-copyright"
        socialTestIdPrefix="viewer-footer-social"
      />
    </div>
  );
};

export default ViewerLandingPage;
