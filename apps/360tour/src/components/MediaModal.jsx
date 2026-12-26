import { createState, watch } from '@trikomi/core/ui';
import { useLocalImage } from '../hooks/useLocalImage';
import './MediaModal.css';

const LocalImagePreview = ({ tourId, url, alt, className }) => {
  const getLocalUrl = useLocalImage(tourId, url);
  return (
    <>
      {() => {
        const localUrl = getLocalUrl();
        return localUrl ? <img src={localUrl} alt={alt} className={className} /> : <div className="loading-img">Loading...</div>;
      }}
    </>
  );
};

const MediaModal = (props) => {
  const readIsOpen = () => (typeof props.isOpen === 'function' ? props.isOpen() : Boolean(props.isOpen));
  const readContent = () => (typeof props.content === 'function' ? props.content() : props.content);
  const readSourceBounds = () => (typeof props.sourceBounds === 'function' ? props.sourceBounds() : props.sourceBounds);

  const state = createState({
    isRendered: false,
    left: '50%',
    top: '50%',
    width: 'max-content',
    height: 'max-content',
    transform: 'translate(-50%, -50%)',
    transformOrigin: 'center center',
    padding: '24px',
    opacity: 0,
    overlayBg: 'rgba(0, 0, 0, 0)',
  });

  watch(
    () => [readIsOpen(), readSourceBounds()],
    ([open, sourceBounds]) => {
      if (open && sourceBounds) {
        state.isRendered = true;
        state.left = `${sourceBounds.left}px`;
        state.top = `${sourceBounds.top}px`;
        state.width = `${sourceBounds.width}px`;
        state.height = `${sourceBounds.height}px`;
        state.transform = sourceBounds.transform || 'none';
        state.transformOrigin = '0 0';
        state.padding = '0px';
        state.opacity = 0.5;
        state.overlayBg = 'rgba(0, 0, 0, 0)';

        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            state.left = '50%';
            state.top = '50%';
            state.width = '80vw';
            state.height = 'max-content';
            state.transform = 'translate(-50%, -50%)';
            state.transformOrigin = 'center center';
            state.padding = '24px';
            state.opacity = 1;
            state.overlayBg = 'rgba(0, 0, 0, 0.85)';
          });
        });
      } else if (!open && state.isRendered && sourceBounds) {
        state.left = `${sourceBounds.left}px`;
        state.top = `${sourceBounds.top}px`;
        state.width = `${sourceBounds.width}px`;
        state.height = `${sourceBounds.height}px`;
        state.transform = sourceBounds.transform || 'none';
        state.transformOrigin = '0 0';
        state.padding = '0px';
        state.opacity = 0;
        state.overlayBg = 'rgba(0, 0, 0, 0)';

        const timer = setTimeout(() => { state.isRendered = false; }, 1000);
        return () => clearTimeout(timer);
      } else if (!open) {
        state.isRendered = false;
      }
    },
    { immediate: true }
  );

  return (
    <>
      {() => {
        const content = readContent();
        if (!state.isRendered || !content) return null;

        return (
          <div
            className="modal-overlay"
            onClick={props.onClose}
            style={() => ({ backgroundColor: state.overlayBg })}
          >
            <div
              className="modal-container"
              style={() => ({
                '--left': state.left,
                '--top': state.top,
                '--width': state.width,
                '--height': state.height,
                '--transform': state.transform,
                '--transformOrigin': state.transformOrigin,
                '--padding': state.padding,
                '--opacity': state.opacity,
              })}
              onClick={(e) => e.stopPropagation()}
            >
              <button className="modal-close" onClick={props.onClose}>×</button>
              {content.type === 'image' && content.url && (
                <div className="media-content">
                  <LocalImagePreview tourId={props.tourId} url={content.url} alt={content.title || 'Shape image'} className="media-image" />
                  {content.description && <p className="media-description">{content.description}</p>}
                </div>
              )}
              {content.type === 'url' && content.url && (
                <div className="media-content">
                  {content.title && <h3 className="media-title">{content.title}</h3>}
                  <p className="media-description">Click below to open the link:</p>
                  <a href={content.url} target="_blank" rel="noopener noreferrer" className="media-link" onClick={props.onClose}>
                    {content.url}
                  </a>
                  {content.description && <p className="media-description">{content.description}</p>}
                </div>
              )}
              {content.type === 'info' && content.content && (
                <div className="media-content">
                  {content.title && <h3 className="media-title">{content.title}</h3>}
                  <p className="media-description">{content.content}</p>
                </div>
              )}
            </div>
          </div>
        );
      }}
    </>
  );
};

export default MediaModal;
