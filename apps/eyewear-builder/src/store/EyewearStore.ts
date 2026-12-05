import { makeAutoObservable } from 'mobx';

export interface EyewearParams {
  lensWidth: number;      // mm (38 - 64)
  lensHeight: number;     // mm (28 - 54)
  bridgeWidth: number;    // mm (12 - 26)
  rimThickness: number;   // mm (1.8 - 6.0)
  templeLength: number;   // mm (120 - 160)
  cornerRadius: number;   // 0.05 - 0.50 (normalized)
  frameColor: string;
  lensTint: string;
  lensOpacity: number;    // 0.05 - 0.90
}

class EyewearStore {
  lensWidth = 50;
  lensHeight = 42;
  bridgeWidth = 18;
  rimThickness = 3.2;
  templeLength = 142;
  cornerRadius = 0.28;
  frameColor = '#1e293b';
  lensTint = '#38bdf8';
  lensOpacity = 0.3;

  constructor() {
    makeAutoObservable(this);
  }

  setParam<K extends keyof EyewearParams>(key: K, value: EyewearParams[K]) {
    (this as EyewearParams)[key] = value;
  }

  resetDefaults() {
    this.lensWidth = 50;
    this.lensHeight = 42;
    this.bridgeWidth = 18;
    this.rimThickness = 3.2;
    this.templeLength = 142;
    this.cornerRadius = 0.28;
    this.frameColor = '#1e293b';
    this.lensTint = '#38bdf8';
    this.lensOpacity = 0.3;
  }
}

export const eyewearStore = new EyewearStore();
