import { makeAutoObservable } from 'mobx';
import {
  BoxConfigStore,
  BoxNode,
  BoxAssembly,
  BoxTemplate,
  BoxConfigJson,
  DesignElement,
  EdgeType,
  NodeLayout,
  LayoutBounds,
  Cutout,
  ShapeTemplate,
  PathCommand,
} from '@trikomi/core/box';

export type {
  BoxNode,
  BoxAssembly,
  BoxTemplate,
  BoxConfigJson,
  DesignElement,
  EdgeType,
  NodeLayout,
  LayoutBounds,
  Cutout,
  ShapeTemplate,
  PathCommand,
};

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
export const configStore = new BoxConfigStore();
