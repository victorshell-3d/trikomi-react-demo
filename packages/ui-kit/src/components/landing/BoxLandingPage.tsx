import React, { useState, useEffect } from 'react';
import { VictorShellLogo } from './VictorShellLogo';
import { VictorShellBrandFooter } from './VictorShellBrandFooter';

export interface BoxLandingPageProps {
  /** Callback to launch the actual Box Configurator 3D demo. */
  onExploreDemo: () => void;
  /** Destination route for the demo. Defaults to '#demo'. */
  exploreDemoHref?: string;
  /** Active theme key preserved for backward compatibility with existing callers. */
  theme?: 'violet' | 'indigo' | 'orchid';
  /** Additional CSS class names. */
  className?: string;
}

interface BoxCategoryItem {
  id: string;
  name: string;
  icon: React.ReactNode;
}

const BOX_CATEGORIES: BoxCategoryItem[] = [
  {
    id: 'box-packaging',
    name: 'Box Packaging',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
        <path d="m3.3 7 8.7 5 8.7-5" />
        <path d="M12 22V12" />
        <path d="m7.5 4.27 9 5.15" />
      </svg>
    )
  },
  {
    id: 'folding-carton',
    name: 'Folding Carton',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 9l8-4 8 4v10l-8 4-8-4V9z" />
        <path d="M4 9l8 4 8-4" />
        <path d="M12 13v10" />
        <path d="M7.5 4.2 12 2l4.5 2.2" />
      </svg>
    )
  },
  {
    id: 'rigid-box',
    name: 'Rigid Box',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3z" />
        <path d="M4 10.5 12 15l8-4.5" />
        <path d="M12 15v6" />
      </svg>
    )
  },
  {
    id: 'mailer-box',
    name: 'Mailer Box',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 10l9-5 9 5v6l-9 5-9-5v-6z" />
        <path d="M3 10l9 4.5L21 10" />
        <path d="M7 16.5v-2.8l4 2" />
      </svg>
    )
  },
  {
    id: 'subscription-box',
    name: 'Subscription Box',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 8.5 12 3.5 3 8.5v7L12 20.5l9-5v-7z" />
        <path d="M3 8.5 12 13l9-4.5" />
        <circle cx="12" cy="8.5" r="2.1" />
      </svg>
    )
  },
  {
    id: 'custom-packaging',
    name: 'Custom Packaging',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="12 3 3 7.5 12 12 21 7.5 12 3" />
        <polyline points="3 12 12 16.5 21 12" />
        <polyline points="3 16.5 12 21 21 16.5" />
      </svg>
    )
  }
];

interface BoxShowcaseCard {
  id: string;
  title: string;
  variantClass: string;
  ariaLabel: string;
  imageSrc: string;
  imageAlt: string;
}

interface BoxCapabilityFeature {
  id: string;
  labelLines: [string, string];
  icon: React.ReactNode;
}

const BOX_SHOWCASE_CARDS: BoxShowcaseCard[] = [
  {
    id: 'mailer-box',
    title: 'Mailer Box',
    variantClass: 'tk-bx-showcase-card--1 tk-bx-showcase-card--orange',
    ariaLabel: 'Mailer Box — Open in 3D Studio',
    imageSrc: '/images/box-hero-showcase.png',
    imageAlt: 'Open premium black mailer box with a soft ivory insert'
  },
  {
    id: 'folding-carton',
    title: 'Folding Carton',
    variantClass: 'tk-bx-showcase-card--2 tk-bx-showcase-card--dark',
    ariaLabel: 'Folding Carton — Open in 3D Studio',
    imageSrc: '/images/box-card-carton.jpg',
    imageAlt: 'Ivory folding carton with botanical print'
  },
  {
    id: 'premium-printed-box',
    title: 'Premium Printed Box',
    variantClass: 'tk-bx-showcase-card--3 tk-bx-showcase-card--orange',
    ariaLabel: 'Premium Printed Box — Open in 3D Studio',
    imageSrc: '/images/box-card-printed.jpg',
    imageAlt: 'Matte black premium carton with vivid orange accents'
  },
  {
    id: 'rigid-drawer-box',
    title: 'Rigid Drawer Box',
    variantClass: 'tk-bx-showcase-card--4 tk-bx-showcase-card--dark',
    ariaLabel: 'Rigid Drawer Box — Open in 3D Studio',
    imageSrc: '/images/box-card-drawer.jpg',
    imageAlt: 'Black rigid drawer box with a contrasting orange tray'
  }
];

const BOX_STUDIO_CAPABILITIES: BoxCapabilityFeature[] = [
  {
    id: 'material-selection',
    labelLines: ['Material', 'Selection'],
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="12 2 2 7 12 12 22 7 12 2" />
        <polyline points="2 17 12 22 22 17" />
        <polyline points="2 12 12 17 22 12" />
      </svg>
    )
  },
  {
    id: 'print-artwork',
    labelLines: ['Print &', 'Artwork'],
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="2.5" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <polyline points="21 15 16 10 5 21" />
      </svg>
    )
  },
  {
    id: 'size-dimensions',
    labelLines: ['Size &', 'Dimensions'],
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
        <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
        <line x1="12" y1="22.08" x2="12" y2="12" />
      </svg>
    )
  }
];

/**
 * BoxLandingPage
 *
 * Dedicated dark obsidian (#08090B) and luminous orange (#FF7900 / #FF9A32)
 * landing page for the VictorShell 3D Box Packaging Configurator.
 * Exact visual match to Neon Box Packaging Studio approved reference.
 */
export const BoxLandingPage: React.FC<BoxLandingPageProps> = ({
  onExploreDemo,
  exploreDemoHref = '#demo',
  theme = 'violet',
  className = ''
}) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string>('box-packaging');

  const handleSelectCategory = (categoryId: string, e: React.MouseEvent<HTMLButtonElement>) => {
    setActiveCategory(categoryId);
    e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  };

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 18);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleLaunchStudio = (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    onExploreDemo();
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
      className={`tk-bx-page ${className}`.trim()}
      data-theme="dark"
      data-accent={theme}
      data-testid="victorshell-box-landing"
    >
      {/* Ambient Dark Architectural Background */}
      <div className="tk-bx-ambient" aria-hidden="true">
        <div className="tk-bx-ambient__top" />
        <div className="tk-bx-ambient__stage" />
        <div className="tk-bx-ambient__left" />
        <div className="tk-bx-ambient__arch" />
      </div>

      {/* ----------------------------------------------------------------------
          1. Header / Floating Transparent Dark Navbar
          ---------------------------------------------------------------------- */}
      <header
        className={`tk-bx-navbar ${isScrolled ? 'is-scrolled' : ''}`}
        data-testid="box-navbar"
      >
        <div className="tk-bx-container">
          <div className="tk-bx-navbar__inner">
            {/* Official VictorShell Logo */}
            <a
              href="#/"
              className="tk-bx-brand"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              title="VictorShell"
              aria-label="VictorShell"
              data-testid="box-header-logo-link"
            >
              <VictorShellLogo
                variant="navbar"
                className="tk-bx-brand__logo"
                data-testid="box-header-logo"
              />
            </a>

            {/* Center Navigation Links */}
            <nav className="tk-bx-nav" aria-label="Main Navigation">
              <ul className="tk-bx-nav-links">
                <li className="tk-bx-nav-item">
                  <a
                    href={exploreDemoHref}
                    onClick={handleLaunchStudio}
                    className="tk-bx-nav-link"
                    data-testid="box-nav-studio"
                  >
                    3D Studio
                  </a>
                </li>
                <li className="tk-bx-nav-item">
                  <a
                    href="#industries"
                    onClick={(e) => handleScrollTo('industries', e)}
                    className="tk-bx-nav-link"
                    data-testid="box-nav-industries"
                  >
                    Industries
                  </a>
                </li>
                <li className="tk-bx-nav-item">
                  <a
                    href="#resources"
                    onClick={(e) => handleScrollTo('resources', e)}
                    className="tk-bx-nav-link"
                    data-testid="box-nav-resources"
                  >
                    Resources
                  </a>
                </li>
              </ul>
            </nav>

            {/* Right Actions: Search Icon, Launch Studio CTA & Mobile Drawer Toggle */}
            <div className="tk-bx-nav-actions">
              <button
                type="button"
                className="tk-bx-search-btn"
                aria-label="Explore packaging studio capabilities"
                title="Explore packaging studio capabilities"
                onClick={(e) => handleScrollTo('capabilities', e)}
                data-testid="box-navbar-search-btn"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </button>

              <button
                type="button"
                className="tk-bx-btn-launch"
                onClick={handleLaunchStudio}
                data-testid="box-navbar-launch-btn"
              >
                <span>Launch Studio</span>
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </button>

              <button
                type="button"
                className="tk-bx-mobile-toggle"
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileMenuOpen}
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                data-testid="box-navbar-mobile-toggle"
              >
                {mobileMenuOpen ? (
                  <svg
                    viewBox="0 0 24 24"
                    width="22"
                    height="22"
                    stroke="currentColor"
                    strokeWidth="2"
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                ) : (
                  <svg
                    viewBox="0 0 24 24"
                    width="22"
                    height="22"
                    stroke="currentColor"
                    strokeWidth="2"
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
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

      {/* Responsive Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="tk-bx-mobile-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
          data-testid="box-mobile-drawer"
        >
          <div
            className="tk-bx-mobile-drawer__backdrop"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="tk-bx-mobile-drawer__panel">
            <div className="tk-bx-mobile-drawer__header">
              <div className="tk-bx-brand">
                <VictorShellLogo
                  variant="mobile"
                  className="tk-bx-brand__logo"
                  data-testid="box-drawer-logo"
                />
              </div>
              <button
                type="button"
                className="tk-bx-mobile-drawer__close"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
              >
                <svg
                  viewBox="0 0 24 24"
                  width="20"
                  height="20"
                  stroke="currentColor"
                  strokeWidth="2"
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <nav className="tk-bx-mobile-drawer__nav" aria-label="Mobile Navigation Links">
              <a
                href={exploreDemoHref}
                className="tk-bx-mobile-drawer__link"
                onClick={(e) => {
                  setMobileMenuOpen(false);
                  handleLaunchStudio(e);
                }}
              >
                3D Studio
              </a>
              <a
                href="#industries"
                className="tk-bx-mobile-drawer__link"
                onClick={(e) => {
                  setMobileMenuOpen(false);
                  handleScrollTo('industries', e);
                }}
              >
                Industries
              </a>
              <a
                href="#resources"
                className="tk-bx-mobile-drawer__link"
                onClick={(e) => {
                  setMobileMenuOpen(false);
                  handleScrollTo('resources', e);
                }}
              >
                Resources
              </a>
            </nav>

            <div className="tk-bx-mobile-drawer__footer">
              <button
                type="button"
                className="tk-bx-btn-primary"
                style={{ width: '100%', justifyContent: 'center' }}
                onClick={(e) => {
                  setMobileMenuOpen(false);
                  handleLaunchStudio(e);
                }}
                data-testid="box-drawer-launch-btn"
              >
                <span>Launch Studio</span>
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------------------------
          2. Hero Section (Left: Copy & CTAs | Right: Dual Box Packaging Stage)
          ---------------------------------------------------------------------- */}
      <main>
        <section className="tk-bx-hero" id="hero" data-testid="box-hero-section">
          <div className="tk-bx-container">
            <div className="tk-bx-hero__grid">
              {/* Left Content Column */}
              <div className="tk-bx-hero__content">
                <div className="tk-bx-badge" data-testid="box-hero-badge">
                  <svg
                    className="tk-bx-badge__icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                    <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                    <line x1="12" y1="22.08" x2="12" y2="12" />
                  </svg>
                  <span>INTERACTIVE 3D BOX PACKAGING MOCKUPS</span>
                </div>

                <h1 className="tk-bx-hero__title" data-testid="box-hero-title">
                  Design, Customize &amp;
                  <br />
                  Visualize Box Packaging
                  <br />
                  in <span className="tk-bx-hero__highlight">Real-Time 3D</span>
                </h1>

                <p className="tk-bx-hero__desc" data-testid="box-hero-desc">
                  Create, customize and preview box packaging mockups with realistic materials, prints, dimensions and finishes in an interactive 3D environment.
                </p>

                <div className="tk-bx-hero__actions">
                  <button
                    type="button"
                    className="tk-bx-btn-primary"
                    onClick={handleLaunchStudio}
                    data-testid="box-hero-launch-btn"
                  >
                    <span>Launch Studio</span>
                    <svg
                      width="15"
                      height="15"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <line x1="5" y1="12" x2="19" y2="12" />
                      <polyline points="12 5 19 12 12 19" />
                    </svg>
                  </button>

                  <a
                    href="#capabilities"
                    className="tk-bx-btn-secondary"
                    onClick={(e) => handleScrollTo('capabilities', e)}
                    data-testid="box-hero-capabilities-btn"
                  >
                    <svg
                      width="15"
                      height="15"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <polygon points="12 2 2 7 12 12 22 7 12 2" />
                      <polyline points="2 17 12 22 22 17" />
                      <polyline points="2 12 12 17 22 12" />
                    </svg>
                    <span>Explore Capabilities</span>
                  </a>
                </div>

                {/* Three Feature Indicators */}
                <div className="tk-bx-indicators" data-testid="box-hero-indicators">
                  <div className="tk-bx-indicator">
                    <div className="tk-bx-indicator__icon" aria-hidden="true">
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                        <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                        <line x1="12" y1="22.08" x2="12" y2="12" />
                      </svg>
                    </div>
                    <span className="tk-bx-indicator__text">Real-Time 3D</span>
                  </div>

                  <div className="tk-bx-indicator">
                    <div className="tk-bx-indicator__icon" aria-hidden="true">
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <polygon points="12 2 2 7 12 12 22 7 12 2" />
                        <polyline points="2 17 12 22 22 17" />
                        <polyline points="2 12 12 17 22 12" />
                      </svg>
                    </div>
                    <span className="tk-bx-indicator__text">Material &amp; Print Options</span>
                  </div>

                  <div className="tk-bx-indicator">
                    <div className="tk-bx-indicator__icon" aria-hidden="true">
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    </div>
                    <span className="tk-bx-indicator__text">Live Preview</span>
                  </div>
                </div>
              </div>

              {/* Right Column: Seamless Architectural Dual Black & Orange Box Stage */}
              <div className="tk-bx-hero__visual" data-testid="box-hero-visual">
                <div
                  className="tk-bx-stage-wrap"
                  onClick={handleLaunchStudio}
                  title="Click to launch Box Packaging 3D Studio"
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleLaunchStudio();
                    }
                  }}
                  data-testid="box-hero-stage"
                >
                  <div
                    className="tk-bx-hero-render-slot"
                    data-testid="box-hero-composition"
                    aria-label="Photorealistic open premium packaging box displayed on a studio pedestal"
                  >
                    <img
                      src="/images/box-hero-orange.webp"
                      alt="Open matte-black VictorShell luxury packaging box with orange diagonal detailing, black satin interior, and glowing orange base"
                      className="tk-bx-hero-render-image"
                      fetchPriority="high"
                      data-testid="box-hero-render-image"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ----------------------------------------------------------------------
            3. Packaging Category Navigation Bar (Prompt 03)
            ---------------------------------------------------------------------- */}
        <section
          className="tk-bx-categories-section"
          id="categories"
          data-testid="box-categories-section"
          aria-label="Packaging Categories"
        >
          <div className="tk-bx-container">
            <div className="tk-bx-categories-strip" data-testid="box-categories-strip">
              <div className="tk-bx-categories-header">
                <h2 className="tk-bx-categories-title" data-testid="box-categories-title">
                  One Studio,{' '}<br />Multiple Packaging Styles
                </h2>
              </div>

              <div className="tk-bx-categories-divider" aria-hidden="true" />

              <div
                className="tk-bx-categories-list"
                role="tablist"
                aria-label="Packaging Style Categories"
                data-testid="box-categories-list"
              >
                {BOX_CATEGORIES.map((category) => {
                  const isActive = activeCategory === category.id;
                  return (
                    <button
                      key={category.id}
                      id={`bx-cat-tab-${category.id}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      tabIndex={0}
                      className={`tk-bx-category-item ${isActive ? 'is-active' : ''}`}
                      onClick={(e) => handleSelectCategory(category.id, e)}
                      data-testid={`box-category-${category.id}`}
                    >
                      <span className="tk-bx-category-icon" aria-hidden="true">
                        {category.icon}
                      </span>
                      <span className="tk-bx-category-name">{category.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* ----------------------------------------------------------------------
            4. Product Showcase & Studio Capabilities (Prompt 04)
            ---------------------------------------------------------------------- */}
        <section
          className="tk-bx-capabilities-section"
          id="capabilities"
          data-testid="box-capabilities-section"
          aria-label="Product Showcase and Studio Capabilities"
        >
          <div className="tk-bx-container">
            <div className="tk-bx-capabilities-row">
              {/* Left Side: 4 Asymmetric Floating Packaging Product Cards */}
              <div className="tk-bx-showcase-col" data-testid="box-showcase-col">
                <div className="tk-bx-showcase-stage" data-testid="box-showcase-stage">
                  <div className="tk-bx-showcase-grid" data-testid="box-showcase-grid">
                    {BOX_SHOWCASE_CARDS.map((card) => (
                      <article
                        key={card.id}
                        className={`tk-bx-showcase-card ${card.variantClass}`}
                        data-testid={`box-showcase-card-${card.id}`}
                        onClick={handleLaunchStudio}
                        role="button"
                        tabIndex={0}
                        aria-label={card.ariaLabel}
                        title={card.title}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleLaunchStudio();
                          }
                        }}
                      >
                        <div className="tk-bx-showcase-card__media" data-testid={`box-showcase-visual-${card.id}`}>
                          <img
                            src={card.imageSrc}
                            alt={card.imageAlt}
                            className="tk-bx-showcase-product-image"
                            loading="lazy"
                            decoding="async"
                            data-testid={`box-showcase-img-${card.id}`}
                          />
                        </div>
                      </article>
                    ))}
                  </div>

                  <div className="tk-bx-showcase-floor-glow" aria-hidden="true" />
                </div>
              </div>

              {/* Right Side: Studio Capabilities + Compact 3-Column Horizontal Bar */}
              <div className="tk-bx-capabilities-col" data-testid="box-capabilities-col">
                <span className="tk-bx-section-label" data-testid="box-capabilities-label">
                  STUDIO CAPABILITIES
                </span>

                <h2 className="tk-bx-capabilities-title" data-testid="box-capabilities-title">
                  From Concept to
                  <br />
                  Production-Ready Mockups
                </h2>

                <p className="tk-bx-capabilities-desc" data-testid="box-capabilities-desc">
                  A complete set of 3D tools to design, customize, inspect and export box packaging mockups in real-time.
                </p>

                <div className="tk-bx-features-box" data-testid="box-capabilities-features">
                  {BOX_STUDIO_CAPABILITIES.map((feature, idx) => (
                    <React.Fragment key={feature.id}>
                      <div
                        className="tk-bx-feature-col"
                        data-testid={`box-feature-${feature.id}`}
                      >
                        <div className="tk-bx-feature-icon" aria-hidden="true">
                          {feature.icon}
                        </div>
                        <span className="tk-bx-feature-title">
                          {feature.labelLines[0]}
                          <br />
                          {feature.labelLines[1]}
                        </span>
                      </div>
                      {idx < BOX_STUDIO_CAPABILITIES.length - 1 && (
                        <div className="tk-bx-feature-sep" aria-hidden="true" />
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ----------------------------------------------------------------------
            5. Real-Time 3D Studio Section (Prompt 05)
            ---------------------------------------------------------------------- */}
        <section
          className="tk-bx-studio-section"
          id="studio"
          data-testid="box-studio-section"
          aria-label="Real-Time 3D Studio"
        >
          <div className="tk-bx-container">
            <div className="tk-bx-studio-row">
              {/* Left Side: Supplied VictorShell Packaging Studio Laptop Mockup */}
              <div className="tk-bx-studio-preview-col" data-testid="box-studio-visual">
                <img
                  src="/images/box-studio-laptop.webp"
                  alt="VictorShell Packaging Configurator studio laptop mockup displaying open luxury black packaging box with material, print, and 200/150/100 mm size controls"
                  className="tk-bx-studio-laptop-img"
                  onClick={handleLaunchStudio}
                  data-testid="box-studio-render-image"
                />
              </div>

              {/* Right Side: Concise Supporting Copy & Launch CTA */}
              <div className="tk-bx-studio-content-col" data-testid="box-studio-content">
                <span className="tk-bx-section-label" data-testid="box-studio-label">
                  REAL-TIME 3D STUDIO
                </span>

                <h2 className="tk-bx-studio-title" data-testid="box-studio-title">
                  Customize with <span className="tk-bx-highlight-orange">Confidence</span>
                </h2>

                <p className="tk-bx-studio-desc" data-testid="box-studio-desc">
                  Edit materials, apply artwork, change dimensions and preview your packaging from every angle.
                </p>

                <button
                  type="button"
                  className="tk-bx-btn-primary tk-bx-studio-launch-btn"
                  onClick={handleLaunchStudio}
                  data-testid="box-studio-launch-btn"
                >
                  <span>Launch Studio</span>
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <line x1="5" y1="12" x2="19" y2="12" />
                    <polyline points="12 5 19 12 12 19" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            6. Final CTA Banner
            ================================================================ */}
        <section
          id="cta"
          className="tk-bx-cta-section"
          aria-labelledby="box-cta-heading"
          data-testid="box-cta-section"
        >
          <div className="tk-bx-container">
            <div className="tk-bx-cta-card">
              <div className="tk-bx-cta-content">
                <span className="tk-bx-cta-badge">
                  READY TO CREATE YOUR BOX PACKAGING?
                </span>
                <h2 id="box-cta-heading" className="tk-bx-cta-title">
                  Bring Your Packaging Ideas to Life in 3D
                </h2>
                <button
                  type="button"
                  className="tk-bx-btn-primary tk-bx-cta-btn"
                  onClick={handleLaunchStudio}
                  data-testid="box-cta-launch-btn"
                >
                  <span>Launch Studio</span>
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <line x1="5" y1="12" x2="19" y2="12" />
                    <polyline points="12 5 19 12 12 19" />
                  </svg>
                </button>
              </div>

              <div className="tk-bx-cta-wave-wrap" aria-hidden="true">
                <img
                  src="/images/sportswear-cta-wave.jpg"
                  alt=""
                  className="tk-bx-cta-wave-img"
                  loading="lazy"
                  decoding="async"
                />
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ==================================================================
          7. VictorShell Official Brand Footer
          ================================================================== */}
      <VictorShellBrandFooter
        id="footer"
        footerTestId="box-footer"
        logoLinkTestId="box-footer-logo-link"
        logoTestId="box-footer-logo"
        copyrightTestId="box-footer-copyright"
        socialTestIdPrefix="box-footer-social"
      />
    </div>
  );
};

export default BoxLandingPage;
