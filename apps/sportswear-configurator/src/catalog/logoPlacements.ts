import type { BottomStyle, GarmentCategory, TopConfig } from './garmentPresets';

export interface LogoPlacement {
  id: string;
  label: string;
  shortLabel: string;
  group: 'Front' | 'Back' | 'Sleeves' | 'Legs' | 'Waist';
  /** Center position on the 2048x2048 UV canvas (V=1 at top -> y=0) */
  x: number;
  y: number;
  /** Default rendered logo bounding box width/height in 2048px canvas space */
  size: number;
  /** Optional quick camera angle hint when selecting this placement */
  cameraView: 'front' | 'back' | 'left' | 'right';
}

const TOP_FRONT_PLACEMENTS: LogoPlacement[] = [
  { id: 'left_chest', label: 'Left Chest (Crest)', shortLabel: 'L Chest', group: 'Front', x: 592, y: 344, size: 112, cameraView: 'front' },
  { id: 'right_chest', label: 'Right Chest', shortLabel: 'R Chest', group: 'Front', x: 328, y: 344, size: 112, cameraView: 'front' },
  { id: 'center_chest', label: 'Center Chest (Sponsor)', shortLabel: 'Center', group: 'Front', x: 460, y: 505, size: 260, cameraView: 'front' },
  { id: 'front_hem', label: 'Lower Front Hem (Tag)', shortLabel: 'Hem Tag', group: 'Front', x: 295, y: 810, size: 90, cameraView: 'front' },
];

const TOP_BACK_PLACEMENTS: LogoPlacement[] = [
  { id: 'back_nape', label: 'Back Collar / Nape', shortLabel: 'Nape', group: 'Back', x: 1362, y: 322, size: 92, cameraView: 'back' },
  { id: 'upper_back', label: 'Upper Back (Name)', shortLabel: 'Upper Back', group: 'Back', x: 1362, y: 405, size: 250, cameraView: 'back' },
  { id: 'center_back', label: 'Center Back', shortLabel: 'Back Mid', group: 'Back', x: 1362, y: 585, size: 240, cameraView: 'back' },
  { id: 'lower_back', label: 'Lower Back', shortLabel: 'Low Back', group: 'Back', x: 1362, y: 765, size: 130, cameraView: 'back' },
];

const TOP_SLEEVE_SHOULDER: LogoPlacement[] = [
  { id: 'left_shoulder', label: 'Left Shoulder', shortLabel: 'L Shoulder', group: 'Sleeves', x: 286, y: 1345, size: 128, cameraView: 'left' },
  { id: 'right_shoulder', label: 'Right Shoulder', shortLabel: 'R Shoulder', group: 'Sleeves', x: 839, y: 1345, size: 128, cameraView: 'right' },
];

const TOP_SLEEVE_FOREARM: LogoPlacement[] = [
  { id: 'left_forearm', label: 'Left Forearm / Cuff', shortLabel: 'L Forearm', group: 'Sleeves', x: 286, y: 1645, size: 112, cameraView: 'left' },
  { id: 'right_forearm', label: 'Right Forearm / Cuff', shortLabel: 'R Forearm', group: 'Sleeves', x: 839, y: 1645, size: 112, cameraView: 'right' },
];

const BOTTOM_PLACEMENTS: LogoPlacement[] = [
  { id: 'waist_center', label: 'Waistband Center', shortLabel: 'Waist', group: 'Waist', x: 1024, y: 112, size: 160, cameraView: 'front' },
  { id: 'thigh_front_left', label: 'Left Front Thigh', shortLabel: 'L Thigh', group: 'Legs', x: 755, y: 740, size: 128, cameraView: 'front' },
  { id: 'thigh_front_right', label: 'Right Front Thigh', shortLabel: 'R Thigh', group: 'Legs', x: 1292, y: 740, size: 128, cameraView: 'front' },
  { id: 'thigh_back_left', label: 'Left Back Leg', shortLabel: 'L Back', group: 'Back', x: 266, y: 740, size: 128, cameraView: 'back' },
  { id: 'thigh_back_right', label: 'Right Back Leg', shortLabel: 'R Back', group: 'Back', x: 1782, y: 740, size: 128, cameraView: 'back' },
];

/** Returns only real-world valid logo placements for the currently active garment preset */
export function getLogoPlacements(
  category: GarmentCategory,
  topConfig: TopConfig,
  _bottomStyle: BottomStyle
): LogoPlacement[] {
  if (category === 'bottom') {
    return BOTTOM_PLACEMENTS;
  }
  const list: LogoPlacement[] = [...TOP_FRONT_PLACEMENTS];
  // Split-front jackets have a center zipper; replace center chest with pocket/zipper-safe placements
  const filteredFront =
    topConfig.style === 'jacket' || topConfig.style === 'hoody_jacket'
      ? list.filter((p) => p.id !== 'center_chest')
      : list;

  // Basketball jersey has no sleeves
  const sleevePlacements: LogoPlacement[] =
    topConfig.style === 'basketball'
      ? []
      : topConfig.sleeve === 'long'
        ? [...TOP_SLEEVE_SHOULDER, ...TOP_SLEEVE_FOREARM]
        : [...TOP_SLEEVE_SHOULDER];

  return [...filteredFront, ...sleevePlacements, ...TOP_BACK_PLACEMENTS];
}

export function getPlacementById(
  placements: LogoPlacement[],
  id: string
): LogoPlacement | undefined {
  return placements.find((p) => p.id === id) ?? placements[0];
}
