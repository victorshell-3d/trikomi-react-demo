import { makeAutoObservable } from 'mobx';
import { eyewearStore, FRAME_PRESETS } from '@trikomi/core/eyewear';

export type CatalogTab = 'frames' | 'materials' | 'tune';
export type FrameCategory = 'all' | 'dual' | 'double-bridge' | 'monoshield' | 'half-rim' | 'rimless';
export type ViewMode = '2d' | 'split' | '3d' | 'studio';

export class EyewearUiStore {
  viewMode: ViewMode = '3d';
  activeTab: CatalogTab = 'frames';
  catalogOpen = true;
  searchQuery = '';
  category: FrameCategory = 'all';
  toastMessage: string | null = null;

  private toastTimer: number | undefined;

  constructor() {
    makeAutoObservable(this);
  }

  get activePreset() {
    return FRAME_PRESETS.find((p) => p.id === eyewearStore.activeFrameId);
  }

  get filteredPresets() {
    const q = this.searchQuery.trim().toLowerCase();
    return FRAME_PRESETS.filter((fp) => {
      const mode = fp.frameMode ?? 'dual';
      if (this.category !== 'all' && mode !== this.category) return false;
      if (q && !fp.name.toLowerCase().includes(q) && !fp.id.toLowerCase().includes(q)) return false;
      return true;
    });
  }

  /** Serialized configuration payload suitable for Shopify / WooCommerce cart metadata. */
  get cartPayload() {
    return {
      frameId: eyewearStore.activeFrameId,
      frameName: this.activePreset?.name ?? eyewearStore.activeFrameId,
      frameMode: eyewearStore.frameMode,
      frameMaterialId: eyewearStore.frameMaterialId,
      templeMaterialId: eyewearStore.templeMaterialId,
      lensMaterialId: eyewearStore.lensMaterialId,
      frameColor: eyewearStore.frameColor,
      lensTint: eyewearStore.lensTint,
      lensOpacity: eyewearStore.lensOpacity,
      lensWidth: eyewearStore.lensWidth,
      lensHeight: eyewearStore.lensHeight,
      bridgeWidth: eyewearStore.bridgeWidth,
      templeLength: eyewearStore.templeLength,
    };
  }

  setViewMode(mode: ViewMode): void {
    this.viewMode = mode;
  }

  setActiveTab(tab: CatalogTab): void {
    this.activeTab = tab;
  }

  toggleCatalog(): void {
    this.catalogOpen = !this.catalogOpen;
  }

  setSearchQuery(query: string): void {
    this.searchQuery = query;
  }

  setCategory(category: FrameCategory): void {
    this.category = category;
  }

  showToast(msg: string): void {
    this.toastMessage = msg;
    if (this.toastTimer !== undefined) {
      window.clearTimeout(this.toastTimer);
    }
    this.toastTimer = window.setTimeout(() => {
      if (this.toastMessage === msg) this.clearToast();
    }, 2600);
  }

  clearToast(): void {
    this.toastMessage = null;
  }
}

export const eyewearUiStore = new EyewearUiStore();
export { eyewearStore };
