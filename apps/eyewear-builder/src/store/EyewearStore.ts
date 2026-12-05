import { makeAutoObservable } from 'mobx';

export interface Point2D {
  x: number;
  y: number;
}

export type ShapeKind = 'lens' | 'bridge' | 'temple';

export interface EyewearParams {
  lensWidth: number;      // mm (38 - 64)
  lensHeight: number;     // mm (28 - 54)
  bridgeWidth: number;    // mm (12 - 26)
  rimThickness: number;   // mm (1.8 - 6.0)
  templeLength: number;   // mm (120 - 160)
  cornerRadius: number;   // 0.05 - 0.50
  frameColor: string;
  lensTint: string;
  lensOpacity: number;    // 0.05 - 0.90
  lensPoints: Point2D[];
  bridgePoints: Point2D[];
  templePoints: Point2D[];
}

function createDefaultLensPoints(w: number, h: number, cornerRadius = 0.28): Point2D[] {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const r = Math.min(hw, hh) * Math.min(0.48, Math.max(0.05, cornerRadius));
  const pts: Point2D[] = [];
  const segs = 4; // 4 segments per rounded corner -> 16 smooth points
  const corners = [
    { cx: hw - r, cy: hh - r, start: 0 },
    { cx: -hw + r, cy: hh - r, start: Math.PI * 0.5 },
    { cx: -hw + r, cy: -hh + r, start: Math.PI },
    { cx: hw - r, cy: -hh + r, start: Math.PI * 1.5 }
  ];
  for (const c of corners) {
    for (let i = 0; i <= segs; i++) {
      const a = c.start + (i / segs) * (Math.PI * 0.5);
      pts.push({ x: c.cx + Math.cos(a) * r, y: c.cy + Math.sin(a) * r });
    }
  }
  return pts;
}

function createDefaultBridgePoints(w: number, rimT: number): Point2D[] {
  const hw = w * 0.5;
  const hh = Math.max(2.0, rimT * 0.65);
  return [
    { x: -hw, y: hh },
    { x: 0, y: hh * 1.15 },
    { x: hw, y: hh },
    { x: hw, y: -hh },
    { x: 0, y: -hh * 0.8 },
    { x: -hw, y: -hh }
  ];
}

function createDefaultTemplePoints(len: number, rimT: number): Point2D[] {
  const templeH = rimT * 1.15;
  const halfH = templeH * 0.5;
  const straightL = len * 0.72;
  const tipDrop = len * 0.22;

  const quad = (p0: Point2D, p1: Point2D, p2: Point2D, t: number): Point2D => {
    const u = 1 - t;
    return {
      x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
      y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y
    };
  };

  const pts: Point2D[] = [
    { x: 0, y: halfH },
    { x: straightL, y: halfH }
  ];
  const curveSegs = 10;
  for (let i = 1; i <= curveSegs; i++) {
    pts.push(quad({ x: straightL, y: halfH }, { x: len * 0.92, y: halfH }, { x: len, y: -tipDrop }, i / curveSegs));
  }
  pts.push({ x: len - templeH * 0.9, y: -tipDrop - templeH * 0.2 });
  for (let i = 1; i <= curveSegs; i++) {
    pts.push(
      quad(
        { x: len - templeH * 0.9, y: -tipDrop - templeH * 0.2 },
        { x: len * 0.86, y: -halfH },
        { x: straightL, y: -halfH },
        i / curveSegs
      )
    );
  }
  pts.push({ x: 0, y: -halfH });
  return pts;
}

class EyewearStore {
  lensWidth = 50;
  lensHeight = 42;
  bridgeWidth = 18;
  rimThickness = 3.2;
  templeLength = 142;
  cornerRadius = 0.28;
  frameColor = '#1e293b';
  lensTint = '#38bdf8';
  lensOpacity = 0.3;

  lensPoints: Point2D[] = createDefaultLensPoints(50, 42, 0.28);
  bridgePoints: Point2D[] = createDefaultBridgePoints(18, 3.2);
  templePoints: Point2D[] = createDefaultTemplePoints(142, 3.2);
  pointsVersion = 0;

  private history: Omit<EyewearParams, 'cornerRadius'>[] = [];
  private historyIndex = -1;

  constructor() {
    makeAutoObservable(this);
    this.pushHistory();
  }

  private createSnapshot(): Omit<EyewearParams, 'cornerRadius'> {
    return {
      lensWidth: this.lensWidth,
      lensHeight: this.lensHeight,
      bridgeWidth: this.bridgeWidth,
      rimThickness: this.rimThickness,
      templeLength: this.templeLength,
      frameColor: this.frameColor,
      lensTint: this.lensTint,
      lensOpacity: this.lensOpacity,
      lensPoints: this.lensPoints.map((p) => ({ ...p })),
      bridgePoints: this.bridgePoints.map((p) => ({ ...p })),
      templePoints: this.templePoints.map((p) => ({ ...p }))
    };
  }

  private applySnapshot(s: Omit<EyewearParams, 'cornerRadius'>) {
    this.lensWidth = s.lensWidth;
    this.lensHeight = s.lensHeight;
    this.bridgeWidth = s.bridgeWidth;
    this.rimThickness = s.rimThickness;
    this.templeLength = s.templeLength;
    this.frameColor = s.frameColor;
    this.lensTint = s.lensTint;
    this.lensOpacity = s.lensOpacity;
    this.lensPoints = s.lensPoints.map((p) => ({ ...p }));
    this.bridgePoints = s.bridgePoints.map((p) => ({ ...p }));
    this.templePoints = s.templePoints.map((p) => ({ ...p }));
    this.pointsVersion++;
  }

  get canUndo() {
    return this.historyIndex > 0;
  }

  get canRedo() {
    return this.historyIndex < this.history.length - 1;
  }

  pushHistory() {
    const snap = this.createSnapshot();
    this.history = this.history.slice(0, this.historyIndex + 1);
    this.history.push(snap);
    if (this.history.length > 50) {
      this.history.shift();
    } else {
      this.historyIndex++;
    }
  }

  undo() {
    if (!this.canUndo) return;
    this.historyIndex--;
    this.applySnapshot(this.history[this.historyIndex]);
  }

  redo() {
    if (!this.canRedo) return;
    this.historyIndex++;
    this.applySnapshot(this.history[this.historyIndex]);
  }

  setParam<K extends keyof EyewearParams>(key: K, value: EyewearParams[K]) {
    if (key === 'lensWidth' && typeof value === 'number' && this.lensWidth > 0) {
      const sx = value / this.lensWidth;
      this.lensPoints = this.lensPoints.map((p) => ({ x: p.x * sx, y: p.y }));
    } else if (key === 'lensHeight' && typeof value === 'number' && this.lensHeight > 0) {
      const sy = value / this.lensHeight;
      this.lensPoints = this.lensPoints.map((p) => ({ x: p.x, y: p.y * sy }));
    } else if (key === 'bridgeWidth' && typeof value === 'number' && this.bridgeWidth > 0) {
      const sx = value / this.bridgeWidth;
      this.bridgePoints = this.bridgePoints.map((p) => ({ x: p.x * sx, y: p.y }));
    } else if (key === 'templeLength' && typeof value === 'number' && this.templeLength > 0) {
      const sx = value / this.templeLength;
      this.templePoints = this.templePoints.map((p) => ({ x: p.x * sx, y: p.y }));
    }
    (this as EyewearParams)[key] = value;
    this.pointsVersion++;
  }

  updatePoint(shape: ShapeKind, index: number, pt: Point2D) {
    if (shape === 'lens' && this.lensPoints[index]) {
      this.lensPoints[index] = pt;
      this.pointsVersion++;
    } else if (shape === 'bridge' && this.bridgePoints[index]) {
      this.bridgePoints[index] = pt;
      this.pointsVersion++;
    } else if (shape === 'temple' && this.templePoints[index]) {
      this.templePoints[index] = pt;
      this.pointsVersion++;
    }
  }

  resetDefaults() {
    this.lensWidth = 50;
    this.lensHeight = 42;
    this.bridgeWidth = 18;
    this.rimThickness = 3.2;
    this.templeLength = 142;
    this.cornerRadius = 0.28;
    this.frameColor = '#1e293b';
    this.lensTint = '#38bdf8';
    this.lensOpacity = 0.3;
    this.lensPoints = createDefaultLensPoints(50, 42, 0.28);
    this.bridgePoints = createDefaultBridgePoints(18, 3.2);
    this.templePoints = createDefaultTemplePoints(142, 3.2);
    this.pointsVersion++;
    this.pushHistory();
  }
}

export const eyewearStore = new EyewearStore();
