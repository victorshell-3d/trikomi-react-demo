import { createState, watch } from '@trikomi/core/ui';
import { uploadApi } from '../api/dashboardApi';
import { useLocalImage } from '../hooks/useLocalImage';
import './ImageSelectDialog.css';

const LocalImagePreview = ({ tourId, url, alt }) => {
  const getLocalUrl = useLocalImage(tourId, url);
  return (
    <>
      {() => {
        const localUrl = getLocalUrl();
        if (!localUrl) return <div className="loading-img">Loading...</div>;
        if (url.endsWith('.mp4') || url.endsWith('.webm')) {
          return <video src={localUrl} muted loop autoPlay playsInline style={{ maxWidth: '100%', maxHeight: '100px' }} />;
        }
        if (url.endsWith('.mp3') || url.endsWith('.wav')) {
          return <audio src={localUrl} controls style={{ maxWidth: '100%' }} />;
        }
        return <img src={localUrl} alt={alt} />;
      }}
    </>
  );
};

const ImageSelectDialog = (props) => {
  const readIsOpen = () => (typeof props.isOpen === 'function' ? props.isOpen() : Boolean(props.isOpen));
  const state = createState({
    images: [],
    loading: false,
    uploading: false,
    error: null,
  });

  const loadImages = async () => {
    state.loading = true;
    state.error = null;
    try {
      state.images = (await uploadApi.getShapeImages(props.tourId)) || [];
    } catch (err) {
      state.error = err.message;
    } finally {
      state.loading = false;
    }
  };

  watch(
    () => [readIsOpen(), props.tourId],
    ([open, tourId]) => {
      if (open && tourId) void loadImages();
    },
    { immediate: true }
  );

  const handleUpload = async (e) => {
    const file = e.currentTarget.files?.[0];
    if (!file) return;
    state.uploading = true;
    state.error = null;
    try {
      await uploadApi.uploadInfoImage(props.tourId, file);
      await loadImages();
      e.currentTarget.value = '';
    } catch (err) {
      state.error = err.message;
    } finally {
      state.uploading = false;
    }
  };

  return (
    <>
      {() => {
        if (!readIsOpen()) return null;
        return (
          <div className="image-dialog-overlay" onClick={props.onClose}>
            <div className="image-dialog-container" onClick={(e) => e.stopPropagation()}>
              <div className="image-dialog-header">
                <h3>Select or Upload Media</h3>
                <button className="image-dialog-close" onClick={props.onClose}>×</button>
              </div>

              <div className="image-dialog-content">
                <label className="upload-btn">
                  {() => (state.uploading ? 'Uploading...' : 'Upload New Media')}
                  <input
                    type="file"
                    accept="image/*,video/mp4,audio/mp3,audio/wav"
                    onChange={(e) => void handleUpload(e)}
                    disabled={() => state.uploading}
                    style={{ display: 'none' }}
                  />
                </label>

                {() => state.error && <div className="error-message">{() => state.error}</div>}

                {() => {
                  if (state.loading) return <div className="loading">Loading images...</div>;
                  if (state.images.length === 0) {
                    return (
                      <div className="empty-state">
                        <p>No images uploaded yet</p>
                        <p className="hint">Upload an image to get started</p>
                      </div>
                    );
                  }
                  return (
                    <div className="image-grid">
                      {state.images.map((image) => (
                        <div className="image-card" onClick={() => props.onImageSelect(image)}>
                          <div className="image-preview">
                            <LocalImagePreview tourId={props.tourId} url={image.url} alt={image.original_name} />
                          </div>
                          <div className="image-info">
                            <p className="image-name">{image.original_name}</p>
                            {image.dimensions && (
                              <span className="image-dimensions">
                                {`${image.dimensions.width} × ${image.dimensions.height}`}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                }}
              </div>
            </div>
          </div>
        );
      }}
    </>
  );
};

export default ImageSelectDialog;
