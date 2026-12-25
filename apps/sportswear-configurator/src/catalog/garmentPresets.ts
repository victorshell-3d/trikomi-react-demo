export type GarmentCategory = 'top' | 'bottom';
export type TopCut = 'setin' | 'raglan';
export type TopStyle = 'round' | 'vneck' | 'polo' | 'hoodie' | 'jacket' | 'hoody_jacket' | 'basketball';
export type TopSleeve = 'half' | 'long';
export type TopHem = 'nohem' | 'allhem';
export type BottomStyle = '01_shorts' | '02_pants' | '03_jogger';

export interface TopConfig {
  cut: TopCut;
  style: TopStyle;
  sleeve: TopSleeve;
  hem: TopHem;
}

export interface PresetManifestEntry {
  id: string;
  category: string;
  meshNames: string[];
}

export interface PresetManifest {
  topPresets: PresetManifestEntry[];
  bottomPresets: PresetManifestEntry[];
}

export interface AoManifest {
  version: number;
  top: Record<string, string>;
  bottom: Record<string, string>;
}

export interface FabricOption {
  id: string;
  label: string;
}

export interface EnvMapOption {
  id: string;
  label: string;
  file: string;
}

export const ENV_MAP_OPTIONS: EnvMapOption[] = [
  { id: 'env1', label: 'Env 1', file: '1c44ef3f-b9c3-49f6-a1ab-f77584056d1c.webp' },
  { id: 'env2', label: 'Env 2', file: '4ddc1287-1a10-4faf-aaef-a8543ab4a030.webp' },
];

export const FABRIC_OPTIONS: FabricOption[] = [
  { id: 'auto', label: 'Auto (Matched)' },
  { id: 'birdseye', label: 'Birdseye' },
  { id: 'jersey', label: 'Jersey' },
  { id: 'honeycomb', label: 'Honeycomb' },
  { id: 'pique', label: 'Piqué' },
  { id: 'basketball_mesh', label: 'Basketball Mesh' },
  { id: 'rib_1x1', label: 'Rib 1×1' },
  { id: 'rib_2x2', label: 'Rib 2×2' },
  { id: 'french_terry', label: 'French Terry' },
  { id: 'off', label: 'Smooth (Off)' },
];

export const TOP_STYLE_OPTIONS: Array<{ id: TopStyle; label: string }> = [
  { id: 'round', label: 'Round Neck' },
  { id: 'vneck', label: 'V-Neck' },
  { id: 'polo', label: 'Polo' },
  { id: 'hoodie', label: 'Hoodie' },
  { id: 'jacket', label: 'Jacket' },
  { id: 'hoody_jacket', label: 'Hoody Jacket' },
  { id: 'basketball', label: 'Basketball' },
];

export const BOTTOM_STYLE_OPTIONS: Array<{ id: BottomStyle; label: string }> = [
  { id: '01_shorts', label: 'Shorts' },
  { id: '02_pants', label: 'Pants' },
  { id: '03_jogger', label: 'Jogger' },
];

/** Exact lookup table mapping valid (hem, cut, style, sleeve) tuples to manifest preset IDs */
const TOP_PRESET_MAP: Record<string, string> = {
  // Polo — Set-In & Raglan
  'nohem|setin|polo|half': '01_nohem_setin_polo_half',
  'nohem|setin|polo|long': '02_nohem_setin_polo_long',
  'allhem|setin|polo|half': '03_hem_setin_polo_half',
  'allhem|setin|polo|long': '04_hem_setin_polo_long',
  'nohem|raglan|polo|half': '05_nohem_raglan_polo_half',
  'nohem|raglan|polo|long': '06_nohem_raglan_polo_long',
  'allhem|raglan|polo|half': '07_hem_raglan_polo_half',
  'allhem|raglan|polo|long': '08_hem_raglan_polo_long',
  // V-Neck — Set-In & Raglan
  'nohem|setin|vneck|half': '09_nohem_setin_vneck_half',
  'nohem|setin|vneck|long': '10_nohem_setin_vneck_long',
  'allhem|setin|vneck|half': '11_hem_setin_vneck_half',
  'allhem|setin|vneck|long': '12_hem_setin_vneck_long',
  'nohem|raglan|vneck|half': '13_nohem_raglan_vneck_half',
  'nohem|raglan|vneck|long': '14_nohem_raglan_vneck_long',
  'allhem|raglan|vneck|half': '15_hem_raglan_vneck_half',
  'allhem|raglan|vneck|long': '16_hem_raglan_vneck_long',
  // Round Neck — Set-In & Raglan
  'nohem|setin|round|half': '17_nohem_setin_round_half',
  'nohem|setin|round|long': '18_nohem_setin_round_long',
  'allhem|setin|round|half': '19_hem_setin_round_half',
  'allhem|setin|round|long': '20_hem_setin_round_long',
  'nohem|raglan|round|half': '21_nohem_raglan_round_half',
  'nohem|raglan|round|long': '22_nohem_raglan_round_long',
  'allhem|raglan|round|half': '23_hem_raglan_round_half',
  'allhem|raglan|round|long': '24_hem_raglan_round_long',
  // Hoodie — Set-In & Raglan
  'allhem|setin|hoodie|half': '25_hem_setin_hoodie_half',
  'allhem|setin|hoodie|long': '26_hem_setin_hoodie_long',
  'allhem|raglan|hoodie|half': '27_hem_raglan_hoodie_half',
  'allhem|raglan|hoodie|long': '28_hem_raglan_hoodie_long',
  // Jacket — Set-In & Raglan
  'allhem|setin|jacket|half': '29_hem_setin_jacket_half',
  'allhem|setin|jacket|long': '30_hem_setin_jacket_long',
  'allhem|raglan|jacket|half': '31_hem_raglan_jacket_half',
  'allhem|raglan|jacket|long': '32_hem_raglan_jacket_long',
  // Hoody Jacket — Set-In & Raglan
  'allhem|setin|hoody_jacket|half': '33_hem_setin_hoody_jacket_half',
  'allhem|setin|hoody_jacket|long': '34_hem_setin_hoody_jacket_long',
  'allhem|raglan|hoody_jacket|half': '35_hem_raglan_hoody_jacket_half',
  'allhem|raglan|hoody_jacket|long': '36_hem_raglan_hoody_jacket_long',
};

/** Returns valid toggle constraints for a given top style so every selection maps to a real preset */
export function normalizeTopConfig(next: TopConfig): TopConfig {
  if (next.style === 'basketball') {
    return { ...next, cut: 'setin', sleeve: 'half', hem: 'allhem' };
  }
  const hem: TopHem =
    next.style === 'hoodie' || next.style === 'jacket' || next.style === 'hoody_jacket'
      ? 'allhem'
      : next.hem;
  return { ...next, hem };
}

export function getAllowedCuts(style: TopStyle): TopCut[] {
  if (style === 'basketball') {
    return ['setin'];
  }
  return ['setin', 'raglan'];
}

export function getAllowedHems(style: TopStyle): TopHem[] {
  if (style === 'basketball' || style === 'hoodie' || style === 'jacket' || style === 'hoody_jacket') {
    return ['allhem'];
  }
  return ['nohem', 'allhem'];
}

export function getAllowedSleeves(style: TopStyle): TopSleeve[] {
  if (style === 'basketball') return [];
  return ['half', 'long'];
}

export function resolveTopPresetId(config: TopConfig): string {
  const norm = normalizeTopConfig(config);
  if (norm.style === 'basketball') return '37_basketball_jersey';
  const key = `${norm.hem}|${norm.cut}|${norm.style}|${norm.sleeve}`;
  return TOP_PRESET_MAP[key] ?? '17_nohem_setin_round_half';
}

export function formatPresetLabel(category: GarmentCategory, top: TopConfig, bottom: BottomStyle): string {
  if (category === 'bottom') {
    return BOTTOM_STYLE_OPTIONS.find((b) => b.id === bottom)?.label ?? 'Shorts';
  }
  if (top.style === 'basketball') return 'Basketball Jersey';
  const cutLabel = top.cut === 'raglan' ? 'Raglan' : 'Set-In';
  const styleLabel = TOP_STYLE_OPTIONS.find((s) => s.id === top.style)?.label ?? 'Round Neck';
  const sleeveLabel = top.sleeve === 'long' ? 'Long Sleeve' : 'Half Sleeve';
  const hemLabel = top.hem === 'allhem' ? 'Hemmed' : 'No Hem';
  return `${cutLabel} ${styleLabel} · ${sleeveLabel} · ${hemLabel}`;
}

export type PresetCycleEntry =
  | { category: 'top'; id: string; top: TopConfig }
  | { category: 'bottom'; id: BottomStyle };

/** Ordered list of all 37 top + 3 bottom presets for QA arrow-key cycling (?logos=true) */
export const ALL_PRESET_CYCLE: PresetCycleEntry[] = [
  ...Object.entries(TOP_PRESET_MAP).map(([key, id]): PresetCycleEntry => {
    const [hem, cut, style, sleeve] = key.split('|') as [TopHem, TopCut, TopStyle, TopSleeve];
    return { category: 'top', id, top: { hem, cut, style, sleeve } };
  }),
  {
    category: 'top',
    id: '37_basketball_jersey',
    top: { hem: 'allhem', cut: 'setin', style: 'basketball', sleeve: 'half' },
  },
  ...BOTTOM_STYLE_OPTIONS.map((b): PresetCycleEntry => ({ category: 'bottom', id: b.id })),
];
