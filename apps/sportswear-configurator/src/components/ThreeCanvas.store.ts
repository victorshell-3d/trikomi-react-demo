import { makeAutoObservable } from 'mobx';

export class ThreeCanvasStore {
  unlocked = false;
  unlockError = '';
  unlockBusy = false;

  constructor() {
    makeAutoObservable(this, {}, { autoBind: true });
  }

  setUnlocked(value: boolean): void {
    this.unlocked = value;
  }

  setUnlockError(message: string): void {
    this.unlockError = message;
  }

  setUnlockBusy(busy: boolean): void {
    this.unlockBusy = busy;
  }
}

export function createThreeCanvasStore(): ThreeCanvasStore {
  return new ThreeCanvasStore();
}
