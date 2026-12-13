import { makeAutoObservable } from 'mobx';
import { createContext, useContext } from 'react';

export class ConfiguratorStore {
  public showOrderForm: boolean = false;
  public orderScreenshots: string[] = [];

  constructor() {
    makeAutoObservable(this);
  }

  setShowOrderForm(show: boolean) {
    this.showOrderForm = show;
  }

  setOrderScreenshots(shots: string[]) {
    this.orderScreenshots = shots;
  }
}

export const configStore = new ConfiguratorStore();
export const ConfigStoreContext = createContext<ConfiguratorStore>(configStore);

export const useConfigStore = () => {
  const store = useContext(ConfigStoreContext);
  if (!store) {
    throw new Error('useConfigStore must be used within a ConfigStoreContext.Provider');
  }
  return store;
};
