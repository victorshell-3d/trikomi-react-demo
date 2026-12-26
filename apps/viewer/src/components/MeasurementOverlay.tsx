import * as THREE from 'three/webgpu';
import { createState, onMount, Show } from '@trikomi/core/ui';
import { ThreeViewer, MeasurementPlugin } from '@trikomi/core';
import { viewerStore } from '../store';

interface LabelProps {
  text: () => string;
  getWorldPos: () => [number, number, number];
  color: string;
}

const MeasurementLabel = ({ text, getWorldPos, color }: LabelProps) => {
  const state = createState({ x: -1000, y: -1000 });

  onMount(() => {
    let rafId = 0;
    const vector = new THREE.Vector3();

    const updatePosition = () => {
      const viewer = viewerStore.viewer as ThreeViewer | null;
      if (viewer && viewer.camera && viewer.container) {
        const [wx, wy, wz] = getWorldPos();
        vector.set(wx, wy, wz).project(viewer.camera);
        const rect = viewer.container.getBoundingClientRect();
        if (vector.z < 1) {
          state.x = (vector.x * 0.5 + 0.5) * rect.width;
          state.y = -(vector.y * 0.5 - 0.5) * rect.height;
        } else {
          state.x = -1000;
          state.y = -1000;
        }
      }
      rafId = requestAnimationFrame(updatePosition);
    };

    updatePosition();
    return () => cancelAnimationFrame(rafId);
  });

  return (
    <div
      style={{
        position: 'absolute',
        left: () => `${state.x}px`,
        top: () => `${state.y}px`,
        transform: 'translate(-50%, -50%)',
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        color,
        padding: '2px 6px',
        borderRadius: '4px',
        fontSize: '12px',
        fontWeight: 'bold',
        pointerEvents: 'none',
        whiteSpace: 'nowrap',
        border: `1px solid ${color}`,
        zIndex: '100',
      }}
    >
      {text}
    </div>
  );
};

export const MeasurementOverlay = () => {
  const getData = () => {
    const mp = viewerStore.viewer?.getPlugin(MeasurementPlugin);
    return mp?.enabled && mp.measurementData ? mp.measurementData : null;
  };

  return (
    <Show when={() => getData() !== null}>
      <div style={{ position: 'absolute', top: '0', left: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '100' }}>
        <MeasurementLabel
          text={() => {
            const d = getData();
            return d ? `X: ${parseFloat(d.x).toFixed(2)}` : '';
          }}
          getWorldPos={() => {
            const d = getData();
            return d ? [parseFloat(d.midX[0]), parseFloat(d.midX[1]), parseFloat(d.midX[2])] : [0, 0, 0];
          }}
          color="#ff6b6b"
        />
        <MeasurementLabel
          text={() => {
            const d = getData();
            return d ? `Y: ${parseFloat(d.y).toFixed(2)}` : '';
          }}
          getWorldPos={() => {
            const d = getData();
            return d ? [parseFloat(d.midY[0]), parseFloat(d.midY[1]), parseFloat(d.midY[2])] : [0, 0, 0];
          }}
          color="#51cf66"
        />
        <MeasurementLabel
          text={() => {
            const d = getData();
            return d ? `Z: ${parseFloat(d.z).toFixed(2)}` : '';
          }}
          getWorldPos={() => {
            const d = getData();
            return d ? [parseFloat(d.midZ[0]), parseFloat(d.midZ[1]), parseFloat(d.midZ[2])] : [0, 0, 0];
          }}
          color="#339af0"
        />
      </div>
    </Show>
  );
};
