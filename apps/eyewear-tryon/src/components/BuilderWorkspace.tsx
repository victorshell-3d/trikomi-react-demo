import { For, onMount, Show } from '@trikomi/core/ui';
import {
  eyewearStore,
  mirrorPathPoints,
  FRAME_PRESETS,
  TEMPLE_PRESETS,
  FRAME_MATERIALS,
  LENS_MATERIALS,
  MATERIAL_COMBOS,
  getFrameMaterial,
  getLensMaterial,
  type PathPoint,
} from '@trikomi/core/eyewear';
import { eyewearTryOnStore } from '../store';
import { GpuProfileCanvas } from './GpuProfileCanvas';
import { VectorCanvas } from './VectorCanvas';
import { TryOnStage, type TrackingBackend } from './TryOnStage';
import { createBuilderWorkspaceStore } from './BuilderWorkspace.store';

const WRAP_CURVE_PRESETS: { id: string; label: string; points: PathPoint[] }[] = [
  {
    id: 'flat',
    label: 'Flat',
    points: [
      { x: 0, y: 0, type: 'smooth', inDx: -14, inDy: 0, outDx: 14, outDy: 0 },
      { x: 34, y: -0.4, type: 'smooth', inDx: -11, inDy: 0.2, outDx: 11, outDy: -0.2 },
      { x: 68, y: -1.5, type: 'corner', inDx: -12, inDy: 0.6, outDx: 0, outDy: 0 },
    ],
  },
  {
    id: 'base4',
    label: 'Base 4',
    points: [
      { x: 0, y: 0, type: 'smooth', inDx: -14, inDy: 0, outDx: 14, outDy: 0 },
      { x: 34, y: -1.7, type: 'smooth', inDx: -11, inDy: 1.1, outDx: 11, outDy: -1.1 },
      { x: 68, y: -7, type: 'corner', inDx: -12, inDy: 2.6, outDx: 0, outDy: 0 },
    ],
  },
  {
    id: 'base6',
    label: 'Base 6',
    points: [
      { x: 0, y: 0, type: 'smooth', inDx: -14, inDy: 0, outDx: 14, outDy: 0 },
      { x: 34, y: -3.0, type: 'smooth', inDx: -11, inDy: 1.9, outDx: 11, outDy: -1.9 },
      { x: 68, y: -12, type: 'corner', inDx: -12, inDy: 4.5, outDx: 0, outDy: 0 },
    ],
  },
  {
    id: 'sport8',
    label: 'Sport 8',
    points: [
      { x: 0, y: 0, type: 'smooth', inDx: -14, inDy: 0, outDx: 14, outDy: 0 },
      { x: 34, y: -4.3, type: 'smooth', inDx: -11, inDy: 2.8, outDx: 11, outDy: -2.8 },
      { x: 68, y: -18, type: 'corner', inDx: -12, inDy: 6.5, outDx: 0, outDy: 0 },
    ],
  },
  {
    id: 'scifi',
    label: 'Sci-Fi',
    points: [
      { x: 0, y: 0, type: 'smooth', inDx: -14, inDy: 0, outDx: 14, outDy: 0 },
      { x: 34, y: -6.2, type: 'smooth', inDx: -11, inDy: 4.0, outDx: 11, outDy: -4.0 },
      { x: 68, y: -25, type: 'corner', inDx: -12, inDy: 9.0, outDx: 0, outDy: 0 },
    ],
  },
];

export interface BuilderWorkspaceProps {
  trackingBackend?: TrackingBackend;
}

export const BuilderWorkspace = ({ trackingBackend = 'mediapipe' }: BuilderWorkspaceProps) => {
  const ui = createBuilderWorkspaceStore();
  const s = eyewearTryOnStore;

  onMount(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        eyewearStore.undo();
      } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
        e.preventDefault();
        eyewearStore.redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const getAllPresets = () => [
    ...s.customFrames,
    ...FRAME_PRESETS.filter((fp) => !s.deletedFrameIds.includes(fp.id)).map(
      (fp) => s.frameOverrides[fp.id] ?? fp
    ),
  ];

  const getFilteredPresets = () => {
    const q = ui.searchQuery.trim().toLowerCase();
    return getAllPresets().filter((fp) => {
      const mode = fp.frameMode ?? 'dual';
      if (ui.category !== 'all' && mode !== ui.category) return false;
      if (q && !fp.name.toLowerCase().includes(q) && !fp.id.toLowerCase().includes(q)) return false;
      return true;
    });
  };

  const getActivePreset = () => getAllPresets().find((p) => p.id === eyewearStore.activeFrameId);

  const getActiveWrapPresetId = () => {
    const endY = eyewearStore.wrapPoints[eyewearStore.wrapPoints.length - 1]?.y ?? -7;
    return WRAP_CURVE_PRESETS.find((wp) => Math.abs((wp.points[wp.points.length - 1]?.y ?? 0) - endY) < 0.25)?.id ?? null;
  };

  const applyWrapPreset = (presetId: string) => {
    const wp = WRAP_CURVE_PRESETS.find((p) => p.id === presetId);
    if (!wp) return;
    eyewearStore.wrapPoints = wp.points.map((p) => ({ ...p }));
    eyewearStore.pointsVersion++;
    eyewearStore.pushHistory();
  };

  const VIEW_MODES = [
    { id: '2d' as const, label: '2D' },
    { id: 'split' as const, label: 'Split' },
    { id: '3d' as const, label: '3D' },
  ];

  const CATEGORIES = [
    { id: 'all' as const, label: 'All' },
    { id: 'dual' as const, label: 'Dual' },
    { id: 'double-bridge' as const, label: 'Aviator' },
    { id: 'monoshield' as const, label: 'Shield' },
    { id: 'half-rim' as const, label: 'Half-Rim' },
    { id: 'rimless' as const, label: 'Rimless' },
  ];

  const TUNE_SLIDERS = [
    { label: 'Lens Width', key: 'lensWidth' as const, min: 36, max: 66, step: 1, unit: 'mm' },
    { label: 'Lens Height', key: 'lensHeight' as const, min: 26, max: 56, step: 1, unit: 'mm' },
    { label: 'Bridge Width', key: 'bridgeWidth' as const, min: 10, max: 28, step: 1, unit: 'mm' },
    { label: 'Rim Thick', key: 'rimThickness' as const, min: 1.0, max: 6.0, step: 0.2, unit: 'mm' },
    { label: 'Temple Len', key: 'templeLength' as const, min: 120, max: 160, step: 1, unit: 'mm' },
    { label: 'Half-Rim Crop', key: 'frameCrop' as const, min: 0, max: 0.85, step: 0.05, unit: '' },
  ];

  return (
    <div class="trikomi-builder-shell">
      <div class="trikomi-builder-toolbar">
        <div class="trikomi-builder-toolbar__info">
          <span class="trikomi-builder-badge">{() => eyewearStore.frameMode}</span>
          <span class="trikomi-builder-active-name">
            {() => getActivePreset()?.name ?? s.selectedProduct.name}
          </span>
        </div>

        <div class="trikomi-builder-toolbar__actions">
          <div class="trikomi-builder-seg" role="group" aria-label="Builder View Mode">
            <For each={() => VIEW_MODES} key={(m) => m.id}>
              {(m) => (
                <button
                  type="button"
                  class={() => `trikomi-builder-seg__btn ${ui.builderView === m.id ? 'active' : ''}`}
                  onClick={() => ui.setBuilderView(m.id)}
                >
                  {m.label}
                </button>
              )}
            </For>
          </div>

          <button
            type="button"
            class={() => `trikomi-builder-btn ${ui.catalogOpen ? 'active' : ''}`}
            onClick={() => ui.toggleCatalogOpen()}
          >
            {() => (ui.catalogOpen ? 'Hide Tools' : 'Show Tools')}
          </button>
          <button type="button" class="trikomi-builder-btn" disabled={() => !eyewearStore.canUndo} onClick={() => eyewearStore.undo()} title="Undo (Ctrl+Z)">
            Undo
          </button>
          <button type="button" class="trikomi-builder-btn" disabled={() => !eyewearStore.canRedo} onClick={() => eyewearStore.redo()} title="Redo (Ctrl+Y)">
            Redo
          </button>
          <button
            type="button"
            class={() => `trikomi-builder-btn ${eyewearStore.wireframe ? 'active' : ''}`}
            onClick={() => eyewearStore.setParam('wireframe', !eyewearStore.wireframe)}
          >
            {() => (eyewearStore.wireframe ? 'Wireframe: ON' : 'Wireframe')}
          </button>
          <button
            type="button"
            class="trikomi-builder-btn"
            onClick={() => { eyewearStore.resetDefaults(); s.showToast('Reset builder defaults'); }}
          >
            Reset
          </button>
          <Show when={() => Boolean(getActivePreset())}>
            <button
              type="button"
              class="trikomi-builder-btn active"
              onClick={() => { const p = getActivePreset(); if (p) s.updateFrame(p.id); }}
              title={() => `Save tweaks into "${getActivePreset()?.name ?? ''}"`}
            >
              Update Frame
            </button>
          </Show>
          <button
            type="button"
            class={() => `trikomi-builder-btn ${ui.savingFrameOpen ? 'active' : ''}`}
            onClick={() => ui.toggleSavingFrameOpen()}
          >
            + Save as New
          </button>
          <Show when={() => Boolean(getActivePreset()) && getAllPresets().length > 1}>
            <button
              type="button"
              class="trikomi-builder-btn trikomi-builder-btn--danger"
              onClick={() => { const p = getActivePreset(); if (p) s.deleteFrame(p.id); }}
              title={() => `Delete ${getActivePreset()?.name ?? ''}`}
            >
              Delete Frame
            </button>
          </Show>
          <button
            type="button"
            class={() => `trikomi-builder-btn ${ui.confirmClearStorage ? 'trikomi-builder-btn--danger' : ''}`}
            onClick={() => {
              if (!ui.confirmClearStorage) {
                ui.setConfirmClearStorage(true);
                window.setTimeout(() => ui.setConfirmClearStorage(false), 3500);
                return;
              }
              ui.setConfirmClearStorage(false);
              s.resetLocalStorage();
            }}
            title="Clear saved local workspace & custom presets"
          >
            {() => (ui.confirmClearStorage ? 'Confirm Clear?' : 'Clear Local')}
          </button>
          <button type="button" class="trikomi-builder-tryon-cta" onClick={() => s.switchToTryOn()}>
            Try On Frame →
          </button>
        </div>
      </div>

      <Show when={() => ui.savingFrameOpen}>
        <form
          class="trikomi-inline-savebar"
          onSubmit={(e) => {
            e.preventDefault();
            const trimmed = ui.newFrameName.trim();
            if (!trimmed) return;
            s.saveCustomFrame(trimmed);
            ui.setNewFrameName('');
            ui.setSavingFrameOpen(false);
          }}
        >
          <span class="trikomi-inline-savebar__label">Save current sculpted frame to local library:</span>
          <input
            type="text"
            class="trikomi-builder-search"
            placeholder="e.g. Studio Sculpt Aviator"
            value={() => ui.newFrameName}
            onInput={(e) => { if (e.target instanceof HTMLInputElement) ui.setNewFrameName(e.target.value); }}
            autofocus
            style={{ maxWidth: '260px' }}
          />
          <button type="submit" class="trikomi-builder-btn active">Save Frame</button>
          <button type="button" class="trikomi-builder-btn" onClick={() => ui.setSavingFrameOpen(false)}>Cancel</button>
        </form>
      </Show>

      <div class={() => `trikomi-builder-grid ${ui.builderView !== 'split' ? 'single-pane' : ''} ${ui.catalogOpen ? '' : 'tools-hidden'}`}>
        <Show when={() => ui.catalogOpen}>
          <aside class="trikomi-glass-panel trikomi-builder-sidebar" aria-label="Builder Controls">
            <div class="trikomi-tabs" role="tablist">
              <button type="button" role="tab" aria-selected={() => String(ui.activeTab === 'frames')} class={() => `trikomi-tabs__btn ${ui.activeTab === 'frames' ? 'trikomi-tabs__btn--active' : ''}`} onClick={() => ui.setActiveTab('frames')}>
                {() => `Frames (${getAllPresets().length})`}
              </button>
              <button type="button" role="tab" aria-selected={() => String(ui.activeTab === 'materials')} class={() => `trikomi-tabs__btn ${ui.activeTab === 'materials' ? 'trikomi-tabs__btn--active' : ''}`} onClick={() => ui.setActiveTab('materials')}>
                Materials
              </button>
              <button type="button" role="tab" aria-selected={() => String(ui.activeTab === 'tune')} class={() => `trikomi-tabs__btn ${ui.activeTab === 'tune' ? 'trikomi-tabs__btn--active' : ''}`} onClick={() => ui.setActiveTab('tune')}>
                Tune
              </button>
            </div>

            <div class="trikomi-builder-sidebar__body">
              <Show when={() => ui.activeTab === 'frames'}>
                <>
                  <input
                    type="search"
                    class="trikomi-builder-search"
                    placeholder="Search frames..."
                    value={() => ui.searchQuery}
                    onInput={(e) => { if (e.target instanceof HTMLInputElement) ui.setSearchQuery(e.target.value); }}
                  />

                  <div class="trikomi-builder-pills">
                    <For each={() => CATEGORIES} key={(c) => c.id}>
                      {(cat) => (
                        <button
                          type="button"
                          class={() => `trikomi-pill ${ui.category === cat.id ? 'trikomi-pill--active' : ''}`}
                          onClick={() => ui.setCategory(cat.id)}
                        >
                          {cat.label}
                        </button>
                      )}
                    </For>
                  </div>

                  <div class="trikomi-builder-preset-grid">
                    <For each={getFilteredPresets} key={(fp) => fp.id}>
                      {(fp) => {
                        const isCustom = () => s.customFrames.some((cf) => cf.id === fp.id);
                        return (
                          <div class="trikomi-style-card-wrap">
                            <button
                              type="button"
                              class={() => `trikomi-style-card ${eyewearStore.activeFrameId === fp.id ? 'trikomi-style-card--selected' : ''}`}
                              title={() => (isCustom() ? `${fp.name} (Custom)` : fp.name)}
                              onClick={() =>
                                eyewearStore.applyFramePreset(fp.lensPoints, fp.framePoints, fp.rimCenterX, {
                                  id: fp.id,
                                  frameMode: fp.frameMode,
                                  templeJoint: fp.templeJoint,
                                  upperBridgePoints: fp.upperBridgePoints,
                                })
                              }
                            >
                              <Show when={isCustom}>
                                <span class="trikomi-custom-tag">Custom</span>
                              </Show>
                              <svg viewBox={fp.svgViewBox} class="trikomi-style-card__svg" aria-hidden="true">
                                <For each={() => fp.thumbPaths} key={(_tp, idx) => String(idx)}>
                                  {(tp) => (
                                    <path
                                      d={tp.d}
                                      fill={tp.role === 'lens' ? '#94a8c4' : '#0a0b0f'}
                                      fill-opacity={tp.role === 'lens' ? '0.88' : '1'}
                                      stroke={tp.role === 'lens' ? 'none' : 'rgba(255, 255, 255, 0.35)'}
                                      stroke-width={tp.role === 'lens' ? '0' : '0.7'}
                                    />
                                  )}
                                </For>
                              </svg>
                            </button>
                            <button
                              type="button"
                              class="trikomi-card-delete-btn"
                              aria-label={`Delete frame ${fp.name}`}
                              title={`Delete ${fp.name}`}
                              onClick={(e) => { e.stopPropagation(); s.deleteFrame(fp.id); }}
                            >
                              ×
                            </button>
                          </div>
                        );
                      }}
                    </For>
                  </div>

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
                </>
              </Show>

              <Show when={() => ui.activeTab === 'materials'}>
                <>
                  <div class="trikomi-control-group">
                    <div class="trikomi-control-group__header">
                      <span class="trikomi-control-group__label">Material Presets</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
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
                        <button type="button" class="trikomi-mini-add-btn" onClick={() => ui.toggleSavingComboOpen()}>
                          + Save New
                        </button>
                      </div>
                    </div>

                    <Show when={() => ui.savingComboOpen}>
                      <form
                        class="trikomi-mini-saveform"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const trimmed = ui.newComboName.trim();
                          if (!trimmed) return;
                          s.saveCustomCombo(trimmed);
                          ui.setNewComboName('');
                          ui.setSavingComboOpen(false);
                        }}
                      >
                        <input
                          type="text"
                          class="trikomi-builder-search"
                          placeholder="Preset name..."
                          value={() => ui.newComboName}
                          onInput={(e) => { if (e.target instanceof HTMLInputElement) ui.setNewComboName(e.target.value); }}
                          autofocus
                        />
                        <button type="submit" class="trikomi-builder-btn active">Save</button>
                      </form>
                    </Show>

                    <div class="trikomi-preset-swatches">
                      <For each={() => s.customCombos} key={(cc) => cc.id}>
                        {(cc) => {
                          const fSpec = getFrameMaterial(cc.frameMaterialId);
                          const tSpec = getFrameMaterial(cc.templeMaterialId);
                          const lSpec = getLensMaterial(cc.lensMaterialId);
                          return (
                            <div class="trikomi-preset-btn-wrap">
                              <button
                                type="button"
                                title={`${cc.name} (Custom Preset)`}
                                class={() => `trikomi-preset-btn ${eyewearStore.activeComboId === cc.id ? 'trikomi-preset-btn--active' : ''}`}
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
                                title="Delete custom preset"
                                onClick={() => s.deleteCombo(cc.id)}
                              >
                                ×
                              </button>
                            </div>
                          );
                        }}
                      </For>
                      <For each={() => MATERIAL_COMBOS.filter((mc) => !s.deletedComboIds.includes(mc.id))} key={(mc) => mc.id}>
                        {(mc) => {
                          const fColor = () => {
                            const ov = s.comboOverrides[mc.id];
                            const fSpec = getFrameMaterial(ov?.frameMaterialId ?? mc.frameMaterialId);
                            return ov?.frameColor ?? fSpec.attenuationColor ?? fSpec.color;
                          };
                          const tColor = () => {
                            const ov = s.comboOverrides[mc.id];
                            const tSpec = getFrameMaterial(ov?.templeMaterialId ?? mc.templeMaterialId);
                            return tSpec.attenuationColor ?? tSpec.color;
                          };
                          const lColor = () => {
                            const ov = s.comboOverrides[mc.id];
                            const lSpec = getLensMaterial(ov?.lensMaterialId ?? mc.lensMaterialId);
                            return ov?.lensTint ?? lSpec.gradientBottomColor ?? lSpec.color;
                          };
                          return (
                            <div class="trikomi-preset-btn-wrap">
                              <button
                                type="button"
                                title={`${mc.name} — ${mc.tagline}`}
                                class={() => `trikomi-preset-btn ${eyewearStore.activeComboId === mc.id ? 'trikomi-preset-btn--active' : ''}`}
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
                                onClick={(e) => { e.stopPropagation(); s.deleteCombo(mc.id); }}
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
                    <span class="trikomi-control-group__label">Frame Rim Material</span>
                    <div class="trikomi-builder-swatch-grid">
                      <For each={() => FRAME_MATERIALS} key={(fm) => fm.id}>
                        {(fm) => (
                          <button
                            type="button"
                            title={`${fm.name} (${fm.category})`}
                            aria-label={fm.name}
                            class={() => `trikomi-builder-swatch-btn ${eyewearStore.frameMaterialId === fm.id ? 'active' : ''}`}
                            onClick={() => eyewearStore.setFrameMaterial(fm.id)}
                          >
                            <span class="trikomi-builder-swatch-btn__dot" style={{ backgroundColor: fm.attenuationColor ?? fm.color }} />
                          </button>
                        )}
                      </For>
                    </div>
                  </div>

                  <div class="trikomi-control-group">
                    <span class="trikomi-control-group__label">Lens Material</span>
                    <div class="trikomi-builder-swatch-grid">
                      <For each={() => LENS_MATERIALS} key={(lm) => lm.id}>
                        {(lm) => (
                          <button
                            type="button"
                            title={`${lm.name} (${lm.realWorldType})`}
                            aria-label={lm.name}
                            class={() => `trikomi-builder-swatch-btn ${eyewearStore.lensMaterialId === lm.id ? 'active' : ''}`}
                            onClick={() => eyewearStore.setLensMaterial(lm.id)}
                          >
                            <span
                              class="trikomi-builder-swatch-btn__dot"
                              style={{
                                background: lm.gradientBottomColor
                                  ? `linear-gradient(180deg, ${lm.color} 0%, ${lm.gradientBottomColor} 100%)`
                                  : lm.color,
                              }}
                            />
                          </button>
                        )}
                      </For>
                    </div>
                  </div>
                </>
              </Show>

              <Show when={() => ui.activeTab === 'tune'}>
                <>
                  <div class="trikomi-sliders">
                    <For each={() => TUNE_SLIDERS} key={(cfg) => cfg.key}>
                      {(cfg) => (
                        <label class="trikomi-slider-row">
                          <span class="trikomi-slider-row__name">{cfg.label}</span>
                          <input
                            type="range"
                            min={String(cfg.min)}
                            max={String(cfg.max)}
                            step={String(cfg.step)}
                            value={() => String(eyewearStore[cfg.key])}
                            onInput={(e) => {
                              if (e.target instanceof HTMLInputElement) eyewearStore.setParam(cfg.key, parseFloat(e.target.value));
                            }}
                            class="trikomi-slider"
                            style={{
                              '--slider-percent': () => `${((eyewearStore[cfg.key] - cfg.min) / (cfg.max - cfg.min)) * 100}%`,
                            }}
                          />
                          <span class="trikomi-slider-row__value">
                            {() => `${cfg.step < 1 ? eyewearStore[cfg.key].toFixed(1) : eyewearStore[cfg.key]}${cfg.unit ? ` ${cfg.unit}` : ''}`}
                          </span>
                        </label>
                      )}
                    </For>
                  </div>

                  <div class="trikomi-control-group">
                    <span class="trikomi-control-group__label">Top Wrap Curve</span>
                    <div class="trikomi-builder-pills">
                      <For each={() => WRAP_CURVE_PRESETS} key={(wp) => wp.id}>
                        {(wp) => (
                          <button
                            type="button"
                            class={() => `trikomi-pill ${getActiveWrapPresetId() === wp.id ? 'trikomi-pill--active' : ''}`}
                            onClick={() => applyWrapPreset(wp.id)}
                          >
                            {wp.label}
                          </button>
                        )}
                      </For>
                    </div>
                  </div>

                  <div class="trikomi-control-group">
                    <span class="trikomi-control-group__label">Geometry Options</span>
                    <label class="trikomi-toggle-row">
                      <span>Show Nose Pads</span>
                      <input type="checkbox" checked={() => eyewearStore.showNosePads} onChange={(e) => { if (e.target instanceof HTMLInputElement) eyewearStore.setParam('showNosePads', e.target.checked); }} />
                    </label>
                    <label class="trikomi-toggle-row">
                      <span>Endpiece Lugs</span>
                      <input type="checkbox" checked={() => eyewearStore.showEndpieceLugs} onChange={(e) => { if (e.target instanceof HTMLInputElement) eyewearStore.setParam('showEndpieceLugs', e.target.checked); }} />
                    </label>
                    <label class="trikomi-toggle-row">
                      <span>Gradient Lens</span>
                      <input type="checkbox" checked={() => eyewearStore.gradientLens} onChange={(e) => { if (e.target instanceof HTMLInputElement) eyewearStore.setParam('gradientLens', e.target.checked); }} />
                    </label>
                  </div>

                  <div class="trikomi-builder-shortcuts">
                    <div class="trikomi-control-group__label">2D Editor Controls</div>
                    <div><strong>Drag Rose Dot</strong> — Move Temple Hinge</div>
                    <div><strong>Alt + Click</strong> — Add Bezier Point</div>
                    <div><strong>Right-Click</strong> — Remove Point</div>
                    <div><strong>K / J / L</strong> — Sharp / Left / Right Handle</div>
                    <div><strong>Ctrl + Shift + Drag</strong> — Pan View</div>
                  </div>
                </>
              </Show>
            </div>
          </aside>
        </Show>

        <Show when={() => ui.builderView !== '3d'}>
          <div class="trikomi-glass-panel trikomi-builder-2d-pane">
            <div style={{ flex: '7', minHeight: '0', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
              <GpuProfileCanvas />
            </div>
            <div style={{ flex: '3', minHeight: '0', display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', padding: '5px 10px', borderBottom: '1px solid rgba(255, 255, 255, 0.06)', background: 'rgba(12, 13, 22, 0.72)', flexShrink: '0' }}>
                <span style={{ fontSize: '10.5px', fontWeight: '600', color: 'rgba(206, 210, 226, 0.75)' }}>
                  Wrap Presets
                </span>
                <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                  <For each={() => WRAP_CURVE_PRESETS} key={(wp) => wp.id}>
                    {(wp) => (
                      <button
                        type="button"
                        class={() => `trikomi-pill ${getActiveWrapPresetId() === wp.id ? 'trikomi-pill--active' : ''}`}
                        onClick={() => applyWrapPreset(wp.id)}
                      >
                        {wp.label}
                      </button>
                    )}
                  </For>
                </div>
              </div>
              <div style={{ flex: '1', minHeight: '0' }}>
                <VectorCanvas
                  getLayers={() => {
                    void eyewearStore.pointsVersion;
                    return [
                      { id: 'wrap-left', points: mirrorPathPoints(eyewearStore.wrapPoints), color: '#f59e0b', closed: false, editable: false },
                      { id: 'wrap', points: eyewearStore.wrapPoints, color: '#f59e0b', closed: false, editable: true, lockEndsX: false },
                    ];
                  }}
                  label="Top Wrap Curve (Z vs X)"
                  onUpdatePoint={(_, idx, patch) => {
                    eyewearStore.updatePoint('wrap', idx, idx === 0 ? { ...patch, x: 0 } : patch);
                  }}
                  onInsertPoint={(_, afterIdx, x, y) => eyewearStore.insertPoint('wrap', afterIdx, x, y)}
                  onRemovePoint={(_, idx) => eyewearStore.removePoint('wrap', idx)}
                  onSetHandleMode={(_, idx, mode) => eyewearStore.setHandleMode('wrap', idx, mode)}
                  onCommit={() => eyewearStore.pushHistory()}
                />
              </div>
            </div>
          </div>
        </Show>

        <Show when={() => ui.builderView !== '2d'}>
          <div class="trikomi-glass-panel trikomi-builder-3d-pane">
            <TryOnStage embedded trackingBackend={trackingBackend} onSnapshotCaptured={(msg) => s.showToast(msg)} />
          </div>
        </Show>
      </div>
    </div>
  );
};
