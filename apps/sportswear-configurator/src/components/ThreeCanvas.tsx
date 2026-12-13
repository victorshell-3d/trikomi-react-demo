import React, { useEffect, useRef, useState } from 'react';
import { observer } from 'mobx-react-lite';
import {
  ThreeViewer,
  EnvironmentPlugin,
  OrbitControlsPlugin,
  CenterModelPlugin,
  useViewerStore,
} from '@trikomi/core';
import { SportswearPlugin, type SportswearModelDef } from '@trikomi/core/sportswear';

const AVAILABLE_MODELS: SportswearModelDef[] = [
  { name: 'Rugby Jersey', url: `${import.meta.env.BASE_URL}models/RugbyJersey.gltf`, svg: `${import.meta.env.BASE_URL}textures/JSY-85 RL.svg`, mat: 'main' },
  { name: 'Basketball Singlet', url: `${import.meta.env.BASE_URL}models/BasketballSinglet.gltf`, svg: `${import.meta.env.BASE_URL}textures/BAS20_01.svg`, mat: 'main' },
  { name: 'Soccer Jersey', url: `${import.meta.env.BASE_URL}models/SoccerJersey.gltf`, svg: `${import.meta.env.BASE_URL}textures/FTB20_01.svg`, mat: 'main' },
];

export const ThreeCanvas: React.FC = observer(() => {
  const viewerStore = useViewerStore();
  const containerRef = useRef<HTMLDivElement>(null);
  const sportswearRef = useRef<SportswearPlugin | null>(null);
  const [modelIndex, setModelIndex] = useState(0);
  const isInitialRef = useRef(true);

  useEffect(() => {
    if (!containerRef.current) return;

    viewerStore.backgroundColor = 'transparent';

    const viewer = new ThreeViewer(containerRef.current, viewerStore, {
      onAuthorized: () => {
        viewer.addPlugin(new EnvironmentPlugin());
      },
    });

    viewer.addPlugin(new OrbitControlsPlugin());
    viewer.addPlugin(new CenterModelPlugin({ center: true, floor: false, fitCamera: true }));

    const texBase = `${import.meta.env.BASE_URL}textures/`;
    const sportswear = new SportswearPlugin({ textureBasePath: texBase, materialName: 'main' });
    viewer.addPlugin(sportswear);
    sportswearRef.current = sportswear;

    viewer.camera.position.set(0, 1, 3);
    viewer.directionalLight.position.set(2, 5, 3);
    viewer.directionalLight.intensity = 1;

    viewerStore.viewer = viewer;

    const currentModelDef = AVAILABLE_MODELS[0];
    const url = (typeof viewerStore.options?.model === 'string' && viewerStore.options.model) || currentModelDef.url;
    sportswear.loadModel({ ...currentModelDef, url });

    return () => {
      sportswearRef.current = null;
      viewerStore.viewer = null;
      viewer.dispose();
    };
  }, []);

  useEffect(() => {
    if (isInitialRef.current) {
      isInitialRef.current = false;
      return;
    }
    if (!sportswearRef.current) return;
    sportswearRef.current.loadModel(AVAILABLE_MODELS[modelIndex]);
  }, [modelIndex]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />

      {/* Left Carousel Arrow */}
      <button
        className="carousel-arrow left"
        onClick={() => setModelIndex((prev) => (prev > 0 ? prev - 1 : AVAILABLE_MODELS.length - 1))}
        aria-label="Previous Model"
        title={AVAILABLE_MODELS[modelIndex > 0 ? modelIndex - 1 : AVAILABLE_MODELS.length - 1].name}
      >
        <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="15 18 9 12 15 6" />
        </svg>
      </button>

      {/* Right Carousel Arrow */}
      <button
        className="carousel-arrow right"
        onClick={() => setModelIndex((prev) => (prev < AVAILABLE_MODELS.length - 1 ? prev + 1 : 0))}
        aria-label="Next Model"
        title={AVAILABLE_MODELS[modelIndex < AVAILABLE_MODELS.length - 1 ? modelIndex + 1 : 0].name}
      >
        <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="9 18 15 12 9 6" />
        </svg>
      </button>
    </div>
  );
});
