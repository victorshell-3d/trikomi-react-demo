import { createState, watch } from '@trikomi/core/ui';
import { runInAction } from 'mobx';
import {
  DESIGN_SCALE,
  getClockwisePath,
  drawUniversalHole,
  PathCommand,
  GpuVectorShape,
  GpuBoxOverlay,
  GpuActionBadge,
  GpuDimensionLine,
  renderTextureAtlas,
  renderFinishAtlas,
  exportDielineSvg,
  softProofHex,
  getAttachableEdges,
  boxConfigStore as configStore,
} from '@trikomi/core/box';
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

function buildDielineData(includeHoles: boolean = true): {
  shapes: GpuVectorShape[];
  creases: Array<{ x1: number; y1: number; x2: number; y2: number }>;
  dimensions: GpuDimensionLine[];
  badges: GpuActionBadge[];
} {
  const flattenedLayout = configStore.flattenedLayout;
  const layoutBounds = configStore.layoutBounds;
  const templates = configStore.templates;
  const selectedNodeId = configStore.selectedNodeId;
  const showMeasurements = configStore.showMeasurements;
  const scale = DESIGN_SCALE;
  const shapes: GpuVectorShape[] = [];
  const holeShapes: GpuVectorShape[] = [];
  const creases: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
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
    if (node.type === 'panel' && !node.shapeTemplateId) {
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

    const patternImg = configStore.resolveNodePatternCanvas(node, 512);
    const patternFit = node.pattern ? (node.patternFit ?? 'fit') : 'tile';

    shapes.push({
      id: node.id,
      path,
      fill: !patternImg ? (includeHoles ? softProofHex(node.color || '#ffffff') : node.color) : undefined,
      fillPattern: patternImg,
      fillPatternFit: patternFit,
      stroke: includeHoles ? (isSelected ? '#818cf8' : 'rgba(255,255,255,0.28)') : 'transparent',
      strokeWidth: includeHoles ? (isSelected ? 3 : 2) : 0,
      closed: true,
      editable: false,
    });

    if (includeHoles && node.holes && node.holes.length > 0) {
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
          holeShapes.push({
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

    if (incomingEdge) {
      const c1 = rotatePt(-pw / 2, 0, ox, oy, rotation);
      const c2 = rotatePt(pw / 2, 0, ox, oy, rotation);
      creases.push({ x1: c1.x, y1: c1.y, x2: c2.x, y2: c2.y });
    }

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

    if (isSelected && node.type === 'panel') {
      const attachable = getAttachableEdges(node, templates);
      attachable.forEach((edge) => {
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

  if (includeHoles && configStore.showGrainDirection) {
    const gy1 = 16;
    const gy2 = Math.max(80, layoutBounds.height - 16);
    dimensions.push({ x1: -28, y1: gy1, x2: -28, y2: gy2, label: '↑ FLUTE / GRAIN ↓' });
  }

  shapes.push(...holeShapes);
  return { shapes, creases, dimensions, badges };
}

function inverseRotatePt(wx: number, wy: number, ox: number, oy: number, deg: number): { x: number; y: number } {
  const dx = wx - ox;
  const dy = wy - oy;
  if (!deg) return { x: dx, y: dy };
  const rad = (-deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return {
    x: dx * c - dy * s,
    y: dx * s + dy * c,
  };
}

function buildOverlays(selectedHoleId: string | null = null, includeHoles: boolean = true): GpuBoxOverlay[] {
  const designElements = configStore.designElements;
  const selectedDesignElementId = configStore.selectedDesignElementId;
  const flattenedLayout = configStore.flattenedLayout;
  const layoutBounds = configStore.layoutBounds;
  const scale = DESIGN_SCALE;
  const overlays: GpuBoxOverlay[] = designElements.map((el) => ({
    id: el.id,
    type: el.type === 'text' ? 'text' : 'image',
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
    finish: el.finish,
    selected: selectedDesignElementId === el.id,
  }));

  if (includeHoles) {
    for (const layout of Object.values(flattenedLayout)) {
      const { node, x, y, h, rotation } = layout;
      if (!node.holes || node.holes.length === 0) continue;
      const ox = x - layoutBounds.minX;
      const oy = y - layoutBounds.minY;
      const factorX = node.flipped ? -1 : 1;

      for (const hole of node.holes) {
        const pt = rotatePt(hole.x * factorX * scale, (-h * scale) / 2 - hole.y * scale, ox, oy, rotation);
        const hw = hole.type === 'circle' ? (hole.radius ?? 0.3) * 2 * scale : (hole.width ?? 0.6) * scale;
        const hh = hole.type === 'circle' ? (hole.radius ?? 0.3) * 2 * scale : (hole.height ?? 0.6) * scale;
        const overlayId = `hole:${node.id}:${hole.id}`;
        overlays.push({
          id: overlayId,
          type: 'hole',
          x: pt.x,
          y: pt.y,
          width: hw,
          height: hh,
          rotation,
          selected: selectedHoleId === overlayId,
        });
      }
    }
  }

  return overlays;
}

export function Editor2D() {
  const state = createState({
    addMenuOverlay: null as {
      x: number;
      y: number;
      nodeId: string;
      edge: 'top' | 'bottom' | 'left' | 'right';
    } | null,
    editingTextId: null as string | null,
    selectedHoleId: null as string | null,
  });

  // Schedule texture atlas render on any atlasSignature change
  watch(
    () => configStore.atlasSignature,
    () => {
      let timeoutId: ReturnType<typeof setTimeout> | undefined;
      const scheduleTextureAtlas = () => {
        if (timeoutId) clearTimeout(timeoutId);
        timeoutId = setTimeout(() => {
          const b = configStore.layoutBounds;
          if (b.width > 0 && b.height > 0) {
            const t0 = performance.now();
            const ovs = buildOverlays(null, false);
            const atlas = renderTextureAtlas({
              width: b.width,
              height: b.height,
              shapes: buildDielineData(false).shapes,
              overlays: ovs,
              backgroundColor: '#1a1d24',
              onImageLoad: scheduleTextureAtlas,
            });
            console.log(`[Perf] Editor2D.renderTextureAtlas: ${(performance.now() - t0).toFixed(2)}ms (${b.width.toFixed(0)}x${b.height.toFixed(0)})`);
            configStore.setTextureCanvas(atlas);
          }
          const assemblies = configStore.assemblies;
          if (assemblies && assemblies.length > 1) {
            const activeId = configStore.activeAssemblyId;
            runInAction(() => {
              const origRoot = configStore.rootNode;
              const origElements = configStore.designElements;
              try {
                for (const asm of assemblies) {
                  if (asm.id === activeId) continue;
                  configStore.rootNode = asm.rootNode;
                  configStore.designElements = configStore.assemblyDesignElements[asm.id] || [];
                  const ab = configStore.layoutBounds;
                  if (ab.width > 0 && ab.height > 0) {
                    const aOvs = buildOverlays(null, false);
                    const aAtlas = renderTextureAtlas({
                      width: ab.width,
                      height: ab.height,
                      shapes: buildDielineData(false).shapes,
                      overlays: aOvs,
                      backgroundColor: '#1a1d24',
                      onImageLoad: scheduleTextureAtlas,
                    });
                    configStore.setAssemblyTextureCanvas(asm.id, aAtlas);
                  }
                }
              } finally {
                configStore.rootNode = origRoot;
                configStore.designElements = origElements;
              }
            });
          }
        }, 120);
      };
      scheduleTextureAtlas();
      return () => {
        if (timeoutId) clearTimeout(timeoutId);
      };
    },
    { immediate: true }
  );

  // Schedule finish atlas render on finish/layout changes
  watch(
    () => {
      const hasSpecial = configStore.designElements.some((el) => el.finish && el.finish !== 'standard');
      if (!hasSpecial) return 'none';
      const els = configStore.designElements
        .map((el) => `${el.id}:${el.finish}:${el.x}:${el.y}:${el.width}:${el.height}:${el.rotation}`)
        .join('|');
      const b = configStore.layoutBounds;
      return `${els}|${b.minX},${b.minY},${b.width},${b.height}`;
    },
    () => {
      const hasSpecial = configStore.designElements.some((el) => el.finish && el.finish !== 'standard');
      if (!hasSpecial) {
        configStore.setFinishCanvases(null, null, null);
        return;
      }
      const timeoutId = setTimeout(() => {
        const b = configStore.layoutBounds;
        if (b.width > 0 && b.height > 0) {
          const t0 = performance.now();
          const ovs = buildOverlays(null, false);
          const { roughnessCanvas, metalnessCanvas, normalCanvas } = renderFinishAtlas({
            width: b.width,
            height: b.height,
            overlays: ovs,
          });
          console.log(`[Perf] Editor2D.renderFinishAtlas: ${(performance.now() - t0).toFixed(2)}ms (${b.width.toFixed(0)}x${b.height.toFixed(0)})`);
          configStore.setFinishCanvases(roughnessCanvas, metalnessCanvas, normalCanvas);
        }
      }, 120);
      return () => clearTimeout(timeoutId);
    },
    { immediate: true }
  );

  const buildCanvasProps = () => {
    const { shapes, dimensions, badges } = buildDielineData();
    const overlays = buildOverlays(state.selectedHoleId, true);
    const bounds = configStore.layoutBounds;
    const boundsW = Number.isFinite(bounds.width) && bounds.width > 0 ? bounds.width : 800;
    const boundsH = Number.isFinite(bounds.height) && bounds.height > 0 ? bounds.height : 600;

    return {
      shapes,
      bleedOffset: 8,
      overlays,
      dimensions,
      badges,
      invertY: true,
      unitScale: Math.max(boundsW, boundsH) * 1.15,
      initialPanX: boundsW / 2,
      initialPanY: -boundsH / 2,
      initialZoom: 1,
      minZoom: 0.25,
      maxZoom: 8,
      onClickShape: (id: string) => {
        if (!id.includes('-hole-') && !id.startsWith('combined-bleed-')) {
          configStore.setSelectedNodeId(id);
        }
        configStore.setSelectedDesignElementId(null);
        state.selectedHoleId = null;
        state.addMenuOverlay = null;
      },
      onClickBadge: (badgeId: string, sx: number, sy: number) => {
        const [nodeId, edge] = badgeId.split(':') as [string, 'top' | 'bottom' | 'left' | 'right'];
        state.addMenuOverlay = { x: sx, y: sy, nodeId, edge };
      },
      onSelectOverlay: (id: string | null) => {
        if (id?.startsWith('hole:')) {
          state.selectedHoleId = id;
          const [, ownerId] = id.split(':');
          if (ownerId) configStore.setSelectedNodeId(ownerId);
          configStore.setSelectedDesignElementId(null);
        } else {
          state.selectedHoleId = null;
          configStore.setSelectedDesignElementId(id);
          if (id) configStore.setSelectedNodeId(null);
        }
        state.addMenuOverlay = null;
      },
      onUpdateOverlay: (id: string, patch: Partial<{ x: number; y: number; width: number; height: number; rotation: number }>) => {
        if (id.startsWith('hole:')) {
          const [, oldNodeId, holeId] = id.split(':');
          const oldLayout = configStore.flattenedLayout[oldNodeId];
          const holeIdx = oldLayout?.node.holes?.findIndex((h) => h.id === holeId) ?? -1;
          if (!oldLayout || holeIdx < 0 || !oldLayout.node.holes) return;

          const hole = oldLayout.node.holes[holeIdx];
          const scale = DESIGN_SCALE;
          const b = configStore.layoutBounds;
          const oldPt = rotatePt(
            hole.x * (oldLayout.node.flipped ? -1 : 1) * scale,
            (-oldLayout.h * scale) / 2 - hole.y * scale,
            oldLayout.x - b.minX,
            oldLayout.y - b.minY,
            oldLayout.rotation
          );
          const wx = patch.x ?? oldPt.x;
          const wy = patch.y ?? oldPt.y;
          const hw = (patch.width ?? (hole.type === 'circle' ? (hole.radius ?? 0.3) * 2 * scale : (hole.width ?? 0.6) * scale)) / 2;
          const hh = (patch.height ?? (hole.type === 'circle' ? (hole.radius ?? 0.3) * 2 * scale : (hole.height ?? 0.6) * scale)) / 2;

          let bestNodeId = oldNodeId;
          let bestArea = -1;
          let bestLocalX = hole.x;
          let bestLocalY = hole.y;

          for (const [candId, cand] of Object.entries(configStore.flattenedLayout)) {
            const lp = inverseRotatePt(wx, wy, cand.x - b.minX, cand.y - b.minY, cand.rotation);
            const cwHalf = (cand.w * scale) / 2;
            const chFull = cand.h * scale;
            const overlapW = Math.max(0, Math.min(lp.x + hw, cwHalf) - Math.max(lp.x - hw, -cwHalf));
            const overlapH = Math.max(0, Math.min(lp.y + hh, 0) - Math.max(lp.y - hh, -chFull));
            const area = overlapW * overlapH;
            if (area > bestArea) {
              bestArea = area;
              bestNodeId = candId;
              const factorX = cand.node.flipped ? -1 : 1;
              bestLocalX = lp.x / (factorX * scale);
              bestLocalY = (-lp.y - chFull / 2) / scale;
            }
          }

          hole.x = bestLocalX;
          hole.y = bestLocalY;
          if (patch.width !== undefined && patch.height !== undefined) {
            if (hole.type === 'circle') {
              hole.radius = Math.max(0.05, Math.min(patch.width, patch.height) / (2 * scale));
            } else {
              hole.width = Math.max(0.1, patch.width / scale);
              hole.height = Math.max(0.1, patch.height / scale);
            }
          }

          if (bestNodeId !== oldNodeId) {
            const [movedHole] = oldLayout.node.holes.splice(holeIdx, 1);
            const newOwner = configStore.flattenedLayout[bestNodeId]?.node;
            if (newOwner) {
              if (!newOwner.holes) newOwner.holes = [];
              newOwner.holes.push(movedHole);
              state.selectedHoleId = `hole:${bestNodeId}:${movedHole.id}`;
              configStore.setSelectedNodeId(bestNodeId);
            }
          }
          return;
        }

        const el = configStore.designElements.find((item) => item.id === id);
        if (!el) return;
        if (patch.x !== undefined) el.x = patch.x;
        if (patch.y !== undefined) el.y = patch.y;
        if (patch.width !== undefined) el.width = patch.width;
        if (patch.height !== undefined) el.height = patch.height;
        if (patch.rotation !== undefined) el.rotation = patch.rotation;
      },
      onDoubleClickOverlay: (id: string) => {
        const el = configStore.designElements.find((item) => item.id === id);
        if (el?.type === 'text') state.editingTextId = id;
      },
    };
  };

  const initialProps = buildCanvasProps();

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: '#1a1d24' }}>
      <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
        <GpuProfileCanvas
          {...initialProps}
          getProps={buildCanvasProps}
        />

        {/* Inline text editor modal bar */}
        {() => {
          const editingTextEl = state.editingTextId
            ? configStore.designElements.find((el) => el.id === state.editingTextId)
            : null;
          if (!editingTextEl) return null;
          return (
            <div
              style={{
                position: 'absolute',
                top: '16px',
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 25,
                display: 'flex',
                gap: '8px',
                background: 'rgba(15, 23, 42, 0.95)',
                border: '1px solid #6366f1',
                borderRadius: '8px',
                padding: '8px 12px',
                boxShadow: '0 10px 25px rgba(0,0,0,0.5)',
              }}
            >
              <input
                autoFocus
                value={() => editingTextEl.text ?? ''}
                onInput={(e) => {
                  editingTextEl.text = (e.currentTarget as HTMLInputElement).value;
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === 'Escape') state.editingTextId = null;
                }}
                onBlur={() => { state.editingTextId = null; }}
                style={{
                  background: '#13161c',
                  border: '1px solid #4a5568',
                  borderRadius: '4px',
                  color: 'white',
                  padding: '4px 8px',
                  fontSize: '13px',
                  minWidth: '200px',
                  outline: 'none',
                }}
              />
              <button
                type="button"
                onClick={() => { state.editingTextId = null; }}
                style={{
                  background: '#4f46e5',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  padding: '4px 10px',
                  cursor: 'pointer',
                  fontSize: '12px',
                  fontWeight: 600,
                }}
              >
                OK
              </button>
            </div>
          );
        }}

        {/* Attachment Context Menu Popup */}
        {() => {
          const menu = state.addMenuOverlay;
          if (!menu) return null;
          return (
            <>
              <div className="flap-anchor-pin" style={{ left: `${menu.x}px`, top: `${menu.y}px` }} />
              <div className="flap-popup-menu">
                <div style={{ fontSize: '0.8rem', color: '#a0aec0', marginBottom: '4px', textAlign: 'center', fontWeight: 'bold' }}>
                  {`Add to ${menu.edge}`}
                </div>
                <button
                  style={{ background: '#4a5568', color: 'white', border: 'none', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.9rem' }}
                  onClick={() => { configStore.addAttachment(menu.nodeId, menu.edge, 'panel'); state.addMenuOverlay = null; }}
                >+ Add Panel</button>
                <button
                  style={{ background: '#4a5568', color: 'white', border: 'none', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.9rem' }}
                  onClick={() => { configStore.addAttachment(menu.nodeId, menu.edge, 'flap'); state.addMenuOverlay = null; }}
                >+ Add Flap</button>
                <button
                  style={{ background: '#4a5568', color: 'white', border: 'none', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.9rem' }}
                  onClick={() => { configStore.addAttachment(menu.nodeId, menu.edge, 'tuck'); state.addMenuOverlay = null; }}
                >+ Add Tuck</button>
                <button
                  style={{ background: 'transparent', color: '#fc8181', border: 'none', padding: '4px 12px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.8rem', marginTop: '4px' }}
                  onClick={() => { state.addMenuOverlay = null; }}
                >Cancel</button>
              </div>
            </>
          );
        }}

        {/* Floating Bottom Toolbar */}
        <div
          style={{
            position: 'absolute',
            bottom: '16px',
            left: '50%',
            transform: 'translateX(-50%)',
            maxWidth: 'calc(100% - 20px)',
            overflowX: 'auto',
            scrollbarWidth: 'none',
            whiteSpace: 'nowrap',
            background: 'rgba(26, 29, 36, 0.88)',
            backdropFilter: 'blur(8px)',
            border: '1px solid var(--color-border)',
            borderRadius: '24px',
            padding: '6px 14px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            boxShadow: '0 10px 25px -5px rgba(0,0,0,0.5)',
            zIndex: 12,
          }}
        >
          <button
            onClick={() => configStore.setShowMeasurements(!configStore.showMeasurements)}
            title="Toggle Dimensions"
            style={() => ({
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
            })}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2.5" fill="none">
              <path d="M3 3v18h18" />
              <path d="M18 9l-3 3-3-3" />
            </svg>
          </button>

          <div style={{ width: '1px', height: '16px', background: 'var(--color-border)' }} />

          <button
            onClick={() => configStore.setShowGrainDirection(!configStore.showGrainDirection)}
            title="Toggle Flute / Grain Direction"
            style={() => ({
              background: configStore.showGrainDirection ? 'rgba(245, 158, 11, 0.2)' : 'transparent',
              border: configStore.showGrainDirection ? '1px solid #f59e0b' : '1px solid transparent',
              color: configStore.showGrainDirection ? '#fbbf24' : 'var(--color-text-muted)',
              padding: '6px',
              borderRadius: '50%',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              outline: 'none',
            })}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3v18" />
              <polyline points="8 7 12 3 16 7" />
              <polyline points="8 17 12 21 16 17" />
            </svg>
          </button>

          <button
            onClick={() => {
              const b = configStore.layoutBounds;
              const boundsW = Number.isFinite(b.width) && b.width > 0 ? b.width : 800;
              const boundsH = Number.isFinite(b.height) && b.height > 0 ? b.height : 600;
              const hiRes = renderTextureAtlas({
                width: boundsW,
                height: boundsH,
                shapes: buildDielineData(false).shapes,
                overlays: buildOverlays(null, false),
                backgroundColor: '#1a1d24',
                scale: 4,
              });
              configStore.exportHighResArtwork(hiRes);
            }}
            title="Export High-Res Print Artwork (4K PNG)"
            style={{
              background: 'rgba(16, 185, 129, 0.15)',
              border: '1px solid #10b981',
              color: '#6ee7b7',
              padding: '6px',
              borderRadius: '50%',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              outline: 'none',
            }}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <polyline points="21 15 16 10 5 21" />
            </svg>
          </button>

          <button
            onClick={() => {
              const b = configStore.layoutBounds;
              const boundsW = Number.isFinite(b.width) && b.width > 0 ? b.width : 800;
              const boundsH = Number.isFinite(b.height) && b.height > 0 ? b.height : 600;
              const { shapes, creases, dimensions } = buildDielineData();
              const hiRes = renderTextureAtlas({
                width: boundsW,
                height: boundsH,
                shapes: buildDielineData(false).shapes,
                overlays: buildOverlays(null, false),
                backgroundColor: '#ffffff',
                bleedPx: 8,
                scale: 3,
              });
              const svg = exportDielineSvg({
                width: boundsW,
                height: boundsH,
                shapes,
                creases,
                dimensions: configStore.showMeasurements ? dimensions : [],
                bleedOffset: 8,
                showGrainDirection: configStore.showGrainDirection,
              });
              void configStore.exportPrintPDF(hiRes, svg);
            }}
            title="Export Print PDF (Page 1: Clean Bleed Design, Page 2: Vector Dieline)"
            style={{
              background: 'rgba(245, 158, 11, 0.15)',
              border: '1px solid #f59e0b',
              color: '#fcd34d',
              padding: '6px',
              borderRadius: '50%',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              outline: 'none',
            }}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <path d="M9 15h6" />
              <path d="M9 11h6" />
            </svg>
          </button>

          <div style={{ width: '1px', height: '16px', background: 'var(--color-border)' }} />

          <select
            value={() => configStore.activeUnit}
            onChange={(e) => configStore.setUnit((e.currentTarget as HTMLSelectElement).value as 'cm' | 'in' | 'mm')}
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
}
