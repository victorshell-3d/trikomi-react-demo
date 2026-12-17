import React, { useEffect, useState } from 'react';
import { NAV_ITEMS } from '../data/eyewearData';
import { NavSection } from '../types/eyewear';
import { BagIcon, BrandLogoMark, SearchIcon } from './Icons';

export interface TopNavProps {
  activeNav: NavSection;
  onSelectNav: (nav: NavSection) => void;
  cartCount: number;
  onSearchClick: () => void;
  onCartClick: () => void;
  onProfileClick?: () => void;
  avatarUrl?: string;
}

export const TopNav: React.FC<TopNavProps> = ({
  activeNav,
  onSelectNav,
  cartCount,
  onSearchClick,
  onCartClick,
  onProfileClick,
  avatarUrl = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80',
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const handleSelect = (nav: NavSection) => {
    onSelectNav(nav);
    setMobileMenuOpen(false);
  };

  return (
    <header className="trikomi-topnav">
      <div className="trikomi-topnav__left">
        <a
          href="#studio"
          className="trikomi-brand"
          onClick={(e) => {
            e.preventDefault();
            handleSelect('Eyewear Studio');
          }}
        >
          <BrandLogoMark className="trikomi-brand__mark" size={28} />
          <span className="trikomi-brand__name">TRIKOMI</span>
        </a>

        <nav className="trikomi-nav" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const isActive = item === activeNav;
            return (
              <button
                key={item}
                type="button"
                className={`trikomi-nav__link ${isActive ? 'trikomi-nav__link--active' : ''}`}
                onClick={() => handleSelect(item)}
              >
                {item}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="trikomi-topnav__actions">
        <button
          type="button"
          className="trikomi-icon-btn"
          aria-label="Search eyewear styles"
          onClick={onSearchClick}
        >
          <SearchIcon size={18} />
        </button>

        <button
          type="button"
          className="trikomi-icon-btn trikomi-icon-btn--cart"
          aria-label={`Shopping bag with ${cartCount} items`}
          onClick={onCartClick}
        >
          <BagIcon size={18} />
          {cartCount > 0 && <span className="trikomi-cart-badge">{cartCount}</span>}
        </button>

        <button
          type="button"
          className="trikomi-avatar-btn"
          aria-label="Account profile"
          onClick={onProfileClick}
        >
          <img src={avatarUrl} alt="User avatar" className="trikomi-avatar-btn__img" />
        </button>

        <button
          type="button"
          className="trikomi-icon-btn trikomi-mobile-menu-btn"
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileMenuOpen}
          onClick={() => setMobileMenuOpen((prev) => !prev)}
        >
          {mobileMenuOpen ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M4 7h16" />
              <path d="M4 12h16" />
              <path d="M4 17h16" />
            </svg>
          )}
        </button>
      </div>

      {mobileMenuOpen && (
        <nav className="trikomi-mobile-nav" aria-label="Mobile Navigation">
          {NAV_ITEMS.map((item) => {
            const isActive = item === activeNav;
            return (
              <button
                key={item}
                type="button"
                className={`trikomi-mobile-nav__link ${isActive ? 'trikomi-mobile-nav__link--active' : ''}`}
                onClick={() => handleSelect(item)}
              >
                {item}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
};
