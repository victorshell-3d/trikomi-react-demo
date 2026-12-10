import { makeAutoObservable } from 'mobx';
import { ThreeViewer, CenterModelPlugin, ExportPlugin } from '@trikomi/core';
import { kraftBoxTemplate } from '../data/kraftBoxTemplate';
import { whiteTallBoxTemplate } from '../data/whiteTallBoxTemplate';
import { tallFoldingCartonTemplate } from '../data/tallFoldingCartonTemplate';
import { telescopingLiftBoxTemplate } from '../data/telescopingLiftBoxTemplate';
import { gableCarrierTemplate, gableFlapTemplates } from '../data/gableCarrierTemplate';
import { drawerSleeveBoxTemplate } from '../data/drawerSleeveBoxTemplate';
import { splitWingBoxTemplate } from '../data/splitWingBoxTemplate';
import { paperBagTemplate, bagFlapTemplates } from '../data/paperBagTemplate';
import { twoPieceUnfoldBoxTemplate } from '../data/twoPieceUnfoldBoxTemplate';
import { rscShippingBoxTemplate } from '../data/rscShippingBoxTemplate';
import { hingedMailerBoxTemplate } from '../data/hingedMailerBoxTemplate';
import { cubeHandleBoxTemplate } from '../data/cubeHandleBoxTemplate';
import { peakedGableBoxTemplate, peakedFlapTemplates } from '../data/peakedGableBoxTemplate';
import { candyBoxTemplate } from '../data/candyBoxTemplate';
import {
  BoxNode, EdgeType, NodeLayout, LayoutBounds, Cutout, ShapeTemplate, PathCommand,
  boxTemplates, flapTemplates,
  computeFlattenedLayout, computeLayoutBounds,
  findBoxNode, findParentNodeAndEdge,
  propagateWidthChange, clampHoleToBounds,
  applyGlobalAnimationTiming, applyGlobalBoxColor,
  convertToDisplay, convertToInternal, getFormattedValue,
} from '@trikomi/core/box';

// Re-export package types for convenience — UI components can import from here
export type { BoxNode, EdgeType, NodeLayout, LayoutBounds, Cutout, ShapeTemplate, PathCommand };

// App-specific type for 2D design overlay elements (logos, text) on the canvas
export interface DesignElement {
  id: string;
  type: 'logo' | 'text';
  text?: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  width?: number;
  height?: number;
  color?: string;
  src?: string;
  fontSize?: number;
  fontFamily?: string;
}


// Typed shape for JSON configs passed via the widget API or external loaders
export interface BoxConfigJson {
  boxWidth?: number;
  boxHeight?: number;
  boxDepth?: number;
  activePattern?: string;
  designElements?: DesignElement[];
  templateId?: string;
}

export class ConfigStore {

  // Animation State
  unfoldProgress: number = 0; // 0 = fully folded (closed), 1 = fully unfolded (flat)
  isAnimatingUnfold: boolean = false;
  unfoldTarget: 0 | 1 = 1;
  private unfoldAnimFrameId: number | null = null;

  // Whole Box Templates (sourced from @trikomi/box package + app-level templates)
  boxTemplates = [
    ...boxTemplates,
    kraftBoxTemplate,
    whiteTallBoxTemplate,
    tallFoldingCartonTemplate,
    telescopingLiftBoxTemplate,
    gableCarrierTemplate,
    drawerSleeveBoxTemplate,
    splitWingBoxTemplate,
    paperBagTemplate,
    twoPieceUnfoldBoxTemplate,
    rscShippingBoxTemplate,
    hingedMailerBoxTemplate,
    cubeHandleBoxTemplate,
    peakedGableBoxTemplate,
    candyBoxTemplate,
  ];
  activeBoxTemplateId: string = 'box-tuck-end';
  landingPageOpen: boolean = true;

  setLandingPageOpen(val: boolean) {
    this.landingPageOpen = val;
  }

  // Tree Data
  rootNode: BoxNode = this.prepareBoxTree(
    JSON.parse(JSON.stringify(boxTemplates[0].rootNode)) as BoxNode,
    boxTemplates[0].id
  );

  private prepareBoxTree(root: BoxNode, templateId: string): BoxNode {
    const timingMap: Record<string, Record<string, [number, number]>> = {
      'box-tuck-end': {
        'panel-top': [0.0, 0.5],
        'flap-toptuck': [0.5, 0.62],
        'flap-bottomtuck': [0.5, 0.62],
        'panel-bottom': [0.58, 0.72],
        'flap-tl': [0.68, 0.84],
        'flap-bl': [0.68, 0.84],
        'flap-tr': [0.68, 0.84],
        'flap-br': [0.68, 0.84],
        'flap-gum': [0.68, 0.84],
        'panel-left': [0.8, 1.0],
        'panel-right': [0.8, 1.0],
        'panel-front': [0.8, 1.0],
      },
      'box-open-tray': {
        'wall-top': [0.0, 0.5],
        'flap-wl1': [0.5, 0.72],
        'flap-wl2': [0.5, 0.72],
        'flap-wr1': [0.5, 0.72],
        'flap-wr2': [0.5, 0.72],
        'wall-bottom': [0.7, 1.0],
        'wall-left': [0.7, 1.0],
        'wall-right': [0.7, 1.0],
      },
      'box-mailer': {
        'mailer-top-lid': [0.0, 0.5],
        'mailer-lid-front-tuck': [0.5, 0.65],
        'mailer-lid-left-flap': [0.5, 0.65],
        'mailer-lid-right-flap': [0.5, 0.65],
        'mailer-front-wall': [0.6, 0.78],
        'mailer-flap-lt': [0.68, 0.84],
        'mailer-flap-lb': [0.68, 0.84],
        'mailer-flap-rt': [0.68, 0.84],
        'mailer-flap-rb': [0.68, 0.84],
        'mailer-left-wall': [0.8, 1.0],
        'mailer-right-wall': [0.8, 1.0],
        'mailer-back-wall': [0.8, 1.0],
      },
      'box-custom': {
        'panel-custom-lid': [0.0, 0.5],
        'panel-custom-top': [0.5, 0.8],
        'panel-custom-bottom': [0.65, 1.0],
        'panel-custom-left': [0.65, 1.0],
        'panel-custom-right': [0.65, 1.0],
      },
      'box-kraft-shipping': {
        'kraft-top-lid': [0.0, 0.5],
        'kraft-lid-front-tuck': [0.5, 0.65],
        'kraft-lid-left-flap': [0.5, 0.65],
        'kraft-lid-right-flap': [0.5, 0.65],
        'kraft-front-wall': [0.6, 0.78],
        'kraft-flap-lt': [0.68, 0.84],
        'kraft-flap-lb': [0.68, 0.84],
        'kraft-flap-rt': [0.68, 0.84],
        'kraft-flap-rb': [0.68, 0.84],
        'kraft-left-wall': [0.8, 1.0],
        'kraft-right-wall': [0.8, 1.0],
        'kraft-back-wall': [0.8, 1.0],
      },
      'box-tall-folding-carton': {
        'carton-top': [0.0, 0.5],
        'carton-flap-toptuck': [0.5, 0.64],
        'carton-flap-bottomtuck': [0.5, 0.64],
        'carton-flap-gum': [0.5, 0.64],
        'carton-bottom': [0.6, 0.75],
        'carton-flap-tl': [0.7, 0.85],
        'carton-flap-bl': [0.7, 0.85],
        'carton-flap-tr': [0.7, 0.85],
        'carton-flap-br': [0.7, 0.85],
        'carton-left': [0.82, 1.0],
        'carton-right': [0.82, 1.0],
        'carton-back': [0.82, 1.0],
      },
      'box-gable-carrier': {
        'gable-front-shoulder': [0.0, 0.5],
        'gable-front-handle': [0.0, 0.5],
        'gable-back-shoulder': [0.5, 0.68],
        'gable-back-handle': [0.5, 0.68],
        'gable-left-gusset': [0.58, 0.76],
        'gable-right-gusset': [0.58, 0.76],
        'gable-flap-gum': [0.58, 0.76],
        'gable-front-bottom': [0.68, 0.85],
        'gable-left-bottom': [0.68, 0.85],
        'gable-right-bottom': [0.68, 0.85],
        'gable-back-bottom': [0.68, 0.85],
        'gable-left': [0.8, 1.0],
        'gable-right': [0.8, 1.0],
        'gable-back': [0.8, 1.0],
      },
      'box-paper-bag': {
        'bag-front-bottom': [0.0, 0.5],
        'bag-left-bottom-1': [0.5, 0.68],
        'bag-left-bottom-2': [0.5, 0.68],
        'bag-back-bottom': [0.5, 0.68],
        'bag-right-bottom-1': [0.5, 0.68],
        'bag-right-bottom-2': [0.5, 0.68],
        'bag-glue-flap': [0.5, 0.68],
        'bag-left-gusset-1': [0.68, 1.0],
        'bag-left-gusset-2': [0.68, 1.0],
        'bag-back': [0.68, 1.0],
        'bag-right-gusset-1': [0.68, 1.0],
        'bag-right-gusset-2': [0.68, 1.0],
      },
      'box-rsc-shipping': {
        'rsc-front-top-flap': [0.0, 0.5],
        'rsc-back-top-flap': [0.5, 0.65],
        'rsc-front-bottom-flap': [0.5, 0.65],
        'rsc-back-bottom-flap': [0.5, 0.65],
        'rsc-left-top-flap': [0.6, 0.78],
        'rsc-left-bottom-flap': [0.6, 0.78],
        'rsc-right-top-flap': [0.6, 0.78],
        'rsc-right-bottom-flap': [0.6, 0.78],
        'rsc-glue': [0.75, 1.0],
        'rsc-right': [0.75, 1.0],
        'rsc-back': [0.75, 1.0],
        'rsc-left': [0.75, 1.0],
      },
      'box-hinged-mailer-lid': {
        'hm-top-lid': [0.0, 0.5],
      },
      'box-peaked-gable': {
        'pk-top-closure': [0.0, 0.5],
        'pk-glue': [0.5, 0.65],
        'pk-front-gable': [0.5, 0.68],
        'pk-back-gable': [0.5, 0.68],
        'pk-left-peak': [0.55, 0.72],
        'pk-right-peak': [0.55, 0.72],
        'pk-front-bottom': [0.65, 0.82],
        'pk-left-bottom': [0.65, 0.82],
        'pk-right-bottom': [0.65, 0.82],
        'pk-back-bottom': [0.65, 0.82],
        'pk-left': [0.78, 1.0],
        'pk-right': [0.78, 1.0],
        'pk-back': [0.78, 1.0],
      },
      'box-cube-handle': {
        'cube-top-lid': [0.0, 0.5],
        'cube-lid-left': [0.5, 0.65],
        'cube-lid-right': [0.5, 0.65],
        'cube-lid-front-tab': [0.5, 0.65],
        'cube-front': [0.62, 0.85],
        'cube-left': [0.62, 0.85],
        'cube-right': [0.62, 0.85],
        'cube-back': [0.8, 1.0],
      },
    };

    const timingById = timingMap[templateId];
    if (!timingById) return root;

    const visit = (node: BoxNode) => {
      const range = timingById[node.id];
      if (range) {
        node.animStart = range[0];
        node.animEnd = range[1];
      }
      for (const edge of ['top', 'bottom', 'left', 'right'] as EdgeType[]) {
        const child = node.attachments[edge];
        if (child) visit(child);
      }
    };
    visit(root);
    return root;
  }

  // Shape Templates (sourced from @trikomi/box package + app-level custom flaps)
  templates: Record<string, ShapeTemplate> = {
    ...flapTemplates.reduce((acc, t) => {
      acc[t.id] = t as ShapeTemplate;
      return acc;
    }, {} as Record<string, ShapeTemplate>),
    ...gableFlapTemplates,
    ...bagFlapTemplates,
    ...peakedFlapTemplates,
  };

  loadBoxTemplate(boxTemplateId: string) {
    const boxTpl = this.boxTemplates.find(b => b.id === boxTemplateId);
    if (boxTpl) {
      const previousColor = this.rootNode?.color;
      this.activeBoxTemplateId = boxTemplateId;
      // Deep clone to prevent mutating the original template
      this.rootNode = this.prepareBoxTree(
        JSON.parse(JSON.stringify(boxTpl.rootNode)) as BoxNode,
        boxTemplateId
      );
      // Preserve compatible global color customization when switching templates
      if (previousColor && previousColor !== '#ffffff') {
        applyGlobalBoxColor(this.rootNode, previousColor);
      }
      this.setSelectedNodeId(this.rootNode.id);
      this.cancelUnfoldAnimation();
      this.unfoldProgress = 0; // Reset animation
      
      // Auto-recenter camera or trigger updates
      if (this.viewerInstance) {
        // Trigger center model
        const centerPlugin = this.viewerInstance.getPlugin(CenterModelPlugin);
        if (centerPlugin) {
          // Wait a frame for meshes to be generated
          setTimeout(() => {
            centerPlugin.center(this.viewerInstance!.scene);
          }, 0);
        }
      }
    }
  }

  fetchRemoteConfig(url: string) {
    console.log('[BoxApp] Fetching config from:', url);
    fetch(url)
      .then(res => res.json())
      .then(data => {
        this.loadFromJson(data);
        this.setLandingPageOpen(false);
      })
      .catch(err => console.error('[BoxApp] Failed to load config:', err));
  }

  showMeasurements: boolean = true;

  // UI State
  selectedNodeId: string | null = null;
  editingTemplateId: string | null = null;
  viewerInstance: ThreeViewer | null = null;
  
  designElements: DesignElement[] = [];
  selectedDesignElementId: string | null = null;
  activePattern: string = 'kraft';
  activeUnit: 'in' | 'mm' | 'cm' = 'in';
  
  // Base 2D Texture from Konva
  textureCanvas: HTMLCanvasElement | null = null;

  setViewerInstance(val: ThreeViewer | null) {
    this.viewerInstance = val;
  }

  loadFromJson(data: BoxConfigJson) {
    if (data.boxWidth) this.boxWidth = data.boxWidth;
    if (data.boxHeight) this.boxHeight = data.boxHeight;
    if (data.boxDepth) this.boxDepth = data.boxDepth;
    if (data.activePattern) this.activePattern = data.activePattern;
    if (data.designElements) this.designElements = data.designElements;
    // Apply template if given
    if (data.templateId) {
      this.loadBoxTemplate(data.templateId);
    }
  }

  setActivePattern(pattern: string) {
    this.activePattern = pattern;
  }

  setUnit(unit: 'in' | 'mm' | 'cm') {
    this.activeUnit = unit;
  }

  // Unit conversion — delegates to @trikomi/box
  convertToDisplay(val: number): number { return convertToDisplay(val, this.activeUnit); }
  convertToInternal(val: number): number { return convertToInternal(val, this.activeUnit); }
  getFormattedValue(val: number): string { return getFormattedValue(val, this.activeUnit); }

  constructor() {
    makeAutoObservable(this);
  }

  // Computed 2-D dieline layout — delegates to @trikomi/box
  get layoutBounds(): LayoutBounds { return computeLayoutBounds(this.flattenedLayout); }
  get flattenedLayout(): Record<string, NodeLayout> { return computeFlattenedLayout(this.rootNode); }

  cancelUnfoldAnimation() {
    if (this.unfoldAnimFrameId !== null) {
      cancelAnimationFrame(this.unfoldAnimFrameId);
      this.unfoldAnimFrameId = null;
    }
    this.isAnimatingUnfold = false;
  }

  setUnfoldProgress(val: number) {
    this.cancelUnfoldAnimation();
    this.unfoldProgress = val;
  }

  animateUnfold(targetProgress: 0 | 1, durationMs: number = 1400) {
    this.cancelUnfoldAnimation();
    this.unfoldTarget = targetProgress;
    const startProgress = this.unfoldProgress;
    const delta = targetProgress - startProgress;
    if (Math.abs(delta) < 0.001) {
      this.unfoldProgress = targetProgress;
      return;
    }

    const scaledDuration = Math.max(250, durationMs * Math.abs(delta));
    const startTime = performance.now();
    this.isAnimatingUnfold = true;

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / scaledDuration);
      // Smooth cubic ease-in-out
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      this.unfoldProgress = startProgress + delta * eased;

      if (t < 1) {
        this.unfoldAnimFrameId = requestAnimationFrame(step);
      } else {
        this.unfoldProgress = targetProgress;
        this.unfoldAnimFrameId = null;
        this.isAnimatingUnfold = false;
      }
    };

    this.unfoldAnimFrameId = requestAnimationFrame(step);
  }

  toggleUnfold() {
    const target: 0 | 1 = this.unfoldProgress < 0.5 ? 1 : 0;
    this.animateUnfold(target);
  }

  playPauseUnfold() {
    if (this.isAnimatingUnfold) {
      this.cancelUnfoldAnimation();
      return;
    }
    const target: 0 | 1 =
      this.unfoldProgress <= 0.01
        ? 1
        : this.unfoldProgress >= 0.99
          ? 0
          : this.unfoldTarget;
    this.animateUnfold(target);
  }

  resetUnfold() {
    this.cancelUnfoldAnimation();
    this.unfoldProgress = 0;
    this.unfoldTarget = 1;
  }
  setTextureCanvas(canvas: HTMLCanvasElement | null) { this.textureCanvas = canvas; }
  setSelectedNodeId(id: string | null) {
    this.selectedNodeId = id;
    if (id !== null) {
      this.selectedDesignElementId = null;
    }
  }
  setEditingTemplateId(id: string | null) { this.editingTemplateId = id; }
  setShowMeasurements(val: boolean) { this.showMeasurements = val; }
  setSelectedDesignElementId(id: string | null) {
    this.selectedDesignElementId = id;
    if (id !== null) {
      this.selectedNodeId = null;
    }
  }

  // Recursively find and update a node's color
  setNodeColor(nodeId: string, color: string) {
    const node = this.findNode(nodeId);
    if (node) node.color = color;
  }

  // Node counting for generic naming
  panelCount = 6;
  flapCount = 4;
  tuckCount = 2;

  // Node lookup — delegates to @trikomi/box
  findNode(nodeId: string): BoxNode | null { return findBoxNode(this.rootNode, nodeId); }
  findParentNodeAndEdge(childId: string) { return findParentNodeAndEdge(this.rootNode, childId); }

  addAttachment(parentId: string, edge: EdgeType, type: 'panel' | 'flap' | 'tuck') {
    const parent = this.findNode(parentId);
    if (!parent || parent.attachments[edge]) return;

    const id = `node-${Date.now()}`;
    let newNode: BoxNode;

    if (type === 'panel') {
      this.panelCount++;
      newNode = {
        id, name: `Panel ${this.panelCount}`, type: 'panel', extent: 1, foldedAngle: -90, unfoldedAngle: 0, color: '#ffffff', attachments: {}
      };
    } else if (type === 'flap') {
      this.flapCount++;
      newNode = {
        id, name: `Flap ${this.flapCount}`, type: 'flap', extent: 0.5, foldedAngle: -93, unfoldedAngle: 0, color: '#ffffff', shapeTemplateId: 'temp-sideflap', flipped: false, attachments: {}
      };
    } else {
      this.tuckCount++;
      newNode = {
        id, name: `Tuck ${this.tuckCount}`, type: 'flap', extent: 0.5, foldedAngle: -93, unfoldedAngle: 0, color: '#ffffff', shapeTemplateId: 'temp-tuck', flipped: false, attachments: {}
      };
    }

    parent.attachments[edge] = newNode;
  }

  deleteNode(nodeId: string) {
    if (this.rootNode.id === nodeId) return; // Cannot delete root
    
    const traverse = (node: BoxNode): boolean => {
      for (const edge of ['top', 'bottom', 'left', 'right'] as EdgeType[]) {
        if (node.attachments[edge]) {
          if (node.attachments[edge]!.id === nodeId) {
            delete node.attachments[edge];
            if (this.selectedNodeId === nodeId) this.selectedNodeId = null;
            return true;
          }
          if (traverse(node.attachments[edge]!)) return true;
        }
      }
      return false;
    };
    traverse(this.rootNode);
  }

  // Update shape template
  setTemplatePath(templateId: string, path: PathCommand[]) {
    if (this.templates[templateId]) {
      this.templates[templateId].path = path;
    }
  }

  updateTemplatePathCommand(templateId: string, cmdIndex: number, newCmd: PathCommand) {
    if (this.templates[templateId] && this.templates[templateId].path[cmdIndex]) {
      this.templates[templateId].path[cmdIndex] = newCmd;
    }
  }

  addTemplatePathCommand(templateId: string, cmdIndex: number, newCmd: PathCommand) {
    if (this.templates[templateId]) {
      this.templates[templateId].path.splice(cmdIndex, 0, newCmd);
    }
  }

  deleteTemplatePathCommand(templateId: string, cmdIndex: number) {
    if (this.templates[templateId] && this.templates[templateId].path.length > 2) {
      this.templates[templateId].path.splice(cmdIndex, 1);
    }
  }

  setGlobalAnimationTiming(start: number, end: number) {
    if (this.rootNode) applyGlobalAnimationTiming(this.rootNode, start, end);
  }



  updateNodeDimension(nodeId: string, dimension: 'width' | 'height', value: number) {
    propagateWidthChange(this.rootNode, nodeId, dimension, value);
  }

  setNodeFlipped(nodeId: string, value: boolean) {
    const node = this.findNode(nodeId);
    if (node) {
      node.flipped = value;
    }
  }

  addHole(nodeId: string, type: 'circle' | 'rectangle' | 'euro-hole' | 'custom') {
    const node = this.findNode(nodeId);
    if (node) {
      const newHole: Cutout = {
        id: `hole-${Date.now()}`,
        type,
        x: 0,
        y: 0,
        width: type === 'euro-hole' ? 32 : 20,
        height: type === 'euro-hole' ? 10 : 20,
        radius: 10
      };
      
      if (type === 'custom') {
        const templateId = `temp-hole-${Date.now()}`;
        this.templates[templateId] = {
          id: templateId,
          name: 'Custom Hole',
          path: [
            { type: 'M', x: -0.5, y: -0.5 },
            { type: 'L', x: -0.5, y: 0.5 },
            { type: 'L', x: 0.5, y: 0.5 },
            { type: 'L', x: 0.5, y: -0.5 }
          ]
        };
        newHole.shapeTemplateId = templateId;
      }
      
      if (!node.holes) {
        node.holes = [];
      }
      node.holes.push(newHole);
      this.updateHole(nodeId, newHole.id, {}); // Trigger bounds check immediately
    }
  }

  updateHole(nodeId: string, holeId: string, updates: Partial<Cutout>) {
    const node = this.findNode(nodeId);
    const layout = this.flattenedLayout[nodeId];
    if (node && node.holes && layout) {
      const hole = node.holes.find(h => h.id === holeId);
      if (hole) {
        Object.assign(hole, updates);
        clampHoleToBounds(hole, layout);
      }
    }
  }

  removeHole(nodeId: string, holeId: string) {
    const node = this.findNode(nodeId);
    if (node && node.holes) {
      node.holes = node.holes.filter(h => h.id !== holeId);
    }
  }

  setGlobalBoxColor(color: string) { applyGlobalBoxColor(this.rootNode, color); }

  createCustomShapeTemplate(nodeId: string) {
    const node = this.findNode(nodeId);
    if (!node) return;

    const newId = `temp-custom-${Date.now()}`;
    const customTemplate = {
      id: newId,
      name: `Custom Shape ${Object.keys(this.templates).length + 1}`,
      path: [
        { type: 'M', x: -0.5, y: 0 },
        { type: 'L', x: 0.5, y: 0 },
        { type: 'L', x: 0.4, y: 1 },
        { type: 'L', x: -0.4, y: 1 },
        { type: 'L', x: -0.5, y: 0 }
      ] as PathCommand[]
    };

    this.templates[newId] = customTemplate;
    node.shapeTemplateId = newId;
    this.editingTemplateId = newId;
  }

  exportDielineToSVG() {
    const secureSdk = this.viewerInstance?.secureSdk;
    if (!secureSdk || !secureSdk.isInitialised) {
      alert("Verification Pending: License authentication required to export dielines.");
      return;
    }

    try {
      const flattenedLayoutJson = JSON.stringify(this.flattenedLayout);
      const layoutBoundsJson = JSON.stringify(this.layoutBounds);
      const templatesJson = JSON.stringify(this.templates);

      const svgContent = secureSdk.generateDielineSvg(
        flattenedLayoutJson,
        layoutBoundsJson,
        templatesJson,
        DESIGN_SCALE,
        this.showMeasurements,
        this.activeUnit,
        this.activeBoxTemplateId
      );

      const blob = new Blob([svgContent], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `box-dieline-${this.activeBoxTemplateId}.svg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: Error) {
      console.error(err);
      alert(`Export Failed: ${err.message || err}`);
    }
  }

  export3DSnapshot() {
    const viewer = this.viewerInstance;
    if (viewer) {
      const exportPlugin = viewer.getPlugin(ExportPlugin);
      if (exportPlugin) {
        exportPlugin.takeScreenshot();
      }
    }
  }

  export3DGLTF() {
    const viewer = this.viewerInstance;
    if (viewer) {
      const exportPlugin = viewer.getPlugin(ExportPlugin);
      if (exportPlugin) {
        exportPlugin.exportGLTF();
      }
    }
  }
}

export const configStore = new ConfigStore();
