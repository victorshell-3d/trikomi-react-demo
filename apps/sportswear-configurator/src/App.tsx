import React, { useEffect, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { ThreeCanvas } from './components/ThreeCanvas';
import { MobileConfigDock } from './components/MobileConfigDock';
import { CameraViewGrid } from './components/CameraViewGrid';
import { OrderFormModal } from './components/OrderFormModal';
import { UVPatternEditorModal } from './components/UVPatternEditorModal';
import { useConfigStore } from './store/ConfiguratorStore';
import './index.css';

const App = observer(() => {
  const [isUVEditorOpen, setIsUVEditorOpen] = useState(false);
  const configStore = useConfigStore();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return;
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        configStore.undo();
      } else if ((key === 'z' && e.shiftKey) || key === 'y') {
        e.preventDefault();
        configStore.redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [configStore]);

  useEffect(() => {
    if (!isUVEditorOpen) return;
    const pushedState = { ...(window.history.state || {}), uvEditor: true };
    window.history.pushState(pushedState, '');

    const onPopState = () => {
      setIsUVEditorOpen(false);
    };
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
    };
  }, [isUVEditorOpen]);

  const handleCloseUVEditor = () => {
    if (window.history.state?.uvEditor) {
      window.history.back();
    } else {
      setIsUVEditorOpen(false);
    }
  };

  return (
    <div className={`luxury-studio-stage ${isUVEditorOpen ? 'split-uv-active' : ''}`}>
      {/* 1. High-Key Softbox Studio Backdrop */}
      <div className="studio-light-backdrop" />

      {/* 2. Soft Ambient Floor Glow */}
      <div className="studio-floor-ambience" />

      {/* Immersive 3D Canvas */}
      <div className="canvas-wrapper">
        <ThreeCanvas />
      </div>

      {/* Sleek Minimal Luxury Brand Header */}
      {!isUVEditorOpen && (
        <header className="luxury-brand-header">
          <img
            src={`${import.meta.env.BASE_URL}logos/jersey.png`}
            style={{ height: '24px', width: 'auto', objectFit: 'contain' }}
            alt="Sportswear Logo"
          />
          <span className="brand-mark">TRIKOMI</span>
          <span className="brand-divider">/</span>
          <span className="brand-sub">{configStore.activePresetLabel}</span>
          <button
            type="button"
            className="uv-launch-btn"
            style={{ marginLeft: 12, pointerEvents: 'auto', opacity: configStore.canUndo ? 1 : 0.45 }}
            disabled={!configStore.canUndo}
            onClick={() => configStore.undo()}
            title="Undo (Ctrl+Z)"
          >
            Undo
          </button>
          <button
            type="button"
            className="uv-launch-btn"
            style={{ marginLeft: 6, pointerEvents: 'auto', opacity: configStore.canRedo ? 1 : 0.45 }}
            disabled={!configStore.canRedo}
            onClick={() => configStore.redo()}
            title="Redo (Ctrl+Shift+Z)"
          >
            Redo
          </button>
          <button
            type="button"
            className="uv-launch-btn"
            style={{ marginLeft: 6, pointerEvents: 'auto' }}
            onClick={() => setIsUVEditorOpen(true)}
          >
            Customize 2D UV
          </button>
        </header>
      )}

      {/* Top-Right 4-Grid Camera View Box */}
      <CameraViewGrid />

      {/* Mobile-First Floating Dock & Tooltip Popups (always stays with 3D view) */}
      <MobileConfigDock onOpenUVEditor={() => setIsUVEditorOpen((open) => !open)} />

      {/* Side-by-Side 2D SVG Pattern Studio Panel */}
      <UVPatternEditorModal
        isOpen={isUVEditorOpen}
        onClose={handleCloseUVEditor}
      />

      {/* Order Form Modal Overlay */}
      <OrderFormModal />
    </div>
  );
});

export default App;
