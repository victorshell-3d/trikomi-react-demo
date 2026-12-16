import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as THREE from 'three';
import { ThreeViewer, OrbitControlsPlugin, GridHelperPlugin, viewerStore } from '@trikomi/core';
import { LoftBuilder, circleProfile, ovalProfile, rectProfile, type PathPoint } from '@trikomi/core/eyewear';
import { VectorCanvas, type VectorLayer } from './components/VectorCanvas';
import './index.css';

const loftBuilder = new LoftBuilder();

const DEFAULT_SPINE: PathPoint[] = [
  { x: -70, y: 8, type: 'corner', inDx: 0, inDy: 0, outDx: 0, outDy: 0 },
  { x: -10, y: 8, type: 'smooth', inDx: -12, inDy: 0, outDx: 12, outDy: 0 },
  { x: 35, y: 5, type: 'smooth', inDx: -10, inDy: 2, outDx: 12, outDy: -4 },
  { x: 68, y: -18, type: 'corner', inDx: 0, inDy: 0, outDx: 0, outDy: 0 }
];

const DEFAULT_TOP_SPINE: PathPoint[] = [
  { x: -70, y: 0, type: 'corner', inDx: 0, inDy: 0, outDx: 0, outDy: 0 },
  { x: -10, y: 4, type: 'smooth', inDx: -12, inDy: 0, outDx: 12, outDy: 0 },
  { x: 35, y: 2, type: 'smooth', inDx: -10, inDy: 1, outDx: 12, outDy: -2 },
  { x: 68, y: -6, type: 'corner', inDx: 0, inDy: 0, outDx: 0, outDy: 0 }
];

const LoftPrototypeApp: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<ThreeViewer | null>(null);
  const meshRef = useRef<THREE.Mesh | null>(null);
  const helpersRef = useRef<THREE.Group | null>(null);
  const canvas2dRef = useRef<HTMLCanvasElement | null>(null);
  const dragIdxRef = useRef<number | null>(null);

  const [spinePts, setSpinePts] = useState<PathPoint[]>(DEFAULT_SPINE);
  const [topSpinePts, setTopSpinePts] = useState<PathPoint[]>(DEFAULT_TOP_SPINE);
  const [showHelpers, setShowHelpers] = useState(true);
  const [wireframe, setWireframe] = useState(false);
  const [startW, setStartW] = useState(0.035);
  const [midRx, setMidRx] = useState(0.018);
  const [midRy, setMidRy] = useState(0.023);
  const [endR, setEndR] = useState(0.023);

  // Initialize 3D Viewer
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const viewer = new ThreeViewer(container, viewerStore);
    viewerRef.current = viewer;

    viewer.addPlugin(new OrbitControlsPlugin());
    viewer.addPlugin(new GridHelperPlugin());

    viewer.scene.background = new THREE.Color('#0d131f');
    viewer.camera.position.set(1.1, 0.5, 1.3);

    const ambient = new THREE.AmbientLight(0xffffff, 0.8);
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(2, 3, 2);
    const rim = new THREE.DirectionalLight(0x38bdf8, 0.9);
    rim.position.set(-2, 1, -2);
    viewer.scene.add(ambient, key, rim);

    return () => {
      viewer.dispose();
      viewerRef.current = null;
    };
  }, []);

  // Update 3D Loft + Helpers
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;

    if (meshRef.current) {
      viewer.scene.remove(meshRef.current);
      meshRef.current.geometry.dispose();
      (meshRef.current.material as THREE.Material).dispose();
    }
    if (helpersRef.current) {
      viewer.scene.remove(helpersRef.current);
      helpersRef.current.traverse((o) => {
        if (o instanceof THREE.Line) {
          o.geometry.dispose();
          (o.material as THREE.Material).dispose();
        }
      });
      helpersRef.current = null;
    }

    const spine: THREE.Vector3[] = [];
    for (let i = 0; i < spinePts.length - 1; i++) {
      const a = spinePts[i];
      const b = spinePts[i + 1];
      const ta = topSpinePts[Math.min(i, topSpinePts.length - 1)] ?? { y: 0, inDx: 0, inDy: 0, outDx: 0, outDy: 0 };
      const tb = topSpinePts[Math.min(i + 1, topSpinePts.length - 1)] ?? { y: 0, inDx: 0, inDy: 0, outDx: 0, outDy: 0 };

      const hasHandles =
        a.outDx !== 0 || a.outDy !== 0 || b.inDx !== 0 || b.inDy !== 0 ||
        ta.outDy !== 0 || tb.inDy !== 0;

      const p0 = new THREE.Vector3(ta.y * 0.01, a.y * 0.01, -a.x * 0.01);
      const p3 = new THREE.Vector3(tb.y * 0.01, b.y * 0.01, -b.x * 0.01);

      if (hasHandles) {
        const p1 = new THREE.Vector3((ta.y + ta.outDy) * 0.01, (a.y + a.outDy) * 0.01, -(a.x + a.outDx) * 0.01);
        const p2 = new THREE.Vector3((tb.y + tb.inDy) * 0.01, (b.y + b.inDy) * 0.01, -(b.x + b.inDx) * 0.01);
        const bez = new THREE.CubicBezierCurve3(p0, p1, p2, p3);
        const pts = bez.getPoints(16);
        spine.push(...(i === 0 ? pts : pts.slice(1)));
      } else {
        if (i === 0) spine.push(p0);
        spine.push(p3);
      }
    }

    const keyframes = [
      { t: 0, points: rectProfile(startW, startW * 1.3, 24) },
      { t: 0.5, points: ovalProfile(midRx, midRy, 24) },
      { t: 1, points: circleProfile(endR, 24) }
    ];

    const geo = loftBuilder.buildLoftGeometry(spine, keyframes);
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#38bdf8'),
      roughness: 0.28,
      metalness: 0.2,
      wireframe,
      transparent: showHelpers && !wireframe,
      opacity: showHelpers && !wireframe ? 0.55 : 1.0
    });
    const mesh = new THREE.Mesh(geo, mat);
    meshRef.current = mesh;
    viewer.scene.add(mesh);

    if (showHelpers) {
      const helperGroup = new THREE.Group();
      const tangents = spine.map((_, i) =>
        new THREE.Vector3()
          .subVectors(spine[Math.min(spine.length - 1, i + 1)], spine[Math.max(0, i - 1)])
          .normalize()
      );
      let normal = new THREE.Vector3(0, 1, 0);
      if (Math.abs(normal.dot(tangents[0])) > 0.95) normal = new THREE.Vector3(1, 0, 0);
      const binormal = new THREE.Vector3().crossVectors(tangents[0], normal).normalize();
      normal = new THREE.Vector3().crossVectors(binormal, tangents[0]).normalize();

      const frames: { pos: THREE.Vector3; n: THREE.Vector3; b: THREE.Vector3 }[] = [];
      for (let i = 0; i < spine.length; i++) {
        if (i > 0) {
          const rotAxis = new THREE.Vector3().crossVectors(tangents[i - 1], tangents[i]);
          const sinA = rotAxis.length();
          if (sinA > 1e-6) {
            rotAxis.normalize();
            normal.applyAxisAngle(rotAxis, Math.asin(Math.min(1, sinA))).normalize();
          }
          binormal.crossVectors(tangents[i], normal).normalize();
        }
        frames.push({ pos: spine[i], n: normal.clone(), b: binormal.clone() });
      }

      keyframes.forEach((kf) => {
        const idx = Math.round(kf.t * (spine.length - 1));
        const f = frames[idx];
        const scale = 3.0;
        const ringPts = kf.points.map(
          (p) =>
            new THREE.Vector3(
              f.pos.x + (f.b.x * p.x + f.n.x * p.y) * scale,
              f.pos.y + (f.b.y * p.x + f.n.y * p.y) * scale,
              f.pos.z + (f.b.z * p.x + f.n.z * p.y) * scale
            )
        );
        const lineGeo = new THREE.BufferGeometry().setFromPoints([...ringPts, ringPts[0]]);
        const lineMat = new THREE.LineBasicMaterial({ color: '#ffffff' });
        helperGroup.add(new THREE.Line(lineGeo, lineMat));
      });

      helpersRef.current = helperGroup;
      viewer.scene.add(helperGroup);
    }
  }, [spinePts, topSpinePts, startW, midRx, midRy, endR, showHelpers, wireframe]);

  const vectorLayers: VectorLayer[] = [
    {
      id: 'spine',
      points: spinePts,
      offsetX: 0,
      offsetY: 34,
      color: '#10b981',
      closed: false,
      editable: true
    },
    {
      id: 'spine-top',
      points: topSpinePts,
      offsetX: 0,
      offsetY: -4,
      color: '#f59e0b',
      closed: false,
      editable: true
    },
    {
      id: 'prof-start',
      points: rectProfile(startW * 400, startW * 520, 24).map((p) => ({ ...p, type: 'corner' as const, inDx: 0, inDy: 0, outDx: 0, outDy: 0 })),
      offsetX: -45,
      offsetY: -32,
      color: '#f59e0b',
      fill: '#f59e0b',
      fillAlpha: 0.2,
      closed: true,
      editable: false
    },
    {
      id: 'prof-mid',
      points: ovalProfile(midRx * 400, midRy * 400, 24).map((p) => ({ ...p, type: 'corner' as const, inDx: 0, inDy: 0, outDx: 0, outDy: 0 })),
      offsetX: 0,
      offsetY: -32,
      color: '#38bdf8',
      fill: '#38bdf8',
      fillAlpha: 0.2,
      closed: true,
      editable: false
    },
    {
      id: 'prof-end',
      points: circleProfile(endR * 400, 24).map((p) => ({ ...p, type: 'corner' as const, inDx: 0, inDy: 0, outDx: 0, outDy: 0 })),
      offsetX: 45,
      offsetY: -32,
      color: '#f43f5e',
      fill: '#f43f5e',
      fillAlpha: 0.2,
      closed: true,
      editable: false
    }
  ];

  return (
    <div className="builder-shell">
      <header className="builder-header">
        <div className="builder-title">
          <span>LoftBuilder Prototype (Path + Variable Profiles)</span>
          <span className="builder-badge">Rect → Oval → Circle</span>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <button
            type="button"
            onClick={() => setWireframe((v) => !v)}
            style={{
              padding: '5px 12px',
              borderRadius: '6px',
              border: '1px solid #334155',
              background: wireframe ? '#0284c7' : '#1e293b',
              color: '#e2e8f0',
              fontSize: '12px',
              cursor: 'pointer'
            }}
          >
            {wireframe ? 'Wireframe: ON' : 'Wireframe: OFF'}
          </button>
          <button
            type="button"
            onClick={() => setShowHelpers((v) => !v)}
            style={{
              padding: '5px 12px',
              borderRadius: '6px',
              border: '1px solid #334155',
              background: showHelpers ? '#0284c7' : '#1e293b',
              color: '#e2e8f0',
              fontSize: '12px',
              cursor: 'pointer'
            }}
          >
            {showHelpers ? 'Hide Profile Helpers' : 'Show Profile Helpers'}
          </button>
          <a
            href="./index.html"
            style={{
              padding: '5px 12px',
              borderRadius: '6px',
              border: '1px solid #334155',
              background: '#1e293b',
              color: '#e2e8f0',
              fontSize: '12px',
              textDecoration: 'none'
            }}
          >
            Back to Builder
          </a>
        </div>
      </header>
      <main className="builder-split">
        <div className="pane pane-left" style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ flex: 1, minHeight: 0, borderBottom: '1px solid #1f2937' }}>
            <VectorCanvas
              layers={vectorLayers.filter((l) => l.id !== 'spine-top').map((l) => (l.id === 'spine' ? { ...l, offsetY: 16 } : l))}
              label="Side View (Y vs Z) + Profiles | K/J/L: Handles"
              onUpdatePoint={(_, idx, patch) => {
                setSpinePts((prev) => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
              }}
              onInsertPoint={(_, afterIdx, x, y) => {
                setSpinePts((prev) => {
                  const next = [...prev];
                  next.splice(afterIdx + 1, 0, { x, y, type: 'corner', inDx: 0, inDy: 0, outDx: 0, outDy: 0 });
                  return next;
                });
              }}
              onRemovePoint={(_, idx) => {
                setSpinePts((prev) => (prev.length > 2 ? prev.filter((_, i) => i !== idx) : prev));
              }}
              onSetHandleMode={(_, idx, mode) => {
                setSpinePts((prev) => {
                  const pt = prev[idx];
                  if (!pt) return prev;
                  const pPrev = prev[Math.max(0, idx - 1)];
                  const pNext = prev[Math.min(prev.length - 1, idx + 1)];
                  let updated: PathPoint;
                  if (mode === 'none') {
                    const hasAny = pt.inDx !== 0 || pt.inDy !== 0 || pt.outDx !== 0 || pt.outDy !== 0;
                    if (hasAny) {
                      updated = { ...pt, type: 'corner', inDx: 0, inDy: 0, outDx: 0, outDy: 0 };
                    } else {
                      const tx = (pNext.x - pPrev.x) * 0.2;
                      const ty = (pNext.y - pPrev.y) * 0.2;
                      updated = { ...pt, type: 'smooth', inDx: -tx, inDy: -ty, outDx: tx, outDy: ty };
                    }
                  } else if (mode === 'in') {
                    const inDx = pt.inDx || pt.inDy ? pt.inDx : (pPrev.x - pt.x) * 0.25;
                    const inDy = pt.inDx || pt.inDy ? pt.inDy : (pPrev.y - pt.y) * 0.25;
                    updated = { ...pt, type: 'corner', inDx, inDy, outDx: 0, outDy: 0 };
                  } else {
                    const outDx = pt.outDx || pt.outDy ? pt.outDx : (pNext.x - pt.x) * 0.25;
                    const outDy = pt.outDx || pt.outDy ? pt.outDy : (pNext.y - pt.y) * 0.25;
                    updated = { ...pt, type: 'corner', inDx: 0, inDy: 0, outDx, outDy };
                  }
                  return prev.map((p, i) => (i === idx ? updated : p));
                });
              }}
            />
          </div>
          <div style={{ flex: 1, minHeight: 0, paddingBottom: '68px' }}>
            <VectorCanvas
              layers={[{ id: 'spine-top', points: topSpinePts, offsetX: 0, offsetY: 12, color: '#f59e0b', closed: false, editable: true }]}
              label="Top View (X vs Z) — Temple Bow | K/J/L: Handles"
              onUpdatePoint={(_, idx, patch) => {
                setTopSpinePts((prev) => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
              }}
              onInsertPoint={(_, afterIdx, x, y) => {
                setTopSpinePts((prev) => {
                  const next = [...prev];
                  next.splice(afterIdx + 1, 0, { x, y, type: 'corner', inDx: 0, inDy: 0, outDx: 0, outDy: 0 });
                  return next;
                });
              }}
              onRemovePoint={(_, idx) => {
                setTopSpinePts((prev) => (prev.length > 2 ? prev.filter((_, i) => i !== idx) : prev));
              }}
              onSetHandleMode={(_, idx, mode) => {
                setTopSpinePts((prev) => {
                  const pt = prev[idx];
                  if (!pt) return prev;
                  const pPrev = prev[Math.max(0, idx - 1)];
                  const pNext = prev[Math.min(prev.length - 1, idx + 1)];
                  let updated: PathPoint;
                  if (mode === 'none') {
                    const hasAny = pt.inDx !== 0 || pt.inDy !== 0 || pt.outDx !== 0 || pt.outDy !== 0;
                    if (hasAny) {
                      updated = { ...pt, type: 'corner', inDx: 0, inDy: 0, outDx: 0, outDy: 0 };
                    } else {
                      const tx = (pNext.x - pPrev.x) * 0.2;
                      const ty = (pNext.y - pPrev.y) * 0.2;
                      updated = { ...pt, type: 'smooth', inDx: -tx, inDy: -ty, outDx: tx, outDy: ty };
                    }
                  } else if (mode === 'in') {
                    const inDx = pt.inDx || pt.inDy ? pt.inDx : (pPrev.x - pt.x) * 0.25;
                    const inDy = pt.inDx || pt.inDy ? pt.inDy : (pPrev.y - pt.y) * 0.25;
                    updated = { ...pt, type: 'corner', inDx, inDy, outDx: 0, outDy: 0 };
                  } else {
                    const outDx = pt.outDx || pt.outDy ? pt.outDx : (pNext.x - pt.x) * 0.25;
                    const outDy = pt.outDx || pt.outDy ? pt.outDy : (pNext.y - pt.y) * 0.25;
                    updated = { ...pt, type: 'corner', inDx: 0, inDy: 0, outDx, outDy };
                  }
                  return prev.map((p, i) => (i === idx ? updated : p));
                });
              }}
            />
          </div>
          <div className="controls-bar">
            <label className="control-item">
              <div className="control-item-row">
                <span>Start Rect (t=0)</span>
                <span className="control-value">{(startW * 100).toFixed(1)} mm</span>
              </div>
              <input type="range" min={0.015} max={0.06} step={0.002} value={startW} onChange={(e) => setStartW(parseFloat(e.target.value))} />
            </label>
            <label className="control-item">
              <div className="control-item-row">
                <span>Mid Oval Rx (t=0.5)</span>
                <span className="control-value">{(midRx * 100).toFixed(1)} mm</span>
              </div>
              <input type="range" min={0.01} max={0.05} step={0.002} value={midRx} onChange={(e) => setMidRx(parseFloat(e.target.value))} />
            </label>
            <label className="control-item">
              <div className="control-item-row">
                <span>Mid Oval Ry (t=0.5)</span>
                <span className="control-value">{(midRy * 100).toFixed(1)} mm</span>
              </div>
              <input type="range" min={0.01} max={0.06} step={0.002} value={midRy} onChange={(e) => setMidRy(parseFloat(e.target.value))} />
            </label>
            <label className="control-item">
              <div className="control-item-row">
                <span>End Circle (t=1)</span>
                <span className="control-value">{(endR * 100).toFixed(1)} mm</span>
              </div>
              <input type="range" min={0.01} max={0.05} step={0.002} value={endR} onChange={(e) => setEndR(parseFloat(e.target.value))} />
            </label>
          </div>
        </div>
        <div className="pane pane-right">
          <div className="pane-label">3D Lofted Temple (@trikomi/core)</div>
          <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
        </div>
      </main>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(<LoftPrototypeApp />);
