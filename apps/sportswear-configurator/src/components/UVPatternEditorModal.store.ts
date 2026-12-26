import { makeAutoObservable } from 'mobx';
import { DEFAULT_PATTERN_CONFIG, type PatternConfig } from '@trikomi/core';
import type { UVIsland } from '@trikomi/core/sportswear';

export interface UVPatternZoneEntry {
  id: string;
  label: string;
  side: 'front' | 'back' | 'sleeve' | 'collar' | 'other';
  category: 'top' | 'bottom';
  meshNames: string[];
  color: string;
}

export class UVPatternEditorModalStore<TZone = unknown, TLayer = unknown> {
  islands: UVIsland[] = [];
  zones: TZone[] = [];
  meshZoneMap: Record<string, string> = {};
  activeZoneId: string | null = null;
  hoveredZoneId: string | null = null;
  showGuides = true;
  snapEnabled = true;
  bgColor = '#111827';
  baseSvgPreviewUrl: string | null = null;
  zoom = 1;
  pan: { x: number; y: number } = { x: 0, y: 0 };
  isFullscreen = false;
  isPanning = false;
  layers: TLayer[] = [];
  selectedLayerId: string | null = null;
  genConfig: PatternConfig = {
    ...DEFAULT_PATTERN_CONFIG,
    colors: { ...DEFAULT_PATTERN_CONFIG.colors },
    frame: { ...DEFAULT_PATTERN_CONFIG.frame },
  };

  constructor() {
    makeAutoObservable(this, {}, { autoBind: true });
  }

  setIslands(next: UVIsland[]): void {
    this.islands = next;
  }

  setZones(next: TZone[]): void {
    this.zones = next;
  }

  setMeshZoneMap(next: Record<string, string>): void {
    this.meshZoneMap = next;
  }

  setActiveZoneId(id: string | null): void {
    this.activeZoneId = id;
  }

  setHoveredZoneId(id: string | null): void {
    this.hoveredZoneId = id;
  }

  setShowGuides(next: boolean | ((prev: boolean) => boolean)): void {
    this.showGuides = typeof next === 'function' ? next(this.showGuides) : next;
  }

  setSnapEnabled(next: boolean | ((prev: boolean) => boolean)): void {
    this.snapEnabled = typeof next === 'function' ? next(this.snapEnabled) : next;
  }

  setBgColor(color: string): void {
    this.bgColor = color;
  }

  setBaseSvgPreviewUrl(url: string | null): void {
    this.baseSvgPreviewUrl = url;
  }

  setZoom(next: number | ((prev: number) => number)): void {
    this.zoom = typeof next === 'function' ? next(this.zoom) : next;
  }

  setPan(next: { x: number; y: number } | ((prev: { x: number; y: number }) => { x: number; y: number })): void {
    this.pan = typeof next === 'function' ? next(this.pan) : next;
  }

  setIsFullscreen(next: boolean | ((prev: boolean) => boolean)): void {
    this.isFullscreen = typeof next === 'function' ? next(this.isFullscreen) : next;
  }

  setIsPanning(next: boolean): void {
    this.isPanning = next;
  }

  setLayers(next: TLayer[] | ((prev: TLayer[]) => TLayer[])): void {
    this.layers = typeof next === 'function' ? next(this.layers) : next;
  }

  setSelectedLayerId(id: string | null): void {
    this.selectedLayerId = id;
  }

  setGenConfig(next: PatternConfig | ((prev: PatternConfig) => PatternConfig)): void {
    this.genConfig = typeof next === 'function' ? next(this.genConfig) : next;
  }
}

export function createUVPatternEditorModalStore<TZone = unknown, TLayer = unknown>() {
  return new UVPatternEditorModalStore<TZone, TLayer>();
}
