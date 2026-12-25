import React, { useState } from 'react';
import { observer } from 'mobx-react-lite';
import { eyewearStore, getFrameMaterial, getLensMaterial } from '@trikomi/core/eyewear';
import {
  COLOR_SWATCHES,
  FRAME_FINISHES,
  LENS_TINTS,
  MATERIAL_COMBOS,
  TEMPLE_PRESETS,
} from '../data/eyewearData';
import {
  CustomMaterialCombo,
  CustomizeTab,
  EyewearProduct,
  FitAdjustments,
  FrameFinish,
} from '../types/eyewear';
import { HeartIcon } from './Icons';

export interface CustomizePanelProps {
  product: EyewearProduct;
  selectedComboId: string | null;
  editingComboId?: string | null;
  customCombos?: CustomMaterialCombo[];
  comboOverrides?: Record<string, CustomMaterialCombo>;
  deletedComboIds?: string[];
  selectedColorHex: string;
  selectedFinish: FrameFinish;
  selectedLensId: string;
  antiReflective: boolean;
  blueLightFilter: boolean;
  fit: FitAdjustments;
  isWishlisted: boolean;
  onComboChange: (comboId: string) => void;
  onApplyCustomCombo?: (combo: CustomMaterialCombo) => void;
  onSaveCustomCombo?: (name: string) => void;
  onUpdateCombo?: (comboId: string) => void;
  onDeleteCombo?: (comboId: string) => void;
  onColorChange: (materialId: string, hex: string) => void;
  onFinishChange: (finish: FrameFinish) => void;
  onLensTintChange: (lensId: string) => void;
  onToggleAntiReflective: (enabled: boolean) => void;
  onToggleBlueLightFilter: (enabled: boolean) => void;
  onFitChange: (key: keyof FitAdjustments, value: number) => void;
  onAddToCart: () => void;
  onToggleWishlist: () => void;
}

interface FitSliderConfig {
  key: keyof FitAdjustments;
  label: string;
  min: number;
  max: number;
}

const FIT_SLIDERS: FitSliderConfig[] = [
  { key: 'width', label: 'Width', min: 126, max: 150 },
  { key: 'bridge', label: 'Bridge', min: 14, max: 24 },
  { key: 'temple', label: 'Temple', min: 135, max: 155 },
  { key: 'height', label: 'Height', min: 36, max: 54 },
];

const PANEL_TABS: CustomizeTab[] = ['Customize', 'Lens', 'Frames'];

export const CustomizePanel: React.FC<CustomizePanelProps> = observer(({
  product,
  selectedComboId,
  editingComboId = null,
  customCombos = [],
  comboOverrides = {},
  deletedComboIds = [],
  selectedColorHex,
  selectedFinish,
  selectedLensId,
  antiReflective,
  blueLightFilter,
  fit,
  isWishlisted,
  onComboChange,
  onApplyCustomCombo,
  onSaveCustomCombo,
  onUpdateCombo,
  onDeleteCombo,
  onColorChange,
  onFinishChange,
  onLensTintChange,
  onToggleAntiReflective,
  onToggleBlueLightFilter,
  onFitChange,
  onAddToCart,
  onToggleWishlist,
}) => {
  const [activeTab, setActiveTab] = useState<CustomizeTab>('Customize');
  const [tilt, setTilt] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [savingPresetOpen, setSavingPresetOpen] = useState(false);
  const [presetNameInput, setPresetNameInput] = useState('');

  const activeLens =
    LENS_TINTS.find((item) => item.id === selectedLensId) ?? LENS_TINTS[0];

  const handlePreviewMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width - 0.5;
    const relY = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: -relY * 18, y: relX * 22 });
  };

  const resetTilt = () => setTilt({ x: 0, y: 0 });

  return (
    <aside className="trikomi-customizer-wrapper" aria-label="Customize Eyewear">
      <div className="trikomi-glass-panel trikomi-customizer">
        <div className="trikomi-tabs" role="tablist">
          {PANEL_TABS.map((tab) => {
            const isActive = tab === activeTab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`trikomi-tabs__btn ${isActive ? 'trikomi-tabs__btn--active' : ''}`}
                onClick={() => setActiveTab(tab)}
              >
                {tab}
              </button>
            );
          })}
        </div>

        <div
          className="trikomi-preview-box"
          onMouseMove={handlePreviewMouseMove}
          onMouseLeave={resetTilt}
        >
          <div className="trikomi-preview-box__glow" aria-hidden="true" />
          <div
            className="trikomi-preview-box__object"
            style={{
              transform: `perspective(700px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
            }}
          >
            <svg
              viewBox={product.preset.svgViewBox}
              className="trikomi-preview-box__svg"
              aria-hidden="true"
            >
              {product.preset.thumbPaths.map((tp, idx) => (
                <path
                  key={idx}
                  d={tp.d}
                  fill={tp.role === 'lens' ? activeLens.color : selectedColorHex}
                  fillOpacity={tp.role === 'lens' ? Math.max(0.2, activeLens.opacity) : 0.95}
                  stroke={tp.role === 'frame' ? 'rgba(255,255,255,0.45)' : 'none'}
                  strokeWidth={tp.role === 'frame' ? 0.8 : 0}
                />
              ))}
            </svg>
          </div>
        </div>

        {activeTab === 'Customize' && (
          <div className="trikomi-customizer__body">
            <div className="trikomi-control-group">
              <div className="trikomi-control-group__header">
                <span className="trikomi-control-group__label">Material Presets</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span className="trikomi-control-group__sub">
                    {customCombos.find((c) => c.id === (selectedComboId ?? editingComboId))?.name ??
                      MATERIAL_COMBOS.find((c) => c.id === (selectedComboId ?? editingComboId))?.name ??
                      'Custom'}
                  </span>
                  {editingComboId && onUpdateCombo && (
                    <button
                      type="button"
                      className="trikomi-mini-add-btn"
                      onClick={() => onUpdateCombo(editingComboId)}
                      title="Update selected preset with current materials"
                    >
                      Update
                    </button>
                  )}
                  {onSaveCustomCombo && (
                    <button
                      type="button"
                      className="trikomi-mini-add-btn"
                      onClick={() => {
                        setSavingPresetOpen((v) => !v);
                        setPresetNameInput('');
                      }}
                    >
                      + New
                    </button>
                  )}
                </div>
              </div>
              {savingPresetOpen && onSaveCustomCombo && (
                <form
                  className="trikomi-mini-saveform"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = presetNameInput.trim();
                    if (!trimmed) return;
                    onSaveCustomCombo(trimmed);
                    setPresetNameInput('');
                    setSavingPresetOpen(false);
                  }}
                >
                  <input
                    type="text"
                    className="trikomi-builder-search"
                    placeholder="Save current finish & lens..."
                    value={presetNameInput}
                    onChange={(e) => setPresetNameInput(e.target.value)}
                    autoFocus
                  />
                  <button type="submit" className="trikomi-builder-btn active">
                    Save
                  </button>
                </form>
              )}
              <div className="trikomi-preset-swatches" role="radiogroup" aria-label="Material Presets">
                {customCombos.map((cc) => {
                  const fSpec = getFrameMaterial(cc.frameMaterialId);
                  const tSpec = getFrameMaterial(cc.templeMaterialId);
                  const lSpec = getLensMaterial(cc.lensMaterialId);
                  const isSelected = cc.id === selectedComboId;
                  return (
                    <div key={cc.id} className="trikomi-preset-btn-wrap">
                      <button
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        aria-label={cc.name}
                        title={`${cc.name} — Custom Preset`}
                        className={`trikomi-preset-btn ${isSelected ? 'trikomi-preset-btn--active' : ''}`}
                        onClick={() => onApplyCustomCombo?.(cc)}
                      >
                        <span className="trikomi-preset-btn__trio">
                          <span style={{ backgroundColor: cc.frameColor ?? fSpec.attenuationColor ?? fSpec.color }} />
                          <span style={{ backgroundColor: tSpec.attenuationColor ?? tSpec.color }} />
                          <span style={{ backgroundColor: cc.lensTint ?? lSpec.gradientBottomColor ?? lSpec.color }} />
                        </span>
                      </button>
                      {onDeleteCombo && (
                        <button
                          type="button"
                          className="trikomi-card-delete-btn trikomi-card-delete-btn--sm"
                          aria-label={`Delete preset ${cc.name}`}
                          title={`Delete ${cc.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteCombo(cc.id);
                          }}
                        >
                          ×
                        </button>
                      )}
                    </div>
                  );
                })}
                {MATERIAL_COMBOS.filter((mc) => !deletedComboIds.includes(mc.id)).map((mc) => {
                  const ov = comboOverrides[mc.id];
                  const fSpec = getFrameMaterial(ov?.frameMaterialId ?? mc.frameMaterialId);
                  const tSpec = getFrameMaterial(ov?.templeMaterialId ?? mc.templeMaterialId);
                  const lSpec = getLensMaterial(ov?.lensMaterialId ?? mc.lensMaterialId);
                  const isSelected = mc.id === selectedComboId;
                  const fColor = ov?.frameColor ?? fSpec.attenuationColor ?? fSpec.color;
                  const tColor = tSpec.attenuationColor ?? tSpec.color;
                  const lColor = ov?.lensTint ?? lSpec.gradientBottomColor ?? lSpec.color;
                  return (
                    <div key={mc.id} className="trikomi-preset-btn-wrap">
                      <button
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        aria-label={mc.name}
                        title={`${mc.name} — ${mc.tagline}`}
                        className={`trikomi-preset-btn ${isSelected ? 'trikomi-preset-btn--active' : ''}`}
                        onClick={() => onComboChange(mc.id)}
                      >
                        <span className="trikomi-preset-btn__trio">
                          <span style={{ backgroundColor: fColor }} />
                          <span style={{ backgroundColor: tColor }} />
                          <span style={{ backgroundColor: lColor }} />
                        </span>
                      </button>
                      {onDeleteCombo && (
                        <button
                          type="button"
                          className="trikomi-card-delete-btn trikomi-card-delete-btn--sm"
                          aria-label={`Delete preset ${mc.name}`}
                          title={`Delete ${mc.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteCombo(mc.id);
                          }}
                        >
                          ×
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="trikomi-control-group">
              <span className="trikomi-control-group__label">Frame Color</span>
              <div className="trikomi-swatches" role="radiogroup" aria-label="Frame Color">
                {COLOR_SWATCHES.map((swatch) => {
                  const isSelected = swatch.hex === selectedColorHex;
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      aria-label={swatch.name}
                      title={swatch.name}
                      className={`trikomi-swatch ${isSelected ? 'trikomi-swatch--active' : ''}`}
                      onClick={() => onColorChange(swatch.id, swatch.hex)}
                    >
                      <span
                        className="trikomi-swatch__dot"
                        style={{ backgroundColor: swatch.hex }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="trikomi-control-group">
              <span className="trikomi-control-group__label">Frame Finish</span>
              <div className="trikomi-finish-row">
                {FRAME_FINISHES.map((finish) => {
                  const isSelected = finish === selectedFinish;
                  return (
                    <button
                      key={finish}
                      type="button"
                      className={`trikomi-finish-btn ${
                        isSelected ? 'trikomi-finish-btn--active' : ''
                      }`}
                      onClick={() => onFinishChange(finish)}
                    >
                      {finish}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="trikomi-control-group">
              <span className="trikomi-control-group__label">Fit Adjustments</span>
              <div className="trikomi-sliders">
                {FIT_SLIDERS.map(({ key, label, min, max }) => {
                  const value = fit[key];
                  const percent = ((value - min) / (max - min)) * 100;
                  return (
                    <label key={key} className="trikomi-slider-row">
                      <span className="trikomi-slider-row__name">{label}</span>
                      <input
                        type="range"
                        min={min}
                        max={max}
                        value={value}
                        onChange={(e) => onFitChange(key, Number(e.target.value))}
                        className="trikomi-slider"
                        style={
                          {
                            '--slider-percent': `${percent}%`,
                          } as React.CSSProperties
                        }
                      />
                      <span className="trikomi-slider-row__value">{value} mm</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'Lens' && (
          <div className="trikomi-customizer__body">
            <div className="trikomi-control-group">
              <span className="trikomi-control-group__label">Lens Preset</span>
              <div className="trikomi-lens-grid">
                {LENS_TINTS.map((tint) => (
                  <button
                    key={tint.id}
                    type="button"
                    className={`trikomi-finish-btn trikomi-lens-btn ${
                      selectedLensId === tint.id ? 'trikomi-finish-btn--active' : ''
                    }`}
                    onClick={() => onLensTintChange(tint.id)}
                  >
                    <span
                      className="trikomi-lens-btn__dot"
                      style={{ backgroundColor: tint.color }}
                    />
                    <span>{tint.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="trikomi-control-group">
              <span className="trikomi-control-group__label">Optical Coatings</span>
              <label className="trikomi-toggle-row">
                <span>Anti-Reflective Nano Coat</span>
                <input
                  type="checkbox"
                  checked={antiReflective}
                  onChange={(e) => onToggleAntiReflective(e.target.checked)}
                />
              </label>
              <label className="trikomi-toggle-row">
                <span>Digital Blue-Light Shield</span>
                <input
                  type="checkbox"
                  checked={blueLightFilter}
                  onChange={(e) => onToggleBlueLightFilter(e.target.checked)}
                />
              </label>
            </div>
          </div>
        )}

        {activeTab === 'Frames' && (
          <div className="trikomi-customizer__body">
            <div className="trikomi-control-group">
              <span className="trikomi-control-group__label">Temple Arms</span>
              <div className="trikomi-builder-preset-grid">
                {TEMPLE_PRESETS.map((tp) => {
                  const active = eyewearStore.activeTempleId === tp.id;
                  return (
                    <button
                      key={tp.id}
                      type="button"
                      title={tp.name}
                      aria-label={tp.name}
                      className={`trikomi-style-card trikomi-style-card--temple ${
                        active ? 'trikomi-style-card--selected' : ''
                      }`}
                      onClick={() => eyewearStore.applyTemplePreset(tp.templePoints, tp.id)}
                    >
                      <svg viewBox={tp.svgViewBox} className="trikomi-style-card__svg" aria-hidden="true">
                        {tp.thumbPaths.map((p, idx) => (
                          <path
                            key={idx}
                            d={p.d}
                            fill={p.role === 'detail' ? '#94a8c4' : '#0a0b0f'}
                            fillOpacity={p.role === 'detail' ? 0.88 : 1}
                            stroke="rgba(255, 255, 255, 0.35)"
                            strokeWidth={0.7}
                          />
                        ))}
                      </svg>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="trikomi-control-group">
              <span className="trikomi-control-group__label">Temple Connection</span>
              <label className="trikomi-toggle-row">
                <span>Endpiece Lugs</span>
                <input
                  type="checkbox"
                  checked={eyewearStore.showEndpieceLugs}
                  onChange={(e) => eyewearStore.setParam('showEndpieceLugs', e.target.checked)}
                />
              </label>
            </div>

            <div className="trikomi-specs">
              <div className="trikomi-specs__row">
                <span>Model</span>
                <strong>{product.name}</strong>
              </div>
              <div className="trikomi-specs__row">
                <span>Material</span>
                <strong>{product.material}</strong>
              </div>
              <div className="trikomi-specs__row">
                <span>Weight</span>
                <strong>{product.weightGrams} g</strong>
              </div>
              <div className="trikomi-specs__row">
                <span>Price</span>
                <strong>${product.price}</strong>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="trikomi-cta-row">
        <button type="button" className="trikomi-add-btn" onClick={onAddToCart}>
          <span>Add to Cart</span>
          <span aria-hidden="true">→</span>
        </button>

        <button
          type="button"
          className={`trikomi-wishlist-btn ${
            isWishlisted ? 'trikomi-wishlist-btn--active' : ''
          }`}
          aria-label={isWishlisted ? 'Remove from saved looks' : 'Save look'}
          aria-pressed={isWishlisted}
          onClick={onToggleWishlist}
        >
          <HeartIcon size={18} filled={isWishlisted} />
        </button>
      </div>
    </aside>
  );
});
