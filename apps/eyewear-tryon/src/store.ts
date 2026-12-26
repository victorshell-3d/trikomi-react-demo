import { makeAutoObservable, reaction, runInAction } from 'mobx';
import { eyewearStore, type FramePreset } from '@trikomi/core/eyewear';
import {
  createProductFromPreset,
  DEFAULT_FIT,
  EYEWEAR_CATALOG,
  FRAME_MATERIALS,
  LENS_MATERIALS,
  MATERIAL_COMBOS,
} from './data/eyewearData';
import {
  buildFrameThumbSvg,
  exportEyewearStoreSnapshot,
  hydrateEyewearStoreSnapshot,
  loadOrSeedStudioData,
  resetStudioStorage,
  saveStudioData,
} from './data/studioStorage';
import type {
  CartItem,
  CustomMaterialCombo,
  EyewearCategory,
  EyewearProduct,
  FitAdjustments,
  FrameFinish,
  NavSection,
  StyleFilter,
} from './types/eyewear';

export type CollectionGroup = 'all' | 'acetate' | 'titanium' | 'shield' | 'custom';

export const COLLECTION_GROUPS: { id: CollectionGroup; label: string }[] = [
  { id: 'all', label: 'All Curated' },
  { id: 'acetate', label: 'Signature Acetate' },
  { id: 'titanium', label: 'Titanium & Wire' },
  { id: 'shield', label: 'Shield & Sport' },
  { id: 'custom', label: 'Custom Studio' },
];

export function resolveComboSpecs(comboId: string | null) {
  const combo = MATERIAL_COMBOS.find((c) => c.id === comboId) ?? MATERIAL_COMBOS[0];
  const frame = FRAME_MATERIALS.find((f) => f.id === combo.frameMaterialId) ?? FRAME_MATERIALS[0];
  const lens = LENS_MATERIALS.find((l) => l.id === combo.lensMaterialId) ?? LENS_MATERIALS[0];
  return { combo, frame, lens };
}

export class EyewearTryOnStore {
  customFrames: FramePreset[];
  customCombos: CustomMaterialCombo[];
  frameOverrides: Record<string, FramePreset>;
  comboOverrides: Record<string, CustomMaterialCombo>;
  deletedFrameIds: string[];
  deletedComboIds: string[];

  activeNav: NavSection;
  activeCategory: EyewearCategory;
  activeCollection: CollectionGroup = 'all';
  activeFilter: StyleFilter = 'All';
  selectedProduct: EyewearProduct;
  selectedComboId: string | null;
  editingComboId: string | null;
  selectedColorHex: string;
  selectedFinish: FrameFinish;
  selectedLensId: string;
  antiReflective: boolean;
  blueLightFilter: boolean;
  fit: FitAdjustments;
  cartItems: CartItem[];
  cartOpen = false;
  wishlistedIds: string[];
  searchOpen = false;
  searchQuery = '';
  toastMessage: string | null = null;
  activeCustomizerTab: 'Customize' | 'Lens' | 'Frames' = 'Customize';
  isAutoRotating = false;
  isZoomed = false;
  isTryOnActive = false;

  private hydrated = false;
  private persistTimer: number | null = null;
  private toastTimer: number | null = null;
  private coreReactionDisposer: (() => void) | null = null;

  constructor() {
    const initialData = loadOrSeedStudioData();
    this.customFrames = initialData.customFrames;
    this.customCombos = initialData.customCombos;
    this.frameOverrides = initialData.frameOverrides;
    this.comboOverrides = initialData.comboOverrides;
    this.deletedFrameIds = initialData.deletedFrameIds;
    this.deletedComboIds = initialData.deletedComboIds;
    this.wishlistedIds = initialData.wishlistedIds;
    this.cartItems = initialData.cartItems;
    this.activeNav = initialData.activeNav;
    this.activeCategory = initialData.activeCategory;
    this.selectedFinish = initialData.selectedFinish;
    this.antiReflective = initialData.antiReflective;
    this.blueLightFilter = initialData.blueLightFilter;
    this.fit = initialData.fit ?? { ...DEFAULT_FIT };

    const catalog = this.buildCatalog();
    const initialProduct =
      catalog.find((p) => p.id === initialData.selectedProductId) ?? catalog[0];
    const initialCombo = resolveComboSpecs(
      initialData.workspaceState.activeComboId ?? initialProduct.defaultComboId
    );

    this.selectedProduct = initialProduct;
    this.selectedComboId = initialData.workspaceState.activeComboId ?? initialCombo.combo.id;
    this.editingComboId = initialData.workspaceState.activeComboId ?? initialCombo.combo.id;
    this.selectedColorHex = initialData.workspaceState.frameColor || initialCombo.frame.color;
    this.selectedLensId = initialData.workspaceState.lensMaterialId || initialCombo.lens.id;

    makeAutoObservable<EyewearTryOnStore, 'hydrated' | 'persistTimer' | 'toastTimer' | 'coreReactionDisposer'>(
      this,
      {
        hydrated: false,
        persistTimer: false,
        toastTimer: false,
        coreReactionDisposer: false,
      },
      { autoBind: true }
    );

    hydrateEyewearStoreSnapshot(initialData.workspaceState);
    this.hydrated = true;
  }

  startPersistence(): () => void {
    if (this.coreReactionDisposer) return this.coreReactionDisposer;
    this.coreReactionDisposer = reaction(
      () => [
        eyewearStore.pointsVersion,
        eyewearStore.frameMaterialId,
        eyewearStore.templeMaterialId,
        eyewearStore.lensMaterialId,
        eyewearStore.activeComboId,
        eyewearStore.activeFrameId,
        eyewearStore.activeTempleId,
        eyewearStore.lensWidth,
        eyewearStore.lensHeight,
        eyewearStore.bridgeWidth,
        eyewearStore.rimThickness,
        eyewearStore.templeLength,
        eyewearStore.frameCrop,
        eyewearStore.frameColor,
        eyewearStore.lensTint,
        eyewearStore.lensOpacity,
        eyewearStore.frameMode,
      ],
      () => {
        this.schedulePersist();
      }
    );
    return () => {
      this.stopPersistence();
    };
  }

  stopPersistence(): void {
    if (this.coreReactionDisposer) {
      this.coreReactionDisposer();
      this.coreReactionDisposer = null;
    }
    if (this.persistTimer !== null) {
      window.clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
  }

  private buildCatalog(): EyewearProduct[] {
    const customProducts = this.customFrames.map((fp, idx) => createProductFromPreset(fp, idx, true));
    const builtInProducts = EYEWEAR_CATALOG.filter((p) => !this.deletedFrameIds.includes(p.id)).map(
      (p, idx) => {
        const overridden = this.frameOverrides[p.id];
        return overridden ? createProductFromPreset(overridden, idx, false) : p;
      }
    );
    return [...customProducts, ...builtInProducts];
  }

  get allCatalog(): EyewearProduct[] {
    return this.buildCatalog();
  }

  get cartCount(): number {
    return this.cartItems.reduce((sum, item) => sum + item.quantity, 0);
  }

  get filteredProducts(): EyewearProduct[] {
    const q = this.searchQuery.trim().toLowerCase();
    const catalog = this.allCatalog;
    if (this.activeNav === 'My Looks') {
      return catalog.filter(
        (item) =>
          (this.wishlistedIds.includes(item.id) || item.isCustom) &&
          (!q || item.name.toLowerCase().includes(q) || item.material.toLowerCase().includes(q))
      );
    }
    if (this.activeNav === 'Collections') {
      return catalog.filter((item) => {
        const matchesFilter = this.activeFilter === 'All' || item.styleTag === this.activeFilter;
        const matchesQuery =
          !q || item.name.toLowerCase().includes(q) || item.material.toLowerCase().includes(q);
        let matchesCollection = true;
        if (this.activeCollection === 'custom') matchesCollection = Boolean(item.isCustom);
        else if (this.activeCollection === 'shield')
          matchesCollection = item.category === 'Sport' || item.category === 'Futuristic';
        else if (this.activeCollection === 'titanium') matchesCollection = item.category === 'Premium';
        else if (this.activeCollection === 'acetate')
          matchesCollection = item.category === 'Frames' || item.category === 'Sunglasses';
        return matchesFilter && matchesQuery && matchesCollection;
      });
    }
    return catalog.filter((item) => {
      const matchesFilter = this.activeFilter === 'All' || item.styleTag === this.activeFilter;
      const matchesCategory =
        this.activeCategory === 'Frames'
          ? true
          : item.category === this.activeCategory || this.activeFilter !== 'All';
      const matchesQuery =
        !q || item.name.toLowerCase().includes(q) || item.material.toLowerCase().includes(q);
      return matchesFilter && matchesCategory && matchesQuery;
    });
  }

  get cartPayload() {
    return {
      productId: this.selectedProduct.id,
      name: this.selectedProduct.name,
      comboId: this.selectedComboId,
      finish: this.selectedFinish,
      colorHex: this.selectedColorHex,
      lensId: this.selectedLensId,
      antiReflective: this.antiReflective,
      blueLightFilter: this.blueLightFilter,
      fit: { ...this.fit },
      price: this.selectedProduct.price,
      cartCount: this.cartCount,
      items: this.cartItems.map((item) => ({
        ...item,
        fit: { ...item.fit },
      })),
    };
  }

  private schedulePersist(): void {
    if (!this.hydrated || typeof window === 'undefined') return;
    if (this.persistTimer !== null) {
      window.clearTimeout(this.persistTimer);
    }
    this.persistTimer = window.setTimeout(() => {
      saveStudioData({
        version: 1,
        workspaceState: exportEyewearStoreSnapshot(),
        customFrames: this.customFrames,
        customCombos: this.customCombos,
        frameOverrides: this.frameOverrides,
        comboOverrides: this.comboOverrides,
        deletedFrameIds: this.deletedFrameIds,
        deletedComboIds: this.deletedComboIds,
        wishlistedIds: this.wishlistedIds,
        cartItems: this.cartItems,
        activeNav: this.activeNav,
        activeCategory: this.activeCategory,
        selectedProductId: this.selectedProduct.id,
        selectedFinish: this.selectedFinish,
        antiReflective: this.antiReflective,
        blueLightFilter: this.blueLightFilter,
        fit: this.fit,
      });
    }, 250);
  }

  showToast(msg: string): void {
    this.toastMessage = msg;
    if (typeof window === 'undefined') return;
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
    }
    this.toastTimer = window.setTimeout(() => {
      runInAction(() => {
        if (this.toastMessage === msg) {
          this.toastMessage = null;
        }
      });
    }, 2600);
  }

  setActiveNav(nav: NavSection): void {
    this.activeNav = nav;
    if (nav === 'Collections') {
      this.activeCollection = 'all';
      this.activeFilter = 'All';
    } else if (nav === 'Eyewear Studio') {
      this.activeCategory = 'Frames';
    }
    this.showToast(`Switched to ${nav}`);
    this.schedulePersist();
  }

  setActiveCategory(cat: EyewearCategory): void {
    this.activeCategory = cat;
    this.activeFilter = 'All';
    this.schedulePersist();
  }

  setActiveCollection(collection: CollectionGroup): void {
    this.activeCollection = collection;
  }

  setActiveFilter(filter: StyleFilter): void {
    this.activeFilter = filter;
  }

  setCustomizerTab(tab: 'Customize' | 'Lens' | 'Frames'): void {
    this.activeCustomizerTab = tab;
  }

  toggleAutoRotate(): void {
    this.isAutoRotating = !this.isAutoRotating;
  }

  toggleZoom(): void {
    this.isZoomed = !this.isZoomed;
  }

  toggleTryOn(): void {
    this.isTryOnActive = !this.isTryOnActive;
    this.showToast(this.isTryOnActive ? 'Starting AR Try-On…' : 'Returned to 3D Studio view');
  }

  toggleSearch(): void {
    this.searchOpen = !this.searchOpen;
  }

  setSearchQuery(query: string): void {
    this.searchQuery = query;
  }

  setCartOpen(open: boolean): void {
    this.cartOpen = open;
  }

  browseAll(): void {
    this.activeNav = 'Eyewear Studio';
    this.activeCategory = 'Frames';
    this.activeFilter = 'All';
    this.searchQuery = '';
    this.schedulePersist();
  }

  explorePremium(): void {
    this.activeNav = 'Collections';
    this.activeCollection = 'titanium';
    this.activeFilter = 'All';
    this.showToast('Exploring Titanium & Premium Collection');
    this.schedulePersist();
  }

  switchToTryOn(): void {
    const matchedProduct = this.allCatalog.find((p) => p.id === eyewearStore.activeFrameId);
    if (matchedProduct) {
      this.selectedProduct = matchedProduct;
    }
    this.fit = {
      width: Math.min(
        150,
        Math.max(126, Math.round(eyewearStore.lensWidth * 2 + eyewearStore.bridgeWidth + 20))
      ),
      bridge: Math.min(24, Math.max(14, Math.round(eyewearStore.bridgeWidth))),
      temple: Math.min(155, Math.max(135, Math.round(eyewearStore.templeLength))),
      height: Math.min(54, Math.max(36, Math.round(eyewearStore.lensHeight))),
    };
    this.selectedComboId = eyewearStore.activeComboId;
    if (eyewearStore.activeComboId) {
      this.editingComboId = eyewearStore.activeComboId;
    }
    this.selectedColorHex = eyewearStore.frameColor;
    this.selectedLensId = eyewearStore.lensMaterialId;
    this.activeNav = 'Eyewear Studio';
    this.showToast('Switched to Eyewear Studio');
    this.schedulePersist();
  }

  applyCombo(comboId: string, silent = false): void {
    const overridden = this.comboOverrides[comboId];
    if (overridden) {
      this.applyCustomCombo(overridden, silent);
      return;
    }
    const { combo, frame, lens } = resolveComboSpecs(comboId);
    this.selectedComboId = combo.id;
    this.editingComboId = combo.id;
    this.selectedColorHex = frame.color;
    this.selectedLensId = lens.id;
    eyewearStore.applyMaterialCombo(combo.id);
    if (!silent) {
      this.showToast(`Applied preset: ${combo.name}`);
    }
    this.schedulePersist();
  }

  selectProduct(product: EyewearProduct): void {
    this.selectedProduct = product;
    const { preset } = product;
    eyewearStore.applyFramePreset(preset.lensPoints, preset.framePoints, preset.rimCenterX, {
      id: preset.id,
      frameMode: preset.frameMode,
      upperBridgePoints: preset.upperBridgePoints,
      templeJoint: preset.templeJoint,
    });
    const preferredComboId = this.deletedComboIds.includes(product.defaultComboId)
      ? (MATERIAL_COMBOS.find((c) => !this.deletedComboIds.includes(c.id))?.id ??
        this.customCombos[0]?.id ??
        product.defaultComboId)
      : product.defaultComboId;
    this.applyCombo(preferredComboId, true);
    this.schedulePersist();
  }

  setColor(materialId: string, hex: string): void {
    this.selectedComboId = null;
    this.selectedColorHex = hex;
    eyewearStore.setFrameMaterial(materialId);
    eyewearStore.setTempleMaterial(materialId);
    this.schedulePersist();
  }

  setFinish(finish: FrameFinish): void {
    this.selectedComboId = null;
    this.selectedFinish = finish;
    runInAction(() => {
      if (finish === 'Brushed') {
        eyewearStore.setFrameMaterial('brushed-titanium');
      } else if (finish === 'Matte') {
        eyewearStore.setFrameMaterial('carbon-matte');
      } else {
        eyewearStore.setFrameMaterial('obsidian-tr90');
      }
      if (this.selectedColorHex) {
        eyewearStore.frameColor = this.selectedColorHex;
      }
    });
    this.schedulePersist();
  }

  setLens(lensId: string): void {
    this.selectedComboId = null;
    this.selectedLensId = lensId;
    this.blueLightFilter = lensId === 'blue-light';
    if (lensId === 'cr39-ar') this.antiReflective = true;
    eyewearStore.setLensMaterial(lensId);
    this.schedulePersist();
  }

  toggleAntiReflective(enabled: boolean): void {
    this.antiReflective = enabled;
    const nextLens = enabled
      ? this.blueLightFilter
        ? 'blue-light'
        : 'cr39-ar'
      : this.blueLightFilter
        ? 'blue-light'
        : 'photochromic-grey';
    this.selectedComboId = null;
    this.selectedLensId = nextLens;
    eyewearStore.setLensMaterial(nextLens);
    this.showToast(enabled ? 'Anti-Reflective Nano Coat enabled' : 'Anti-Reflective Nano Coat disabled');
    this.schedulePersist();
  }

  toggleBlueLightFilter(enabled: boolean): void {
    this.blueLightFilter = enabled;
    const nextLens = enabled
      ? 'blue-light'
      : this.antiReflective
        ? 'cr39-ar'
        : 'photochromic-grey';
    this.selectedComboId = null;
    this.selectedLensId = nextLens;
    eyewearStore.setLensMaterial(nextLens);
    this.showToast(enabled ? 'Digital Blue-Light Shield enabled' : 'Digital Blue-Light Shield disabled');
    this.schedulePersist();
  }

  setFitValue(key: keyof FitAdjustments, value: number): void {
    this.fit = { ...this.fit, [key]: value };
    if (key === 'width') {
      eyewearStore.lensWidth = Math.round((value - this.fit.bridge - 20) / 2);
    } else if (key === 'bridge') {
      eyewearStore.bridgeWidth = value;
    } else if (key === 'temple') {
      eyewearStore.templeLength = value;
    } else if (key === 'height') {
      eyewearStore.lensHeight = value;
    }
    this.schedulePersist();
  }

  toggleWishlistById(productId: string): void {
    const target = this.allCatalog.find((p) => p.id === productId);
    const targetName = target?.name ?? 'Frame';
    const exists = this.wishlistedIds.includes(productId);
    this.wishlistedIds = exists
      ? this.wishlistedIds.filter((id) => id !== productId)
      : [...this.wishlistedIds, productId];
    this.showToast(exists ? `Removed ${targetName} from My Looks` : `Saved ${targetName} to My Looks`);
    this.schedulePersist();
  }

  toggleWishlist(): void {
    this.toggleWishlistById(this.selectedProduct.id);
  }

  saveCustomFrame(name: string): void {
    const { svgViewBox, thumbPaths } = buildFrameThumbSvg(
      eyewearStore.lensPoints,
      eyewearStore.framePoints,
      eyewearStore.presetRimCenterX,
      eyewearStore.frameMode
    );
    const newPreset: FramePreset = {
      id: `custom-frame-${Date.now()}`,
      name,
      svgViewBox,
      thumbPaths,
      lensPoints: eyewearStore.lensPoints.map((p) => ({ ...p })),
      framePoints: eyewearStore.framePoints.map((p) => ({ ...p })),
      rimCenterX: eyewearStore.presetRimCenterX ?? 34,
      frameMode: eyewearStore.frameMode,
      templeJoint: eyewearStore.templeJoint ? { ...eyewearStore.templeJoint } : undefined,
      upperBridgePoints: eyewearStore.upperBridgePoints
        ? eyewearStore.upperBridgePoints.map((p) => ({ ...p }))
        : undefined,
    };
    this.customFrames = [newPreset, ...this.customFrames];
    eyewearStore.activeFrameId = newPreset.id;
    this.selectedProduct = createProductFromPreset(newPreset, 0, true);
    if (!this.wishlistedIds.includes(newPreset.id)) {
      this.wishlistedIds = [newPreset.id, ...this.wishlistedIds];
    }
    this.showToast(`Saved custom frame "${name}" locally`);
    this.schedulePersist();
  }

  deleteFrame(frameId: string): void {
    const catalog = this.allCatalog;
    if (catalog.length <= 1) {
      this.showToast('At least one frame must remain in catalog');
      return;
    }
    const target = catalog.find((p) => p.id === frameId);
    const isCustom = this.customFrames.some((f) => f.id === frameId);
    if (isCustom) {
      this.customFrames = this.customFrames.filter((f) => f.id !== frameId);
    } else {
      if (!this.deletedFrameIds.includes(frameId)) {
        this.deletedFrameIds = [...this.deletedFrameIds, frameId];
      }
      const nextOverrides = { ...this.frameOverrides };
      delete nextOverrides[frameId];
      this.frameOverrides = nextOverrides;
    }
    this.wishlistedIds = this.wishlistedIds.filter((id) => id !== frameId);
    if (this.selectedProduct.id === frameId) {
      const remaining = this.allCatalog.filter((p) => p.id !== frameId);
      if (remaining[0]) {
        this.selectProduct(remaining[0]);
      }
    }
    this.showToast(`Deleted ${target?.name ?? 'frame'} from local studio`);
    this.schedulePersist();
  }

  updateFrame(frameId: string): void {
    const target = this.allCatalog.find((p) => p.id === frameId);
    if (!target) return;
    const { svgViewBox, thumbPaths } = buildFrameThumbSvg(
      eyewearStore.lensPoints,
      eyewearStore.framePoints,
      eyewearStore.presetRimCenterX,
      eyewearStore.frameMode
    );
    const updatedPreset: FramePreset = {
      ...target.preset,
      svgViewBox,
      thumbPaths,
      lensPoints: eyewearStore.lensPoints.map((p) => ({ ...p })),
      framePoints: eyewearStore.framePoints.map((p) => ({ ...p })),
      rimCenterX: eyewearStore.presetRimCenterX ?? target.preset.rimCenterX,
      frameMode: eyewearStore.frameMode,
      templeJoint: eyewearStore.templeJoint ? { ...eyewearStore.templeJoint } : undefined,
      upperBridgePoints: eyewearStore.upperBridgePoints
        ? eyewearStore.upperBridgePoints.map((p) => ({ ...p }))
        : undefined,
    };
    const isCustom = this.customFrames.some((f) => f.id === frameId);
    if (isCustom) {
      this.customFrames = this.customFrames.map((f) => (f.id === frameId ? updatedPreset : f));
    } else {
      this.frameOverrides = { ...this.frameOverrides, [frameId]: updatedPreset };
    }
    this.selectedProduct = createProductFromPreset(updatedPreset, 0, isCustom);
    this.showToast(`Updated "${updatedPreset.name}"`);
    this.schedulePersist();
  }

  saveCustomCombo(name: string): void {
    const newCombo: CustomMaterialCombo = {
      id: `custom-combo-${Date.now()}`,
      name,
      frameMaterialId: eyewearStore.frameMaterialId,
      templeMaterialId: eyewearStore.templeMaterialId,
      lensMaterialId: eyewearStore.lensMaterialId,
      frameColor: eyewearStore.frameColor,
      lensTint: eyewearStore.lensTint,
      lensOpacity: eyewearStore.lensOpacity,
      isCustom: true,
    };
    this.customCombos = [newCombo, ...this.customCombos];
    this.selectedComboId = newCombo.id;
    this.editingComboId = newCombo.id;
    eyewearStore.activeComboId = newCombo.id;
    this.showToast(`Saved material preset "${name}" locally`);
    this.schedulePersist();
  }

  updateCombo(comboId: string): void {
    const existingCustom = this.customCombos.find((c) => c.id === comboId);
    const existingBuiltIn = MATERIAL_COMBOS.find((c) => c.id === comboId);
    const comboName = existingCustom?.name ?? existingBuiltIn?.name;
    if (!comboName) return;

    const updatedCombo: CustomMaterialCombo = {
      id: comboId,
      name: comboName,
      frameMaterialId: eyewearStore.frameMaterialId,
      templeMaterialId: eyewearStore.templeMaterialId,
      lensMaterialId: eyewearStore.lensMaterialId,
      frameColor: eyewearStore.frameColor,
      lensTint: eyewearStore.lensTint,
      lensOpacity: eyewearStore.lensOpacity,
      isCustom: true,
    };
    if (existingCustom) {
      this.customCombos = this.customCombos.map((c) => (c.id === comboId ? updatedCombo : c));
    } else {
      this.comboOverrides = { ...this.comboOverrides, [comboId]: updatedCombo };
    }
    this.selectedComboId = comboId;
    this.editingComboId = comboId;
    eyewearStore.activeComboId = comboId;
    this.showToast(`Updated preset "${comboName}"`);
    this.schedulePersist();
  }

  applyCustomCombo(combo: CustomMaterialCombo, silent = false): void {
    runInAction(() => {
      eyewearStore.setFrameMaterial(combo.frameMaterialId);
      eyewearStore.setTempleMaterial(combo.templeMaterialId);
      eyewearStore.setLensMaterial(combo.lensMaterialId);
      if (combo.frameColor) eyewearStore.frameColor = combo.frameColor;
      if (combo.lensTint) eyewearStore.lensTint = combo.lensTint;
      if (typeof combo.lensOpacity === 'number') eyewearStore.lensOpacity = combo.lensOpacity;
      eyewearStore.activeComboId = combo.id;
    });
    this.selectedComboId = combo.id;
    this.editingComboId = combo.id;
    this.selectedColorHex = eyewearStore.frameColor;
    this.selectedLensId = combo.lensMaterialId;
    if (!silent) {
      this.showToast(`Applied preset: ${combo.name}`);
    }
    this.schedulePersist();
  }

  deleteCombo(comboId: string): void {
    const isCustom = this.customCombos.some((c) => c.id === comboId);
    if (isCustom) {
      this.customCombos = this.customCombos.filter((c) => c.id !== comboId);
    } else {
      if (!this.deletedComboIds.includes(comboId)) {
        this.deletedComboIds = [...this.deletedComboIds, comboId];
      }
      const nextOverrides = { ...this.comboOverrides };
      delete nextOverrides[comboId];
      this.comboOverrides = nextOverrides;
    }
    if (this.selectedComboId === comboId) {
      this.selectedComboId = null;
      eyewearStore.activeComboId = null;
    }
    if (this.editingComboId === comboId) {
      this.editingComboId = null;
    }
    this.showToast('Deleted material preset from local studio');
    this.schedulePersist();
  }

  resetLocalStorage(): void {
    const fresh = resetStudioStorage();
    this.customFrames = fresh.customFrames;
    this.customCombos = fresh.customCombos;
    this.frameOverrides = fresh.frameOverrides;
    this.comboOverrides = fresh.comboOverrides;
    this.deletedFrameIds = fresh.deletedFrameIds;
    this.deletedComboIds = fresh.deletedComboIds;
    this.wishlistedIds = fresh.wishlistedIds;
    this.cartItems = fresh.cartItems;
    this.selectedFinish = fresh.selectedFinish;
    this.antiReflective = fresh.antiReflective;
    this.blueLightFilter = fresh.blueLightFilter;
    this.fit = fresh.fit;
    this.selectedProduct = EYEWEAR_CATALOG[0];
    this.selectedComboId = fresh.workspaceState.activeComboId;
    this.editingComboId = fresh.workspaceState.activeComboId;
    this.selectedColorHex = fresh.workspaceState.frameColor;
    this.selectedLensId = fresh.workspaceState.lensMaterialId;
    this.activeCollection = 'all';
    this.activeFilter = 'All';
    hydrateEyewearStoreSnapshot(fresh.workspaceState);
    this.showToast('Reset local storage to factory defaults');
  }

  addToCart(): void {
    const comboName =
      this.customCombos.find((c) => c.id === this.selectedComboId)?.name ??
      MATERIAL_COMBOS.find((c) => c.id === this.selectedComboId)?.name ??
      'Custom Studio';
    const itemKey = `${this.selectedProduct.id}|${comboName}|${this.selectedFinish}|${this.selectedLensId}|${this.antiReflective}|${this.blueLightFilter}|${this.fit.width}-${this.fit.bridge}-${this.fit.temple}`;
    const existing = this.cartItems.find((item) => item.id === itemKey);
    if (existing) {
      this.cartItems = this.cartItems.map((item) =>
        item.id === itemKey ? { ...item, quantity: item.quantity + 1 } : item
      );
    } else {
      const nextItem: CartItem = {
        id: itemKey,
        productId: this.selectedProduct.id,
        name: this.selectedProduct.name,
        comboId: this.selectedComboId,
        comboName,
        finish: this.selectedFinish,
        lensId: this.selectedLensId,
        antiReflective: this.antiReflective,
        blueLightFilter: this.blueLightFilter,
        fit: { ...this.fit },
        price: this.selectedProduct.price,
        quantity: 1,
      };
      this.cartItems = [nextItem, ...this.cartItems];
    }
    this.showToast(`Added ${this.selectedProduct.name} (${this.selectedFinish}) to bag`);
    this.schedulePersist();
  }

  updateCartQty(itemId: string, delta: number): void {
    this.cartItems = this.cartItems
      .map((item) => (item.id === itemId ? { ...item, quantity: item.quantity + delta } : item))
      .filter((item) => item.quantity > 0);
    this.schedulePersist();
  }

  removeCartItem(itemId: string): void {
    this.cartItems = this.cartItems.filter((item) => item.id !== itemId);
    this.showToast('Removed item from bag');
    this.schedulePersist();
  }

  clearCart(): void {
    this.cartItems = [];
    this.showToast('Cleared studio bag');
    this.schedulePersist();
  }

  checkout(): void {
    this.cartOpen = false;
    this.showToast(`Reserved ${this.cartCount} studio configuration(s) locally`);
  }
}

export const eyewearTryOnStore = new EyewearTryOnStore();
