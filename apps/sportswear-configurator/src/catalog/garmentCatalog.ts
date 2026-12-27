export interface DesignPattern {
  id: string;
  name: string;
  svg: string;
  thumb: string;
}

export interface WearDefinition {
  id: 'tshirt' | 'hoodie' | 'fullsleeve' | 'polo';
  name: string;
  url: string;
  thumb: string;
  mat: string;
  patterns: DesignPattern[];
}

const BASE = import.meta.env.BASE_URL;

const GEMINI_KITS: Array<{ id: string; name: string; file: string }> = [
  { id: 'kinetic-apex', name: 'Kinetic Apex', file: 'kinetic_apex.svg' },
  { id: 'aether-vanguard', name: 'Aether Vanguard', file: 'aether_vanguard.svg' },
  { id: 'emerald-pulse', name: 'Emerald Pulse', file: 'emerald_pulse.svg' },
  { id: 'carbon-strike', name: 'Carbon Strike', file: 'carbon_strike.svg' },
  { id: 'imperial-crest', name: 'Imperial Crest', file: 'imperial_crest.svg' },
  { id: 'arctic-storm', name: 'Arctic Storm', file: 'arctic_storm.svg' },
  { id: 'titanium-edge', name: 'Titanium Edge', file: 'titanium_edge.svg' },
  { id: 'desert-dune', name: 'Desert Dune', file: 'desert_dune.svg' },
  { id: 'volcanic-blaze', name: 'Volcanic Blaze', file: 'volcanic_blaze.svg' },
  { id: 'ocean-surge', name: 'Ocean Surge', file: 'ocean_surge.svg' },
  { id: 'burgundy-royal', name: 'Burgundy Royal', file: 'burgundy_royal.svg' },
  { id: 'cyber-volt', name: 'Cyber Volt', file: 'cyber_volt.svg' },
  { id: 'tactical-ops', name: 'Tactical Ops', file: 'tactical_ops.svg' },
  { id: 'blade-runner', name: 'Blade Runner', file: 'blade_runner.svg' },
  { id: 'violet-nova', name: 'Violet Nova', file: 'violet_nova.svg' },
  { id: 'slate-phantom', name: 'Slate Phantom', file: 'slate_phantom.svg' },
  { id: 'shadow-vector', name: 'Shadow Vector', file: 'shadow_vector.svg' },
  { id: 'emerald-v2', name: 'Emerald V2', file: 'emerald_v2.svg' },
  { id: 'apex-prism', name: 'Apex Prism', file: 'apex_prism.svg' },
  { id: 'carbon-apex', name: 'Carbon Apex', file: 'carbon_apex.svg' },
];

export const TOP_PATTERNS: DesignPattern[] = GEMINI_KITS.map((k) => {
  const base = k.file.replace('.svg', '');
  return {
    id: k.id,
    name: k.name,
    svg: `${BASE}models/patterns/${k.file}`,
    thumb: `${BASE}models/patterns/thumbs/${base}.webp`,
  };
});

export const BOTTOM_PATTERNS: DesignPattern[] = GEMINI_KITS.map((k) => {
  const base = k.file.replace('.svg', '');
  return {
    id: k.id,
    name: k.name,
    svg: `${BASE}models/patterns/bottom/${base}_bottom.svg`,
    thumb: `${BASE}models/patterns/thumbs/${base}_bottom.webp`,
  };
});

export const ALL_PATTERNS: DesignPattern[] = TOP_PATTERNS;

export function getPatternsForCategory(category: 'top' | 'bottom'): DesignPattern[] {
  return category === 'bottom' ? BOTTOM_PATTERNS : TOP_PATTERNS;
}

export function getPatternSvgForCategory(patternId: string, category: 'top' | 'bottom'): string {
  const list = getPatternsForCategory(category);
  return (list.find((p) => p.id === patternId) ?? list[0]).svg;
}

export const PRO_KIT_PATTERN: DesignPattern = TOP_PATTERNS[0];

function makeWearPlaceholderThumb(pathD: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" stroke="#0f172a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="${pathD}" fill="#e2e8f0"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const GARMENT_CATALOG: WearDefinition[] = [
  {
    id: 'tshirt',
    name: 'T-Shirt',
    url: `${BASE}models/sportswearMaster.t3d`,
    thumb: makeWearPlaceholderThumb('M20 12l4 4a8 8 0 0 0 16 0l4-4 12 6-5 12-7-3v25H20V27l-7 3-5-12 12-6z'),
    mat: 'main',
    patterns: [...ALL_PATTERNS],
  },
  {
    id: 'hoodie',
    name: 'Hoodie',
    url: `${BASE}models/sportswearMaster.t3d`,
    thumb: makeWearPlaceholderThumb('M22 14c0-5 4-8 10-8s10 3 10 8l12 6-3 26-7-2v10H20V44l-7 2-3-26 12-6z'),
    mat: 'main',
    patterns: [...ALL_PATTERNS],
  },
  {
    id: 'fullsleeve',
    name: 'Full-Sleeve',
    url: `${BASE}models/sportswearMaster.t3d`,
    thumb: makeWearPlaceholderThumb('M20 12l4 4a8 8 0 0 0 16 0l4-4 14 10-4 24-7-2 2-15-5-3v26H20V26l-5 3 2 15-7 2-4-24 14-10z'),
    mat: 'main',
    patterns: [...ALL_PATTERNS],
  },
  {
    id: 'polo',
    name: 'Polo',
    url: `${BASE}models/sportswearMaster.t3d`,
    thumb: makeWearPlaceholderThumb('M22 10h20l2 4 11 5-4 11-7-3v25H20V27l-7 3-4-11 11-5 2-4zm10 4v10'),
    mat: 'main',
    patterns: [...ALL_PATTERNS],
  },
];

export function getWearById(wearId: string): WearDefinition {
  return GARMENT_CATALOG.find((w) => w.id === wearId) ?? GARMENT_CATALOG[0];
}

export function getPatternById(wear: WearDefinition, patternId: string): DesignPattern {
  return wear.patterns.find((p) => p.id === patternId) ?? wear.patterns[0];
}
