import { onMount, onCleanup, watch } from '@trikomi/core/ui';
import {
  GpuProfileController,
  GpuProfileControllerProps,
  GpuVectorShape,
  GpuReferenceBox,
  GpuBoxOverlay,
} from '@trikomi/core/box';

export type { GpuVectorShape, GpuReferenceBox, GpuBoxOverlay };
export interface GpuProfileCanvasProps extends GpuProfileControllerProps {
  /** Optional reactive getter for updated props (used in @trikomi/core/ui). */
  getProps?: () => GpuProfileControllerProps;
}

const toolbarButtonStyle = {
  padding: '4px 10px',
  borderRadius: '6px',
  border: '1px solid rgba(148,163,184,0.25)',
  background: 'rgba(15,23,42,0.85)',
  color: '#e2e8f0',
  fontSize: '12px',
  cursor: 'pointer',
};

export function GpuProfileCanvas(props: GpuProfileCanvasProps) {
  let canvasEl: HTMLCanvasElement | null = null;
  let overlayEl: HTMLCanvasElement | null = null;
  let controller: GpuProfileController | null = null;

  onMount(() => {
    if (!canvasEl || !overlayEl) return;
    const initial = props.getProps ? props.getProps() : props;
    controller = new GpuProfileController(canvasEl, overlayEl, initial);
    onCleanup(() => {
      controller?.dispose();
      controller = null;
    });
  });

  if (props.getProps) {
    const getProps = props.getProps;
    watch(
      () => getProps(),
      (next) => {
        if (controller && next) {
          controller.updateProps(next);
        }
      }
    );
  }

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', top: '12px', left: '12px', zIndex: 10, display: 'flex', gap: '6px' }}>
        <button
          type="button"
          onClick={() => controller?.zoomBy(0.85)}
          style={toolbarButtonStyle}
        >
          -
        </button>
        <button
          type="button"
          onClick={() => controller?.zoomBy(1.15)}
          style={toolbarButtonStyle}
        >
          +
        </button>
        <button
          type="button"
          onClick={() => controller?.resetView()}
          style={toolbarButtonStyle}
        >
          Reset
        </button>
      </div>

      <canvas
        ref={(el) => { canvasEl = el; }}
        style={{ position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', zIndex: 1 }}
      />
      <canvas
        ref={(el) => { overlayEl = el; }}
        onPointerDown={(e) => controller?.handlePointerDown(e.clientX, e.clientY, e.pointerId)}
        onPointerMove={(e) => controller?.handlePointerMove(e.clientX, e.clientY)}
        onPointerUp={() => controller?.handlePointerUp()}
        onDoubleClick={(e) => controller?.handleDoubleClick(e.clientX, e.clientY)}
        style={{ position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', zIndex: 5 }}
      />
    </div>
  );
}
