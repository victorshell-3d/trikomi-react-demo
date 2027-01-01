import { makeAutoObservable } from 'mobx';
import { createContext, useContext } from 'react';
import { GARMENT_CATALOG, type WearDefinition } from '../catalog/garmentCatalog';
import {
  ENV_MAP_OPTIONS,
  formatPresetLabel,
  normalizeTopConfig,
  resolveTopPresetId,
  type BottomStyle,
  type GarmentCategory,
  type TopConfig,
} from '../catalog/garmentPresets';

export const GARMENT_SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL'] as const;
export type GarmentSize = (typeof GARMENT_SIZES)[number];

export interface RosterEntry {
  id: string;
  name: string;
  number: string;
  size: GarmentSize;
}

const STORAGE_KEY = 'trikomi_sportswear_config_v1';
const MAX_HISTORY = 30;

export interface OverlaySnapshot {
  id: string;
  src: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  isText?: boolean;
  role?: 'playerName' | 'playerNumber' | 'custom';
  text?: string;
  fontFamily?: string;
  textColor?: string;
  strokeColor?: string;
  strokeWidth?: number;
  outlineOffset?: number;
  outlineGap?: number;
}

const DEFAULT_PATTERN_ID = GARMENT_CATALOG[0].patterns[0].id;

interface PersistedSnapshot {
  selectedWearId: WearDefinition['id'];
  selectedPatternId?: string;
  selectedPatternByCategory: Record<GarmentCategory, string>;
  customPatternSvgByCategory?: Partial<Record<GarmentCategory, string>>;
  colorsByCategory?: Partial<Record<GarmentCategory, string[]>>;
  garmentCategory: GarmentCategory;
  topConfig: TopConfig;
  bottomStyle: BottomStyle;
  fabricMode: string;
  showAo: boolean;
  innerWhite: boolean;
  showStitches: boolean;
  envMapId?: string;
  showEnvMap?: boolean;
  roster: RosterEntry[];
  activeRosterId: string | null;
  overlays?: OverlaySnapshot[];
}

/** Pure UI state for the sportswear configurator wrapper. Engine state lives in SportswearPlugin. */
export class ConfiguratorStore {
  public selectedWearId: WearDefinition['id'] = GARMENT_CATALOG[0].id;
  public selectedPatternByCategory: Record<GarmentCategory, string> = {
    top: DEFAULT_PATTERN_ID,
    bottom: DEFAULT_PATTERN_ID,
  };
  public customPatternSvgByCategory: Partial<Record<GarmentCategory, string>> = {};
  public colorsByCategory: Partial<Record<GarmentCategory, string[]>> = {};
  public activePlacementId: string = '';

  // Smart toggleable garment builder state backed by sportswearMaster.t3d
  public garmentCategory: GarmentCategory = 'top';
  public topConfig: TopConfig = {
    cut: 'setin',
    style: 'round',
    sleeve: 'half',
    hem: 'nohem',
  };
  public bottomStyle: BottomStyle = '01_shorts';
  public fabricMode: string = 'auto';
  public showAo: boolean = true;
  public innerWhite: boolean = true;
  public showStitches: boolean = true;
  public envMapId: string = ENV_MAP_OPTIONS[0].id;
  public showEnvMap: boolean = false;

  public roster: RosterEntry[] = [
    { id: 'player-1', name: 'CARTER', number: '10', size: 'L' },
    { id: 'player-2', name: 'SILVA', number: '07', size: 'M' },
    { id: 'player-3', name: 'OKONKWO', number: '23', size: 'XL' },
  ];
  public activeRosterId: string | null = 'player-1';

  public showOrderForm: boolean = false;
  public orderScreenshots: string[] = [];

  private past: PersistedSnapshot[] = [];
  private future: PersistedSnapshot[] = [];
  private overlayBridge: {
    get: () => OverlaySnapshot[];
    set: (items: OverlaySnapshot[]) => void;
  } | null = null;
  private isRestoring = false;

  constructor() {
    this.hydrate();
    makeAutoObservable(this);
  }

  registerOverlayBridge(bridge: {
    get: () => OverlaySnapshot[];
    set: (items: OverlaySnapshot[]) => void;
  } | null) {
    this.overlayBridge = bridge;
  }

  recordExternalChange(prevOverlays?: OverlaySnapshot[]) {
    if (this.isRestoring) return;
    const snap = this.captureSnapshot();
    if (prevOverlays) {
      snap.overlays = prevOverlays;
    }
    this.past.push(snap);
    if (this.past.length > MAX_HISTORY) this.past.shift();
    this.future = [];
  }

  get canUndo(): boolean {
    return this.past.length > 0;
  }

  get canRedo(): boolean {
    return this.future.length > 0;
  }

  private captureSnapshot(): PersistedSnapshot {
    return {
      selectedWearId: this.selectedWearId,
      selectedPatternByCategory: { ...this.selectedPatternByCategory },
      customPatternSvgByCategory: { ...this.customPatternSvgByCategory },
      colorsByCategory: {
        ...(this.colorsByCategory.top ? { top: [...this.colorsByCategory.top] } : {}),
        ...(this.colorsByCategory.bottom ? { bottom: [...this.colorsByCategory.bottom] } : {}),
      },
      garmentCategory: this.garmentCategory,
      topConfig: { ...this.topConfig },
      bottomStyle: this.bottomStyle,
      fabricMode: this.fabricMode,
      showAo: this.showAo,
      innerWhite: this.innerWhite,
      showStitches: this.showStitches,
      envMapId: this.envMapId,
      showEnvMap: this.showEnvMap,
      roster: this.roster.map((r) => ({ ...r })),
      activeRosterId: this.activeRosterId,
      overlays: this.overlayBridge ? this.overlayBridge.get() : undefined,
    };
  }

  private applySnapshot(snap: PersistedSnapshot): void {
    this.isRestoring = true;
    try {
      this.selectedWearId = snap.selectedWearId;
      this.selectedPatternByCategory = { ...snap.selectedPatternByCategory };
      this.customPatternSvgByCategory = snap.customPatternSvgByCategory
        ? { ...snap.customPatternSvgByCategory }
        : {};
      this.colorsByCategory = {
        ...(snap.colorsByCategory?.top ? { top: [...snap.colorsByCategory.top] } : {}),
        ...(snap.colorsByCategory?.bottom ? { bottom: [...snap.colorsByCategory.bottom] } : {}),
      };
      this.garmentCategory = snap.garmentCategory;
      this.topConfig = { ...snap.topConfig };
      this.bottomStyle = snap.bottomStyle;
      this.fabricMode = snap.fabricMode;
      this.showAo = snap.showAo;
      this.innerWhite = snap.innerWhite;
      this.showStitches = snap.showStitches;
      if (snap.envMapId !== undefined) this.envMapId = snap.envMapId;
      if (snap.showEnvMap !== undefined) this.showEnvMap = snap.showEnvMap;
      this.roster = snap.roster.map((r) => ({ ...r }));
      this.activeRosterId = snap.activeRosterId;
      if (snap.overlays && this.overlayBridge) {
        this.overlayBridge.set(snap.overlays);
      }
      this.persist();
    } finally {
      this.isRestoring = false;
    }
  }

  private recordChange(): void {
    if (this.isRestoring) return;
    this.past.push(this.captureSnapshot());
    if (this.past.length > MAX_HISTORY) this.past.shift();
    this.future = [];
  }

  private persist(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const { overlays: _omit, ...uiOnly } = this.captureSnapshot();
      void _omit;
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(uiOnly));
    } catch {
      // Ignore quota / privacy mode storage errors
    }
  }

  private hydrate(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<PersistedSnapshot>;
      if (parsed.selectedWearId) this.selectedWearId = parsed.selectedWearId;
      if (parsed.selectedPatternByCategory) {
        this.selectedPatternByCategory = {
          top: parsed.selectedPatternByCategory.top || DEFAULT_PATTERN_ID,
          bottom: parsed.selectedPatternByCategory.bottom || DEFAULT_PATTERN_ID,
        };
      } else if (parsed.selectedPatternId) {
        this.selectedPatternByCategory = {
          top: parsed.selectedPatternId,
          bottom: parsed.selectedPatternId,
        };
      }
      if (parsed.customPatternSvgByCategory) {
        this.customPatternSvgByCategory = { ...parsed.customPatternSvgByCategory };
      }
      if (parsed.colorsByCategory) {
        this.colorsByCategory = {
          ...(Array.isArray(parsed.colorsByCategory.top) ? { top: [...parsed.colorsByCategory.top] } : {}),
          ...(Array.isArray(parsed.colorsByCategory.bottom) ? { bottom: [...parsed.colorsByCategory.bottom] } : {}),
        };
      }
      if (parsed.garmentCategory === 'top' || parsed.garmentCategory === 'bottom') {
        this.garmentCategory = parsed.garmentCategory;
      }
      if (parsed.topConfig) this.topConfig = normalizeTopConfig({ ...this.topConfig, ...parsed.topConfig });
      if (parsed.bottomStyle) this.bottomStyle = parsed.bottomStyle;
      if (typeof parsed.fabricMode === 'string') this.fabricMode = parsed.fabricMode;
      if (typeof parsed.showAo === 'boolean') this.showAo = parsed.showAo;
      if (typeof parsed.innerWhite === 'boolean') this.innerWhite = parsed.innerWhite;
      if (typeof parsed.showStitches === 'boolean') this.showStitches = parsed.showStitches;
      if (Array.isArray(parsed.roster)) this.roster = parsed.roster;
      if (parsed.activeRosterId !== undefined) this.activeRosterId = parsed.activeRosterId;
    } catch {
      // Ignore corrupted localStorage payload
    }
  }

  undo() {
    const prev = this.past.pop();
    if (!prev) return;
    this.future.push(this.captureSnapshot());
    this.applySnapshot(prev);
  }

  redo() {
    const next = this.future.pop();
    if (!next) return;
    this.past.push(this.captureSnapshot());
    this.applySnapshot(next);
  }

  get selectedPatternId(): string {
    return this.selectedPatternByCategory[this.garmentCategory];
  }

  get activePresetId(): string {
    return this.garmentCategory === 'bottom'
      ? this.bottomStyle
      : resolveTopPresetId(this.topConfig);
  }

  get activePresetLabel(): string {
    return formatPresetLabel(this.garmentCategory, this.topConfig, this.bottomStyle);
  }

  get sizeBreakdown(): Record<GarmentSize, number> {
    const counts: Record<GarmentSize, number> = {
      XS: 0,
      S: 0,
      M: 0,
      L: 0,
      XL: 0,
      '2XL': 0,
    };
    for (const entry of this.roster) {
      counts[entry.size]++;
    }
    return counts;
  }

  setGarmentCategory(category: GarmentCategory) {
    if (this.garmentCategory === category) return;
    this.recordChange();
    this.garmentCategory = category;
    this.activePlacementId = '';
    this.persist();
  }

  updateTopConfig(partial: Partial<TopConfig>) {
    this.recordChange();
    this.garmentCategory = 'top';
    this.topConfig = normalizeTopConfig({ ...this.topConfig, ...partial });
    if (this.topConfig.style === 'hoodie' || this.topConfig.style === 'hoody_jacket') {
      this.selectedWearId = 'hoodie';
    } else if (this.topConfig.style === 'polo') {
      this.selectedWearId = 'polo';
    } else if (this.topConfig.sleeve === 'long') {
      this.selectedWearId = 'fullsleeve';
    } else {
      this.selectedWearId = 'tshirt';
    }
    this.persist();
  }

  setBottomStyle(style: BottomStyle) {
    this.recordChange();
    this.garmentCategory = 'bottom';
    this.bottomStyle = style;
    this.activePlacementId = '';
    this.persist();
  }

  setFabricMode(mode: string) {
    this.recordChange();
    this.fabricMode = mode;
    this.persist();
  }

  setShowAo(show: boolean) {
    this.recordChange();
    this.showAo = show;
    this.persist();
  }

  setInnerWhite(enabled: boolean) {
    this.recordChange();
    this.innerWhite = enabled;
    this.persist();
  }

  setShowStitches(show: boolean) {
    this.recordChange();
    this.showStitches = show;
    this.persist();
  }

  setEnvMapId(id: string) {
    if (this.envMapId === id) return;
    this.recordChange();
    this.envMapId = id;
    this.persist();
  }

  setShowEnvMap(show: boolean) {
    if (this.showEnvMap === show) return;
    this.recordChange();
    this.showEnvMap = show;
    this.persist();
  }

  setActivePlacement(placementId: string) {
    this.activePlacementId = placementId;
  }

  setSelectedWear(wearId: WearDefinition['id'], patternId: string) {
    this.recordChange();
    this.selectedWearId = wearId;
    this.selectedPatternByCategory[this.garmentCategory] = patternId;
    this.persist();
  }

  setSelectedPattern(patternId: string, category: GarmentCategory = this.garmentCategory) {
    if (this.selectedPatternByCategory[category] === patternId) return;
    this.recordChange();
    this.selectedPatternByCategory[category] = patternId;
    this.persist();
  }

  setCustomPatternSvg(svgUrl: string, category: GarmentCategory = this.garmentCategory) {
    this.customPatternSvgByCategory[category] = svgUrl;
    this.persist();
  }

  setCategoryColors(colors: string[], category: GarmentCategory = this.garmentCategory, recordHistory = true) {
    const prev = this.colorsByCategory[category];
    if (prev && prev.length === colors.length && prev.every((c, i) => c === colors[i])) return;
    if (recordHistory) this.recordChange();
    this.colorsByCategory[category] = [...colors];
    this.persist();
  }

  getCategoryColors(category: GarmentCategory = this.garmentCategory): string[] | undefined {
    const colors = this.colorsByCategory[category];
    return colors ? [...colors] : undefined;
  }

  addRosterPlayer(name: string, number: string, size: GarmentSize): RosterEntry {
    this.recordChange();
    const entry: RosterEntry = {
      id: `player-${Date.now()}`,
      name: name.trim().toUpperCase() || 'PLAYER',
      number: number.trim() || '00',
      size,
    };
    this.roster.push(entry);
    this.activeRosterId = entry.id;
    this.persist();
    return entry;
  }

  updateRosterPlayer(id: string, updates: Partial<Omit<RosterEntry, 'id'>>) {
    const item = this.roster.find((r) => r.id === id);
    if (item) {
      this.recordChange();
      Object.assign(item, updates);
      this.persist();
    }
  }

  removeRosterPlayer(id: string) {
    this.recordChange();
    this.roster = this.roster.filter((r) => r.id !== id);
    if (this.activeRosterId === id) {
      this.activeRosterId = this.roster[0]?.id ?? null;
    }
    this.persist();
  }

  setActiveRosterId(id: string | null) {
    this.activeRosterId = id;
    this.persist();
  }

  setShowOrderForm(show: boolean) {
    this.showOrderForm = show;
  }

  setOrderScreenshots(shots: string[]) {
    this.orderScreenshots = shots;
  }
}

export const configStore = new ConfiguratorStore();
export const ConfigStoreContext = createContext<ConfiguratorStore>(configStore);

export const useConfigStore = () => {
  const store = useContext(ConfigStoreContext);
  if (!store) {
    throw new Error('useConfigStore must be used within a ConfigStoreContext.Provider');
  }
  return store;
};
