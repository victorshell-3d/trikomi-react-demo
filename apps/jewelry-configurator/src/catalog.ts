import {
  AQUAMARINE_PENDANT_008_DESIGN,
  BANGLE_022_DESIGN,
  buildAquamarinePendant008,
  buildBangle022,
  buildCircularBangle002,
  buildCitrineRing009,
  buildCluster023,
  buildCushionHaloEarring001,
  buildDrops025,
  buildEmeraldDrops010,
  buildEmeraldRing004,
  buildFloralNecklace003,
  buildPearlDrops021,
  buildRing026,
  buildRubyBracelet006,
  buildRubyCuff007,
  buildRubyScrollDrops011,
  buildSapphireDrops005,
  buildSapphireNecklace012,
  CIRCULAR_BANGLE_002_DESIGN,
  CITRINE_RING_009_DESIGN,
  CLUSTER_023_DESIGN,
  CUSHION_HALO_EARRING_001_DESIGN,
  DROPS_025_DESIGN,
  EMERALD_DROPS_010_DESIGN,
  EMERALD_RING_004_DESIGN,
  FLORAL_NECKLACE_003_DESIGN,
  JewelryBuilder,
  PEARL_DROPS_021_DESIGN,
  RING_026_DESIGN,
  RUBY_BRACELET_006_DESIGN,
  RUBY_CUFF_007_DESIGN,
  RUBY_SCROLL_DROPS_011_DESIGN,
  SAPPHIRE_DROPS_005_DESIGN,
  SAPPHIRE_NECKLACE_012_DESIGN,
} from '@trikomi/core';
import type { JewelryDesignConfig } from '@trikomi/core';

export type MetalId = 'platinum' | 'yellow' | 'rose';
export type GemId = 'lavender' | 'diamond' | 'emerald' | 'sapphire';
export type PearlId = 'ivory' | 'champagne' | 'blush' | 'tahitian';
export type StudioMood = 'atelier' | 'gallery' | 'nocturne';

export interface PearlOption {
  id: PearlId;
  label: string;
  title: string;
  hex: number;
  sheenHex: number;
  css: string;
}

export interface PieceGemTypes {
  hasDiamond: boolean;
  hasColored: boolean;
  coloredLabel: string;
  hasPearl: boolean;
}

export interface MetalOption {
  id: MetalId;
  label: string;
  full: string;
  title: string;
  hex: number;
  baseRoughness: number;
}

export interface GemOption {
  id: GemId;
  label: string;
  full: string;
  title: string;
  hex: number;
  tint: string;
  horizon: string;
  refractiveIndex: number;
}

export interface ProceduralPiece {
  id: string;
  num: string;
  name: string;
  eyebrow: string;
  model: string;
  defaultGem: GemId;
  design: JewelryDesignConfig;
  build: (builder: JewelryBuilder) => void;
}

export const METALS: Record<MetalId, MetalOption> = {
  platinum: {
    id: 'platinum',
    label: 'Platinum',
    full: 'Platinum 950',
    title: 'Platinum 950',
    hex: 0xd9dde6,
    baseRoughness: 0.12,
  },
  yellow: {
    id: 'yellow',
    label: 'Yellow Gold',
    full: '18K Yellow Gold',
    title: '18K Yellow Gold',
    hex: 0xffba59,
    baseRoughness: 0.14,
  },
  rose: {
    id: 'rose',
    label: 'Rose Gold',
    full: '18K Rose Gold',
    title: '18K Rose Gold',
    hex: 0xd08978,
    baseRoughness: 0.15,
  },
};

export const METAL_ORDER: MetalId[] = ['platinum', 'yellow', 'rose'];

export const GEMS: Record<GemId, GemOption> = {
  lavender: {
    id: 'lavender',
    label: 'Lavender',
    full: 'Lavender Amethyst',
    title: 'Lavender Amethyst',
    hex: 0x3026d1,
    tint: 'rgba(200, 182, 255, 0.14)',
    horizon: 'rgba(200, 182, 255, 0.22)',
    refractiveIndex: 1.77,
  },
  diamond: {
    id: 'diamond',
    label: 'Diamond',
    full: 'D-Flawless Diamond',
    title: 'Clear Diamond',
    hex: 0xf3f7ff,
    tint: 'rgba(224, 232, 248, 0.11)',
    horizon: 'rgba(224, 232, 248, 0.18)',
    refractiveIndex: 2.417,
  },
  emerald: {
    id: 'emerald',
    label: 'Emerald',
    full: 'Colombian Emerald',
    title: 'Emerald Green',
    hex: 0x02783b,
    tint: 'rgba(64, 186, 128, 0.13)',
    horizon: 'rgba(64, 186, 128, 0.20)',
    refractiveIndex: 1.77,
  },
  sapphire: {
    id: 'sapphire',
    label: 'Sapphire',
    full: 'Royal Sapphire',
    title: 'Royal Sapphire',
    hex: 0x041694,
    tint: 'rgba(72, 128, 235, 0.14)',
    horizon: 'rgba(72, 128, 235, 0.22)',
    refractiveIndex: 1.77,
  },
};

export const GEM_ORDER: GemId[] = ['lavender', 'diamond', 'emerald', 'sapphire'];

export const PEARL_TONES: Record<PearlId, PearlOption> = {
  ivory: {
    id: 'ivory',
    label: 'Ivory',
    title: 'South Sea Ivory Pearl',
    hex: 0xf6f1e8,
    sheenHex: 0xffeef6,
    css: 'radial-gradient(circle at 32% 28%, #ffffff 0%, #f1e9dc 52%, #bfb4a2 100%)',
  },
  champagne: {
    id: 'champagne',
    label: 'Champagne',
    title: 'Golden Champagne Pearl',
    hex: 0xebd7b5,
    sheenHex: 0xfff3dc,
    css: 'radial-gradient(circle at 32% 28%, #fff8e6 0%, #e4cfa8 52%, #9e845c 100%)',
  },
  blush: {
    id: 'blush',
    label: 'Blush',
    title: 'Rose Akoya Pearl',
    hex: 0xf2dce0,
    sheenHex: 0xffd6e4,
    css: 'radial-gradient(circle at 32% 28%, #fff4f6 0%, #e8cbd1 52%, #a8828b 100%)',
  },
  tahitian: {
    id: 'tahitian',
    label: 'Tahitian',
    title: 'Tahitian Black Pearl',
    hex: 0x3b4048,
    sheenHex: 0x7ec4b6,
    css: 'radial-gradient(circle at 32% 28%, #8f9aa8 0%, #3d444d 50%, #15191f 100%)',
  },
};

export const PEARL_ORDER: PearlId[] = ['ivory', 'champagne', 'blush', 'tahitian'];

export const STUDIO_MOODS: StudioMood[] = ['atelier', 'gallery', 'nocturne'];

export const CATALOG: ProceduralPiece[] = [
  { id: '026', num: '26', name: 'Tanzanite', eyebrow: 'SERIES 26 / CUSHION CUT', model: 'Tanzanite 26', defaultGem: 'lavender', design: RING_026_DESIGN, build: buildRing026 },
  { id: '025', num: '25', name: 'Ruby Drop', eyebrow: 'SERIES 25 / FLORAL DROPS', model: 'Ruby Drops 25', defaultGem: 'emerald', design: DROPS_025_DESIGN, build: buildDrops025 },
  { id: '023', num: '23', name: 'Cluster', eyebrow: 'SERIES 23 / PEAR CLUSTER', model: 'Cluster 23', defaultGem: 'emerald', design: CLUSTER_023_DESIGN, build: buildCluster023 },
  { id: '022', num: '22', name: 'Bangle', eyebrow: 'SERIES 22 / CUFF BANGLE', model: 'Bangle 22', defaultGem: 'sapphire', design: BANGLE_022_DESIGN, build: buildBangle022 },
  { id: '021', num: '21', name: 'Pearl', eyebrow: 'SERIES 21 / PEARL DROPS', model: 'Pearl Drops 21', defaultGem: 'diamond', design: PEARL_DROPS_021_DESIGN, build: buildPearlDrops021 },
  { id: '012', num: '12', name: 'Collier', eyebrow: 'SERIES 12 / SCROLL NECKLACE', model: 'Collier 12', defaultGem: 'sapphire', design: SAPPHIRE_NECKLACE_012_DESIGN, build: buildSapphireNecklace012 },
  { id: '011', num: '11', name: 'Scroll', eyebrow: 'SERIES 11 / SCROLL DROPS', model: 'Scroll 11', defaultGem: 'lavender', design: RUBY_SCROLL_DROPS_011_DESIGN, build: buildRubyScrollDrops011 },
  { id: '010', num: '10', name: 'Émeraude', eyebrow: 'SERIES 10 / PEAR DROPS', model: 'Émeraude 10', defaultGem: 'emerald', design: EMERALD_DROPS_010_DESIGN, build: buildEmeraldDrops010 },
  { id: '009', num: '09', name: 'Citrine', eyebrow: 'SERIES 09 / CUSHION RING', model: 'Citrine 09', defaultGem: 'lavender', design: CITRINE_RING_009_DESIGN, build: buildCitrineRing009 },
  { id: '008', num: '08', name: 'Aqua', eyebrow: 'SERIES 08 / PENDANT', model: 'Aqua 08', defaultGem: 'sapphire', design: AQUAMARINE_PENDANT_008_DESIGN, build: buildAquamarinePendant008 },
  { id: '007', num: '07', name: 'Cuff', eyebrow: 'SERIES 07 / OPEN CUFF', model: 'Cuff 07', defaultGem: 'emerald', design: RUBY_CUFF_007_DESIGN, build: buildRubyCuff007 },
  { id: '006', num: '06', name: 'Bracelet', eyebrow: 'SERIES 06 / TENNIS LINK', model: 'Bracelet 06', defaultGem: 'lavender', design: RUBY_BRACELET_006_DESIGN, build: buildRubyBracelet006 },
  { id: '005', num: '05', name: 'Saphir', eyebrow: 'SERIES 05 / DROP EARRINGS', model: 'Saphir 05', defaultGem: 'sapphire', design: SAPPHIRE_DROPS_005_DESIGN, build: buildSapphireDrops005 },
  { id: '004', num: '04', name: 'Imperial', eyebrow: 'SERIES 04 / EMERALD RING', model: 'Imperial 04', defaultGem: 'emerald', design: EMERALD_RING_004_DESIGN, build: buildEmeraldRing004 },
  { id: '003', num: '03', name: 'Flora', eyebrow: 'SERIES 03 / FLORAL COLLAR', model: 'Flora 03', defaultGem: 'diamond', design: FLORAL_NECKLACE_003_DESIGN, build: buildFloralNecklace003 },
  { id: '002', num: '02', name: 'Halo Band', eyebrow: 'SERIES 02 / TRIPLE ROW', model: 'Halo Band 02', defaultGem: 'diamond', design: CIRCULAR_BANGLE_002_DESIGN, build: buildCircularBangle002 },
  { id: '001', num: '01', name: 'Cushion', eyebrow: 'SERIES 01 / HOOP EARRING', model: 'Cushion 01', defaultGem: 'diamond', design: CUSHION_HALO_EARRING_001_DESIGN, build: buildCushionHaloEarring001 },
];

export function getPieceThumb(id: string): string {
  return `${import.meta.env.BASE_URL}thumbs/${id}.png`;
}

export function tintToHex([r, g, b]: [number, number, number]): number {
  return Math.round(r * 255) * 65536 + Math.round(g * 255) * 256 + Math.round(b * 255);
}
