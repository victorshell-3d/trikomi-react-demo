import { createState, onMount, watch } from '@trikomi/core/ui';
import tourApi from '../api/tourApi';
import { isPointInOutline, serializeShapesToJSON, parseShapesFromJSON } from '@trikomi/core/tour';

const PanoramaEditor2D = () => {
  let canvasEl = null;
  let containerEl = null;
  let jsonInputEl = null;

  const state = createState({
    uploadedImage: null,
    isDrawing: false,
    isPanning: false,
    isFreeDrawing: false,
    outlines: [],
    currentOutline: null,
    hoveredOutline: null,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    isDragging: false,
    showDebugUVs: false,
    image: null,
    imageWidth: 0,
    imageHeight: 0,
    tourData: null,
    selectedSceneId: '',
    mousePos: { x: 0, y: 0 },
  });

  const draw = () => {
    if (!canvasEl || !state.image) return;
    const ctx = canvasEl.getContext('2d');
    ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
    ctx.save();
    ctx.translate(state.offsetX, state.offsetY);
    ctx.scale(state.scale, state.scale);
    ctx.drawImage(state.image, 0, 0);

    state.outlines.forEach((outline) => {
      if (outline.points.length < 2) return;
      ctx.beginPath();
      ctx.moveTo(outline.points[0].x, outline.points[0].y);
      outline.points.forEach((pt) => ctx.lineTo(pt.x, pt.y));
      ctx.closePath();

      if (state.hoveredOutline === outline.id) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.fill();
      }
      ctx.strokeStyle = state.hoveredOutline === outline.id ? '#00ff00' : '#ff0000';
      ctx.lineWidth = 3 / state.scale;
      ctx.stroke();

      if (state.showDebugUVs && outline.points.length >= 3) {
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        outline.points.forEach((p) => {
          minX = Math.min(minX, p.x);
          maxX = Math.max(maxX, p.x);
          minY = Math.min(minY, p.y);
          maxY = Math.max(maxY, p.y);
        });
        const cw = Math.max(maxX - minX, 8);
        const ch = Math.max(maxY - minY, 8);
        ctx.setLineDash([5 / state.scale, 5 / state.scale]);
        ctx.strokeStyle = 'rgba(255, 255, 0, 0.5)';
        ctx.strokeRect(minX, minY, cw, ch);
        ctx.setLineDash([]);
        outline.points.forEach((p) => {
          const u = (p.x - minX) / cw;
          const v = 1 - (p.y - minY) / ch;
          ctx.fillStyle = 'yellow';
          ctx.font = `bold ${12 / state.scale}px monospace`;
          ctx.fillText(`U:${u.toFixed(3)} V:${v.toFixed(3)}`, p.x + 5 / state.scale, p.y - 5 / state.scale);
          ctx.beginPath();
          ctx.arc(p.x, p.y, 3 / state.scale, 0, Math.PI * 2);
          ctx.fill();
        });
      }
    });

    if (state.currentOutline && state.currentOutline.length > 0) {
      ctx.beginPath();
      ctx.moveTo(state.currentOutline[0].x, state.currentOutline[0].y);
      state.currentOutline.forEach((pt) => ctx.lineTo(pt.x, pt.y));
      ctx.strokeStyle = '#ffff00';
      ctx.lineWidth = 3 / state.scale;
      ctx.stroke();

      if (state.isDrawing) {
        const last = state.currentOutline[state.currentOutline.length - 1];
        ctx.beginPath();
        ctx.moveTo(last.x, last.y);
        ctx.lineTo(state.mousePos.x, state.mousePos.y);
        ctx.strokeStyle = '#ffff00';
        ctx.lineWidth = 2 / state.scale;
        ctx.setLineDash([5 / state.scale, 5 / state.scale]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    ctx.restore();
  };

  onMount(() => {
    tourApi
      .getTour(1)
      .then((data) => {
        state.tourData = data;
        if (data.scenes?.length > 0) state.selectedSceneId = data.scenes[0].id;
      })
      .catch(() => {
        fetch('/tour.json')
          .then((res) => res.json())
          .then((data) => {
            state.tourData = data;
            if (data.scenes?.length > 0) state.selectedSceneId = data.scenes[0].id;
          });
      });
  });

  watch(
    () => [state.selectedSceneId, state.tourData],
    ([sceneId, tourData]) => {
      if (!containerEl || !canvasEl || !sceneId || !tourData) return;
      const scene = tourData.scenes.find((s) => s.id === sceneId);
      if (!scene) return;
      canvasEl.width = containerEl.clientWidth;
      canvasEl.height = containerEl.clientHeight;
      const img = new Image();
      img.onload = () => {
        state.image = img;
        state.imageWidth = img.width;
        state.imageHeight = img.height;
        const s = Math.min(canvasEl.width / img.width, canvasEl.height / img.height) * 0.8;
        state.scale = s;
        state.offsetX = (canvasEl.width - img.width * s) / 2;
        state.offsetY = (canvasEl.height - img.height * s) / 2;
        state.outlines = [];
        state.currentOutline = null;
        draw();
      };
      state.uploadedImage = scene.panorama;
      img.src = scene.panorama;
    }
  );

  watch(
    () => [state.scale, state.offsetX, state.offsetY, state.outlines, state.currentOutline, state.hoveredOutline, state.image, state.mousePos, state.isDrawing, state.showDebugUVs],
    () => draw()
  );

  const getCanvasPoint = (e) => {
    const rect = canvasEl.getBoundingClientRect();
    const scaleX = canvasEl.width / rect.width;
    const scaleY = canvasEl.height / rect.height;
    const mx = (e.clientX - rect.left) * scaleX;
    const my = (e.clientY - rect.top) * scaleY;
    return {
      mx,
      my,
      scaleX,
      scaleY,
      x: (mx - state.offsetX) / state.scale,
      y: (my - state.offsetY) / state.scale,
    };
  };

  const handleMouseDown = (e) => {
    if (!state.uploadedImage || !canvasEl) return;
    const { x, y } = getCanvasPoint(e);
    if (x < 0 || x > state.imageWidth || y < 0 || y > state.imageHeight) return;

    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      state.isPanning = true;
      state.isDragging = true;
    } else if (e.button === 0 && state.isDrawing) {
      if (!state.currentOutline) {
        state.currentOutline = [{ x, y }];
        state.isFreeDrawing = true;
      } else {
        const first = state.currentOutline[0];
        const dist = Math.sqrt(Math.pow(x - first.x, 2) + Math.pow(y - first.y, 2));
        if (state.currentOutline.length >= 3 && dist < 20 / state.scale) {
          state.outlines = [...state.outlines, { id: Date.now(), points: state.currentOutline }];
          state.currentOutline = null;
          state.isFreeDrawing = false;
        } else {
          state.currentOutline = [...state.currentOutline, { x, y }];
          state.isFreeDrawing = true;
        }
      }
    }
  };

  const handleMouseMove = (e) => {
    if (!state.uploadedImage || !canvasEl) return;
    const { x, y, scaleX, scaleY } = getCanvasPoint(e);
    state.mousePos = { x, y };

    if (state.isPanning && state.isDragging) {
      state.offsetX += e.movementX * scaleX;
      state.offsetY += e.movementY * scaleY;
    } else if (state.isFreeDrawing && state.currentOutline && state.isDrawing) {
      const last = state.currentOutline[state.currentOutline.length - 1];
      if (Math.sqrt(Math.pow(x - last.x, 2) + Math.pow(y - last.y, 2)) > 5 / state.scale) {
        state.currentOutline = [...state.currentOutline, { x, y }];
      }
    } else if (!state.isDrawing) {
      let found = null;
      state.outlines.forEach((outline) => {
        if (isPointInOutline(x, y, outline.points)) found = outline.id;
      });
      state.hoveredOutline = found;
    }
  };

  const handleMouseUp = () => {
    state.isPanning = false;
    state.isDragging = false;
    state.isFreeDrawing = false;
  };

  const handleWheel = (e) => {
    e.preventDefault();
    if (!canvasEl) return;
    const { mx, my } = getCanvasPoint(e);
    const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
    const newScale = Math.max(0.1, Math.min(10, state.scale * zoomFactor));
    state.offsetX = mx - (mx - state.offsetX) * (newScale / state.scale);
    state.offsetY = my - (my - state.offsetY) * (newScale / state.scale);
    state.scale = newScale;
  };

  const saveShapesToJSON = () => {
    const json = serializeShapesToJSON(state.tourData, state.selectedSceneId, state.imageWidth, state.imageHeight, state.outlines);
    if (!json) {
      alert('No scene selected or no tour data available');
      return;
    }
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tour.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const loadShapesFromJSON = (e) => {
    const file = e.currentTarget.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = parseShapesFromJSON(JSON.parse(ev.target.result), state.selectedSceneId);
        if (parsed) {
          state.outlines = parsed;
          state.currentOutline = null;
        } else {
          alert('Invalid JSON format: no scenes or shapes found');
        }
      } catch (err) {
        alert('Failed to parse JSON file');
        console.error(err);
      }
    };
    reader.readAsText(file);
    e.currentTarget.value = '';
  };

  return (
    <div style={{ width: '100%', height: '100vh', display: 'flex', flexDirection: 'column', background: '#1a1a1a', color: 'white' }}>
      <div style={{ padding: '20px', background: '#2a2a2a', display: 'flex', gap: '20px', alignItems: 'center', flexWrap: 'wrap' }}>
        <h2 style={{ margin: '0' }}>360° 2D Editor</h2>
        {() => state.tourData?.scenes && (
          <select
            value={() => state.selectedSceneId}
            onChange={(e) => { state.selectedSceneId = e.currentTarget.value; }}
            style={{ padding: '8px 16px', borderRadius: '4px', border: 'none', background: '#4CAF50', color: 'white', cursor: 'pointer', minWidth: '200px' }}
          >
            {state.tourData.scenes.map((scene) => (
              <option value={scene.id} style={{ color: '#333' }}>{scene.name}</option>
            ))}
          </select>
        )}

        {() => state.uploadedImage && (
          <>
            <button
              onClick={() => {
                state.isDrawing = !state.isDrawing;
                if (state.currentOutline?.length > 2) {
                  state.outlines = [...state.outlines, { id: Date.now(), points: state.currentOutline }];
                  state.currentOutline = null;
                }
              }}
              style={() => ({ padding: '8px 16px', borderRadius: '4px', background: state.isDrawing ? '#FF9800' : '#2196F3', color: 'white', border: 'none', cursor: 'pointer' })}
            >
              {() => (state.isDrawing ? 'Stop Drawing' : 'Start Drawing')}
            </button>
            <button
              onClick={() => { state.showDebugUVs = !state.showDebugUVs; }}
              style={() => ({ padding: '8px 16px', borderRadius: '4px', background: state.showDebugUVs ? '#FFEB3B' : '#607D8B', color: state.showDebugUVs ? '#333' : 'white', border: 'none', cursor: 'pointer', fontWeight: 'bold' })}
            >
              {() => (state.showDebugUVs ? 'Hide UV Debug' : 'Show UV Debug')}
            </button>
            {() => state.outlines.length > 0 && (
              <button onClick={() => { state.outlines = []; state.currentOutline = null; }} style={{ padding: '8px 16px', borderRadius: '4px', background: '#f44336', color: 'white', border: 'none', cursor: 'pointer' }}>
                Clear Outlines
              </button>
            )}
            {() => state.currentOutline?.length > 2 && (
              <button onClick={() => { state.outlines = [...state.outlines, { id: Date.now(), points: state.currentOutline }]; state.currentOutline = null; }} style={{ padding: '8px 16px', borderRadius: '4px', background: '#4CAF50', color: 'white', border: 'none', cursor: 'pointer' }}>
                Save Outline
              </button>
            )}
            {() => state.outlines.length > 0 && (
              <button onClick={saveShapesToJSON} style={{ padding: '8px 16px', borderRadius: '4px', background: '#9C27B0', color: 'white', border: 'none', cursor: 'pointer' }}>
                Export JSON
              </button>
            )}
            <input ref={(el) => { jsonInputEl = el; }} type="file" accept=".json" onChange={loadShapesFromJSON} style={{ display: 'none' }} />
            <button onClick={() => jsonInputEl?.click()} style={{ padding: '8px 16px', borderRadius: '4px', background: '#FF9800', color: 'white', border: 'none', cursor: 'pointer' }}>
              Import JSON
            </button>
            <span style={{ fontSize: '12px', color: '#888' }}>
              Scroll to zoom • Alt+drag or middle-click to pan • Click &amp; drag for free draw • Click near start point to close outline
            </span>
          </>
        )}
      </div>

      <div ref={(el) => { containerEl = el; }} style={{ display: 'flex', flex: 1, overflow: 'hidden', position: 'relative' }}>
        <canvas
          ref={(el) => { canvasEl = el; }}
          style={() => ({
            width: '100%',
            height: '100%',
            cursor: state.isDrawing ? 'crosshair' : state.isPanning ? 'grab' : 'default',
            background: '#000',
            display: 'block',
          })}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onWheel={handleWheel}
        />
        {() => !state.uploadedImage && (
          <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', textAlign: 'center', pointerEvents: 'none' }}>
            <div style={{ fontSize: '24px', marginBottom: '10px' }}>Select a Panorama</div>
            <div style={{ fontSize: '14px', color: '#888' }}>Use the dropdown above to select a 360° panorama</div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PanoramaEditor2D;
