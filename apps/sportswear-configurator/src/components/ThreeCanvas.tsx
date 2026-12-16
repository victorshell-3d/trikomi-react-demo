import React, { useEffect, useRef } from 'react';
import { observer } from 'mobx-react-lite';
import {
  ThreeViewer,
  EnvironmentPlugin,
  OrbitControlsPlugin,
  CenterModelPlugin,
  useViewerStore,
} from '@trikomi/core';
import { SportswearPlugin } from '@trikomi/core/sportswear';
import { useConfigStore } from '../store/ConfiguratorStore';
import { getPatternById, getWearById } from '../catalog/garmentCatalog';
import { useViewerPlugins } from '../hooks/useViewerPlugins';

export const ThreeCanvas: React.FC = observer(() => {
  const viewerStore = useViewerStore();
  const configStore = useConfigStore();
  const { sportswearPlugin } = useViewerPlugins();
  const containerRef = useRef<HTMLDivElement>(null);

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

    viewer.camera.position.set(0, 1, 3);
    viewer.directionalLight.position.set(2, 5, 3);
    viewer.directionalLight.intensity = 1;

    viewerStore.viewer = viewer;

    const wear = getWearById(configStore.selectedWearId);
    const pattern = getPatternById(wear, configStore.selectedPatternId);
    const url = (typeof viewerStore.options?.model === 'string' && viewerStore.options.model) || wear.url;

    sportswear.loadModel({
      name: wear.name,
      url,
      svg: pattern.svg,
      mat: wear.mat,
    });

    return () => {
      viewerStore.viewer = null;
      viewer.dispose();
    };
  }, []);

  const isLoading = sportswearPlugin?.isLoading ?? false;

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
      {isLoading && (
        <div className="canvas-loading-pill" role="status" aria-live="polite">
          <span className="loading-spinner-dot" />
          <span>Updating Garment…</span>
        </div>
      )}
    </div>
  );
});
