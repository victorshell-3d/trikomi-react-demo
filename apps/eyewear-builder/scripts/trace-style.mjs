import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { createServer } from 'vite';

const SOURCE_IMAGE =
  '/home/vijaykc/.gemini/antigravity-cli/brain/b4ad91b8-4bde-4f90-a0f7-c649f5fe9b0d/.user_uploaded/uploaded_media_1797392894986.webp';

const STYLES = [
  { num: 1, id: 'wayfarer-heritage', name: 'Wayfarer Heritage', mode: 'dual' },
  { num: 2, id: 'panto-keyhole', name: 'Panto Keyhole', mode: 'dual' },
  { num: 3, id: 'club-browline', name: 'Club Browline', mode: 'dual' },
  { num: 4, id: 'boho-round', name: 'Boho Round', mode: 'dual' },
  { num: 5, id: 'exec-rectangle', name: 'Exec Rectangle', mode: 'dual' },
  { num: 6, id: 'pilot-teardrop', name: 'Pilot Teardrop', mode: 'double-bridge' },
  { num: 7, id: 'caravan-pilot', name: 'Caravan Pilot', mode: 'double-bridge' },
  { num: 8, id: 'd-frame-studio', name: 'D-Frame Studio', mode: 'dual' },
  { num: 9, id: 'milan-90s-oval', name: 'Milan 90s Oval', mode: 'dual' },
  { num: 10, id: 'hollywood-cat-eye', name: 'Hollywood Cat-Eye', mode: 'dual' },
  { num: 11, id: 'diva-butterfly', name: 'Diva Butterfly', mode: 'dual' },
  { num: 12, id: 'fox-eye-micro', name: 'Fox-Eye Micro', mode: 'dual' },
  { num: 13, id: 'solaris-1974', name: 'Solaris 1974', mode: 'dual' },
  { num: 14, id: 'monolith-y2k', name: 'Monolith Y2K', mode: 'dual' },
  { num: 15, id: 'sovereign-10mm', name: 'Sovereign 10mm', mode: 'dual' },
  { num: 16, id: 'apollo-70s-square', name: 'Apollo 70s Square', mode: 'dual' },
  { num: 17, id: 'prism-octa', name: 'Prism Octa', mode: 'dual' },
  { num: 18, id: 'hex-architect', name: 'Hex Architect', mode: 'dual' },
  { num: 19, id: 'valkyrie-wing', name: 'Valkyrie Wing', mode: 'dual' },
  { num: 20, id: 'cyber-x1-stealth', name: 'Cyber-X1 Stealth', mode: 'dual' },
  { num: 21, id: 'neo-tokyo-mecha', name: 'Neo-Tokyo Mecha', mode: 'dual' },
  { num: 22, id: 'orbital-pulse', name: 'Orbital Pulse', mode: 'dual' },
  { num: 23, id: 'orbit-9-runway-visor', name: 'Orbit-9 Runway Visor', mode: 'monoshield' },
  { num: 24, id: 'solar-visor-2099', name: 'Solar-Visor 2099', mode: 'monoshield' },
  { num: 25, id: 'apex-jawbreaker', name: 'Apex Jawbreaker', mode: 'monoshield' },
  { num: 26, id: 'velostrike-gt', name: 'Velostrike GT', mode: 'monoshield' },
  { num: 27, id: 'bio-mecha-eye-jacket', name: 'Bio-Mecha Eye Jacket', mode: 'dual' },
  { num: 28, id: 'tactical-aero-mask', name: 'Tactical Aero-Mask', mode: 'dual' },
  { num: 29, id: 'hyper-sprint-blade', name: 'Hyper-Sprint Blade', mode: 'monoshield' },
  { num: 30, id: 'endurance-plazma', name: 'Endurance Plazma', mode: 'monoshield' },
  { num: 31, id: 'cyber-valkyrie-pro', name: 'Cyber-Valkyrie Pro', mode: 'monoshield' },
  { num: 32, id: 'gravity-alpine', name: 'Gravity Alpine', mode: 'monoshield' },
  { num: 33, id: 'sutro-x-monoshield', name: 'Sutro-X Monoshield', mode: 'monoshield' },
  { num: 34, id: 'speedcraft-aero', name: 'Speedcraft Aero', mode: 'monoshield' },
  { num: 35, id: 'kato-zero-cyber', name: 'Kato-Zero Cyber', mode: 'monoshield' },
  { num: 36, id: 'nexus-full-visor', name: 'Nexus Full-Visor', mode: 'monoshield' }
];

function getCellCrop(num) {
  const idx = num - 1;
  const row = Math.floor(idx / 6);
  const col = idx % 6;
  const imgW = 1264;
  const imgH = 848;
  const topOffset = 66;
  const marginX = 10;
  const cellW = (imgW - marginX * 2) / 6;
  const cellH = (imgH - topOffset) / 6;
  const x = Math.max(0, Math.round(marginX + col * cellW - 2));
  const y = Math.max(0, Math.round(topOffset + row * cellH + 2));
  const w = Math.min(imgW - x, Math.round(cellW + 12));
  const h = Math.round(cellH * 0.715); // exclude bottom text label
  return { x, y, w, h };
}

function loadCroppedMask(crop, scale = 3) {
  const outW = crop.w * scale;
  const outH = crop.h * scale;
  const raw = execFileSync('magick', [
    SOURCE_IMAGE,
    '-crop',
    `${crop.w}x${crop.h}+${crop.x}+${crop.y}`,
    '+repage',
    '-resize',
    `${outW}x${outH}!`,
    '-colorspace',
    'Gray',
    '-depth',
    '8',
    'gray:-'
  ]);
  const mask = new Uint8Array(outW * outH);
  for (let i = 0; i < mask.length; i++) {
    mask[i] = raw[i] < 145 ? 1 : 0;
  }
  return { mask, w: outW, h: outH };
}

function findComponents(mask, w, h, targetVal) {
  const visited = new Uint8Array(w * h);
  const comps = [];
  const queue = new Int32Array(w * h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const start = y * w + x;
      if (visited[start] || mask[start] !== targetVal) continue;
      let head = 0;
      let tail = 0;
      queue[tail++] = start;
      visited[start] = 1;
      let minX = x, maxX = x, minY = y, maxY = y;
      let sumX = 0, sumY = 0, area = 0;
      let touchesBorder = false;

      while (head < tail) {
        const p = queue[head++];
        const px = p % w;
        const py = (p - px) / w;
        area++;
        sumX += px;
        sumY += py;
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
        if (px === 0 || py === 0 || px === w - 1 || py === h - 1) touchesBorder = true;

        if (px > 0 && !visited[p - 1] && mask[p - 1] === targetVal) {
          visited[p - 1] = 1;
          queue[tail++] = p - 1;
        }
        if (px + 1 < w && !visited[p + 1] && mask[p + 1] === targetVal) {
          visited[p + 1] = 1;
          queue[tail++] = p + 1;
        }
        if (py > 0 && !visited[p - w] && mask[p - w] === targetVal) {
          visited[p - w] = 1;
          queue[tail++] = p - w;
        }
        if (py + 1 < h && !visited[p + w] && mask[p + w] === targetVal) {
          visited[p + w] = 1;
          queue[tail++] = p + w;
        }
      }

      comps.push({
        area,
        cx: sumX / area,
        cy: sumY / area,
        minX,
        maxX,
        minY,
        maxY,
        touchesBorder,
        pixels: queue.slice(0, tail)
      });
    }
  }
  comps.sort((a, b) => b.area - a.area);
  return comps;
}

/**
 * Moore-Neighbor boundary tracing on a binary component mask (returns clockwise pixel loop in image space).
 */
function traceComponentBoundary(compMask, w, h) {
  let sx = -1, sy = -1;
  for (let y = 1; y < h - 1 && sx < 0; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (compMask[y * w + x]) {
        sx = x;
        sy = y;
        break;
      }
    }
  }
  if (sx < 0) return [];

  // 8-neighbors clockwise starting from West
  const dirs = [
    [-1, 0], [-1, -1], [0, -1], [1, -1],
    [1, 0], [1, 1], [0, 1], [-1, 1]
  ];

  const boundary = [];
  let cx = sx;
  let cy = sy;
  let backDir = 0; // entered from West
  const maxSteps = w * h * 2;

  for (let step = 0; step < maxSteps; step++) {
    boundary.push({ x: cx, y: cy });
    let found = false;
    for (let k = 1; k <= 8; k++) {
      const d = (backDir + k) % 8;
      const nx = cx + dirs[d][0];
      const ny = cy + dirs[d][1];
      if (nx >= 0 && ny >= 0 && nx < w && ny < h && compMask[ny * w + nx]) {
        backDir = (d + 4) % 8;
        cx = nx;
        cy = ny;
        found = true;
        break;
      }
    }
    if (!found) break;
    if (cx === sx && cy === sy && boundary.length > 4) break;
  }

  return boundary;
}

function rdpSimplify(pts, eps, closed) {
  if (pts.length <= 3) return pts;
  const distToSeg = (p, a, b) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l2 = dx * dx + dy * dy;
    if (l2 < 1e-9) return Math.hypot(p.x - a.x, p.y - a.y);
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
  };

  const simplifyOpen = (arr) => {
    if (arr.length <= 2) return arr;
    let maxD = 0;
    let idx = 0;
    const first = arr[0];
    const last = arr[arr.length - 1];
    for (let i = 1; i < arr.length - 1; i++) {
      const d = distToSeg(arr[i], first, last);
      if (d > maxD) {
        maxD = d;
        idx = i;
      }
    }
    if (maxD > eps) {
      const left = simplifyOpen(arr.slice(0, idx + 1));
      const right = simplifyOpen(arr.slice(idx));
      return [...left.slice(0, -1), ...right];
    }
    return [first, last];
  };

  if (!closed) return simplifyOpen(pts);
  // For closed loop, split at farthest point from pts[0]
  let farIdx = 1;
  let farD = -1;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i].x - pts[0].x, pts[i].y - pts[0].y);
    if (d > farD) {
      farD = d;
      farIdx = i;
    }
  }
  const a = simplifyOpen(pts.slice(0, farIdx + 1));
  const b = simplifyOpen([...pts.slice(farIdx), pts[0]]);
  return [...a.slice(0, -1), ...b.slice(0, -1)];
}

function fitSmoothPathPoints(pts, closed, cornerAngleDeg = 42) {
  const n = pts.length;
  const cosThresh = Math.cos((cornerAngleDeg * Math.PI) / 180);
  const out = [];

  for (let i = 0; i < n; i++) {
    const curr = pts[i];
    const prev = i === 0 ? (closed ? pts[n - 1] : null) : pts[i - 1];
    const next = i === n - 1 ? (closed ? pts[0] : null) : pts[i + 1];

    if (!prev || !next) {
      out.push({ x: +curr.x.toFixed(2), y: +curr.y.toFixed(2), type: 'corner', inDx: 0, inDy: 0, outDx: 0, outDy: 0 });
      continue;
    }

    const v1x = curr.x - prev.x;
    const v1y = curr.y - prev.y;
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const l1 = Math.hypot(v1x, v1y) || 1;
    const l2 = Math.hypot(v2x, v2y) || 1;
    const dot = (v1x * v2x + v1y * v2y) / (l1 * l2);

    if (dot < cosThresh) {
      out.push({ x: +curr.x.toFixed(2), y: +curr.y.toFixed(2), type: 'corner', inDx: 0, inDy: 0, outDx: 0, outDy: 0 });
    } else {
      const tx = next.x - prev.x;
      const ty = next.y - prev.y;
      const tl = Math.hypot(tx, ty) || 1;
      const ux = tx / tl;
      const uy = ty / tl;
      const inLen = l1 * 0.33;
      const outLen = l2 * 0.33;
      out.push({
        x: +curr.x.toFixed(2),
        y: +curr.y.toFixed(2),
        type: 'smooth',
        inDx: +(-ux * inLen).toFixed(2),
        inDy: +(-uy * inLen).toFixed(2),
        outDx: +(ux * outLen).toFixed(2),
        outDy: +(uy * outLen).toFixed(2)
      });
    }
  }
  return out;
}

function buildMaskFromComponent(comp, w, h) {
  const m = new Uint8Array(w * h);
  for (let i = 0; i < comp.pixels.length; i++) {
    m[comp.pixels[i]] = 1;
  }
  return m;
}

function extractRightHalfContour(boundaryMm) {
  // Ensure clockwise order in Y-up space (signed area < 0)
  let area = 0;
  for (let i = 0; i < boundaryMm.length; i++) {
    const a = boundaryMm[i];
    const b = boundaryMm[(i + 1) % boundaryMm.length];
    area += a.x * b.y - b.x * a.y;
  }
  const cw = area < 0 ? boundaryMm : [...boundaryMm].reverse();

  // Find longest contiguous run with x >= -0.3
  const n = cw.length;
  let bestRun = [];
  let run = [];
  for (let i = 0; i < n * 2; i++) {
    const p = cw[i % n];
    if (p.x >= -0.25) {
      run.push(p);
      if (run.length > bestRun.length && run.length <= n) {
        bestRun = [...run];
      }
    } else {
      run = [];
    }
    if (i >= n && run.length === 0) break;
  }

  if (bestRun.length < 4) return [];
  // Ensure first is top (higher Y) and last is bottom (lower Y)
  if (bestRun[0].y < bestRun[bestRun.length - 1].y) {
    bestRun.reverse();
  }
  bestRun[0] = { x: 0, y: bestRun[0].y };
  bestRun[bestRun.length - 1] = { x: 0, y: bestRun[bestRun.length - 1].y };
  return bestRun.map((p) => ({ x: Math.max(0, p.x), y: p.y }));
}

async function main() {
  const styleNum = parseInt(process.argv[2] || '1', 10);
  const style = STYLES.find((s) => s.num === styleNum);
  if (!style) {
    console.error('Usage: node scripts/trace-style.mjs <1..36>');
    process.exit(1);
  }

  const crop = getCellCrop(style.num);
  const { mask, w, h } = loadCroppedMask(crop, 3);

  // Fill tiny internal rivet holes (area < 80) before tracing outer frame
  const smallHoles = findComponents(mask, w, h, 0).filter((c) => !c.touchesBorder && c.area < 80);
  for (const hole of smallHoles) {
    for (let i = 0; i < hole.pixels.length; i++) {
      mask[hole.pixels[i]] = 1;
    }
  }

  const fgComps = findComponents(mask, w, h, 1);
  if (fgComps.length === 0) throw new Error('No frame foreground found');
  const frameComp = fgComps[0];
  const frameMask = buildMaskFromComponent(frameComp, w, h);

  const bgComps = findComponents(mask, w, h, 0).filter((c) => !c.touchesBorder && c.area > 80);
  const xMid = (frameComp.minX + frameComp.maxX) * 0.5;
  const frameWidthPx = frameComp.maxX - frameComp.minX;
  const targetWidthMm = 132;
  const mmPerPx = targetWidthMm / frameWidthPx;

  let lensComp = null;
  let upperBridgePoints = null;

  if (style.mode === 'monoshield') {
    lensComp = bgComps[0] ?? null;
  } else if (style.mode === 'double-bridge') {
    const sideLenses = bgComps.filter((c) => Math.abs(c.cx - xMid) > 10);
    lensComp = sideLenses.find((c) => c.cx > xMid) ?? null;
    const centerGap = bgComps.find((c) => Math.abs(c.cx - xMid) <= 10);
    if (centerGap) {
      // Extract top brow bar above centerGap, then erase it from frameMask so lower bridge traces cleanly
      const barMask = new Uint8Array(w * h);
      const cutTopY = centerGap.minY + 1;
      const padX = 5;
      for (let y = 0; y <= cutTopY; y++) {
        for (let x = Math.max(0, centerGap.minX - padX); x <= Math.min(w - 1, centerGap.maxX + padX); x++) {
          const idx = y * w + x;
          if (frameMask[idx]) {
            barMask[idx] = 1;
            if (x >= centerGap.minX && x <= centerGap.maxX) {
              frameMask[idx] = 0;
            }
          }
        }
      }
      const barComps = findComponents(barMask, w, h, 1);
      if (barComps[0]) {
        const bMask = buildMaskFromComponent(barComps[0], w, h);
        const yCPx = lensComp ? (lensComp.minY + lensComp.maxY) * 0.5 : (frameComp.minY + frameComp.maxY) * 0.5;
        const barBoundary = traceComponentBoundary(bMask, w, h).map((p) => ({
          x: (p.x - xMid) * mmPerPx,
          y: -(p.y - yCPx) * mmPerPx
        }));
        upperBridgePoints = fitSmoothPathPoints(rdpSimplify(barBoundary, 0.35, true), true, 40);
      }
    }
  } else if (style.mode === 'dual') {
    lensComp = bgComps.find((c) => c.cx > xMid + 5) ?? null;
  }

  // Center Y at lens vertical midpoint (fallback frame midpoint)
  const yCenterPx = lensComp
    ? (lensComp.minY + lensComp.maxY) * 0.5
    : (frameComp.minY + frameComp.maxY) * 0.5;

  const toMm = (p) => ({
    x: (p.x - xMid) * mmPerPx,
    y: -(p.y - yCenterPx) * mmPerPx
  });

  const frameBoundaryPx = traceComponentBoundary(frameMask, w, h);
  const frameBoundaryMm = frameBoundaryPx.map(toMm);
  const rightHalfRaw = extractRightHalfContour(frameBoundaryMm);
  const rightHalfSimple = rdpSimplify(rightHalfRaw, 0.45, false);
  const framePoints = fitSmoothPathPoints(rightHalfSimple, false, 40);
  if (framePoints.length >= 2) {
    framePoints[0].x = 0;
    framePoints[0].inDx = 0;
    framePoints[0].inDy = 0;
    framePoints[framePoints.length - 1].x = 0;
    framePoints[framePoints.length - 1].outDx = 0;
    framePoints[framePoints.length - 1].outDy = 0;
  }

  let lensPoints = [];
  let rimCenterX = style.mode === 'monoshield' || style.num === 34 ? 0 : 33.5;
  if (lensComp) {
    const lensMask = buildMaskFromComponent(lensComp, w, h);
    const lensBoundaryPx = traceComponentBoundary(lensMask, w, h);
    const lensMm = lensBoundaryPx.map(toMm);
    rimCenterX =
      style.mode === 'monoshield'
        ? 0
        : +(((lensComp.minX + lensComp.maxX) * 0.5 - xMid) * mmPerPx).toFixed(2);
    const lensLocal = lensMm.map((p) => ({ x: p.x - rimCenterX, y: p.y }));
    const lensSimple = rdpSimplify(lensLocal, 0.35, true);
    lensPoints = fitSmoothPathPoints(lensSimple, true, 40);
  } else if (style.mode === 'half-rim') {
    if (style.num === 34) {
      // Speedcraft Aero: centered monoshield lens under browline
      rimCenterX = 0;
      lensPoints = fitSmoothPathPoints([
        { x: -58, y: 10 }, { x: 0, y: 14 }, { x: 58, y: 10 },
        { x: 54, y: -14 }, { x: 18, y: -20 }, { x: 0, y: -6 }, { x: -18, y: -20 }, { x: -54, y: -14 }
      ], true, 40);
    } else {
      // Club Browline: dual lens under browline
      rimCenterX = 33.5;
      lensPoints = fitSmoothPathPoints([
        { x: -22, y: 6 }, { x: 0, y: 12 }, { x: 22, y: 6 },
        { x: 21, y: -14 }, { x: 0, y: -22 }, { x: -21, y: -14 }
      ], true, 40);
    }
  }

  const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
  try {
    const { estimateInitialSliceUs, sampleClosedBezierPolygon, sliceFrameContour } =
      await server.ssrLoadModule('/src/builder/frameSlicing.ts');
    const hasBridgeSlice = style.mode === 'dual' || style.mode === 'double-bridge';
    const cuts = hasBridgeSlice ? estimateInitialSliceUs(framePoints) : null;
    const slice = cuts ? sliceFrameContour(framePoints, cuts.uTop, cuts.uBot) : null;

    const maxFrameX = Math.max(...framePoints.map((p) => p.x));
    const outerPts = framePoints.filter((p) => p.x >= maxFrameX - 3.5);
    const outerMinY = outerPts.length ? Math.min(...outerPts.map((p) => p.y)) : 0;
    const outerMaxY = outerPts.length ? Math.max(...outerPts.map((p) => p.y)) : 10;
    const templeJoint = {
      x: +(maxFrameX - 1.5).toFixed(2),
      y: +(outerMinY + (outerMaxY - outerMinY) * 0.65).toFixed(2)
    };

    const outDir = path.resolve('extracted');
    fs.mkdirSync(outDir, { recursive: true });
    const jsonPath = path.join(outDir, `${String(style.num).padStart(2, '0')}-${style.id}.json`);
    const pngPath = path.join(outDir, `${String(style.num).padStart(2, '0')}-${style.id}.png`);

    const payload = {
      num: style.num,
      id: style.id,
      name: style.name,
      frameMode: style.mode,
      rimCenterX,
      bridgeCutTopU: slice ? +slice.uTop.toFixed(4) : null,
      bridgeCutBotU: slice ? +slice.uBot.toFixed(4) : null,
      cutTop: slice ? { x: +slice.cutTop.x.toFixed(2), y: +slice.cutTop.y.toFixed(2) } : null,
      cutBot: slice ? { x: +slice.cutBot.x.toFixed(2), y: +slice.cutBot.y.toFixed(2) } : null,
      templeJoint,
      upperBridgePoints,
      framePoints,
      lensPoints
    };
    fs.writeFileSync(jsonPath, JSON.stringify(payload, null, 2));

    // Render 300x300 preview PNG matching GpuProfileCanvas
    const SIZE = 300;
    const MM_SPAN = 152;
    const PX_PER_MM = SIZE / MM_SPAN;
    const toSx = (x) => +(SIZE * 0.5 + x * PX_PER_MM).toFixed(2);
    const toSy = (y) => +(SIZE * 0.5 - y * PX_PER_MM).toFixed(2);
    const mirrorPts = (pts) => [...pts].reverse().map((p) => ({
      ...p, x: -p.x, inDx: -p.outDx, inDy: p.outDy, outDx: -p.inDx, outDy: p.inDy
    }));
    const polyPath = (poly, ox = 0, oy = 0) =>
      poly.length ? 'M ' + poly.map((p) => `${toSx(p.x + ox)} ${toSy(p.y + oy)}`).join(' L ') + ' Z' : '';
    const bezierPath = (pts, ox, oy, closed) => {
      if (!pts.length) return '';
      let d = `M ${toSx(pts[0].x + ox)} ${toSy(pts[0].y + oy)}`;
      const n = closed ? pts.length : pts.length - 1;
      for (let i = 0; i < n; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        if (a.outDx || a.outDy || b.inDx || b.inDy) {
          d += ` C ${toSx(a.x + a.outDx + ox)} ${toSy(a.y + a.outDy + oy)}, ${toSx(b.x + b.inDx + ox)} ${toSy(b.y + b.inDy + oy)}, ${toSx(b.x + ox)} ${toSy(b.y + oy)}`;
        } else {
          d += ` L ${toSx(b.x + ox)} ${toSy(b.y + oy)}`;
        }
      }
      return d + (closed ? ' Z' : '');
    };

    const leftLensPts = mirrorPts(lensPoints);
    const leftFramePts = mirrorPts(framePoints);
    const rightLensPoly = sampleClosedBezierPolygon(lensPoints);
    const leftLensPoly = sampleClosedBezierPolygon(leftLensPts);

    let grid = '';
    for (let mm = -70; mm <= 70; mm += 10) {
      const gx = toSx(mm), gy = toSy(mm);
      const isAxis = mm === 0;
      grid += `<line x1="${gx}" y1="0" x2="${gx}" y2="${SIZE}" stroke="${isAxis ? '#4a72a8' : '#1f304a'}" stroke-opacity="${isAxis ? 0.55 : 0.65}" stroke-width="${isAxis ? 1.1 : 0.7}"/>`;
      grid += `<line x1="0" y1="${gy}" x2="${SIZE}" y2="${gy}" stroke="${isAxis ? '#4a72a8' : '#1f304a'}" stroke-opacity="${isAxis ? 0.55 : 0.65}" stroke-width="${isAxis ? 1.1 : 0.7}"/>`;
    }

    const tS = { x: toSx(templeJoint.x), y: toSy(templeJoint.y) };
    const isSingleLens = Math.abs(rimCenterX) < 1e-4;
    const fullOuterMm = [...framePoints, ...leftFramePts.slice(1, -1)];

    let shapeSvg = '';
    if (isSingleLens) {
      shapeSvg += `<path d="${polyPath(rightLensPoly, 0)}" fill="#ffffff" fill-opacity="0.15"/>`;
      if (style.mode === 'monoshield') {
        shapeSvg += `<path d="${bezierPath(fullOuterMm, 0, 0, true)} ${polyPath(rightLensPoly, 0)}" fill="#1e293b" fill-opacity="0.85" fill-rule="evenodd"/>`;
      } else {
        shapeSvg += `<path d="${bezierPath(fullOuterMm, 0, 0, true)}" fill="#1e293b" fill-opacity="0.85"/>`;
      }
      shapeSvg += `<path d="${bezierPath(lensPoints, 0, 0, true)}" fill="none" stroke="#38bdf8" stroke-width="1.6"/>`;
    } else {
      shapeSvg += `<path d="${polyPath(leftLensPoly, -rimCenterX)}" fill="#ffffff" fill-opacity="0.15"/>`;
      shapeSvg += `<path d="${polyPath(rightLensPoly, rimCenterX)}" fill="#ffffff" fill-opacity="0.15"/>`;
      if (slice) {
        shapeSvg += `<path d="${polyPath(slice.rightRimPoly)} ${polyPath(rightLensPoly, rimCenterX)}" fill="#1e293b" fill-opacity="0.85" fill-rule="evenodd"/>`;
        shapeSvg += `<path d="${polyPath(slice.leftRimPoly)} ${polyPath(leftLensPoly, -rimCenterX)}" fill="#1e293b" fill-opacity="0.85" fill-rule="evenodd"/>`;
        shapeSvg += `<path d="${polyPath(slice.bridgePoly)}" fill="#f59e0b" fill-opacity="0.45" stroke="#f59e0b" stroke-width="1.2"/>`;
      } else {
        shapeSvg += `<path d="${bezierPath(fullOuterMm, 0, 0, true)}" fill="#1e293b" fill-opacity="0.85"/>`;
      }
      shapeSvg += `<path d="${bezierPath(leftLensPts, -rimCenterX, 0, true)}" fill="none" stroke="#38bdf8" stroke-width="1.5"/>`;
      shapeSvg += `<path d="${bezierPath(lensPoints, rimCenterX, 0, true)}" fill="none" stroke="#38bdf8" stroke-width="1.7"/>`;
    }

    if (upperBridgePoints) {
      shapeSvg += `<path d="${bezierPath(upperBridgePoints, 0, 0, true)}" fill="#f59e0b" fill-opacity="0.65" stroke="#fbbf24" stroke-width="1.2"/>`;
    }

    let sliceSvg = '';
    if (slice) {
      const rTop = { x: toSx(slice.cutTop.x), y: toSy(slice.cutTop.y) };
      const rBot = { x: toSx(slice.cutBot.x), y: toSy(slice.cutBot.y) };
      const lTop = { x: toSx(-slice.cutTop.x), y: toSy(slice.cutTop.y) };
      const lBot = { x: toSx(-slice.cutBot.x), y: toSy(slice.cutBot.y) };
      sliceSvg = `
  <line x1="${rTop.x}" y1="${rTop.y}" x2="${rBot.x}" y2="${rBot.y}" stroke="#fbbf24" stroke-width="1.5" stroke-dasharray="3 2.5"/>
  <line x1="${lTop.x}" y1="${lTop.y}" x2="${lBot.x}" y2="${lBot.y}" stroke="#fbbf24" stroke-width="1.5" stroke-dasharray="3 2.5"/>
  <circle cx="${rTop.x}" cy="${rTop.y}" r="5.5" fill="#f59e0b" stroke="#ffffff" stroke-width="1.4"/>
  <text x="${rTop.x}" y="${rTop.y}" dy="0.32em" fill="#0f172a" font-family="sans-serif" font-size="7.5" font-weight="bold" text-anchor="middle">T</text>
  <circle cx="${rBot.x}" cy="${rBot.y}" r="5.5" fill="#f59e0b" stroke="#ffffff" stroke-width="1.4"/>
  <text x="${rBot.x}" y="${rBot.y}" dy="0.32em" fill="#0f172a" font-family="sans-serif" font-size="7.5" font-weight="bold" text-anchor="middle">B</text>`;
    }

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">
  <rect width="${SIZE}" height="${SIZE}" fill="#090d14"/>
  ${grid}
  ${shapeSvg}
  <path d="${bezierPath(leftFramePts, 0, 0, false)}" fill="none" stroke="#a855f7" stroke-opacity="0.75" stroke-width="1.5"/>
  <path d="${bezierPath(framePoints, 0, 0, false)}" fill="none" stroke="#a855f7" stroke-width="1.7"/>
  ${sliceSvg}
  <circle cx="${tS.x}" cy="${tS.y}" r="4.8" fill="#f43f5e" stroke="#ffffff" stroke-width="1.3"/>
</svg>`;

    const svgPath = path.join(outDir, `${String(style.num).padStart(2, '0')}-${style.id}.svg`);
    fs.writeFileSync(svgPath, svg);
    execFileSync('magick', ['-background', 'none', svgPath, '-resize', `${SIZE}x${SIZE}!`, pngPath]);
    fs.unlinkSync(svgPath);

    // Render B&W silhouette at exact cell pixel dimensions (w x h) and compute IoU against original mask
    const toMaskPx = (p) => ({
      x: +(xMid + p.x / mmPerPx).toFixed(2),
      y: +(yCenterPx - p.y / mmPerPx).toFixed(2)
    });
    const bezierPxPath = (pts, ox, oy, closed) => {
      if (!pts.length) return '';
      const p0 = toMaskPx({ x: pts[0].x + ox, y: pts[0].y + oy });
      let d = `M ${p0.x} ${p0.y}`;
      const n = closed ? pts.length : pts.length - 1;
      for (let i = 0; i < n; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        if (a.outDx || a.outDy || b.inDx || b.inDy) {
          const c1 = toMaskPx({ x: a.x + a.outDx + ox, y: a.y + a.outDy + oy });
          const c2 = toMaskPx({ x: b.x + b.inDx + ox, y: b.y + b.inDy + oy });
          const end = toMaskPx({ x: b.x + ox, y: b.y + oy });
          d += ` C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${end.x} ${end.y}`;
        } else {
          const end = toMaskPx({ x: b.x + ox, y: b.y + oy });
          d += ` L ${end.x} ${end.y}`;
        }
      }
      return d + (closed ? ' Z' : '');
    };

    const fullOuterPx = [...framePoints, ...leftFramePts.slice(1, -1)];
    const lensHolesSvg =
      style.mode === 'half-rim'
        ? ''
        : isSingleLens
          ? bezierPxPath(lensPoints, 0, 0, true)
          : `${bezierPxPath(lensPoints, rimCenterX, 0, true)} ${bezierPxPath(leftLensPts, -rimCenterX, 0, true)}`;
    const upperBarBwSvg = upperBridgePoints
      ? `<path d="${bezierPxPath(upperBridgePoints, 0, 0, true)}" fill="#000000"/>`
      : '';
    const bwSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <rect width="${w}" height="${h}" fill="#ffffff"/>
  <path d="${bezierPxPath(fullOuterPx, 0, 0, true)} ${lensHolesSvg}" fill="#000000" fill-rule="evenodd"/>
  ${upperBarBwSvg}
</svg>`;
    const bwSvgPath = path.join(outDir, `${String(style.num).padStart(2, '0')}-${style.id}-bw.svg`);
    const bwPngPath = path.join(outDir, `${String(style.num).padStart(2, '0')}-${style.id}-bw.png`);
    const origPngPath = path.join(outDir, `${String(style.num).padStart(2, '0')}-${style.id}-orig.png`);
    const comparePngPath = path.join(outDir, `${String(style.num).padStart(2, '0')}-${style.id}-compare.png`);

    fs.writeFileSync(bwSvgPath, bwSvg);
    execFileSync('magick', ['-background', 'white', bwSvgPath, '-resize', `${w}x${h}!`, bwPngPath]);
    execFileSync('magick', [
      SOURCE_IMAGE, '-crop', `${crop.w}x${crop.h}+${crop.x}+${crop.y}`, '+repage',
      '-resize', `${w}x${h}!`, origPngPath
    ]);
    const bwRaw = execFileSync('magick', [bwPngPath, '-colorspace', 'Gray', '-depth', '8', 'gray:-']);
    fs.unlinkSync(bwSvgPath);

    let inter = 0;
    let union = 0;
    for (let i = 0; i < mask.length; i++) {
      const a = mask[i];
      const b = bwRaw[i] < 145 ? 1 : 0;
      if (a && b) inter++;
      if (a || b) union++;
    }
    const iouPct = union > 0 ? +((inter / union) * 100).toFixed(1) : 0;

    execFileSync('magick', [origPngPath, bwPngPath, '+append', comparePngPath]);
    fs.unlinkSync(origPngPath);
    fs.unlinkSync(bwPngPath);

    console.log('Extracted:', {
      num: style.num,
      id: style.id,
      iouPct: `${iouPct}%`,
      framePts: framePoints.length,
      lensPts: lensPoints.length,
      rimCenterX,
      cutTop: payload.cutTop,
      cutBot: payload.cutBot,
      templeJoint,
      comparePngPath
    });
  } finally {
    await server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
