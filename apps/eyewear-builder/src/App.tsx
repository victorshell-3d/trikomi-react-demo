import React, { useEffect } from 'react';
import { observer } from 'mobx-react-lite';
import { GpuProfileCanvas } from './components/GpuProfileCanvas';
import { Eyewear3DView } from './components/Eyewear3DView';
import { eyewearStore } from './store/EyewearStore';
import { FRAME_PRESETS, TEMPLE_PRESETS } from './data/presets';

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
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          padding: '6px 14px',
          background: '#0f172a',
          borderBottom: '1px solid #1f2937',
          overflowX: 'auto',
          flexShrink: 0
        }}
      >
        <span style={{ fontSize: '11px', fontWeight: 600, color: '#94a3b8' }}>FRAMES</span>
        {FRAME_PRESETS.map((fp) => (
          <button
            key={fp.id}
            type="button"
            title={fp.name}
            onClick={() => eyewearStore.applyFramePreset(fp.lensPoints, fp.framePoints, fp.rimCenterX)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 8px',
              borderRadius: '6px',
              border: '1px solid #334155',
              background: '#111827',
              color: '#e2e8f0',
              fontSize: '11px',
              cursor: 'pointer',
              flexShrink: 0
            }}
          >
            <svg viewBox={fp.svgViewBox} width={38} height={18}>
              {fp.thumbPaths.map((p, idx) => (
                <path
                  key={idx}
                  d={p.d}
                  fill={p.role === 'lens' ? 'rgba(255,255,255,0.7)' : 'rgba(56,189,248,0.35)'}
                  stroke={p.role === 'lens' ? '#ffffff' : '#38bdf8'}
                  strokeWidth={4}
                />
              ))}
            </svg>
            <span>{fp.name}</span>
          </button>
        ))}

        <span style={{ fontSize: '11px', fontWeight: 600, color: '#94a3b8', marginLeft: '8px' }}>TEMPLES</span>
        {TEMPLE_PRESETS.map((tp) => (
          <button
            key={tp.id}
            type="button"
            title={tp.name}
            onClick={() => eyewearStore.applyTemplePreset(tp.templePoints)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 8px',
              borderRadius: '6px',
              border: '1px solid #334155',
              background: '#111827',
              color: '#e2e8f0',
              fontSize: '11px',
              cursor: 'pointer',
              flexShrink: 0
            }}
          >
            <svg viewBox={tp.svgViewBox} width={38} height={18}>
              {tp.thumbPaths.map((p, idx) => (
                <path
                  key={idx}
                  d={p.d}
                  fill="rgba(59,130,246,0.45)"
                  stroke="#60a5fa"
                  strokeWidth={4}
                />
              ))}
            </svg>
            <span>{tp.name}</span>
          </button>
        ))}
      </div>
      <main className="builder-split">
        <GpuProfileCanvas />
        <Eyewear3DView />
      </main>
    </div>
  );
});

export default App;
