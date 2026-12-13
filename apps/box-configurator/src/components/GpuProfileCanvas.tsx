import React, { useEffect, useRef } from 'react';
import { PathCommand, distToSegment, splitBezier, getClosestTOnBezier } from '@trikomi/core/box';

const VERT_SRC = `
attribute vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAG_SRC = `
precision highp float;

uniform vec2 u_resolution;
uniform vec2 u_pan;
uniform float u_zoom;
uniform float u_unitScale;

void main() {
  // Map pixel coordinates to world space centered at u_pan
  float scale = (u_unitScale / min(u_resolution.x, u_resolution.y)) / max(u_zoom, 0.05);
  vec2 p = (gl_FragCoord.xy - 0.5 * u_resolution) * scale + u_pan;

  // Subtle grid (using scale instead of fwidth for universal WebGL1 compatibility)
  float stepSize = u_unitScale / 18.0;
  vec2 grid10 = abs(fract(p / stepSize - 0.5) - 0.5) / max(scale / stepSize, 1e-4);
  float line10 = 1.0 - min(min(grid10.x, grid10.y), 1.0);
  vec2 axis = abs(p) / max(scale, 1e-4);
  float axisLine = 1.0 - min(min(axis.x, axis.y), 1.0);

  vec3 bg = vec3(0.035, 0.051, 0.078);
  bg = mix(bg, vec3(0.08, 0.12, 0.18), line10 * 0.45);
  bg = mix(bg, vec3(0.18, 0.28, 0.42), axisLine * 0.55);

  gl_FragColor = vec4(bg, 1.0);
}
`;

export interface GpuVectorShape {
  id: string;
  path: PathCommand[];
  stroke?: string;
  strokeWidth?: number;
  fill?: string;
  closed?: boolean;
  editable?: boolean;
  isAnchorLocked?: (index: number) => boolean;
  selectedPointIndex?: number | null;
  showLabels?: boolean;
}

export interface GpuReferenceBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  showOriginDot?: boolean;
}

export interface GpuProfileCanvasProps {
  shapes: GpuVectorShape[];
  referenceBox?: GpuReferenceBox;
  /** Invert Y axis so positive Y goes downward (SVG/dieline convention). */
  invertY?: boolean;
  clampX?: (x: number) => number;
  clampY?: (y: number) => number;
  /** World units spanning the smaller viewport dimension at zoom=1 (default: 180). */
  unitScale?: number;
  initialPanX?: number;
  initialPanY?: number;
  initialZoom?: number;
  minZoom?: number;
  maxZoom?: number;
  onSelectPoint?: (shapeId: string, index: number | null) => void;
  onUpdateCommand?: (shapeId: string, index: number, cmd: PathCommand) => void;
  onChangePath?: (shapeId: string, newPath: PathCommand[], insertedIndex?: number) => void;
  onDoubleClickAnchor?: (shapeId: string, index: number) => void;
  cursor?: string;
}

type DragTarget =
  | { shapeId: string; kind: 'anchor' | 'cp1' | 'cp2'; index: number }
  | null;

export const GpuProfileCanvas: React.FC<GpuProfileCanvasProps> = ({
  shapes,
  referenceBox,
  invertY = false,
  clampX = (v) => v,
  clampY = (v) => v,
  unitScale = 180,
  initialPanX = 0,
  initialPanY = 0,
  initialZoom = 1,
  minZoom = 0.2,
  maxZoom = 12,
  onSelectPoint,
  onUpdateCommand,
  onChangePath,
  onDoubleClickAnchor,
  cursor = 'crosshair',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const viewRef = useRef({
    panX: initialPanX,
    panY: initialPanY,
    zoom: initialZoom,
    dragging: false,
    lastX: 0,
    lastY: 0,
  });
  const activeDragRef = useRef<DragTarget>(null);
  const draftPathRef = useRef<{ shapeId: string; path: PathCommand[] } | null>(null);

  const propsRef = useRef({ shapes, referenceBox, invertY, clampX, clampY });
  propsRef.current = { shapes, referenceBox, invertY, clampX, clampY };
  const scheduleRenderRef = useRef<() => void>(() => {});

  const getTransform = (cw: number, ch: number) => {
    const minDim = Math.min(cw, ch) || 1;
    const unitPerPx = (unitScale / minDim) / Math.max(viewRef.current.zoom, 0.05);
    const ySign = propsRef.current.invertY ? -1 : 1;
    return {
      unitPerPx,
      toScreen: (sx: number, sy: number) => ({
        x: cw * 0.5 + (sx - viewRef.current.panX) / unitPerPx,
        y: ch * 0.5 - (sy * ySign - viewRef.current.panY) / unitPerPx,
      }),
      toShape: (px: number, py: number) => ({
        x: (px - cw * 0.5) * unitPerPx + viewRef.current.panX,
        y: ((ch * 0.5 - py) * unitPerPx + viewRef.current.panY) * ySign,
      }),
    };
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl', { antialias: true });
    if (!gl) return;

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };

    const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const locs = {
      res: gl.getUniformLocation(prog, 'u_resolution'),
      pan: gl.getUniformLocation(prog, 'u_pan'),
      zoom: gl.getUniformLocation(prog, 'u_zoom'),
      unitScale: gl.getUniformLocation(prog, 'u_unitScale'),
    };

    let rafId = 0;
    let dirty = true;
    const render = () => {
      rafId = 0;
      if (!dirty) return;
      dirty = false;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      const w = Math.floor(cw * dpr);
      const h = Math.floor(ch * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      if (w > 0 && h > 0) {
        gl.viewport(0, 0, w, h);
        gl.uniform2f(locs.res, w, h);
        gl.uniform2f(locs.pan, viewRef.current.panX, viewRef.current.panY);
        gl.uniform1f(locs.zoom, viewRef.current.zoom);
        gl.uniform1f(locs.unitScale, unitScale);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }

      const overlay = overlayRef.current;
      if (overlay && cw > 0 && ch > 0) {
        if (overlay.width !== w || overlay.height !== h) {
          overlay.width = w;
          overlay.height = h;
        }
        const ctx = overlay.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, cw, ch);

          const { toScreen } = getTransform(cw, ch);
          const { shapes: curShapes, referenceBox: refBox } = propsRef.current;

          // Reference bounding box & origin dot
          if (refBox) {
            ctx.save();
            ctx.setLineDash([6, 6]);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
            ctx.lineWidth = 1.5;
            const pA = toScreen(refBox.minX, refBox.minY);
            const pB = toScreen(refBox.maxX, refBox.maxY);
            ctx.strokeRect(
              Math.min(pA.x, pB.x),
              Math.min(pA.y, pB.y),
              Math.abs(pB.x - pA.x),
              Math.abs(pB.y - pA.y)
            );
            ctx.restore();

            if (refBox.showOriginDot) {
              const o = toScreen(0, 0);
              ctx.beginPath();
              ctx.arc(o.x, o.y, 4, 0, Math.PI * 2);
              ctx.fillStyle = 'rgba(248, 113, 113, 0.8)';
              ctx.fill();
            }
          }

          // Render each vector shape
          for (const shape of curShapes) {
            const path =
              draftPathRef.current && draftPathRef.current.shapeId === shape.id
                ? draftPathRef.current.path
                : shape.path;
            if (path.length === 0) continue;

            ctx.beginPath();
            const p0 = toScreen(path[0].x, path[0].y);
            ctx.moveTo(p0.x, p0.y);
            for (let i = 1; i < path.length; i++) {
              const cmd = path[i];
              if (
                cmd.type === 'C' &&
                cmd.cp1x !== undefined &&
                cmd.cp1y !== undefined &&
                cmd.cp2x !== undefined &&
                cmd.cp2y !== undefined
              ) {
                const c1 = toScreen(cmd.cp1x, cmd.cp1y);
                const c2 = toScreen(cmd.cp2x, cmd.cp2y);
                const end = toScreen(cmd.x, cmd.y);
                ctx.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, end.x, end.y);
              } else {
                const end = toScreen(cmd.x, cmd.y);
                ctx.lineTo(end.x, end.y);
              }
            }
            if (shape.closed !== false) {
              ctx.closePath();
            }
            if (shape.fill) {
              ctx.fillStyle = shape.fill;
              ctx.fill();
            }
            ctx.strokeStyle = shape.stroke ?? '#6366f1';
            ctx.lineWidth = shape.strokeWidth ?? 3;
            ctx.stroke();

            if (!shape.editable) continue;

            // Bezier handles
            for (let i = 1; i < path.length; i++) {
              const cmd = path[i];
              if (cmd.type !== 'C') continue;
              const prev = path[i - 1];
              const cp1 = toScreen(cmd.cp1x!, cmd.cp1y!);
              const cp2 = toScreen(cmd.cp2x!, cmd.cp2y!);
              const pPrev = toScreen(prev.x, prev.y);
              const pCurr = toScreen(cmd.x, cmd.y);

              ctx.save();
              ctx.setLineDash([3, 3]);
              ctx.strokeStyle = 'rgba(248, 113, 113, 0.65)';
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.moveTo(pPrev.x, pPrev.y);
              ctx.lineTo(cp1.x, cp1.y);
              ctx.moveTo(pCurr.x, pCurr.y);
              ctx.lineTo(cp2.x, cp2.y);
              ctx.stroke();
              ctx.restore();

              [cp1, cp2].forEach((cp) => {
                ctx.beginPath();
                ctx.arc(cp.x, cp.y, 5.5, 0, Math.PI * 2);
                ctx.fillStyle = '#ef4444';
                ctx.fill();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 1.5;
                ctx.stroke();
              });
            }

            // Anchor points & labels
            for (let i = 0; i < path.length; i++) {
              const cmd = path[i];
              const pt = toScreen(cmd.x, cmd.y);
              const isSelected = shape.selectedPointIndex === i;
              const locked = shape.isAnchorLocked?.(i) ?? false;

              ctx.beginPath();
              ctx.arc(pt.x, pt.y, isSelected ? 8 : 6.5, 0, Math.PI * 2);
              ctx.fillStyle = locked ? '#475569' : isSelected ? '#818cf8' : '#4f46e5';
              ctx.fill();
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 2;
              ctx.stroke();

              if (shape.showLabels) {
                ctx.font = 'bold 11px Inter, system-ui, sans-serif';
                ctx.fillStyle = locked ? '#64748b' : isSelected ? '#818cf8' : '#a0aec0';
                ctx.fillText(`P${i + 1}`, pt.x + 11, pt.y - 10);
              }
            }
          }
        }
      }
    };

    const scheduleRender = () => {
      dirty = true;
      if (!rafId) {
        rafId = requestAnimationFrame(render);
      }
    };
    scheduleRenderRef.current = scheduleRender;

    scheduleRender();

    const resizeObserver = new ResizeObserver(() => scheduleRender());
    resizeObserver.observe(canvas);

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const overlay = overlayRef.current || canvas;
      const rect = overlay.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const ySign = propsRef.current.invertY ? -1 : 1;
      const before = getTransform(overlay.clientWidth, overlay.clientHeight).toShape(sx, sy);

      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      viewRef.current.zoom = Math.min(maxZoom, Math.max(minZoom, viewRef.current.zoom * factor));

      const after = getTransform(overlay.clientWidth, overlay.clientHeight).toShape(sx, sy);
      viewRef.current.panX += before.x - after.x;
      viewRef.current.panY += (before.y - after.y) * ySign;
      scheduleRender();
    };

    const wheelTarget = overlayRef.current || canvas;
    wheelTarget.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      wheelTarget.removeEventListener('wheel', onWheel);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [unitScale, minZoom, maxZoom]);

  // Re-render on-demand whenever shapes, referenceBox, or invertY update
  useEffect(() => {
    scheduleRenderRef.current();
  }, [shapes, referenceBox, invertY]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const overlay = overlayRef.current;
    if (!overlay) return;
    const rect = overlay.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const { toScreen, toShape } = getTransform(overlay.clientWidth, overlay.clientHeight);

    for (const shape of shapes) {
      if (!shape.editable) continue;
      const path = shape.path;

      // 1. Hit-test Bezier CP1/CP2 handles
      for (let i = 1; i < path.length; i++) {
        const cmd = path[i];
        if (cmd.type !== 'C') continue;
        const cp1 = toScreen(cmd.cp1x!, cmd.cp1y!);
        if (Math.hypot(sx - cp1.x, sy - cp1.y) < 11) {
          activeDragRef.current = { shapeId: shape.id, kind: 'cp1', index: i };
          draftPathRef.current = { shapeId: shape.id, path: path.map((c) => ({ ...c })) };
          onSelectPoint?.(shape.id, i);
          e.currentTarget.setPointerCapture(e.pointerId);
          return;
        }
        const cp2 = toScreen(cmd.cp2x!, cmd.cp2y!);
        if (Math.hypot(sx - cp2.x, sy - cp2.y) < 11) {
          activeDragRef.current = { shapeId: shape.id, kind: 'cp2', index: i };
          draftPathRef.current = { shapeId: shape.id, path: path.map((c) => ({ ...c })) };
          onSelectPoint?.(shape.id, i);
          e.currentTarget.setPointerCapture(e.pointerId);
          return;
        }
      }

      // 2. Hit-test anchor points
      for (let i = 0; i < path.length; i++) {
        const pt = toScreen(path[i].x, path[i].y);
        if (Math.hypot(sx - pt.x, sy - pt.y) < 12) {
          onSelectPoint?.(shape.id, i);
          if (!shape.isAnchorLocked?.(i)) {
            activeDragRef.current = { shapeId: shape.id, kind: 'anchor', index: i };
            draftPathRef.current = { shapeId: shape.id, path: path.map((c) => ({ ...c })) };
          }
          e.currentTarget.setPointerCapture(e.pointerId);
          return;
        }
      }

      // 3. Hit-test stroke to insert a new point
      if (onChangePath) {
        const ptShape = toShape(sx, sy);
        let minDistance = Infinity;
        let insertIndex = -1;
        let bestT = 0.5;

        for (let i = 1; i < path.length; i++) {
          const prev = path[i - 1];
          const curr = path[i];
          if (curr.type === 'C') {
            const result = getClosestTOnBezier(
              ptShape.x,
              ptShape.y,
              { x: prev.x, y: prev.y },
              { x: curr.cp1x!, y: curr.cp1y! },
              { x: curr.cp2x!, y: curr.cp2y! },
              { x: curr.x, y: curr.y },
              16
            );
            if (result.dist < minDistance) {
              minDistance = result.dist;
              insertIndex = i;
              bestT = result.t;
            }
          } else {
            const dist = distToSegment(ptShape.x, ptShape.y, prev.x, prev.y, curr.x, curr.y);
            if (dist < minDistance) {
              minDistance = dist;
              insertIndex = i;
              bestT = 0.5;
            }
          }
        }

        if (insertIndex !== -1 && minDistance < 0.05) {
          const prev = path[insertIndex - 1];
          const curr = path[insertIndex];
          const newPath = [...path];

          if (curr.type === 'C') {
            const split = splitBezier(
              bestT,
              { x: prev.x, y: prev.y },
              { x: curr.cp1x!, y: curr.cp1y! },
              { x: curr.cp2x!, y: curr.cp2y! },
              { x: curr.x, y: curr.y }
            );
            newPath.splice(insertIndex, 1, split.cmd1, split.cmd2);
          } else {
            newPath.splice(insertIndex, 0, { type: 'L', x: ptShape.x, y: ptShape.y });
          }

          onChangePath(shape.id, newPath, insertIndex);
          onSelectPoint?.(shape.id, insertIndex);
          e.currentTarget.setPointerCapture(e.pointerId);
          return;
        }
      }
    }

    if (shapes[0]) {
      onSelectPoint?.(shapes[0].id, null);
    }
    viewRef.current.dragging = true;
    viewRef.current.lastX = e.clientX;
    viewRef.current.lastY = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const overlay = overlayRef.current;
    if (!overlay) return;
    const { unitPerPx, toShape } = getTransform(overlay.clientWidth, overlay.clientHeight);

    if (viewRef.current.dragging) {
      const dx = e.clientX - viewRef.current.lastX;
      const dy = e.clientY - viewRef.current.lastY;
      viewRef.current.lastX = e.clientX;
      viewRef.current.lastY = e.clientY;
      viewRef.current.panX -= dx * unitPerPx;
      viewRef.current.panY += dy * unitPerPx;
      scheduleRenderRef.current();
      return;
    }

    const drag = activeDragRef.current;
    const draft = draftPathRef.current;
    if (!drag || !draft || draft.shapeId !== drag.shapeId) return;
    const cmd = draft.path[drag.index];
    if (!cmd) return;

    const rect = overlay.getBoundingClientRect();
    const ptShape = toShape(e.clientX - rect.left, e.clientY - rect.top);
    const rx = clampX(ptShape.x);
    const ry = clampY(ptShape.y);

    if (drag.kind === 'anchor') {
      draft.path[drag.index] = { ...cmd, x: rx, y: ry };
    } else if (drag.kind === 'cp1') {
      draft.path[drag.index] = { ...cmd, cp1x: rx, cp1y: ry };
    } else if (drag.kind === 'cp2') {
      draft.path[drag.index] = { ...cmd, cp2x: rx, cp2y: ry };
    }
    scheduleRenderRef.current();
  };

  const handlePointerUp = () => {
    const drag = activeDragRef.current;
    const draft = draftPathRef.current;
    if (drag && draft && draft.shapeId === drag.shapeId && onUpdateCommand) {
      const finalCmd = draft.path[drag.index];
      if (finalCmd) {
        onUpdateCommand(drag.shapeId, drag.index, finalCmd);
      }
    }
    viewRef.current.dragging = false;
    activeDragRef.current = null;
    draftPathRef.current = null;
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const overlay = overlayRef.current;
    if (!overlay || !onDoubleClickAnchor) return;
    const rect = overlay.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const { toScreen } = getTransform(overlay.clientWidth, overlay.clientHeight);

    for (const shape of shapes) {
      if (!shape.editable) continue;
      for (let i = 0; i < shape.path.length; i++) {
        const pt = toScreen(shape.path[i].x, shape.path[i].y);
        if (Math.hypot(sx - pt.x, sy - pt.y) < 12) {
          onDoubleClickAnchor(shape.id, i);
          return;
        }
      }
    }
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      <div
        style={{
          position: 'absolute',
          top: 12,
          left: 12,
          zIndex: 10,
          display: 'flex',
          gap: 6,
        }}
      >
        <button
          type="button"
          onClick={() => {
            viewRef.current.zoom = Math.max(minZoom, viewRef.current.zoom * 0.85);
            scheduleRenderRef.current();
          }}
          style={{
            padding: '4px 10px',
            borderRadius: 6,
            border: '1px solid rgba(148,163,184,0.25)',
            background: 'rgba(15,23,42,0.85)',
            color: '#e2e8f0',
            fontSize: 12,
            cursor: 'pointer',
          }}
        >
          -
        </button>
        <button
          type="button"
          onClick={() => {
            viewRef.current.zoom = Math.min(maxZoom, viewRef.current.zoom * 1.15);
            scheduleRenderRef.current();
          }}
          style={{
            padding: '4px 10px',
            borderRadius: 6,
            border: '1px solid rgba(148,163,184,0.25)',
            background: 'rgba(15,23,42,0.85)',
            color: '#e2e8f0',
            fontSize: 12,
            cursor: 'pointer',
          }}
        >
          +
        </button>
        <button
          type="button"
          onClick={() => {
            viewRef.current.panX = initialPanX;
            viewRef.current.panY = initialPanY;
            viewRef.current.zoom = initialZoom;
            scheduleRenderRef.current();
          }}
          style={{
            padding: '4px 10px',
            borderRadius: 6,
            border: '1px solid rgba(148,163,184,0.25)',
            background: 'rgba(15,23,42,0.85)',
            color: '#e2e8f0',
            fontSize: 12,
            cursor: 'pointer',
          }}
        >
          Reset
        </button>
      </div>

      <canvas
        ref={canvasRef}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', zIndex: 1 }}
      />
      <canvas
        ref={overlayRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          display: 'block',
          cursor,
          zIndex: 5,
        }}
      />
    </div>
  );
};
