import { makeAutoObservable } from 'mobx';
import type { CustomizeTab } from '../types/eyewear';

export interface PreviewTilt {
  x: number;
  y: number;
}

export class CustomizePanelStore {
  activeTab: CustomizeTab = 'Customize';
  tilt: PreviewTilt = { x: 0, y: 0 };
  savingPresetOpen = false;
  presetNameInput = '';

  constructor() {
    makeAutoObservable(this, {}, { autoBind: true });
  }

  setActiveTab(tab: CustomizeTab): void {
    this.activeTab = tab;
  }

  setTilt(x: number, y: number): void {
    this.tilt = { x, y };
  }

  resetTilt(): void {
    this.tilt = { x: 0, y: 0 };
  }

  toggleSavingPresetOpen(): void {
    this.savingPresetOpen = !this.savingPresetOpen;
    this.presetNameInput = '';
  }

  setSavingPresetOpen(open: boolean): void {
    this.savingPresetOpen = open;
  }

  setPresetNameInput(name: string): void {
    this.presetNameInput = name;
  }
}

export function createCustomizePanelStore(): CustomizePanelStore {
  return new CustomizePanelStore();
}
