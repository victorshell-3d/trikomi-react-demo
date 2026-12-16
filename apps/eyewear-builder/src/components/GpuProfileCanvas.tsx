import React, { useEffect, useRef } from 'react';
import { observer } from 'mobx-react-lite';
import {
  GpuProfileController,
  type GpuBezierFill,
  type GpuFillPolygon,
  type GpuOverlayHelpers,
  type GpuProfileControllerProps,
  type GpuVectorShape
} from '@trikomi/core';
import {
  eyewearStore,
  mirrorPathPoints,
  sampleClosedBezierPolygon,
  type ShapeKind
} from '@trikomi/core/eyewear';

function getRimCenterX(): number {
  return (
    eyewearStore.presetRimCenterX ??
    eyewearStore.bridgeWidth * 0.5 + eyewearStore.rimThickness + eyewearStore.lensWidth * 0.5
  );
}

const toolbarBtnStyle: React.CSSProperties = {
  padding: '4px 9px',
  borderRadius: 6,
  border: '1px solid rgba(148,163,184,0.25)',
  background: 'rgba(15,23,42,0.85)',
  color: '#e2e8f0',
  fontSize: 12,
  cursor: 'pointer'
};

export const GpuProfileCanvas: React.FC = observer(() => {
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<GpuProfileController | null>(null);

  const rimCenterX = getRimCenterX();
  const isSingleLens = eyewearStore.frameMode === 'monoshield' || Math.abs(rimCenterX) < 1e-4;
  const leftLensPts = mirrorPathPoints(eyewearStore.lensPoints);
  const leftFramePts = mirrorPathPoints(eyewearStore.framePoints);
  const rightLensPoly = sampleClosedBezierPolygon(eyewearStore.lensPoints);
  const leftLensPoly = sampleClosedBezierPolygon(leftLensPts);

  const fillPolygons: GpuFillPolygon[] = isSingleLens
    ? [
        {
          points: rightLensPoly,
          fill: eyewearStore.lensTint,
          fillAlpha: eyewearStore.lensOpacity
        }
      ]
    : [
        {
          points: leftLensPoly,
          offsetX: -rimCenterX,
          fill: eyewearStore.lensTint,
          fillAlpha: eyewearStore.lensOpacity
        },
        {
          points: rightLensPoly,
          offsetX: rimCenterX,
          fill: eyewearStore.lensTint,
          fillAlpha: eyewearStore.lensOpacity
        }
      ];

  const clipBelowWorldY =
    eyewearStore.frameCrop > 0 && eyewearStore.frameMode !== 'rimless'
      ? (() => {
          const minY = Math.min(...eyewearStore.framePoints.map((p) => p.y));
          const maxY = Math.max(...eyewearStore.framePoints.map((p) => p.y));
          return minY + (maxY - minY) * eyewearStore.frameCrop;
        })()
      : undefined;

  const bezierFills: GpuBezierFill[] = [];
  if (eyewearStore.frameMode !== 'rimless') {
    const fullOuterContour = [...eyewearStore.framePoints, ...leftFramePts.slice(1, -1)];
    bezierFills.push({
      contours: [{ points: fullOuterContour, closed: true }],
      holes: isSingleLens
        ? eyewearStore.frameMode === 'monoshield'
          ? [{ points: rightLensPoly, closed: true }]
          : undefined
        : [
            { points: rightLensPoly, offsetX: rimCenterX, closed: true },
            { points: leftLensPoly, offsetX: -rimCenterX, closed: true }
          ],
      fill: eyewearStore.frameColor,
      fillAlpha: 0.85,
      fillRule: 'evenodd',
      clipBelowWorldY
    });
  }

  if (
    eyewearStore.frameMode === 'double-bridge' &&
    eyewearStore.upperBridgePoints &&
    eyewearStore.upperBridgePoints.length >= 3
  ) {
    bezierFills.push({
      contours: [{ points: eyewearStore.upperBridgePoints, closed: true }],
      fill: '#f59e0b',
      fillAlpha: 0.6,
      stroke: '#fbbf24',
      strokeWidth: 1.5,
      clipBelowWorldY
    });
  }

  const shapes: GpuVectorShape[] = [
    ...(!isSingleLens
      ? [
          {
            id: 'lens-left',
            points: leftLensPts,
            offsetX: -rimCenterX,
            closed: true,
            stroke: '#38bdf8',
            strokeWidth: 1.75
          } satisfies GpuVectorShape
        ]
      : []),
    {
      id: 'lens',
      points: eyewearStore.lensPoints,
      offsetX: isSingleLens ? 0 : rimCenterX,
      closed: true,
      editable: true,
      stroke: '#38bdf8',
      strokeWidth: 2,
      handleColor: '#38bdf8'
    },
    {
      id: 'frame-left',
      points: leftFramePts,
      closed: false,
      stroke: 'rgba(168, 85, 247, 0.75)',
      strokeWidth: 1.75
    },
    {
      id: 'frame',
      points: eyewearStore.framePoints,
      closed: false,
      editable: true,
      stroke: '#a855f7',
      strokeWidth: 2,
      handleColor: '#a855f7',
      lockedIndices: [0, eyewearStore.framePoints.length - 1],
      clampX: (x) => Math.max(0, x)
    }
  ];

  const defaultTX =
    Math.max(...eyewearStore.framePoints.map((p) => p.x)) - eyewearStore.rimThickness * 0.85 * 0.5;
  const tX = eyewearStore.templeJoint?.x ?? defaultTX;
  const tY = eyewearStore.templeJoint?.y ?? eyewearStore.lensHeight * 0.18;

  const onRenderOverlay =
    eyewearStore.frameMode === 'rimless' && rightLensPoly.length >= 3
      ? (ctx: CanvasRenderingContext2D, { toScreen }: GpuOverlayHelpers) => {
          const minLy = Math.min(...rightLensPoly.map((p) => p.y));
          const maxLy = Math.max(...rightLensPoly.map((p) => p.y));
          const lowY = minLy + (maxLy - minLy) * 0.25;
          const highY = minLy + (maxLy - minLy) * 0.82;
          let nasalPt = rightLensPoly[0];
          let bestNasal = Infinity;
          let tempPt = rightLensPoly[0];
          let bestTemp = -Infinity;
          const targetTempY = eyewearStore.templeJoint?.y ?? 4;
          for (const p of rightLensPoly) {
            if (p.y >= lowY && p.y <= highY) {
              const s = p.x + Math.abs(p.y - 4) * 0.25;
              if (s < bestNasal) {
                bestNasal = s;
                nasalPt = p;
              }
            }
            const ts = p.x - Math.abs(p.y - targetTempY) * 0.35;
            if (ts > bestTemp) {
              bestTemp = ts;
              tempPt = p;
            }
          }

          const rNasal = toScreen(rimCenterX + nasalPt.x, nasalPt.y);
          const lNasal = toScreen(-(rimCenterX + nasalPt.x), nasalPt.y);
          const midArch = toScreen(0, nasalPt.y + 3.2);
          ctx.beginPath();
          ctx.moveTo(lNasal.x, lNasal.y);
          ctx.quadraticCurveTo(midArch.x, midArch.y, rNasal.x, rNasal.y);
          ctx.strokeStyle = eyewearStore.frameColor;
          ctx.lineWidth = 3.5;
          ctx.stroke();

          [-1, 1].forEach((side) => {
            const tEdge = toScreen(side * (rimCenterX + tempPt.x), tempPt.y);
            const tJoint = toScreen(
              side * (eyewearStore.templeJoint?.x ?? rimCenterX + tempPt.x + 2.5),
              eyewearStore.templeJoint?.y ?? tempPt.y
            );
            ctx.beginPath();
            ctx.moveTo(tEdge.x, tEdge.y);
            ctx.lineTo(tJoint.x, tJoint.y);
            ctx.strokeStyle = eyewearStore.frameColor;
            ctx.lineWidth = 3;
            ctx.stroke();

            const drillCoords = [
              { x: side * (rimCenterX + nasalPt.x + 1.8), y: nasalPt.y },
              { x: side * (rimCenterX + tempPt.x - 1.8), y: tempPt.y }
            ];
            drillCoords.forEach((dc) => {
              [-1.3, 1.3].forEach((dy) => {
                const sp = toScreen(dc.x, dc.y + dy);
                ctx.beginPath();
                ctx.arc(sp.x, sp.y, 2.5, 0, Math.PI * 2);
                ctx.fillStyle = '#fbbf24';
                ctx.fill();
              });
            });
          });
        }
      : undefined;

  const controllerProps: GpuProfileControllerProps = {
    shapes,
    fillPolygons,
    bezierFills,
    markers: [
      {
        id: 'temple-joint',
        x: tX,
        y: tY,
        radius: 6,
        fill: '#f43f5e',
        stroke: '#ffffff',
        strokeWidth: 1.5,
        draggable: true
      }
    ],
    unitScale: 180,
    minZoom: 0.3,
    maxZoom: 6.0,
    onRenderOverlay,
    onDragPoint: (shapeId, index, _part, patch) => {
      if (shapeId === 'lens' || shapeId === 'frame') {
        eyewearStore.updatePoint(shapeId as ShapeKind, index, patch);
      }
    },
    onEndDrag: () => eyewearStore.pushHistory(),
    onInsertPoint: (shapeId, afterIndex, x, y) => {
      if (shapeId === 'lens' || shapeId === 'frame') {
        eyewearStore.insertPoint(shapeId as ShapeKind, afterIndex, x, y);
      }
    },
    onRemovePoint: (shapeId, index) => {
      if (shapeId === 'lens' || shapeId === 'frame') {
        eyewearStore.removePoint(shapeId as ShapeKind, index);
      }
    },
    onSetHandleMode: (shapeId, index, mode) => {
      if (shapeId === 'lens' || shapeId === 'frame') {
        eyewearStore.setHandleMode(shapeId as ShapeKind, index, mode);
      }
    },
    onDragMarker: (markerId, x, y) => {
      if (markerId === 'temple-joint') {
        eyewearStore.setTempleJoint({ x: Math.max(10, x), y });
      }
    }
  };

  useEffect(() => {
    if (!glCanvasRef.current || !overlayRef.current) return;
    const controller = new GpuProfileController(glCanvasRef.current, overlayRef.current, controllerProps);
    controllerRef.current = controller;
    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    controllerRef.current?.updateProps(controllerProps);
  });

  // Subscribe MobX to observable fields rendered in the 2D canvas
  void eyewearStore.pointsVersion;
  void eyewearStore.frameMode;
  void eyewearStore.frameColor;
  void eyewearStore.lensTint;
  void eyewearStore.lensOpacity;
  void eyewearStore.frameCrop;
  void eyewearStore.bridgeWidth;
  void eyewearStore.rimThickness;
  void eyewearStore.lensWidth;
  void eyewearStore.lensHeight;
  void eyewearStore.presetRimCenterX;
  void eyewearStore.templeJoint;
  void eyewearStore.upperBridgePoints;

  return (
    <div className="pane pane-left">
      <div className="pane-label">2D Frame &amp; Slice Editor</div>
      <div style={{ position: 'absolute', top: 12, right: 12, zIndex: 10, display: 'flex', gap: 6 }}>
        <button type="button" onClick={() => controllerRef.current?.zoomBy(0.85)} style={toolbarBtnStyle}>
          -
        </button>
        <button type="button" onClick={() => controllerRef.current?.zoomBy(1.15)} style={toolbarBtnStyle}>
          +
        </button>
        <button
          type="button"
          onClick={() => controllerRef.current?.resetView()}
          style={{ ...toolbarBtnStyle, fontSize: 11 }}
        >
          Reset View
        </button>
      </div>
      <canvas ref={glCanvasRef} style={{ width: '100%', height: '100%', display: 'block' }} />
      <canvas
        ref={overlayRef}
        onContextMenu={(e) => {
          e.preventDefault();
          controllerRef.current?.handleContextMenu(e.clientX, e.clientY);
        }}
        onPointerDown={(e) => {
          const captured = controllerRef.current?.handlePointerDown(e.clientX, e.clientY, e.button, {
            ctrlKey: e.ctrlKey,
            shiftKey: e.shiftKey,
            altKey: e.altKey
          });
          if (captured) e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => controllerRef.current?.handlePointerMove(e.clientX, e.clientY)}
        onPointerUp={() => controllerRef.current?.handlePointerUp()}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          display: 'block',
          cursor: 'crosshair',
          zIndex: 5
        }}
      />
    </div>
  );
});
