import React from 'react';
import { GpuProfileCanvas } from './components/GpuProfileCanvas';
import { Eyewear3DView } from './components/Eyewear3DView';
import { eyewearStore } from './store/EyewearStore';

export const App: React.FC = () => {
  return (
    <div className="builder-shell">
      <header className="builder-header">
        <div className="builder-title">
          <span>Trikomi Procedural Eyewear Builder</span>
          <span className="builder-badge">GPU SDF + 3D</span>
        </div>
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
      </header>
      <main className="builder-split">
        <GpuProfileCanvas />
        <Eyewear3DView />
      </main>
    </div>
  );
};

export default App;
