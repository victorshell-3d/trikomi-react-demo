/**
 * Conversion Manifest (VanillaAddonContract) for `eyewear-builder`.
 * Pure TypeScript metadata — zero React imports.
 * Verified against `src/store.ts` by `tests/architecture.test.ts`.
 */
export const uiManifest = {
  kind: 'eyewear',
  title: 'Trikomi Eyewear Studio',
  description: 'Standalone HTML/CSS/JS procedural eyewear studio powered by MobX autorun() and @trikomi/core.',
  mountId: 'eyewear-3d-mount',
  envMap: '../shared-assets/environments/eb628d46-c968-42e2-b343-198f28fe4b5d.webp',
  storeExport: 'eyewearUiStore',
  controls: [
    { type: 'button', id: 'btn-toggle-catalog', label: 'Toggle Catalog', action: 'toggleCatalog' },
    { type: 'button', id: 'btn-frames-tab', label: 'Frames', action: 'setActiveTab' },
    { type: 'search', id: 'catalog-search', label: 'Search frame styles', bind: 'searchQuery', action: 'setSearchQuery' },
    { type: 'category', id: 'filter-pills', label: 'Category', bind: 'category', action: 'setCategory' },
    { type: 'button', id: 'btn-view-mode', label: 'View Mode', bind: 'viewMode', action: 'setViewMode' },
    { type: 'button', id: 'btn-save', label: 'Save design', action: 'saveDesign', variant: 'primary' },
  ],
};
