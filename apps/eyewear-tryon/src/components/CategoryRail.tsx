import { For } from '@trikomi/core/ui';
import { CATEGORIES } from '../data/eyewearData';
import { eyewearTryOnStore } from '../store';
import { CategoryIcon } from './Icons';

export const CategoryRail = () => (
  <aside class="trikomi-rail" aria-label="Eyewear Categories">
    <For each={() => CATEGORIES} key={(c) => c}>
      {(category) => (
        <button
          type="button"
          class={() => `trikomi-rail__item ${eyewearTryOnStore.activeCategory === category ? 'trikomi-rail__item--active' : ''}`}
          onClick={() => eyewearTryOnStore.setActiveCategory(category)}
          aria-pressed={() => String(eyewearTryOnStore.activeCategory === category)}
        >
          <span class="trikomi-rail__icon">
            <CategoryIcon category={category} size={20} />
          </span>
          <span class="trikomi-rail__label">{category}</span>
        </button>
      )}
    </For>
  </aside>
);
