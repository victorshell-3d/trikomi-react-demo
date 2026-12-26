import { onMount, Show } from '@trikomi/core/ui';
import { createAtelierViewport, type AtelierViewportController } from '../viewport';
import type { JewelryStore } from '../store';

export interface AtelierViewportProps {
  store: JewelryStore;
  onControllerReady?: (controller: AtelierViewportController | null) => void;
}

export function AtelierViewport({
  store,
  onControllerReady,
}: AtelierViewportProps) {
  let container: HTMLDivElement | null = null;

  onMount(() => {
    if (!container) return;
    const controller = createAtelierViewport(container, store);
    onControllerReady?.(controller);

    return () => {
      onControllerReady?.(null);
      controller.dispose();
    };
  });

  return (
    <div id="three-viewport-mount" ref={(el) => { container = el; }}>
      <Show when={() => store.isBuilding}>
        <div
          role="status"
          aria-live="polite"
          style={{
            position: 'absolute',
            inset: '0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
            zIndex: '20',
          }}
        >
          <div
            style={{
              padding: '8px 14px',
              borderRadius: '999px',
              background: 'rgba(15, 23, 42, 0.72)',
              color: '#f8fafc',
              fontSize: '12px',
              fontWeight: '500',
              letterSpacing: '0.04em',
              backdropFilter: 'blur(8px)',
              boxShadow: '0 8px 24px rgba(0,0,0,0.22)',
            }}
          >
            Building piece…
          </div>
        </div>
      </Show>
    </div>
  );
}
