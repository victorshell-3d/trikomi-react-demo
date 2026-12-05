import { makeAutoObservable } from 'mobx';

export interface PathPoint {
  x: number;
  y: number;
  type: 'corner' | 'smooth';
  inDx: number;
  inDy: number;
  outDx: number;
  outDy: number;
}

export type ShapeKind = 'lens' | 'frame' | 'temple';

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
  frameCrop: number;      // 0.00 - 0.85 (crop frame from bottom)
  presetRimCenterX?: number | null;
  lensPoints: PathPoint[];
  framePoints: PathPoint[];
  templePoints: PathPoint[];
}

function cornerPt(x: number, y: number): PathPoint {
  return { x, y, type: 'corner', inDx: 0, inDy: 0, outDx: 0, outDy: 0 };
}

function smoothPt(x: number, y: number, inDx: number, inDy: number, outDx: number, outDy: number): PathPoint {
  return { x, y, type: 'smooth', inDx, inDy, outDx, outDy };
}

function createDefaultLensPoints(w: number, h: number, cornerRadius = 0.28): PathPoint[] {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const r = Math.min(hw, hh) * Math.min(0.48, Math.max(0.05, cornerRadius));
  const k = r * 0.55228; // cubic bezier circle approximation
  return [
    smoothPt(hw, hh - r, 0, -k, 0, k),
    smoothPt(hw - r, hh, k, 0, -k, 0),
    smoothPt(-hw + r, hh, k, 0, -k, 0),
    smoothPt(-hw, hh - r, 0, k, 0, -k),
    smoothPt(-hw, -hh + r, 0, k, 0, -k),
    smoothPt(-hw + r, -hh, -k, 0, k, 0),
    smoothPt(hw - r, -hh, -k, 0, k, 0),
    smoothPt(hw, -hh + r, 0, -k, 0, k)
  ];
}

function createDefaultBridgePoints(w: number, rimT: number): PathPoint[] {
  const hw = w * 0.5 + rimT * 0.12;
  const hh = Math.max(2.0, rimT * 0.65);
  return [
    cornerPt(-hw, hh),
    smoothPt(0, hh * 1.15, -hw * 0.35, 0, hw * 0.35, 0),
    cornerPt(hw, hh),
    cornerPt(hw, -hh),
    smoothPt(0, -hh * 0.8, hw * 0.35, 0, -hw * 0.35, 0),
    cornerPt(-hw, -hh)
  ];
}

function createDefaultTemplePoints(len: number, rimT: number): PathPoint[] {
  const templeH = rimT * 1.15;
  const halfH = templeH * 0.5;
  const straightL = len * 0.72;
  const tipDrop = len * 0.22;
  return [
    cornerPt(0, halfH),
    smoothPt(straightL, halfH, -len * 0.06, 0, len * 0.14, 0),
    cornerPt(len, -tipDrop),
    cornerPt(len - templeH * 0.9, -tipDrop - templeH * 0.2),
    smoothPt(straightL, -halfH, len * 0.1, 0, -len * 0.06, 0),
    cornerPt(0, -halfH)
  ];
}

export function createOffsetFramePoints(lensPts: PathPoint[], rimT: number, bridgeW = 18, lensH = 42): PathPoint[] {
  let cx = 0;
  let cy = 0;
  for (const p of lensPts) {
    cx += p.x;
    cy += p.y;
  }
  cx /= lensPts.length || 1;
  cy /= lensPts.length || 1;
  const rimCenterX = bridgeW * 0.5 + rimT + (lensPts.reduce((m, p) => Math.max(m, p.x), 0) - lensPts.reduce((m, p) => Math.min(m, p.x), 0)) * 0.5;
  const bridgeTopY = lensH * 0.25 + rimT * 0.65;
  const bridgeBotY = lensH * 0.25 - rimT * 0.65;

  const rimPts = lensPts.map((p) => {
    const theta = Math.atan2(p.y - cy, p.x - cx);
    return {
      ...p,
      x: p.x + rimT * Math.cos(theta) + rimCenterX,
      y: p.y + rimT * Math.sin(theta)
    };
  });

  // Rotate rimPts to start at the inner-top point (closest to (0, bridgeTopY))
  // and go clockwise around the outer rim to the inner-bottom point
  let startIdx = 0;
  let bestDist = Infinity;
  rimPts.forEach((p, i) => {
    const d = Math.hypot(p.x, p.y - bridgeTopY);
    if (d < bestDist) {
      bestDist = d;
      startIdx = i;
    }
  });
  const ordered = [...rimPts.slice(startIdx), ...rimPts.slice(0, startIdx)];
  // Go clockwise: top-left -> top-right -> bottom-right -> bottom-left
  const next = ordered[1] || ordered[0];
  const cwRim =
    next.x > ordered[0].x
      ? ordered
      : [
          ordered[0],
          ...ordered
            .slice(1)
            .reverse()
            .map((p) => ({ ...p, inDx: p.outDx, inDy: p.outDy, outDx: p.inDx, outDy: p.inDy }))
        ];

  const cleanRim = cwRim.map((p, i) => {
    if (i === 0) return { ...p, inDx: 0, inDy: 0, outDy: Math.abs(p.outDy) };
    if (i === cwRim.length - 1) return { ...p, outDx: 0, outDy: 0 };
    return p;
  });

  // Start at x = 0 (top of nose bridge), go horizontally to rim, around right rim, back horizontally to x = 0 (bottom of nose bridge)
  const bridgeEdgeX = cleanRim[0]?.x ?? bridgeW * 0.5;
  const safeTopY = cleanRim[0] ? Math.min(bridgeTopY, cleanRim[0].y - 0.5) : bridgeTopY;
  const safeBotY = safeTopY - rimT * 1.3;
  return [
    cornerPt(0, safeTopY),
    cornerPt(bridgeEdgeX, safeTopY),
    ...cleanRim,
    cornerPt(bridgeEdgeX, safeBotY),
    cornerPt(0, safeBotY)
  ];
}

function scalePoints(pts: PathPoint[], sx: number, sy: number): PathPoint[] {
  return pts.map((p) => ({
    ...p,
    x: p.x * sx,
    y: p.y * sy,
    inDx: p.inDx * sx,
    inDy: p.inDy * sy,
    outDx: p.outDx * sx,
    outDy: p.outDy * sy
  }));
}

class EyewearStore {
  lensWidth = 50;
  lensHeight = 42;
  bridgeWidth = 18;
  rimThickness = 3.2;
  templeLength = 142;
  cornerRadius = 0.28;
  frameColor = '#1e293b';
  lensTint = '#ffffff';
  lensOpacity = 0.15;
  frameCrop = 0;
  presetRimCenterX: number | null = null;

  lensPoints: PathPoint[] = createDefaultLensPoints(50, 42, 0.28);
  framePoints: PathPoint[] = createOffsetFramePoints(createDefaultLensPoints(50, 42, 0.28), 3.2);
  templePoints: PathPoint[] = createDefaultTemplePoints(142, 3.2);
  pointsVersion = 0;

  private history: Omit<EyewearParams, 'cornerRadius'>[] = [];
  private historyIndex = -1;

  constructor() {
    makeAutoObservable(this);
    this.pushHistory();
  }

  private getShapeArray(shape: ShapeKind): PathPoint[] {
    if (shape === 'lens') return this.lensPoints;
    if (shape === 'frame') return this.framePoints;
    return this.templePoints;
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
      frameCrop: this.frameCrop,
      lensPoints: this.lensPoints.map((p) => ({ ...p })),
      framePoints: this.framePoints.map((p) => ({ ...p })),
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
    this.frameCrop = s.frameCrop;
    this.lensPoints = s.lensPoints.map((p) => ({ ...p }));
    this.framePoints = s.framePoints.map((p) => ({ ...p }));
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
      this.lensPoints = scalePoints(this.lensPoints, sx, 1);
      this.framePoints = scalePoints(this.framePoints, sx, 1);
    } else if (key === 'lensHeight' && typeof value === 'number' && this.lensHeight > 0) {
      const sy = value / this.lensHeight;
      this.lensPoints = scalePoints(this.lensPoints, 1, sy);
      this.framePoints = scalePoints(this.framePoints, 1, sy);
    } else if (key === 'rimThickness' && typeof value === 'number') {
      this.framePoints = createOffsetFramePoints(this.lensPoints, value);
    } else if (key === 'templeLength' && typeof value === 'number' && this.templeLength > 0) {
      this.templePoints = scalePoints(this.templePoints, value / this.templeLength, 1);
    }
    (this as EyewearParams)[key] = value;
    this.pointsVersion++;
  }

  updatePoint(shape: ShapeKind, index: number, patch: Partial<PathPoint>) {
    const arr = this.getShapeArray(shape);
    if (arr[index]) {
      arr[index] = { ...arr[index], ...patch };
      this.pointsVersion++;
    }
  }

  insertPoint(shape: ShapeKind, afterIndex: number, x: number, y: number) {
    const arr = this.getShapeArray(shape);
    arr.splice(afterIndex + 1, 0, cornerPt(x, y));
    this.pointsVersion++;
    this.pushHistory();
  }

  removePoint(shape: ShapeKind, index: number) {
    const arr = this.getShapeArray(shape);
    if (arr.length <= 3) return;
    arr.splice(index, 1);
    this.pointsVersion++;
    this.pushHistory();
  }

  setHandleMode(shape: ShapeKind, index: number, mode: 'none' | 'in' | 'out') {
    const arr = this.getShapeArray(shape);
    const pt = arr[index];
    if (!pt) return;
    const prev = arr[(index - 1 + arr.length) % arr.length];
    const next = arr[(index + 1) % arr.length];

    if (mode === 'none') {
      arr[index] = { ...pt, type: 'corner', inDx: 0, inDy: 0, outDx: 0, outDy: 0 };
    } else if (mode === 'in') {
      const hasIn = pt.inDx !== 0 || pt.inDy !== 0;
      const inDx = hasIn ? pt.inDx : (prev.x - pt.x) * 0.25;
      const inDy = hasIn ? pt.inDy : (prev.y - pt.y) * 0.25;
      arr[index] = { ...pt, type: 'corner', inDx, inDy, outDx: 0, outDy: 0 };
    } else {
      const hasOut = pt.outDx !== 0 || pt.outDy !== 0;
      const outDx = hasOut ? pt.outDx : (next.x - pt.x) * 0.25;
      const outDy = hasOut ? pt.outDy : (next.y - pt.y) * 0.25;
      arr[index] = { ...pt, type: 'corner', inDx: 0, inDy: 0, outDx, outDy };
    }
    this.pointsVersion++;
    this.pushHistory();
  }

  applyFramePreset(lensPts: PathPoint[], framePts: PathPoint[], rimCenterX?: number) {
    this.lensPoints = lensPts.map((p) => ({ ...p }));
    this.framePoints = framePts.map((p) => ({ ...p }));
    this.presetRimCenterX = rimCenterX ?? null;
    this.pointsVersion++;
    this.pushHistory();
  }

  applyTemplePreset(templePts: PathPoint[]) {
    this.templePoints = templePts.map((p) => ({ ...p }));
    this.pointsVersion++;
    this.pushHistory();
  }

  resetDefaults() {
    this.lensWidth = 50;
    this.lensHeight = 42;
    this.bridgeWidth = 18;
    this.rimThickness = 3.2;
    this.templeLength = 142;
    this.cornerRadius = 0.28;
    this.frameColor = '#1e293b';
    this.lensTint = '#ffffff';
    this.lensOpacity = 0.15;
    this.frameCrop = 0;
    this.presetRimCenterX = null;
    this.lensPoints = createDefaultLensPoints(50, 42, 0.28);
    this.framePoints = createOffsetFramePoints(this.lensPoints, 3.2);
    this.templePoints = createDefaultTemplePoints(142, 3.2);
    this.pointsVersion++;
    this.pushHistory();
  }
}

export const eyewearStore = new EyewearStore();
