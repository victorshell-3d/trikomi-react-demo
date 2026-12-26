import { makeAutoObservable } from 'mobx';
import {
  CATALOG,
  GEMS,
  METALS,
  PEARL_TONES,
  STUDIO_MOODS,
  type GemId,
  type MetalId,
  type PearlId,
  type PieceGemTypes,
  type ProceduralPiece,
  type StudioMood,
} from './catalog';

export interface ConfigState {
  metal: MetalId;
  gem: GemId;
  diamond: GemId;
  pearl: PearlId;
  ringIndex: number;
  polish: number;
  fire: number;
  light: number;
}

export type ToolId = 'geometry' | 'materials' | 'lighting' | 'camera';

export const DEFAULT_STATE: ConfigState = {
  metal: 'platinum',
  gem: 'lavender',
  diamond: 'diamond',
  pearl: 'ivory',
  ringIndex: 0,
  polish: 90,
  fire: 72,
  light: 85,
};

function isMetalId(v: string | undefined): v is MetalId {
  return v === 'platinum' || v === 'yellow' || v === 'rose';
}

function isGemId(v: string | undefined): v is GemId {
  return v === 'lavender' || v === 'diamond' || v === 'emerald' || v === 'sapphire';
}

function isPearlId(v: string | undefined): v is PearlId {
  return v === 'ivory' || v === 'champagne' || v === 'blush' || v === 'tahitian';
}

function readInitialState(): ConfigState {
  if (typeof window === 'undefined') return { ...DEFAULT_STATE };
  const params = new URLSearchParams(window.location.search);
  const pieceParam = params.get('piece');
  if (pieceParam) {
    const idx = CATALOG.findIndex((p) => p.id === pieceParam);
    if (idx >= 0) {
      return {
        ...DEFAULT_STATE,
        ringIndex: idx,
        gem: CATALOG[idx].defaultGem,
      };
    }
  }
  const hash = window.location.hash.replace('#', '');
  if (hash) {
    const [pieceId, metal, gem, diamond, pearl] = hash.split('-');
    const idx = CATALOG.findIndex((p) => p.id === pieceId);
    if (idx >= 0) {
      return {
        ...DEFAULT_STATE,
        ringIndex: idx,
        metal: isMetalId(metal) ? metal : DEFAULT_STATE.metal,
        gem: isGemId(gem) ? gem : CATALOG[idx].defaultGem,
        diamond: isGemId(diamond) ? diamond : DEFAULT_STATE.diamond,
        pearl: isPearlId(pearl) ? pearl : DEFAULT_STATE.pearl,
      };
    }
  }
  return { ...DEFAULT_STATE };
}

export class JewelryStore {
  history: ConfigState[] = [readInitialState()];
  historyIndex = 0;
  draft: ConfigState | null = null;

  fineTuneOpen = false;
  moodIndex = 0;
  activeTool: ToolId = 'materials';
  wireframe = false;
  uiHidden = false;
  isReady = false;
  isBuilding = false;
  gemTypes: PieceGemTypes = {
    hasDiamond: true,
    hasColored: true,
    coloredLabel: 'Gemstone',
    hasPearl: false,
  };
  toastMessage = 'Ready';
  toastVisible = false;

  private toastTimer: number | undefined;

  constructor() {
    makeAutoObservable(this);
  }

  get state(): ConfigState {
    return this.draft ?? this.history[this.historyIndex] ?? DEFAULT_STATE;
  }

  get canUndo(): boolean {
    return this.historyIndex > 0;
  }

  get canRedo(): boolean {
    return this.historyIndex < this.history.length - 1;
  }

  get activePiece(): ProceduralPiece {
    return CATALOG[this.state.ringIndex] ?? CATALOG[0];
  }

  get activeMetal() {
    return METALS[this.state.metal];
  }

  get activeGem() {
    return GEMS[this.state.gem];
  }

  get activeDiamond() {
    return GEMS[this.state.diamond];
  }

  get activePearl() {
    return PEARL_TONES[this.state.pearl];
  }

  get mood(): StudioMood {
    return STUDIO_MOODS[this.moodIndex] ?? 'atelier';
  }

  get ambientSource() {
    return this.gemTypes.hasColored ? this.activeGem : this.activeDiamond;
  }

  get specText(): string {
    if (!this.isReady) return 'Initializing Atelier...';
    return [
      this.activeMetal.full,
      this.gemTypes.hasColored ? this.activeGem.full : null,
      this.gemTypes.hasPearl ? `${this.activePearl.label} Pearl` : null,
      this.gemTypes.hasDiamond ? this.activeDiamond.full : null,
    ]
      .filter(Boolean)
      .join(' · ');
  }

  get shareUrl(): string {
    const base = window.location.href.split('#')[0].split('?')[0];
    const s = this.state;
    return `${base}#${this.activePiece.id}-${s.metal}-${s.gem}-${s.diamond}-${s.pearl}`;
  }

  /** Serialized configuration payload suitable for Shopify / WooCommerce cart metadata. */
  get cartPayload() {
    const s = this.state;
    return {
      pieceId: this.activePiece.id,
      pieceName: this.activePiece.name,
      metal: s.metal,
      metalLabel: this.activeMetal.full,
      gem: s.gem,
      gemLabel: this.activeGem.full,
      diamond: s.diamond,
      diamondLabel: this.activeDiamond.full,
      pearl: s.pearl,
      pearlLabel: this.activePearl.label,
      polish: s.polish,
      fire: s.fire,
      light: s.light,
      shareUrl: this.shareUrl,
    };
  }

  commitState(next: ConfigState): void {
    this.draft = null;
    const current = this.history[this.historyIndex];
    if (current && JSON.stringify(current) === JSON.stringify(next)) return;
    this.history = this.history.slice(0, this.historyIndex + 1);
    this.history.push(next);
    this.historyIndex = this.history.length - 1;
  }

  setMetal(metal: MetalId): void {
    this.commitState({ ...this.state, metal });
  }

  setGem(gem: GemId): void {
    this.commitState({ ...this.state, gem });
  }

  setDiamond(diamond: GemId): void {
    this.commitState({ ...this.state, diamond });
  }

  setPearl(pearl: PearlId): void {
    this.commitState({ ...this.state, pearl });
  }

  setDraftParam(key: 'polish' | 'fire' | 'light', value: number): void {
    this.draft = { ...this.state, [key]: value };
  }

  commitParam(key: 'polish' | 'fire' | 'light', value: number): void {
    this.commitState({ ...this.state, [key]: value });
  }

  selectSpecimen(index: number): void {
    const wrapped = (index + CATALOG.length) % CATALOG.length;
    const nextPiece = CATALOG[wrapped];
    this.commitState({
      ...this.state,
      ringIndex: wrapped,
      gem: nextPiece.defaultGem,
      diamond: 'diamond',
      pearl: 'ivory',
    });
  }

  undo(): void {
    this.draft = null;
    if (this.historyIndex > 0) this.historyIndex -= 1;
  }

  redo(): void {
    this.draft = null;
    if (this.historyIndex < this.history.length - 1) this.historyIndex += 1;
  }

  reset(): void {
    this.commitState({
      ...DEFAULT_STATE,
      ringIndex: this.state.ringIndex,
      gem: this.activePiece.defaultGem,
    });
    this.wireframe = false;
    this.showToast(`Reset ${this.activePiece.name} to default`);
  }

  toggleFineTune(): void {
    this.fineTuneOpen = !this.fineTuneOpen;
  }

  setTool(tool: ToolId): void {
    this.activeTool = tool;
  }

  cycleLighting(): void {
    this.moodIndex = (this.moodIndex + 1) % STUDIO_MOODS.length;
    this.showToast(`Studio lighting: ${this.mood}`);
  }

  toggleWireframe(): void {
    this.wireframe = !this.wireframe;
    this.showToast(this.wireframe ? 'Geometry wireframe enabled' : 'Geometry shaded view');
  }

  setWireframe(enabled: boolean): void {
    this.wireframe = enabled;
  }

  toggleUiHidden(): void {
    this.uiHidden = !this.uiHidden;
    this.showToast(this.uiHidden ? 'HUD hidden — click eye to restore' : 'HUD restored');
  }

  setReady(ready: boolean): void {
    this.isReady = ready;
  }

  setBuilding(building: boolean): void {
    this.isBuilding = building;
  }

  setGemTypes(types: PieceGemTypes): void {
    this.gemTypes = types;
  }

  showToast(msg: string): void {
    this.toastMessage = msg;
    this.toastVisible = true;
    if (this.toastTimer !== undefined) {
      window.clearTimeout(this.toastTimer);
    }
    this.toastTimer = window.setTimeout(() => {
      this.hideToast();
    }, 2300);
  }

  hideToast(): void {
    this.toastVisible = false;
  }
}

export const jewelryStore = new JewelryStore();
