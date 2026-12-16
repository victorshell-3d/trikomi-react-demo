import { makeAutoObservable } from 'mobx';
import { createContext, useContext } from 'react';
import { GARMENT_CATALOG, type WearDefinition } from '../catalog/garmentCatalog';

export const GARMENT_SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL'] as const;
export type GarmentSize = (typeof GARMENT_SIZES)[number];

export interface RosterEntry {
  id: string;
  name: string;
  number: string;
  size: GarmentSize;
}

export class ConfiguratorStore {
  public selectedWearId: WearDefinition['id'] = GARMENT_CATALOG[0].id;
  public selectedPatternId: string = GARMENT_CATALOG[0].patterns[0].id;

  public roster: RosterEntry[] = [
    { id: 'player-1', name: 'CARTER', number: '10', size: 'L' },
    { id: 'player-2', name: 'SILVA', number: '07', size: 'M' },
    { id: 'player-3', name: 'OKONKWO', number: '23', size: 'XL' },
  ];
  public activeRosterId: string | null = 'player-1';

  public showOrderForm: boolean = false;
  public orderScreenshots: string[] = [];

  constructor() {
    makeAutoObservable(this);
  }

  get sizeBreakdown(): Record<GarmentSize, number> {
    const counts: Record<GarmentSize, number> = {
      XS: 0,
      S: 0,
      M: 0,
      L: 0,
      XL: 0,
      '2XL': 0,
    };
    for (const entry of this.roster) {
      counts[entry.size]++;
    }
    return counts;
  }

  setSelectedWear(wearId: WearDefinition['id'], patternId: string) {
    this.selectedWearId = wearId;
    this.selectedPatternId = patternId;
  }

  setSelectedPattern(patternId: string) {
    this.selectedPatternId = patternId;
  }

  addRosterPlayer(name: string, number: string, size: GarmentSize): RosterEntry {
    const entry: RosterEntry = {
      id: `player-${Date.now()}`,
      name: name.trim().toUpperCase() || 'PLAYER',
      number: number.trim() || '00',
      size,
    };
    this.roster.push(entry);
    this.activeRosterId = entry.id;
    return entry;
  }

  updateRosterPlayer(id: string, updates: Partial<Omit<RosterEntry, 'id'>>) {
    const item = this.roster.find((r) => r.id === id);
    if (item) {
      Object.assign(item, updates);
    }
  }

  removeRosterPlayer(id: string) {
    this.roster = this.roster.filter((r) => r.id !== id);
    if (this.activeRosterId === id) {
      this.activeRosterId = this.roster[0]?.id ?? null;
    }
  }

  setActiveRosterId(id: string | null) {
    this.activeRosterId = id;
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
