import { runInAction } from 'mobx';
import {
  eyewearStore,
  type FrameMode,
  type FramePreset,
  type PathPoint,
} from '@trikomi/core/eyewear';
import {
  CartItem,
  CustomMaterialCombo,
  EyewearCategory,
  FitAdjustments,
  FrameFinish,
  NavSection,
} from '../types/eyewear';
import { DEFAULT_FIT, EYEWEAR_CATALOG } from './eyewearData';

export const STUDIO_STORAGE_KEY = 'trikomi_eyewear_studio_v1';
export const STUDIO_STORAGE_VERSION = 1;

export interface EyewearStoreSnapshot {
  lensWidth: number;
  lensHeight: number;
  bridgeWidth: number;
  rimThickness: number;
  templeLength: number;
  frameColor: string;
  lensTint: string;
  lensOpacity: number;
  frameMaterialId: string;
  templeMaterialId: string;
  lensMaterialId: string;
  activeComboId: string | null;
  activeFrameId: string;
  activeTempleId: string;
  showNosePads: boolean;
  showEndpieceLugs: boolean;
  gradientLens: boolean;
  frameCrop: number;
  frameMode: FrameMode;
  presetRimCenterX: number | null;
  templeJoint: { x: number; y: number } | null;
  upperBridgePoints: PathPoint[] | null;
  lensPoints: PathPoint[];
  framePoints: PathPoint[];
  templePoints: PathPoint[];
  wrapPoints: PathPoint[];
}

export interface StudioPersistedData {
  version: number;
  workspaceState: EyewearStoreSnapshot;
  customFrames: FramePreset[];
  customCombos: CustomMaterialCombo[];
  frameOverrides: Record<string, FramePreset>;
  comboOverrides: Record<string, CustomMaterialCombo>;
  deletedFrameIds: string[];
  deletedComboIds: string[];
  wishlistedIds: string[];
  cartItems: CartItem[];
  activeNav: NavSection;
  activeCategory: EyewearCategory;
  selectedProductId: string;
  selectedFinish: FrameFinish;
  antiReflective: boolean;
  blueLightFilter: boolean;
  fit: FitAdjustments;
}

function clonePoints(pts: PathPoint[]): PathPoint[] {
  return pts.map((p) => ({ ...p }));
}

function pointsToSvgPath(pts: PathPoint[], mirrorX = false, offsetX = 0): string {
  if (pts.length < 2) return '';
  const sx = mirrorX ? -1 : 1;
  const xOf = (x: number) => ((x + offsetX) * sx).toFixed(2);
  const yOf = (y: number) => (-y).toFixed(2);

  let d = `M ${xOf(pts[0].x)} ${yOf(pts[0].y)}`;
  for (let i = 0; i < pts.length; i++) {
    const curr = pts[i];
    const next = pts[(i + 1) % pts.length];
    const cp1x = ((curr.x + curr.outDx + offsetX) * sx).toFixed(2);
    const cp1y = (-(curr.y + curr.outDy)).toFixed(2);
    const cp2x = ((next.x + next.inDx + offsetX) * sx).toFixed(2);
    const cp2y = (-(next.y + next.inDy)).toFixed(2);
    d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${xOf(next.x)} ${yOf(next.y)}`;
  }
  return `${d} Z`;
}

export function buildFrameThumbSvg(
  lensPoints: PathPoint[],
  framePoints: PathPoint[],
  rimCenterX: number | null,
  frameMode: FrameMode
): { svgViewBox: string; thumbPaths: { role: 'lens' | 'frame'; d: string }[] } {
  const cx = rimCenterX ?? 34;
  const paths: { role: 'lens' | 'frame'; d: string }[] = [];

  if (frameMode === 'monoshield') {
    if (lensPoints.length >= 2) {
      const d = pointsToSvgPath(lensPoints, false, 0);
      if (d) paths.push({ role: 'lens', d });
    }
    if (framePoints.length >= 2) {
      const d = pointsToSvgPath(framePoints, false, 0);
      if (d) paths.push({ role: 'frame', d });
    }
  } else {
    if (lensPoints.length >= 2) {
      const dR = pointsToSvgPath(lensPoints, false, cx);
      const dL = pointsToSvgPath(lensPoints, true, cx);
      if (dR) paths.push({ role: 'lens', d: dR });
      if (dL) paths.push({ role: 'lens', d: dL });
    }
    if (framePoints.length >= 2 && frameMode !== 'rimless') {
      const dR = pointsToSvgPath(framePoints, false, 0);
      const dL = pointsToSvgPath(framePoints, true, 0);
      if (dR) paths.push({ role: 'frame', d: dR });
      if (dL) paths.push({ role: 'frame', d: dL });
    }
  }

  let minX = -75;
  let maxX = 75;
  let minY = -36;
  let maxY = 36;
  const allPts = [
    ...lensPoints.map((p) => ({ x: p.x + (frameMode === 'monoshield' ? 0 : cx), y: -p.y })),
    ...framePoints.map((p) => ({ x: p.x, y: -p.y })),
  ];
  if (allPts.length > 0) {
    const absMaxX = Math.max(...allPts.map((p) => Math.abs(p.x)), 40);
    const ptMinY = Math.min(...allPts.map((p) => p.y), -22);
    const ptMaxY = Math.max(...allPts.map((p) => p.y), 22);
    minX = Math.floor(-absMaxX - 6);
    maxX = Math.ceil(absMaxX + 6);
    minY = Math.floor(ptMinY - 6);
    maxY = Math.ceil(ptMaxY + 6);
  }

  return {
    svgViewBox: `${minX} ${minY} ${maxX - minX} ${maxY - minY}`,
    thumbPaths: paths,
  };
}

export function exportEyewearStoreSnapshot(): EyewearStoreSnapshot {
  return {
    lensWidth: eyewearStore.lensWidth,
    lensHeight: eyewearStore.lensHeight,
    bridgeWidth: eyewearStore.bridgeWidth,
    rimThickness: eyewearStore.rimThickness,
    templeLength: eyewearStore.templeLength,
    frameColor: eyewearStore.frameColor,
    lensTint: eyewearStore.lensTint,
    lensOpacity: eyewearStore.lensOpacity,
    frameMaterialId: eyewearStore.frameMaterialId,
    templeMaterialId: eyewearStore.templeMaterialId,
    lensMaterialId: eyewearStore.lensMaterialId,
    activeComboId: eyewearStore.activeComboId,
    activeFrameId: eyewearStore.activeFrameId,
    activeTempleId: eyewearStore.activeTempleId,
    showNosePads: eyewearStore.showNosePads,
    showEndpieceLugs: eyewearStore.showEndpieceLugs,
    gradientLens: eyewearStore.gradientLens,
    frameCrop: eyewearStore.frameCrop,
    frameMode: eyewearStore.frameMode,
    presetRimCenterX: eyewearStore.presetRimCenterX,
    templeJoint: eyewearStore.templeJoint ? { ...eyewearStore.templeJoint } : null,
    upperBridgePoints: eyewearStore.upperBridgePoints ? clonePoints(eyewearStore.upperBridgePoints) : null,
    lensPoints: clonePoints(eyewearStore.lensPoints),
    framePoints: clonePoints(eyewearStore.framePoints),
    templePoints: clonePoints(eyewearStore.templePoints),
    wrapPoints: clonePoints(eyewearStore.wrapPoints),
  };
}

export function hydrateEyewearStoreSnapshot(snap: EyewearStoreSnapshot): void {
  runInAction(() => {
    eyewearStore.lensWidth = snap.lensWidth;
    eyewearStore.lensHeight = snap.lensHeight;
    eyewearStore.bridgeWidth = snap.bridgeWidth;
    eyewearStore.rimThickness = snap.rimThickness;
    eyewearStore.templeLength = snap.templeLength;
    eyewearStore.frameColor = snap.frameColor;
    eyewearStore.lensTint = snap.lensTint;
    eyewearStore.lensOpacity = snap.lensOpacity;
    eyewearStore.frameMaterialId = snap.frameMaterialId ?? 'havana-acetate';
    eyewearStore.templeMaterialId = snap.templeMaterialId ?? 'champagne-gold';
    eyewearStore.lensMaterialId = snap.lensMaterialId ?? 'cr39-ar';
    eyewearStore.activeComboId = snap.activeComboId ?? null;
    eyewearStore.activeFrameId = snap.activeFrameId ?? 'wayfarer';
    eyewearStore.activeTempleId = snap.activeTempleId ?? 'skull';
    eyewearStore.showNosePads = Boolean(snap.showNosePads);
    eyewearStore.showEndpieceLugs = Boolean(snap.showEndpieceLugs);
    eyewearStore.gradientLens = Boolean(snap.gradientLens);
    eyewearStore.frameCrop = snap.frameCrop ?? 0;
    eyewearStore.frameMode = snap.frameMode ?? 'dual';
    eyewearStore.presetRimCenterX = snap.presetRimCenterX ?? null;
    eyewearStore.templeJoint = snap.templeJoint ? { ...snap.templeJoint } : null;
    eyewearStore.upperBridgePoints = snap.upperBridgePoints ? clonePoints(snap.upperBridgePoints) : null;
    if (Array.isArray(snap.lensPoints) && snap.lensPoints.length >= 3) {
      eyewearStore.lensPoints = clonePoints(snap.lensPoints);
    }
    if (Array.isArray(snap.framePoints) && snap.framePoints.length >= 2) {
      eyewearStore.framePoints = clonePoints(snap.framePoints);
    }
    if (Array.isArray(snap.templePoints) && snap.templePoints.length >= 2) {
      eyewearStore.templePoints = clonePoints(snap.templePoints);
    }
    if (Array.isArray(snap.wrapPoints) && snap.wrapPoints.length >= 2) {
      eyewearStore.wrapPoints = clonePoints(snap.wrapPoints);
    }
    eyewearStore.pointsVersion++;
  });
}

export function createInitialStudioData(): StudioPersistedData {
  const defaultProduct = EYEWEAR_CATALOG[0];
  runInAction(() => {
    eyewearStore.applyFramePreset(
      defaultProduct.preset.lensPoints,
      defaultProduct.preset.framePoints,
      defaultProduct.preset.rimCenterX,
      {
        id: defaultProduct.preset.id,
        frameMode: defaultProduct.preset.frameMode,
        upperBridgePoints: defaultProduct.preset.upperBridgePoints,
        templeJoint: defaultProduct.preset.templeJoint,
      }
    );
    eyewearStore.applyMaterialCombo(defaultProduct.defaultComboId);
  });

  return {
    version: STUDIO_STORAGE_VERSION,
    workspaceState: exportEyewearStoreSnapshot(),
    customFrames: [],
    customCombos: [],
    frameOverrides: {},
    comboOverrides: {},
    deletedFrameIds: [],
    deletedComboIds: [],
    wishlistedIds: [],
    cartItems: [],
    activeNav: 'Eyewear Studio',
    activeCategory: 'Frames',
    selectedProductId: defaultProduct.id,
    selectedFinish: 'Glossy',
    antiReflective: true,
    blueLightFilter: false,
    fit: { ...DEFAULT_FIT },
  };
}

export function saveStudioData(data: StudioPersistedData): void {
  try {
    window.localStorage.setItem(STUDIO_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota/private-mode storage failures gracefully
  }
}

export function loadOrSeedStudioData(): StudioPersistedData {
  try {
    const raw = window.localStorage.getItem(STUDIO_STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (
        typeof parsed === 'object' &&
        parsed !== null &&
        'version' in parsed &&
        parsed.version === STUDIO_STORAGE_VERSION &&
        'workspaceState' in parsed &&
        typeof parsed.workspaceState === 'object' &&
        parsed.workspaceState !== null
      ) {
        const candidate = parsed as StudioPersistedData;
        return {
          ...createInitialStudioData(),
          ...candidate,
          customFrames: Array.isArray(candidate.customFrames) ? candidate.customFrames : [],
          customCombos: Array.isArray(candidate.customCombos) ? candidate.customCombos : [],
          frameOverrides:
            candidate.frameOverrides && typeof candidate.frameOverrides === 'object'
              ? candidate.frameOverrides
              : {},
          comboOverrides:
            candidate.comboOverrides && typeof candidate.comboOverrides === 'object'
              ? candidate.comboOverrides
              : {},
          deletedFrameIds: Array.isArray(candidate.deletedFrameIds) ? candidate.deletedFrameIds : [],
          deletedComboIds: Array.isArray(candidate.deletedComboIds) ? candidate.deletedComboIds : [],
          wishlistedIds: Array.isArray(candidate.wishlistedIds) ? candidate.wishlistedIds : [],
          cartItems: Array.isArray(candidate.cartItems) ? candidate.cartItems : [],
          fit: candidate.fit ?? { ...DEFAULT_FIT },
        };
      }
    }
  } catch {
    // Fallback to initial seed below
  }

  const seeded = createInitialStudioData();
  saveStudioData(seeded);
  return seeded;
}

export function resetStudioStorage(): StudioPersistedData {
  try {
    window.localStorage.removeItem(STUDIO_STORAGE_KEY);
  } catch {
    // Ignore
  }
  const seeded = createInitialStudioData();
  saveStudioData(seeded);
  return seeded;
}
