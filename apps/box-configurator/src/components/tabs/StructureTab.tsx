import { createState, watch } from '@trikomi/core/ui';
import { convertToDisplay, convertToInternal, formatCmyk, boxConfigStore as configStore } from '@trikomi/core/box';

function DimensionInput(props: { value: () => number; onChange: (val: number) => void }) {
  const state = createState({
    localVal: props.value().toString(),
  });

  watch(
    () => props.value(),
    (val) => {
      if (parseFloat(state.localVal) !== val) {
        state.localVal = val.toString();
      }
    }
  );

  const handleInput = (e: Event) => {
    const newVal = (e.currentTarget as HTMLInputElement).value;
    state.localVal = newVal;
    const parsed = parseFloat(newVal);
    if (Number.isFinite(parsed) && parsed > 0 && parsed !== props.value()) {
      props.onChange(parsed);
    }
  };

  const handleBlur = () => {
    const parsed = parseFloat(state.localVal);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      state.localVal = props.value().toString();
    }
  };

  const adjust = (delta: number) => {
    const next = Math.max(0.1, Math.round((props.value() + delta) * 10) / 10);
    props.onChange(next);
    state.localVal = next.toString();
  };

  return (
    <div className="dimension-input-container">
      <button className="dimension-input-btn" onClick={() => adjust(-0.1)}>-</button>
      <input
        type="number"
        step="0.1"
        min="0.1"
        className="dimension-input-field"
        value={() => state.localVal}
        onInput={handleInput}
        onBlur={handleBlur}
      />
      <button className="dimension-input-btn" onClick={() => adjust(0.1)}>+</button>
    </div>
  );
}

function CoordinateInput(props: { value: () => number; onChange: (val: number) => void }) {
  const state = createState({
    localVal: props.value().toString(),
  });

  watch(
    () => props.value(),
    (val) => {
      if (parseFloat(state.localVal) !== val) {
        state.localVal = val.toString();
      }
    }
  );

  const handleInput = (e: Event) => {
    const newVal = (e.currentTarget as HTMLInputElement).value;
    state.localVal = newVal;
    const parsed = parseFloat(newVal);
    if (Number.isFinite(parsed) && parsed !== props.value()) {
      props.onChange(parsed);
    }
  };

  const handleBlur = () => {
    const parsed = parseFloat(state.localVal);
    if (!Number.isFinite(parsed)) {
      state.localVal = props.value().toString();
    }
  };

  const adjust = (delta: number) => {
    const next = Math.round((props.value() + delta) * 10) / 10;
    props.onChange(next);
    state.localVal = next.toString();
  };

  return (
    <div className="dimension-input-container">
      <button className="dimension-input-btn" onClick={() => adjust(-0.5)}>-</button>
      <input
        type="number"
        step="0.5"
        className="dimension-input-field"
        value={() => state.localVal}
        onInput={handleInput}
        onBlur={handleBlur}
      />
      <button className="dimension-input-btn" onClick={() => adjust(0.5)}>+</button>
    </div>
  );
}

function SelectedNodeEditor() {
  return (
    <>
      {() => {
        const nodeId = configStore.selectedNodeId;
        if (!nodeId) {
          return (
            <div className="control-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '120px', color: 'var(--color-text-muted)' }}>
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: '8px', opacity: 0.5 }}>
                <polygon points="12 2 2 7 12 12 22 7 12 2"></polygon>
                <polyline points="2 17 12 22 22 17"></polyline>
                <polyline points="2 12 12 17 22 12"></polyline>
              </svg>
              Select a panel to edit
            </div>
          );
        }
        const layout = configStore.flattenedLayout[nodeId];
        if (!layout) return null;

        const isRotated = Math.abs(layout.rotation) % 180 === 90;
        const displayWidth = isRotated ? layout.h : layout.w;
        const displayHeight = isRotated ? layout.w : layout.h;

        const onVisualWidthChange = (val: number) => {
          const internalVal = configStore.convertToInternal(val);
          if (isRotated) configStore.updateNodeDimension(nodeId, 'height', internalVal);
          else configStore.updateNodeDimension(nodeId, 'width', internalVal);
        };

        const onVisualHeightChange = (val: number) => {
          const internalVal = configStore.convertToInternal(val);
          if (isRotated) configStore.updateNodeDimension(nodeId, 'width', internalVal);
          else configStore.updateNodeDimension(nodeId, 'height', internalVal);
        };

        const isVisualWidthLinked = isRotated ? false : nodeId !== configStore.rootNode.id;
        const isVisualHeightLinked = isRotated ? nodeId !== configStore.rootNode.id : false;

        return (
          <div className="control-card">
            <div className="control-card-title" style={{ justifyContent: 'space-between' }}>
              <span>{`Selected: ${layout.node.name}`}</span>
              {layout.node.shapeTemplateId && (
                <button
                  onClick={() => configStore.setEditingTemplateId(layout.node.shapeTemplateId!)}
                  className="primary-btn"
                  style={{ padding: '4px 8px', fontSize: '11px', borderRadius: '4px' }}
                >
                  Edit Shape
                </button>
              )}
            </div>

            {nodeId !== configStore.rootNode.id && (
              <>
                <div className="control-group" style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', margin: '8px 0' }}>
                  <label style={{ fontSize: '0.75rem' }}>Shape Style</label>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                    <select
                      value={layout.node.shapeTemplateId || ''}
                      onChange={(e) => {
                        layout.node.shapeTemplateId = (e.currentTarget as HTMLSelectElement).value || undefined;
                      }}
                      style={{
                        background: '#1f2937',
                        color: 'white',
                        border: '1px solid var(--color-border)',
                        padding: '4px 8px',
                        borderRadius: '4px',
                        fontSize: '0.85rem',
                        outline: 'none',
                        cursor: 'pointer',
                        maxWidth: '140px'
                      }}
                    >
                      <option value="">Default Flap</option>
                      {Object.values(configStore.templates)
                        .filter((t) => !t.id.startsWith('temp-hole-'))
                        .map((t) => (
                          <option value={t.id}>{t.name}</option>
                        ))}
                    </select>
                    <button
                      onClick={() => configStore.createCustomShapeTemplate(nodeId)}
                      title="Create Custom Shape"
                      style={{
                        background: 'rgba(99, 102, 241, 0.2)',
                        border: '1px solid #6366f1',
                        color: '#a5b4fc',
                        padding: '4px 8px',
                        borderRadius: '4px',
                        fontSize: '0.9rem',
                        fontWeight: 'bold',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        outline: 'none',
                        height: '28px',
                        width: '28px'
                      }}
                    >
                      +
                    </button>
                  </div>
                </div>
                {layout.node.shapeTemplateId && (
                  <div className="toggle-switch-container" style={{ margin: '8px 0 12px 0', paddingBottom: '8px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                    <span className="toggle-switch-label" style={{ fontSize: '0.75rem' }}>Flip Style Horizontally</span>
                    <label className="toggle-switch">
                      <input
                        type="checkbox"
                        checked={!!layout.node.flipped}
                        onChange={(e) => {
                          configStore.setNodeFlipped(nodeId, (e.currentTarget as HTMLInputElement).checked);
                        }}
                      />
                      <span className="toggle-slider"></span>
                    </label>
                  </div>
                )}
              </>
            )}

            <div className="control-group" style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <label style={{ fontSize: '0.75rem', display: 'flex', flexDirection: 'column' }}>
                <span>{`Width (${configStore.activeUnit})`}</span>
                {isVisualWidthLinked && <span style={{ color: 'var(--color-text-muted)', fontSize: '10px', fontStyle: 'italic' }}>Linked</span>}
              </label>
              <DimensionInput
                value={() => Math.round(displayWidth * 10) / 10}
                onChange={onVisualWidthChange}
              />
            </div>

            <div className="control-group" style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <label style={{ fontSize: '0.75rem', display: 'flex', flexDirection: 'column' }}>
                <span>{`Height / Length (${configStore.activeUnit})`}</span>
                {isVisualHeightLinked && <span style={{ color: 'var(--color-text-muted)', fontSize: '10px', fontStyle: 'italic' }}>Linked</span>}
              </label>
              <DimensionInput
                value={() => Math.round(displayHeight * 10) / 10}
                onChange={onVisualHeightChange}
              />
            </div>

            <div className="control-group" style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: '10px', paddingTop: '8px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
              <label style={{ fontSize: '0.75rem' }}>Panel Color</label>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <input
                  type="color"
                  value={layout.node.color || '#ffffff'}
                  onInput={(e) => { configStore.setNodeColor(nodeId, (e.currentTarget as HTMLInputElement).value); }}
                  style={{ padding: '0', height: '28px', width: '36px', border: 'none', background: 'transparent', cursor: 'pointer', outline: 'none' }}
                />
                <span style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)', fontFamily: 'monospace' }}>
                  {formatCmyk(layout.node.color || '#ffffff')}
                </span>
              </div>
            </div>

            {nodeId !== configStore.rootNode.id && (
              <button
                onClick={() => configStore.deleteNode(nodeId)}
                style={{
                  marginTop: '6px',
                  background: 'rgba(239, 68, 68, 0.06)',
                  borderColor: 'rgba(239, 68, 68, 0.15)',
                  color: '#f87171',
                  width: '100%',
                  fontSize: '11px',
                  padding: '6px'
                }}
                onMouseEnter={(e) => {
                  const el = e.currentTarget as HTMLElement;
                  el.style.background = '#ef4444';
                  el.style.color = 'white';
                  el.style.borderColor = '#ef4444';
                }}
                onMouseLeave={(e) => {
                  const el = e.currentTarget as HTMLElement;
                  el.style.background = 'rgba(239, 68, 68, 0.06)';
                  el.style.color = '#f87171';
                  el.style.borderColor = 'rgba(239, 68, 68, 0.15)';
                }}
              >
                Delete Panel
              </button>
            )}
          </div>
        );
      }}
    </>
  );
}

function CutoutEditorCard() {
  return (
    <>
      {() => {
        const nodeId = configStore.selectedNodeId;
        if (!nodeId) return null;
        const layout = configStore.flattenedLayout[nodeId];
        if (!layout) return null;

        return (
          <div className="control-card">
            <div className="control-card-title">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                <circle cx="12" cy="12" r="3"></circle>
              </svg>
              Cutouts & Holes
            </div>

            <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
              <button className="secondary-btn" onClick={() => configStore.addHole(nodeId, 'circle')} style={{ flex: 1, padding: '4px', fontSize: '11px' }}>+ Circle</button>
              <button className="secondary-btn" onClick={() => configStore.addHole(nodeId, 'rectangle')} style={{ flex: 1, padding: '4px', fontSize: '11px' }}>+ Rect</button>
              <button className="secondary-btn" onClick={() => configStore.addHole(nodeId, 'euro-hole')} style={{ flex: 1, padding: '4px', fontSize: '11px' }}>+ Euro</button>
              <button className="secondary-btn" onClick={() => configStore.addHole(nodeId, 'custom')} style={{ flex: 1, padding: '4px', fontSize: '11px' }}>+ Custom</button>
            </div>

            {layout.node.holes && layout.node.holes.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {layout.node.holes.map((hole) => (
                  <div style={{ background: 'rgba(255,255,255,0.03)', padding: '8px', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.05)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <span style={{ fontSize: '12px', fontWeight: 600, textTransform: 'capitalize' }}>{`${hole.type} Hole`}</span>
                      {hole.type === 'custom' && hole.shapeTemplateId && (
                        <button
                          onClick={() => configStore.setEditingTemplateId(hole.shapeTemplateId!)}
                          className="primary-btn"
                          style={{ padding: '2px 6px', fontSize: '10px', borderRadius: '4px' }}
                        >
                          Edit Shape
                        </button>
                      )}
                      <button
                        onClick={() => configStore.removeHole(nodeId, hole.id)}
                        style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', fontSize: '12px' }}
                      >
                        Remove
                      </button>
                    </div>

                    {hole.type === 'custom' && (
                      <div className="control-group" style={{ marginBottom: '8px' }}>
                        <label style={{ fontSize: '10px' }}>Shape Template</label>
                        <select
                          value={hole.shapeTemplateId || ''}
                          onChange={(e) => {
                            configStore.updateHole(nodeId, hole.id, { shapeTemplateId: (e.currentTarget as HTMLSelectElement).value || undefined });
                          }}
                          style={{
                            background: '#1f2937', color: 'white', border: '1px solid var(--color-border)',
                            padding: '4px 8px', borderRadius: '4px', fontSize: '0.85rem', outline: 'none',
                            cursor: 'pointer', width: '100%'
                          }}
                        >
                          <option value="">Select Template</option>
                          {Object.values(configStore.templates)
                            .filter((t) => t.id.startsWith('temp-hole-'))
                            .map((t) => (
                              <option value={t.id}>{t.name}</option>
                            ))}
                        </select>
                      </div>
                    )}

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                      <div className="control-group">
                        <label style={{ fontSize: '10px' }}>Offset X</label>
                        <CoordinateInput value={() => hole.x} onChange={(v) => configStore.updateHole(nodeId, hole.id, { x: v })} />
                      </div>
                      <div className="control-group">
                        <label style={{ fontSize: '10px' }}>Offset Y</label>
                        <CoordinateInput value={() => hole.y} onChange={(v) => configStore.updateHole(nodeId, hole.id, { y: v })} />
                      </div>
                      {hole.type === 'circle' ? (
                        <div className="control-group" style={{ gridColumn: 'span 2' }}>
                          <label style={{ fontSize: '10px' }}>Radius</label>
                          <DimensionInput value={() => hole.radius ?? 0.3} onChange={(v) => configStore.updateHole(nodeId, hole.id, { radius: v })} />
                        </div>
                      ) : (
                        <>
                          <div className="control-group">
                            <label style={{ fontSize: '10px' }}>Width</label>
                            <DimensionInput value={() => hole.width ?? 0.6} onChange={(v) => configStore.updateHole(nodeId, hole.id, { width: v })} />
                          </div>
                          <div className="control-group">
                            <label style={{ fontSize: '10px' }}>Height</label>
                            <DimensionInput value={() => hole.height ?? 0.6} onChange={(v) => configStore.updateHole(nodeId, hole.id, { height: v })} />
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', textAlign: 'center', padding: '12px 0' }}>
                No cutouts added yet.
              </div>
            )}
          </div>
        );
      }}
    </>
  );
}

function BoxDimensionsAndSlidersCard() {
  const state = createState({
    angleMode: 'closed' as 'closed' | 'open',
  });

  const roundDisp = (v: number) => Math.round(convertToDisplay(v, configStore.activeUnit) * 10) / 10;

  return (
    <div className="control-card">
      <div className="control-card-title" style={{ justifyContent: 'space-between' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          </svg>
          Box Size &amp; Animation
        </span>
        <span
          style={{
            fontSize: '10px',
            fontWeight: 600,
            padding: '2px 8px',
            borderRadius: '999px',
            background: 'rgba(34, 211, 238, 0.12)',
            border: '1px solid rgba(34, 211, 238, 0.35)',
            color: '#67e8f9',
            maxWidth: '140px',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            flexShrink: 0,
            textTransform: 'none',
            letterSpacing: '0.01em',
          }}
          title={() => {
            const activeNode = configStore.selectedNodeId ? configStore.flattenedLayout[configStore.selectedNodeId]?.node : null;
            return `Active Panel: ${activeNode?.name ?? 'None'}`;
          }}
        >
          {() => {
            const activeNode = configStore.selectedNodeId ? configStore.flattenedLayout[configStore.selectedNodeId]?.node : null;
            return activeNode?.name ?? 'None';
          }}
        </span>
      </div>

      <div className="control-group" style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
        <label style={{ fontSize: '0.74rem', whiteSpace: 'nowrap' }}>{() => `Width (${configStore.activeUnit})`}</label>
        <DimensionInput
          value={() => roundDisp(configStore.boxWidth)}
          onChange={(v) => { configStore.boxWidth = convertToInternal(v, configStore.activeUnit); }}
        />
      </div>

      <div className="control-group" style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
        <label style={{ fontSize: '0.74rem', whiteSpace: 'nowrap' }}>{() => `Height (${configStore.activeUnit})`}</label>
        <DimensionInput
          value={() => roundDisp(configStore.boxHeight)}
          onChange={(v) => { configStore.boxHeight = convertToInternal(v, configStore.activeUnit); }}
        />
      </div>

      <div className="control-group" style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: '8px', paddingBottom: '10px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <label style={{ fontSize: '0.74rem', whiteSpace: 'nowrap' }}>{() => `Depth (${configStore.activeUnit})`}</label>
        <DimensionInput
          value={() => roundDisp(configStore.boxDepth)}
          onChange={(v) => { configStore.boxDepth = convertToInternal(v, configStore.activeUnit); }}
        />
      </div>

      <div className="control-group" style={{ marginTop: '10px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
          <label style={{ margin: '0' }}>Fold ↔ Unfold</label>
          <span style={{ fontSize: '11px', color: '#94a3b8' }}>{() => `${Math.round(configStore.unfoldProgress * 100)}%`}</span>
        </div>
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={() => configStore.unfoldProgress}
          onInput={(e) => configStore.setUnfoldProgress(parseFloat((e.currentTarget as HTMLInputElement).value))}
        />
      </div>

      {() => {
        const activeLayout = configStore.selectedNodeId ? configStore.flattenedLayout[configStore.selectedNodeId] : null;
        const activeNode = activeLayout?.node ?? null;
        if (!activeNode || activeNode.id === configStore.rootNode.id) return null;

        const getOpenAngleAtHalf = (node: typeof activeNode): number => {
          if (!node) return 0;
          const start = Math.max(0, Math.min(0.95, node.animStart ?? 0));
          const end = Math.max(start + 0.05, Math.min(1, node.animEnd ?? 1));
          const t = 0.5 <= start ? 0 : 0.5 >= end ? 1 : (0.5 - start) / (end - start);
          return node.foldedAngle + (node.unfoldedAngle - node.foldedAngle) * t;
        };

        const activeAngle = state.angleMode === 'closed' ? activeNode.foldedAngle : getOpenAngleAtHalf(activeNode);
        const angleMin = state.angleMode === 'open' ? Math.min(activeNode.foldedAngle, activeNode.unfoldedAngle) : -180;
        const angleMax = state.angleMode === 'open' ? Math.max(activeNode.foldedAngle, activeNode.unfoldedAngle) : 180;

        return (
          <div className="control-group" style={{ marginTop: '10px', paddingTop: '8px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <label style={{ margin: '0' }}>{`Panel Rotation (${activeNode.name})`}</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <input
                  type="number"
                  min={angleMin}
                  max={angleMax}
                  step="1"
                  value={Math.round(activeAngle * 10) / 10}
                  onInput={(e) => {
                    const val = parseFloat((e.currentTarget as HTMLInputElement).value);
                    if (Number.isFinite(val)) {
                      const clamped = Math.max(angleMin, Math.min(angleMax, val));
                      configStore.setNodeAngle(activeNode.id, state.angleMode, clamped);
                    }
                  }}
                  style={{
                    width: '58px',
                    padding: '2px 6px',
                    fontSize: '11px',
                    color: '#e2e8f0',
                    background: 'rgba(15, 23, 42, 0.7)',
                    border: '1px solid rgba(148, 163, 184, 0.25)',
                    borderRadius: '4px',
                    textAlign: 'right',
                  }}
                />
                <span style={{ fontSize: '11px', color: '#94a3b8' }}>°</span>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '12px', marginBottom: '6px', fontSize: '11px', color: '#cbd5e1' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', margin: '0' }}>
                <input
                  type="radio"
                  name="panel-angle-mode"
                  checked={state.angleMode === 'closed'}
                  onChange={() => {
                    state.angleMode = 'closed';
                    configStore.setUnfoldProgress(0);
                  }}
                />
                Closed
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', margin: '0' }}>
                <input
                  type="radio"
                  name="panel-angle-mode"
                  checked={state.angleMode === 'open'}
                  onChange={() => {
                    state.angleMode = 'open';
                    configStore.setUnfoldProgress(0.5);
                  }}
                />
                Open
              </label>
            </div>
            <input
              type="range"
              min={angleMin}
              max={angleMax}
              step="1"
              value={activeAngle}
              onInput={(e) => configStore.setNodeAngle(activeNode.id, state.angleMode, parseFloat((e.currentTarget as HTMLInputElement).value))}
            />
          </div>
        );
      }}

      {() => configStore.assemblies.length > 1 && (
        <div className="control-group" style={{ marginTop: '8px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
            <label style={{ margin: '0' }}>Open ↔ Close</label>
            <span style={{ fontSize: '11px', color: '#94a3b8' }}>{() => `${Math.round(configStore.assemblyOpenProgress * 100)}%`}</span>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={() => configStore.assemblyOpenProgress}
            onInput={(e) => configStore.setAssemblyOpenProgress(parseFloat((e.currentTarget as HTMLInputElement).value))}
          />
        </div>
      )}
    </div>
  );
}

export function StructureTab() {
  const state = createState({
    showAdvanced: false,
  });

  return (
    <>
      <BoxDimensionsAndSlidersCard />

      <button
        className="camera-btn"
        onClick={() => { state.showAdvanced = !state.showAdvanced; }}
        style={() => ({
          width: '100%',
          marginBottom: '10px',
          padding: '7px 10px',
          fontSize: '11px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: state.showAdvanced ? 'rgba(129, 140, 248, 0.14)' : 'rgba(15, 23, 42, 0.45)',
          borderColor: state.showAdvanced ? '#818cf8' : 'rgba(255,255,255,0.1)',
        })}
      >
        <span>Advanced Panel & Cutout Controls</span>
        <span>{() => (state.showAdvanced ? '▴' : '▾')}</span>
      </button>

      {() => state.showAdvanced && (
        <>
          <SelectedNodeEditor />
          <CutoutEditorCard />
        </>
      )}
    </>
  );
}
