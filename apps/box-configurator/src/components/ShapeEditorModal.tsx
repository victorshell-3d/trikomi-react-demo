import React, { useState, useEffect } from 'react';
import { observer } from 'mobx-react-lite';
import { PathCommand, EdgeType, BoxNode, convertLineToBezier } from '@trikomi/core/box';
import { boxConfigStore as configStore } from '@trikomi/core/box';
import { GpuProfileCanvas } from './GpuProfileCanvas';

export const ShapeEditorModal = observer(() => {
  const templateId = configStore.editingTemplateId;
  const template = templateId ? configStore.templates[templateId] : null;

  const [selectedPointIndex, setSelectedPointIndex] = useState<number | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedPointIndex !== null && selectedPointIndex > 0) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        handleDeletePoint(selectedPointIndex);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedPointIndex, template]);

  if (!template) return null;

  const isHole = template.id.startsWith('temp-hole-');
  const attachedEdges = new Set<EdgeType>();
  const collectAttachedEdges = (n: BoxNode) => {
    if (n.shapeTemplateId === template.id) {
      (['top', 'bottom', 'left', 'right'] as EdgeType[]).forEach((e) => {
        if (n.attachments?.[e]) attachedEdges.add(e);
      });
    }
    (['top', 'bottom', 'left', 'right'] as EdgeType[]).forEach((e) => {
      if (n.attachments?.[e]) collectAttachedEdges(n.attachments[e]!);
    });
  };
  collectAttachedEdges(configStore.rootNode);

  const isLockedAnchor = (index: number) => {
    if (isHole) return false;
    if (index === 0 || index === 1 || index === template.path.length - 1) return true;
    const cmd = template.path[index];
    if (!cmd) return false;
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
    if (template.path.length <= 2) return;
    if (isLockedAnchor(index)) return;
    configStore.deleteTemplatePathCommand(template.id, index);
    setSelectedPointIndex(Math.max(0, index - 1));
  };

  const handleConvertToBezier = (index: number) => {
    if (index === 0) return;
    const currentPath = template.path;
    const curr = currentPath[index];
    const prev = currentPath[index - 1];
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
    if (index === 0) return;
    const curr = template.path[index];
    configStore.updateTemplatePathCommand(template.id, index, {
      type: 'L',
      x: curr.x,
      y: curr.y,
    });
  };

  const handleAnchorDblClick = (index: number) => {
    if (index === 0 || isLockedAnchor(index)) return;
    const cmd = template.path[index];
    if (cmd.type === 'C') {
      handleConvertToLine(index);
    } else {
      handleConvertToBezier(index);
    }
  };

  const handleCoordChange = (index: number, field: keyof PathCommand, value: number) => {
    if (!Number.isFinite(value)) return;
    const cmd = template.path[index];
    const updated = {
      ...cmd,
      [field]: field === 'x' || field === 'cp1x' || field === 'cp2x' ? clampRelX(value) : clampRelY(value),
    } as PathCommand;
    configStore.updateTemplatePathCommand(template.id, index, updated);
  };

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(10, 12, 16, 0.95)', zIndex: 1000,
      display: 'flex', flexDirection: 'column', fontFamily: 'Inter, system-ui, sans-serif'
    }}>
      {/* Header */}
      <div style={{
        padding: '16px 24px', backgroundColor: '#161920', borderBottom: '1px solid #2d3748',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 1001
      }}>
        <div>
          <h2 style={{ margin: 0, color: 'white', fontSize: '1.25rem', fontWeight: 600 }}>Vector Shape Editor (GPU)</h2>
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
          unitScale={2.0}
          initialPanX={0}
          initialPanY={isHole ? 0 : -0.5}
          initialZoom={1}
          invertY
          clampX={clampRelX}
          clampY={clampRelY}
          referenceBox={{
            minX: -0.5,
            minY: isHole ? -0.5 : 0,
            maxX: 0.5,
            maxY: isHole ? 0.5 : 1,
            showOriginDot: isHole,
          }}
          shapes={[
            {
              id: template.id,
              path: template.path,
              stroke: '#6366f1',
              strokeWidth: 3,
              fill: 'rgba(99, 102, 241, 0.08)',
              closed: true,
              editable: true,
              isAnchorLocked: isLockedAnchor,
              selectedPointIndex,
              showLabels: true,
            },
          ]}
          onSelectPoint={(_id, index) => setSelectedPointIndex(index)}
          onUpdateCommand={(id, index, cmd) => configStore.updateTemplatePathCommand(id, index, cmd)}
          onChangePath={(id, newPath) => configStore.setTemplatePath(id, newPath)}
          onDoubleClickAnchor={(_id, index) => handleAnchorDblClick(index)}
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
        {selectedPointIndex !== null && template.path[selectedPointIndex] && (
          <div style={{
            position: 'absolute', top: '20px', right: '20px',
            backgroundColor: 'rgba(22, 25, 32, 0.85)', zIndex: 100,
            border: '1px solid #2d3748', borderRadius: '8px', padding: '16px',
            color: '#e2e8f0', fontSize: '0.8rem', backdropFilter: 'blur(6px)',
            display: 'flex', flexDirection: 'column', gap: '10px', width: '220px',
            boxShadow: '0 10px 25px -5px rgba(0,0,0,0.5)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #2d3748', paddingBottom: '6px' }}>
              <span style={{ fontWeight: 'bold', color: 'white' }}>Node {selectedPointIndex + 1} Properties</span>
              {selectedPointIndex > 0 && template.path.length > 2 && (isHole || selectedPointIndex !== template.path.length - 1) && (
                <button
                  onClick={() => handleDeletePoint(selectedPointIndex)}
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
                disabled={isLockedAnchor(selectedPointIndex)}
                value={Math.round(template.path[selectedPointIndex].x * 100) / 100}
                onChange={(e) => handleCoordChange(selectedPointIndex, 'x', parseFloat(e.target.value))}
                style={{
                  width: '100%', background: '#13161c', border: '1px solid #4a5568', borderRadius: '4px',
                  color: 'white', padding: '4px 6px', fontSize: '0.75rem', opacity: isLockedAnchor(selectedPointIndex) ? 0.5 : 1
                }}
              />
            </div>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <span style={{ color: '#a0aec0', width: '15px' }}>Y:</span>
              <input
                type="number"
                step="0.01"
                disabled={isLockedAnchor(selectedPointIndex)}
                value={Math.round(template.path[selectedPointIndex].y * 100) / 100}
                onChange={(e) => handleCoordChange(selectedPointIndex, 'y', parseFloat(e.target.value))}
                style={{
                  width: '100%', background: '#13161c', border: '1px solid #4a5568', borderRadius: '4px',
                  color: 'white', padding: '4px 6px', fontSize: '0.75rem', opacity: isLockedAnchor(selectedPointIndex) ? 0.5 : 1
                }}
              />
            </div>

            {selectedPointIndex > 0 && (
              <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
                <button
                  onClick={() => handleConvertToLine(selectedPointIndex)}
                  style={{
                    flex: 1, padding: '4px', fontSize: '0.7rem', borderRadius: '4px', border: 'none', cursor: 'pointer',
                    backgroundColor: template.path[selectedPointIndex].type === 'L' ? '#4f46e5' : '#2d3748',
                    color: template.path[selectedPointIndex].type === 'L' ? 'white' : '#a0aec0'
                  }}
                >
                  Corner
                </button>
                <button
                  onClick={() => handleConvertToBezier(selectedPointIndex)}
                  style={{
                    flex: 1, padding: '4px', fontSize: '0.7rem', borderRadius: '4px', border: 'none', cursor: 'pointer',
                    backgroundColor: template.path[selectedPointIndex].type === 'C' ? '#4f46e5' : '#2d3748',
                    color: template.path[selectedPointIndex].type === 'C' ? 'white' : '#a0aec0'
                  }}
                >
                  Curve
                </button>
              </div>
            )}
          </div>
        )}

        <div style={{ marginTop: 'auto', paddingTop: '8px', borderTop: '1px solid #2d3748', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <button
            onClick={() => {
              const isCustom = configStore.isCustomShape(template.id);
              const defaultName = isCustom ? template.name : `${template.name} Copy`;
              const name = window.prompt(isCustom ? 'Update custom shape name:' : 'Save as custom shape name:', defaultName);
              if (!name) return;
              configStore.saveCustomShape(name, template.path, isCustom ? template.id : undefined);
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
});
