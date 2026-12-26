import { Show } from '@trikomi/core/ui';
import { ThreeViewer, OrbitControlsPlugin } from '@trikomi/core';
import { viewerStore } from '../store';

export const CameraViews = () => {
  const handleSetView = (axis: 'X' | '-X' | 'Y' | '-Y' | 'Z' | '-Z') => {
    const viewer = viewerStore.viewer as ThreeViewer | null;
    const controlsPlugin = viewer?.getPlugin(OrbitControlsPlugin);
    controlsPlugin?.setView(axis);
  };

  return (
    <Show when={() => viewerStore.showCameraViews}>
      <div style={{
        position: 'absolute',
        top: '20px',
        right: '20px',
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gap: '4px',
        background: 'rgba(20, 20, 20, 0.8)',
        backdropFilter: 'blur(10px)',
        padding: '8px',
        borderRadius: '8px',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        zIndex: '100',
        boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
      }}>
        <div style={{ gridColumn: '1 / -1', textAlign: 'center', fontSize: '10px', color: '#888', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '1px' }}>
          Camera Views
        </div>

        <button class="view-btn" onClick={() => handleSetView('Y')} title="Top (Y)">Top</button>
        <button class="view-btn" onClick={() => handleSetView('-Z')} title="Back (-Z)">Back</button>
        <button class="view-btn" onClick={() => handleSetView('-X')} title="Left (-X)">Left</button>

        <button class="view-btn" onClick={() => handleSetView('-Y')} title="Bottom (-Y)">Bot</button>
        <button class="view-btn" onClick={() => handleSetView('Z')} title="Front (Z)">Front</button>
        <button class="view-btn" onClick={() => handleSetView('X')} title="Right (X)">Right</button>

        <style>{`
          .view-btn {
            background: rgba(255, 255, 255, 0.05);
            border: 1px solid rgba(255, 255, 255, 0.1);
            color: #eee;
            padding: 6px 4px;
            font-size: 11px;
            border-radius: 4px;
            cursor: pointer;
            transition: all 0.2s ease;
            width: 44px;
          }
          .view-btn:hover {
            background: rgba(79, 143, 255, 0.2);
            border-color: #4f8fff;
            color: white;
          }
        `}</style>
      </div>
    </Show>
  );
};
