import { makeAutoObservable } from 'mobx';
import type { VideoColorGrade } from '@trikomi/core/8thwall';

export class TryOnStageStore {
  videoGrade: VideoColorGrade | null = null;
  isVideoFilterEnabled = true;
  isTryOnActive = false;
  isArInitializing = false;
  isAutoRotating = false;
  isZoomed = false;

  constructor() {
    makeAutoObservable(this, {}, { autoBind: true });
  }

  setVideoGrade(grade: VideoColorGrade | null): void {
    this.videoGrade = grade;
  }

  toggleVideoFilter(): void {
    this.isVideoFilterEnabled = !this.isVideoFilterEnabled;
  }

  setTryOnActive(active: boolean): void {
    this.isTryOnActive = active;
  }

  toggleTryOn(): void {
    this.isTryOnActive = !this.isTryOnActive;
  }

  setArInitializing(initializing: boolean): void {
    this.isArInitializing = initializing;
  }

  toggleAutoRotate(): void {
    this.isAutoRotating = !this.isAutoRotating;
  }

  toggleZoom(): void {
    this.isZoomed = !this.isZoomed;
  }
}

export function createTryOnStageStore(): TryOnStageStore {
  return new TryOnStageStore();
}
