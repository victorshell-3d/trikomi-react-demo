import * as THREE from 'three/webgpu';
import { onMount, Show } from '@trikomi/core/ui';
import {
  ThreeViewer,
  OrbitControlsPlugin,
  EnvironmentPlugin,
  ProgressiveShadowPlugin,
  FloorPlugin,
} from '@trikomi/core';
import { viewerStore } from '../store';

export const SSRPlayground = () => {
  let container: HTMLDivElement | null = null;

  const getFloor = () => viewerStore.viewer?.getPlugin(FloorPlugin) ?? null;
  const getShadows = () => viewerStore.viewer?.getPlugin(ProgressiveShadowPlugin) ?? null;

  onMount(() => {
    if (!container) return;
    const assetBaseUrl = `${import.meta.env.BASE_URL}assets/`;
    const v = new ThreeViewer(container, viewerStore, { assetBaseUrl });

    const orbit = new OrbitControlsPlugin();
    const env = new EnvironmentPlugin();
    env.useEnvAsBackground = true;
    const shadows = new ProgressiveShadowPlugin();
    const floor = new FloorPlugin();

    v.addPlugin(orbit);
    if (orbit.controls) orbit.controls.maxPolarAngle = Math.PI * 0.485;
    v.addPlugin(env);
    v.addPlugin(shadows);
    v.addPlugin(floor);

    const boxGeo = new THREE.BoxGeometry(0.95, 0.95, 0.95);
    const boxMat = new THREE.MeshPhysicalMaterial({ color: 0xff4d5a, metalness: 0.18, roughness: 0.12, clearcoat: 1.0, clearcoatRoughness: 0.06 });
    const dummyBox = new THREE.Mesh(boxGeo, boxMat);
    dummyBox.name = 'DummyBox';
    dummyBox.position.set(-1.1, 0.475, 0.6);
    v.scene.add(dummyBox);

    const sphereGeo = new THREE.SphereGeometry(0.48, 48, 48);
    const sphereMat = new THREE.MeshPhysicalMaterial({ color: 0x06b6d4, metalness: 0.82, roughness: 0.16, clearcoat: 0.6, clearcoatRoughness: 0.12 });
    const dummySphere = new THREE.Mesh(sphereGeo, sphereMat);
    dummySphere.name = 'DummySphere';
    dummySphere.position.set(1.0, 0.48, 0.1);
    v.scene.add(dummySphere);

    const skinGeo = new THREE.BoxGeometry(0.6, 1.4, 0.25, 1, 8, 1);
    skinGeo.translate(0, 0.7, 0);
    const posAttr = skinGeo.attributes.position;
    const skinIndices: number[] = [];
    const skinWeights: number[] = [];
    for (let i = 0; i < posAttr.count; i++) {
      const y = posAttr.getY(i);
      const w1 = THREE.MathUtils.clamp((y - 0.5) / 0.4, 0, 1);
      skinIndices.push(0, 1, 0, 0);
      skinWeights.push(1 - w1, w1, 0, 0);
    }
    skinGeo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
    skinGeo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));

    const rootBone = new THREE.Bone();
    const childBone = new THREE.Bone();
    childBone.position.y = 0.7;
    childBone.rotation.z = Math.PI / 5;
    rootBone.add(childBone);
    const skeleton = new THREE.Skeleton([rootBone, childBone]);
    const skinMat = new THREE.MeshPhysicalMaterial({ color: 0x10b981, metalness: 0.25, roughness: 0.2 });
    const dummySkinned = new THREE.SkinnedMesh(skinGeo, skinMat);
    dummySkinned.name = 'DummySkinnedMesh';
    dummySkinned.add(rootBone);
    dummySkinned.bind(skeleton);
    dummySkinned.position.set(0, 0, -1.2);
    v.scene.add(dummySkinned);

    const dirLight = new THREE.DirectionalLight(0xfffaf2, 1.65);
    dirLight.position.set(5, 9, 5);
    v.scene.add(dirLight);
    v.scene.add(new THREE.AmbientLight(0xffffff, 0.5));

    v.camera.position.set(4.2, 2.2, 4.8);
    v.camera.lookAt(0, 0.5, 0);

    viewerStore.viewer = v;
    v.updatePostProcessing();

    return () => {
      v.scene.remove(dummyBox, dummySphere, dummySkinned, dirLight);
      boxGeo.dispose();
      boxMat.dispose();
      sphereGeo.dispose();
      sphereMat.dispose();
      skinGeo.dispose();
      skinMat.dispose();
      viewerStore.viewer = null;
      v.dispose?.();
    };
  });

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', background: '#111827' }}>
      <div ref={(el) => { container = el; }} style={{ width: '100%', height: '100%' }} />

      <div
        style={{
          position: 'absolute',
          top: '16px',
          left: '16px',
          zIndex: '100',
          width: '270px',
          padding: '16px',
          borderRadius: '12px',
          background: 'rgba(15, 23, 42, 0.85)',
          color: '#f8fafc',
          border: '1px solid rgba(255, 255, 255, 0.15)',
          backdropFilter: 'blur(10px)',
          fontFamily: 'system-ui, sans-serif',
          fontSize: '13px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong>Floor + ProgressiveShadow</strong>
          <a href="#/" style={{ color: '#38bdf8', textDecoration: 'none', fontSize: '12px' }}>
            Main Viewer
          </a>
        </div>

        <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}>
          <span>Floor Film Enabled</span>
          <input
            type="checkbox"
            checked={() => Boolean(getFloor()?.enabled)}
            onChange={(e) => {
              const p = getFloor();
              if (p && e.target instanceof HTMLInputElement) p.enabled = e.target.checked;
            }}
          />
        </label>

        <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}>
          <span>Progressive Shadows</span>
          <input
            type="checkbox"
            checked={() => Boolean(getShadows()?.enabled)}
            onChange={(e) => {
              const p = getShadows();
              if (p && e.target instanceof HTMLInputElement) p.enabled = e.target.checked;
            }}
          />
        </label>

        <Show when={() => getFloor() !== null}>
          <>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span>{() => `Reflection Opacity: ${(getFloor()?.reflectionOpacity ?? 0).toFixed(2)}`}</span>
              <input type="range" min="0" max="1" step="0.05" value={() => String(getFloor()?.reflectionOpacity ?? 0)} onInput={(e) => { const p = getFloor(); if (p && e.target instanceof HTMLInputElement) p.reflectionOpacity = Number(e.target.value); }} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span>{() => `Max Blur: ${Math.round(getFloor()?.maxBlur ?? 0)} px`}</span>
              <input type="range" min="0" max="48" step="1" value={() => String(getFloor()?.maxBlur ?? 0)} onInput={(e) => { const p = getFloor(); if (p && e.target instanceof HTMLInputElement) p.maxBlur = Number(e.target.value); }} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span>{() => `Fade Distance: ${(getFloor()?.fadeDistance ?? 0).toFixed(2)}`}</span>
              <input type="range" min="0.3" max="8" step="0.1" value={() => String(getFloor()?.fadeDistance ?? 0.3)} onInput={(e) => { const p = getFloor(); if (p && e.target instanceof HTMLInputElement) p.fadeDistance = Number(e.target.value); }} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span>{() => `Shadow Dim Refl: ${(getFloor()?.shadowDimRefl ?? 0).toFixed(2)}`}</span>
              <input type="range" min="0" max="1" step="0.05" value={() => String(getFloor()?.shadowDimRefl ?? 0)} onInput={(e) => { const p = getFloor(); if (p && e.target instanceof HTMLInputElement) p.shadowDimRefl = Number(e.target.value); }} />
            </label>
          </>
        </Show>

        <Show when={() => getShadows() !== null}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <span>{() => `Shadow Opacity: ${(getShadows()?.opacity ?? 0).toFixed(2)}`}</span>
            <input type="range" min="0" max="1" step="0.05" value={() => String(getShadows()?.opacity ?? 0)} onInput={(e) => { const p = getShadows(); if (p && e.target instanceof HTMLInputElement) p.opacity = Number(e.target.value); }} />
          </label>
        </Show>
      </div>
    </div>
  );
};
