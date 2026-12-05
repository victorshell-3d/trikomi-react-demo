import React, { useEffect } from 'react';
import { observer } from 'mobx-react-lite';
import { GpuProfileCanvas } from './components/GpuProfileCanvas';
import { Eyewear3DView } from './components/Eyewear3DView';
import { eyewearStore } from './store/EyewearStore';

export const App: React.FC = observer(() => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        eyewearStore.undo();
      } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
        e.preventDefault();
        eyewearStore.redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="builder-shell">
      <header className="builder-header">
        <div className="builder-title">
          <span>Trikomi Procedural Eyewear Builder</span>
          <span className="builder-badge">GPU SDF + 3D</span>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            type="button"
            disabled={!eyewearStore.canUndo}
            onClick={() => eyewearStore.undo()}
            title="Undo (Ctrl+Z)"
            style={{
              padding: '5px 12px',
              borderRadius: '6px',
              border: '1px solid #334155',
              background: '#1e293b',
              color: eyewearStore.canUndo ? '#e2e8f0' : '#475569',
              fontSize: '12px',
              cursor: eyewearStore.canUndo ? 'pointer' : 'not-allowed'
            }}
          >
            Undo
          </button>
          <button
            type="button"
            disabled={!eyewearStore.canRedo}
            onClick={() => eyewearStore.redo()}
            title="Redo (Ctrl+Y / Ctrl+Shift+Z)"
            style={{
              padding: '5px 12px',
              borderRadius: '6px',
              border: '1px solid #334155',
              background: '#1e293b',
              color: eyewearStore.canRedo ? '#e2e8f0' : '#475569',
              fontSize: '12px',
              cursor: eyewearStore.canRedo ? 'pointer' : 'not-allowed'
            }}
          >
            Redo
          </button>
          <button
            type="button"
            onClick={() => eyewearStore.resetDefaults()}
            style={{
              padding: '5px 12px',
              borderRadius: '6px',
              border: '1px solid #334155',
              background: '#1e293b',
              color: '#e2e8f0',
              fontSize: '12px',
              cursor: 'pointer'
            }}
          >
            Reset Defaults
          </button>
        </div>
      </header>
      <main className="builder-split">
        <GpuProfileCanvas />
        <Eyewear3DView />
      </main>
    </div>
  );
});

export default App;
