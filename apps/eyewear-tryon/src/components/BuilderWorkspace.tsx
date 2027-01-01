import React, { useEffect, useMemo, useState } from 'react';
import { observer } from 'mobx-react-lite';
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
  type FramePreset,
  type PathPoint,
} from '@trikomi/core/eyewear';
import { GpuProfileCanvas } from '../../../eyewear-builder/src/components/GpuProfileCanvas';
import { VectorCanvas } from '../../../eyewear-builder/src/components/VectorCanvas';
import { CustomMaterialCombo, EyewearProduct, FitAdjustments } from '../types/eyewear';
import { TryOnStage } from './TryOnStage';

type BuilderTab = 'frames' | 'materials' | 'tune';
type FrameCategory = 'all' | 'dual' | 'double-bridge' | 'monoshield' | 'half-rim' | 'rimless';
type BuilderViewMode = '2d' | 'split' | '3d';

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
  product: EyewearProduct;
  fit: FitAdjustments;
  customFrames: FramePreset[];
  customCombos: CustomMaterialCombo[];
  frameOverrides: Record<string, FramePreset>;
  comboOverrides: Record<string, CustomMaterialCombo>;
  deletedFrameIds: string[];
  deletedComboIds: string[];
  editingComboId: string | null;
  onSelectCombo: (comboId: string) => void;
  onSaveCustomFrame: (name: string) => void;
  onUpdateFrame: (id: string) => void;
  onDeleteFrame: (id: string) => void;
  onSaveCustomCombo: (name: string) => void;
  onUpdateCombo: (id: string) => void;
  onApplyCustomCombo: (combo: CustomMaterialCombo) => void;
  onDeleteCombo: (id: string) => void;
  onResetLocalStorage: () => void;
  onSwitchToTryOn: () => void;
  onToast: (msg: string) => void;
}

export const BuilderWorkspace: React.FC<BuilderWorkspaceProps> = observer(({
  product,
  fit,
  customFrames,
  customCombos,
  frameOverrides,
  comboOverrides,
  deletedFrameIds,
  deletedComboIds,
  editingComboId,
  onSelectCombo,
  onSaveCustomFrame,
  onUpdateFrame,
  onDeleteFrame,
  onSaveCustomCombo,
  onUpdateCombo,
  onApplyCustomCombo,
  onDeleteCombo,
  onResetLocalStorage,
  onSwitchToTryOn,
  onToast,
}) => {
  const [builderView, setBuilderView] = useState<BuilderViewMode>('split');
  const [activeTab, setActiveTab] = useState<BuilderTab>('frames');
  const [catalogOpen, setCatalogOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState<FrameCategory>('all');
  const [savingFrameOpen, setSavingFrameOpen] = useState(false);
  const [newFrameName, setNewFrameName] = useState('');
  const [savingComboOpen, setSavingComboOpen] = useState(false);
  const [newComboName, setNewComboName] = useState('');
  const [confirmClearStorage, setConfirmClearStorage] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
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
  }, []);

  const allPresets = useMemo(
    () => [
      ...customFrames,
      ...FRAME_PRESETS.filter((fp) => !deletedFrameIds.includes(fp.id)).map(
        (fp) => frameOverrides[fp.id] ?? fp
      ),
    ],
    [customFrames, deletedFrameIds, frameOverrides]
  );

  const filteredPresets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allPresets.filter((fp) => {
      const mode = fp.frameMode ?? 'dual';
      if (category !== 'all' && mode !== category) return false;
      if (q && !fp.name.toLowerCase().includes(q) && !fp.id.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [allPresets, searchQuery, category]);

  const activePreset = allPresets.find((p) => p.id === eyewearStore.activeFrameId);

  const activeWrapPresetId = useMemo(() => {
    const endY = eyewearStore.wrapPoints[eyewearStore.wrapPoints.length - 1]?.y ?? -7;
    const match = WRAP_CURVE_PRESETS.find((wp) => Math.abs((wp.points[wp.points.length - 1]?.y ?? 0) - endY) < 0.25);
    return match?.id ?? null;
  }, [eyewearStore.pointsVersion, eyewearStore.wrapPoints]);

  const applyWrapPreset = (presetId: string) => {
    const wp = WRAP_CURVE_PRESETS.find((p) => p.id === presetId);
    if (!wp) return;
    eyewearStore.wrapPoints = wp.points.map((p) => ({ ...p }));
    eyewearStore.pointsVersion++;
    eyewearStore.pushHistory();
  };

  return (
    <div className="trikomi-builder-shell">
      <div className="trikomi-builder-toolbar">
        <div className="trikomi-builder-toolbar__info">
          <span className="trikomi-builder-badge">{eyewearStore.frameMode}</span>
          <span className="trikomi-builder-active-name">
            {activePreset?.name ?? 'Untitled Frame'}
          </span>
        </div>

        <div className="trikomi-builder-toolbar__actions">
          <div className="trikomi-builder-seg" role="group" aria-label="Builder View Mode">
            {(
              [
                { id: '2d', label: '2D' },
                { id: 'split', label: 'Split' },
                { id: '3d', label: '3D' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                className={`trikomi-builder-seg__btn ${builderView === m.id ? 'active' : ''}`}
                onClick={() => setBuilderView(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className={`trikomi-builder-btn ${catalogOpen ? 'active' : ''}`}
            onClick={() => setCatalogOpen((v) => !v)}
          >
            {catalogOpen ? 'Hide Tools' : 'Show Tools'}
          </button>
          <button
            type="button"
            className="trikomi-builder-btn"
            disabled={!eyewearStore.canUndo}
            onClick={() => eyewearStore.undo()}
            title="Undo (Ctrl+Z)"
          >
            Undo
          </button>
          <button
            type="button"
            className="trikomi-builder-btn"
            disabled={!eyewearStore.canRedo}
            onClick={() => eyewearStore.redo()}
            title="Redo (Ctrl+Y)"
          >
            Redo
          </button>
          <button
            type="button"
            className={`trikomi-builder-btn ${eyewearStore.wireframe ? 'active' : ''}`}
            onClick={() => eyewearStore.setParam('wireframe', !eyewearStore.wireframe)}
          >
            {eyewearStore.wireframe ? 'Wireframe: ON' : 'Wireframe'}
          </button>
          <button
            type="button"
            className="trikomi-builder-btn"
            onClick={() => {
              eyewearStore.resetDefaults();
              onToast('Reset builder defaults');
            }}
          >
            Reset
          </button>
          {activePreset && (
            <button
              type="button"
              className="trikomi-builder-btn active"
              onClick={() => onUpdateFrame(activePreset.id)}
              title={`Save tweaks into "${activePreset.name}"`}
            >
              Update Frame
            </button>
          )}
          <button
            type="button"
            className={`trikomi-builder-btn ${savingFrameOpen ? 'active' : ''}`}
            onClick={() => {
              setSavingFrameOpen((v) => !v);
              setNewFrameName('');
            }}
          >
            + Save as New
          </button>
          {activePreset && allPresets.length > 1 && (
            <button
              type="button"
              className="trikomi-builder-btn trikomi-builder-btn--danger"
              onClick={() => onDeleteFrame(activePreset.id)}
              title={`Delete ${activePreset.name}`}
            >
              Delete Frame
            </button>
          )}
          <button
            type="button"
            className={`trikomi-builder-btn ${confirmClearStorage ? 'trikomi-builder-btn--danger' : ''}`}
            onClick={() => {
              if (!confirmClearStorage) {
                setConfirmClearStorage(true);
                window.setTimeout(() => setConfirmClearStorage(false), 3500);
                return;
              }
              setConfirmClearStorage(false);
              onResetLocalStorage();
            }}
            title="Clear saved local workspace & custom presets"
          >
            {confirmClearStorage ? 'Confirm Clear?' : 'Clear Local'}
          </button>
          <button
            type="button"
            className="trikomi-builder-tryon-cta"
            onClick={onSwitchToTryOn}
          >
            Try On Frame →
          </button>
        </div>
      </div>

      {savingFrameOpen && (
        <form
          className="trikomi-inline-savebar"
          onSubmit={(e) => {
            e.preventDefault();
            const trimmed = newFrameName.trim();
            if (!trimmed) return;
            onSaveCustomFrame(trimmed);
            setNewFrameName('');
            setSavingFrameOpen(false);
          }}
        >
          <span className="trikomi-inline-savebar__label">Save current sculpted frame to local library:</span>
          <input
            type="text"
            className="trikomi-builder-search"
            placeholder="e.g. Studio Sculpt Aviator"
            value={newFrameName}
            onChange={(e) => setNewFrameName(e.target.value)}
            autoFocus
            style={{ maxWidth: 260 }}
          />
          <button type="submit" className="trikomi-builder-btn active">
            Save Frame
          </button>
          <button
            type="button"
            className="trikomi-builder-btn"
            onClick={() => setSavingFrameOpen(false)}
          >
            Cancel
          </button>
        </form>
      )}

      <div
        className={`trikomi-builder-grid ${builderView !== 'split' ? 'single-pane' : ''} ${
          catalogOpen ? '' : 'tools-hidden'
        }`}
      >
        {catalogOpen && (
          <aside className="trikomi-glass-panel trikomi-builder-sidebar" aria-label="Builder Controls">
            <div className="trikomi-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'frames'}
                className={`trikomi-tabs__btn ${activeTab === 'frames' ? 'trikomi-tabs__btn--active' : ''}`}
                onClick={() => setActiveTab('frames')}
              >
                Frames ({allPresets.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'materials'}
                className={`trikomi-tabs__btn ${activeTab === 'materials' ? 'trikomi-tabs__btn--active' : ''}`}
                onClick={() => setActiveTab('materials')}
              >
                Materials
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'tune'}
                className={`trikomi-tabs__btn ${activeTab === 'tune' ? 'trikomi-tabs__btn--active' : ''}`}
                onClick={() => setActiveTab('tune')}
              >
                Tune
              </button>
            </div>

            <div className="trikomi-builder-sidebar__body">
              {activeTab === 'frames' && (
                <>
                  <input
                    type="search"
                    className="trikomi-builder-search"
                    placeholder="Search frames..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />

                  <div className="trikomi-builder-pills">
                    {(
                      [
                        { id: 'all', label: 'All' },
                        { id: 'dual', label: 'Dual' },
                        { id: 'double-bridge', label: 'Aviator' },
                        { id: 'monoshield', label: 'Shield' },
                        { id: 'half-rim', label: 'Half-Rim' },
                        { id: 'rimless', label: 'Rimless' },
                      ] as const
                    ).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        className={`trikomi-pill ${category === cat.id ? 'trikomi-pill--active' : ''}`}
                        onClick={() => setCategory(cat.id)}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  <div className="trikomi-builder-preset-grid">
                    {filteredPresets.map((fp) => {
                      const active = eyewearStore.activeFrameId === fp.id;
                      const isCustom = customFrames.some((cf) => cf.id === fp.id);
                      return (
                        <div key={fp.id} className="trikomi-style-card-wrap">
                          <button
                            type="button"
                            className={`trikomi-style-card ${active ? 'trikomi-style-card--selected' : ''}`}
                            title={isCustom ? `${fp.name} (Custom)` : fp.name}
                            onClick={() =>
                              eyewearStore.applyFramePreset(fp.lensPoints, fp.framePoints, fp.rimCenterX, {
                                id: fp.id,
                                frameMode: fp.frameMode,
                                templeJoint: fp.templeJoint,
                                upperBridgePoints: fp.upperBridgePoints,
                              })
                            }
                          >
                            {isCustom && <span className="trikomi-custom-tag">Custom</span>}
                            <svg viewBox={fp.svgViewBox} className="trikomi-style-card__svg" aria-hidden="true">
                              {fp.thumbPaths.map((tp, idx) => (
                                <path
                                  key={idx}
                                  d={tp.d}
                                  fill={tp.role === 'lens' ? '#94a8c4' : '#0a0b0f'}
                                  fillOpacity={tp.role === 'lens' ? 0.88 : 1}
                                  stroke={tp.role === 'lens' ? 'none' : 'rgba(255, 255, 255, 0.35)'}
                                  strokeWidth={tp.role === 'lens' ? 0 : 0.7}
                                />
                              ))}
                            </svg>
                          </button>
                          <button
                            type="button"
                            className="trikomi-card-delete-btn"
                            aria-label={`Delete frame ${fp.name}`}
                            title={`Delete ${fp.name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteFrame(fp.id);
                            }}
                          >
                            ×
                          </button>
                        </div>
                      );
                    })}
                  </div>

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
                </>
              )}

              {activeTab === 'materials' && (
                <>
                  <div className="trikomi-control-group">
                    <div className="trikomi-control-group__header">
                      <span className="trikomi-control-group__label">Material Presets</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {editingComboId && (
                          <button
                            type="button"
                            className="trikomi-mini-add-btn"
                            onClick={() => onUpdateCombo(editingComboId)}
                            title="Update selected preset with current materials"
                          >
                            Update
                          </button>
                        )}
                        <button
                          type="button"
                          className="trikomi-mini-add-btn"
                          onClick={() => {
                            setSavingComboOpen((v) => !v);
                            setNewComboName('');
                          }}
                        >
                          + Save New
                        </button>
                      </div>
                    </div>
                    {savingComboOpen && (
                      <form
                        className="trikomi-mini-saveform"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const trimmed = newComboName.trim();
                          if (!trimmed) return;
                          onSaveCustomCombo(trimmed);
                          setNewComboName('');
                          setSavingComboOpen(false);
                        }}
                      >
                        <input
                          type="text"
                          className="trikomi-builder-search"
                          placeholder="Preset name..."
                          value={newComboName}
                          onChange={(e) => setNewComboName(e.target.value)}
                          autoFocus
                        />
                        <button type="submit" className="trikomi-builder-btn active">
                          Save
                        </button>
                      </form>
                    )}
                    <div className="trikomi-preset-swatches">
                      {customCombos.map((cc) => {
                        const fSpec = getFrameMaterial(cc.frameMaterialId);
                        const tSpec = getFrameMaterial(cc.templeMaterialId);
                        const lSpec = getLensMaterial(cc.lensMaterialId);
                        const active = eyewearStore.activeComboId === cc.id;
                        return (
                          <div key={cc.id} className="trikomi-preset-btn-wrap">
                            <button
                              type="button"
                              title={`${cc.name} (Custom Preset)`}
                              className={`trikomi-preset-btn ${active ? 'trikomi-preset-btn--active' : ''}`}
                              onClick={() => onApplyCustomCombo(cc)}
                            >
                              <span className="trikomi-preset-btn__trio">
                                <span style={{ backgroundColor: cc.frameColor ?? fSpec.attenuationColor ?? fSpec.color }} />
                                <span style={{ backgroundColor: tSpec.attenuationColor ?? tSpec.color }} />
                                <span style={{ backgroundColor: cc.lensTint ?? lSpec.gradientBottomColor ?? lSpec.color }} />
                              </span>
                            </button>
                            <button
                              type="button"
                              className="trikomi-card-delete-btn trikomi-card-delete-btn--sm"
                              aria-label={`Delete preset ${cc.name}`}
                              title="Delete custom preset"
                              onClick={() => onDeleteCombo(cc.id)}
                            >
                              ×
                            </button>
                          </div>
                        );
                      })}
                      {MATERIAL_COMBOS.filter((mc) => !deletedComboIds.includes(mc.id)).map((mc) => {
                        const ov = comboOverrides[mc.id];
                        const fSpec = getFrameMaterial(ov?.frameMaterialId ?? mc.frameMaterialId);
                        const tSpec = getFrameMaterial(ov?.templeMaterialId ?? mc.templeMaterialId);
                        const lSpec = getLensMaterial(ov?.lensMaterialId ?? mc.lensMaterialId);
                        const active = eyewearStore.activeComboId === mc.id;
                        return (
                          <div key={mc.id} className="trikomi-preset-btn-wrap">
                            <button
                              type="button"
                              title={`${mc.name} — ${mc.tagline}`}
                              className={`trikomi-preset-btn ${active ? 'trikomi-preset-btn--active' : ''}`}
                              onClick={() => onSelectCombo(mc.id)}
                            >
                              <span className="trikomi-preset-btn__trio">
                                <span style={{ backgroundColor: ov?.frameColor ?? fSpec.attenuationColor ?? fSpec.color }} />
                                <span style={{ backgroundColor: tSpec.attenuationColor ?? tSpec.color }} />
                                <span style={{ backgroundColor: ov?.lensTint ?? lSpec.gradientBottomColor ?? lSpec.color }} />
                              </span>
                            </button>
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
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="trikomi-control-group">
                    <span className="trikomi-control-group__label">Frame Rim Material</span>
                    <div className="trikomi-builder-swatch-grid">
                      {FRAME_MATERIALS.map((fm) => (
                        <button
                          key={fm.id}
                          type="button"
                          title={`${fm.name} (${fm.category})`}
                          aria-label={fm.name}
                          className={`trikomi-builder-swatch-btn ${
                            eyewearStore.frameMaterialId === fm.id ? 'active' : ''
                          }`}
                          onClick={() => eyewearStore.setFrameMaterial(fm.id)}
                        >
                          <span
                            className="trikomi-builder-swatch-btn__dot"
                            style={{ backgroundColor: fm.attenuationColor ?? fm.color }}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="trikomi-control-group">
                    <span className="trikomi-control-group__label">Lens Material</span>
                    <div className="trikomi-builder-swatch-grid">
                      {LENS_MATERIALS.map((lm) => (
                        <button
                          key={lm.id}
                          type="button"
                          title={`${lm.name} (${lm.realWorldType})`}
                          aria-label={lm.name}
                          className={`trikomi-builder-swatch-btn ${
                            eyewearStore.lensMaterialId === lm.id ? 'active' : ''
                          }`}
                          onClick={() => eyewearStore.setLensMaterial(lm.id)}
                        >
                          <span
                            className="trikomi-builder-swatch-btn__dot"
                            style={{
                              background: lm.gradientBottomColor
                                ? `linear-gradient(180deg, ${lm.color} 0%, ${lm.gradientBottomColor} 100%)`
                                : lm.color,
                            }}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'tune' && (
                <>
                  <div className="trikomi-sliders">
                    {(
                      [
                        { label: 'Lens Width', key: 'lensWidth', min: 36, max: 66, step: 1, unit: 'mm' },
                        { label: 'Lens Height', key: 'lensHeight', min: 26, max: 56, step: 1, unit: 'mm' },
                        { label: 'Bridge Width', key: 'bridgeWidth', min: 10, max: 28, step: 1, unit: 'mm' },
                        { label: 'Rim Thick', key: 'rimThickness', min: 1.0, max: 6.0, step: 0.2, unit: 'mm' },
                        { label: 'Temple Len', key: 'templeLength', min: 120, max: 160, step: 1, unit: 'mm' },
                        { label: 'Half-Rim Crop', key: 'frameCrop', min: 0, max: 0.85, step: 0.05, unit: '' },
                      ] as const
                    ).map((cfg) => {
                      const val = eyewearStore[cfg.key];
                      const pct = ((val - cfg.min) / (cfg.max - cfg.min)) * 100;
                      return (
                        <label key={cfg.key} className="trikomi-slider-row">
                          <span className="trikomi-slider-row__name">{cfg.label}</span>
                          <input
                            type="range"
                            min={cfg.min}
                            max={cfg.max}
                            step={cfg.step}
                            value={val}
                            onChange={(e) => eyewearStore.setParam(cfg.key, parseFloat(e.target.value))}
                            className="trikomi-slider"
                            style={{ '--slider-percent': `${pct}%` } as React.CSSProperties}
                          />
                          <span className="trikomi-slider-row__value">
                            {cfg.step < 1 ? val.toFixed(1) : val}
                            {cfg.unit ? ` ${cfg.unit}` : ''}
                          </span>
                        </label>
                      );
                    })}
                  </div>

                  <div className="trikomi-control-group">
                    <span className="trikomi-control-group__label">Top Wrap Curve</span>
                    <div className="trikomi-builder-pills">
                      {WRAP_CURVE_PRESETS.map((wp) => (
                        <button
                          key={wp.id}
                          type="button"
                          className={`trikomi-pill ${activeWrapPresetId === wp.id ? 'trikomi-pill--active' : ''}`}
                          onClick={() => applyWrapPreset(wp.id)}
                        >
                          {wp.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="trikomi-control-group">
                    <span className="trikomi-control-group__label">Geometry Options</span>
                    <label className="trikomi-toggle-row">
                      <span>Show Nose Pads</span>
                      <input
                        type="checkbox"
                        checked={eyewearStore.showNosePads}
                        onChange={(e) => eyewearStore.setParam('showNosePads', e.target.checked)}
                      />
                    </label>
                    <label className="trikomi-toggle-row">
                      <span>Endpiece Lugs</span>
                      <input
                        type="checkbox"
                        checked={eyewearStore.showEndpieceLugs}
                        onChange={(e) => eyewearStore.setParam('showEndpieceLugs', e.target.checked)}
                      />
                    </label>
                    <label className="trikomi-toggle-row">
                      <span>Gradient Lens</span>
                      <input
                        type="checkbox"
                        checked={eyewearStore.gradientLens}
                        onChange={(e) => eyewearStore.setParam('gradientLens', e.target.checked)}
                      />
                    </label>
                  </div>

                  <div className="trikomi-builder-shortcuts">
                    <div className="trikomi-control-group__label">2D Editor Controls</div>
                    <div><strong>Drag Rose Dot</strong> — Move Temple Hinge</div>
                    <div><strong>Alt + Click</strong> — Add Bezier Point</div>
                    <div><strong>Right-Click</strong> — Remove Point</div>
                    <div><strong>K / J / L</strong> — Sharp / Left / Right Handle</div>
                    <div><strong>Ctrl + Shift + Drag</strong> — Pan View</div>
                  </div>
                </>
              )}
            </div>
          </aside>
        )}

        {builderView !== '3d' && (
          <div className="trikomi-glass-panel trikomi-builder-2d-pane">
            <div style={{ flex: 7, minHeight: 0, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
              <GpuProfileCanvas />
            </div>
            <div style={{ flex: 3, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '5px 10px',
                  borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
                  background: 'rgba(12, 13, 22, 0.72)',
                  flexShrink: 0,
                }}
              >
                <span style={{ fontSize: 10.5, fontWeight: 600, color: 'rgba(206, 210, 226, 0.75)' }}>
                  Wrap Presets
                </span>
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {WRAP_CURVE_PRESETS.map((wp) => (
                    <button
                      key={wp.id}
                      type="button"
                      className={`trikomi-pill ${activeWrapPresetId === wp.id ? 'trikomi-pill--active' : ''}`}
                      onClick={() => applyWrapPreset(wp.id)}
                    >
                      {wp.label}
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ flex: 1, minHeight: 0 }}>
                <VectorCanvas
                layers={[
                  {
                    id: 'wrap-left',
                    points: mirrorPathPoints(eyewearStore.wrapPoints),
                    color: '#f59e0b',
                    closed: false,
                    editable: false,
                  },
                  {
                    id: 'wrap',
                    points: eyewearStore.wrapPoints,
                    color: '#f59e0b',
                    closed: false,
                    editable: true,
                    lockEndsX: false,
                  },
                ]}
                label="Top Wrap Curve (Z vs X)"
                onUpdatePoint={(_, idx, patch) => {
                  eyewearStore.updatePoint('wrap', idx, idx === 0 ? { ...patch, x: 0 } : patch);
                }}
                onInsertPoint={(_, afterIdx, x, y) => {
                  eyewearStore.insertPoint('wrap', afterIdx, x, y);
                }}
                onRemovePoint={(_, idx) => {
                  eyewearStore.removePoint('wrap', idx);
                }}
                onSetHandleMode={(_, idx, mode) => {
                  eyewearStore.setHandleMode('wrap', idx, mode);
                }}
                onCommit={() => eyewearStore.pushHistory()}
                />
              </div>
            </div>
          </div>
        )}

        {builderView !== '2d' && (
          <div className="trikomi-glass-panel trikomi-builder-3d-pane">
            <TryOnStage embedded product={product} fit={fit} onSnapshotCaptured={onToast} />
          </div>
        )}
      </div>
    </div>
  );
});
