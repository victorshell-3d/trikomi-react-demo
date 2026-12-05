import React, { useEffect, useRef } from 'react';
import { observer } from 'mobx-react-lite';
import { eyewearStore, type PathPoint, type ShapeKind } from '../store/EyewearStore';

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
uniform float u_lensWidth;
uniform float u_lensHeight;
uniform float u_bridgeWidth;
uniform float u_rimThickness;
uniform float u_cornerRadius;
uniform vec3 u_frameColor;
uniform vec3 u_lensTint;
uniform float u_lensOpacity;

float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
  // Map pixel coordinates to millimeter space centered at u_pan
  float scale = (180.0 / min(u_resolution.x, u_resolution.y)) / max(u_zoom, 0.1);
  vec2 p = (gl_FragCoord.xy - 0.5 * u_resolution) * scale + u_pan;

  // Subtle millimeter grid (using scale instead of fwidth for universal WebGL1 compatibility)
  vec2 grid10 = abs(fract(p / 10.0 - 0.5) - 0.5) / max(scale * 0.1, 1e-4);
  float line10 = 1.0 - min(min(grid10.x, grid10.y), 1.0);
  vec2 axis = abs(p) / max(scale, 1e-4);
  float axisLine = 1.0 - min(min(axis.x, axis.y), 1.0);

  vec3 bg = vec3(0.035, 0.051, 0.078);
  bg = mix(bg, vec3(0.08, 0.12, 0.18), line10 * 0.45);
  bg = mix(bg, vec3(0.18, 0.28, 0.42), axisLine * 0.55);

  gl_FragColor = vec4(bg, 1.0);
}
`;

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  if (Number.isNaN(num)) return [0.2, 0.3, 0.4];
  return [((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255];
}

export const GpuProfileCanvas: React.FC = observer(() => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const viewRef = useRef({ panX: 0, panY: 0, zoom: 1, dragging: false, lastX: 0, lastY: 0 });
  const activeDragRef = useRef<{
    shape: ShapeKind;
    index: number;
    part: 'anchor' | 'in' | 'out';
  } | null>(null);
  const selectedRef = useRef<{ shape: ShapeKind; index: number } | null>(null);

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

    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT_SRC));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG_SRC));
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
      lensWidth: gl.getUniformLocation(prog, 'u_lensWidth'),
      lensHeight: gl.getUniformLocation(prog, 'u_lensHeight'),
      bridgeWidth: gl.getUniformLocation(prog, 'u_bridgeWidth'),
      rimThickness: gl.getUniformLocation(prog, 'u_rimThickness'),
      cornerRadius: gl.getUniformLocation(prog, 'u_cornerRadius'),
      frameColor: gl.getUniformLocation(prog, 'u_frameColor'),
      lensTint: gl.getUniformLocation(prog, 'u_lensTint'),
      lensOpacity: gl.getUniformLocation(prog, 'u_lensOpacity')
    };

    let rafId = 0;
    const render = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.floor(canvas.clientWidth * dpr);
      const h = Math.floor(canvas.clientHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.uniform2f(locs.res, w, h);
      gl.uniform2f(locs.pan, viewRef.current.panX, viewRef.current.panY);
      gl.uniform1f(locs.zoom, viewRef.current.zoom);
      gl.uniform1f(locs.lensWidth, eyewearStore.lensWidth);
      gl.uniform1f(locs.lensHeight, eyewearStore.lensHeight);
      gl.uniform1f(locs.bridgeWidth, eyewearStore.bridgeWidth);
      gl.uniform1f(locs.rimThickness, eyewearStore.rimThickness);
      gl.uniform1f(locs.cornerRadius, eyewearStore.cornerRadius);
      const [fr, fg, fb] = hexToRgb(eyewearStore.frameColor);
      const [lr, lg, lb] = hexToRgb(eyewearStore.lensTint);
      gl.uniform3f(locs.frameColor, fr, fg, fb);
      gl.uniform3f(locs.lensTint, lr, lg, lb);
      gl.uniform1f(locs.lensOpacity, eyewearStore.lensOpacity);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      // Draw colored editable paths & control points on 2D overlay
      const overlay = overlayRef.current;
      if (overlay) {
        const cw = canvas.clientWidth;
        const ch = canvas.clientHeight;
        if (overlay.width !== cw || overlay.height !== ch) {
          overlay.width = cw;
          overlay.height = ch;
        }
        const ctx = overlay.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, cw, ch);
          const minDim = Math.min(cw, ch) || 1;
          const mmPerPx = (180.0 / minDim) / Math.max(viewRef.current.zoom, 0.1);
          const toScreen = (xMm: number, yMm: number) => ({
            x: cw * 0.5 + (xMm - viewRef.current.panX) / mmPerPx,
            y: ch * 0.5 - (yMm - viewRef.current.panY) / mmPerPx
          });

          const rimCenterX = eyewearStore.bridgeWidth * 0.5 + eyewearStore.rimThickness + eyewearStore.lensWidth * 0.5;
          const bridgeY = eyewearStore.lensHeight * 0.25;
          const templeOffsetX = -eyewearStore.templeLength * 0.5;
          const templeOffsetY = -52;

          const drawShapePath = (
            pts: PathPoint[],
            ox: number,
            oy: number,
            color: string,
            drawHandles: boolean,
            shapeKind?: ShapeKind
          ) => {
            if (pts.length === 0) return;
            ctx.beginPath();
            const p0 = toScreen(pts[0].x + ox, pts[0].y + oy);
            ctx.moveTo(p0.x, p0.y);
            for (let i = 0; i < pts.length; i++) {
              const a = pts[i];
              const b = pts[(i + 1) % pts.length];
              const hasHandles = a.outDx !== 0 || a.outDy !== 0 || b.inDx !== 0 || b.inDy !== 0;
              if (hasHandles) {
                const c1 = toScreen(a.x + a.outDx + ox, a.y + a.outDy + oy);
                const c2 = toScreen(b.x + b.inDx + ox, b.y + b.inDy + oy);
                const end = toScreen(b.x + ox, b.y + oy);
                ctx.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, end.x, end.y);
              } else {
                const end = toScreen(b.x + ox, b.y + oy);
                ctx.lineTo(end.x, end.y);
              }
            }
            ctx.strokeStyle = color;
            ctx.lineWidth = 2;
            ctx.stroke();

            if (drawHandles) {
              for (let i = 0; i < pts.length; i++) {
                const pt = pts[i];
                const pi = toScreen(pt.x + ox, pt.y + oy);
                const isSelected = selectedRef.current?.shape === shapeKind && selectedRef.current?.index === i;

                const hasIn = pt.inDx !== 0 || pt.inDy !== 0;
                const hasOut = pt.outDx !== 0 || pt.outDy !== 0;
                if ((pt.type === 'smooth' || isSelected) && (hasIn || hasOut)) {
                  if (hasIn) {
                    const inPt = toScreen(pt.x + pt.inDx + ox, pt.y + pt.inDy + oy);
                    ctx.beginPath();
                    ctx.moveTo(inPt.x, inPt.y);
                    ctx.lineTo(pi.x, pi.y);
                    ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
                    ctx.lineWidth = 1;
                    ctx.stroke();
                    ctx.beginPath();
                    ctx.arc(inPt.x, inPt.y, 3.2, 0, Math.PI * 2);
                    ctx.fillStyle = '#e2e8f0';
                    ctx.fill();
                  }
                  if (hasOut) {
                    const outPt = toScreen(pt.x + pt.outDx + ox, pt.y + pt.outDy + oy);
                    ctx.beginPath();
                    ctx.moveTo(pi.x, pi.y);
                    ctx.lineTo(outPt.x, outPt.y);
                    ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
                    ctx.lineWidth = 1;
                    ctx.stroke();
                    ctx.beginPath();
                    ctx.arc(outPt.x, outPt.y, 3.2, 0, Math.PI * 2);
                    ctx.fillStyle = '#e2e8f0';
                    ctx.fill();
                  }
                }

                ctx.beginPath();
                if (pt.type === 'corner') {
                  ctx.rect(pi.x - 4, pi.y - 4, 8, 8);
                } else {
                  ctx.arc(pi.x, pi.y, 4.5, 0, Math.PI * 2);
                }
                ctx.fillStyle = isSelected ? color : '#0f172a';
                ctx.fill();
                ctx.strokeStyle = color;
                ctx.lineWidth = 2;
                ctx.stroke();
              }
            }
          };

          // Full shape overlay: Rims + Lenses + Bridge + Temple
          const tracePoints = (pts: PathPoint[], ox: number, oy: number) => {
            if (pts.length === 0) return;
            const p0 = toScreen(pts[0].x + ox, pts[0].y + oy);
            ctx.moveTo(p0.x, p0.y);
            for (let i = 0; i < pts.length; i++) {
              const a = pts[i];
              const b = pts[(i + 1) % pts.length];
              const hasHandles = a.outDx !== 0 || a.outDy !== 0 || b.inDx !== 0 || b.inDy !== 0;
              if (hasHandles) {
                const c1 = toScreen(a.x + a.outDx + ox, a.y + a.outDy + oy);
                const c2 = toScreen(b.x + b.inDx + ox, b.y + b.inDy + oy);
                const end = toScreen(b.x + ox, b.y + oy);
                ctx.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, end.x, end.y);
              } else {
                const end = toScreen(b.x + ox, b.y + oy);
                ctx.lineTo(end.x, end.y);
              }
            }
          };

          const offsetOutward = (pts: PathPoint[], off: number): PathPoint[] => {
            let cx = 0;
            let cy = 0;
            for (const p of pts) {
              cx += p.x;
              cy += p.y;
            }
            cx /= pts.length || 1;
            cy /= pts.length || 1;
            return pts.map((p) => {
              const theta = Math.atan2(p.y - cy, p.x - cx);
              return {
                ...p,
                x: p.x + off * Math.cos(theta),
                y: p.y + off * Math.sin(theta)
              };
            });
          };

          const mirrorPts = (pts: PathPoint[]): PathPoint[] =>
            [...pts].reverse().map((p) => ({
              ...p,
              x: -p.x,
              inDx: -p.outDx,
              inDy: p.outDy,
              outDx: -p.inDx,
              outDy: p.inDy
            }));

          const leftLensPts = mirrorPts(eyewearStore.lensPoints);
          const leftFramePts = mirrorPts(eyewearStore.framePoints);

          // Left & Right Lens fill + Rim fill
          [
            { rx: -rimCenterX, inner: leftLensPts, outer: leftFramePts },
            { rx: rimCenterX, inner: eyewearStore.lensPoints, outer: eyewearStore.framePoints }
          ].forEach(({ rx, inner, outer }) => {
            ctx.beginPath();
            tracePoints(inner, rx, 0);
            ctx.fillStyle = eyewearStore.lensTint;
            ctx.globalAlpha = eyewearStore.lensOpacity;
            ctx.fill();
            ctx.globalAlpha = 1;

            ctx.save();
            if (eyewearStore.frameCrop > 0) {
              const minY = Math.min(...outer.map((p) => p.y));
              const maxY = Math.max(...outer.map((p) => p.y));
              const cutY = minY + (maxY - minY) * eyewearStore.frameCrop;
              const cutScreenY = toScreen(0, cutY).y;
              ctx.beginPath();
              ctx.rect(0, 0, cw, cutScreenY);
              ctx.clip();
            }
            ctx.beginPath();
            tracePoints(outer, rx, 0);
            tracePoints(inner, rx, 0);
            ctx.fillStyle = eyewearStore.frameColor;
            ctx.globalAlpha = 0.85;
            ctx.fill('evenodd');
            ctx.globalAlpha = 1;
            ctx.restore();
          });

          // Bridge fill
          ctx.beginPath();
          tracePoints(eyewearStore.bridgePoints, 0, bridgeY);
          ctx.fillStyle = eyewearStore.frameColor;
          ctx.globalAlpha = 0.85;
          ctx.fill();
          ctx.globalAlpha = 1;

          // Temple fill
          ctx.beginPath();
          tracePoints(eyewearStore.templePoints, templeOffsetX, templeOffsetY);
          ctx.fillStyle = eyewearStore.frameColor;
          ctx.globalAlpha = 0.85;
          ctx.fill();
          ctx.globalAlpha = 1;

          // Left & Right Lens (cyan)
          drawShapePath(leftLensPts, -rimCenterX, 0, '#38bdf8', false);
          drawShapePath(eyewearStore.lensPoints, rimCenterX, 0, '#38bdf8', true, 'lens');
          // Left & Right Frame Outer Boundary (violet)
          drawShapePath(leftFramePts, -rimCenterX, 0, '#a855f7', false);
          drawShapePath(eyewearStore.framePoints, rimCenterX, 0, '#a855f7', true, 'frame');
          // Bridge (amber)
          drawShapePath(eyewearStore.bridgePoints, 0, bridgeY, '#f59e0b', true, 'bridge');
          // Temple (emerald, shown below front view)
          drawShapePath(eyewearStore.templePoints, templeOffsetX, templeOffsetY, '#10b981', true, 'temple');
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.1 : 0.9;
      viewRef.current.zoom = Math.min(6.0, Math.max(0.3, viewRef.current.zoom * factor));
    };
    const wheelTarget = overlayRef.current || canvas;
    wheelTarget.addEventListener('wheel', onWheel, { passive: false });

    const onKeyDown = (e: KeyboardEvent) => {
      if (!selectedRef.current) return;
      const key = e.key.toLowerCase();
      if (key === 'k') {
        e.preventDefault();
        eyewearStore.setHandleMode(selectedRef.current.shape, selectedRef.current.index, 'none');
      } else if (key === 'j') {
        e.preventDefault();
        eyewearStore.setHandleMode(selectedRef.current.shape, selectedRef.current.index, 'in');
      } else if (key === 'l') {
        e.preventDefault();
        eyewearStore.setHandleMode(selectedRef.current.shape, selectedRef.current.index, 'out');
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      cancelAnimationFrame(rafId);
      wheelTarget.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      startW: eyewearStore.lensWidth,
      startH: eyewearStore.lensHeight
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const dx = (e.clientX - dragRef.current.startX) * 0.15;
    const dy = (dragRef.current.startY - e.clientY) * 0.15;
    eyewearStore.setParam('lensWidth', Math.round(Math.min(64, Math.max(38, dragRef.current.startW + dx)) * 10) / 10);
    eyewearStore.setParam('lensHeight', Math.round(Math.min(54, Math.max(28, dragRef.current.startH + dy)) * 10) / 10);
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  return (
    <div className="pane pane-left">
      <div className="pane-label">
        GPU Canvas — Alt+Click: Add · Right-Click: Remove · K: Sharp · J: Left Handle · L: Right Handle
      </div>
      <div
        style={{
          position: 'absolute',
          top: 12,
          right: 12,
          zIndex: 10,
          display: 'flex',
          gap: 6
        }}
      >
        <button
          type="button"
          onClick={() => {
            viewRef.current.zoom = Math.max(0.3, viewRef.current.zoom * 0.85);
          }}
          style={{
            padding: '4px 9px',
            borderRadius: 6,
            border: '1px solid rgba(148,163,184,0.25)',
            background: 'rgba(15,23,42,0.85)',
            color: '#e2e8f0',
            fontSize: 12,
            cursor: 'pointer'
          }}
        >
          -
        </button>
        <button
          type="button"
          onClick={() => {
            viewRef.current.zoom = Math.min(6.0, viewRef.current.zoom * 1.15);
          }}
          style={{
            padding: '4px 9px',
            borderRadius: 6,
            border: '1px solid rgba(148,163,184,0.25)',
            background: 'rgba(15,23,42,0.85)',
            color: '#e2e8f0',
            fontSize: 12,
            cursor: 'pointer'
          }}
        >
          +
        </button>
        <button
          type="button"
          onClick={() => {
            viewRef.current.zoom = 1;
            viewRef.current.panX = 0;
            viewRef.current.panY = 0;
          }}
          style={{
            padding: '4px 9px',
            borderRadius: 6,
            border: '1px solid rgba(148,163,184,0.25)',
            background: 'rgba(15,23,42,0.85)',
            color: '#e2e8f0',
            fontSize: 11,
            cursor: 'pointer'
          }}
        >
          Reset View
        </button>
      </div>
      <canvas
        ref={canvasRef}
        style={{ width: '100%', height: '100%', display: 'block' }}
      />
      <canvas
        ref={overlayRef}
        onContextMenu={(e) => {
          e.preventDefault();
          const overlay = overlayRef.current;
          if (!overlay) return;
          const rect = overlay.getBoundingClientRect();
          const sx = e.clientX - rect.left;
          const sy = e.clientY - rect.top;
          const cw = overlay.clientWidth;
          const ch = overlay.clientHeight;
          const minDim = Math.min(cw, ch) || 1;
          const mmPerPx = (180.0 / minDim) / Math.max(viewRef.current.zoom, 0.1);
          const rimCenterX = eyewearStore.bridgeWidth * 0.5 + eyewearStore.rimThickness + eyewearStore.lensWidth * 0.5;
          const bridgeY = eyewearStore.lensHeight * 0.25;
          const templeOffsetX = -eyewearStore.templeLength * 0.5;
          const templeOffsetY = -52;

          const tryRemove = (pts: PathPoint[], ox: number, oy: number, shape: ShapeKind) => {
            for (let i = 0; i < pts.length; i++) {
              const px = cw * 0.5 + (pts[i].x + ox - viewRef.current.panX) / mmPerPx;
              const py = ch * 0.5 - (pts[i].y + oy - viewRef.current.panY) / mmPerPx;
              if (Math.hypot(sx - px, sy - py) <= 10) {
                eyewearStore.removePoint(shape, i);
                return true;
              }
            }
            return false;
          };

          if (tryRemove(eyewearStore.lensPoints, rimCenterX, 0, 'lens')) return;
          if (tryRemove(eyewearStore.framePoints, rimCenterX, 0, 'frame')) return;
          if (tryRemove(eyewearStore.bridgePoints, 0, bridgeY, 'bridge')) return;
          tryRemove(eyewearStore.templePoints, templeOffsetX, templeOffsetY, 'temple');
        }}
        onPointerDown={(e) => {
          if (e.button === 2) return;
          const overlay = overlayRef.current;
          if (!overlay) return;
          if (e.ctrlKey && e.shiftKey) {
            e.currentTarget.setPointerCapture(e.pointerId);
            viewRef.current.dragging = true;
            viewRef.current.lastX = e.clientX;
            viewRef.current.lastY = e.clientY;
            return;
          }
          const rect = overlay.getBoundingClientRect();
          const sx = e.clientX - rect.left;
          const sy = e.clientY - rect.top;
          const cw = overlay.clientWidth;
          const ch = overlay.clientHeight;
          const minDim = Math.min(cw, ch) || 1;
          const mmPerPx = (180.0 / minDim) / Math.max(viewRef.current.zoom, 0.1);
          const worldX = (sx - cw * 0.5) * mmPerPx + viewRef.current.panX;
          const worldY = (ch * 0.5 - sy) * mmPerPx + viewRef.current.panY;
          const rimCenterX = eyewearStore.bridgeWidth * 0.5 + eyewearStore.rimThickness + eyewearStore.lensWidth * 0.5;
          const bridgeY = eyewearStore.lensHeight * 0.25;
          const templeOffsetX = -eyewearStore.templeLength * 0.5;
          const templeOffsetY = -52;

          if (e.altKey) {
            const tryInsert = (pts: PathPoint[], ox: number, oy: number, shape: ShapeKind) => {
              let bestIdx = -1;
              let bestDist = 14;
              for (let i = 0; i < pts.length; i++) {
                const a = pts[i];
                const b = pts[(i + 1) % pts.length];
                const ax = cw * 0.5 + (a.x + ox - viewRef.current.panX) / mmPerPx;
                const ay = ch * 0.5 - (a.y + oy - viewRef.current.panY) / mmPerPx;
                const bx = cw * 0.5 + (b.x + ox - viewRef.current.panX) / mmPerPx;
                const by = ch * 0.5 - (b.y + oy - viewRef.current.panY) / mmPerPx;
                const l2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
                const t = Math.max(0, Math.min(1, ((sx - ax) * (bx - ax) + (sy - ay) * (by - ay)) / l2));
                const d = Math.hypot(sx - (ax + t * (bx - ax)), sy - (ay + t * (by - ay)));
                if (d < bestDist) {
                  bestDist = d;
                  bestIdx = i;
                }
              }
              if (bestIdx >= 0) {
                eyewearStore.insertPoint(shape, bestIdx, worldX - ox, worldY - oy);
                return true;
              }
              return false;
            };
            if (tryInsert(eyewearStore.lensPoints, rimCenterX, 0, 'lens')) return;
            if (tryInsert(eyewearStore.framePoints, rimCenterX, 0, 'frame')) return;
            if (tryInsert(eyewearStore.bridgePoints, 0, bridgeY, 'bridge')) return;
            tryInsert(eyewearStore.templePoints, templeOffsetX, templeOffsetY, 'temple');
            return;
          }

          const hitTest = (pts: PathPoint[], ox: number, oy: number, shape: ShapeKind) => {
            for (let i = 0; i < pts.length; i++) {
              const pt = pts[i];
              if (pt.type === 'smooth' || (selectedRef.current?.shape === shape && selectedRef.current?.index === i)) {
                if (pt.inDx !== 0 || pt.inDy !== 0) {
                  const inX = cw * 0.5 + (pt.x + pt.inDx + ox - viewRef.current.panX) / mmPerPx;
                  const inY = ch * 0.5 - (pt.y + pt.inDy + oy - viewRef.current.panY) / mmPerPx;
                  if (Math.hypot(sx - inX, sy - inY) <= 8) {
                    activeDragRef.current = { shape, index: i, part: 'in' };
                    selectedRef.current = { shape, index: i };
                    e.currentTarget.setPointerCapture(e.pointerId);
                    return true;
                  }
                }
                if (pt.outDx !== 0 || pt.outDy !== 0) {
                  const outX = cw * 0.5 + (pt.x + pt.outDx + ox - viewRef.current.panX) / mmPerPx;
                  const outY = ch * 0.5 - (pt.y + pt.outDy + oy - viewRef.current.panY) / mmPerPx;
                  if (Math.hypot(sx - outX, sy - outY) <= 8) {
                    activeDragRef.current = { shape, index: i, part: 'out' };
                    selectedRef.current = { shape, index: i };
                    e.currentTarget.setPointerCapture(e.pointerId);
                    return true;
                  }
                }
              }
              const px = cw * 0.5 + (pt.x + ox - viewRef.current.panX) / mmPerPx;
              const py = ch * 0.5 - (pt.y + oy - viewRef.current.panY) / mmPerPx;
              if (Math.hypot(sx - px, sy - py) <= 10) {
                activeDragRef.current = { shape, index: i, part: 'anchor' };
                selectedRef.current = { shape, index: i };
                e.currentTarget.setPointerCapture(e.pointerId);
                return true;
              }
            }
            return false;
          };

          if (hitTest(eyewearStore.lensPoints, rimCenterX, 0, 'lens')) return;
          if (hitTest(eyewearStore.framePoints, rimCenterX, 0, 'frame')) return;
          if (hitTest(eyewearStore.bridgePoints, 0, bridgeY, 'bridge')) return;
          hitTest(eyewearStore.templePoints, templeOffsetX, templeOffsetY, 'temple');
        }}
        onPointerMove={(e) => {
          const overlay = overlayRef.current;
          if (!overlay) return;
          const cw = overlay.clientWidth;
          const ch = overlay.clientHeight;
          const minDim = Math.min(cw, ch) || 1;
          const mmPerPx = (180.0 / minDim) / Math.max(viewRef.current.zoom, 0.1);

          if (viewRef.current.dragging) {
            const dx = e.clientX - viewRef.current.lastX;
            const dy = e.clientY - viewRef.current.lastY;
            viewRef.current.lastX = e.clientX;
            viewRef.current.lastY = e.clientY;
            viewRef.current.panX -= dx * mmPerPx;
            viewRef.current.panY += dy * mmPerPx;
            return;
          }

          if (activeDragRef.current) {
            const rect = overlay.getBoundingClientRect();
            const sx = e.clientX - rect.left;
            const sy = e.clientY - rect.top;
            const worldX = (sx - cw * 0.5) * mmPerPx + viewRef.current.panX;
            const worldY = (ch * 0.5 - sy) * mmPerPx + viewRef.current.panY;
            const { shape, index, part } = activeDragRef.current;

            let ox = 0;
            let oy = 0;
            let pts = eyewearStore.lensPoints;
            if (shape === 'lens') {
              ox = eyewearStore.bridgeWidth * 0.5 + eyewearStore.rimThickness + eyewearStore.lensWidth * 0.5;
              pts = eyewearStore.lensPoints;
            } else if (shape === 'frame') {
              ox = eyewearStore.bridgeWidth * 0.5 + eyewearStore.rimThickness + eyewearStore.lensWidth * 0.5;
              pts = eyewearStore.framePoints;
            } else if (shape === 'bridge') {
              oy = eyewearStore.lensHeight * 0.25;
              pts = eyewearStore.bridgePoints;
            } else {
              ox = -eyewearStore.templeLength * 0.5;
              oy = -52;
              pts = eyewearStore.templePoints;
            }

            const pt = pts[index];
            if (!pt) return;
            const localX = worldX - ox;
            const localY = worldY - oy;

            if (part === 'anchor') {
              eyewearStore.updatePoint(shape, index, { x: localX, y: localY });
            } else if (part === 'in') {
              const dx = localX - pt.x;
              const dy = localY - pt.y;
              eyewearStore.updatePoint(
                shape,
                index,
                pt.type === 'smooth' ? { inDx: dx, inDy: dy, outDx: -dx, outDy: -dy } : { inDx: dx, inDy: dy }
              );
            } else {
              const dx = localX - pt.x;
              const dy = localY - pt.y;
              eyewearStore.updatePoint(
                shape,
                index,
                pt.type === 'smooth' ? { outDx: dx, outDy: dy, inDx: -dx, inDy: -dy } : { outDx: dx, outDy: dy }
              );
            }
          }
        }}
        onPointerUp={() => {
          if (activeDragRef.current) {
            eyewearStore.pushHistory();
          }
          viewRef.current.dragging = false;
          activeDragRef.current = null;
        }}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', cursor: 'crosshair', zIndex: 5 }}
      />
      <div className="controls-bar">
        <label className="control-item">
          <div className="control-item-row">
            <span>Lens Width</span>
            <span className="control-value">{eyewearStore.lensWidth.toFixed(1)} mm</span>
          </div>
          <input
            type="range"
            min={38}
            max={64}
            step={0.5}
            value={eyewearStore.lensWidth}
            onChange={(e) => eyewearStore.setParam('lensWidth', parseFloat(e.target.value))}
          />
        </label>

        <label className="control-item">
          <div className="control-item-row">
            <span>Lens Height</span>
            <span className="control-value">{eyewearStore.lensHeight.toFixed(1)} mm</span>
          </div>
          <input
            type="range"
            min={28}
            max={54}
            step={0.5}
            value={eyewearStore.lensHeight}
            onChange={(e) => eyewearStore.setParam('lensHeight', parseFloat(e.target.value))}
          />
        </label>

        <label className="control-item">
          <div className="control-item-row">
            <span>Bridge</span>
            <span className="control-value">{eyewearStore.bridgeWidth.toFixed(1)} mm</span>
          </div>
          <input
            type="range"
            min={12}
            max={26}
            step={0.5}
            value={eyewearStore.bridgeWidth}
            onChange={(e) => eyewearStore.setParam('bridgeWidth', parseFloat(e.target.value))}
          />
        </label>

        <label className="control-item">
          <div className="control-item-row">
            <span>Rim</span>
            <span className="control-value">{eyewearStore.rimThickness.toFixed(1)} mm</span>
          </div>
          <input
            type="range"
            min={1.8}
            max={6.0}
            step={0.2}
            value={eyewearStore.rimThickness}
            onChange={(e) => eyewearStore.setParam('rimThickness', parseFloat(e.target.value))}
          />
        </label>

        <label className="control-item">
          <div className="control-item-row">
            <span>Frame Crop</span>
            <span className="control-value">{Math.round(eyewearStore.frameCrop * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={0.85}
            step={0.01}
            value={eyewearStore.frameCrop}
            onChange={(e) => eyewearStore.setParam('frameCrop', parseFloat(e.target.value))}
          />
        </label>

        <label className="control-item">
          <div className="control-item-row">
            <span>Temple</span>
            <span className="control-value">{eyewearStore.templeLength} mm</span>
          </div>
          <input
            type="range"
            min={120}
            max={160}
            step={1}
            value={eyewearStore.templeLength}
            onChange={(e) => eyewearStore.setParam('templeLength', parseFloat(e.target.value))}
          />
        </label>

        <label className="control-item">
          <div className="control-item-row">
            <span>Frame</span>
            <span className="control-value">{eyewearStore.frameColor}</span>
          </div>
          <input
            type="color"
            value={eyewearStore.frameColor}
            onChange={(e) => eyewearStore.setParam('frameColor', e.target.value)}
          />
        </label>

        <label className="control-item">
          <div className="control-item-row">
            <span>Lens Tint</span>
            <span className="control-value">{eyewearStore.lensTint}</span>
          </div>
          <input
            type="color"
            value={eyewearStore.lensTint}
            onChange={(e) => eyewearStore.setParam('lensTint', e.target.value)}
          />
        </label>
      </div>
    </div>
  );
});
