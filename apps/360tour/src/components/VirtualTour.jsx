import { createState, onMount, onCleanup, watch } from '@trikomi/core/ui';
import DOMPurify from 'dompurify';
import { getImageObjectURL } from '@trikomi/core/tour';
import virtualTourStore from '../store/VirtualTourStore';
import { router } from '../router';
import { viewerStore } from '../viewerStore';
import { getViewerPlugins } from '../hooks/useViewerPlugins';
import MediaModal from './MediaModal';
import FloorPlanMap from './FloorPlanMap';
import { useLocalImage } from '../hooks/useLocalImage';

const VirtualTour = ({ customConfigMode, tourId: propTourId }) => {
  let containerEl = null;
  let globalAudioEl = null;

  const state = createState({
    tooltip: { show: false, x: 0, y: 0, text: '' },
    mediaModal: { show: false, content: null, sourceBounds: null },
    engineReady: false,
    tourStarted: false,
  });

  const getTourId = () => {
    if (window.__STANDALONE__) return 'standalone';
    if (propTourId) return propTourId;
    const match = router.match('/tour/:tourId');
    return match?.tourId || 1;
  };

  const getGlobalAudioLocalUrl = useLocalImage(
    getTourId,
    () => virtualTourStore.tourData?.settings?.global_audio_url || ''
  );

  onMount(() => {
    if (!customConfigMode) {
      virtualTourStore.loadTourFromApi(getTourId());
    }
    if (!containerEl) return;

    let disposed = false;
    let activeViewer = null;

    Promise.all([import('@trikomi/core'), import('@trikomi/core/tour')]).then(
      ([{ ThreeViewer, MotionBlurPlugin }, { VirtualTourPlugin }]) => {
        if (disposed || !containerEl) return;

        const instance = new ThreeViewer(containerEl, viewerStore, {
          assetBaseUrl: window.__STANDALONE__ ? './images/' : '/packages/core/dist/assets/',
        });
        activeViewer = instance;

        const vtPlugin = new VirtualTourPlugin();
        const mbPlugin = new MotionBlurPlugin();

        instance.addPlugin(vtPlugin);
        instance.addPlugin(mbPlugin);

        vtPlugin.onHotspotClick = (targetSceneId, direction, targetYaw) => {
          if (!virtualTourStore.tourData) return;
          state.tooltip = { ...state.tooltip, show: false };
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
            state.tooltip = {
              show: true,
              x: screenPos.x,
              y: screenPos.y - 50,
              text: hotspotData.label || 'Go to scene',
            };
          } else {
            state.tooltip = { ...state.tooltip, show: false };
          }
        };

        vtPlugin.onShapeClick = (shapeData, sourceBounds) => {
          if (shapeData.actionType === 'show_image' && shapeData.media) {
            state.mediaModal = {
              show: true,
              content: { type: 'image', url: shapeData.media.url, title: shapeData.media.title || shapeData.name, description: shapeData.media.description },
              sourceBounds,
            };
          } else if (shapeData.actionType === 'open_url' && shapeData.url) {
            state.mediaModal = {
              show: true,
              content: { type: 'url', url: shapeData.url, title: shapeData.name, description: shapeData.description },
              sourceBounds,
            };
          } else if (shapeData.actionType === 'show_info' && shapeData.infoContent) {
            state.mediaModal = {
              show: true,
              content: { type: 'info', content: shapeData.infoContent, title: shapeData.name },
              sourceBounds,
            };
          } else if (shapeData.media) {
            state.mediaModal = {
              show: true,
              content: { type: 'image', url: shapeData.media.url, title: shapeData.media.title || shapeData.name, description: shapeData.media.description },
              sourceBounds,
            };
          }
        };

        viewerStore.viewer = instance;
        instance.updatePostProcessing();
        state.engineReady = true;
      }
    );

    onCleanup(() => {
      disposed = true;
      if (activeViewer) {
        activeViewer.dispose();
        activeViewer = null;
      }
      if (viewerStore.viewer) {
        viewerStore.viewer = null;
      }
    });
  });

  watch(
    () => [state.engineReady, virtualTourStore.tourData, virtualTourStore.currentSceneId],
    ([ready, tourData, sceneId]) => {
      const { viewer, virtualTourPlugin } = getViewerPlugins();
      if (!ready || !tourData || !sceneId || !viewer || !virtualTourPlugin) return;
      const currentScene = virtualTourStore.currentScene;
      if (!currentScene) return;
      virtualTourPlugin.loadScene(currentScene, tourData, getImageObjectURL);
    },
    { immediate: true }
  );

  watch(
    () => [state.engineReady, virtualTourStore.tourData?.settings?.welcome_screen?.enabled],
    ([ready, welcomeEnabled]) => {
      if (ready && virtualTourStore.tourData?.settings && !welcomeEnabled) {
        state.tourStarted = true;
      }
    },
    { immediate: true }
  );

  const toggleMute = () => {
    const { virtualTourPlugin } = getViewerPlugins();
    if (!virtualTourPlugin) return;
    const newMuted = !virtualTourPlugin.isMuted;
    if (!newMuted && virtualTourPlugin.getAudioListener()?.context.state === 'suspended') {
      virtualTourPlugin.getAudioListener().context.resume();
    }
    virtualTourPlugin.isMuted = newMuted;
    if (globalAudioEl) {
      globalAudioEl.muted = newMuted;
      if (!newMuted) globalAudioEl.play().catch(() => {});
    }
  };

  const handleStartTour = () => {
    state.tourStarted = true;
    const { virtualTourPlugin } = getViewerPlugins();
    const isMuted = virtualTourPlugin?.isMuted ?? true;
    if (!isMuted) {
      if (virtualTourPlugin?.getAudioListener()?.context.state === 'suspended') {
        virtualTourPlugin.getAudioListener().context.resume();
      }
      if (globalAudioEl) globalAudioEl.play().catch(() => {});
    }
  };

  return (
    <>
      {() => (virtualTourStore.loading || !state.engineReady) && (
        <div style={{
          position: 'absolute', top: '0', left: '0', zIndex: 9999,
          width: '100%', height: '100vh',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: '#1a1a1a', color: 'white',
        }}>
          Loading tour...
        </div>
      )}

      {() => {
        const audioUrl = getGlobalAudioLocalUrl();
        if (!audioUrl) return null;
        return (
          <audio
            ref={(el) => { globalAudioEl = el; }}
            src={audioUrl}
            loop
            muted={() => getViewerPlugins().virtualTourPlugin?.isMuted ?? true}
          />
        );
      }}

      {() => !state.tourStarted && virtualTourStore.tourData?.settings?.welcome_screen?.enabled && (
        <div className="welcome-screen" style={{
          position: 'absolute', top: '0', left: '0', width: '100%', height: '100vh',
          zIndex: 9000, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          background: 'rgba(0,0,0,0.8)', color: '#fff', textAlign: 'center',
        }}>
          <div style={{ padding: '40px' }}>
            {virtualTourStore.tourData.settings.welcome_screen.html && (
              <div innerHTML={DOMPurify.sanitize(virtualTourStore.tourData.settings.welcome_screen.html)} />
            )}
            <button className="btn btn-primary" style={{ fontSize: '1.2rem', padding: '12px 32px', marginTop: '24px' }} onClick={handleStartTour}>
              Start Tour
            </button>
          </div>
        </div>
      )}

      <div
        ref={(el) => { containerEl = el; }}
        style={() => ({
          width: '100%', height: '100vh', position: 'absolute', top: '0', left: '0',
          overflow: 'hidden', opacity: state.tourStarted ? 1 : 0, transition: 'opacity 0.5s ease',
        })}
      >
        {() => virtualTourStore.currentScene && (
          <div className="viewer-scene-badge">
            <strong>{() => virtualTourStore.currentScene?.name}</strong>
            <small>{() => virtualTourStore.debugInfo}</small>
          </div>
        )}

        <button onClick={toggleMute} className="viewer-mute-btn">
          {() => ((getViewerPlugins().virtualTourPlugin?.isMuted ?? true) ? '🔇' : '🔊')}
        </button>

        {() => state.tooltip.show && (
          <div className="tooltip" style={() => ({ left: `${state.tooltip.x}px`, top: `${state.tooltip.y}px` })}>
            {() => state.tooltip.text}
            <div className="tooltip-arrow" />
          </div>
        )}

        <MediaModal
          isOpen={() => state.mediaModal.show}
          onClose={() => { state.mediaModal = { show: false, content: null, sourceBounds: null }; }}
          content={() => state.mediaModal.content}
          sourceBounds={() => state.mediaModal.sourceBounds}
          tourId={getTourId()}
        />

        {() => virtualTourStore.tourData && virtualTourStore.tourData.settings && (
          <FloorPlanMap
            tourId={virtualTourStore.tourData.id}
            settings={virtualTourStore.tourData.settings}
            scenes={virtualTourStore.tourData.scenes || []}
            currentSceneId={() => virtualTourStore.currentSceneId}
            onSceneSelect={(targetScene) => {
              const { virtualTourPlugin } = getViewerPlugins();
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
};

export default VirtualTour;
