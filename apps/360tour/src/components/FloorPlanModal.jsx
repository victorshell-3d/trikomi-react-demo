import { createState, watch } from '@trikomi/core/ui';
import { useLocalImage } from '../hooks/useLocalImage';
import ImageSelectDialog from './ImageSelectDialog';

const FloorPlanModal = (props) => {
  const readIsOpen = () => (typeof props.isOpen === 'function' ? props.isOpen() : Boolean(props.isOpen));
  const readSettings = () => (typeof props.tourSettings === 'function' ? props.tourSettings() : props.tourSettings);
  const readScenes = () => (typeof props.scenes === 'function' ? props.scenes() : props.scenes) || [];

  const state = createState({
    activeToolSceneId: null,
    galleryOpen: false,
  });

  let imageEl = null;

  watch(
    () => [readIsOpen(), readScenes().length],
    ([open]) => {
      const scenes = readScenes();
      if (open && scenes.length > 0 && !state.activeToolSceneId) {
        state.activeToolSceneId = scenes[0].id;
      }
    },
    { immediate: true }
  );

  const getLocalImageUrl = useLocalImage(
    () => props.tourId,
    () => readSettings()?.floorPlan?.image || ''
  );

  const handleToggle = async () => {
    const tourSettings = readSettings() || {};
    const floorPlan = tourSettings.floorPlan || { enabled: false, image: '' };
    await props.onUpdateSettings({
      ...tourSettings,
      floorPlan: { ...floorPlan, enabled: !floorPlan.enabled },
    });
  };

  const handleImageClick = async (e) => {
    if (!imageEl || !state.activeToolSceneId) return;
    const rect = imageEl.getBoundingClientRect();
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    await props.onUpdateScene(state.activeToolSceneId, { floorPlanPosition: { x: xPct, y: yPct } });
  };

  const handleClearPosition = async (sceneId) => {
    await props.onUpdateScene(sceneId, { floorPlanPosition: null });
  };

  return (
    <>
      {() => {
        if (!readIsOpen()) return null;
        const tourSettings = readSettings() || {};
        const floorPlan = tourSettings.floorPlan || { enabled: false, image: '' };
        const scenes = readScenes();
        const localImageUrl = getLocalImageUrl();

        return (
          <div className="modal-overlay">
            <div className="modal-box modal-full" style={{ height: '90vh' }}>
              <div className="modal-head">
                <span className="modal-head-title">🗺️ Floor Plan Manager</span>
                <div className="flex items-center gap-3">
                  <div className="settings-row" style={{ padding: '0' }}>
                    <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', marginRight: '8px' }}>Enable Minimap</span>
                    <div
                      className={`toggle-switch${floorPlan.enabled ? ' active' : ''}`}
                      onClick={() => void handleToggle()}
                    />
                  </div>
                  <button className="modal-close-btn" onClick={props.onClose}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12" /></svg>
                  </button>
                </div>
              </div>

              <div className="floorplan-editor">
                <div className="floorplan-scene-list">
                  <div className="floorplan-scene-list-header">
                    <button
                      type="button"
                      onClick={() => { state.galleryOpen = true; }}
                      className="btn btn-secondary btn-sm w-full"
                      style={{ marginTop: '4px' }}
                    >
                      Select / Upload Map
                    </button>
                  </div>
                  <div className="floorplan-scene-list-help">
                    1. Select a scene below.<br />
                    2. Click on the map to place it.
                  </div>
                  <div className="floorplan-scene-list-items">
                    {scenes.map((scene, idx) => {
                      const isPlaced = !!scene.floorPlanPosition;
                      return (
                        <div
                          onClick={() => { state.activeToolSceneId = scene.id; }}
                          className={() => `fp-scene-item${state.activeToolSceneId === scene.id ? ' active' : ''}`}
                        >
                          <div className="fp-scene-left">
                            <div className={`fp-dot ${isPlaced ? 'placed' : 'unplaced'}`} title={isPlaced ? 'Placed' : 'Not Placed'} />
                            <span className="fp-scene-name">{`${idx + 1}. ${scene.name}`}</span>
                          </div>
                          {isPlaced && (
                            <button
                              onClick={(e) => { e.stopPropagation(); void handleClearPosition(scene.id); }}
                              className="fp-clear-btn"
                              title="Clear Position"
                            >
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="floorplan-canvas">
                  {!floorPlan.image ? (
                    <div className="floorplan-empty">
                      <div className="floorplan-empty-icon">🗺️</div>
                      <p style={{ marginBottom: '4px' }}>No floor plan image uploaded.</p>
                      <p style={{ fontSize: '0.75rem' }}>Upload an image from the sidebar to begin mapping scenes.</p>
                    </div>
                  ) : !localImageUrl ? (
                    <div style={{ color: 'var(--color-text-muted)' }}>Loading map image…</div>
                  ) : (
                    <div className="floorplan-canvas-image">
                      <img
                        ref={(el) => { imageEl = el; }}
                        src={localImageUrl}
                        alt="Floor Plan"
                        onClick={(e) => void handleImageClick(e)}
                        draggable={false}
                      />
                      {scenes.map((scene, idx) => {
                        if (!scene.floorPlanPosition) return null;
                        return (
                          <div
                            onClick={(e) => { e.stopPropagation(); state.activeToolSceneId = scene.id; }}
                            className={() => `floorplan-marker${scene.id === state.activeToolSceneId ? ' selected' : ''}`}
                            style={{ left: `${scene.floorPlanPosition.x}%`, top: `${scene.floorPlanPosition.y}%` }}
                            title={scene.name}
                          >
                            {idx + 1}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <ImageSelectDialog
              isOpen={() => state.galleryOpen}
              onClose={() => { state.galleryOpen = false; }}
              tourId={props.tourId}
              onImageSelect={async (image) => {
                await props.onUpdateSettings({
                  ...tourSettings,
                  floorPlan: { ...floorPlan, image: image.url },
                });
                state.galleryOpen = false;
              }}
            />
          </div>
        );
      }}
    </>
  );
};

export default FloorPlanModal;
