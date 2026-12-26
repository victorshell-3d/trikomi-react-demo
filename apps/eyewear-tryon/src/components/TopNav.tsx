import { For, Show } from '@trikomi/core/ui';
import { NAV_ITEMS } from '../data/eyewearData';
import { eyewearTryOnStore } from '../store';
import { BagIcon, BrandLogoMark, SearchIcon } from './Icons';

export interface TopNavProps {
  avatarUrl?: string;
}

export const TopNav = ({
  avatarUrl = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80',
}: TopNavProps) => (
  <header class="trikomi-topnav">
    <div class="trikomi-topnav__left">
      <a
        href="#studio"
        class="trikomi-brand"
        onClick={(e) => {
          e.preventDefault();
          eyewearTryOnStore.setActiveNav('Eyewear Studio');
        }}
      >
        <BrandLogoMark class="trikomi-brand__mark" size={28} />
        <span class="trikomi-brand__name">TRIKOMI</span>
      </a>

      <nav class="trikomi-nav" aria-label="Primary Navigation">
        <For each={() => NAV_ITEMS} key={(item) => item}>
          {(item) => (
            <button
              type="button"
              class={() => `trikomi-nav__link ${eyewearTryOnStore.activeNav === item ? 'trikomi-nav__link--active' : ''}`}
              onClick={() => eyewearTryOnStore.setActiveNav(item)}
            >
              {item}
            </button>
          )}
        </For>
      </nav>
    </div>

    <div class="trikomi-topnav__actions">
      <button
        type="button"
        class="trikomi-icon-btn"
        aria-label="Search eyewear styles"
        onClick={() => eyewearTryOnStore.toggleSearch()}
      >
        <SearchIcon size={18} />
      </button>

      <button
        type="button"
        class="trikomi-icon-btn trikomi-icon-btn--cart"
        aria-label={() => `Shopping bag with ${eyewearTryOnStore.cartCount} items`}
        onClick={() => eyewearTryOnStore.setCartOpen(true)}
      >
        <BagIcon size={18} />
        <Show when={() => eyewearTryOnStore.cartCount > 0}>
          <span class="trikomi-cart-badge">{() => eyewearTryOnStore.cartCount}</span>
        </Show>
      </button>

      <button type="button" class="trikomi-avatar-btn" aria-label="Account profile">
        <img src={avatarUrl} alt="User avatar" class="trikomi-avatar-btn__img" />
      </button>
    </div>
  </header>
);
