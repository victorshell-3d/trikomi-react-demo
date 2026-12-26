import { makeAutoObservable } from 'mobx';

export type CameraAngle = 'front' | 'back' | 'left' | 'right';

export class CameraViewGridStore {
  activeAngle: CameraAngle = 'front';

  constructor() {
    makeAutoObservable(this, {}, { autoBind: true });
  }

  setActiveAngle(angle: CameraAngle): void {
    this.activeAngle = angle;
  }
}

export function createCameraViewGridStore(): CameraViewGridStore {
  return new CameraViewGridStore();
}
