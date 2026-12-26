import { useEffect, useRef } from 'react';
import { observer } from 'mobx-react-lite';
import { createAtelierViewport, type AtelierViewportController } from '../viewport';
import type { JewelryStore } from '../store';

export interface AtelierViewportProps {
  store: JewelryStore;
  onControllerReady?: (controller: AtelierViewportController | null) => void;
}

export const AtelierViewport = observer(function AtelierViewport({
  store,
  onControllerReady,
}: AtelierViewportProps) {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    const controller = createAtelierViewport(container, store);
    onControllerReady?.(controller);
    return () => {
      onControllerReady?.(null);
      controller.dispose();
    };
  }, [store, onControllerReady]);

  return (
    <div id="three-viewport-mount" ref={mountRef}>
      {store.isBuilding && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
            zIndex: 20,
          }}
        >
          <div
            style={{
              padding: '8px 14px',
              borderRadius: '999px',
              background: 'rgba(15, 23, 42, 0.72)',
              color: '#f8fafc',
              fontSize: '12px',
              fontWeight: 500,
              letterSpacing: '0.04em',
              backdropFilter: 'blur(8px)',
              boxShadow: '0 8px 24px rgba(0,0,0,0.22)',
            }}
          >
            Building piece…
          </div>
        </div>
      )}
    </div>
  );
});
