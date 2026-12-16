import React from 'react';
import { CATEGORIES } from '../data/eyewearData';
import { EyewearCategory } from '../types/eyewear';
import { CategoryIcon } from './Icons';

export interface CategoryRailProps {
  activeCategory: EyewearCategory;
  onSelectCategory: (category: EyewearCategory) => void;
}

export const CategoryRail: React.FC<CategoryRailProps> = ({
  activeCategory,
  onSelectCategory,
}) => {
  return (
    <aside className="trikomi-rail" aria-label="Eyewear Categories">
      {CATEGORIES.map((category) => {
        const isActive = category === activeCategory;
        return (
          <button
            key={category}
            type="button"
            className={`trikomi-rail__item ${isActive ? 'trikomi-rail__item--active' : ''}`}
            onClick={() => onSelectCategory(category)}
            aria-pressed={isActive}
          >
            <span className="trikomi-rail__icon">
              <CategoryIcon category={category} size={20} />
            </span>
            <span className="trikomi-rail__label">{category}</span>
          </button>
        );
      })}
    </aside>
  );
};
