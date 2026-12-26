import { createState, watch } from '@trikomi/core/ui';
import { useLocalImage } from '../../hooks/useLocalImage';
import ImageSelectDialog from '../ImageSelectDialog';
import MiniSphereViewer from './MiniSphereViewer';

const AudioPreview = ({ tourId, url }) => {
  const getLocalUrl = useLocalImage(tourId, url);
  return (
    <>
      {() => {
        const localUrl = getLocalUrl();
        if (!localUrl) return <p style={{ fontSize: '0.6rem', color: 'var(--color-text-muted)', fontStyle: 'italic' }}>Loading…</p>;
        return <audio src={localUrl} controls style={{ width: '100%', height: '24px' }} />;
      }}
    </>
  );
};

const HotspotThumbnail = ({ tourId, url, style }) => {
  const getLocalUrl = useLocalImage(tourId, url);
  return (
    <>
      {() => {
        const localUrl = getLocalUrl();
        if (!localUrl) return <span style={{ fontSize: '0.85rem' }}>🌐</span>;
        if (url.endsWith('.mp4') || url.endsWith('.webm')) {
          return <video src={localUrl} muted loop autoPlay playsInline style={style} />;
        }
        if (url.endsWith('.mp3') || url.endsWith('.wav')) {
          return <audio src={localUrl} controls style={{ width: '100%' }} />;
        }
        return <img src={localUrl} alt="Thumbnail" style={style} />;
      }}
    </>
  );
};

const HotspotDirectionEditor = ({ tourId, hotspot, scenes, onUpdate }) => {
  const state = createState({
    localYaw: hotspot.target_yaw || 0,
    capturedThumbnail: null,
  });

  const targetScene = (scenes || []).find((s) => s.id === hotspot.target_scene_id);
  const getLocalTargetPanoramaUrl = useLocalImage(tourId, targetScene?.panorama || '');

  watch(
    () => [hotspot.id, hotspot.target_yaw],
    () => {
      state.localYaw = hotspot.target_yaw || 0;
      state.capturedThumbnail = null;
    }
  );

  watch(
    () => [state.localYaw, state.capturedThumbnail],
    () => {
      const yawChanged = state.localYaw !== (hotspot.target_yaw || 0);
      const thumbChanged = hotspot.auto_thumbnail !== false && state.capturedThumbnail && state.capturedThumbnail !== hotspot.thumbnail;
      if (!yawChanged && !thumbChanged) return;
      const timer = setTimeout(() => {
        const updates = {};
        if (yawChanged) updates.target_yaw = state.localYaw;
        if (thumbChanged) updates.thumbnail = state.capturedThumbnail;
        onUpdate(hotspot.id, updates);
      }, 500);
      return () => clearTimeout(timer);
    }
  );

  if (!targetScene) return null;

  return (
    <div className="detail-panel" style={{ marginTop: '8px' }}>
      <div className="detail-title">Target View Direction</div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
        <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>{() => `${state.localYaw}°`}</span>
      </div>
      <input
        type="range"
        min="-180"
        max="180"
        value={() => state.localYaw}
        onInput={(e) => { state.localYaw = Number(e.currentTarget.value); }}
        className="slider"
        style={{ width: '100%', marginBottom: '12px' }}
      />
      {() => {
        const panoUrl = getLocalTargetPanoramaUrl();
        return panoUrl ? (
          <MiniSphereViewer
            imageUrl={panoUrl}
            targetYaw={() => state.localYaw}
            onCapture={(url) => { state.capturedThumbnail = url; }}
          />
        ) : null;
      }}
    </div>
  );
};

const EditorSidebar = (props) => {
  if (!props.activeScene) return null;

  const state = createState({
    shapeActionType: 'none',
    shapeUrl: '',
    shapeInfoContent: '',
    selectedHotspot: null,
    generatingThumbnail: false,
    galleryOpen: false,
  });

  const {
    activeTab,
    onTabChange,
    activeScene,
    scenes,
    hotspotCreationMode,
    shapeCreationMode,
    audioPointCreationMode,
    onStartHotspotCreation,
    onStartShapeCreation,
    onStartAudioPointCreation,
    onDeleteHotspot,
    onUpdateHotspot,
    onDeleteShape,
    onDeleteAudioPoint,
    onUpdateAudioPoint,
    tourId,
    selectedShape,
    onSelectShape,
    onUpdateShape,
    selectedAudioPoint,
    onSelectAudioPoint,
    onOpenImageDialog,
    onOpenSettings,
  } = props;

  return (
    <div className="editor-right-sidebar">
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '8px' }}>
        <button onClick={onOpenSettings} className="btn btn-secondary btn-sm" title="Tour Settings">⚙️ Tour Settings</button>
      </div>

      <div className="tab-bar">
        <button onClick={() => onTabChange('hotspots')} className={`tab-btn${activeTab === 'hotspots' ? ' active' : ''}`}>📍 Hotspots</button>
        <button onClick={() => onTabChange('shapes')} className={`tab-btn${activeTab === 'shapes' ? ' active' : ''}`}>✏️ Shapes</button>
        <button onClick={() => onTabChange('audio')} className={`tab-btn${activeTab === 'audio' ? ' active' : ''}`}>🔊 Audio</button>
      </div>

      {activeTab === 'hotspots' && (
        <div style={{ flex: 1, overflowY: 'auto' }}>
          <div className="flex items-center justify-between" style={{ marginBottom: '8px' }}>
            <span style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>{`${activeScene.hotspots?.length || 0} hotspots`}</span>
            <button
              onClick={onStartHotspotCreation}
              disabled={hotspotCreationMode}
              className="btn btn-primary btn-xs"
              style={hotspotCreationMode ? { opacity: 0.5 } : {}}
            >
              {hotspotCreationMode ? 'Click on image…' : '+ Add'}
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {(activeScene.hotspots || []).map((hotspot, index) => (
              <div
                className={() => `list-item${state.selectedHotspot?.id === hotspot.id ? ' active' : ''}`}
                onClick={() => { state.selectedHotspot = hotspot; }}
              >
                <div className="list-text">
                  <div className="list-name">{hotspot.title || `Hotspot ${index + 1}`}</div>
                  <div className="list-sub">
                    {`${parseFloat(hotspot.yaw || 0).toFixed(1)}°, ${parseFloat(hotspot.pitch || 0).toFixed(1)}°`}
                    {hotspot.targetScene && <span style={{ color: 'var(--color-accent)', marginLeft: '4px' }}>{`→ ${hotspot.targetScene.name}`}</span>}
                    {(hotspot.thumbnail || hotspot.targetScene?.thumbnail || hotspot.targetScene?.panorama) && <span style={{ color: 'var(--color-success)', marginLeft: '4px' }}>🖼️</span>}
                  </div>
                </div>
                <button onClick={(e) => { e.stopPropagation(); onDeleteHotspot(hotspot.id); }} className="list-delete" title="Delete hotspot">×</button>
              </div>
            ))}
            {(activeScene.hotspots || []).length === 0 && (
              <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', textAlign: 'center', padding: '16px 0' }}>
                {hotspotCreationMode ? 'Click on the image to place hotspot' : 'No hotspots yet'}
              </p>
            )}
          </div>

          {() => {
            const selectedHotspot = state.selectedHotspot;
            if (!selectedHotspot) return null;
            return (
              <>
                <div className="detail-panel">
                  <div className="detail-title">Hotspot Thumbnail</div>
                  <div style={{ display: 'flex', alignItems: 'center', marginBottom: '12px', gap: '8px' }}>
                    <input
                      type="checkbox"
                      id="editAutoThumbnail"
                      checked={selectedHotspot.auto_thumbnail !== false}
                      onChange={async (e) => {
                        const updated = await onUpdateHotspot(selectedHotspot.id, { auto_thumbnail: e.currentTarget.checked });
                        state.selectedHotspot = updated;
                      }}
                    />
                    <label htmlFor="editAutoThumbnail" style={{ fontSize: '0.8rem', fontWeight: 500, cursor: 'pointer' }}>Auto Thumbnail</label>
                  </div>

                  {(selectedHotspot.thumbnail || selectedHotspot.targetScene?.thumbnail || selectedHotspot.targetScene?.panorama) && (
                    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '8px' }}>
                      <HotspotThumbnail
                        tourId={tourId}
                        url={selectedHotspot.thumbnail || selectedHotspot.targetScene?.thumbnail || selectedHotspot.targetScene?.panorama}
                        style={{ width: '56px', height: '56px', borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--color-panel-border)' }}
                      />
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                    <button type="button" onClick={() => { state.galleryOpen = true; }} className="btn btn-primary btn-xs w-full" style={{ height: '28px' }}>
                      Select / Upload Thumbnail
                    </button>
                    {selectedHotspot.auto_thumbnail !== false && (
                      <button
                        onClick={async () => {
                          state.generatingThumbnail = true;
                          try {
                            const targetScene = (scenes || []).find((s) => s.id === selectedHotspot.target_scene_id);
                            const thumb = targetScene?.thumbnail || targetScene?.thumbnail_url || targetScene?.panorama;
                            if (!thumb) throw new Error('Target scene does not have a panorama or thumbnail yet');
                            const updated = await onUpdateHotspot(selectedHotspot.id, { thumbnail: thumb });
                            state.selectedHotspot = updated;
                          } catch (err) {
                            console.error('Failed to generate thumbnail:', err);
                            alert('Failed to generate thumbnail: ' + err.message);
                          } finally {
                            state.generatingThumbnail = false;
                          }
                        }}
                        disabled={() => state.generatingThumbnail || !selectedHotspot.target_scene_id}
                        className="btn btn-secondary btn-sm"
                        title="Generate thumbnail from linked scene panorama"
                        style={{ height: '28px', minWidth: '32px' }}
                      >
                        {() => (state.generatingThumbnail ? '…' : '🎨')}
                      </button>
                    )}
                  </div>
                </div>

                {selectedHotspot.target_scene_id && (
                  <HotspotDirectionEditor
                    tourId={tourId}
                    hotspot={selectedHotspot}
                    scenes={scenes}
                    onUpdate={async (id, data) => {
                      const updated = await onUpdateHotspot(id, data);
                      state.selectedHotspot = updated;
                    }}
                  />
                )}

                <ImageSelectDialog
                  isOpen={() => state.galleryOpen}
                  onClose={() => { state.galleryOpen = false; }}
                  tourId={tourId}
                  onImageSelect={async (image) => {
                    const updated = await onUpdateHotspot(selectedHotspot.id, { thumbnail: image.url, auto_thumbnail: false });
                    state.selectedHotspot = updated;
                    state.galleryOpen = false;
                  }}
                />
              </>
            );
          }}
        </div>
      )}

      {activeTab === 'shapes' && (
        <div style={{ flex: 1, overflowY: 'auto' }}>
          <div className="flex items-center justify-between" style={{ marginBottom: '8px' }}>
            <span style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>{`${activeScene.shapes?.length || 0} shapes`}</span>
            <button onClick={onStartShapeCreation} disabled={shapeCreationMode} className="btn btn-primary btn-xs" style={shapeCreationMode ? { opacity: 0.5 } : {}}>
              {shapeCreationMode ? 'Click on image…' : '+ Add'}
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {(activeScene.shapes || []).map((shape, index) => (
              <div
                className={`list-item${selectedShape?.id === shape.id ? ' active' : ''}`}
                onClick={() => {
                  onSelectShape(shape);
                  state.shapeActionType = shape.action_type || 'none';
                  state.shapeUrl = shape.url || '';
                  state.shapeInfoContent = shape.info_content || '';
                }}
              >
                <div className="list-text">
                  <div className="list-name">{shape.name || `Shape ${index + 1}`}</div>
                  <div className="list-sub">
                    {`${shape.points?.length || 0} points`}
                    {shape.type && <span style={{ color: 'var(--color-accent)', marginLeft: '4px' }}>{shape.type}</span>}
                    {shape.action_type && shape.action_type !== 'none' && <span style={{ color: 'var(--color-success)', marginLeft: '4px' }}>{`• ${shape.action_type}`}</span>}
                  </div>
                </div>
                <button onClick={(e) => { e.stopPropagation(); onDeleteShape && onDeleteShape(shape.id); }} className="list-delete" title="Delete shape">×</button>
              </div>
            ))}
            {(activeScene.shapes || []).length === 0 && (
              <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', textAlign: 'center', padding: '16px 0' }}>
                {shapeCreationMode ? 'Click on image to add shape points' : 'No shapes yet'}
              </p>
            )}
          </div>

          {selectedShape && (
            <div className="detail-panel">
              <div className="detail-title">Shape Actions</div>
              <select
                value={() => state.shapeActionType}
                onChange={(e) => {
                  state.shapeActionType = e.currentTarget.value;
                  if (onUpdateShape) onUpdateShape(selectedShape.id, { action_type: e.currentTarget.value });
                }}
                className="input-field"
              >
                <option value="none">No Action</option>
                <option value="show_image">Show Image</option>
                <option value="open_url">Open URL</option>
                <option value="show_info">Show Info</option>
              </select>

              {() => state.shapeActionType === 'open_url' && (
                <input
                  type="url"
                  placeholder="Enter URL"
                  value={() => state.shapeUrl}
                  onInput={(e) => {
                    state.shapeUrl = e.currentTarget.value;
                    if (onUpdateShape) onUpdateShape(selectedShape.id, { url: e.currentTarget.value });
                  }}
                  className="input-field"
                />
              )}

              <div style={{ marginTop: '8px' }}>
                <div className="detail-title">Attached Media</div>
                <p style={{ fontSize: '0.6rem', color: 'var(--color-text-muted)', marginBottom: '8px' }}>
                  Media (Image/Video) will map directly to the shape, Audio will play spatially.
                </p>
                {selectedShape?.media_files?.length > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'center', background: 'var(--color-bg)', padding: '8px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-panel-border)', marginBottom: '8px' }}>
                    <HotspotThumbnail tourId={tourId} url={selectedShape.media_files[0].file_path || selectedShape.media_files[0].url} style={{ maxHeight: '96px', objectFit: 'contain' }} />
                  </div>
                )}
                <button onClick={() => onOpenImageDialog && onOpenImageDialog()} className="btn btn-primary btn-sm w-full">
                  {selectedShape?.media_files?.length > 0 || selectedShape?.media ? 'Change Media' : 'Attach Media'}
                </button>
              </div>

              {() => state.shapeActionType === 'show_info' && (
                <textarea
                  placeholder="Enter info content"
                  value={() => state.shapeInfoContent}
                  onInput={(e) => {
                    state.shapeInfoContent = e.currentTarget.value;
                    if (onUpdateShape) onUpdateShape(selectedShape.id, { info_content: e.currentTarget.value });
                  }}
                  className="input-field"
                  rows={2}
                />
              )}
            </div>
          )}
        </div>
      )}

      {activeTab === 'audio' && (
        <div style={{ flex: 1, overflowY: 'auto' }}>
          <div className="flex items-center justify-between" style={{ marginBottom: '8px' }}>
            <span style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>{`${activeScene.audio_points?.length || 0} points`}</span>
            <button onClick={onStartAudioPointCreation} disabled={audioPointCreationMode} className="btn btn-primary btn-xs" style={audioPointCreationMode ? { opacity: 0.5 } : {}}>
              {audioPointCreationMode ? 'Click on image…' : '+ Add'}
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {(activeScene.audio_points || []).map((point, index) => (
              <div
                className={`list-item${selectedAudioPoint?.id === point.id ? ' active' : ''}`}
                onClick={() => onSelectAudioPoint(point)}
              >
                <div className="list-text">
                  <div className="list-name">{point.title || `Audio ${index + 1}`}</div>
                  <div className="list-sub">
                    {`${parseFloat(point.yaw || 0).toFixed(1)}°, ${parseFloat(point.pitch || 0).toFixed(1)}°`}
                    {(point.audio_url || point.url) && <span style={{ color: 'var(--color-success)', marginLeft: '4px' }}>🔊</span>}
                  </div>
                </div>
                <button onClick={(e) => { e.stopPropagation(); onDeleteAudioPoint && onDeleteAudioPoint(point.id); }} className="list-delete" title="Delete audio point">×</button>
              </div>
            ))}
            {(activeScene.audio_points || []).length === 0 && (
              <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', textAlign: 'center', padding: '16px 0' }}>
                {audioPointCreationMode ? 'Click on the image to place audio point' : 'No audio points yet'}
              </p>
            )}
          </div>

          {selectedAudioPoint && (
            <div className="detail-panel">
              <div className="detail-title">Audio Settings</div>
              <input
                type="text"
                placeholder="Title"
                value={selectedAudioPoint.title || ''}
                onInput={(e) => {
                  const val = e.currentTarget.value;
                  if (onUpdateAudioPoint) {
                    onUpdateAudioPoint(selectedAudioPoint.id, { title: val });
                    onSelectAudioPoint({ ...selectedAudioPoint, title: val });
                  }
                }}
                className="input-field"
              />
              <div style={{ marginTop: '8px' }}>
                <span className="section-label">Audio File</span>
                {selectedAudioPoint.audio_url || selectedAudioPoint.url ? (
                  <div style={{ background: 'var(--color-bg)', padding: '8px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-panel-border)', marginTop: '6px' }}>
                    <p className="truncate" style={{ fontSize: '0.6rem', color: 'var(--color-text-primary)', marginBottom: '4px' }}>
                      {selectedAudioPoint.audio_url || selectedAudioPoint.url}
                    </p>
                    <AudioPreview tourId={tourId} url={selectedAudioPoint.audio_url || selectedAudioPoint.url} />
                  </div>
                ) : (
                  <p style={{ fontSize: '0.6rem', color: 'var(--color-text-muted)', fontStyle: 'italic', marginTop: '4px' }}>No audio file attached</p>
                )}
                <button onClick={() => onOpenImageDialog && onOpenImageDialog()} className="btn btn-primary btn-xs w-full" style={{ marginTop: '8px' }}>
                  Select Audio
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default EditorSidebar;
