import React, { useEffect, useMemo, useState } from 'react';
import { eyewearStore } from '@trikomi/core/eyewear';
import { BuilderWorkspace } from './components/BuilderWorkspace';
import { CategoryRail } from './components/CategoryRail';
import { CustomizePanel } from './components/CustomizePanel';
import { ExplorePanel } from './components/ExplorePanel';
import { FooterBar } from './components/FooterBar';
import { TopNav } from './components/TopNav';
import { TryOnStage } from './components/TryOnStage';
import {
  DEFAULT_FIT,
  EYEWEAR_CATALOG,
  FRAME_MATERIALS,
  LENS_MATERIALS,
  MATERIAL_COMBOS,
} from './data/eyewearData';
import {
  EyewearCategory,
  EyewearProduct,
  FitAdjustments,
  FrameFinish,
  NavSection,
  StyleFilter,
} from './types/eyewear';
import './styles/trikomi.css';

function resolveComboSpecs(comboId: string | null) {
  const combo = MATERIAL_COMBOS.find((c) => c.id === comboId) ?? MATERIAL_COMBOS[0];
  const frame = FRAME_MATERIALS.find((f) => f.id === combo.frameMaterialId) ?? FRAME_MATERIALS[0];
  const lens = LENS_MATERIALS.find((l) => l.id === combo.lensMaterialId) ?? LENS_MATERIALS[0];
  return { combo, frame, lens };
}

function syncProductToStore(product: EyewearProduct, comboId: string) {
  const { preset } = product;
  eyewearStore.applyFramePreset(preset.lensPoints, preset.framePoints, preset.rimCenterX, {
    id: preset.id,
    frameMode: preset.frameMode,
    upperBridgePoints: preset.upperBridgePoints,
    templeJoint: preset.templeJoint,
  });
  eyewearStore.applyMaterialCombo(comboId);
}

export const App: React.FC = () => {
  const initialCombo = resolveComboSpecs(EYEWEAR_CATALOG[0].defaultComboId);

  const [activeNav, setActiveNav] = useState<NavSection>('Eyewear Studio');
  const [activeCategory, setActiveCategory] = useState<EyewearCategory>('Frames');
  const [activeFilter, setActiveFilter] = useState<StyleFilter>('All');
  const [selectedProduct, setSelectedProduct] = useState<EyewearProduct>(EYEWEAR_CATALOG[0]);
  const [selectedComboId, setSelectedComboId] = useState<string | null>(initialCombo.combo.id);
  const [selectedColorHex, setSelectedColorHex] = useState<string>(initialCombo.frame.color);
  const [selectedFinish, setSelectedFinish] = useState<FrameFinish>('Glossy');
  const [selectedLensId, setSelectedLensId] = useState<string>(initialCombo.lens.id);
  const [antiReflective, setAntiReflective] = useState<boolean>(true);
  const [blueLightFilter, setBlueLightFilter] = useState<boolean>(false);
  const [fit, setFit] = useState<FitAdjustments>(DEFAULT_FIT);
  const [cartCount, setCartCount] = useState<number>(0);
  const [wishlistedIds, setWishlistedIds] = useState<string[]>([]);
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    syncProductToStore(EYEWEAR_CATALOG[0], EYEWEAR_CATALOG[0].defaultComboId);
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((current) => (current === msg ? null : current));
    }, 2600);
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (activeNav === 'My Looks' && wishlistedIds.length > 0) {
      return EYEWEAR_CATALOG.filter(
        (item) => wishlistedIds.includes(item.id) && (!q || item.name.toLowerCase().includes(q))
      );
    }
    return EYEWEAR_CATALOG.filter((item) => {
      const matchesFilter = activeFilter === 'All' || item.styleTag === activeFilter;
      const matchesCategory =
        activeCategory === 'Frames' ? true : item.category === activeCategory || activeFilter !== 'All';
      const matchesQuery = !q || item.name.toLowerCase().includes(q) || item.material.toLowerCase().includes(q);
      return matchesFilter && matchesCategory && matchesQuery;
    });
  }, [activeCategory, activeFilter, activeNav, searchQuery, wishlistedIds]);

  const applyCombo = (comboId: string, silent = false) => {
    const { combo, frame, lens } = resolveComboSpecs(comboId);
    setSelectedComboId(combo.id);
    setSelectedColorHex(frame.color);
    setSelectedLensId(lens.id);
    eyewearStore.applyMaterialCombo(combo.id);
    if (!silent) {
      showToast(`Applied preset: ${combo.name}`);
    }
  };

  const handleSelectProduct = (product: EyewearProduct) => {
    setSelectedProduct(product);
    const { combo, frame, lens } = resolveComboSpecs(product.defaultComboId);
    setSelectedComboId(combo.id);
    setSelectedColorHex(frame.color);
    setSelectedLensId(lens.id);
    syncProductToStore(product, combo.id);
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
    if (finish === 'Brushed') {
      eyewearStore.setFrameMaterial('brushed-titanium');
    } else if (finish === 'Matte') {
      eyewearStore.setFrameMaterial('carbon-matte');
    } else {
      eyewearStore.setFrameMaterial('obsidian-tr90');
    }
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

  const handleToggleWishlist = () => {
    setWishlistedIds((prev) => {
      const exists = prev.includes(selectedProduct.id);
      showToast(exists ? `Removed ${selectedProduct.name} from My Looks` : `Saved ${selectedProduct.name} to My Looks`);
      return exists
        ? prev.filter((id) => id !== selectedProduct.id)
        : [...prev, selectedProduct.id];
    });
  };

  const handleAddToCart = () => {
    setCartCount((c) => c + 1);
    showToast(`Added ${selectedProduct.name} (${selectedFinish}) to cart`);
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
            setActiveCategory('Premium');
            setActiveFilter('All');
          } else if (nav === 'Eyewear Studio') {
            setActiveCategory('Frames');
          } else if (nav === 'My Looks' && wishlistedIds.length === 0) {
            showToast('No saved looks yet — click the heart icon to save a frame');
            return;
          }
          showToast(`Switched to ${nav}`);
        }}
        cartCount={cartCount}
        onSearchClick={() => setSearchOpen((prev) => !prev)}
        onCartClick={() => showToast(cartCount ? `${cartCount} frame(s) in bag` : 'Your bag is empty')}
      />

      {activeNav === 'Builder' ? (
        <BuilderWorkspace
          product={selectedProduct}
          fit={fit}
          onSwitchToTryOn={() => {
            setSelectedComboId(eyewearStore.activeComboId);
            setSelectedColorHex(eyewearStore.frameColor);
            setSelectedLensId(eyewearStore.lensMaterialId);
            setActiveNav('Eyewear Studio');
            showToast('Switched to Eyewear Studio');
          }}
          onToast={showToast}
        />
      ) : (
        <div className="trikomi-workspace">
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
            totalStylesCount={EYEWEAR_CATALOG.length}
            searchOpen={searchOpen}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onFilterChange={setActiveFilter}
            onSelectProduct={handleSelectProduct}
            onExplorePremium={() => {
              setActiveCategory('Premium');
              setActiveFilter('All');
              showToast('Exploring Premium Collection');
            }}
          />

          <TryOnStage
            product={selectedProduct}
            fit={fit}
            onSnapshotCaptured={showToast}
          />

          <CustomizePanel
            product={selectedProduct}
            selectedComboId={selectedComboId}
            selectedColorHex={selectedColorHex}
            selectedFinish={selectedFinish}
            selectedLensId={selectedLensId}
            antiReflective={antiReflective}
            blueLightFilter={blueLightFilter}
            fit={fit}
            isWishlisted={wishlistedIds.includes(selectedProduct.id)}
            onComboChange={(id) => applyCombo(id)}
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
      )}

      <FooterBar />

      {toastMessage && (
        <div className="trikomi-toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </div>
  );
};

export default App;
