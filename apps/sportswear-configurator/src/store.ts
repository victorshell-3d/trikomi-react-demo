import { makeAutoObservable } from 'mobx';
import { configStore } from './store/ConfiguratorStore';
import type { BottomStyle, GarmentCategory, TopConfig } from './catalog/garmentPresets';

export type SportswearDockPanel = 'wear' | 'pattern' | 'color' | 'fabric' | 'finishing' | null;
export type SportswearCameraView = 'front' | 'back' | 'left' | 'right';

export const SPORTSWEAR_COLOR_PALETTE = [
  '#ffffff',
  '#0f172a',
  '#dc2626',
  '#ea580c',
  '#eab308',
  '#16a34a',
  '#0284c7',
  '#4f46e5',
  '#9333ea',
  '#db2777',
] as const;

/**
 * Pure MobX UI contract store for `sportswear-configurator` (zero React imports).
 * Coordinates app-level UI state (`isUVEditorOpen`, `activePanel`, `cameraView`, `primaryColor`)
 * and exposes `cartPayload` while delegating garment/roster domain state to `configStore`.
 */
export class SportswearUiStore {
  isUVEditorOpen = false;
  activePanel: SportswearDockPanel = 'wear';
  cameraView: SportswearCameraView = 'front';
  primaryColor = '#0284c7';

  constructor() {
    makeAutoObservable(this, {}, { autoBind: true });
  }

  get activePresetLabel(): string {
    return configStore.activePresetLabel;
  }

  get activePresetId(): string {
    return configStore.activePresetId;
  }

  get canUndo(): boolean {
    return configStore.canUndo;
  }

  get canRedo(): boolean {
    return configStore.canRedo;
  }

  get garmentCategory(): GarmentCategory {
    return configStore.garmentCategory;
  }

  get topConfig(): TopConfig {
    return configStore.topConfig;
  }

  get bottomStyle(): BottomStyle {
    return configStore.bottomStyle;
  }

  get selectedPatternId(): string {
    return configStore.selectedPatternId;
  }

  get fabricMode(): string {
    return configStore.fabricMode;
  }

  get showAo(): boolean {
    return configStore.showAo;
  }

  get innerWhite(): boolean {
    return configStore.innerWhite;
  }

  get showStitches(): boolean {
    return configStore.showStitches;
  }

  get showEnvMap(): boolean {
    return configStore.showEnvMap;
  }

  get rosterCount(): number {
    return configStore.roster.length;
  }

  get roster() {
    return configStore.roster;
  }

  get cartPayload() {
    return {
      wearId: configStore.selectedWearId,
      patternId: configStore.selectedPatternId,
      garmentCategory: configStore.garmentCategory,
      presetId: configStore.activePresetId,
      presetLabel: configStore.activePresetLabel,
      topConfig: { ...configStore.topConfig },
      bottomStyle: configStore.bottomStyle,
      fabricMode: configStore.fabricMode,
      primaryColor: this.primaryColor,
      showAo: configStore.showAo,
      innerWhite: configStore.innerWhite,
      showStitches: configStore.showStitches,
      roster: configStore.roster.map((r) => ({ ...r })),
      sizeBreakdown: { ...configStore.sizeBreakdown },
    };
  }

  setUVEditorOpen(open: boolean): void {
    this.isUVEditorOpen = open;
  }

  toggleUVEditor(): void {
    this.isUVEditorOpen = !this.isUVEditorOpen;
  }

  setActivePanel(panel: SportswearDockPanel): void {
    this.activePanel = this.activePanel === panel ? null : panel;
  }

  setCameraView(view: SportswearCameraView): void {
    this.cameraView = view;
  }

  setPrimaryColor(hex: string): void {
    this.primaryColor = hex;
  }

  setGarmentCategory(category: GarmentCategory): void {
    configStore.setGarmentCategory(category);
  }

  updateTopConfig(partial: Partial<TopConfig>): void {
    configStore.updateTopConfig(partial);
  }

  setBottomStyle(style: BottomStyle): void {
    configStore.setBottomStyle(style);
  }

  setSelectedPattern(patternId: string): void {
    configStore.setSelectedPattern(patternId);
  }

  setFabricMode(mode: string): void {
    configStore.setFabricMode(mode);
  }

  setShowAo(show: boolean): void {
    configStore.setShowAo(show);
  }

  setInnerWhite(enabled: boolean): void {
    configStore.setInnerWhite(enabled);
  }

  setShowStitches(show: boolean): void {
    configStore.setShowStitches(show);
  }

  setShowEnvMap(show: boolean): void {
    configStore.setShowEnvMap(show);
  }

  undo(): void {
    configStore.undo();
  }

  redo(): void {
    configStore.redo();
  }

  openOrderForm(): void {
    configStore.setShowOrderForm(true);
  }

  addRosterPlayer(name: string, number: string, size: 'XS' | 'S' | 'M' | 'L' | 'XL' | '2XL') {
    return configStore.addRosterPlayer(name, number, size);
  }

  removeRosterPlayer(id: string): void {
    configStore.removeRosterPlayer(id);
  }
}

export const sportswearUiStore = new SportswearUiStore();
