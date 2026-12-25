import React, { useEffect, useRef } from 'react';
import {
  GpuProfileController,
  type GpuProfileControllerProps,
  type GpuVectorShape
} from '@trikomi/core';
import type { PathPoint } from '@trikomi/core/eyewear';

export interface VectorLayer {
  id: string;
  points: PathPoint[];
  offsetX?: number;
  offsetY?: number;
  color: string;
  closed?: boolean;
  editable?: boolean;
  fill?: string;
  fillAlpha?: number;
  lockEndsX?: boolean;
}

export interface VectorCanvasProps {
  layers: VectorLayer[];
  label?: string;
  onUpdatePoint: (layerId: string, index: number, patch: Partial<PathPoint>) => void;
  onInsertPoint?: (layerId: string, afterIndex: number, x: number, y: number) => void;
  onRemovePoint?: (layerId: string, index: number) => void;
  onSetHandleMode?: (layerId: string, index: number, mode: 'none' | 'in' | 'out') => void;
  onCommit?: () => void;
}

const toolbarBtnStyle: React.CSSProperties = {
  padding: '4px 9px',
  borderRadius: 6,
  border: '1px solid rgba(148,163,184,0.25)',
  background: 'rgba(15,23,42,0.85)',
  color: '#e2e8f0',
  fontSize: 12,
  cursor: 'pointer'
};

export const VectorCanvas: React.FC<VectorCanvasProps> = ({
  layers,
  label,
  onUpdatePoint,
  onInsertPoint,
  onRemovePoint,
  onSetHandleMode,
  onCommit
}) => {
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<GpuProfileController | null>(null);

  const shapes: GpuVectorShape[] = layers.map((layer) => ({
    id: layer.id,
    points: layer.points,
    offsetX: layer.offsetX,
    offsetY: layer.offsetY,
    closed: layer.closed,
    editable: layer.editable,
    stroke: layer.color,
    strokeWidth: 2,
    fill: layer.fill,
    fillAlpha: layer.fillAlpha,
    handleColor: layer.color,
    clampX: layer.lockEndsX
      ? (x, idx) =>
          idx === 0 || idx === layer.points.length - 1 ? layer.points[idx].x : x
      : undefined
  }));

  const controllerProps: GpuProfileControllerProps = {
    shapes,
    unitScale: 180,
    minZoom: 0.3,
    maxZoom: 6.0,
    onDragPoint: (shapeId, index, _part, patch) => onUpdatePoint(shapeId, index, patch),
    onEndDrag: onCommit,
    onInsertPoint: onInsertPoint ? (shapeId, afterIdx, x, y) => onInsertPoint(shapeId, afterIdx, x, y) : undefined,
    onRemovePoint: onRemovePoint ? (shapeId, idx) => onRemovePoint(shapeId, idx) : undefined,
    onSetHandleMode: onSetHandleMode ? (shapeId, idx, mode) => onSetHandleMode(shapeId, idx, mode) : undefined
  };

  useEffect(() => {
    if (!glCanvasRef.current || !overlayRef.current) return;
    const controller = new GpuProfileController(glCanvasRef.current, overlayRef.current, controllerProps);
    controllerRef.current = controller;
    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    controllerRef.current?.updateProps(controllerProps);
  });

  return (
    <div className="pane pane-left">
      {label && <div className="pane-label">{label}</div>}
      <div style={{ position: 'absolute', top: 12, right: 12, zIndex: 10, display: 'flex', gap: 6 }}>
        <button type="button" onClick={() => controllerRef.current?.zoomBy(0.85)} style={toolbarBtnStyle}>
          -
        </button>
        <button type="button" onClick={() => controllerRef.current?.zoomBy(1.15)} style={toolbarBtnStyle}>
          +
        </button>
        <button
          type="button"
          onClick={() => controllerRef.current?.resetView()}
          style={{ ...toolbarBtnStyle, fontSize: 11 }}
        >
          Reset View
        </button>
      </div>
      <canvas ref={glCanvasRef} style={{ width: '100%', height: '100%', display: 'block' }} />
      <canvas
        ref={overlayRef}
        onContextMenu={(e) => {
          e.preventDefault();
          controllerRef.current?.handleContextMenu(e.clientX, e.clientY);
        }}
        onPointerDown={(e) => {
          const captured = controllerRef.current?.handlePointerDown(e.clientX, e.clientY, e.button, {
            ctrlKey: e.ctrlKey,
            shiftKey: e.shiftKey,
            altKey: e.altKey
          });
          if (captured) e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => controllerRef.current?.handlePointerMove(e.clientX, e.clientY)}
        onPointerUp={() => controllerRef.current?.handlePointerUp()}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          display: 'block',
          cursor: 'crosshair',
          zIndex: 5
        }}
      />
    </div>
  );
};
