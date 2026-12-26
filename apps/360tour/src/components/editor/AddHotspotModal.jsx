import { createState } from '@trikomi/core/ui';
import { useLocalImage } from '../../hooks/useLocalImage';
import MiniSphereViewer from './MiniSphereViewer';
import ImageSelectDialog from '../ImageSelectDialog';

const AddHotspotModal = (props) => {
  const readIsOpen = () => (typeof props.isOpen === 'function' ? props.isOpen() : Boolean(props.isOpen));
  const readScenes = () => (typeof props.scenes === 'function' ? props.scenes() : props.scenes) || [];
  const readYaw = () => (typeof props.yaw === 'function' ? props.yaw() : props.yaw) ?? 0;
  const readPitch = () => (typeof props.pitch === 'function' ? props.pitch() : props.pitch) ?? 0;
  const readCurrentSceneId = () => (typeof props.currentSceneId === 'function' ? props.currentSceneId() : props.currentSceneId);

  const state = createState({
    title: '',
    targetSceneId: '',
    targetYaw: 0,
    type: 'scene',
    iconUrl: null,
    error: '',
    capturedThumbnail: null,
    autoThumbnail: true,
    customThumbnail: null,
    galleryOpen: false,
    galleryTarget: null,
  });

  const getIconUrl = useLocalImage(() => props.tourId, () => state.iconUrl);
  const getTargetPanoramaUrl = useLocalImage(
    () => props.tourId,
    () => {
      if (state.type !== 'scene' || !state.targetSceneId) return '';
      const target = readScenes().find((s) => s.id === state.targetSceneId);
      return target?.panorama || '';
    }
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!state.title.trim()) return;
    if (state.type === 'scene' && !state.targetSceneId) return;

    const availableScenes = readScenes().filter((s) => s.id !== readCurrentSceneId());
    const targetScene = state.type === 'scene' ? availableScenes.find((s) => s.id === state.targetSceneId) : null;

    props.onAdd({
      title: state.title.trim(),
      type: state.type,
      yaw: readYaw(),
      pitch: readPitch(),
      icon_url: state.iconUrl,
      target_scene_id: state.type === 'scene' ? state.targetSceneId : null,
      target_yaw: state.type === 'scene' ? state.targetYaw : undefined,
      auto_thumbnail: state.type === 'scene' ? state.autoThumbnail : undefined,
      thumbnail:
        state.type === 'scene'
          ? state.autoThumbnail
            ? state.capturedThumbnail
            : state.customThumbnail || (targetScene ? targetScene.thumbnail || targetScene.thumbnail_url : null)
          : null,
    });

    state.title = '';
    state.targetSceneId = '';
    state.type = 'scene';
    state.iconUrl = null;
    state.capturedThumbnail = null;
    state.customThumbnail = null;
    state.autoThumbnail = true;
    props.onClose();
  };

  return (
    <>
      {() => {
        if (!readIsOpen()) return null;
        const availableScenes = readScenes().filter((s) => s.id !== readCurrentSceneId());
        const yaw = readYaw();
        const pitch = readPitch();
        const localIconUrl = getIconUrl();

        return (
          <div className="modal-overlay">
            <div className="modal-box modal-sm">
              <div className="modal-head">
                <span className="modal-head-title">Add Hotspot</span>
                <button className="modal-close-btn" onClick={props.onClose}>×</button>
              </div>
              <div className="modal-body">
                {() => state.error && <div className="error-bar">{() => state.error}</div>}
                <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginBottom: '12px' }}>
                  {`Position: ${yaw.toFixed(1)}°, ${pitch.toFixed(1)}°`}
                </p>

                <form onSubmit={handleSubmit}>
                  <div style={{ marginBottom: '12px' }}>
                    <label className="label">Title</label>
                    <input
                      type="text"
                      value={() => state.title}
                      onInput={(e) => { state.title = e.currentTarget.value; }}
                      className="input-field"
                      placeholder="e.g., Go to Kitchen"
                      autoFocus
                    />
                  </div>

                  <div style={{ marginBottom: '12px' }}>
                    <label className="label">Type</label>
                    <select value={() => state.type} onChange={(e) => { state.type = e.currentTarget.value; }} className="input-field">
                      <option value="scene">🔗 Link to Scene</option>
                      <option value="info">ℹ️ Info</option>
                      <option value="url">🌐 URL</option>
                    </select>
                  </div>

                  {() => state.type === 'scene' && (
                    <div style={{ marginBottom: '12px' }}>
                      <label className="label">Target Scene</label>
                      <select value={() => state.targetSceneId} onChange={(e) => { state.targetSceneId = e.currentTarget.value; }} className="input-field" required>
                        <option value="">Select a scene...</option>
                        {availableScenes.map((scene) => (
                          <option value={scene.id}>{scene.name}</option>
                        ))}
                      </select>
                      {availableScenes.length === 0 && (
                        <p style={{ fontSize: '0.65rem', color: 'var(--color-danger)', marginTop: '4px' }}>
                          No other scenes available. Create more scenes first.
                        </p>
                      )}

                      {() => state.targetSceneId && (
                        <div style={{ marginTop: '16px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', marginBottom: '12px', gap: '8px' }}>
                            <input
                              type="checkbox"
                              id="autoThumbnail"
                              checked={() => state.autoThumbnail}
                              onChange={(e) => { state.autoThumbnail = e.currentTarget.checked; }}
                            />
                            <label htmlFor="autoThumbnail" style={{ fontSize: '0.8rem', fontWeight: 500, cursor: 'pointer' }}>
                              Auto Thumbnail (Dynamic from view direction)
                            </label>
                          </div>

                          {() => state.autoThumbnail ? (
                            <>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                                <label className="label" style={{ marginBottom: '0' }}>Target View Direction</label>
                                <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>{() => `${state.targetYaw}°`}</span>
                              </div>
                              <input
                                type="range"
                                min="-180"
                                max="180"
                                value={() => state.targetYaw}
                                onInput={(e) => { state.targetYaw = Number(e.currentTarget.value); }}
                                className="slider"
                                style={{ width: '100%', marginBottom: '12px' }}
                              />
                              {() => {
                                const panoUrl = getTargetPanoramaUrl();
                                return panoUrl ? (
                                  <MiniSphereViewer
                                    imageUrl={panoUrl}
                                    targetYaw={() => state.targetYaw}
                                    onCapture={(url) => { state.capturedThumbnail = url; }}
                                  />
                                ) : null;
                              }}
                            </>
                          ) : (
                            <div style={{ marginBottom: '12px', padding: '12px', background: 'var(--color-bg-sidebar)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }}>
                              <label className="label" style={{ marginBottom: '6px' }}>Custom Thumbnail</label>
                              <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '8px' }}>
                                {() => state.customThumbnail ? (
                                  <img
                                    src={
                                      state.customThumbnail.startsWith('http') ||
                                      state.customThumbnail.startsWith('data:') ||
                                      state.customThumbnail.startsWith('./')
                                        ? state.customThumbnail
                                        : `./images/${state.customThumbnail}`
                                    }
                                    alt="Custom Preview"
                                    style={{ width: '48px', height: '48px', borderRadius: '50%', objectFit: 'cover' }}
                                  />
                                ) : (
                                  <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: '#333', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem' }}>
                                    None
                                  </div>
                                )}
                                <button
                                  type="button"
                                  onClick={() => { state.galleryTarget = 'thumbnail'; state.galleryOpen = true; }}
                                  className="btn btn-secondary btn-sm"
                                >
                                  Select / Upload Thumbnail
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  <div style={{ marginBottom: '12px' }}>
                    <label className="label">Custom Icon (Optional)</label>
                    <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                      {localIconUrl && (
                        <div className="list-thumb" style={{ width: '32px', height: '32px', borderRadius: '50%' }}>
                          <img src={localIconUrl} alt="Icon" />
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => { state.galleryTarget = 'icon'; state.galleryOpen = true; }}
                        className="btn btn-secondary btn-sm"
                      >
                        Select / Upload Icon
                      </button>
                    </div>
                  </div>

                  <div className="flex gap-2" style={{ marginTop: '16px' }}>
                    <button type="button" onClick={props.onClose} className="btn btn-secondary" style={{ flex: 1 }}>Cancel</button>
                    <button
                      type="submit"
                      disabled={() => state.type === 'scene' && (!state.targetSceneId || availableScenes.length === 0)}
                      className="btn btn-primary"
                      style={{ flex: 1 }}
                    >
                      Add
                    </button>
                  </div>
                </form>
              </div>
            </div>

            <ImageSelectDialog
              isOpen={() => state.galleryOpen}
              onClose={() => { state.galleryOpen = false; }}
              tourId={props.tourId}
              onImageSelect={(image) => {
                if (state.galleryTarget === 'icon') state.iconUrl = image.url;
                else if (state.galleryTarget === 'thumbnail') state.customThumbnail = image.url;
                state.galleryOpen = false;
              }}
            />
          </div>
        );
      }}
    </>
  );
};

export default AddHotspotModal;
