import { onMount, watch } from '@trikomi/core/ui';
import {
  GpuProfileController,
  type GpuProfileControllerProps,
  type GpuVectorShape,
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
  getLayers: () => VectorLayer[];
  label?: string;
  onUpdatePoint: (layerId: string, index: number, patch: Partial<PathPoint>) => void;
  onInsertPoint?: (layerId: string, afterIndex: number, x: number, y: number) => void;
  onRemovePoint?: (layerId: string, index: number) => void;
  onSetHandleMode?: (layerId: string, index: number, mode: 'none' | 'in' | 'out') => void;
  onCommit?: () => void;
}

const toolbarBtnStyle = {
  padding: '4px 9px',
  borderRadius: '6px',
  border: '1px solid rgba(148,163,184,0.25)',
  background: 'rgba(15,23,42,0.85)',
  color: '#e2e8f0',
  fontSize: '12px',
  cursor: 'pointer',
};

export const VectorCanvas = (props: VectorCanvasProps) => {
  let glCanvas: HTMLCanvasElement | null = null;
  let overlayCanvas: HTMLCanvasElement | null = null;
  let controller: GpuProfileController | null = null;

  const buildProps = (): GpuProfileControllerProps => {
    const shapes: GpuVectorShape[] = props.getLayers().map((layer) => ({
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
        ? (x, idx) => (idx === 0 || idx === layer.points.length - 1 ? layer.points[idx].x : x)
        : undefined,
    }));

    return {
      shapes,
      unitScale: 180,
      minZoom: 0.3,
      maxZoom: 6.0,
      onDragPoint: (shapeId, index, _part, patch) => props.onUpdatePoint(shapeId, index, patch),
      onEndDrag: props.onCommit,
      onInsertPoint: props.onInsertPoint
        ? (shapeId, afterIdx, x, y) => props.onInsertPoint?.(shapeId, afterIdx, x, y)
        : undefined,
      onRemovePoint: props.onRemovePoint
        ? (shapeId, idx) => props.onRemovePoint?.(shapeId, idx)
        : undefined,
      onSetHandleMode: props.onSetHandleMode
        ? (shapeId, idx, mode) => props.onSetHandleMode?.(shapeId, idx, mode)
        : undefined,
    };
  };

  onMount(() => {
    if (!glCanvas || !overlayCanvas) return;
    controller = new GpuProfileController(glCanvas, overlayCanvas, buildProps());
    return () => {
      controller?.dispose();
      controller = null;
    };
  });

  watch(
    () => buildProps(),
    (nextProps) => {
      controller?.updateProps(nextProps);
    }
  );

  return (
    <div class="pane pane-left">
      {props.label ? <div class="pane-label">{props.label}</div> : null}
      <div style={{ position: 'absolute', top: '12px', right: '12px', zIndex: '10', display: 'flex', gap: '6px' }}>
        <button type="button" onClick={() => controller?.zoomBy(0.85)} style={toolbarBtnStyle}>-</button>
        <button type="button" onClick={() => controller?.zoomBy(1.15)} style={toolbarBtnStyle}>+</button>
        <button type="button" onClick={() => controller?.resetView()} style={{ ...toolbarBtnStyle, fontSize: '11px' }}>
          Reset View
        </button>
      </div>
      <canvas ref={(el) => { glCanvas = el; }} style={{ width: '100%', height: '100%', display: 'block' }} />
      <canvas
        ref={(el) => { overlayCanvas = el; }}
        onContextMenu={(e) => {
          e.preventDefault();
          controller?.handleContextMenu(e.clientX, e.clientY);
        }}
        onPointerDown={(e) => {
          const captured = controller?.handlePointerDown(e.clientX, e.clientY, e.button, {
            ctrlKey: e.ctrlKey,
            shiftKey: e.shiftKey,
            altKey: e.altKey,
          });
          if (captured && e.currentTarget instanceof Element) {
            e.currentTarget.setPointerCapture(e.pointerId);
          }
        }}
        onPointerMove={(e) => controller?.handlePointerMove(e.clientX, e.clientY)}
        onPointerUp={() => controller?.handlePointerUp()}
        style={{
          position: 'absolute',
          inset: '0',
          width: '100%',
          height: '100%',
          display: 'block',
          cursor: 'crosshair',
          zIndex: '5',
        }}
      />
    </div>
  );
};
