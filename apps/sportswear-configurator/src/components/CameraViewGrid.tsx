import { viewerStore } from '@trikomi/core';
import { SportswearPlugin } from '@trikomi/core/sportswear';
import { createCameraViewGridStore, type CameraAngle } from './CameraViewGrid.store';

const cameraViewGridStore = createCameraViewGridStore();

export const CameraViewGrid = () => {
  const handleAngleSelect = (angle: CameraAngle) => {
    cameraViewGridStore.setActiveAngle(angle);
    viewerStore.viewer?.getPlugin(SportswearPlugin)?.setView(angle);
  };

  return (
    <aside class="camera-view-grid-box" aria-label="Camera Views">
      <button
        class={() => `cam-grid-btn ${cameraViewGridStore.activeAngle === 'front' ? 'active' : ''}`}
        onClick={() => handleAngleSelect('front')}
        title="Front View"
      >
        <span class="cam-grid-label">F</span>
      </button>
      <button
        class={() => `cam-grid-btn ${cameraViewGridStore.activeAngle === 'back' ? 'active' : ''}`}
        onClick={() => handleAngleSelect('back')}
        title="Back View"
      >
        <span class="cam-grid-label">B</span>
      </button>
      <button
        class={() => `cam-grid-btn ${cameraViewGridStore.activeAngle === 'left' ? 'active' : ''}`}
        onClick={() => handleAngleSelect('left')}
        title="Left View"
      >
        <span class="cam-grid-label">L</span>
      </button>
      <button
        class={() => `cam-grid-btn ${cameraViewGridStore.activeAngle === 'right' ? 'active' : ''}`}
        onClick={() => handleAngleSelect('right')}
        title="Right View"
      >
        <span class="cam-grid-label">R</span>
      </button>
    </aside>
  );
};
