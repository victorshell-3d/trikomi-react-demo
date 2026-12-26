import { For, Show } from '@trikomi/core/ui';
import { STYLE_FILTERS } from '../data/eyewearData';
import { eyewearTryOnStore } from '../store';
import { EyewearSvg } from './EyewearSvg';

export const ExplorePanel = () => {
  const getTitle = () =>
    eyewearTryOnStore.activeNav === 'My Looks'
      ? `My Looks (${eyewearTryOnStore.filteredProducts.length})`
      : eyewearTryOnStore.activeNav === 'Collections'
        ? 'Collections'
        : 'Explore Styles';

  const getEmptyMessage = () =>
    eyewearTryOnStore.activeNav === 'My Looks'
      ? 'No saved looks yet. Click ♥ on any frame or save a custom build in Builder.'
      : 'No eyewear styles match your current filter.';

  return (
    <section class="trikomi-explore-wrapper" aria-label={getTitle}>
      <div class="trikomi-glass-panel trikomi-explore">
        <div class="trikomi-explore__header">
          <h2 class="trikomi-explore__title">{getTitle}</h2>
          <button
            type="button"
            class="trikomi-explore__count-btn"
            onClick={() => eyewearTryOnStore.setActiveFilter('All')}
          >
            {() => `${eyewearTryOnStore.allCatalog.length} styles `}
            <span aria-hidden="true">›</span>
          </button>
        </div>

        <Show when={() => eyewearTryOnStore.searchOpen}>
          <input
            type="search"
            value={() => eyewearTryOnStore.searchQuery}
            onInput={(e) => {
              if (e.target instanceof HTMLInputElement) eyewearTryOnStore.setSearchQuery(e.target.value);
            }}
            placeholder="Search styles…"
            aria-label="Search eyewear styles"
            style={{
              width: '100%',
              padding: '7px 12px',
              borderRadius: '10px',
              background: 'rgba(16, 17, 28, 0.72)',
              border: '1px solid rgba(255, 255, 255, 0.14)',
              color: '#f5f6fc',
              fontSize: '12px',
              outline: 'none',
            }}
          />
        </Show>

        <div class="trikomi-filter-pills" role="tablist" aria-label="Style Filters">
          <For each={() => STYLE_FILTERS} key={(f) => f}>
            {(filter) => (
              <button
                type="button"
                role="tab"
                aria-selected={() => String(eyewearTryOnStore.activeFilter === filter)}
                class={() => `trikomi-pill ${eyewearTryOnStore.activeFilter === filter ? 'trikomi-pill--active' : ''}`}
                onClick={() => eyewearTryOnStore.setActiveFilter(filter)}
              >
                {filter}
              </button>
            )}
          </For>
        </div>

        <div class="trikomi-style-grid">
          <Show
            when={() => eyewearTryOnStore.filteredProducts.length > 0}
            fallback={() => (
              <div class="trikomi-empty-state">
                <p>{getEmptyMessage}</p>
                <button
                  type="button"
                  class="trikomi-pill trikomi-pill--active"
                  onClick={() => eyewearTryOnStore.browseAll()}
                >
                  Browse All Styles
                </button>
              </div>
            )}
          >
            <For each={() => eyewearTryOnStore.filteredProducts} key={(p) => p.id}>
              {(product) => (
                <div class="trikomi-style-card-wrap">
                  <button
                    type="button"
                    class={() => `trikomi-style-card ${eyewearTryOnStore.selectedProduct.id === product.id ? 'trikomi-style-card--selected' : ''}`}
                    onClick={() => eyewearTryOnStore.selectProduct(product)}
                    aria-label={`Try on ${product.name}`}
                    aria-pressed={() => String(eyewearTryOnStore.selectedProduct.id === product.id)}
                    title={product.name}
                  >
                    <Show when={() => Boolean(product.isCustom)}>
                      <span class="trikomi-custom-tag">Custom</span>
                    </Show>
                    <Show when={() => eyewearTryOnStore.selectedProduct.id === product.id}>
                      <span class="trikomi-style-card__check" aria-hidden="true">✓</span>
                    </Show>
                    <svg viewBox={product.preset.svgViewBox} class="trikomi-style-card__svg" aria-hidden="true">
                      <For each={() => product.preset.thumbPaths} key={(_tp, idx) => String(idx)}>
                        {(tp) => (
                          <path
                            d={tp.d}
                            fill={tp.role === 'lens' ? '#94a8c4' : '#0a0b0f'}
                            fill-opacity={tp.role === 'lens' ? '0.88' : '1'}
                            stroke={tp.role === 'lens' ? 'none' : 'rgba(255, 255, 255, 0.35)'}
                            stroke-width={tp.role === 'lens' ? '0' : '0.7'}
                          />
                        )}
                      </For>
                    </svg>
                  </button>
                  <button
                    type="button"
                    class={() => `trikomi-card-fav-btn ${eyewearTryOnStore.wishlistedIds.includes(product.id) ? 'active' : ''}`}
                    aria-label={() =>
                      eyewearTryOnStore.wishlistedIds.includes(product.id)
                        ? `Remove ${product.name} from My Looks`
                        : `Save ${product.name} to My Looks`
                    }
                    title={() =>
                      eyewearTryOnStore.wishlistedIds.includes(product.id)
                        ? 'Remove from My Looks'
                        : 'Save to My Looks'
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      eyewearTryOnStore.toggleWishlistById(product.id);
                    }}
                  >
                    {() => (eyewearTryOnStore.wishlistedIds.includes(product.id) ? '♥' : '♡')}
                  </button>
                  <button
                    type="button"
                    class="trikomi-card-delete-btn"
                    aria-label={`Delete frame ${product.name}`}
                    title={`Delete ${product.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      eyewearTryOnStore.deleteFrame(product.id);
                    }}
                  >
                    ×
                  </button>
                </div>
              )}
            </For>
          </Show>
        </div>

        <div class="trikomi-promo-card" onClick={() => eyewearTryOnStore.explorePremium()}>
          <div class="trikomi-promo-card__visual" aria-hidden="true">
            <EyewearSvg
              shape="aviator"
              frameColor="#181822"
              lensColor="#12121b"
              lensOpacity={0.72}
              finish="Glossy"
              class="trikomi-promo-card__svg"
            />
          </div>
          <div class="trikomi-promo-card__content">
            <h3 class="trikomi-promo-card__title">
              Premium
              <br />
              Collection
            </h3>
            <button
              type="button"
              class="trikomi-promo-card__cta"
              onClick={(e) => {
                e.stopPropagation();
                eyewearTryOnStore.explorePremium();
              }}
            >
              Explore <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
