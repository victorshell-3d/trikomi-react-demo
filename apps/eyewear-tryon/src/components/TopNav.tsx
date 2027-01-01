import React from 'react';
import { NAV_ITEMS } from '../data/eyewearData';
import { NavSection } from '../types/eyewear';
import { BagIcon, SearchIcon } from './Icons';

export interface TopNavProps {
  activeNav: NavSection;
  onSelectNav: (nav: NavSection) => void;
  cartCount: number;
  onSearchClick: () => void;
  onCartClick: () => void;
  avatarUrl?: string;
}

export const TopNav: React.FC<TopNavProps> = ({
  activeNav,
  onSelectNav,
  cartCount,
  onSearchClick,
  onCartClick,
  avatarUrl = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80',
}) => {
  return (
    <header className="trikomi-topnav">
      <div className="trikomi-topnav__left">
        <a
          href="#studio"
          className="trikomi-brand"
          onClick={(e) => {
            e.preventDefault();
            onSelectNav('Eyewear Studio');
          }}
        >
          <img
            src={`${import.meta.env.BASE_URL}logos/eyewear.png`}
            className="trikomi-brand__mark"
            style={{ height: '28px', width: 'auto', objectFit: 'contain' }}
            alt="Eyewear Logo"
          />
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
                onClick={() => onSelectNav(item)}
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

        <button type="button" className="trikomi-avatar-btn" aria-label="Account profile" title="Account profile (demo only)">
          <img src={avatarUrl} alt="User avatar" className="trikomi-avatar-btn__img" />
        </button>
      </div>
    </header>
  );
};
