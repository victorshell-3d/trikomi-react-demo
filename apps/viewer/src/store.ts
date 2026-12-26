import { makeAutoObservable } from 'mobx';
import { ViewerStore } from '@trikomi/core';

export const viewerStore = new ViewerStore();

export interface ViewerModelPreset {
  id: string;
  label: string;
  url: string;
  thumb: string;
}

export const VIEWER_PRESETS: ViewerModelPreset[] = [
  {
    id: 'jewelry',
    label: 'Jewelry',
    url: './models/jewelry-ring.glb',
    thumb: './thumbs/viewer-jewelry.png',
  },
  {
    id: 'eyewear',
    label: 'Eyewear',
    url: './models/eyewear-studio.glb',
    thumb: './thumbs/viewer-eyewear.png',
  },
  {
    id: 'box',
    label: 'Box',
    url: './models/box-packaging.glb',
    thumb: './thumbnails/box-tuck-end.webp',
  },
  {
    id: 'sportswear',
    label: 'Sportswear',
    url: './models/sportswear-jersey.glb',
    thumb: './thumbs/viewer-sportswear.png',
  },
];

export class ViewerUiStore {
  route = typeof window !== 'undefined' ? window.location.hash : '';
  activePresetId = VIEWER_PRESETS[0].id;
  loadingPresetId: string | null = null;
  activeModelName = 'Loading Jewelry...';
  showSidebar = true;
  autoRotate = false;
  showGrid = false;
  wireframe = false;
  envIntensity = 1.0;

  constructor() {
    makeAutoObservable(this);
  }

  get activePreset(): ViewerModelPreset {
    return VIEWER_PRESETS.find((p) => p.id === this.activePresetId) ?? VIEWER_PRESETS[0];
  }

  /** Serialized viewer state payload for Shopify / WooCommerce integration. */
  get cartPayload() {
    return {
      presetId: this.activePresetId,
      presetLabel: this.activePreset.label,
      modelUrl: this.activePreset.url,
      activeModelName: this.activeModelName,
    };
  }

  setRoute(route: string): void {
    this.route = route;
  }

  setActivePreset(id: string): void {
    this.activePresetId = id;
  }

  setLoadingPreset(id: string | null): void {
    this.loadingPresetId = id;
  }

  setActiveModelName(name: string): void {
    this.activeModelName = name;
  }

  toggleSidebar(): void {
    this.showSidebar = !this.showSidebar;
  }

  setAutoRotate(enabled: boolean): void {
    this.autoRotate = enabled;
  }

  setShowGrid(enabled: boolean): void {
    this.showGrid = enabled;
  }

  setWireframe(enabled: boolean): void {
    this.wireframe = enabled;
  }

  setEnvIntensity(val: number): void {
    this.envIntensity = val;
  }
}

export const viewerUiStore = new ViewerUiStore();
