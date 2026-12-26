import { createState, watch } from '@trikomi/core/ui';
import { useLocalImage } from '../../hooks/useLocalImage';

const zoomBtnStyle = {
  width: '30px',
  height: '30px',
  borderRadius: '50%',
  background: 'var(--color-panel)',
  backdropFilter: 'blur(8px)',
  color: '#fff',
  border: '1px solid var(--color-panel-border)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
  transition: 'var(--transition-smooth)',
  fontSize: '1rem',
};

const HotspotImagePreview = ({ tourId, url, alt, style }) => {
  const getLocalUrl = useLocalImage(tourId, url);
  return (
    <>
      {() => {
        const localUrl = getLocalUrl();
        if (!localUrl) {
          return (
            <div style={{ ...style, background: 'rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ fontSize: '0.6rem' }}>…</span>
            </div>
          );
        }
        if (url.endsWith('.mp4') || url.endsWith('.webm')) {
          return <video src={localUrl} muted loop autoPlay playsInline style={style} />;
        }
        return <img src={localUrl} alt={alt} style={style} />;
      }}
    </>
  );
};

const ImageWithHotspots = ({
  tourId,
  panorama,
  hotspots,
  shapes,
  audio_points = [],
  hotspotCreationMode,
  shapeCreationMode,
  audioPointCreationMode,
  initialViewCreationMode,
  currentShape,
  onImageClick,
  onShapeClick,
}) => {
  let imgEl = null;
  let containerEl = null;

  const state = createState({
    naturalWidth: 0,
    naturalHeight: 0,
    currentShapePoints: [],
    mousePos: { x: 0, y: 0 },
    hoveredHotspot: null,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    isPanning: false,
    isDragging: false,
    isFreeDrawing: false,
  });

  const getLocalPanoramaUrl = useLocalImage(tourId, panorama);

  const updateDimensions = () => {
    if (!imgEl || !containerEl) return;
    const containerRect = containerEl.getBoundingClientRect();
    const nw = imgEl.naturalWidth;
    const nh = imgEl.naturalHeight;
    if (nw === 0) return;

    state.naturalWidth = nw;
    state.naturalHeight = nh;
    const initialScale = Math.min(containerRect.width / nw, containerRect.height / nh) * 0.9;
    state.scale = initialScale;
    state.offsetX = (containerRect.width - nw * initialScale) / 2;
    state.offsetY = (containerRect.height - nh * initialScale) / 2;
  };

  watch(getLocalPanoramaUrl, () => {
    if (imgEl && imgEl.complete) updateDimensions();
  });

  watch(() => shapeCreationMode, (active) => {
    if (!active) state.currentShapePoints = [];
  });

  const handleClick = (e) => {
    if (state.isDragging || !imgEl || !containerEl) return;
    const rect = containerEl.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    if (hotspotCreationMode || audioPointCreationMode || initialViewCreationMode) {
      const imgX = (mouseX - state.offsetX) / state.scale;
      const imgY = (mouseY - state.offsetY) / state.scale;
      const normX = imgX / state.naturalWidth;
      const normY = imgY / state.naturalHeight;
      if (normX < 0 || normX > 1 || normY < 0 || normY > 1) return;
      onImageClick(normX * 360 - 180, 90 - normY * 180);
    }
  };

  const handleMouseMove = (e) => {
    if (state.isPanning) {
      state.isDragging = true;
      state.offsetX += e.movementX;
      state.offsetY += e.movementY;
      return;
    }
    if (shapeCreationMode && containerEl) {
      const rect = containerEl.getBoundingClientRect();
      const x = (e.clientX - rect.left - state.offsetX) / state.scale;
      const y = (e.clientY - rect.top - state.offsetY) / state.scale;
      state.mousePos = { x, y };

      if (state.isFreeDrawing && onShapeClick) {
        const points = state.currentShapePoints.length > 0 ? state.currentShapePoints : currentShape?.points || [];
        if (points.length > 0) {
          const last = points[points.length - 1];
          const distance = Math.sqrt(Math.pow(x - last.x, 2) + Math.pow(y - last.y, 2));
          if (distance > 10 / state.scale) {
            state.currentShapePoints = [...state.currentShapePoints, { x, y }];
            onShapeClick(x, y);
          }
        }
      }
    }
  };

  const handleWheel = (e) => {
    e.preventDefault();
    if (!containerEl) return;
    const rect = containerEl.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    const newScale = Math.max(0.1, Math.min(10, state.scale * delta));
    state.offsetX = mouseX - (mouseX - state.offsetX) * (newScale / state.scale);
    state.offsetY = mouseY - (mouseY - state.offsetY) * (newScale / state.scale);
    state.scale = newScale;
  };

  const handleMouseDown = (e) => {
    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      e.preventDefault();
      state.isPanning = true;
      state.isDragging = false;
    } else if (e.button === 0 && shapeCreationMode && containerEl) {
      state.isFreeDrawing = true;
      const rect = containerEl.getBoundingClientRect();
      const x = (e.clientX - rect.left - state.offsetX) / state.scale;
      const y = (e.clientY - rect.top - state.offsetY) / state.scale;
      if (x >= 0 && x <= state.naturalWidth && y >= 0 && y <= state.naturalHeight) {
        const points = state.currentShapePoints.length > 0 ? state.currentShapePoints : currentShape?.points || [];
        let shouldAdd = true;
        if (points.length > 0) {
          const last = points[points.length - 1];
          if (Math.sqrt(Math.pow(x - last.x, 2) + Math.pow(y - last.y, 2)) < 5 / state.scale) {
            shouldAdd = false;
          }
        }
        if (shouldAdd) {
          state.currentShapePoints = [...state.currentShapePoints, { x, y }];
          if (onShapeClick) onShapeClick(x, y);
        }
      }
    }
  };

  const handleMouseUp = () => {
    state.isPanning = false;
    state.isFreeDrawing = false;
    setTimeout(() => { state.isDragging = false; }, 50);
  };

  const zoomTo = (factor) => {
    const newScale = Math.max(0.1, Math.min(10, state.scale * factor));
    if (containerEl) {
      const rect = containerEl.getBoundingClientRect();
      const midX = rect.width / 2;
      const midY = rect.height / 2;
      state.offsetX = midX - (midX - state.offsetX) * (newScale / state.scale);
      state.offsetY = midY - (midY - state.offsetY) * (newScale / state.scale);
    }
    state.scale = newScale;
  };

  return (
    <div
      ref={(el) => { containerEl = el; }}
      style={{ position: 'absolute', inset: '0', overflow: 'hidden', background: '#000' }}
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      <div style={{ position: 'absolute', bottom: '16px', right: '16px', zIndex: 20, display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <button onClick={() => zoomTo(1.2)} style={zoomBtnStyle} title="Zoom In">+</button>
        <button onClick={() => zoomTo(0.8)} style={zoomBtnStyle} title="Zoom Out">−</button>
        <button onClick={updateDimensions} style={zoomBtnStyle} title="Reset View">⌂</button>
      </div>

      <div style={{ position: 'absolute', bottom: '16px', left: '16px', zIndex: 20, background: 'var(--color-panel)', backdropFilter: 'blur(8px)', color: '#fff', fontSize: '0.7rem', padding: '4px 12px', borderRadius: '20px', border: '1px solid var(--color-panel-border)', boxShadow: '0 4px 12px rgba(0,0,0,0.4)' }}>
        {() => `Zoom: ${Math.round(state.scale * 100)}%`}
      </div>

      <div
        style={() => ({
          position: 'absolute',
          inset: '0',
          transform: `translate(${state.offsetX}px, ${state.offsetY}px) scale(${state.scale})`,
          transformOrigin: '0 0',
        })}
      >
        <div
          style={() => ({
            position: 'relative',
            display: 'inline-block',
            width: state.naturalWidth ? `${state.naturalWidth}px` : 'auto',
            height: state.naturalHeight ? `${state.naturalHeight}px` : 'auto',
          })}
        >
          <img
            ref={(el) => { imgEl = el; }}
            src={() => getLocalPanoramaUrl() || panorama}
            alt="Panorama"
            onClick={handleClick}
            onLoad={updateDimensions}
            style={() => ({
              display: 'block',
              width: state.naturalWidth ? `${state.naturalWidth}px` : 'auto',
              height: state.naturalHeight ? `${state.naturalHeight}px` : 'auto',
              maxWidth: 'none',
              cursor: hotspotCreationMode || shapeCreationMode ? 'crosshair' : state.isPanning ? 'grabbing' : 'grab',
            })}
            draggable={false}
          />

          {() => state.naturalWidth > 0 && (
            <svg
              style={{ position: 'absolute', inset: '0', pointerEvents: 'none', width: `${state.naturalWidth}px`, height: `${state.naturalHeight}px` }}
              viewBox={`0 0 ${state.naturalWidth} ${state.naturalHeight}`}
              preserveAspectRatio="none"
            >
              {() => {
                const pts = state.currentShapePoints.length > 0 ? state.currentShapePoints : currentShape?.points || [];
                if (pts.length === 0) return null;
                return (
                  <>
                    {pts.length > 1 && (
                      <polyline points={pts.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#ffff00" strokeWidth="3" />
                    )}
                    <line
                      x1={pts[pts.length - 1].x}
                      y1={pts[pts.length - 1].y}
                      x2={state.mousePos.x}
                      y2={state.mousePos.y}
                      stroke="#ffff00"
                      strokeWidth="2"
                      strokeDasharray="5,5"
                      opacity="0.7"
                    />
                    {pts.map((point) => (
                      <circle cx={point.x} cy={point.y} r="5" fill="#ffff00" stroke="#ffffff" strokeWidth="2" />
                    ))}
                  </>
                );
              }}
              {(shapes || []).map((shape) => {
                if (!shape.points || shape.points.length < 2) return null;
                return (
                  <polygon
                    points={shape.points.map((p) => `${p.x},${p.y}`).join(' ')}
                    fill={shape.style?.fillColor || 'rgba(255, 255, 255, 0.3)'}
                    stroke={shape.style?.strokeColor || '#ff0000'}
                    strokeWidth={shape.style?.lineWidth || 3}
                  />
                );
              })}
            </svg>
          )}

          {() => state.naturalWidth > 0 && hotspots?.map((hotspot) => {
            const left = ((parseFloat(hotspot.yaw) + 180) / 360) * 100;
            const top = ((90 - parseFloat(hotspot.pitch)) / 180) * 100;
            return (
              <div
                style={{
                  position: 'absolute', left: `${left}%`, top: `${top}%`,
                  transform: 'translate(-50%, -50%)', pointerEvents: 'none',
                  display: 'flex', flexDirection: 'column', alignItems: 'center',
                }}
                onMouseEnter={() => { state.hoveredHotspot = hotspot.id; }}
                onMouseLeave={() => { state.hoveredHotspot = null; }}
              >
                {hotspot.thumbnail || hotspot.targetScene?.thumbnail ? (
                  <HotspotImagePreview
                    tourId={tourId}
                    url={hotspot.thumbnail || hotspot.targetScene?.thumbnail}
                    alt={hotspot.title || 'Hotspot'}
                    style={() => ({
                      width: '40px', height: '40px', borderRadius: '50%', objectFit: 'cover',
                      border: `2px solid ${state.hoveredHotspot === hotspot.id ? 'var(--color-warning)' : 'var(--color-danger)'}`,
                      boxShadow: state.hoveredHotspot === hotspot.id ? '0 0 12px rgba(245,158,11,0.5)' : 'none',
                    })}
                  />
                ) : (
                  <div style={() => ({
                    width: '14px', height: '14px', borderRadius: '50%',
                    background: state.hoveredHotspot === hotspot.id ? 'var(--color-warning)' : 'var(--color-danger)',
                    border: `2px solid ${state.hoveredHotspot === hotspot.id ? '#b45309' : '#991b1b'}`,
                  })} />
                )}
                <span style={{ fontSize: '0.65rem', color: '#fff', background: 'rgba(0,0,0,0.6)', padding: '1px 4px', borderRadius: 'var(--radius-sm)', marginTop: '2px' }}>
                  {hotspot.title || `Hotspot ${hotspot.id}`}
                </span>
              </div>
            );
          })}

          {() => state.naturalWidth > 0 && audio_points?.map((point) => {
            const left = ((parseFloat(point.yaw) + 180) / 360) * 100;
            const top = ((90 - parseFloat(point.pitch)) / 180) * 100;
            return (
              <div
                style={{
                  position: 'absolute', left: `${left}%`, top: `${top}%`,
                  transform: 'translate(-50%, -50%)', pointerEvents: 'none',
                  display: 'flex', flexDirection: 'column', alignItems: 'center',
                }}
              >
                <div style={{
                  width: '28px', height: '28px', borderRadius: '50%',
                  background: 'rgba(37,99,235,0.8)', border: '2px solid #fff',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.4)',
                }}>
                  <span style={{ fontSize: '0.75rem' }}>🔊</span>
                </div>
                <span style={{ fontSize: '0.6rem', color: '#fff', background: 'rgba(0,0,0,0.6)', padding: '1px 4px', borderRadius: 'var(--radius-sm)', marginTop: '2px' }}>
                  {point.title || `Audio ${point.id}`}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default ImageWithHotspots;
