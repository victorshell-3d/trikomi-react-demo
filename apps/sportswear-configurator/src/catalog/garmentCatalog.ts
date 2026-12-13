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
    patterns: [
      { id: 'tshirt-classic', name: 'Classic Stripe', svg: `${BASE}textures/FTB20_01.svg`, thumb: `${BASE}textures/FTB20_01.svg` },
      { id: 'tshirt-pro', name: 'Pro Panel', svg: `${BASE}textures/SoccerJersey.svg`, thumb: `${BASE}textures/SoccerJersey.svg` },
      { id: 'tshirt-hoop', name: 'Bold Hoop', svg: `${BASE}textures/JSY-85 RL.svg`, thumb: `${BASE}textures/JSY-85 RL.svg` },
    ],
  },
  {
    id: 'hoodie',
    name: 'Hoodie',
    url: `${BASE}models/RugbyJersey.gltf`,
    thumb: makeWearPlaceholderThumb('M22 14c0-5 4-8 10-8s10 3 10 8l12 6-3 26-7-2v10H20V44l-7 2-3-26 12-6z'),
    mat: 'main',
    patterns: [
      { id: 'hoodie-hoop', name: 'Varsity Stripe', svg: `${BASE}textures/JSY-85 RL.svg`, thumb: `${BASE}textures/JSY-85 RL.svg` },
      { id: 'hoodie-panel', name: 'Split Panel', svg: `${BASE}textures/SoccerJersey.svg`, thumb: `${BASE}textures/SoccerJersey.svg` },
      { id: 'hoodie-clean', name: 'Court Trim', svg: `${BASE}textures/BAS20_01.svg`, thumb: `${BASE}textures/BAS20_01.svg` },
    ],
  },
  {
    id: 'fullsleeve',
    name: 'Full-Sleeve',
    url: `${BASE}models/RugbyJersey.gltf`,
    thumb: makeWearPlaceholderThumb('M20 12l4 4a8 8 0 0 0 16 0l4-4 14 10-4 24-7-2 2-15-5-3v26H20V26l-5 3 2 15-7 2-4-24 14-10z'),
    mat: 'main',
    patterns: [
      { id: 'fs-stripe', name: 'Pro Stripe', svg: `${BASE}textures/JSY-85 RL.svg`, thumb: `${BASE}textures/JSY-85 RL.svg` },
      { id: 'fs-dynamic', name: 'Dynamic Cut', svg: `${BASE}textures/FTB20_01.svg`, thumb: `${BASE}textures/FTB20_01.svg` },
      { id: 'fs-mesh', name: 'Side Piping', svg: `${BASE}textures/BasketballSinglet.svg`, thumb: `${BASE}textures/BasketballSinglet.svg` },
    ],
  },
  {
    id: 'polo',
    name: 'Polo',
    url: `${BASE}models/BasketballSinglet.gltf`,
    thumb: makeWearPlaceholderThumb('M22 10h20l2 4 11 5-4 11-7-3v25H20V27l-7 3-4-11 11-5 2-4zm10 4v10'),
    mat: 'main',
    patterns: [
      { id: 'polo-trim', name: 'Collar Trim', svg: `${BASE}textures/BAS20_01.svg`, thumb: `${BASE}textures/BAS20_01.svg` },
      { id: 'polo-club', name: 'Club Crest', svg: `${BASE}textures/BasketballSinglet.svg`, thumb: `${BASE}textures/BasketballSinglet.svg` },
      { id: 'polo-stripe', name: 'Heritage Band', svg: `${BASE}textures/JSY-85 RL.svg`, thumb: `${BASE}textures/JSY-85 RL.svg` },
    ],
  },
];

export function getWearById(wearId: string): WearDefinition {
  return GARMENT_CATALOG.find((w) => w.id === wearId) ?? GARMENT_CATALOG[0];
}

export function getPatternById(wear: WearDefinition, patternId: string): DesignPattern {
  return wear.patterns.find((p) => p.id === patternId) ?? wear.patterns[0];
}
