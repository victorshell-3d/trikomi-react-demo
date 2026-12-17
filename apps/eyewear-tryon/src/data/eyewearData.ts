import {
  FRAME_MATERIALS,
  FRAME_PRESETS,
  LENS_MATERIALS,
  MATERIAL_COMBOS,
  TEMPLE_PRESETS,
  type FrameMaterialSpec,
  type FramePreset,
  type LensMaterialSpec,
  type MaterialCombo,
} from '@trikomi/core/eyewear';
import {
  EyewearCategory,
  EyewearColorOption,
  EyewearProduct,
  FitAdjustments,
  FrameFinish,
  LensTintOption,
  NavSection,
  StyleFilter,
} from '../types/eyewear';

export {
  FRAME_MATERIALS,
  FRAME_PRESETS,
  LENS_MATERIALS,
  MATERIAL_COMBOS,
  TEMPLE_PRESETS,
};
export type { FrameMaterialSpec, FramePreset, LensMaterialSpec, MaterialCombo };

export const NAV_ITEMS: NavSection[] = [
  'Eyewear Studio',
  'Builder',
  'Collections',
  'My Looks',
];

export const CATEGORIES: EyewearCategory[] = [
  'Frames',
  'Sunglasses',
  'Premium',
  'Sport',
  'Futuristic',
];

export const STYLE_FILTERS: StyleFilter[] = ['All', 'Classic', 'Modern', 'Bold'];

export const FRAME_FINISHES: FrameFinish[] = ['Glossy', 'Matte', 'Brushed'];

const CURATED_FRAME_IDS = [
  'obsidian-tr90',
  'havana-acetate',
  'royal-24k-gold',
  'platinum-mirror',
  'royal-rose-gold',
  'nautical-navy',
  'emerald-glass',
  'sapphire-glass',
];

export const COLOR_SWATCHES: EyewearColorOption[] = CURATED_FRAME_IDS.map((id) => {
  const spec = FRAME_MATERIALS.find((m) => m.id === id) ?? FRAME_MATERIALS[0];
  return {
    id: spec.id,
    name: spec.name,
    hex: spec.color,
  };
});

const CURATED_LENS_IDS = [
  'cr39-ar',
  'polarized-smoke',
  'g15-green',
  'b15-brown',
  'grad-ocean',
  'grad-sunset',
  'gold-mirror',
  'violet-iridium',
];

export const LENS_TINTS: LensTintOption[] = CURATED_LENS_IDS.map((id) => {
  const spec = LENS_MATERIALS.find((l) => l.id === id) ?? LENS_MATERIALS[0];
  return {
    id: spec.id,
    label: spec.name,
    color: spec.color,
    opacity: spec.opacity,
  };
});

export const DEFAULT_FIT: FitAdjustments = {
  width: 138,
  bridge: 18,
  temple: 145,
  height: 44,
};

function classifyPreset(preset: FramePreset, index: number): {
  category: EyewearCategory;
  styleTag: Exclude<StyleFilter, 'All'>;
  defaultComboId: string;
  material: string;
  weightGrams: number;
  price: number;
} {
  const id = preset.id.toLowerCase();
  const mode = preset.frameMode ?? 'dual';

  if (mode === 'monoshield' || mode === 'doubleshield' || id.includes('visor') || id.includes('cyber') || id.includes('aero')) {
    return {
      category: id.includes('cyber') || id.includes('visor') ? 'Futuristic' : 'Sport',
      styleTag: 'Bold',
      defaultComboId: MATERIAL_COMBOS[index % MATERIAL_COMBOS.length].id,
      material: 'Ballistic Shield Polymer',
      weightGrams: 22,
      price: 320,
    };
  }

  if (id.startsWith('wire-') || id.startsWith('rimless-') || mode === 'rimless' || mode === 'half-rim') {
    return {
      category: 'Premium',
      styleTag: 'Modern',
      defaultComboId: MATERIAL_COMBOS[index % MATERIAL_COMBOS.length].id,
      material: 'Forged Japanese Titanium',
      weightGrams: 16,
      price: 310,
    };
  }

  if (id.includes('aviator') || id.includes('wayfarer') || id.includes('clubmaster')) {
    return {
      category: 'Sunglasses',
      styleTag: 'Classic',
      defaultComboId: MATERIAL_COMBOS[index % MATERIAL_COMBOS.length].id,
      material: 'Hand-Polished Cellulose Acetate',
      weightGrams: 24,
      price: 275,
    };
  }

  return {
    category: 'Frames',
    styleTag: index % 2 === 0 ? 'Classic' : 'Modern',
    defaultComboId: MATERIAL_COMBOS[index % MATERIAL_COMBOS.length].id,
    material: 'Italian Bio-Acetate',
    weightGrams: 23,
    price: 255,
  };
}

export function createProductFromPreset(
  preset: FramePreset,
  index: number,
  isCustom = false
): EyewearProduct {
  const meta = classifyPreset(preset, index);
  return {
    id: preset.id,
    name: preset.name,
    category: meta.category,
    styleTag: meta.styleTag,
    preset,
    defaultComboId: meta.defaultComboId,
    price: meta.price,
    material: isCustom ? 'Custom Studio Creation' : meta.material,
    weightGrams: meta.weightGrams,
    isCustom,
  };
}

export const EYEWEAR_CATALOG: EyewearProduct[] = FRAME_PRESETS.map((preset, index) =>
  createProductFromPreset(preset, index, false)
);
