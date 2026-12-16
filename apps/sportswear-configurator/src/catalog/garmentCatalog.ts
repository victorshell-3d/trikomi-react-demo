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

const VECTORFLOW_DESIGNS: DesignPattern[] = Array.from({ length: 20 }, (_, i) => {
  const num = String(i + 1).padStart(2, '0');
  return {
    id: `vf-design-${num}`,
    name: `Design ${num}`,
    svg: `${BASE}designs/svg/design-${num}.svg`,
    thumb: `${BASE}designs/thumbs/design-${num}.png`,
  };
});

function makeWearPlaceholderThumb(pathD: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" stroke="#0f172a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="${pathD}" fill="#e2e8f0"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const GARMENT_CATALOG: WearDefinition[] = [
  {
    id: 'tshirt',
    name: 'T-Shirt',
    url: `${BASE}models/SoccerJersey.gltf`,
    thumb: makeWearPlaceholderThumb('M20 12l4 4a8 8 0 0 0 16 0l4-4 12 6-5 12-7-3v25H20V27l-7 3-5-12 12-6z'),
    mat: 'main',
    patterns: [...VECTORFLOW_DESIGNS],
  },
  {
    id: 'hoodie',
    name: 'Hoodie',
    url: `${BASE}models/RugbyJersey.gltf`,
    thumb: makeWearPlaceholderThumb('M22 14c0-5 4-8 10-8s10 3 10 8l12 6-3 26-7-2v10H20V44l-7 2-3-26 12-6z'),
    mat: 'main',
    patterns: [...VECTORFLOW_DESIGNS],
  },
  {
    id: 'fullsleeve',
    name: 'Full-Sleeve',
    url: `${BASE}models/RugbyJersey.gltf`,
    thumb: makeWearPlaceholderThumb('M20 12l4 4a8 8 0 0 0 16 0l4-4 14 10-4 24-7-2 2-15-5-3v26H20V26l-5 3 2 15-7 2-4-24 14-10z'),
    mat: 'main',
    patterns: [...VECTORFLOW_DESIGNS],
  },
  {
    id: 'polo',
    name: 'Polo',
    url: `${BASE}models/BasketballSinglet.gltf`,
    thumb: makeWearPlaceholderThumb('M22 10h20l2 4 11 5-4 11-7-3v25H20V27l-7 3-4-11 11-5 2-4zm10 4v10'),
    mat: 'main',
    patterns: [...VECTORFLOW_DESIGNS],
  },
];

export function getWearById(wearId: string): WearDefinition {
  return GARMENT_CATALOG.find((w) => w.id === wearId) ?? GARMENT_CATALOG[0];
}

export function getPatternById(wear: WearDefinition, patternId: string): DesignPattern {
  return wear.patterns.find((p) => p.id === patternId) ?? wear.patterns[0];
}
