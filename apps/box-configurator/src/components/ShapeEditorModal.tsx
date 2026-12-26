import { createState, onMount, onCleanup } from '@trikomi/core/ui';
import { PathCommand, EdgeType, BoxNode, convertLineToBezier, boxConfigStore as configStore } from '@trikomi/core/box';
import { GpuProfileCanvas } from './GpuProfileCanvas';

export function ShapeEditorModal() {
  const state = createState({
    selectedPointIndex: null as number | null,
  });

  const getTemplate = () => {
    const templateId = configStore.editingTemplateId;
    return templateId ? configStore.templates[templateId] : null;
  };

  const getAttachedEdges = (templateId: string) => {
    const attachedEdges = new Set<EdgeType>();
    const collectAttachedEdges = (n: BoxNode) => {
      if (n.shapeTemplateId === templateId) {
        (['top', 'bottom', 'left', 'right'] as EdgeType[]).forEach((e) => {
          if (n.attachments?.[e]) attachedEdges.add(e);
        });
      }
      (['top', 'bottom', 'left', 'right'] as EdgeType[]).forEach((e) => {
        if (n.attachments?.[e]) collectAttachedEdges(n.attachments[e]!);
      });
    };
    collectAttachedEdges(configStore.rootNode);
    return attachedEdges;
  };

  const isLockedAnchor = (index: number) => {
    const template = getTemplate();
    if (!template) return false;
    const isHole = template.id.startsWith('temp-hole-');
    if (isHole) return false;
    if (index === 0 || index === 1 || index === template.path.length - 1) return true;
    const cmd = template.path[index];
    if (!cmd) return false;
    const attachedEdges = getAttachedEdges(template.id);
    const eps = 1e-3;
    if (attachedEdges.has('top') && Math.abs(cmd.y - 1) < eps) return true;
    if (attachedEdges.has('bottom') && Math.abs(cmd.y) < eps) return true;
    if (attachedEdges.has('left') && Math.abs(cmd.x + 0.5) < eps) return true;
    if (attachedEdges.has('right') && Math.abs(cmd.x - 0.5) < eps) return true;
    return false;
  };

  const clampRelX = (x: number) => Math.max(-1, Math.min(1, x));
  const clampRelY = (y: number) => Math.max(-1, Math.min(2, y));

  const handleDeletePoint = (index: number) => {
    const template = getTemplate();
    if (!template || template.path.length <= 2) return;
    if (isLockedAnchor(index)) return;
    configStore.deleteTemplatePathCommand(template.id, index);
    state.selectedPointIndex = Math.max(0, index - 1);
  };

  const handleConvertToBezier = (index: number) => {
    const template = getTemplate();
    if (!template || index === 0) return;
    const curr = template.path[index];
    const prev = template.path[index - 1];
    const cps = convertLineToBezier({ x: prev.x, y: prev.y }, { x: curr.x, y: curr.y });

    configStore.updateTemplatePathCommand(template.id, index, {
      type: 'C',
      x: curr.x,
      y: curr.y,
      cp1x: cps.cp1x,
      cp1y: cps.cp1y,
      cp2x: cps.cp2x,
      cp2y: cps.cp2y,
    });
  };

  const handleConvertToLine = (index: number) => {
    const template = getTemplate();
    if (!template || index === 0) return;
    const curr = template.path[index];
    configStore.updateTemplatePathCommand(template.id, index, {
      type: 'L',
      x: curr.x,
      y: curr.y,
    });
  };

  const handleAnchorDblClick = (index: number) => {
    const template = getTemplate();
    if (!template || index === 0 || isLockedAnchor(index)) return;
    const cmd = template.path[index];
    if (cmd.type === 'C') {
      handleConvertToLine(index);
    } else {
      handleConvertToBezier(index);
    }
  };

  const handleCoordChange = (index: number, field: keyof PathCommand, value: number) => {
    const template = getTemplate();
    if (!template || !Number.isFinite(value)) return;
    const cmd = template.path[index];
    const updated = {
      ...cmd,
      [field]: field === 'x' || field === 'cp1x' || field === 'cp2x' ? clampRelX(value) : clampRelY(value),
    } as PathCommand;
    configStore.updateTemplatePathCommand(template.id, index, updated);
  };

  onMount(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const template = getTemplate();
      if (!template) return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && state.selectedPointIndex !== null && state.selectedPointIndex > 0) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        handleDeletePoint(state.selectedPointIndex);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    onCleanup(() => window.removeEventListener('keydown', handleKeyDown));
  });

  const buildCanvasProps = () => {
    const template = getTemplate();
    const isHole = template ? template.id.startsWith('temp-hole-') : false;
    return {
      unitScale: 2.0,
      initialPanX: 0,
      initialPanY: isHole ? 0 : -0.5,
      initialZoom: 1,
      invertY: true,
      clampX: clampRelX,
      clampY: clampRelY,
      referenceBox: {
        minX: -0.5,
        minY: isHole ? -0.5 : 0,
        maxX: 0.5,
        maxY: isHole ? 0.5 : 1,
        showOriginDot: isHole,
      },
      shapes: template
        ? [
            {
              id: template.id,
              path: template.path.map((c) => ({ ...c })),
              stroke: '#6366f1',
              strokeWidth: 3,
              fill: 'rgba(99, 102, 241, 0.08)',
              closed: true,
              editable: true,
              isAnchorLocked: isLockedAnchor,
              selectedPointIndex: state.selectedPointIndex,
              showLabels: true,
            },
          ]
        : [],
      onSelectPoint: (_id: string, index: number | null) => { state.selectedPointIndex = index; },
      onUpdateCommand: (id: string, index: number, cmd: PathCommand) => configStore.updateTemplatePathCommand(id, index, cmd),
      onChangePath: (id: string, newPath: PathCommand[]) => configStore.setTemplatePath(id, newPath),
      onDoubleClickAnchor: (_id: string, index: number) => handleAnchorDblClick(index),
    };
  };

  return (
    <>
      {() => {
        const template = getTemplate();
        if (!template) return null;
        const isHole = template.id.startsWith('temp-hole-');
        const initialProps = buildCanvasProps();

        return (
          <div style={{
            position: 'fixed', top: '0', left: '0', right: '0', bottom: '0',
            backgroundColor: 'rgba(10, 12, 16, 0.95)', zIndex: 1000,
            display: 'flex', flexDirection: 'column', fontFamily: 'Inter, system-ui, sans-serif'
          }}>
            {/* Header */}
            <div style={{
              padding: '16px 24px', backgroundColor: '#161920', borderBottom: '1px solid #2d3748',
              display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 1001
            }}>
              <div>
                <h2 style={{ margin: '0', color: 'white', fontSize: '1.25rem', fontWeight: 600 }}>Vector Shape Editor (GPU)</h2>
                <div style={{ fontSize: '0.85rem', color: '#a0aec0', marginTop: '4px' }}>
                  Modify custom templates for <span style={{ color: '#818cf8', fontWeight: 'bold' }}>{template.name}</span>
                </div>
              </div>
              <button
                onClick={() => configStore.setEditingTemplateId(null)}
                style={{
                  background: 'linear-gradient(135deg, #4f46e5 0%, #3b82f6 100%)',
                  color: 'white', border: 'none', padding: '8px 24px', borderRadius: '6px',
                  cursor: 'pointer', fontWeight: 600, fontSize: '0.9rem', boxShadow: '0 4px 12px rgba(59, 130, 246, 0.3)',
                  transition: 'all 0.2s ease'
                }}
              >
                Done
              </button>
            </div>

            {/* Main Workspace */}
            <div style={{ flex: 1, position: 'relative', overflow: 'hidden', backgroundColor: '#0d0f14' }}>
              <GpuProfileCanvas
                {...initialProps}
                getProps={buildCanvasProps}
              />

              {/* Floating Shortcuts / Instructions */}
              <div style={{
                position: 'absolute', bottom: '20px', left: '20px',
                backgroundColor: 'rgba(22, 25, 32, 0.85)', zIndex: 100,
                border: '1px solid #2d3748', borderRadius: '8px', padding: '12px 16px',
                color: '#cbd5e0', fontSize: '0.8rem', lineHeight: '1.6',
                pointerEvents: 'none', maxWidth: '340px', backdropFilter: 'blur(6px)',
                boxShadow: '0 10px 25px -5px rgba(0,0,0,0.5)'
              }}>
                <div style={{ fontWeight: 'bold', color: 'white', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ display: 'inline-block', width: '6px', height: '6px', backgroundColor: '#818cf8', borderRadius: '50%' }} />
                  Illustrator Vector Shortcuts:
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div>• <span style={{ color: '#818cf8', fontWeight: 500 }}>Click on the stroke</span> to insert a new point</div>
                  <div>• <span style={{ color: '#818cf8', fontWeight: 500 }}>Drag handles or anchor points</span> to adjust geometry</div>
                  <div>• <span style={{ color: '#818cf8', fontWeight: 500 }}>Drag empty space / Scroll</span> to pan &amp; zoom</div>
                  <div>• <span style={{ color: '#818cf8', fontWeight: 500 }}>Double-click any anchor point</span> to toggle Curve/Corner</div>
                  <div>• <span style={{ color: '#818cf8', fontWeight: 500 }}>Backspace / Delete key</span> to remove selected point</div>
                </div>
              </div>

              {/* Floating Node Properties Bar */}
              {() => {
                const idx = state.selectedPointIndex;
                const tpl = getTemplate();
                if (!tpl || idx === null || !tpl.path[idx]) return null;
                const pt = tpl.path[idx];
                const locked = isLockedAnchor(idx);
                return (
                  <div style={{
                    position: 'absolute', top: '20px', right: '20px',
                    backgroundColor: 'rgba(22, 25, 32, 0.85)', zIndex: 100,
                    border: '1px solid #2d3748', borderRadius: '8px', padding: '16px',
                    color: '#e2e8f0', fontSize: '0.8rem', backdropFilter: 'blur(6px)',
                    display: 'flex', flexDirection: 'column', gap: '10px', width: '220px',
                    boxShadow: '0 10px 25px -5px rgba(0,0,0,0.5)'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #2d3748', paddingBottom: '6px' }}>
                      <span style={{ fontWeight: 'bold', color: 'white' }}>{`Node ${idx + 1} Properties`}</span>
                      {idx > 0 && tpl.path.length > 2 && (isHole || idx !== tpl.path.length - 1) && (
                        <button
                          onClick={() => handleDeletePoint(idx)}
                          style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 600 }}
                        >
                          Delete
                        </button>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                      <span style={{ color: '#a0aec0', width: '15px' }}>X:</span>
                      <input
                        type="number"
                        step="0.01"
                        disabled={locked}
                        value={Math.round(pt.x * 100) / 100}
                        onInput={(e) => handleCoordChange(idx, 'x', parseFloat((e.currentTarget as HTMLInputElement).value))}
                        style={{
                          width: '100%', background: '#13161c', border: '1px solid #4a5568', borderRadius: '4px',
                          color: 'white', padding: '4px 6px', fontSize: '0.75rem', opacity: locked ? 0.5 : 1
                        }}
                      />
                    </div>
                    <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                      <span style={{ color: '#a0aec0', width: '15px' }}>Y:</span>
                      <input
                        type="number"
                        step="0.01"
                        disabled={locked}
                        value={Math.round(pt.y * 100) / 100}
                        onInput={(e) => handleCoordChange(idx, 'y', parseFloat((e.currentTarget as HTMLInputElement).value))}
                        style={{
                          width: '100%', background: '#13161c', border: '1px solid #4a5568', borderRadius: '4px',
                          color: 'white', padding: '4px 6px', fontSize: '0.75rem', opacity: locked ? 0.5 : 1
                        }}
                      />
                    </div>

                    {idx > 0 && (
                      <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
                        <button
                          onClick={() => handleConvertToLine(idx)}
                          style={{
                            flex: 1, padding: '4px', fontSize: '0.7rem', borderRadius: '4px', border: 'none', cursor: 'pointer',
                            backgroundColor: pt.type === 'L' ? '#4f46e5' : '#2d3748',
                            color: pt.type === 'L' ? 'white' : '#a0aec0'
                          }}
                        >
                          Corner
                        </button>
                        <button
                          onClick={() => handleConvertToBezier(idx)}
                          style={{
                            flex: 1, padding: '4px', fontSize: '0.7rem', borderRadius: '4px', border: 'none', cursor: 'pointer',
                            backgroundColor: pt.type === 'C' ? '#4f46e5' : '#2d3748',
                            color: pt.type === 'C' ? 'white' : '#a0aec0'
                          }}
                        >
                          Curve
                        </button>
                      </div>
                    )}
                  </div>
                );
              }}

              <div style={{ marginTop: 'auto', paddingTop: '8px', borderTop: '1px solid #2d3748', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <button
                  onClick={() => {
                    const tpl = getTemplate();
                    if (!tpl) return;
                    const isCustom = configStore.isCustomShape(tpl.id);
                    const defaultName = isCustom ? tpl.name : `${tpl.name} Copy`;
                    const name = window.prompt(isCustom ? 'Update custom shape name:' : 'Save as custom shape name:', defaultName);
                    if (!name) return;
                    configStore.saveCustomShape(name, tpl.path, isCustom ? tpl.id : undefined);
                  }}
                  style={{
                    width: '100%',
                    padding: '6px 8px',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    borderRadius: '6px',
                    border: '1px solid #6366f1',
                    backgroundColor: 'rgba(99, 102, 241, 0.2)',
                    color: '#c7d2fe',
                    cursor: 'pointer',
                  }}
                >
                  {configStore.isCustomShape(template.id) ? 'Update Saved Shape' : 'Save Custom Shape'}
                </button>
              </div>
            </div>
          </div>
        );
      }}
    </>
  );
}
