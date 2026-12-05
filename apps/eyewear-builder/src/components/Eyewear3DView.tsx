import React, { useEffect, useRef } from 'react';
import { observer } from 'mobx-react-lite';
import * as THREE from 'three';
import { ThreeViewer, OrbitControlsPlugin, EnvironmentPlugin, GridHelperPlugin, viewerStore } from '@trikomi/core';
import { eyewearStore } from '../store/EyewearStore';
import { EyewearBuilder } from '../builder/EyewearBuilder';

const eyewearBuilder = new EyewearBuilder();

export const Eyewear3DView: React.FC = observer(() => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<ThreeViewer | null>(null);
  const eyewearGroupRef = useRef<THREE.Group | null>(null);

  // Track all store values so MobX observer triggers re-render on change
  const {
    lensWidth,
    lensHeight,
    bridgeWidth,
    rimThickness,
    templeLength,
    cornerRadius,
    frameColor,
    lensTint,
    lensOpacity,
    frameCrop,
    pointsVersion
  } = eyewearStore;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const viewer = new ThreeViewer(container, viewerStore);
    viewerRef.current = viewer;
    if (viewer.renderer) {
      viewer.renderer.localClippingEnabled = true;
    }

    viewer.addPlugin(new OrbitControlsPlugin());
    viewer.addPlugin(new EnvironmentPlugin());
    viewer.addPlugin(new GridHelperPlugin());

    viewer.scene.background = new THREE.Color('#0d131f');
    viewer.camera.position.set(0.9, 0.45, 1.5);

    const ambient = new THREE.AmbientLight(0xffffff, 0.8);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.6);
    keyLight.position.set(2, 3, 2);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.9);
    rimLight.position.set(-2, 1, -2);
    viewer.scene.add(ambient, keyLight, rimLight);

    return () => {
      viewer.dispose();
      viewerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;

    if (eyewearGroupRef.current) {
      viewer.scene.remove(eyewearGroupRef.current);
      eyewearGroupRef.current.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
    }

    const nextGroup = eyewearBuilder.build(eyewearStore);
    eyewearGroupRef.current = nextGroup;
    viewer.scene.add(nextGroup);
  }, [lensWidth, lensHeight, bridgeWidth, rimThickness, templeLength, cornerRadius, frameColor, lensTint, lensOpacity, frameCrop, pointsVersion]);

  return (
    <div className="pane pane-right">
      <div className="pane-label">3D Procedural Eyewear View (@trikomi/core)</div>
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
    </div>
  );
});
