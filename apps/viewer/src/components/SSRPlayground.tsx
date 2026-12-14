import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three/webgpu';
import { reflector, smoothstep, uniform, uv, vec2 } from 'three/tsl';
import { gaussianBlur } from 'three/examples/jsm/tsl/display/GaussianBlurNode.js';
import { observer } from 'mobx-react-lite';
import {
  ThreeViewer,
  OrbitControlsPlugin,
  EnvironmentPlugin,
  ProgressiveShadowPlugin,
  SSRPlugin,
  useViewerStore,
} from '@trikomi/core';
import { useViewerPlugins } from '../hooks/useViewerPlugins';

export const SSRPlayground = observer(() => {
  const viewerStore = useViewerStore();
  const { ssrPlugin, progressiveShadowPlugin } = useViewerPlugins();
  const containerRef = useRef<HTMLDivElement>(null);
  const reflectFloorRef = useRef<THREE.Mesh | null>(null);
  const blurUniformRef = useRef(uniform(0.35));
  const floorOpacityUniformRef = useRef(uniform(0.55));

  const [floorEnabled, setFloorEnabled] = useState(true);
  const [floorBlur, setFloorBlur] = useState(0.35);
  const [floorOpacity, setFloorOpacity] = useState(0.55);

  useEffect(() => {
    if (!containerRef.current) return;

    const assetBaseUrl = import.meta.env.PROD ? '../assets/' : '/assets/';
    const v = new ThreeViewer(containerRef.current, viewerStore, { assetBaseUrl });

    const orbit = new OrbitControlsPlugin();
    const env = new EnvironmentPlugin();
    const shadows = new ProgressiveShadowPlugin();
    const ssr = new SSRPlugin();
    ssr.enabled = true;
    ssr.maxDistance = 15;
    ssr.opacity = 1;
    ssr.thickness = 0.1;

    v.addPlugin(orbit);
    if (orbit.controls) {
      orbit.controls.maxPolarAngle = Math.PI / 2 - 0.02;
    }
    v.addPlugin(env);
    v.addPlugin(shadows);
    v.addPlugin(ssr);

    // Planar reflector() with transparent radial fade (Approach 1)
    const floorGeo = new THREE.PlaneGeometry(30, 30);
    const dist = uv().sub(vec2(0.5, 0.5)).length().mul(2.0);
    const radialFade = smoothstep(1.0, 0.1, dist);
    const reflection = reflector({ resolutionScale: 1.0, samples: 4 });
    reflection.reflector.forceUpdate = true;
    const blurredReflection = gaussianBlur(reflection, blurUniformRef.current, 3);

    const floorMat = new THREE.MeshBasicNodeMaterial();
    floorMat.colorNode = blurredReflection.rgb;
    floorMat.opacityNode = radialFade.mul(floorOpacityUniformRef.current);
    floorMat.transparent = true;
    floorMat.depthWrite = false;

    const reflectFloor = new THREE.Mesh(floorGeo, floorMat);
    reflectFloor.name = 'ReflectFloorTest';
    reflectFloor.rotation.x = -Math.PI / 2;
    reflectFloor.position.y = -0.002;
    reflectFloor.add(reflection.target);
    reflectFloorRef.current = reflectFloor;
    v.scene.add(reflectFloor);

    // Dummy box & sphere sitting on the floor for clear SSR testing
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const boxMat = new THREE.MeshStandardMaterial({
      color: 0xff4422,
      roughness: 0.25,
      metalness: 0.3,
    });
    const dummyBox = new THREE.Mesh(boxGeo, boxMat);
    dummyBox.name = 'DummyBox';
    dummyBox.position.set(0, 0.53, 0);
    dummyBox.castShadow = true;
    dummyBox.userData.uselightmap = true;
    v.scene.add(dummyBox);

    const sphereGeo = new THREE.SphereGeometry(0.45, 32, 32);
    const sphereMat = new THREE.MeshStandardMaterial({
      color: 0x22aaff,
      roughness: 0.15,
      metalness: 0.8,
    });
    const dummySphere = new THREE.Mesh(sphereGeo, sphereMat);
    dummySphere.name = 'DummySphere';
    dummySphere.position.set(1.6, 0.48, 0.3);
    dummySphere.castShadow = true;
    dummySphere.userData.uselightmap = true;
    v.scene.add(dummySphere);

    const dirLight = new THREE.DirectionalLight(0xffffff, 2.5);
    dirLight.position.set(4, 6, 4);
    dirLight.castShadow = true;
    v.scene.add(dirLight);
    v.scene.add(new THREE.AmbientLight(0xffffff, 0.6));

    v.camera.position.set(2.8, 1.8, 3.8);
    v.camera.lookAt(0.4, 0.4, 0);

    viewerStore.viewer = v;
    v.updatePostProcessing();

    return () => {
      reflectFloorRef.current = null;
      v.scene.remove(reflectFloor, dummyBox, dummySphere, dirLight);
      floorGeo.dispose();
      floorMat.dispose();
      boxGeo.dispose();
      boxMat.dispose();
      sphereGeo.dispose();
      sphereMat.dispose();
      viewerStore.viewer = null;
      v.dispose?.();
    };
  }, [viewerStore]);

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', background: '#111827' }}>
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />

      <div
        style={{
          position: 'absolute',
          top: 16,
          left: 16,
          zIndex: 100,
          width: 260,
          padding: 16,
          borderRadius: 12,
          background: 'rgba(15, 23, 42, 0.85)',
          color: '#f8fafc',
          border: '1px solid rgba(255, 255, 255, 0.15)',
          backdropFilter: 'blur(10px)',
          fontFamily: 'system-ui, sans-serif',
          fontSize: 13,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong>SSR Playground</strong>
          <a href="#/" style={{ color: '#38bdf8', textDecoration: 'none', fontSize: 12 }}>
            Main Viewer
          </a>
        </div>

        <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}>
          <span>SSR Enabled</span>
          <input
            type="checkbox"
            checked={ssrPlugin?.enabled ?? false}
            onChange={(e) => {
              if (ssrPlugin) ssrPlugin.enabled = e.target.checked;
            }}
          />
        </label>

        <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}>
          <span>Soft Shadows</span>
          <input
            type="checkbox"
            checked={progressiveShadowPlugin?.enabled ?? false}
            onChange={(e) => {
              if (progressiveShadowPlugin) progressiveShadowPlugin.enabled = e.target.checked;
            }}
          />
        </label>

        <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}>
          <span>Floor Reflection</span>
          <input
            type="checkbox"
            checked={floorEnabled}
            onChange={(e) => {
              const next = e.target.checked;
              setFloorEnabled(next);
              if (reflectFloorRef.current) reflectFloorRef.current.visible = next;
            }}
          />
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span>Floor Blur: {floorBlur.toFixed(2)}</span>
          <input
            type="range"
            min={0}
            max={2}
            step={0.05}
            value={floorBlur}
            onChange={(e) => {
              const val = Number(e.target.value);
              setFloorBlur(val);
              blurUniformRef.current.value = val;
            }}
          />
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span>Floor Opacity: {floorOpacity.toFixed(2)}</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={floorOpacity}
            onChange={(e) => {
              const val = Number(e.target.value);
              setFloorOpacity(val);
              floorOpacityUniformRef.current.value = val;
            }}
          />
        </label>

        {ssrPlugin && (
          <>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span>Max Distance: {ssrPlugin.maxDistance.toFixed(1)}</span>
              <input
                type="range"
                min={1}
                max={30}
                step={0.5}
                value={ssrPlugin.maxDistance}
                onChange={(e) => {
                  ssrPlugin.maxDistance = Number(e.target.value);
                }}
              />
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span>Opacity: {ssrPlugin.opacity.toFixed(2)}</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={ssrPlugin.opacity}
                onChange={(e) => {
                  ssrPlugin.opacity = Number(e.target.value);
                }}
              />
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span>Thickness: {ssrPlugin.thickness.toFixed(2)}</span>
              <input
                type="range"
                min={0.01}
                max={1}
                step={0.01}
                value={ssrPlugin.thickness}
                onChange={(e) => {
                  ssrPlugin.thickness = Number(e.target.value);
                }}
              />
            </label>
          </>
        )}
      </div>
    </div>
  );
});
