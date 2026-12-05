import React, { useEffect, useRef } from 'react';
import { observer } from 'mobx-react-lite';
import { eyewearStore } from '../store/EyewearStore';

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

  float halfW = u_lensWidth * 0.5;
  float halfH = u_lensHeight * 0.5;
  float r = clamp(u_cornerRadius, 0.02, 0.49) * min(u_lensWidth, u_lensHeight);
  float centerOffset = halfW + u_bridgeWidth * 0.5;

  // Left and right lens SDFs
  float dLeftLens = sdRoundBox(p - vec2(-centerOffset, 0.0), vec2(halfW, halfH), r);
  float dRightLens = sdRoundBox(p - vec2(centerOffset, 0.0), vec2(halfW, halfH), r);
  float dLenses = min(dLeftLens, dRightLens);

  // Outer rim SDFs
  float dLeftRim = sdRoundBox(p - vec2(-centerOffset, 0.0), vec2(halfW + u_rimThickness, halfH + u_rimThickness), r + u_rimThickness * 0.5);
  float dRightRim = sdRoundBox(p - vec2(centerOffset, 0.0), vec2(halfW + u_rimThickness, halfH + u_rimThickness), r + u_rimThickness * 0.5);

  // Bridge SDF
  float bridgeHalfW = u_bridgeWidth * 0.5 + u_rimThickness * 0.6;
  float bridgeHalfH = max(2.0, u_rimThickness * 0.65);
  float dBridge = sdRoundBox(p - vec2(0.0, halfH * 0.25), vec2(bridgeHalfW, bridgeHalfH), 1.5);

  float dFrameOuter = min(min(dLeftRim, dRightRim), dBridge);
  float dFrame = max(dFrameOuter, -dLenses);

  float aa = scale * 1.2;

  // Lens fill
  float lensMask = 1.0 - smoothstep(-aa, aa, dLenses);
  vec3 col = mix(bg, u_lensTint, lensMask * u_lensOpacity);

  // Frame fill
  float frameMask = 1.0 - smoothstep(-aa, aa, dFrame);
  col = mix(col, u_frameColor, frameMask);

  // Crisp SDF contour highlight
  float contour = 1.0 - smoothstep(0.0, aa * 1.5, abs(dFrame));
  col = mix(col, vec3(0.22, 0.74, 0.97), contour * 0.65);

  gl_FragColor = vec4(col, 1.0);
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
  const viewRef = useRef({ panX: 0, panY: 0, zoom: 1, dragging: false, lastX: 0, lastY: 0 });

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
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.1 : 0.9;
      viewRef.current.zoom = Math.min(6.0, Math.max(0.3, viewRef.current.zoom * factor));
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('wheel', onWheel);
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
      <div className="pane-label">GPU SDF Profile Canvas (Ctrl+Shift+Drag to pan, Scroll to zoom)</div>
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
        onPointerDown={(e) => {
          if (!e.ctrlKey || !e.shiftKey) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          viewRef.current.dragging = true;
          viewRef.current.lastX = e.clientX;
          viewRef.current.lastY = e.clientY;
        }}
        onPointerMove={(e) => {
          if (!viewRef.current.dragging || !canvasRef.current) return;
          const dx = e.clientX - viewRef.current.lastX;
          const dy = e.clientY - viewRef.current.lastY;
          viewRef.current.lastX = e.clientX;
          viewRef.current.lastY = e.clientY;
          const minDim = Math.min(canvasRef.current.clientWidth, canvasRef.current.clientHeight) || 1;
          const mmPerPx = (180.0 / minDim) / viewRef.current.zoom;
          viewRef.current.panX -= dx * mmPerPx;
          viewRef.current.panY += dy * mmPerPx;
        }}
        onPointerUp={() => {
          viewRef.current.dragging = false;
        }}
        style={{ width: '100%', height: '100%', display: 'block', cursor: 'grab' }}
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
            <span>Corner</span>
            <span className="control-value">{Math.round(eyewearStore.cornerRadius * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.05}
            max={0.48}
            step={0.01}
            value={eyewearStore.cornerRadius}
            onChange={(e) => eyewearStore.setParam('cornerRadius', parseFloat(e.target.value))}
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
