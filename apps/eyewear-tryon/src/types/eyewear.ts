import type { FramePreset } from '@trikomi/core/eyewear';

export type NavSection = 'Eyewear Studio' | 'Builder' | 'Collections' | 'My Looks';

export type EyewearCategory =
  | 'Frames'
  | 'Sunglasses'
  | 'Premium'
  | 'Sport'
  | 'Futuristic';

export type StyleFilter = 'All' | 'Classic' | 'Modern' | 'Bold';

export type FrameFinish = 'Glossy' | 'Matte' | 'Brushed';

export type CustomizeTab = 'Customize' | 'Lens' | 'Frames';

export interface EyewearColorOption {
  id: string;
  name: string;
  hex: string;
}

export interface LensTintOption {
  id: string;
  label: string;
  color: string;
  opacity: number;
}

export interface FitAdjustments {
  width: number;  // 126 - 150 mm
  bridge: number; // 14 - 24 mm
  temple: number; // 135 - 155 mm
  height: number; // 36 - 54 mm
}

export interface EyewearProduct {
  id: string;
  name: string;
  category: EyewearCategory;
  styleTag: Exclude<StyleFilter, 'All'>;
  preset: FramePreset;
  defaultComboId: string;
  price: number;
  material: string;
  weightGrams: number;
}
