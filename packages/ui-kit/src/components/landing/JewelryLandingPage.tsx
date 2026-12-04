import React, { useState, useEffect } from 'react';
import { VictorShellBrandFooter } from './VictorShellBrandFooter';
import { VictorShellLogo } from './VictorShellLogo';

export interface JewelryLandingPageProps {
  /** Callback to launch the actual Jewelry Configurator 3D demo. */
  onExploreDemo: () => void;
  /** Destination route for the demo. Defaults to '#demo'. */
  exploreDemoHref?: string;
  /** Active theme key preserved for backward compatibility with existing callers. */
  theme?: string;
  /** Additional CSS class names. */
  className?: string;
}

export const JEWELRY_ASSETS = {
  heroRing: '/images/jewelry/jewelry-hero-ring.webp',
  showcaseRing: '/images/jewelry/jewelry-showcase-ring.webp',
  showcaseNecklace: '/images/jewelry/jewelry-showcase-necklace.webp',
  showcaseEarrings: '/images/jewelry/jewelry-showcase-earrings.webp',
  showcaseBracelet: '/images/jewelry/jewelry-showcase-bracelet.webp',
  studioLaptop: '/images/jewelry/jewelry-studio-laptop-v2.webp',
  ctaBackground: '/images/jewelry/jewelry-cta-background.webp',
  futureStyles: {
    platinum: '/images/jewelry/jewelry-style-platinum.webp',
    roseGold: '/images/jewelry/jewelry-style-rose-gold.webp',
    gemstoneRing: '/images/jewelry/jewelry-style-gemstone-ring.webp',
    minimalist: '/images/jewelry/jewelry-style-minimalist.webp'
  }
} as const;

interface JewelryCategoryItem {
  id: string;
  name: string;
  icon: React.ReactNode;
}

interface JewelryShowcaseCard {
  id: string;
  title: string;
  subtitle: string;
  imageSrc: string;
  imageAlt: string;
  variantClass: string;
  mediaStyleClass?: string;
}

interface JewelryCapabilityFeature {
  id: string;
  labelLines: [string, string];
  tooltip: string;
  icon: React.ReactNode;
}

const JEWELRY_CATEGORIES: JewelryCategoryItem[] = [
  {
    id: 'rings',
    name: 'Rings',
    icon: (
      <svg viewBox="0 0 48 48" fill="none">
        <defs>
          <linearGradient id="jwGoldRing" x1="10" y1="12" x2="38" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFE29A" />
            <stop offset="50%" stopColor="#E69B35" />
            <stop offset="100%" stopColor="#9A5B13" />
          </linearGradient>
        </defs>
        <path d="M18 11h12l4 5-10 7-10-7 4-5z" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.2" />
        <path d="M18 11l3 5 3-5 3 5 3-5M14 16h20M21 16l3 7 3-7" stroke="#94A3B8" strokeWidth="1" />
        <circle cx="24" cy="29" r="11" stroke="url(#jwGoldRing)" strokeWidth="4.2" />
        <circle cx="24" cy="29" r="11" stroke="#FFF3C4" strokeWidth="0.9" strokeOpacity="0.65" />
      </svg>
    )
  },
  {
    id: 'necklaces',
    name: 'Necklaces',
    icon: (
      <svg viewBox="0 0 48 48" fill="none">
        <defs>
          <linearGradient id="jwGoldChain" x1="12" y1="8" x2="36" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFE29A" />
            <stop offset="60%" stopColor="#D98A2B" />
            <stop offset="100%" stopColor="#9A5B13" />
          </linearGradient>
        </defs>
        <path d="M13 10c0 11 4.8 18 11 18s11-7 11-18" stroke="url(#jwGoldChain)" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="24" cy="31.5" r="4.5" fill="#F8FAFC" stroke="url(#jwGoldChain)" strokeWidth="2" />
        <path d="M24 28.5l2 3-2 3-2-3 2-3z" fill="#E2E8F0" />
      </svg>
    )
  },
  {
    id: 'earrings',
    name: 'Earrings',
    icon: (
      <svg viewBox="0 0 48 48" fill="none">
        <defs>
          <linearGradient id="jwGoldEar" x1="12" y1="10" x2="36" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFE29A" />
            <stop offset="100%" stopColor="#B86B14" />
          </linearGradient>
        </defs>
        <circle cx="17" cy="14" r="2.6" fill="#F8FAFC" stroke="url(#jwGoldEar)" strokeWidth="1.8" />
        <path d="M17 18.5c-3.4 4.2-4.5 7.4-4.5 10.6a4.5 4.5 0 0 0 9 0c0-3.2-1.1-6.4-4.5-10.6z" fill="#1E1A16" stroke="url(#jwGoldEar)" strokeWidth="2.2" />
        <circle cx="17" cy="29" r="2" fill="#F8FAFC" />
        <circle cx="31" cy="14" r="2.6" fill="#F8FAFC" stroke="url(#jwGoldEar)" strokeWidth="1.8" />
        <path d="M31 18.5c-3.4 4.2-4.5 7.4-4.5 10.6a4.5 4.5 0 0 0 9 0c0-3.2-1.1-6.4-4.5-10.6z" fill="#1E1A16" stroke="url(#jwGoldEar)" strokeWidth="2.2" />
        <circle cx="31" cy="29" r="2" fill="#F8FAFC" />
      </svg>
    )
  },
  {
    id: 'bracelets',
    name: 'Bracelets',
    icon: (
      <svg viewBox="0 0 48 48" fill="none">
        <defs>
          <linearGradient id="jwGoldBrac" x1="10" y1="14" x2="38" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFE29A" />
            <stop offset="50%" stopColor="#E59834" />
            <stop offset="100%" stopColor="#8E500E" />
          </linearGradient>
        </defs>
        <g transform="rotate(-24 24 24)">
          <ellipse cx="24" cy="24" rx="14" ry="8.5" stroke="url(#jwGoldBrac)" strokeWidth="4.4" />
          <ellipse cx="24" cy="24" rx="14" ry="8.5" stroke="#FFF4D2" strokeWidth="1" strokeDasharray="2 3" />
        </g>
      </svg>
    )
  },
  {
    id: 'pendants',
    name: 'Pendants',
    icon: (
      <svg viewBox="0 0 48 48" fill="none">
        <defs>
          <linearGradient id="jwGoldPend" x1="14" y1="8" x2="34" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFE29A" />
            <stop offset="100%" stopColor="#A66012" />
          </linearGradient>
        </defs>
        <path d="M17 8l7 9 7-9" stroke="url(#jwGoldPend)" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="24" cy="18.5" r="2" fill="url(#jwGoldPend)" />
        <path d="M24 20.5c-4.8 5.2-6.5 9-6.5 12.2a6.5 6.5 0 0 0 13 0c0-3.2-1.7-7-6.5-12.2z" fill="#1C1814" stroke="url(#jwGoldPend)" strokeWidth="2.4" />
        <circle cx="24" cy="32.2" r="2.8" fill="#F8FAFC" />
      </svg>
    )
  },
  {
    id: 'custom-designs',
    name: 'Custom Designs',
    icon: (
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="24 7 38 15 38 33 24 41 10 33 10 15 24 7" />
        <polyline points="10 15 24 23 38 15" />
        <line x1="24" y1="41" x2="24" y2="23" />
      </svg>
    )
  }
];

const JEWELRY_SHOWCASE_CARDS: JewelryShowcaseCard[] = [
  {
    id: 'diamond-ring',
    title: 'Diamond Ring',
    subtitle: 'Solitaire Pavé',
    imageSrc: JEWELRY_ASSETS.showcaseRing,
    imageAlt: 'Diamond Ring showcase featuring a solitaire diamond ring with gold pavé band',
    variantClass: 'tk-jw-showcase-card--1 tk-jw-showcase-card--orange',
    mediaStyleClass: 'tk-jw-showcase-card__img--screen'
  },
  {
    id: 'gold-necklace',
    title: 'Gold Necklace',
    subtitle: '18K Gold',
    imageSrc: JEWELRY_ASSETS.showcaseNecklace,
    imageAlt: 'Gold Necklace studio showcase displaying warm gold jewelry craftsmanship',
    variantClass: 'tk-jw-showcase-card--2 tk-jw-showcase-card--dark',
    mediaStyleClass: 'tk-jw-showcase-card__img--gold-detail'
  },
  {
    id: 'diamond-earrings',
    title: 'Diamond Earrings',
    subtitle: 'Halo Pavé',
    imageSrc: JEWELRY_ASSETS.showcaseEarrings,
    imageAlt: 'Diamond Earrings studio render showing brilliant faceted pavé stones',
    variantClass: 'tk-jw-showcase-card--3 tk-jw-showcase-card--orange',
    mediaStyleClass: 'tk-jw-showcase-card__img--depurple-screen'
  },
  {
    id: 'diamond-bracelet',
    title: 'Diamond Bracelet',
    subtitle: 'Platinum',
    imageSrc: JEWELRY_ASSETS.showcaseBracelet,
    imageAlt: 'Diamond Bracelet studio render featuring crisp platinum setting and gemstone clarity',
    variantClass: 'tk-jw-showcase-card--4 tk-jw-showcase-card--dark',
    mediaStyleClass: 'tk-jw-showcase-card__img--depurple-screen'
  }
];

const STUDIO_CAPABILITIES: JewelryCapabilityFeature[] = [
  {
    id: 'gemstone-selection',
    labelLines: ['Gemstone', 'Selection'],
    tooltip: 'Explore different gemstone shapes, cuts, sizes and styles.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 3h12l4 6-10 13L2 9Z" />
        <path d="M11 3 8 9l4 13 4-13-3-6" />
        <path d="M2 9h20" />
      </svg>
    )
  },
  {
    id: 'metal-finish-customization',
    labelLines: ['Metal & Finish', 'Customization'],
    tooltip: 'Customize jewelry with Yellow Gold, Rose Gold, Platinum and other finishes.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <line x1="21" y1="4" x2="14" y2="4" />
        <line x1="10" y1="4" x2="3" y2="4" />
        <line x1="21" y1="12" x2="12" y2="12" />
        <line x1="8" y1="12" x2="3" y2="12" />
        <line x1="21" y1="20" x2="16" y2="20" />
        <line x1="12" y1="20" x2="3" y2="20" />
        <line x1="14" y1="2" x2="14" y2="6" />
        <line x1="8" y1="10" x2="8" y2="14" />
        <line x1="16" y1="18" x2="16" y2="22" />
      </svg>
    )
  },
  {
    id: 'size-measurement',
    labelLines: ['Size &', 'Measurement'],
    tooltip: 'Explore accurate jewelry dimensions and proportions.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
        <path d="m3.3 7 8.7 5 8.7-5" />
        <path d="M12 22V12" />
      </svg>
    )
  }
];

/**
 * JewelryLandingPage
 *
 * Standalone dark obsidian (#08090B) and vibrant orange (#FF7900 / #FF9A32)
 * landing page for the VictorShell 3D Jewelry Configurator.
 * Phases Implemented: Header & Hero (Prompt 02), Category Bar (Prompt 03),
 * Studio Capabilities & Product Showcase (Prompt 04), Real-Time 3D Studio (Prompt 05),
 * and Final CTA & VictorShell Footer (Prompt 06) strictly scoped under `.tk-jw-page`.
 */
export const JewelryLandingPage: React.FC<JewelryLandingPageProps> = ({
  onExploreDemo,
  exploreDemoHref = '#demo',
  theme = 'orange',
  className = ''
}) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string>('rings');

  const heroImageUrl = JEWELRY_ASSETS.heroRing;

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const handleLaunchStudio = (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    if (onExploreDemo) {
      onExploreDemo();
    } else if (typeof window !== 'undefined') {
      window.location.hash = exploreDemoHref.startsWith('#') ? exploreDemoHref : '#demo';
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
      className={`tk-jw-page ${className}`.trim()}
      data-theme="dark"
      data-accent={theme}
      data-testid="victorshell-jewelry-landing"
    >
      {/* Ambient Dark Architectural Background */}
      <div className="tk-jw-ambient" aria-hidden="true">
        <div className="tk-jw-ambient__top" />
        <div className="tk-jw-ambient__stage" />
        <div className="tk-jw-ambient__left" />
        <div className="tk-jw-ambient__arch" />
      </div>

      {/* ----------------------------------------------------------------------
          1. Header / Transparent Dark Navbar
          ---------------------------------------------------------------------- */}
      <header
        className={`tk-jw-navbar ${isScrolled ? 'is-scrolled' : ''}`}
        data-testid="jewelry-navbar"
      >
        <div className="tk-jw-container">
          <div className="tk-jw-navbar__inner">
            {/* Official VictorShell Logo */}
            <a
              href="#/"
              className="tk-jw-brand"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              title="VictorShell"
              aria-label="VictorShell"
              data-testid="jewelry-header-logo-link"
            >
              <VictorShellLogo
                variant="navbar"
                className="tk-jw-brand__logo"
                data-testid="jewelry-header-logo"
              />
            </a>

            {/* Center Navigation Links */}
            <nav className="tk-jw-nav" aria-label="Main Navigation">
              <ul className="tk-jw-nav-links">
                <li className="tk-jw-nav-item">
                  <a
                    href={exploreDemoHref}
                    onClick={handleLaunchStudio}
                    className="tk-jw-nav-link"
                    data-testid="jewelry-nav-studio"
                  >
                    3D Studio
                  </a>
                </li>
                <li className="tk-jw-nav-item">
                  <a
                    href="#industries"
                    onClick={(e) => handleScrollTo('industries', e)}
                    className="tk-jw-nav-link"
                    data-testid="jewelry-nav-industries"
                  >
                    Industries
                  </a>
                </li>
                <li className="tk-jw-nav-item">
                  <a
                    href="#resources"
                    onClick={(e) => handleScrollTo('resources', e)}
                    className="tk-jw-nav-link"
                    data-testid="jewelry-nav-resources"
                  >
                    Resources
                  </a>
                </li>
              </ul>
            </nav>

            {/* Right Controls: Search Icon, Orange Launch Studio Button & Mobile Drawer Toggle */}
            <div className="tk-jw-nav-actions">
              <button
                type="button"
                className="tk-jw-search-btn"
                aria-label="Explore jewelry capabilities"
                title="Explore jewelry capabilities"
                onClick={(e) => handleScrollTo('capabilities', e)}
                data-testid="jewelry-navbar-search-btn"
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
                className="tk-jw-btn-launch"
                onClick={handleLaunchStudio}
                data-testid="jewelry-navbar-launch-btn"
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
                className="tk-jw-mobile-toggle"
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileMenuOpen}
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                data-testid="jewelry-navbar-mobile-toggle"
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

      {/* Mobile Drawer Navigation Panel */}
      {mobileMenuOpen && (
        <div
          className="tk-jw-mobile-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
          data-testid="jewelry-mobile-drawer"
        >
          <div
            className="tk-jw-mobile-drawer__backdrop"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="tk-jw-mobile-drawer__panel">
            <div className="tk-jw-mobile-drawer__header">
              <div className="tk-jw-brand">
                <VictorShellLogo
                  variant="mobile"
                  className="tk-jw-brand__logo"
                  data-testid="jewelry-drawer-logo"
                />
              </div>
              <button
                type="button"
                className="tk-jw-mobile-drawer__close"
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

            <nav className="tk-jw-mobile-drawer__nav" aria-label="Mobile Navigation Links">
              <a
                href={exploreDemoHref}
                className="tk-jw-mobile-drawer__link"
                onClick={(e) => {
                  setMobileMenuOpen(false);
                  handleLaunchStudio(e);
                }}
              >
                3D Studio
              </a>
              <a
                href="#industries"
                className="tk-jw-mobile-drawer__link"
                onClick={(e) => {
                  setMobileMenuOpen(false);
                  handleScrollTo('industries', e);
                }}
              >
                Industries
              </a>
              <a
                href="#resources"
                className="tk-jw-mobile-drawer__link"
                onClick={(e) => {
                  setMobileMenuOpen(false);
                  handleScrollTo('resources', e);
                }}
              >
                Resources
              </a>
            </nav>

            <div className="tk-jw-mobile-drawer__footer">
              <button
                type="button"
                className="tk-jw-btn-primary"
                style={{ width: '100%', justifyContent: 'center' }}
                onClick={(e) => {
                  setMobileMenuOpen(false);
                  handleLaunchStudio(e);
                }}
              >
                <span>Launch 3D Studio</span>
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
          2. Hero Section (Left: Copy & CTAs | Right: Glowing Diamond Ring Stage)
          ---------------------------------------------------------------------- */}
      <main>
        <section className="tk-jw-hero" id="hero" data-testid="jewelry-hero-section">
          <div className="tk-jw-container">
            <div className="tk-jw-hero__grid">
              {/* Left Content Column */}
              <div className="tk-jw-hero__content">
                <div className="tk-jw-badge" data-testid="jewelry-hero-badge">
                  <svg
                    className="tk-jw-badge__icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <polygon points="6 3 18 3 22 9 12 22 2 9 6 3" />
                    <line x1="2" y1="9" x2="22" y2="9" />
                  </svg>
                  <span>INTERACTIVE 3D JEWELRY CONFIGURATOR</span>
                </div>

                <h1 className="tk-jw-hero__title" data-testid="jewelry-hero-title">
                  Design, Customize &amp; Experience Jewelry in{' '}
                  <span className="tk-jw-hero__highlight">Real-Time 3D</span>
                </h1>

                <p className="tk-jw-hero__desc" data-testid="jewelry-hero-desc">
                  Create, customize and visualize jewelry with high-quality 3D previews,
                  realistic materials, gemstones, metals and interactive configuration tools.
                </p>

                <div className="tk-jw-hero__actions">
                  <button
                    type="button"
                    className="tk-jw-btn-primary"
                    onClick={handleLaunchStudio}
                    data-testid="jewelry-hero-launch-btn"
                  >
                    <span>Launch 3D Studio</span>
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

                  <button
                    type="button"
                    className="tk-jw-btn-secondary"
                    onClick={(e) => handleScrollTo('capabilities', e)}
                    data-testid="jewelry-hero-capabilities-btn"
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
                      <rect x="3" y="3" width="7" height="7" rx="1" />
                      <rect x="14" y="3" width="7" height="7" rx="1" />
                      <rect x="14" y="14" width="7" height="7" rx="1" />
                      <rect x="3" y="14" width="7" height="7" rx="1" />
                    </svg>
                    <span>Explore Capabilities</span>
                  </button>
                </div>

                {/* Feature Highlights */}
                <div className="tk-jw-indicators" data-testid="jewelry-hero-indicators">
                  <div className="tk-jw-indicator">
                    <div className="tk-jw-indicator__icon" aria-hidden="true">
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                      </svg>
                    </div>
                    <span className="tk-jw-indicator__text">Real-Time 3D</span>
                  </div>

                  <div className="tk-jw-indicator">
                    <div className="tk-jw-indicator__icon" aria-hidden="true">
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
                    <span className="tk-jw-indicator__text">Material &amp; Metal Options</span>
                  </div>

                  <div className="tk-jw-indicator">
                    <div className="tk-jw-indicator__icon" aria-hidden="true">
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
                    <span className="tk-jw-indicator__text">Live Preview</span>
                  </div>
                </div>
              </div>

              {/* Right Column: Premium Diamond Ring + Circular Orange Halo */}
              <div className="tk-jw-hero__visual" data-testid="jewelry-hero-visual">
                <div
                  className="tk-jw-stage-wrap"
                  onClick={handleLaunchStudio}
                  title="Click to launch Jewelry 3D Studio"
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleLaunchStudio();
                    }
                  }}
                  data-testid="jewelry-hero-stage"
                >
                  <div className="tk-jw-stage-arch-grid" aria-hidden="true" />
                  <div className="tk-jw-hero-ring-glow" aria-hidden="true" />
                  <div className="tk-jw-hero-halo-ring" aria-hidden="true" />
                  <div className="tk-jw-hero-ring-sweep" aria-hidden="true" />
                  <div className="tk-jw-hero-pedestal-rim" aria-hidden="true" />
                  <div className="tk-jw-hero-reflection" aria-hidden="true" />

                  <img
                    src={heroImageUrl}
                    alt="Photorealistic solitaire diamond ring with mixed yellow and white gold pavé band on an obsidian pedestal inside a glowing orange circular halo"
                    className="tk-jw-product-img"
                    loading="eager"
                    data-testid="jewelry-hero-product-img"
                  />

                  <div className="tk-jw-interactive-pill">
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
                      <polygon points="5 3 19 12 5 21 5 3" />
                    </svg>
                    <span>Launch 3D Studio</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ----------------------------------------------------------------------
            3. Jewelry Category Navigation Bar (Prompt 03)
            ---------------------------------------------------------------------- */}
        <section
          className="tk-jw-categories-section"
          id="categories"
          data-testid="jewelry-categories-section"
          aria-label="Jewelry Categories"
        >
          <div className="tk-jw-container">
            <div className="tk-jw-categories-strip" data-testid="jewelry-categories-strip">
              <div className="tk-jw-categories-header">
                <div className="tk-jw-categories-eyebrow">
                  <span>EXPLORE COLLECTIONS</span>
                  <span className="tk-jw-categories-eyebrow-line" aria-hidden="true" />
                </div>
                <h2 className="tk-jw-categories-title" data-testid="jewelry-categories-title">
                  One Studio,{' '}
                  <br />
                  <span className="tk-jw-categories-title-accent">Multiple</span> Jewelry Styles
                </h2>
                <p className="tk-jw-categories-desc">
                  Create, customize, and preview your jewelry in 3D across multiple styles.
                </p>
              </div>

              <div className="tk-jw-categories-divider" aria-hidden="true" />

              <div
                className="tk-jw-categories-list"
                role="tablist"
                aria-label="Jewelry Style Categories"
                data-testid="jewelry-categories-list"
              >
                {JEWELRY_CATEGORIES.map((category) => {
                  const isActive = activeCategory === category.id;
                  return (
                    <button
                      key={category.id}
                      id={`jw-cat-tab-${category.id}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      tabIndex={0}
                      className={`tk-jw-category-item ${isActive ? 'is-active' : ''}`}
                      onClick={() => setActiveCategory(category.id)}
                      data-testid={`jewelry-category-${category.id}`}
                    >
                      <span className="tk-jw-category-icon" aria-hidden="true">
                        {category.icon}
                      </span>
                      <span className="tk-jw-category-name">{category.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* ----------------------------------------------------------------------
            4. Studio Capabilities & 4-Card Jewelry Product Showcase (Prompt 04)
            ---------------------------------------------------------------------- */}
        <section
          className="tk-jw-capabilities-section"
          id="capabilities"
          data-testid="jewelry-capabilities-section"
          aria-label="Studio Capabilities and Jewelry Product Showcase"
        >
          <div className="tk-jw-container">
            <div className="tk-jw-capabilities-row">
              {/* Left Side: Asymmetric 4-Card Floating Jewelry Showcase */}
              <div className="tk-jw-showcase-col" data-testid="jewelry-showcase-col">
                <div className="tk-jw-showcase-stage" data-testid="jewelry-showcase-stage">
                  <div className="tk-jw-showcase-ambient" aria-hidden="true" />

                  <div className="tk-jw-showcase-grid" data-testid="jewelry-showcase-grid">
                    {JEWELRY_SHOWCASE_CARDS.map((card) => (
                      <article
                        key={card.id}
                        className={`tk-jw-showcase-card ${card.variantClass}`}
                        data-testid={`jewelry-showcase-card-${card.id}`}
                        onClick={handleLaunchStudio}
                        role="button"
                        tabIndex={0}
                        aria-label={`${card.title} — Open in 3D Studio`}
                        title={card.title}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleLaunchStudio();
                          }
                        }}
                      >
                        <div className="tk-jw-showcase-card__media">
                          <img
                            src={card.imageSrc}
                            alt={card.imageAlt}
                            className={`tk-jw-showcase-card__img ${card.mediaStyleClass || ''}`.trim()}
                            loading="eager"
                            data-testid={`jewelry-showcase-img-${card.id}`}
                          />
                        </div>

                        <span className="tk-jw-showcase-card__pill" aria-hidden="true">
                          {card.title}
                        </span>
                      </article>
                    ))}
                  </div>

                  <div className="tk-jw-showcase-floor-glow" aria-hidden="true" />
                </div>
              </div>

              {/* Right Side: Studio Capabilities & Horizontal Feature Bar */}
              <div className="tk-jw-capabilities-col" data-testid="jewelry-capabilities-col">
                <span className="tk-jw-section-label" data-testid="jewelry-capabilities-label">
                  STUDIO CAPABILITIES
                </span>

                <h2 className="tk-jw-capabilities-title" data-testid="jewelry-capabilities-title">
                  From Inspection to<br />Full Customization
                </h2>

                <p className="tk-jw-capabilities-desc" data-testid="jewelry-capabilities-desc">
                  A complete set of 3D tools to visualize, configure, measure, and test your jewelry designs in real-time.
                </p>

                <div className="tk-jw-features-box" data-testid="jewelry-capabilities-features">
                  {STUDIO_CAPABILITIES.map((feature, idx) => (
                    <React.Fragment key={feature.id}>
                      <div
                        className="tk-jw-feature-col"
                        title={feature.tooltip}
                        data-testid={`jewelry-feature-${feature.id}`}
                      >
                        <div className="tk-jw-feature-icon" aria-hidden="true">
                          {feature.icon}
                        </div>
                        <span className="tk-jw-feature-title">
                          {feature.labelLines[0]}
                          <br />
                          {feature.labelLines[1]}
                        </span>
                      </div>
                      {idx < STUDIO_CAPABILITIES.length - 1 && (
                        <div className="tk-jw-feature-sep" aria-hidden="true" />
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ----------------------------------------------------------------------
            5. Real-Time 3D Studio Section (Reference Match)
            ---------------------------------------------------------------------- */}
        <section
          className="tk-jw-studio-section"
          id="studio"
          data-testid="jewelry-studio-section"
          aria-label="Real-Time 3D Studio"
        >
          <div className="tk-jw-container">
            <div className="tk-jw-studio-row">
              {/* Left Side: Minimalist Studio Laptop Mockup */}
              <div className="tk-jw-studio-visual-col" data-testid="jewelry-studio-visual">
                <div
                  className="tk-jw-laptop-wrap"
                  onClick={handleLaunchStudio}
                  title="Open Interactive 3D Jewelry Studio"
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleLaunchStudio();
                    }
                  }}
                  data-testid="jewelry-studio-laptop"
                >
                  <div className="tk-jw-laptop-ambient" aria-hidden="true" />
                  <div className="tk-jw-laptop-desk-streaks" aria-hidden="true" />

                  <img
                    src={JEWELRY_ASSETS.studioLaptop}
                    alt="Interactive 3D Diamond Ring Customization Studio displayed on laptop"
                    className="tk-jw-studio-laptop-img"
                    loading="eager"
                    data-testid="jewelry-studio-laptop-img"
                  />
                  <div className="tk-jw-laptop-desk-glow" aria-hidden="true" />
                </div>
              </div>

              {/* Right Side: Single-Line Heading, Copy & #demo CTA */}
              <div className="tk-jw-studio-content-col" data-testid="jewelry-studio-content">
                <span className="tk-jw-section-label" data-testid="jewelry-studio-label">
                  REAL-TIME 3D STUDIO
                </span>

                <h2 className="tk-jw-studio-title" data-testid="jewelry-studio-title">
                  Inspect with{' '}
                  <span className="tk-jw-highlight-orange">Confidence</span>
                </h2>

                <p className="tk-jw-studio-desc" data-testid="jewelry-studio-desc">
                  Evaluate lighting, materials, stone clarity, and exact dimensions in real-time.
                </p>

                <button
                  type="button"
                  className="tk-jw-btn-primary tk-jw-studio-launch-btn"
                  onClick={handleLaunchStudio}
                  data-testid="jewelry-studio-launch-btn"
                >
                  <span>Launch 3D Studio</span>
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

        {/* ----------------------------------------------------------------------
            6. Final CTA Banner ("Bring Your Jewelry Designs to Life in 3D")
            ---------------------------------------------------------------------- */}
        <section
          className="tk-jw-cta-section"
          id="cta"
          data-testid="jewelry-cta-section"
          aria-label="Experience Jewelry in 3D"
        >
          <div className="tk-jw-container">
            <div className="tk-jw-cta-card" data-testid="jewelry-cta-card">
              <div className="tk-jw-cta-content">
                <span className="tk-jw-section-label tk-jw-cta-badge" data-testid="jewelry-cta-label">
                  READY TO EXPERIENCE JEWELRY IN 3D?
                </span>

                <h2 className="tk-jw-cta-title" data-testid="jewelry-cta-title">
                  Bring Your Jewelry<br />Designs to Life in 3D
                </h2>

                <button
                  type="button"
                  className="tk-jw-btn-primary tk-jw-cta-btn"
                  onClick={handleLaunchStudio}
                  data-testid="jewelry-cta-launch-btn"
                >
                  <span>Launch 3D Studio</span>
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

              <div className="tk-jw-cta-wave-wrap" aria-hidden="true">
                <img
                  src={JEWELRY_ASSETS.ctaBackground}
                  alt=""
                  className="tk-jw-cta-wave-img"
                  loading="eager"
                  data-testid="jewelry-cta-wave-img"
                />
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ----------------------------------------------------------------------
          7. Footer Section (VictorShell Official Footer) (Prompt 06)
          ---------------------------------------------------------------------- */}
      <VictorShellBrandFooter
        id="footer"
        ariaLabel="Site Footer"
        socialHeading="Connect with VictorShell"
        copyrightText="© 2026 VictorShell. All rights reserved."
        footerTestId="jewelry-footer"
        logoLinkTestId="jewelry-footer-logo-link"
        logoTestId="jewelry-footer-logo"
        copyrightTestId="jewelry-footer-copyright"
        socialTestIdPrefix="jewelry-footer-social"
      />
    </div>
  );
};

export default JewelryLandingPage;
