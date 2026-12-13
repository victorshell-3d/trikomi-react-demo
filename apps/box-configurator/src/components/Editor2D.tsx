import React, { useEffect, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { reaction } from 'mobx';
import {
  DESIGN_SCALE,
  getPatternCanvasCached,
  getClockwisePath,
  drawUniversalHole,
  PathCommand,
  GpuVectorShape,
  GpuBoxOverlay,
  GpuActionBadge,
  GpuDimensionLine,
  renderTextureAtlas,
  exportDielineSvg,
} from '@trikomi/core/box';
import { configStore } from '../store/ConfigStore';
import { GpuProfileCanvas } from './GpuProfileCanvas';

function rotatePt(lx: number, ly: number, ox: number, oy: number, deg: number): { x: number; y: number } {
  if (!deg) return { x: ox + lx, y: oy + ly };
  const rad = (deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return {
    x: ox + lx * c - ly * s,
    y: oy + lx * s + ly * c,
  };
}

function buildDielineData(): {
  shapes: GpuVectorShape[];
  dimensions: GpuDimensionLine[];
  badges: GpuActionBadge[];
} {
  const {
    flattenedLayout,
    layoutBounds,
    templates,
    activePattern,
    selectedNodeId,
    showMeasurements,
  } = configStore;
  const scale = DESIGN_SCALE;
  const shapes: GpuVectorShape[] = [];
  const dimensions: GpuDimensionLine[] = [];
  const badges: GpuActionBadge[] = [];

  for (const layout of Object.values(flattenedLayout)) {
    const { node, x, y, w, h, rotation, incomingEdge } = layout;
    const ox = x - layoutBounds.minX;
    const oy = y - layoutBounds.minY;
    const pw = Math.max(1, w * scale);
    const ph = Math.max(1, h * scale);
    const isSelected = selectedNodeId === node.id;

    let path: PathCommand[];
    if (node.type === 'panel') {
      const p0 = rotatePt(-pw / 2, -ph, ox, oy, rotation);
      const p1 = rotatePt(pw / 2, -ph, ox, oy, rotation);
      const p2 = rotatePt(pw / 2, 0, ox, oy, rotation);
      const p3 = rotatePt(-pw / 2, 0, ox, oy, rotation);
      path = [
        { type: 'M', x: p0.x, y: p0.y },
        { type: 'L', x: p1.x, y: p1.y },
        { type: 'L', x: p2.x, y: p2.y },
        { type: 'L', x: p3.x, y: p3.y },
      ];
    } else {
      const tpl = node.shapeTemplateId ? templates[node.shapeTemplateId] : null;
      if (tpl && tpl.path.length > 0) {
        const factorX = node.flipped ? -1 : 1;
        const cwPath = getClockwisePath(tpl.path, Boolean(node.flipped));
        path = cwPath.map((cmd) => {
          const p = rotatePt(cmd.x * factorX * pw, -cmd.y * ph, ox, oy, rotation);
          if (
            cmd.type === 'C' &&
            cmd.cp1x !== undefined &&
            cmd.cp1y !== undefined &&
            cmd.cp2x !== undefined &&
            cmd.cp2y !== undefined
          ) {
            const c1 = rotatePt(cmd.cp1x * factorX * pw, -cmd.cp1y * ph, ox, oy, rotation);
            const c2 = rotatePt(cmd.cp2x * factorX * pw, -cmd.cp2y * ph, ox, oy, rotation);
            return { type: 'C', x: p.x, y: p.y, cp1x: c1.x, cp1y: c1.y, cp2x: c2.x, cp2y: c2.y };
          }
          return { type: cmd.type, x: p.x, y: p.y };
        });
      } else {
        const p0 = rotatePt(-pw / 2, -ph, ox, oy, rotation);
        const p1 = rotatePt(pw / 2, -ph, ox, oy, rotation);
        const p2 = rotatePt(pw / 2, 0, ox, oy, rotation);
        const p3 = rotatePt(-pw / 2, 0, ox, oy, rotation);
        path = [
          { type: 'M', x: p0.x, y: p0.y },
          { type: 'L', x: p1.x, y: p1.y },
          { type: 'L', x: p2.x, y: p2.y },
          { type: 'L', x: p3.x, y: p3.y },
        ];
      }
    }

    const patternImg =
      activePattern !== 'none'
        ? (getPatternCanvasCached(activePattern, node.color) as CanvasImageSource)
        : null;

    shapes.push({
      id: node.id,
      path,
      fill: activePattern === 'none' ? node.color : undefined,
      fillPattern: patternImg,
      stroke: isSelected ? '#818cf8' : 'rgba(255,255,255,0.28)',
      strokeWidth: isSelected ? 3 : 2,
      closed: true,
      editable: false,
    });

    // Die-cut holes
    if (node.holes && node.holes.length > 0) {
      const factorX = node.flipped ? -1 : 1;
      for (const hole of node.holes) {
        const collected: PathCommand[] = [];
        const cx = hole.x * factorX * scale;
        const cy = (-h * scale) / 2 - hole.y * scale;
        const adapter = {
          moveTo: (hx: number, hy: number) => {
            const p = rotatePt(hx, hy, ox, oy, rotation);
            collected.push({ type: 'M', x: p.x, y: p.y });
          },
          lineTo: (hx: number, hy: number) => {
            const p = rotatePt(hx, hy, ox, oy, rotation);
            collected.push({ type: 'L', x: p.x, y: p.y });
          },
          bezierCurveTo: (c1x: number, c1y: number, c2x: number, c2y: number, hx: number, hy: number) => {
            const c1 = rotatePt(c1x, c1y, ox, oy, rotation);
            const c2 = rotatePt(c2x, c2y, ox, oy, rotation);
            const p = rotatePt(hx, hy, ox, oy, rotation);
            collected.push({ type: 'C', x: p.x, y: p.y, cp1x: c1.x, cp1y: c1.y, cp2x: c2.x, cp2y: c2.y });
          },
          closePath: () => {},
        };
        drawUniversalHole(adapter, hole, cx, cy, scale, 0, factorX, false, false, templates);
        if (collected.length > 0) {
          shapes.push({
            id: `${node.id}-hole-${hole.id}`,
            path: collected,
            fill: '#1a1d24',
            stroke: '#ef4444',
            strokeWidth: 1.5,
            dash: [4, 4],
            closed: true,
            editable: false,
          });
        }
      }
    }

    // Measurement lines
    if (showMeasurements) {
      const h1 = rotatePt(-pw / 2, 14, ox, oy, rotation);
      const h2 = rotatePt(pw / 2, 14, ox, oy, rotation);
      dimensions.push({
        x1: h1.x,
        y1: h1.y,
        x2: h2.x,
        y2: h2.y,
        label: configStore.getFormattedValue(w),
      });
      const v1 = rotatePt(-pw / 2 - 14, -ph, ox, oy, rotation);
      const v2 = rotatePt(-pw / 2 - 14, 0, ox, oy, rotation);
      dimensions.push({
        x1: v1.x,
        y1: v1.y,
        x2: v2.x,
        y2: v2.y,
        label: configStore.getFormattedValue(h),
      });
    }

    // '+' edge badges on selected panel
    if (isSelected && node.type === 'panel') {
      (['top', 'bottom', 'left', 'right'] as const).forEach((edge) => {
        if (!node.attachments[edge] && edge !== incomingEdge) {
          let bx = 0;
          let by = 0;
          if (edge === 'top') by = -ph;
          else if (edge === 'bottom') by = 0;
          else if (edge === 'left') {
            bx = -pw / 2;
            by = -ph / 2;
          } else if (edge === 'right') {
            bx = pw / 2;
            by = -ph / 2;
          }
          const worldPt = rotatePt(bx, by, ox, oy, rotation);
          badges.push({
            id: `${node.id}:${edge}`,
            x: worldPt.x,
            y: worldPt.y,
            label: '+',
          });
        }
      });
    }
  }

  return { shapes, dimensions, badges };
}

function buildOverlays(): GpuBoxOverlay[] {
  const { designElements, selectedDesignElementId } = configStore;
  return designElements.map((el) => ({
    id: el.id,
    type: el.type === 'logo' ? 'image' : 'text',
    x: el.x,
    y: el.y,
    width: el.width ?? (el.type === 'text' ? Math.max(80, (el.text?.length ?? 4) * (el.fontSize ?? 24) * 0.6) : 100),
    height: el.height ?? (el.type === 'text' ? (el.fontSize ?? 24) * 1.3 : 100),
    rotation: el.rotation ?? 0,
    src: el.src,
    text: el.text,
    fontSize: el.fontSize,
    fontFamily: el.fontFamily,
    color: el.color,
    selected: selectedDesignElementId === el.id,
  }));
}

export const Editor2D = observer(() => {
  const [addMenuOverlay, setAddMenuOverlay] = useState<{
    x: number;
    y: number;
    nodeId: string;
    edge: 'top' | 'bottom' | 'left' | 'right';
  } | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);

  const { shapes, dimensions, badges } = buildDielineData();
  const overlays = buildOverlays();
  const bounds = configStore.layoutBounds;
  const boundsW = Number.isFinite(bounds.width) && bounds.width > 0 ? bounds.width : 800;
  const boundsH = Number.isFinite(bounds.height) && bounds.height > 0 ? bounds.height : 600;

  const editingTextEl = editingTextId
    ? configStore.designElements.find((el) => el.id === editingTextId)
    : null;

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const disposer = reaction(
      () => [
        configStore.designElements.map((el) => ({ ...el })),
        JSON.stringify(configStore.rootNode),
        JSON.stringify(configStore.flattenedLayout),
        JSON.stringify(configStore.templates),
        JSON.stringify(configStore.layoutBounds),
        configStore.activePattern,
      ],
      () => {
        if (timeoutId) clearTimeout(timeoutId);
        timeoutId = setTimeout(() => {
          const b = configStore.layoutBounds;
          if (b.width > 0 && b.height > 0) {
            const atlas = renderTextureAtlas({
              width: b.width,
              height: b.height,
              shapes: buildDielineData().shapes,
              overlays: buildOverlays(),
              backgroundColor: '#1a1d24',
            });
            configStore.setTextureCanvas(atlas);
          }
        }, 120);
      },
      { fireImmediately: true }
    );
    return () => {
      disposer();
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, []);

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: '#1a1d24' }}>
      <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
        <GpuProfileCanvas
          shapes={shapes}
          bleedOffset={8}
          overlays={overlays}
          dimensions={dimensions}
          badges={badges}
          invertY
          unitScale={Math.max(boundsW, boundsH) * 1.15}
          initialPanX={boundsW / 2}
          initialPanY={-boundsH / 2}
          initialZoom={1}
          minZoom={0.25}
          maxZoom={8}
          onClickShape={(id) => {
            if (!id.includes('-hole-') && !id.startsWith('combined-bleed-')) {
              configStore.setSelectedNodeId(id);
            }
            configStore.setSelectedDesignElementId(null);
            setAddMenuOverlay(null);
          }}
          onClickBadge={(badgeId, sx, sy) => {
            const [nodeId, edge] = badgeId.split(':') as [string, 'top' | 'bottom' | 'left' | 'right'];
            setAddMenuOverlay({ x: sx, y: sy, nodeId, edge });
          }}
          onSelectOverlay={(id) => {
            configStore.setSelectedDesignElementId(id);
            if (id) configStore.setSelectedNodeId(null);
            setAddMenuOverlay(null);
          }}
          onUpdateOverlay={(id, patch) => {
            const el = configStore.designElements.find((item) => item.id === id);
            if (!el) return;
            if (patch.x !== undefined) el.x = patch.x;
            if (patch.y !== undefined) el.y = patch.y;
            if (patch.width !== undefined) el.width = patch.width;
            if (patch.height !== undefined) el.height = patch.height;
            if (patch.rotation !== undefined) el.rotation = patch.rotation;
          }}
          onDoubleClickOverlay={(id) => {
            const el = configStore.designElements.find((item) => item.id === id);
            if (el?.type === 'text') setEditingTextId(id);
          }}
        />

        {/* Inline text editor modal bar */}
        {editingTextEl && (
          <div
            style={{
              position: 'absolute',
              top: 16,
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 25,
              display: 'flex',
              gap: 8,
              background: 'rgba(15, 23, 42, 0.95)',
              border: '1px solid #6366f1',
              borderRadius: 8,
              padding: '8px 12px',
              boxShadow: '0 10px 25px rgba(0,0,0,0.5)',
            }}
          >
            <input
              autoFocus
              value={editingTextEl.text ?? ''}
              onChange={(e) => {
                editingTextEl.text = e.target.value;
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === 'Escape') setEditingTextId(null);
              }}
              onBlur={() => setEditingTextId(null)}
              style={{
                background: '#13161c',
                border: '1px solid #4a5568',
                borderRadius: 4,
                color: 'white',
                padding: '4px 8px',
                fontSize: 13,
                minWidth: 200,
                outline: 'none',
              }}
            />
            <button
              type="button"
              onClick={() => setEditingTextId(null)}
              style={{
                background: '#4f46e5',
                color: 'white',
                border: 'none',
                borderRadius: 4,
                padding: '4px 10px',
                cursor: 'pointer',
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              OK
            </button>
          </div>
        )}

        {/* Attachment Context Menu Popup */}
        {addMenuOverlay && (
          <>
            <div className="flap-anchor-pin" style={{ left: addMenuOverlay.x, top: addMenuOverlay.y }} />
            <div className="flap-popup-menu">
              <div style={{ fontSize: '0.8rem', color: '#a0aec0', marginBottom: '4px', textAlign: 'center', fontWeight: 'bold' }}>
                Add to {addMenuOverlay.edge}
              </div>
              <button
                style={{ background: '#4a5568', color: 'white', border: 'none', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.9rem' }}
                onClick={() => { configStore.addAttachment(addMenuOverlay.nodeId, addMenuOverlay.edge, 'panel'); setAddMenuOverlay(null); }}
              >+ Add Panel</button>
              <button
                style={{ background: '#4a5568', color: 'white', border: 'none', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.9rem' }}
                onClick={() => { configStore.addAttachment(addMenuOverlay.nodeId, addMenuOverlay.edge, 'flap'); setAddMenuOverlay(null); }}
              >+ Add Flap</button>
              <button
                style={{ background: '#4a5568', color: 'white', border: 'none', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.9rem' }}
                onClick={() => { configStore.addAttachment(addMenuOverlay.nodeId, addMenuOverlay.edge, 'tuck'); setAddMenuOverlay(null); }}
              >+ Add Tuck</button>
              <button
                style={{ background: 'transparent', color: '#fc8181', border: 'none', padding: '4px 12px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.8rem', marginTop: '4px' }}
                onClick={() => setAddMenuOverlay(null)}
              >Cancel</button>
            </div>
          </>
        )}

        {/* Floating Bottom Toolbar */}
        <div
          style={{
            position: 'absolute',
            bottom: '16px',
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'rgba(26, 29, 36, 0.85)',
            backdropFilter: 'blur(8px)',
            border: '1px solid var(--color-border)',
            borderRadius: '24px',
            padding: '6px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            boxShadow: '0 10px 25px -5px rgba(0,0,0,0.5)',
            zIndex: 10,
          }}
        >
          <button
            onClick={() => configStore.setShowMeasurements(!configStore.showMeasurements)}
            title="Toggle Dimensions"
            style={{
              background: configStore.showMeasurements ? 'rgba(129, 140, 248, 0.15)' : 'transparent',
              border: '1px solid ' + (configStore.showMeasurements ? '#818cf8' : 'rgba(255,255,255,0.15)'),
              color: configStore.showMeasurements ? '#a5b4fc' : 'var(--color-text-muted)',
              padding: '6px',
              borderRadius: '50%',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              outline: 'none',
            }}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2.5" fill="none">
              <path d="M3 3v18h18" />
              <path d="M18 9l-3 3-3-3" />
            </svg>
          </button>

          <div style={{ width: '1px', height: '16px', background: 'var(--color-border)' }} />

          <button
            onClick={() =>
              configStore.exportDielineToSVG(
                exportDielineSvg({
                  width: boundsW,
                  height: boundsH,
                  shapes,
                  dimensions: configStore.showMeasurements ? dimensions : [],
                  bleedOffset: 8,
                })
              )
            }
            title="Export Dieline (SVG)"
            style={{
              background: 'rgba(99, 102, 241, 0.15)',
              border: '1px solid #6366f1',
              color: '#a5b4fc',
              padding: '6px',
              borderRadius: '50%',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              outline: 'none',
            }}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
          </button>

          <div style={{ width: '1px', height: '16px', background: 'var(--color-border)' }} />

          <select
            value={configStore.activeUnit}
            onChange={(e) => configStore.setUnit(e.target.value as 'cm' | 'in' | 'mm')}
            title="Select Display Unit"
            style={{
              background: 'rgba(26, 29, 36, 0.85)',
              color: 'var(--color-text-muted)',
              border: '1px solid rgba(255,255,255,0.15)',
              borderRadius: '12px',
              padding: '2px 8px',
              fontSize: '0.75rem',
              fontWeight: 'bold',
              outline: 'none',
              cursor: 'pointer',
              height: '28px',
            }}
          >
            <option value="in">in</option>
            <option value="mm">mm</option>
            <option value="cm">cm</option>
          </select>
        </div>
      </div>
    </div>
  );
});
