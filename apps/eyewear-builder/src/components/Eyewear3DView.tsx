import React, { useEffect, useRef } from 'react';
import { observer } from 'mobx-react-lite';
import * as THREE from 'three';
import { ThreeViewer, OrbitControlsPlugin, GridHelperPlugin, viewerStore } from '@trikomi/core';
import { eyewearStore, EyewearBuilder } from '@trikomi/core/eyewear';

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
    frameMaterialId,
    templeMaterialId,
    lensMaterialId,
    frameCrop,
    wireframe,
    frameMode,
    activeTempleId,
    showNosePads,
    showEndpieceLugs,
    gradientLens,
    presetRimCenterX,
    templeJoint,
    upperBridgePoints,
    pointsVersion
  } = eyewearStore;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const viewer = new ThreeViewer(container, viewerStore);
    viewerRef.current = viewer;
    if (viewer.renderer && 'localClippingEnabled' in viewer.renderer) {
      (viewer.renderer as { localClippingEnabled: boolean }).localClippingEnabled = true;
    }

    viewer.addPlugin(new OrbitControlsPlugin());
    viewer.addPlugin(new GridHelperPlugin());

    viewer.scene.background = new THREE.Color('#0369a1');
    viewer.camera.position.set(0.9, 0.45, 1.5);

    const ambient = new THREE.AmbientLight(0xffffff, 0.75);
    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 0.9);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
    keyLight.position.set(2, 3, 2.5);
    const fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.9);
    fillLight.position.set(-2.5, 1.5, 2);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.0);
    rimLight.position.set(-2, 1, -2);
    viewer.scene.add(ambient, hemi, keyLight, fillLight, rimLight);

    let disposed = false;
    let envTexture: THREE.Texture | null = null;
    const texLoader = new THREE.TextureLoader();
    texLoader.load(
      '/environments/afc401b1-755d-4c92-a16c-29fc8a318432.webp',
      (texture) => {
        if (disposed) {
          texture.dispose();
          return;
        }
        texture.mapping = THREE.EquirectangularReflectionMapping;
        texture.colorSpace = THREE.SRGBColorSpace;
        envTexture = texture;
        viewer.scene.environment = texture;
        // viewer.scene.background = texture;
        viewer.scene.environmentIntensity = 0.9;
      },
      undefined,
      (err) => {
        console.warn('Could not load /environments/afc401b1-755d-4c92-a16c-29fc8a318432.webp:', err);
      }
    );

    return () => {
      disposed = true;
      if (envTexture) {
        viewer.scene.environment = null;
        viewer.scene.background = null;
        envTexture.dispose();
      }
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
            obj.material.forEach((m) => {
              if (!m.userData?.isCached) m.dispose();
            });
          } else if (!obj.material.userData?.isCached) {
            obj.material.dispose();
          }
        }
      });
    }

    const nextGroup = eyewearBuilder.build(eyewearStore);
    eyewearGroupRef.current = nextGroup;
    viewer.scene.add(nextGroup);
  }, [lensWidth, lensHeight, bridgeWidth, rimThickness, templeLength, cornerRadius, frameCrop, frameMode, activeTempleId, showNosePads, showEndpieceLugs, presetRimCenterX, templeJoint, upperBridgePoints, pointsVersion]);

  useEffect(() => {
    if (!eyewearGroupRef.current) return;
    eyewearBuilder.updateMaterials(eyewearGroupRef.current, eyewearStore);
  }, [frameColor, lensTint, lensOpacity, frameMaterialId, templeMaterialId, lensMaterialId, gradientLens, wireframe]);

  return (
    <div className="pane pane-right">
      <div className="pane-label">3D Procedural Eyewear View (@trikomi/core)</div>
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
    </div>
  );
});
