import { onMount, Show } from '@trikomi/core/ui';
import { viewerStore, viewerUiStore } from './store';
import { ThreeCanvas } from './components/ThreeCanvas';
import { Sidebar } from './components/Sidebar';
import { Toolbar } from './components/Toolbar';
import { ModelSwitcher } from './components/ModelSwitcher';
import { EnvMapMenu } from './components/EnvMapMenu';
import { MaterialEditor } from './components/MaterialEditor';
import { AnimationTimeline } from './components/AnimationTimeline';
import { CameraViews } from './components/CameraViews';
import { MeasurementOverlay } from './components/MeasurementOverlay';
import { SSRPlayground } from './components/SSRPlayground';

const App = () => {
  onMount(() => {
    const handleHashChange = () => viewerUiStore.setRoute(window.location.hash);
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  });

  const handleExitAR = () => {
    if (typeof window !== 'undefined' && window.__SLAM_SDK_INSTANCE__) {
      window.__SLAM_SDK_INSTANCE__.stop();
    }
    viewerStore.setIsArActive(false);
  };

  return (
    <Show when={() => viewerUiStore.route === '#/playground'} fallback={() => (
      <>
        {/* 8thAR Floating Back Overlay */}
        <Show when={() => viewerStore.isArActive}>
          <button
            class="ar-back-btn"
            onClick={handleExitAR}
            title="Exit AR and return to standard 3D Viewer"
            style={{
              position: 'absolute',
              top: '20px',
              left: '20px',
              zIndex: '9999',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 18px',
              borderRadius: '30px',
              background: 'rgba(15, 23, 42, 0.85)',
              color: '#ffffff',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              backdropFilter: 'blur(12px)',
              boxShadow: '0 4px 20px rgba(0, 0, 0, 0.4)',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: '600',
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
            <span>Back to 3D View</span>
          </button>
        </Show>

        {/* 3D Canvas Viewport */}
        <main style={{ width: '100%', height: '100%', position: 'relative' }}>
          <ThreeCanvas />
        </main>

        <Show
          when={() => viewerUiStore.route === '#/diamond-extractor'}
          fallback={() => (
            <>
              {/* Floating UI Layers */}
              <div style={{ position: 'absolute', top: '0', left: '0', width: '100%', height: '100%', pointerEvents: 'none' }}>
                <div style={{ pointerEvents: 'auto' }}>
                  <Sidebar />
                  <CameraViews />
                  <EnvMapMenu />
                  <ModelSwitcher />
                  <Toolbar />
                  <MaterialEditor />
                  <AnimationTimeline />
                </div>
                <MeasurementOverlay />
              </div>

              {/* Mobile-only sidebar toggle button */}
              <Show when={() => !viewerStore.isArActive}>
                <button
                  class={() => `mobile-toggle-btn${viewerStore.showSidebar ? ' active' : ''}`}
                  onClick={() => viewerStore.setShowSidebar(!viewerStore.showSidebar)}
                  aria-label="Toggle controls"
                >
                  <Show
                    when={() => viewerStore.showSidebar}
                    fallback={() => (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
                        <line x1="3" y1="6" x2="21" y2="6" />
                        <line x1="3" y1="12" x2="21" y2="12" />
                        <line x1="3" y1="18" x2="21" y2="18" />
                      </svg>
                    )}
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </Show>
                </button>
              </Show>
            </>
          )}
        >
          <div style={{ position: 'absolute', top: '0', left: '0', width: '100%', height: '100%', overflowY: 'auto', pointerEvents: 'none', background: 'transparent' }} />
        </Show>
      </>
    )}>
      <SSRPlayground />
    </Show>
  );
};

export default App;
