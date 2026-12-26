import { makeAutoObservable } from 'mobx';

export type BuilderTab = 'frames' | 'materials' | 'tune';
export type FrameCategory = 'all' | 'dual' | 'double-bridge' | 'monoshield' | 'half-rim' | 'rimless';
export type BuilderViewMode = '2d' | 'split' | '3d';

export class BuilderWorkspaceStore {
  builderView: BuilderViewMode = 'split';
  activeTab: BuilderTab = 'frames';
  catalogOpen = true;
  searchQuery = '';
  category: FrameCategory = 'all';
  savingFrameOpen = false;
  newFrameName = '';
  savingComboOpen = false;
  newComboName = '';
  confirmClearStorage = false;

  constructor() {
    makeAutoObservable(this, {}, { autoBind: true });
  }

  setBuilderView(view: BuilderViewMode): void {
    this.builderView = view;
  }

  setActiveTab(tab: BuilderTab): void {
    this.activeTab = tab;
  }

  toggleCatalogOpen(): void {
    this.catalogOpen = !this.catalogOpen;
  }

  setSearchQuery(query: string): void {
    this.searchQuery = query;
  }

  setCategory(category: FrameCategory): void {
    this.category = category;
  }

  toggleSavingFrameOpen(): void {
    this.savingFrameOpen = !this.savingFrameOpen;
    this.newFrameName = '';
  }

  setSavingFrameOpen(open: boolean): void {
    this.savingFrameOpen = open;
  }

  setNewFrameName(name: string): void {
    this.newFrameName = name;
  }

  toggleSavingComboOpen(): void {
    this.savingComboOpen = !this.savingComboOpen;
    this.newComboName = '';
  }

  setSavingComboOpen(open: boolean): void {
    this.savingComboOpen = open;
  }

  setNewComboName(name: string): void {
    this.newComboName = name;
  }

  setConfirmClearStorage(confirm: boolean): void {
    this.confirmClearStorage = confirm;
  }
}

export function createBuilderWorkspaceStore(): BuilderWorkspaceStore {
  return new BuilderWorkspaceStore();
}
