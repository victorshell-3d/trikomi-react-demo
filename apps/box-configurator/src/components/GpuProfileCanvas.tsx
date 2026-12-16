import React, { useEffect, useRef } from 'react';
import {
  GpuProfileController,
  GpuProfileControllerProps,
  GpuVectorShape,
  GpuReferenceBox,
  GpuBoxOverlay,
} from '@trikomi/core/box';

export type { GpuVectorShape, GpuReferenceBox, GpuBoxOverlay };
export type GpuProfileCanvasProps = GpuProfileControllerProps;

const toolbarButtonStyle: React.CSSProperties = {
  padding: '4px 10px',
  borderRadius: 6,
  border: '1px solid rgba(148,163,184,0.25)',
  background: 'rgba(15,23,42,0.85)',
  color: '#e2e8f0',
  fontSize: 12,
  cursor: 'pointer',
};

export const GpuProfileCanvas: React.FC<GpuProfileCanvasProps> = (props) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<GpuProfileController | null>(null);

  useEffect(() => {
    if (!canvasRef.current || !overlayRef.current) return;
    const controller = new GpuProfileController(canvasRef.current, overlayRef.current, props);
    controllerRef.current = controller;
    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    controllerRef.current?.updateProps(props);
  });

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', top: 12, left: 12, zIndex: 10, display: 'flex', gap: 6 }}>
        <button
          type="button"
          onClick={() => controllerRef.current?.zoomBy(0.85)}
          style={toolbarButtonStyle}
        >
          -
        </button>
        <button
          type="button"
          onClick={() => controllerRef.current?.zoomBy(1.15)}
          style={toolbarButtonStyle}
        >
          +
        </button>
        <button
          type="button"
          onClick={() => controllerRef.current?.resetView()}
          style={toolbarButtonStyle}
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
        onPointerDown={(e) => controllerRef.current?.handlePointerDown(e.clientX, e.clientY, e.pointerId)}
        onPointerMove={(e) => controllerRef.current?.handlePointerMove(e.clientX, e.clientY)}
        onPointerUp={() => controllerRef.current?.handlePointerUp()}
        onDoubleClick={(e) => controllerRef.current?.handleDoubleClick(e.clientX, e.clientY)}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', zIndex: 5 }}
      />
    </div>
  );
};
