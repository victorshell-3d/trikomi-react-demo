/* eslint-disable */
import { onMount, onCleanup, watch } from '@trikomi/core/ui';
import * as THREE from 'three';

const MiniSphereViewer = ({ imageUrl, targetYaw = 0, onCapture }) => {
  const readYaw = () => (typeof targetYaw === 'function' ? targetYaw() : targetYaw);

  let containerEl = null;
  let renderer = null;
  let camera = null;
  let scene = null;
  let captureTimeout = null;

  const triggerCapture = () => {
    if (!onCapture) return;
    if (captureTimeout) clearTimeout(captureTimeout);
    captureTimeout = setTimeout(() => {
      if (renderer && scene && camera) {
        renderer.render(scene, camera);
        onCapture(renderer.domElement.toDataURL('image/jpeg', 0.85));
      }
    }, 150);
  };

  onMount(() => {
    if (!containerEl || !imageUrl) return;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(75, 1, 0.1, 1000);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = THREE.MathUtils.degToRad(readYaw());

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setSize(containerEl.clientWidth, containerEl.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    containerEl.innerHTML = '';
    containerEl.appendChild(renderer.domElement);

    const geometry = new THREE.SphereGeometry(100, 60, 40);
    geometry.scale(-1, 1, 1);

    const textureLoader = new THREE.TextureLoader();
    textureLoader.load(imageUrl, (texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      const material = new THREE.MeshBasicMaterial({ map: texture });
      const sphere = new THREE.Mesh(geometry, material);
      scene.add(sphere);
      renderer.render(scene, camera);
      triggerCapture();
    });

    const resizeObserver = new ResizeObserver(() => {
      if (!containerEl || !renderer || !camera) return;
      const width = containerEl.clientWidth;
      const height = containerEl.clientHeight;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      if (scene) renderer.render(scene, camera);
    });
    resizeObserver.observe(containerEl);

    onCleanup(() => {
      resizeObserver.disconnect();
      if (captureTimeout) clearTimeout(captureTimeout);
      renderer?.dispose();
      scene?.clear();
      renderer = null;
      camera = null;
      scene = null;
    });
  });

  watch(readYaw, (yaw) => {
    if (camera && renderer && scene) {
      camera.rotation.y = THREE.MathUtils.degToRad(yaw);
      renderer.render(scene, camera);
      triggerCapture();
    }
  });

  return (
    <div style={{ position: 'relative', width: '100%', height: '150px', borderRadius: 'var(--radius-md)', overflow: 'hidden', background: '#000', border: '1px solid var(--border-color)' }}>
      <div ref={(el) => { containerEl = el; }} style={{ width: '100%', height: '100%' }} />
      <div style={{
        position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
        color: '#fff', fontSize: '24px', fontWeight: 'bold', textShadow: '0 0 4px rgba(0,0,0,0.8)', pointerEvents: 'none',
      }}>
        +
      </div>
      <div style={{
        position: 'absolute', bottom: '8px', left: '8px', background: 'rgba(0,0,0,0.6)',
        padding: '2px 8px', borderRadius: '12px', fontSize: '0.7rem', color: '#fff', pointerEvents: 'none',
      }}>
        View Preview
      </div>
    </div>
  );
};

export default MiniSphereViewer;
