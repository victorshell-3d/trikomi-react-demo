import Konva from 'konva';
import { createState, onMount, onCleanup, watch } from '@trikomi/core/ui';
import { getRectSegments, clipSegmentAgainstRect, reconstructLoops, forceClockwise, offsetLoop } from '@trikomi/core/box';

interface PlaygroundProps {
  onBack: () => void;
}

export function Playground({ onBack }: PlaygroundProps) {
  const state = createState({
    scale: 1.2,
    posX: 100,
    posY: 100,
    sq1X: 150,
    sq1Y: 150,
    sq2X: 250,
    sq2Y: 150,
    isMerged: false,
  });

  let containerEl: HTMLDivElement | null = null;
  let stage: Konva.Stage | null = null;
  let layer: Konva.Layer | null = null;

  const renderShapes = () => {
    if (!layer || !stage) return;
    layer.destroyChildren();

    layer.add(new Konva.Text({
      text: '🖱️ Scroll to zoom | ✋ Drag canvas to pan | 📦 Drag squares to move',
      x: 20,
      y: 20,
      fill: '#6b7280',
      fontSize: 12,
      fontFamily: 'sans-serif',
    }));

    const r1 = { x: state.sq1X, y: state.sq1Y, w: 100, h: 100 };
    const r2 = { x: state.sq2X, y: state.sq2Y, w: 100, h: 100 };
    const finalLines: number[][] = [];
    getRectSegments(r1).forEach((seg) => finalLines.push(...clipSegmentAgainstRect(seg, r2)));
    getRectSegments(r2).forEach((seg) => finalLines.push(...clipSegmentAgainstRect(seg, r1)));
    const loops = reconstructLoops(finalLines);

    const setCursor = (cursor: string) => {
      const c = stage?.container();
      if (c) c.style.cursor = cursor;
    };

    if (!state.isMerged) {
      const sq1 = new Konva.Rect({
        x: state.sq1X,
        y: state.sq1Y,
        width: 100,
        height: 100,
        fill: 'rgba(79, 70, 229, 0.85)',
        stroke: '#818cf8',
        strokeWidth: 2,
        draggable: true,
      });
      sq1.on('dragmove', () => {
        state.sq1X = sq1.x();
        state.sq1Y = sq1.y();
      });
      sq1.on('mouseenter', () => setCursor('move'));
      sq1.on('mouseleave', () => setCursor('default'));

      const sq2 = new Konva.Rect({
        x: state.sq2X,
        y: state.sq2Y,
        width: 100,
        height: 100,
        fill: 'rgba(16, 185, 129, 0.85)',
        stroke: '#34d399',
        strokeWidth: 2,
        draggable: true,
      });
      sq2.on('dragmove', () => {
        state.sq2X = sq2.x();
        state.sq2Y = sq2.y();
      });
      sq2.on('mouseenter', () => setCursor('move'));
      sq2.on('mouseleave', () => setCursor('default'));

      layer.add(sq1, sq2);
    } else {
      const merged = new Konva.Shape({
        fill: 'rgba(79, 70, 229, 0.85)',
        stroke: '#22c55e',
        strokeWidth: 3,
        draggable: true,
        sceneFunc: (ctx, shape) => {
          ctx.beginPath();
          loops.forEach((loop) => {
            if (loop.length > 0) {
              ctx.moveTo(loop[0][0], loop[0][1]);
              for (let i = 1; i < loop.length; i++) {
                ctx.lineTo(loop[i][0], loop[i][1]);
              }
              ctx.closePath();
            }
          });
          ctx.fillStrokeShape(shape);
        },
      });
      merged.on('dragend', () => {
        const dx = merged.x();
        const dy = merged.y();
        state.sq1X += dx;
        state.sq1Y += dy;
        state.sq2X += dx;
        state.sq2Y += dy;
        merged.x(0);
        merged.y(0);
        renderShapes();
      });
      merged.on('mouseenter', () => setCursor('move'));
      merged.on('mouseleave', () => setCursor('default'));

      const bleed = new Konva.Shape({
        stroke: '#22c55e',
        strokeWidth: 2,
        dash: [5, 5],
        listening: false,
        sceneFunc: (ctx, shape) => {
          ctx.beginPath();
          loops.forEach((loop) => {
            if (loop.length > 0) {
              const cwLoop = forceClockwise(loop);
              const offsetL = offsetLoop(cwLoop, 8);
              ctx.moveTo(offsetL[0][0], offsetL[0][1]);
              for (let i = 1; i < offsetL.length; i++) {
                ctx.lineTo(offsetL[i][0], offsetL[i][1]);
              }
              ctx.closePath();
            }
          });
          ctx.fillStrokeShape(shape);
        },
      });

      layer.add(merged, bleed);
    }

    layer.batchDraw();
  };

  onMount(() => {
    if (!containerEl) return;
    stage = new Konva.Stage({
      container: containerEl,
      width: containerEl.offsetWidth || 800,
      height: containerEl.offsetHeight || 600,
      scaleX: state.scale,
      scaleY: state.scale,
      x: state.posX,
      y: state.posY,
      draggable: true,
    });
    layer = new Konva.Layer();
    stage.add(layer);

    stage.on('wheel', (e) => {
      e.evt.preventDefault();
      if (!stage) return;
      const pointer = stage.getPointerPosition();
      if (!pointer) return;
      const scaleBy = 1.05;
      const oldScale = stage.scaleX();
      const mousePointTo = {
        x: pointer.x / oldScale - stage.x() / oldScale,
        y: pointer.y / oldScale - stage.y() / oldScale,
      };
      const newScale = e.evt.deltaY < 0 ? oldScale * scaleBy : oldScale / scaleBy;
      state.scale = newScale;
      state.posX = -(mousePointTo.x - pointer.x / newScale) * newScale;
      state.posY = -(mousePointTo.y - pointer.y / newScale) * newScale;
      stage.scale({ x: newScale, y: newScale });
      stage.position({ x: state.posX, y: state.posY });
    });

    stage.on('dragend', (e) => {
      if (stage && e.target === stage) {
        state.posX = stage.x();
        state.posY = stage.y();
      }
    });

    const handleResize = () => {
      if (containerEl && stage) {
        stage.width(containerEl.offsetWidth);
        stage.height(containerEl.offsetHeight);
      }
    };
    window.addEventListener('resize', handleResize);
    renderShapes();

    onCleanup(() => {
      window.removeEventListener('resize', handleResize);
      stage?.destroy();
      stage = null;
      layer = null;
    });
  });

  watch(
    () => [state.isMerged, state.scale, state.posX, state.posY] as const,
    () => {
      if (stage) {
        stage.scale({ x: state.scale, y: state.scale });
        stage.position({ x: state.posX, y: state.posY });
      }
      renderShapes();
    }
  );

  const resetSquares = () => {
    state.sq1X = 150;
    state.sq1Y = 150;
    state.sq2X = 250;
    state.sq2Y = 150;
    state.scale = 1.2;
    state.posX = 100;
    state.posY = 100;
    state.isMerged = false;
    renderShapes();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', width: '100vw', backgroundColor: '#0a0b0d', color: 'white', fontFamily: 'sans-serif' }}>
      <div style={{ padding: '16px 24px', background: '#111827', borderBottom: '1px solid #1f2937', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ margin: '0', fontSize: '1.25rem', fontWeight: 600 }}>Trikomi Box Configurator</h1>
          <p style={{ margin: '4px 0 0 0', fontSize: '0.85rem', color: '#9ca3af' }}>Parametric packaging designer with 2D dieline editor</p>
        </div>
        <div style={{ display: 'flex', gap: '12px' }}>
          <button
            onClick={resetSquares}
            style={{
              background: 'transparent',
              border: '1px solid rgba(255,255,255,0.15)',
              color: '#d1d5db',
              padding: '8px 16px',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '0.85rem',
              fontWeight: 'bold',
              outline: 'none'
            }}
          >
            Reset Layout
          </button>
          <button
            onClick={onBack}
            style={{
              background: 'rgba(99, 102, 241, 0.15)',
              border: '1px solid #6366f1',
              color: '#a5b4fc',
              padding: '8px 16px',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '0.85rem',
              fontWeight: 'bold',
              outline: 'none'
            }}
          >
            ← Back to Configurator
          </button>
        </div>
      </div>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'row' }}>
        <div style={{ width: '280px', background: '#111827', borderRight: '1px solid #1f2937', padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <h3 style={{ margin: '0', fontSize: '0.95rem', letterSpacing: '0.05em', textTransform: 'uppercase', color: '#818cf8' }}>Coordinates</h3>
          <div style={{ background: '#1f2937', padding: '12px', borderRadius: '8px', border: '1px solid #374151' }}>
            <div style={{ fontSize: '0.8rem', color: '#9ca3af', fontWeight: 'bold' }}>Square 1 (Blue)</div>
            <div style={{ fontSize: '0.85rem', marginTop: '4px', fontFamily: 'monospace' }}>{() => `X: ${Math.round(state.sq1X)}px`}</div>
            <div style={{ fontSize: '0.85rem', fontFamily: 'monospace' }}>{() => `Y: ${Math.round(state.sq1Y)}px`}</div>
          </div>
          <div style={{ background: '#1f2937', padding: '12px', borderRadius: '8px', border: '1px solid #374151' }}>
            <div style={{ fontSize: '0.8rem', color: '#9ca3af', fontWeight: 'bold' }}>Square 2 (Green)</div>
            <div style={{ fontSize: '0.85rem', marginTop: '4px', fontFamily: 'monospace' }}>{() => `X: ${Math.round(state.sq2X)}px`}</div>
            <div style={{ fontSize: '0.85rem', fontFamily: 'monospace' }}>{() => `Y: ${Math.round(state.sq2Y)}px`}</div>
          </div>
          <div style={{ fontSize: '0.8rem', color: '#9ca3af', lineHeight: '1.4', marginTop: '10px' }}>
            <strong>Note:</strong> By default, they are rendered exactly adjacent (Square 1 at 150, 150; Square 2 at 250, 150) with width 100px. Drag them to test overlap, canvas scaling, or rendering precision.
          </div>

          <h3 style={{ margin: '10px 0 0 0', fontSize: '0.95rem', letterSpacing: '0.05em', textTransform: 'uppercase', color: '#818cf8' }}>Boolean Operations</h3>
          <button
            onClick={() => { state.isMerged = !state.isMerged; }}
            style={() => ({
              background: state.isMerged ? 'rgba(16, 185, 129, 0.2)' : 'rgba(79, 70, 229, 0.2)',
              border: '1px solid ' + (state.isMerged ? '#10b981' : '#6366f1'),
              color: state.isMerged ? '#34d399' : '#a5b4fc',
              padding: '8px 16px',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '0.85rem',
              fontWeight: 'bold',
              outline: 'none',
              width: '100%',
              textAlign: 'center',
            })}
          >
            {() => (state.isMerged ? 'Split Squares' : 'Merge Squares')}
          </button>
        </div>

        <div ref={(el) => { containerEl = el; }} style={{ flex: 1, position: 'relative', overflow: 'hidden', backgroundColor: '#111318' }} />
      </div>
    </div>
  );
}
