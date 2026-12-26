import { createState, watch } from '@trikomi/core/ui';
import { Editor2D } from './Editor2D';
import { ThreeCanvas } from './ThreeCanvas';
import { boxConfigStore as configStore } from '@trikomi/core/box';
import { uiStore } from '../store/uiStore';

export function MainContent() {
  const state = createState({
    viewMode: '3d' as '2d' | '3d' | 'split',
  });

  // Recalculate canvas sizes when view mode (2D, 3D, or Split) changes
  watch(
    () => state.viewMode,
    () => {
      const timer = setTimeout(() => {
        window.dispatchEvent(new Event('resize'));
      }, 50);
      return () => clearTimeout(timer);
    },
    { immediate: true }
  );

  const getActiveTemplateName = () =>
    configStore.boxTemplates.find((t) => t.id === configStore.activeBoxTemplateId)?.name ??
    configStore.activeBoxTemplateId;

  return (
    <div className="main-content">
      {/* Floating View Switcher */}
      <div className="view-switcher-container">
        <button
          className={() => `view-switcher-btn ${state.viewMode === '2d' ? 'active' : ''}`}
          onClick={() => { state.viewMode = '2d'; }}
        >
          2D Layout
        </button>
        <button
          className={() => `view-switcher-btn ${state.viewMode === 'split' ? 'active' : ''}`}
          onClick={() => { state.viewMode = 'split'; }}
        >
          Split View
        </button>
        <button
          className={() => `view-switcher-btn ${state.viewMode === '3d' ? 'active' : ''}`}
          onClick={() => { state.viewMode = '3d'; }}
        >
          3D Mockup
        </button>
        {() => {
          const activeTemplateName = getActiveTemplateName();
          if (!activeTemplateName) return null;
          return (
            <button
              className="view-switcher-btn view-switcher-template-btn"
              onClick={() => uiStore.setLandingPageOpen(true)}
              title={`Active Template: ${activeTemplateName} (Click to switch)`}
              style={{
                marginLeft: '6px',
                paddingLeft: '10px',
                borderLeft: '1px solid rgba(255,255,255,0.12)',
                color: '#c7d2fe',
                maxWidth: '220px',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {activeTemplateName}
            </button>
          );
        }}
      </div>
      <div
        className="editor-2d-wrapper"
        style={() => ({ display: state.viewMode === '3d' ? 'none' : 'block' })}
      >
        <Editor2D />
      </div>
      <div
        className="canvas-container"
        style={() => ({ display: state.viewMode === '2d' ? 'none' : 'block' })}
      >
        <ThreeCanvas />
      </div>
    </div>
  );
}
