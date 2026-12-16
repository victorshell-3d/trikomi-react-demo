import { makeAutoObservable } from 'mobx';

class AppUiStore {
  landingPageOpen: boolean = true;

  constructor() {
    makeAutoObservable(this);
  }

  setLandingPageOpen(val: boolean) {
    this.landingPageOpen = val;
  }
}

export const uiStore = new AppUiStore();
