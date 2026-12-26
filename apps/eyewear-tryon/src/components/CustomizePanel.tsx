import { For, Show } from '@trikomi/core/ui';
import { eyewearStore, getFrameMaterial, getLensMaterial } from '@trikomi/core/eyewear';
import {
  COLOR_SWATCHES,
  FRAME_FINISHES,
  LENS_TINTS,
  MATERIAL_COMBOS,
  TEMPLE_PRESETS,
} from '../data/eyewearData';
import { eyewearTryOnStore } from '../store';
import type { CustomizeTab, FitAdjustments } from '../types/eyewear';
import { HeartIcon } from './Icons';
import { createCustomizePanelStore } from './CustomizePanel.store';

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

export const CustomizePanel = () => {
  const ui = createCustomizePanelStore();
  const s = eyewearTryOnStore;

  const getActiveLens = () =>
    LENS_TINTS.find((item) => item.id === s.selectedLensId) ?? LENS_TINTS[0];

  const getPresetLabel = () =>
    s.customCombos.find((c) => c.id === (s.selectedComboId ?? s.editingComboId))?.name ??
    MATERIAL_COMBOS.find((c) => c.id === (s.selectedComboId ?? s.editingComboId))?.name ??
    'Custom';

  const handlePreviewMouseMove = (e: MouseEvent) => {
    const target = e.currentTarget;
    if (!(target instanceof HTMLElement)) return;
    const rect = target.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width - 0.5;
    const relY = (e.clientY - rect.top) / rect.height - 0.5;
    ui.setTilt(-relY * 18, relX * 22);
  };

  const isWishlisted = () => s.wishlistedIds.includes(s.selectedProduct.id);

  return (
    <aside class="trikomi-customizer-wrapper" aria-label="Customize Eyewear">
      <div class="trikomi-glass-panel trikomi-customizer">
        <div class="trikomi-tabs" role="tablist">
          <For each={() => PANEL_TABS} key={(t) => t}>
            {(tab) => (
              <button
                type="button"
                role="tab"
                aria-selected={() => String(tab === ui.activeTab)}
                class={() => `trikomi-tabs__btn ${tab === ui.activeTab ? 'trikomi-tabs__btn--active' : ''}`}
                onClick={() => ui.setActiveTab(tab)}
              >
                {tab}
              </button>
            )}
          </For>
        </div>

        <div
          class="trikomi-preview-box"
          onMouseMove={handlePreviewMouseMove}
          onMouseLeave={() => ui.resetTilt()}
        >
          <div class="trikomi-preview-box__glow" aria-hidden="true" />
          <div
            class="trikomi-preview-box__object"
            style={{
              transform: () => `perspective(700px) rotateX(${ui.tilt.x}deg) rotateY(${ui.tilt.y}deg)`,
            }}
          >
            <svg
              viewBox={() => s.selectedProduct.preset.svgViewBox}
              class="trikomi-preview-box__svg"
              aria-hidden="true"
            >
              <For each={() => s.selectedProduct.preset.thumbPaths} key={(_tp, idx) => String(idx)}>
                {(tp) => (
                  <path
                    d={tp.d}
                    fill={() => (tp.role === 'lens' ? getActiveLens().color : s.selectedColorHex)}
                    fill-opacity={() => (tp.role === 'lens' ? String(Math.max(0.2, getActiveLens().opacity)) : '0.95')}
                    stroke={tp.role === 'frame' ? 'rgba(255,255,255,0.45)' : 'none'}
                    stroke-width={tp.role === 'frame' ? '0.8' : '0'}
                  />
                )}
              </For>
            </svg>
          </div>
        </div>

        <Show when={() => ui.activeTab === 'Customize'}>
          <div class="trikomi-customizer__body">
            <div class="trikomi-control-group">
              <div class="trikomi-control-group__header">
                <span class="trikomi-control-group__label">Material Presets</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span class="trikomi-control-group__sub">{getPresetLabel}</span>
                  <Show when={() => Boolean(s.editingComboId)}>
                    <button
                      type="button"
                      class="trikomi-mini-add-btn"
                      onClick={() => { if (s.editingComboId) s.updateCombo(s.editingComboId); }}
                      title="Update selected preset with current materials"
                    >
                      Update
                    </button>
                  </Show>
                  <button
                    type="button"
                    class="trikomi-mini-add-btn"
                    onClick={() => ui.toggleSavingPresetOpen()}
                  >
                    + New
                  </button>
                </div>
              </div>

              <Show when={() => ui.savingPresetOpen}>
                <form
                  class="trikomi-mini-saveform"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = ui.presetNameInput.trim();
                    if (!trimmed) return;
                    s.saveCustomCombo(trimmed);
                    ui.setPresetNameInput('');
                    ui.setSavingPresetOpen(false);
                  }}
                >
                  <input
                    type="text"
                    class="trikomi-builder-search"
                    placeholder="Save current finish & lens..."
                    value={() => ui.presetNameInput}
                    onInput={(e) => {
                      if (e.target instanceof HTMLInputElement) ui.setPresetNameInput(e.target.value);
                    }}
                    autofocus
                  />
                  <button type="submit" class="trikomi-builder-btn active">Save</button>
                </form>
              </Show>

              <div class="trikomi-preset-swatches" role="radiogroup" aria-label="Material Presets">
                <For each={() => s.customCombos} key={(cc) => cc.id}>
                  {(cc) => {
                    const fSpec = getFrameMaterial(cc.frameMaterialId);
                    const tSpec = getFrameMaterial(cc.templeMaterialId);
                    const lSpec = getLensMaterial(cc.lensMaterialId);
                    return (
                      <div class="trikomi-preset-btn-wrap">
                        <button
                          type="button"
                          role="radio"
                          aria-checked={() => String(cc.id === s.selectedComboId)}
                          aria-label={cc.name}
                          title={`${cc.name} — Custom Preset`}
                          class={() => `trikomi-preset-btn ${cc.id === s.selectedComboId ? 'trikomi-preset-btn--active' : ''}`}
                          onClick={() => s.applyCustomCombo(cc)}
                        >
                          <span class="trikomi-preset-btn__trio">
                            <span style={{ backgroundColor: cc.frameColor ?? fSpec.attenuationColor ?? fSpec.color }} />
                            <span style={{ backgroundColor: tSpec.attenuationColor ?? tSpec.color }} />
                            <span style={{ backgroundColor: cc.lensTint ?? lSpec.gradientBottomColor ?? lSpec.color }} />
                          </span>
                        </button>
                        <button
                          type="button"
                          class="trikomi-card-delete-btn trikomi-card-delete-btn--sm"
                          aria-label={`Delete preset ${cc.name}`}
                          title={`Delete ${cc.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            s.deleteCombo(cc.id);
                          }}
                        >
                          ×
                        </button>
                      </div>
                    );
                  }}
                </For>

                <For each={() => MATERIAL_COMBOS.filter((mc) => !s.deletedComboIds.includes(mc.id))} key={(mc) => mc.id}>
                  {(mc) => {
                    const ov = () => s.comboOverrides[mc.id];
                    const fColor = () => {
                      const o = ov();
                      const fSpec = getFrameMaterial(o?.frameMaterialId ?? mc.frameMaterialId);
                      return o?.frameColor ?? fSpec.attenuationColor ?? fSpec.color;
                    };
                    const tColor = () => {
                      const o = ov();
                      const tSpec = getFrameMaterial(o?.templeMaterialId ?? mc.templeMaterialId);
                      return tSpec.attenuationColor ?? tSpec.color;
                    };
                    const lColor = () => {
                      const o = ov();
                      const lSpec = getLensMaterial(o?.lensMaterialId ?? mc.lensMaterialId);
                      return o?.lensTint ?? lSpec.gradientBottomColor ?? lSpec.color;
                    };
                    return (
                      <div class="trikomi-preset-btn-wrap">
                        <button
                          type="button"
                          role="radio"
                          aria-checked={() => String(mc.id === s.selectedComboId)}
                          aria-label={mc.name}
                          title={`${mc.name} — ${mc.tagline}`}
                          class={() => `trikomi-preset-btn ${mc.id === s.selectedComboId ? 'trikomi-preset-btn--active' : ''}`}
                          onClick={() => s.applyCombo(mc.id)}
                        >
                          <span class="trikomi-preset-btn__trio">
                            <span style={{ backgroundColor: fColor }} />
                            <span style={{ backgroundColor: tColor }} />
                            <span style={{ backgroundColor: lColor }} />
                          </span>
                        </button>
                        <button
                          type="button"
                          class="trikomi-card-delete-btn trikomi-card-delete-btn--sm"
                          aria-label={`Delete preset ${mc.name}`}
                          title={`Delete ${mc.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            s.deleteCombo(mc.id);
                          }}
                        >
                          ×
                        </button>
                      </div>
                    );
                  }}
                </For>
              </div>
            </div>

            <div class="trikomi-control-group">
              <span class="trikomi-control-group__label">Frame Color</span>
              <div class="trikomi-swatches" role="radiogroup" aria-label="Frame Color">
                <For each={() => COLOR_SWATCHES} key={(sw) => sw.id}>
                  {(swatch) => (
                    <button
                      type="button"
                      role="radio"
                      aria-checked={() => String(swatch.hex === s.selectedColorHex)}
                      aria-label={swatch.name}
                      title={swatch.name}
                      class={() => `trikomi-swatch ${swatch.hex === s.selectedColorHex ? 'trikomi-swatch--active' : ''}`}
                      onClick={() => s.setColor(swatch.id, swatch.hex)}
                    >
                      <span class="trikomi-swatch__dot" style={{ backgroundColor: () => swatch.hex }} />
                    </button>
                  )}
                </For>
              </div>
            </div>

            <div class="trikomi-control-group">
              <span class="trikomi-control-group__label">Frame Finish</span>
              <div class="trikomi-finish-row">
                <For each={() => FRAME_FINISHES} key={(f) => f}>
                  {(finish) => (
                    <button
                      type="button"
                      class={() => `trikomi-finish-btn ${finish === s.selectedFinish ? 'trikomi-finish-btn--active' : ''}`}
                      onClick={() => s.setFinish(finish)}
                    >
                      {finish}
                    </button>
                  )}
                </For>
              </div>
            </div>

            <div class="trikomi-control-group">
              <span class="trikomi-control-group__label">Fit Adjustments</span>
              <div class="trikomi-sliders">
                <For each={() => FIT_SLIDERS} key={(sl) => sl.key}>
                  {({ key, label, min, max }) => (
                    <label class="trikomi-slider-row">
                      <span class="trikomi-slider-row__name">{label}</span>
                      <input
                        type="range"
                        min={String(min)}
                        max={String(max)}
                        value={() => String(s.fit[key])}
                        onInput={(e) => {
                          if (e.target instanceof HTMLInputElement) s.setFitValue(key, Number(e.target.value));
                        }}
                        class="trikomi-slider"
                        style={{
                          '--slider-percent': () => `${((s.fit[key] - min) / (max - min)) * 100}%`,
                        }}
                      />
                      <span class="trikomi-slider-row__value">{() => `${s.fit[key]} mm`}</span>
                    </label>
                  )}
                </For>
              </div>
            </div>
          </div>
        </Show>

        <Show when={() => ui.activeTab === 'Lens'}>
          <div class="trikomi-customizer__body">
            <div class="trikomi-control-group">
              <span class="trikomi-control-group__label">Lens Preset</span>
              <div class="trikomi-lens-grid">
                <For each={() => LENS_TINTS} key={(t) => t.id}>
                  {(tint) => (
                    <button
                      type="button"
                      class={() => `trikomi-finish-btn trikomi-lens-btn ${s.selectedLensId === tint.id ? 'trikomi-finish-btn--active' : ''}`}
                      onClick={() => s.setLens(tint.id)}
                    >
                      <span class="trikomi-lens-btn__dot" style={{ backgroundColor: () => tint.color }} />
                      <span>{tint.label}</span>
                    </button>
                  )}
                </For>
              </div>
            </div>

            <div class="trikomi-control-group">
              <span class="trikomi-control-group__label">Optical Coatings</span>
              <label class="trikomi-toggle-row">
                <span>Anti-Reflective Nano Coat</span>
                <input
                  type="checkbox"
                  checked={() => s.antiReflective}
                  onChange={(e) => {
                    if (e.target instanceof HTMLInputElement) s.toggleAntiReflective(e.target.checked);
                  }}
                />
              </label>
              <label class="trikomi-toggle-row">
                <span>Digital Blue-Light Shield</span>
                <input
                  type="checkbox"
                  checked={() => s.blueLightFilter}
                  onChange={(e) => {
                    if (e.target instanceof HTMLInputElement) s.toggleBlueLightFilter(e.target.checked);
                  }}
                />
              </label>
            </div>
          </div>
        </Show>

        <Show when={() => ui.activeTab === 'Frames'}>
          <div class="trikomi-customizer__body">
            <div class="trikomi-control-group">
              <span class="trikomi-control-group__label">Temple Arms</span>
              <div class="trikomi-builder-preset-grid">
                <For each={() => TEMPLE_PRESETS} key={(tp) => tp.id}>
                  {(tp) => (
                    <button
                      type="button"
                      title={tp.name}
                      aria-label={tp.name}
                      class={() => `trikomi-style-card trikomi-style-card--temple ${eyewearStore.activeTempleId === tp.id ? 'trikomi-style-card--selected' : ''}`}
                      onClick={() => eyewearStore.applyTemplePreset(tp.templePoints, tp.id)}
                    >
                      <svg viewBox={tp.svgViewBox} class="trikomi-style-card__svg" aria-hidden="true">
                        <For each={() => tp.thumbPaths} key={(_p, idx) => String(idx)}>
                          {(p) => (
                            <path
                              d={p.d}
                              fill={p.role === 'detail' ? '#94a8c4' : '#0a0b0f'}
                              fill-opacity={p.role === 'detail' ? '0.88' : '1'}
                              stroke="rgba(255, 255, 255, 0.35)"
                              stroke-width="0.7"
                            />
                          )}
                        </For>
                      </svg>
                    </button>
                  )}
                </For>
              </div>
            </div>

            <div class="trikomi-control-group">
              <span class="trikomi-control-group__label">Temple Connection</span>
              <label class="trikomi-toggle-row">
                <span>Endpiece Lugs</span>
                <input
                  type="checkbox"
                  checked={() => eyewearStore.showEndpieceLugs}
                  onChange={(e) => {
                    if (e.target instanceof HTMLInputElement) eyewearStore.setParam('showEndpieceLugs', e.target.checked);
                  }}
                />
              </label>
            </div>

            <div class="trikomi-specs">
              <div class="trikomi-specs__row"><span>Model</span><strong>{() => s.selectedProduct.name}</strong></div>
              <div class="trikomi-specs__row"><span>Material</span><strong>{() => s.selectedProduct.material}</strong></div>
              <div class="trikomi-specs__row"><span>Weight</span><strong>{() => `${s.selectedProduct.weightGrams} g`}</strong></div>
              <div class="trikomi-specs__row"><span>Price</span><strong>{() => `$${s.selectedProduct.price}`}</strong></div>
            </div>
          </div>
        </Show>
      </div>

      <div class="trikomi-cta-row">
        <button type="button" class="trikomi-add-btn" onClick={() => s.addToCart()}>
          <span>Add to Cart</span>
          <span aria-hidden="true">→</span>
        </button>

        <button
          type="button"
          class={() => `trikomi-wishlist-btn ${isWishlisted() ? 'trikomi-wishlist-btn--active' : ''}`}
          aria-label={() => (isWishlisted() ? 'Remove from saved looks' : 'Save look')}
          aria-pressed={() => String(isWishlisted())}
          onClick={() => s.toggleWishlist()}
        >
          <HeartIcon size={18} filled={isWishlisted} />
        </button>
      </div>
    </aside>
  );
};
