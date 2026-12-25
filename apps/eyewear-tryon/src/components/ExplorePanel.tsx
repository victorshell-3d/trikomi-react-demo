import React from 'react';
import { STYLE_FILTERS } from '../data/eyewearData';
import { EyewearProduct, StyleFilter } from '../types/eyewear';
import { EyewearSvg } from './EyewearSvg';

export interface ExplorePanelProps {
  products: EyewearProduct[];
  selectedProductId: string;
  activeFilter: StyleFilter;
  totalStylesCount?: number;
  titleOverride?: string;
  emptyMessage?: string;
  wishlistedIds?: string[];
  searchOpen?: boolean;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  onFilterChange: (filter: StyleFilter) => void;
  onSelectProduct: (product: EyewearProduct) => void;
  onToggleWishlistId?: (productId: string) => void;
  onDeleteProduct?: (productId: string) => void;
  onBrowseAll?: () => void;
  onExplorePremium: () => void;
}

export const ExplorePanel: React.FC<ExplorePanelProps> = ({
  products,
  selectedProductId,
  activeFilter,
  totalStylesCount = 6,
  titleOverride = 'Explore Styles',
  emptyMessage,
  wishlistedIds = [],
  searchOpen = false,
  searchQuery = '',
  onSearchChange,
  onFilterChange,
  onSelectProduct,
  onToggleWishlistId,
  onDeleteProduct,
  onBrowseAll,
  onExplorePremium,
}) => {
  return (
    <section className="trikomi-explore-wrapper" aria-label={titleOverride}>
      <div className="trikomi-glass-panel trikomi-explore">
        <div className="trikomi-explore__header">
          <h2 className="trikomi-explore__title">{titleOverride}</h2>
          <button
            type="button"
            className="trikomi-explore__count-btn"
            onClick={() => onFilterChange('All')}
          >
            {totalStylesCount} styles <span aria-hidden="true">›</span>
          </button>
        </div>

        {searchOpen && onSearchChange && (
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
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
        )}

        <div className="trikomi-filter-pills" role="tablist" aria-label="Style Filters">
          {STYLE_FILTERS.map((filter) => {
            const isActive = filter === activeFilter;
            return (
              <button
                key={filter}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`trikomi-pill ${isActive ? 'trikomi-pill--active' : ''}`}
                onClick={() => onFilterChange(filter)}
              >
                {filter}
              </button>
            );
          })}
        </div>

        <div className="trikomi-style-grid">
          {products.length === 0 ? (
            <div className="trikomi-empty-state">
              <p>{emptyMessage ?? 'No matching eyewear styles found.'}</p>
              {onBrowseAll && (
                <button
                  type="button"
                  className="trikomi-pill trikomi-pill--active"
                  onClick={onBrowseAll}
                >
                  Browse All Styles
                </button>
              )}
            </div>
          ) : (
            products.map((product) => {
              const isSelected = product.id === selectedProductId;
              const isFav = wishlistedIds.includes(product.id);
              return (
                <div key={product.id} className="trikomi-style-card-wrap">
                  <button
                    type="button"
                    className={`trikomi-style-card ${isSelected ? 'trikomi-style-card--selected' : ''}`}
                    onClick={() => onSelectProduct(product)}
                    aria-label={`Try on ${product.name}`}
                    aria-pressed={isSelected}
                    title={product.name}
                  >
                    {product.isCustom && <span className="trikomi-custom-tag">Custom</span>}
                    {isSelected && (
                      <span className="trikomi-style-card__check" aria-hidden="true">
                        ✓
                      </span>
                    )}
                    <svg
                      viewBox={product.preset.svgViewBox}
                      className="trikomi-style-card__svg"
                      aria-hidden="true"
                    >
                      {product.preset.thumbPaths.map((tp, idx) => (
                        <path
                          key={idx}
                          d={tp.d}
                          fill={tp.role === 'lens' ? '#94a8c4' : '#0a0b0f'}
                          fillOpacity={tp.role === 'lens' ? 0.88 : 1}
                          stroke={tp.role === 'lens' ? 'none' : 'rgba(255, 255, 255, 0.35)'}
                          strokeWidth={tp.role === 'lens' ? 0 : 0.7}
                        />
                      ))}
                    </svg>
                  </button>
                  {onToggleWishlistId && (
                    <button
                      type="button"
                      className={`trikomi-card-fav-btn ${isFav ? 'active' : ''}`}
                      aria-label={isFav ? `Remove ${product.name} from My Looks` : `Save ${product.name} to My Looks`}
                      title={isFav ? 'Remove from My Looks' : 'Save to My Looks'}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleWishlistId(product.id);
                      }}
                    >
                      {isFav ? '♥' : '♡'}
                    </button>
                  )}
                  {onDeleteProduct && (
                    <button
                      type="button"
                      className="trikomi-card-delete-btn"
                      aria-label={`Delete frame ${product.name}`}
                      title={`Delete ${product.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteProduct(product.id);
                      }}
                    >
                      ×
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="trikomi-promo-card" onClick={onExplorePremium}>
          <div className="trikomi-promo-card__visual" aria-hidden="true">
            <EyewearSvg
              shape="aviator"
              frameColor="#181822"
              lensColor="#12121b"
              lensOpacity={0.72}
              finish="Glossy"
              className="trikomi-promo-card__svg"
            />
          </div>
          <div className="trikomi-promo-card__content">
            <h3 className="trikomi-promo-card__title">
              Premium
              <br />
              Collection
            </h3>
            <button
              type="button"
              className="trikomi-promo-card__cta"
              onClick={(e) => {
                e.stopPropagation();
                onExplorePremium();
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
