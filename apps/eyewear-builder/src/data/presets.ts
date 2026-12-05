import type { PathPoint } from '../store/EyewearStore';

export interface FramePreset {
  id: string;
  name: string;
  svgViewBox: string;
  thumbPaths: { d: string; role: 'frame' | 'lens' | 'detail' }[];
  lensPoints: PathPoint[];
  framePoints: PathPoint[];
  rimCenterX: number;
  hasSeparateBridge: boolean;
  bridgePoints?: PathPoint[];
}

export interface TemplePreset {
  id: string;
  name: string;
  svgViewBox: string;
  thumbPaths: { d: string; role: 'temple' | 'detail' }[];
  templePoints: PathPoint[];
}

/**
 * Parses a simple SVG path (M, L, C, Z) into PathPoint[] centered at (cx, cy)
 * and scaled by `scale` (SVG px -> mm).
 */
export function svgPathToPathPoints(d: string, scale = 0.35, cx = 0, cy = 0): PathPoint[] {
  const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+/g) || [];
  const pts: PathPoint[] = [];
  let i = 0;
  let cmd = '';

  const num = () => parseFloat(tokens[i++] || '0');

  while (i < tokens.length) {
    if (/^[a-zA-Z]$/.test(tokens[i])) {
      cmd = tokens[i++];
      if (cmd === 'Z' || cmd === 'z') continue;
    }

    if (cmd === 'M' || cmd === 'L') {
      const x = (num() - cx) * scale;
      const y = -(num() - cy) * scale; // flip SVG Y-down to Y-up
      pts.push({ x, y, type: 'corner', inDx: 0, inDy: 0, outDx: 0, outDy: 0 });
      if (cmd === 'M') cmd = 'L';
    } else if (cmd === 'C') {
      const c1x = (num() - cx) * scale;
      const c1y = -(num() - cy) * scale;
      const c2x = (num() - cx) * scale;
      const c2y = -(num() - cy) * scale;
      const x = (num() - cx) * scale;
      const y = -(num() - cy) * scale;

      const prev = pts[pts.length - 1];
      if (prev) {
        prev.outDx = c1x - prev.x;
        prev.outDy = c1y - prev.y;
        prev.type = 'smooth';
      }
      pts.push({
        x,
        y,
        type: 'smooth',
        inDx: c2x - x,
        inDy: c2y - y,
        outDx: 0,
        outDy: 0
      });
    } else {
      i++;
    }
  }

  // Merge closing duplicate point if start === end
  if (pts.length > 2) {
    const first = pts[0];
    const last = pts[pts.length - 1];
    if (Math.hypot(first.x - last.x, first.y - last.y) < 0.05) {
      first.inDx = last.inDx;
      first.inDy = last.inDy;
      pts.pop();
    }
  }
  return pts;
}

const DEFAULT_BRIDGE: PathPoint[] = [
  { x: -9.5, y: 2.1, type: 'corner', inDx: 0, inDy: 0, outDx: 0, outDy: 0 },
  { x: 0, y: 2.4, type: 'smooth', inDx: -3.2, inDy: 0, outDx: 3.2, outDy: 0 },
  { x: 9.5, y: 2.1, type: 'corner', inDx: 0, inDy: 0, outDx: 0, outDy: 0 },
  { x: 9.5, y: -2.1, type: 'corner', inDx: 0, inDy: 0, outDx: 0, outDy: 0 },
  { x: 0, y: -1.7, type: 'smooth', inDx: 3.2, inDy: 0, outDx: -3.2, outDy: 0 },
  { x: -9.5, y: -2.1, type: 'corner', inDx: 0, inDy: 0, outDx: 0, outDy: 0 }
];

function offsetOutward(pts: PathPoint[], off: number): PathPoint[] {
  let cx = 0;
  let cy = 0;
  for (const p of pts) {
    cx += p.x;
    cy += p.y;
  }
  cx /= pts.length || 1;
  cy /= pts.length || 1;
  return pts.map((p) => {
    const theta = Math.atan2(p.y - cy, p.x - cx);
    return { ...p, x: p.x + off * Math.cos(theta), y: p.y + off * Math.sin(theta) };
  });
}

const WAYFARER_LENS_D = 'M 32 -34 C 58 -40, 109 -42, 131 -36 C 138 -34, 138 -25, 136 -5 C 132 20, 124 39, 102 42 C 78 46, 52 43, 38 31 C 28 21, 23 -2, 23 -19 C 23 -29, 26 -32, 32 -34 Z';
const AVIATOR_LENS_D = 'M 33 -39 C 59 -49, 106 -49, 127 -32 C 138 -21, 138 4, 128 27 C 117 45, 93 51, 70 48 C 44 44, 26 23, 22 -6 C 20 -22, 23 -34, 33 -39 Z';
const ROUND_LENS_D = 'M 79 -51 C 107.7 -51, 131 -27.7, 131 1 C 131 29.7, 107.7 53, 79 53 C 50.3 53, 27 29.7, 27 1 C 27 -27.7, 50.3 -51, 79 -51 Z';
const CATEYE_LENS_D = 'M 32 -14 C 54 -28, 98 -39, 130 -39 C 137 -39, 137 -27, 132 -10 C 125 14, 110 36, 86 40 C 60 44, 37 29, 28 4 C 24 -6, 26 -11, 32 -14 Z';
const SQUARE_LENS_D = 'M 38 -39 C 52 -46, 114 -46, 130 -37 C 140 -30, 142 -12, 140 12 C 138 35, 124 46, 88 46 C 52 46, 35 36, 31 12 C 28 -12, 28 -32, 38 -39 Z';
const OVAL_LENS_D = 'M 80 -37 C 113 -37, 140 -20.5, 140 0 C 140 20.5, 113 37, 80 37 C 47 37, 22 20.5, 22 0 C 22 -20.5, 47 -37, 80 -37 Z';
const HEX_LENS_D = 'M 58 -47 L 108 -47 C 112 -47, 116 -45, 119 -42 L 138 -20 C 139 -18, 139 -15, 139 -12 L 139 12 C 139 15, 139 18, 138 20 L 119 42 C 116 45, 112 47, 108 47 L 58 47 C 54 47, 50 45, 47 42 L 28 20 C 27 18, 27 15, 27 12 L 27 -12 C 27 -15, 27 -18, 28 -20 L 47 -42 C 50 -45, 54 -47, 58 -47 Z';
const CLUBMASTER_LENS_D = 'M 135 -10 C 138 4, 135 21, 124 34 C 111 47, 87 51, 64 48 C 41 45, 26 27, 23 3 C 22 -3, 23 -8, 24 -12 C 32 -28, 48 -38, 86 -38 C 124 -36, 134 -24, 135 -10 Z';

function makeFramePreset(
  id: string,
  name: string,
  lensD: string,
  cx: number,
  cy: number,
  thumbPaths: FramePreset['thumbPaths']
): FramePreset {
  const lensPoints = svgPathToPathPoints(lensD, 0.42, cx, cy);
  const framePaths = thumbPaths.filter((p) => p.role === 'frame');
  const framePath = framePaths[framePaths.length - 1]?.d || lensD;
  const allFramePts = svgPathToPathPoints(framePath, 0.42, 0, 0);
  const rightHalf = allFramePts.filter((p) => p.x >= -0.05);
  let framePoints = rightHalf.length >= 3 ? rightHalf : allFramePts;

  // Ensure start and end meet x = 0 cleanly for symmetrical mirroring
  if (framePoints.length >= 3) {
    const first = framePoints[0];
    const last = framePoints[framePoints.length - 1];
    const topBridgeY = id === 'round' ? 8.0 : first.y;
    const botBridgeY = id === 'round' ? 4.5 : last.y;
    const bridgeOutDx = id === 'round' ? 4.5 : 0;
    const bridgeOutDy = id === 'round' ? -1.5 : 0;
    if (Math.abs(first.x) > 0.1) {
      framePoints = [
        { x: 0, y: topBridgeY, type: id === 'round' ? 'smooth' : 'corner', inDx: 0, inDy: 0, outDx: bridgeOutDx, outDy: bridgeOutDy },
        ...framePoints
      ];
    }
    if (Math.abs(last.x) > 0.1) {
      framePoints = [
        ...framePoints,
        { x: 0, y: botBridgeY, type: id === 'round' ? 'smooth' : 'corner', inDx: bridgeOutDx, inDy: bridgeOutDy, outDx: 0, outDy: 0 }
      ];
    }
    framePoints[0] = { ...framePoints[0], inDx: 0, inDy: 0 };
    framePoints[framePoints.length - 1] = { ...framePoints[framePoints.length - 1], outDx: 0, outDy: 0 };
  }

  return {
    id,
    name,
    svgViewBox: '-170 -65 340 130',
    thumbPaths,
    lensPoints,
    framePoints,
    rimCenterX: cx * 0.42,
    hasSeparateBridge: false
  };
}

export const FRAME_PRESETS: FramePreset[] = [
  makeFramePreset('wayfarer', 'Wayfarer', WAYFARER_LENS_D, 80, 2, [
    { role: 'frame', d: 'M 0 -41 C 28 -41, 86 -53, 149 -50 C 155 -50, 157 -45, 157 -39 L 157 -29 C 157 -24, 152 -21, 148 -18 C 144 10, 136 44, 108 49 C 79 54, 48 51, 32 37 C 21 26, 15 1, 10 -12 C 6 -21, -6 -21, -10 -12 C -15 1, -21 26, -32 37 C -48 51, -79 54, -108 49 C -136 44, -144 10, -148 -18 C -152 -21, -157 -24, -157 -29 L -157 -39 C -157 -45, -155 -50, -149 -50 C -86 -53, -28 -41, 0 -41 Z' },
    { role: 'lens', d: WAYFARER_LENS_D }
  ]),
  makeFramePreset('aviator', 'Aviator', AVIATOR_LENS_D, 80, 0, [
    { role: 'frame', d: 'M -56 -51 L 56 -51 M -48 -46 L 48 -46' },
    { role: 'frame', d: 'M -20 -26 C -10 -35, 10 -35, 20 -26' },
    { role: 'frame', d: 'M 30 -44 C 58 -54, 110 -54, 132 -36 C 144 -24, 144 4, 134 30 C 122 50, 96 56, 70 53 C 42 49, 22 26, 17 -6 C 15 -24, 18 -38, 30 -44 Z' },
    { role: 'lens', d: AVIATOR_LENS_D }
  ]),
  makeFramePreset('round', 'Round', ROUND_LENS_D, 79, 1, [
    { role: 'frame', d: 'M -22 -14 C -11 -29, 11 -29, 22 -14' },
    { role: 'frame', d: 'M 79 -56 C 110.5 -56, 136 -30.5, 136 1 C 136 32.5, 110.5 58, 79 58 C 47.5 58, 22 32.5, 22 1 C 22 -30.5, 47.5 -56, 79 -56 Z' },
    { role: 'lens', d: ROUND_LENS_D }
  ]),
  makeFramePreset('cat-eye', 'Cat-Eye', CATEYE_LENS_D, 80, 0, [
    { role: 'frame', d: 'M 0 -24 C 24 -24, 88 -50, 146 -51 C 156 -51, 159 -44, 156 -29 C 149 4, 129 44, 92 50 C 58 55, 29 36, 17 4 C 11 -10, -11 -10, -17 4 C -29 36, -58 55, -92 50 C -129 44, -149 4, -156 -29 C -159 -44, -156 -51, -146 -51 C -88 -50, -24 -24, 0 -24 Z' },
    { role: 'lens', d: CATEYE_LENS_D }
  ]),
  makeFramePreset('square', 'Square', SQUARE_LENS_D, 84, 0, [
    { role: 'frame', d: 'M 0 -29 L 18 -29 C 28 -44, 48 -54, 88 -54 C 126 -54, 146 -46, 150 -26 L 157 -22 C 160 -20, 160 -6, 157 -4 L 150 2 C 148 34, 134 54, 88 55 C 46 56, 26 42, 20 8 C 16 -16, -16 -16, -20 8 C -26 42, -46 56, -88 55 C -134 54, -148 34, -150 2 L -157 -4 C -160 -6, -160 -20, -157 -22 L -150 -26 C -146 -46, -126 -54, -88 -54 C -48 -54, -28 -44, -18 -29 L 0 -29 Z' },
    { role: 'lens', d: SQUARE_LENS_D }
  ]),
  makeFramePreset('oval', 'Oval', OVAL_LENS_D, 80, 0, [
    { role: 'frame', d: 'M 0 -20 C 12 -20, 22 -24, 34 -33 C 48 -41, 64 -44, 80 -44 C 116 -44, 144 -28, 148 -8 L 157 -6 C 162 -4, 162 4, 157 6 L 148 8 C 144 28, 116 44, 80 44 C 48 44, 24 28, 18 8 C 12 -6, -12 -6, -18 8 C -24 28, -48 44, -80 44 C -116 44, -144 28, -148 8 L -157 6 C -162 4, -162 -4, -157 -6 L -148 -8 C -144 -28, -116 -44, -80 -44 C -64 -44, -48 -41, -34 -33 C -22 -24, -12 -20, 0 -20 Z' },
    { role: 'lens', d: OVAL_LENS_D }
  ]),
  makeFramePreset('hex', 'Geometric / Hex', HEX_LENS_D, 83, 0, [
    { role: 'frame', d: 'M 0 -22 L 18 -22 L 42 -48 C 46 -52, 52 -54, 58 -54 L 108 -54 C 114 -54, 120 -52, 124 -48 L 146 -22 L 146 -12 L 156 -8 C 160 -6, 160 6, 156 8 L 146 12 L 146 22 L 124 48 C 120 52, 114 54, 108 54 L 58 54 C 52 54, 46 52, 42 48 L 18 22 L 18 2 C 14 -12, -14 -12, -18 2 L -18 22 L -42 48 C -46 52, -52 54, -58 54 L -108 54 C -114 54, -120 52, -124 48 L -146 22 L -146 12 L -156 8 C -160 6, -160 -6, -156 -8 L -146 -12 L -146 -22 L -124 -48 C -120 -52, -114 -54, -108 -54 L -58 -54 C -52 -54, -46 -52, -42 -48 L -18 -22 L 0 -22 Z' },
    { role: 'lens', d: HEX_LENS_D }
  ]),
  makeFramePreset('clubmaster', 'Clubmaster', CLUBMASTER_LENS_D, 80, 5, [
    { role: 'frame', d: 'M 16 -27 C 34 -48, 108 -54, 152 -41 C 158 -39, 160 -32, 157 -24 C 154 -17, 148 -12, 140 -8 C 138 -24, 126 -36, 86 -38 C 46 -38, 28 -28, 20 -12 Z' },
    { role: 'lens', d: CLUBMASTER_LENS_D }
  ])
];

const SKULL_D = 'M -156 -34 C -100 -34, -20 -33, 28 -30 C 66 -28, 92 -18, 114 4 L 154 40 C 160 46, 154 53, 144 53 C 134 53, 126 48, 118 40 L 84 4 C 66 -12, 44 -14, 18 -8 C -10 -2, -26 -6, -68 -10 L -156 -14 C -159 -14, -159 -34, -156 -34 Z';
const STRAIGHT_D = 'M -156 -34 C -84 -32, -8 -29, 44 -20 C 86 -12, 114 4, 156 42 C 161 47, 155 55, 144 55 C 134 55, 126 48, 116 38 C 94 14, 72 -4, 34 -10 C 4 -14, -18 -4, -46 -4 C -82 -4, -118 -10, -156 -14 C -159 -14, -159 -34, -156 -34 Z';
const CABLE_D = 'M -154 -34 L 96 -34 C 132 -34, 152 -12, 152 18 C 152 36, 144 48, 136 56 C 132 60, 125 56, 128 50 C 135 38, 141 28, 141 16 C 141 -10, 124 -24, 92 -24 L 34 -24 C 14 -24, 2 -14, -16 -14 L -154 -14 C -157 -14, -157 -34, -154 -34 Z';
const PADDLE_D = 'M -148 -38 L -42 -38 C -20 -38, -4 -26, 28 -26 C 68 -26, 98 -16, 128 8 L 154 30 C 159 35, 156 44, 148 48 L 130 56 C 122 59, 114 54, 108 44 C 92 20, 74 -8, 34 -12 C 0 -15, -20 -4, -44 -4 L -148 -4 C -156 -4, -156 -38, -148 -38 Z';

export const TEMPLE_PRESETS: TemplePreset[] = [
  {
    id: 'skull',
    name: 'Skull / Drop-Tip',
    svgViewBox: '-170 -65 340 130',
    thumbPaths: [{ role: 'temple', d: SKULL_D }],
    templePoints: svgPathToPathPoints(SKULL_D, 0.45, -156, -24)
  },
  {
    id: 'straight',
    name: 'Straight / Sport',
    svgViewBox: '-170 -65 340 130',
    thumbPaths: [{ role: 'temple', d: STRAIGHT_D }],
    templePoints: svgPathToPathPoints(STRAIGHT_D, 0.45, -156, -24)
  },
  {
    id: 'cable',
    name: 'Cable / Wrap-Around',
    svgViewBox: '-170 -65 340 130',
    thumbPaths: [{ role: 'temple', d: CABLE_D }],
    templePoints: svgPathToPathPoints(CABLE_D, 0.45, -154, -24)
  },
  {
    id: 'paddle',
    name: 'Paddle / Wide',
    svgViewBox: '-170 -65 340 130',
    thumbPaths: [{ role: 'temple', d: PADDLE_D }],
    templePoints: svgPathToPathPoints(PADDLE_D, 0.45, -148, -21)
  }
];
