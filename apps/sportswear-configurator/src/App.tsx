import { onMount, Show } from '@trikomi/core/ui';
import { ThreeCanvas } from './components/ThreeCanvas';
import { MobileConfigDock } from './components/MobileConfigDock';
import { CameraViewGrid } from './components/CameraViewGrid';
import { OrderFormModal } from './components/OrderFormModal';
import { UVPatternEditorModal } from './components/UVPatternEditorModal';
import { sportswearUiStore } from './store';
import './index.css';

const App = () => {
  onMount(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return;
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        sportswearUiStore.undo();
      } else if ((key === 'z' && e.shiftKey) || key === 'y') {
        e.preventDefault();
        sportswearUiStore.redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <div class={() => `luxury-studio-stage ${sportswearUiStore.isUVEditorOpen ? 'split-uv-active' : ''}`}>
      <div class="studio-light-backdrop" />
      <div class="studio-floor-ambience" />

      <div class="canvas-wrapper">
        <ThreeCanvas />
      </div>

      <Show when={() => !sportswearUiStore.isUVEditorOpen}>
        <header class="luxury-brand-header">
          <span class="brand-mark">TRIKOMI</span>
          <span class="brand-divider">/</span>
          <span class="brand-sub">{() => sportswearUiStore.activePresetLabel}</span>
          <button
            type="button"
            class="uv-launch-btn"
            style={{ marginLeft: '12px', pointerEvents: 'auto', opacity: () => (sportswearUiStore.canUndo ? '1' : '0.45') }}
            disabled={() => !sportswearUiStore.canUndo}
            onClick={() => sportswearUiStore.undo()}
            title="Undo (Ctrl+Z)"
          >
            Undo
          </button>
          <button
            type="button"
            class="uv-launch-btn"
            style={{ marginLeft: '6px', pointerEvents: 'auto', opacity: () => (sportswearUiStore.canRedo ? '1' : '0.45') }}
            disabled={() => !sportswearUiStore.canRedo}
            onClick={() => sportswearUiStore.redo()}
            title="Redo (Ctrl+Shift+Z)"
          >
            Redo
          </button>
          <button
            type="button"
            class="uv-launch-btn"
            style={{ marginLeft: '6px', pointerEvents: 'auto' }}
            onClick={() => sportswearUiStore.setUVEditorOpen(true)}
          >
            Customize 2D UV
          </button>
        </header>
      </Show>

      <CameraViewGrid />
      <MobileConfigDock onOpenUVEditor={() => sportswearUiStore.toggleUVEditor()} />
      <UVPatternEditorModal
        isOpen={() => sportswearUiStore.isUVEditorOpen}
        onClose={() => sportswearUiStore.setUVEditorOpen(false)}
      />
      <OrderFormModal />
    </div>
  );
};

export default App;
