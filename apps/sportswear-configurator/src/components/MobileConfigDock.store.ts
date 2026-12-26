import { makeAutoObservable } from 'mobx';
import { DEFAULT_PATTERN_CONFIG, type PatternConfig } from '@trikomi/core';
import type { GarmentSize } from '../store/ConfiguratorStore';

export type ActivePanel =
  | 'wear'
  | 'pattern'
  | 'color'
  | 'texture'
  | 'logo'
  | 'text'
  | 'roster'
  | 'finishing'
  | null;

export class MobileConfigDockStore {
  activePanel: ActivePanel = 'color';
  newTextStr = '';
  selectedFont = 'Anton';
  selectedTextColor = '#ffffff';
  rosterName = '';
  rosterNumber = '';
  rosterSize: GarmentSize = 'L';
  showCustomPattern = false;
  customPattern: PatternConfig = {
    ...DEFAULT_PATTERN_CONFIG,
    colors: { ...DEFAULT_PATTERN_CONFIG.colors },
    frame: { ...DEFAULT_PATTERN_CONFIG.frame },
  };

  constructor() {
    makeAutoObservable(this, {}, { autoBind: true });
  }

  setActivePanel(panel: ActivePanel): void {
    this.activePanel = panel;
  }

  togglePanel(panel: ActivePanel): void {
    this.activePanel = this.activePanel === panel ? null : panel;
  }

  setNewTextStr(value: string): void {
    this.newTextStr = value;
  }

  setSelectedFont(font: string): void {
    this.selectedFont = font;
  }

  setSelectedTextColor(hex: string): void {
    this.selectedTextColor = hex;
  }

  setRosterName(value: string): void {
    this.rosterName = value;
  }

  setRosterNumber(value: string): void {
    this.rosterNumber = value;
  }

  setRosterSize(size: GarmentSize): void {
    this.rosterSize = size;
  }

  setShowCustomPattern(show: boolean): void {
    this.showCustomPattern = show;
  }

  setCustomPattern(next: PatternConfig): void {
    this.customPattern = next;
  }
}

export function createMobileConfigDockStore(): MobileConfigDockStore {
  return new MobileConfigDockStore();
}
