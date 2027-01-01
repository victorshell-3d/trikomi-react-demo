import React, { useEffect, useMemo, useRef, useState } from 'react';
import { reaction, runInAction } from 'mobx';
import { eyewearStore, type FramePreset } from '@trikomi/core/eyewear';
import { BuilderWorkspace } from './components/BuilderWorkspace';
import { CartDrawer } from './components/CartDrawer';
import { CategoryRail } from './components/CategoryRail';
import { CustomizePanel } from './components/CustomizePanel';
import { ExplorePanel } from './components/ExplorePanel';
import { FooterBar } from './components/FooterBar';
import { TopNav } from './components/TopNav';
import { TryOnStage, type TrackingBackend } from './components/TryOnStage';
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
  type StudioPersistedData,
} from './data/studioStorage';
import {
  CartItem,
  CustomMaterialCombo,
  EyewearCategory,
  EyewearProduct,
  FitAdjustments,
  FrameFinish,
  NavSection,
  StyleFilter,
} from './types/eyewear';
import './styles/trikomi.css';

type CollectionGroup = 'all' | 'acetate' | 'titanium' | 'shield' | 'custom';

const COLLECTION_GROUPS: { id: CollectionGroup; label: string }[] = [
  { id: 'all', label: 'All Curated' },
  { id: 'acetate', label: 'Signature Acetate' },
  { id: 'titanium', label: 'Titanium & Wire' },
  { id: 'shield', label: 'Shield & Sport' },
  { id: 'custom', label: 'Custom Studio' },
];

function resolveComboSpecs(comboId: string | null) {
  const combo = MATERIAL_COMBOS.find((c) => c.id === comboId) ?? MATERIAL_COMBOS[0];
  const frame = FRAME_MATERIALS.find((f) => f.id === combo.frameMaterialId) ?? FRAME_MATERIALS[0];
  const lens = LENS_MATERIALS.find((l) => l.id === combo.lensMaterialId) ?? LENS_MATERIALS[0];
  return { combo, frame, lens };
}

export interface AppProps {
  trackingBackend?: TrackingBackend;
}

export const App: React.FC<AppProps> = ({ trackingBackend = 'mediapipe' }) => {
  const initialDataRef = useRef<StudioPersistedData | null>(null);
  if (!initialDataRef.current) {
    initialDataRef.current = loadOrSeedStudioData();
  }
  const initialData = initialDataRef.current;

  const [customFrames, setCustomFrames] = useState<FramePreset[]>(initialData.customFrames);
  const [customCombos, setCustomCombos] = useState<CustomMaterialCombo[]>(initialData.customCombos);
  const [frameOverrides, setFrameOverrides] = useState<Record<string, FramePreset>>(
    initialData.frameOverrides
  );
  const [comboOverrides, setComboOverrides] = useState<Record<string, CustomMaterialCombo>>(
    initialData.comboOverrides
  );
  const [deletedFrameIds, setDeletedFrameIds] = useState<string[]>(initialData.deletedFrameIds);
  const [deletedComboIds, setDeletedComboIds] = useState<string[]>(initialData.deletedComboIds);

  const allCatalog = useMemo<EyewearProduct[]>(() => {
    const customProducts = customFrames.map((fp, idx) => createProductFromPreset(fp, idx, true));
    const builtInProducts = EYEWEAR_CATALOG.filter((p) => !deletedFrameIds.includes(p.id)).map(
      (p, idx) => {
        const overridden = frameOverrides[p.id];
        return overridden ? createProductFromPreset(overridden, idx, false) : p;
      }
    );
    return [...customProducts, ...builtInProducts];
  }, [customFrames, deletedFrameIds, frameOverrides]);

  const initialProduct =
    allCatalog.find((p) => p.id === initialData.selectedProductId) ?? allCatalog[0];
  const initialCombo = resolveComboSpecs(
    initialData.workspaceState.activeComboId ?? initialProduct.defaultComboId
  );

  const [activeNav, setActiveNav] = useState<NavSection>(initialData.activeNav);
  const [activeCategory, setActiveCategory] = useState<EyewearCategory>(initialData.activeCategory);
  const [activeCollection, setActiveCollection] = useState<CollectionGroup>('all');
  const [activeFilter, setActiveFilter] = useState<StyleFilter>('All');
  const [selectedProduct, setSelectedProduct] = useState<EyewearProduct>(initialProduct);
  const [selectedComboId, setSelectedComboId] = useState<string | null>(
    initialData.workspaceState.activeComboId ?? initialCombo.combo.id
  );
  const [editingComboId, setEditingComboId] = useState<string | null>(
    initialData.workspaceState.activeComboId ?? initialCombo.combo.id
  );
  const [selectedColorHex, setSelectedColorHex] = useState<string>(
    initialData.workspaceState.frameColor || initialCombo.frame.color
  );
  const [selectedFinish, setSelectedFinish] = useState<FrameFinish>(initialData.selectedFinish);
  const [selectedLensId, setSelectedLensId] = useState<string>(
    initialData.workspaceState.lensMaterialId || initialCombo.lens.id
  );
  const [antiReflective, setAntiReflective] = useState<boolean>(initialData.antiReflective);
  const [blueLightFilter, setBlueLightFilter] = useState<boolean>(initialData.blueLightFilter);
  const [fit, setFit] = useState<FitAdjustments>(initialData.fit ?? DEFAULT_FIT);
  const [cartItems, setCartItems] = useState<CartItem[]>(initialData.cartItems);
  const [cartOpen, setCartOpen] = useState<boolean>(false);
  const [wishlistedIds, setWishlistedIds] = useState<string[]>(initialData.wishlistedIds);
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [mobilePanel, setMobilePanel] = useState<'styles' | 'customize' | null>(null);
  const hydratedRef = useRef<boolean>(false);

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  useEffect(() => {
    hydrateEyewearStoreSnapshot(initialData.workspaceState);
    hydratedRef.current = true;
  }, [initialData]);

  const latestPersistRef = useRef<Omit<StudioPersistedData, 'version' | 'workspaceState'>>({
    customFrames,
    customCombos,
    frameOverrides,
    comboOverrides,
    deletedFrameIds,
    deletedComboIds,
    wishlistedIds,
    cartItems,
    activeNav,
    activeCategory,
    selectedProductId: selectedProduct.id,
    selectedFinish,
    antiReflective,
    blueLightFilter,
    fit,
  });

  latestPersistRef.current = {
    customFrames,
    customCombos,
    frameOverrides,
    comboOverrides,
    deletedFrameIds,
    deletedComboIds,
    wishlistedIds,
    cartItems,
    activeNav,
    activeCategory,
    selectedProductId: selectedProduct.id,
    selectedFinish,
    antiReflective,
    blueLightFilter,
    fit,
  };

  const persistTimeoutRef = useRef<number | null>(null);
  const schedulePersist = () => {
    if (!hydratedRef.current) return;
    if (persistTimeoutRef.current !== null) {
      window.clearTimeout(persistTimeoutRef.current);
    }
    persistTimeoutRef.current = window.setTimeout(() => {
      saveStudioData({
        version: 1,
        workspaceState: exportEyewearStoreSnapshot(),
        ...latestPersistRef.current,
      });
    }, 250);
  };

  useEffect(() => {
    schedulePersist();
  }, [
    customFrames,
    customCombos,
    frameOverrides,
    comboOverrides,
    deletedFrameIds,
    deletedComboIds,
    wishlistedIds,
    cartItems,
    activeNav,
    activeCategory,
    selectedProduct.id,
    selectedFinish,
    antiReflective,
    blueLightFilter,
    fit,
  ]);

  useEffect(() => {
    const dispose = reaction(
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
        schedulePersist();
      }
    );
    return () => {
      dispose();
      if (persistTimeoutRef.current !== null) {
        window.clearTimeout(persistTimeoutRef.current);
      }
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((current) => (current === msg ? null : current));
    }, 2600);
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (activeNav === 'My Looks') {
      return allCatalog.filter(
        (item) =>
          (wishlistedIds.includes(item.id) || item.isCustom) &&
          (!q || item.name.toLowerCase().includes(q) || item.material.toLowerCase().includes(q))
      );
    }
    if (activeNav === 'Collections') {
      return allCatalog.filter((item) => {
        const matchesFilter = activeFilter === 'All' || item.styleTag === activeFilter;
        const matchesQuery =
          !q || item.name.toLowerCase().includes(q) || item.material.toLowerCase().includes(q);
        let matchesCollection = true;
        if (activeCollection === 'custom') matchesCollection = Boolean(item.isCustom);
        else if (activeCollection === 'shield')
          matchesCollection = item.category === 'Sport' || item.category === 'Futuristic';
        else if (activeCollection === 'titanium') matchesCollection = item.category === 'Premium';
        else if (activeCollection === 'acetate')
          matchesCollection = item.category === 'Frames' || item.category === 'Sunglasses';
        return matchesFilter && matchesQuery && matchesCollection;
      });
    }
    return allCatalog.filter((item) => {
      const matchesFilter = activeFilter === 'All' || item.styleTag === activeFilter;
      const matchesCategory =
        activeCategory === 'Frames' ? true : item.category === activeCategory || activeFilter !== 'All';
      const matchesQuery = !q || item.name.toLowerCase().includes(q) || item.material.toLowerCase().includes(q);
      return matchesFilter && matchesCategory && matchesQuery;
    });
  }, [activeCategory, activeCollection, activeFilter, activeNav, allCatalog, searchQuery, wishlistedIds]);

  const applyCombo = (comboId: string, silent = false) => {
    const overridden = comboOverrides[comboId];
    if (overridden) {
      handleApplyCustomCombo(overridden, silent);
      return;
    }
    const { combo, frame, lens } = resolveComboSpecs(comboId);
    setSelectedComboId(combo.id);
    setEditingComboId(combo.id);
    setSelectedColorHex(frame.color);
    setSelectedLensId(lens.id);
    eyewearStore.applyMaterialCombo(combo.id);
    if (!silent) {
      showToast(`Applied preset: ${combo.name}`);
    }
  };

  const handleSelectProduct = (product: EyewearProduct) => {
    setSelectedProduct(product);
    const { preset } = product;
    eyewearStore.applyFramePreset(preset.lensPoints, preset.framePoints, preset.rimCenterX, {
      id: preset.id,
      frameMode: preset.frameMode,
      upperBridgePoints: preset.upperBridgePoints,
      templeJoint: preset.templeJoint,
    });
    const preferredComboId = deletedComboIds.includes(product.defaultComboId)
      ? (MATERIAL_COMBOS.find((c) => !deletedComboIds.includes(c.id))?.id ??
        customCombos[0]?.id ??
        product.defaultComboId)
      : product.defaultComboId;
    applyCombo(preferredComboId, true);
  };

  const handleColorChange = (materialId: string, hex: string) => {
    setSelectedComboId(null);
    setSelectedColorHex(hex);
    eyewearStore.setFrameMaterial(materialId);
    eyewearStore.setTempleMaterial(materialId);
  };

  const handleFinishChange = (finish: FrameFinish) => {
    setSelectedComboId(null);
    setSelectedFinish(finish);
    runInAction(() => {
      if (finish === 'Brushed') {
        eyewearStore.setFrameMaterial('brushed-titanium');
      } else if (finish === 'Matte') {
        eyewearStore.setFrameMaterial('carbon-matte');
      } else {
        eyewearStore.setFrameMaterial('obsidian-tr90');
      }
      if (selectedColorHex) {
        eyewearStore.frameColor = selectedColorHex;
      }
    });
  };

  const handleLensChange = (lensId: string) => {
    setSelectedComboId(null);
    setSelectedLensId(lensId);
    setBlueLightFilter(lensId === 'blue-light');
    if (lensId === 'cr39-ar') setAntiReflective(true);
    eyewearStore.setLensMaterial(lensId);
  };

  const handleToggleAntiReflective = (enabled: boolean) => {
    setAntiReflective(enabled);
    const nextLens = enabled ? (blueLightFilter ? 'blue-light' : 'cr39-ar') : (blueLightFilter ? 'blue-light' : 'photochromic-grey');
    setSelectedComboId(null);
    setSelectedLensId(nextLens);
    eyewearStore.setLensMaterial(nextLens);
    showToast(enabled ? 'Anti-Reflective Nano Coat enabled' : 'Anti-Reflective Nano Coat disabled');
  };

  const handleToggleBlueLightFilter = (enabled: boolean) => {
    setBlueLightFilter(enabled);
    const nextLens = enabled ? 'blue-light' : (antiReflective ? 'cr39-ar' : 'photochromic-grey');
    setSelectedComboId(null);
    setSelectedLensId(nextLens);
    eyewearStore.setLensMaterial(nextLens);
    showToast(enabled ? 'Digital Blue-Light Shield enabled' : 'Digital Blue-Light Shield disabled');
  };

  const handleFitChange = (key: keyof FitAdjustments, value: number) => {
    setFit((prev) => ({ ...prev, [key]: value }));
    if (key === 'width') {
      eyewearStore.lensWidth = Math.round((value - fit.bridge - 20) / 2);
    } else if (key === 'bridge') {
      eyewearStore.bridgeWidth = value;
    } else if (key === 'temple') {
      eyewearStore.templeLength = value;
    } else if (key === 'height') {
      eyewearStore.lensHeight = value;
    }
  };

  const handleToggleWishlistById = (productId: string) => {
    const target = allCatalog.find((p) => p.id === productId);
    const targetName = target?.name ?? 'Frame';
    setWishlistedIds((prev) => {
      const exists = prev.includes(productId);
      showToast(exists ? `Removed ${targetName} from My Looks` : `Saved ${targetName} to My Looks`);
      return exists ? prev.filter((id) => id !== productId) : [...prev, productId];
    });
  };

  const handleToggleWishlist = () => {
    handleToggleWishlistById(selectedProduct.id);
  };

  const handleSaveCustomFrame = (name: string) => {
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
    const nextFrames = [newPreset, ...customFrames];
    setCustomFrames(nextFrames);
    eyewearStore.activeFrameId = newPreset.id;
    const createdProduct = createProductFromPreset(newPreset, 0, true);
    setSelectedProduct(createdProduct);
    setWishlistedIds((prev) => (prev.includes(newPreset.id) ? prev : [newPreset.id, ...prev]));
    showToast(`Saved custom frame "${name}" locally`);
  };

  const handleDeleteFrame = (frameId: string) => {
    if (allCatalog.length <= 1) {
      showToast('At least one frame must remain in catalog');
      return;
    }
    const target = allCatalog.find((p) => p.id === frameId);
    const isCustom = customFrames.some((f) => f.id === frameId);
    if (isCustom) {
      setCustomFrames((prev) => prev.filter((f) => f.id !== frameId));
    } else {
      setDeletedFrameIds((prev) => (prev.includes(frameId) ? prev : [...prev, frameId]));
      setFrameOverrides((prev) => {
        const next = { ...prev };
        delete next[frameId];
        return next;
      });
    }
    setWishlistedIds((prev) => prev.filter((id) => id !== frameId));
    if (selectedProduct.id === frameId) {
      const remaining = allCatalog.filter((p) => p.id !== frameId);
      if (remaining[0]) {
        handleSelectProduct(remaining[0]);
      }
    }
    showToast(`Deleted ${target?.name ?? 'frame'} from local studio`);
  };

  const handleUpdateFrame = (frameId: string) => {
    const target = allCatalog.find((p) => p.id === frameId);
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
    const isCustom = customFrames.some((f) => f.id === frameId);
    if (isCustom) {
      setCustomFrames((prev) => prev.map((f) => (f.id === frameId ? updatedPreset : f)));
    } else {
      setFrameOverrides((prev) => ({ ...prev, [frameId]: updatedPreset }));
    }
    setSelectedProduct(createProductFromPreset(updatedPreset, 0, isCustom));
    showToast(`Updated "${updatedPreset.name}"`);
  };

  const handleSaveCustomCombo = (name: string) => {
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
    setCustomCombos((prev) => [newCombo, ...prev]);
    setSelectedComboId(newCombo.id);
    setEditingComboId(newCombo.id);
    eyewearStore.activeComboId = newCombo.id;
    showToast(`Saved material preset "${name}" locally`);
  };

  const handleUpdateCombo = (comboId: string) => {
    const existingCustom = customCombos.find((c) => c.id === comboId);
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
      setCustomCombos((prev) => prev.map((c) => (c.id === comboId ? updatedCombo : c)));
    } else {
      setComboOverrides((prev) => ({ ...prev, [comboId]: updatedCombo }));
    }
    setSelectedComboId(comboId);
    setEditingComboId(comboId);
    eyewearStore.activeComboId = comboId;
    showToast(`Updated preset "${comboName}"`);
  };

  const handleApplyCustomCombo = (combo: CustomMaterialCombo, silent = false) => {
    runInAction(() => {
      eyewearStore.setFrameMaterial(combo.frameMaterialId);
      eyewearStore.setTempleMaterial(combo.templeMaterialId);
      eyewearStore.setLensMaterial(combo.lensMaterialId);
      if (combo.frameColor) eyewearStore.frameColor = combo.frameColor;
      if (combo.lensTint) eyewearStore.lensTint = combo.lensTint;
      if (typeof combo.lensOpacity === 'number') eyewearStore.lensOpacity = combo.lensOpacity;
      eyewearStore.activeComboId = combo.id;
    });
    setSelectedComboId(combo.id);
    setEditingComboId(combo.id);
    setSelectedColorHex(eyewearStore.frameColor);
    setSelectedLensId(combo.lensMaterialId);
    if (!silent) {
      showToast(`Applied preset: ${combo.name}`);
    }
  };

  const handleDeleteCombo = (comboId: string) => {
    const isCustom = customCombos.some((c) => c.id === comboId);
    if (isCustom) {
      setCustomCombos((prev) => prev.filter((c) => c.id !== comboId));
    } else {
      setDeletedComboIds((prev) => (prev.includes(comboId) ? prev : [...prev, comboId]));
      setComboOverrides((prev) => {
        const next = { ...prev };
        delete next[comboId];
        return next;
      });
    }
    if (selectedComboId === comboId) {
      setSelectedComboId(null);
      eyewearStore.activeComboId = null;
    }
    if (editingComboId === comboId) {
      setEditingComboId(null);
    }
    showToast('Deleted material preset from local studio');
  };

  const handleResetLocalStorage = () => {
    const fresh = resetStudioStorage();
    setCustomFrames(fresh.customFrames);
    setCustomCombos(fresh.customCombos);
    setFrameOverrides(fresh.frameOverrides);
    setComboOverrides(fresh.comboOverrides);
    setDeletedFrameIds(fresh.deletedFrameIds);
    setDeletedComboIds(fresh.deletedComboIds);
    setWishlistedIds(fresh.wishlistedIds);
    setCartItems(fresh.cartItems);
    setSelectedFinish(fresh.selectedFinish);
    setAntiReflective(fresh.antiReflective);
    setBlueLightFilter(fresh.blueLightFilter);
    setFit(fresh.fit);
    setSelectedProduct(EYEWEAR_CATALOG[0]);
    setSelectedComboId(fresh.workspaceState.activeComboId);
    setEditingComboId(fresh.workspaceState.activeComboId);
    setSelectedColorHex(fresh.workspaceState.frameColor);
    setSelectedLensId(fresh.workspaceState.lensMaterialId);
    setActiveCollection('all');
    setActiveFilter('All');
    hydrateEyewearStoreSnapshot(fresh.workspaceState);
    showToast('Reset local storage to factory defaults');
  };

  const handleAddToCart = () => {
    const comboName =
      customCombos.find((c) => c.id === selectedComboId)?.name ??
      MATERIAL_COMBOS.find((c) => c.id === selectedComboId)?.name ??
      'Custom Studio';
    const itemKey = `${selectedProduct.id}|${comboName}|${selectedFinish}|${selectedLensId}|${antiReflective}|${blueLightFilter}|${fit.width}-${fit.bridge}-${fit.temple}`;
    setCartItems((prev) => {
      const existing = prev.find((item) => item.id === itemKey);
      if (existing) {
        return prev.map((item) =>
          item.id === itemKey ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      const nextItem: CartItem = {
        id: itemKey,
        productId: selectedProduct.id,
        name: selectedProduct.name,
        comboId: selectedComboId,
        comboName,
        finish: selectedFinish,
        lensId: selectedLensId,
        antiReflective,
        blueLightFilter,
        fit: { ...fit },
        price: selectedProduct.price,
        quantity: 1,
      };
      return [nextItem, ...prev];
    });
    showToast(`Added ${selectedProduct.name} (${selectedFinish}) to bag`);
  };

  const handleUpdateCartQty = (itemId: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) =>
          item.id === itemId ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveCartItem = (itemId: string) => {
    setCartItems((prev) => prev.filter((item) => item.id !== itemId));
    showToast('Removed item from bag');
  };

  const handleClearCart = () => {
    setCartItems([]);
    showToast('Cleared studio bag');
  };

  return (
    <div className="trikomi-app">
      <div className="trikomi-backdrop" aria-hidden="true">
        <div className="trikomi-backdrop__glow trikomi-backdrop__glow--top" />
        <div className="trikomi-backdrop__glow trikomi-backdrop__glow--bottom" />
        <div className="trikomi-backdrop__glow trikomi-backdrop__glow--center" />
        <svg
          className="trikomi-backdrop__ribbons"
          viewBox="0 0 1440 810"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="silverArc1" x1="650" y1="0" x2="1200" y2="600" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#f2f5ff" stopOpacity="0.85" />
              <stop offset="28%" stopColor="#9ca3c9" stopOpacity="0.45" />
              <stop offset="65%" stopColor="#2c2b4a" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#06060b" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="silverArc2" x1="0" y1="680" x2="620" y2="520" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#e4e9fa" stopOpacity="0.7" />
              <stop offset="40%" stopColor="#7c82a8" stopOpacity="0.35" />
              <stop offset="85%" stopColor="#1b1c30" stopOpacity="0.1" />
              <stop offset="100%" stopColor="#06060b" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="bottomRim" x1="900" y1="810" x2="1440" y2="660" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#8b7aff" stopOpacity="0.35" />
              <stop offset="50%" stopColor="#dce2f7" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#161728" stopOpacity="0" />
            </linearGradient>
            <filter id="softBlur" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="16" />
            </filter>
          </defs>
          <path d="M 1180 -80 C 960 60, 920 340, 1080 560 C 1180 700, 1340 760, 1520 740" stroke="url(#silverArc1)" strokeWidth="115" strokeLinecap="round" filter="url(#softBlur)" />
          <path d="M 1155 -60 C 955 75, 920 335, 1070 545" stroke="rgba(255,255,255,0.42)" strokeWidth="2.5" />
          <path d="M -80 760 C 120 620, 380 570, 590 730 C 660 785, 720 820, 760 850" stroke="url(#silverArc2)" strokeWidth="130" strokeLinecap="round" filter="url(#softBlur)" />
          <path d="M -40 725 C 165 615, 395 620, 560 820" stroke="rgba(235,240,255,0.35)" strokeWidth="2" />
          <path d="M 920 830 C 1120 700, 1310 645, 1490 695" stroke="url(#bottomRim)" strokeWidth="2.5" />
          <path d="M 960 845 C 1140 730, 1320 680, 1480 725" stroke="rgba(124,92,255,0.22)" strokeWidth="24" filter="url(#softBlur)" />
        </svg>
      </div>

      <TopNav
        activeNav={activeNav}
        onSelectNav={(nav) => {
          setActiveNav(nav);
          if (nav === 'Collections') {
            setActiveCollection('all');
            setActiveFilter('All');
          } else if (nav === 'Eyewear Studio') {
            setActiveCategory('Frames');
          }
          showToast(`Switched to ${nav}`);
        }}
        cartCount={cartCount}
        onSearchClick={() => setSearchOpen((prev) => !prev)}
        onCartClick={() => setCartOpen(true)}
      />

      {activeNav === 'Builder' ? (
        <BuilderWorkspace
          product={selectedProduct}
          fit={fit}
          customFrames={customFrames}
          customCombos={customCombos}
          frameOverrides={frameOverrides}
          comboOverrides={comboOverrides}
          deletedFrameIds={deletedFrameIds}
          deletedComboIds={deletedComboIds}
          editingComboId={editingComboId}
          onSelectCombo={(id) => applyCombo(id)}
          onSaveCustomFrame={handleSaveCustomFrame}
          onUpdateFrame={handleUpdateFrame}
          onDeleteFrame={handleDeleteFrame}
          onSaveCustomCombo={handleSaveCustomCombo}
          onUpdateCombo={handleUpdateCombo}
          onApplyCustomCombo={handleApplyCustomCombo}
          onDeleteCombo={handleDeleteCombo}
          onResetLocalStorage={handleResetLocalStorage}
          onSwitchToTryOn={() => {
            const matchedProduct = allCatalog.find((p) => p.id === eyewearStore.activeFrameId);
            if (matchedProduct) {
              setSelectedProduct(matchedProduct);
            }
            setFit({
              width: Math.min(150, Math.max(126, Math.round(eyewearStore.lensWidth * 2 + eyewearStore.bridgeWidth + 20))),
              bridge: Math.min(24, Math.max(14, Math.round(eyewearStore.bridgeWidth))),
              temple: Math.min(155, Math.max(135, Math.round(eyewearStore.templeLength))),
              height: Math.min(54, Math.max(36, Math.round(eyewearStore.lensHeight))),
            });
            setSelectedComboId(eyewearStore.activeComboId);
            if (eyewearStore.activeComboId) {
              setEditingComboId(eyewearStore.activeComboId);
            }
            setSelectedColorHex(eyewearStore.frameColor);
            setSelectedLensId(eyewearStore.lensMaterialId);
            setActiveNav('Eyewear Studio');
            showToast('Switched to Eyewear Studio');
          }}
          onToast={showToast}
        />
      ) : (
        <div className="trikomi-workspace">
          <div className="trikomi-panel-toggles" role="toolbar" aria-label="Studio Panels">
            <button
              type="button"
              className={`trikomi-panel-toggle-btn ${mobilePanel === 'styles' ? 'trikomi-panel-toggle-btn--active' : ''}`}
              onClick={() => setMobilePanel((prev) => (prev === 'styles' ? null : 'styles'))}
            >
              {mobilePanel === 'styles' ? 'Close Styles ×' : 'Styles'}
            </button>
            <button
              type="button"
              className={`trikomi-panel-toggle-btn ${mobilePanel === 'customize' ? 'trikomi-panel-toggle-btn--active' : ''}`}
              onClick={() => setMobilePanel((prev) => (prev === 'customize' ? null : 'customize'))}
            >
              {mobilePanel === 'customize' ? 'Close Customize ×' : 'Customize'}
            </button>
          </div>

          {activeNav === 'Collections' && (
            <div className="trikomi-collections-bar" role="tablist" aria-label="Curated Collections">
              {COLLECTION_GROUPS.map((grp) => (
                <button
                  key={grp.id}
                  type="button"
                  role="tab"
                  aria-selected={activeCollection === grp.id}
                  className={`trikomi-pill ${activeCollection === grp.id ? 'trikomi-pill--active' : ''}`}
                  onClick={() => setActiveCollection(grp.id)}
                >
                  {grp.label}
                </button>
              ))}
            </div>
          )}

          <div
            className={`trikomi-drawer-group trikomi-drawer-group--left ${mobilePanel === 'styles' ? 'is-open' : ''}`}
          >
            <CategoryRail
              activeCategory={activeCategory}
              onSelectCategory={(cat) => {
                setActiveCategory(cat);
                setActiveFilter('All');
              }}
            />

            <ExplorePanel
              products={filteredProducts}
              selectedProductId={selectedProduct.id}
              activeFilter={activeFilter}
              totalStylesCount={allCatalog.length}
              titleOverride={
                activeNav === 'My Looks'
                  ? `My Looks (${filteredProducts.length})`
                  : activeNav === 'Collections'
                    ? 'Collections'
                    : 'Explore Styles'
              }
              emptyMessage={
                activeNav === 'My Looks'
                  ? 'No saved looks yet. Click ♥ on any frame or save a custom build in Builder.'
                  : 'No eyewear styles match your current filter.'
              }
              wishlistedIds={wishlistedIds}
              searchOpen={searchOpen}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onFilterChange={setActiveFilter}
              onSelectProduct={handleSelectProduct}
              onToggleWishlistId={handleToggleWishlistById}
              onDeleteProduct={handleDeleteFrame}
              onBrowseAll={() => {
                setActiveNav('Eyewear Studio');
                setActiveCategory('Frames');
                setActiveFilter('All');
                setSearchQuery('');
              }}
              onExplorePremium={() => {
                setActiveNav('Collections');
                setActiveCollection('titanium');
                setActiveFilter('All');
                showToast('Exploring Titanium & Premium Collection');
              }}
            />
          </div>

          <TryOnStage
            product={selectedProduct}
            fit={fit}
            trackingBackend={trackingBackend}
            onSnapshotCaptured={showToast}
          />

          <div
            className={`trikomi-drawer-group trikomi-drawer-group--right ${mobilePanel === 'customize' ? 'is-open' : ''}`}
          >
            <CustomizePanel
              product={selectedProduct}
              selectedComboId={selectedComboId}
              editingComboId={editingComboId}
              customCombos={customCombos}
              comboOverrides={comboOverrides}
              deletedComboIds={deletedComboIds}
              selectedColorHex={selectedColorHex}
              selectedFinish={selectedFinish}
              selectedLensId={selectedLensId}
              antiReflective={antiReflective}
              blueLightFilter={blueLightFilter}
              fit={fit}
              isWishlisted={wishlistedIds.includes(selectedProduct.id)}
              onComboChange={(id) => applyCombo(id)}
              onApplyCustomCombo={handleApplyCustomCombo}
              onSaveCustomCombo={handleSaveCustomCombo}
              onUpdateCombo={handleUpdateCombo}
              onDeleteCombo={handleDeleteCombo}
              onColorChange={handleColorChange}
              onFinishChange={handleFinishChange}
              onLensTintChange={handleLensChange}
              onToggleAntiReflective={handleToggleAntiReflective}
              onToggleBlueLightFilter={handleToggleBlueLightFilter}
              onFitChange={handleFitChange}
              onAddToCart={handleAddToCart}
              onToggleWishlist={handleToggleWishlist}
            />
          </div>
        </div>
      )}

      {activeNav !== 'Builder' && <FooterBar />}

      <CartDrawer
        open={cartOpen}
        items={cartItems}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={handleClearCart}
        onCheckout={() => {
          setCartOpen(false);
          showToast(`Reserved ${cartCount} studio configuration(s) locally`);
        }}
      />

      {toastMessage && (
        <div className="trikomi-toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </div>
  );
};

export default App;
