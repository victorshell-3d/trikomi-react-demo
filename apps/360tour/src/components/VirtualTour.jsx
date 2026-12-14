import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { observer } from 'mobx-react-lite';
import virtualTourStore from '../store/VirtualTourStore';
import { getImageObjectURL } from '@trikomi/core/tour';
import { useViewerPlugins } from '../hooks/useViewerPlugins';
import MediaModal from './MediaModal';
import FloorPlanMap from './FloorPlanMap';
import { useLocalImage } from '../hooks/useLocalImage';
import DOMPurify from 'dompurify';

const VirtualTour = observer(({ customConfigMode }) => {
  const { viewerStore, viewer, virtualTourPlugin } = useViewerPlugins();
  const containerRef = useRef(null);

  const isMuted = virtualTourPlugin?.isMuted ?? true;
  const [tooltip, setTooltip] = useState({ show: false, x: 0, y: 0, text: '' });
  const [mediaModal, setMediaModal] = useState({ show: false, content: null });
  const [engineReady, setEngineReady] = useState(false);
  const [tourStarted, setTourStarted] = useState(false);
  const globalAudioRef = useRef(null);

  // Load tour on mount from API
  const { tourId: paramTourId } = useParams();
  const tourId = window.__STANDALONE__ ? 'standalone' : paramTourId;
  const globalAudioLocalUrl = useLocalImage(tourId, virtualTourStore.tourData?.settings?.global_audio_url);

  useEffect(() => {
    if (customConfigMode) return; // Skip API load if config was passed directly
    const tourToLoad = tourId || 1;
    virtualTourStore.loadTourFromApi(tourToLoad);
  }, [tourId, customConfigMode]);

  // Engine Initialization
  useEffect(() => {
    if (!containerRef.current) return;

    let disposed = false;
    let activeViewer = null;
    Promise.all([import('@trikomi/core'), import('@trikomi/core/tour')]).then(
      ([{ ThreeViewer, MotionBlurPlugin }, { VirtualTourPlugin }]) => {
        if (disposed || !containerRef.current) return;

        const instance = new ThreeViewer(containerRef.current, viewerStore, {
          assetBaseUrl: window.__STANDALONE__ ? './images/' : '/packages/core/dist/assets/'
        });
        activeViewer = instance;

        const vtPlugin = new VirtualTourPlugin();
        const mbPlugin = new MotionBlurPlugin();

        instance.addPlugin(vtPlugin);
        instance.addPlugin(mbPlugin);

        vtPlugin.onHotspotClick = (targetSceneId, direction, targetYaw) => {
          if (!virtualTourStore.tourData) return;
          setTooltip(prev => ({ ...prev, show: false }));
          vtPlugin.transitionToScene(
            targetSceneId,
            virtualTourStore.tourData,
            direction,
            targetYaw,
            (sceneId) => virtualTourStore.setCurrentScene(sceneId),
            getImageObjectURL
          );
        };

        vtPlugin.onHotspotHover = (hotspotData, screenPos) => {
          if (hotspotData && screenPos) {
            setTooltip({
              show: true,
              x: screenPos.x,
              y: screenPos.y - 50,
              text: hotspotData.label || 'Go to scene'
            });
          } else {
            setTooltip(prev => ({ ...prev, show: false }));
          }
        };

        vtPlugin.onShapeClick = (shapeData, sourceBounds) => {
          if (shapeData.actionType === 'show_image' && shapeData.media) {
            setMediaModal({
              show: true,
              content: { type: 'image', url: shapeData.media.url, title: shapeData.media.title || shapeData.name, description: shapeData.media.description },
              sourceBounds
            });
          } else if (shapeData.actionType === 'open_url' && shapeData.url) {
            setMediaModal({
              show: true,
              content: { type: 'url', url: shapeData.url, title: shapeData.name, description: shapeData.description },
              sourceBounds
            });
          } else if (shapeData.actionType === 'show_info' && shapeData.infoContent) {
            setMediaModal({
              show: true,
              content: { type: 'info', content: shapeData.infoContent, title: shapeData.name },
              sourceBounds
            });
          } else if (shapeData.media) {
            setMediaModal({
              show: true,
              content: { type: 'image', url: shapeData.media.url, title: shapeData.media.title || shapeData.name, description: shapeData.media.description },
              sourceBounds
            });
          }
        };

        viewerStore.viewer = instance;

        // Update post processing to inject motion blur node and WASM security nodes
        instance.updatePostProcessing();
        setEngineReady(true);
      }
    );

    return () => {
      disposed = true;
      if (activeViewer) {
        activeViewer.dispose();
        activeViewer = null;
      }
      if (viewerStore.viewer) {
        viewerStore.viewer = null;
      }
    };
  }, [viewerStore]);

  // Load initial scene when data & engine are ready
  useEffect(() => {
    if (!engineReady || !virtualTourStore.tourData || !virtualTourStore.currentSceneId || !viewer || !virtualTourPlugin) return;

    const currentScene = virtualTourStore.currentScene;
    if (!currentScene) return;

    virtualTourPlugin.loadScene(currentScene, virtualTourStore.tourData, getImageObjectURL);
  }, [engineReady, viewer, virtualTourPlugin, virtualTourStore.tourData]);

  useEffect(() => {
    if (engineReady && virtualTourStore.tourData?.settings) {
      if (!virtualTourStore.tourData.settings.welcome_screen?.enabled) {
        setTourStarted(true);
      }
    }
  }, [engineReady, virtualTourStore.tourData]);

  const toggleMute = () => {
    if (!virtualTourPlugin) return;

    const newMuted = !virtualTourPlugin.isMuted;
    if (!newMuted && virtualTourPlugin.getAudioListener()?.context.state === 'suspended') {
      virtualTourPlugin.getAudioListener().context.resume();
    }

    virtualTourPlugin.isMuted = newMuted;
    
    if (globalAudioRef.current) {
      globalAudioRef.current.muted = newMuted;
      if (!newMuted) {
        globalAudioRef.current.play().catch(() => {});
      }
    }
  };

  const handleStartTour = () => {
    setTourStarted(true);
    if (!isMuted) {
      // Audio context might need to resume on user interaction
      if (virtualTourPlugin?.getAudioListener()?.context.state === 'suspended') {
        virtualTourPlugin.getAudioListener().context.resume();
      }
      if (globalAudioRef.current) {
        globalAudioRef.current.play().catch(() => {});
      }
    }
  };

  return (
    <>
      {(virtualTourStore.loading || !engineReady) && (
        <div style={{
          position: 'absolute', top: 0, left: 0, zIndex: 9999,
          width: '100%', height: '100vh',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: '#1a1a1a', color: 'white'
        }}>
          Loading tour...
        </div>
      )}

      {globalAudioLocalUrl && (
        <audio 
          ref={globalAudioRef} 
          src={globalAudioLocalUrl} 
          loop 
          muted={isMuted} 
        />
      )}

      {!tourStarted && virtualTourStore.tourData?.settings?.welcome_screen?.enabled && (
        <div className="welcome-screen" style={{
          position: 'absolute', top: 0, left: 0, width: '100%', height: '100vh',
          zIndex: 9000, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          background: 'rgba(0,0,0,0.8)',
          color: '#fff',
          textAlign: 'center'
        }}>
          <div style={{ padding: '40px' }}>
            {virtualTourStore.tourData.settings.welcome_screen.html && (
              <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(virtualTourStore.tourData.settings.welcome_screen.html) }} />
            )}
            <button className="btn btn-primary" style={{ fontSize: '1.2rem', padding: '12px 32px', marginTop: 24 }} onClick={handleStartTour}>
              Start Tour
            </button>
          </div>
        </div>
      )}

      <div ref={containerRef} style={{ width: '100%', height: '100vh', position: 'absolute', top: 0, left: 0, overflow: 'hidden', opacity: tourStarted ? 1 : 0, transition: 'opacity 0.5s ease' }}>
        {virtualTourStore.currentScene && (
          <div className="viewer-scene-badge">
            <strong>{virtualTourStore.currentScene.name}</strong>
            <small>{virtualTourStore.debugInfo}</small>
          </div>
        )}

        <button onClick={toggleMute} className="viewer-mute-btn">
          {isMuted ? '🔇' : '🔊'}
        </button>

        {tooltip.show && (
          <div className="tooltip" style={{ left: tooltip.x, top: tooltip.y }}>
            {tooltip.text}
            <div className="tooltip-arrow" />
          </div>
        )}

        {mediaModal.show && mediaModal.content && (
          <MediaModal
            isOpen={mediaModal.show}
            onClose={() => setMediaModal({ show: false, content: null })}
            content={mediaModal.content}
            sourceBounds={mediaModal.sourceBounds}
          />
        )}

        {virtualTourStore.tourData && virtualTourStore.tourData.settings && (
          <FloorPlanMap 
            tourId={virtualTourStore.tourData.id}
            settings={virtualTourStore.tourData.settings}
            scenes={virtualTourStore.tourData.scenes || []}
            currentSceneId={virtualTourStore.currentSceneId}
            onSceneSelect={(targetScene) => {
              if (!virtualTourStore.tourData || !virtualTourPlugin) return;
              virtualTourPlugin.transitionToScene(
                targetScene.id,
                virtualTourStore.tourData,
                null,
                undefined,
                (sceneId) => virtualTourStore.setCurrentScene(sceneId),
                getImageObjectURL
              );
            }}
          />
        )}
      </div>
    </>
  );
});

export default VirtualTour;
