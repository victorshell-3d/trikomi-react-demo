import { createState } from '@trikomi/core/ui';
import { useLocalImage } from '../hooks/useLocalImage';

const FloorPlanMap = ({ tourId, settings, scenes, currentSceneId, onSceneSelect }) => {
  const state = createState({
    isMinimized: false,
    hoveredSceneId: null,
  });

  const floorPlan = settings?.floorPlan;
  const getLocalImageUrl = useLocalImage(tourId, floorPlan?.image);

  if (!floorPlan?.enabled || !floorPlan?.image) return null;

  return (
    <>
      {() => {
        if (state.isMinimized) {
          return (
            <div className="floorplan-toggle-btn" onClick={() => { state.isMinimized = false; }} title="Show Floor Plan">
              <span>🗺️</span>
            </div>
          );
        }

        const localImageUrl = getLocalImageUrl();
        const activeId = typeof currentSceneId === 'function' ? currentSceneId() : currentSceneId;

        return (
          <div className="floorplan-minimap">
            <div className="floorplan-minimap-head">
              <span>Floor Plan</span>
              <button onClick={() => { state.isMinimized = true; }} className="modal-close-btn" style={{ fontSize: '0.8rem', padding: '2px' }} title="Minimize">
                ▼
              </button>
            </div>
            <div className="floorplan-minimap-body">
              {localImageUrl ? (
                <img src={localImageUrl} alt="Floor Plan" />
              ) : (
                <div style={{ padding: '24px 0', textAlign: 'center', fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>Loading map…</div>
              )}

              {localImageUrl && (scenes || []).map((scene) => {
                if (!scene.floorPlanPosition) return null;
                const isActive = scene.id === activeId;
                return (
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!isActive && onSceneSelect) onSceneSelect(scene);
                    }}
                    onMouseEnter={() => { state.hoveredSceneId = scene.id; }}
                    onMouseLeave={() => { state.hoveredSceneId = null; }}
                    className={`map-dot${isActive ? ' active' : ''}`}
                    style={{ left: `${scene.floorPlanPosition.x}%`, top: `${scene.floorPlanPosition.y}%` }}
                    title={scene.name}
                  >
                    {() => state.hoveredSceneId === scene.id && (
                      <div className="tooltip" style={{ bottom: '100%', left: '50%', marginBottom: '6px' }}>
                        {scene.name}
                        <div className="tooltip-arrow"></div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      }}
    </>
  );
};

export default FloorPlanMap;
