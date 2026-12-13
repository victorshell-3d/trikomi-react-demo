import { makeAutoObservable } from 'mobx';
import { ThreeViewer, CenterModelPlugin, ExportPlugin } from '@trikomi/core';
import {
  BoxNode, BoxAssembly, EdgeType, NodeLayout, LayoutBounds, Cutout, ShapeTemplate, PathCommand,
  boxTemplates, flapTemplates,
  computeFlattenedLayout, computeLayoutBounds,
  findBoxNode, findParentNodeAndEdge,
  propagateWidthChange, applyBoxDimensions, clampHoleToBounds,
  applyGlobalAnimationTiming, applyGlobalBoxColor,
  convertToDisplay, convertToInternal, getFormattedValue,
  DESIGN_SCALE,
  BoxPlugin,
} from '@trikomi/core/box';

// Re-export package types for convenience — UI components can import from here
export type { BoxNode, BoxAssembly, EdgeType, NodeLayout, LayoutBounds, Cutout, ShapeTemplate, PathCommand };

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
  finish?: 'standard' | 'spot-uv' | 'metallic-foil';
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
  assemblyOpenProgress: number = 0.25; // 0 = closed, 1 = slid/lifted open
  assemblies: BoxAssembly[] = [];
  activeAssemblyId: string = 'main';

  // Whole Box Templates (sourced from @trikomi/box package + Spot UV/Foil test preset)
  boxTemplates = [
    ...boxTemplates,
    {
      ...boxTemplates[0],
      id: 'spot-uv-foil-test',
      name: 'Spot UV & Gold Foil Test',
      description: 'Matte charcoal box with glossy Spot UV and Metallic Gold Foil overlays for testing finish masks.',
      rootNode: (() => {
        const cloned = JSON.parse(JSON.stringify(boxTemplates[0].rootNode)) as BoxNode;
        applyGlobalBoxColor(cloned, '#1e293b');
        return cloned;
      })(),
    },
    {
      ...boxTemplates[0],
      id: 'multi-matchbox',
      name: 'Matchbox (Sleeve & Tray)',
      description: 'Two-piece sliding matchbox with outer sleeve and inner drawer tray.',
      rootNode: JSON.parse(JSON.stringify(boxTemplates[0].rootNode)) as BoxNode,
    },
    {
      ...boxTemplates[0],
      id: 'multi-sweet-box',
      name: 'Two-Piece Sweet / Gift Box',
      description: 'Telescoping lid and inner base tray for sweets, jewelry, or rigid gifts.',
      rootNode: JSON.parse(JSON.stringify(boxTemplates[0].rootNode)) as BoxNode,
    },
  ];
  activeBoxTemplateId: string = 'box-tuck-end';
  landingPageOpen: boolean = true;

  setLandingPageOpen(val: boolean) {
    this.landingPageOpen = val;
  }

  // Tree Data
  rootNode: BoxNode = JSON.parse(JSON.stringify(boxTemplates[0].rootNode)) as BoxNode;

  // Shape Templates (sourced from @trikomi/box package)
  templates: Record<string, ShapeTemplate> = flapTemplates.reduce((acc, t) => {
    acc[t.id] = t as ShapeTemplate;
    return acc;
  }, {} as Record<string, ShapeTemplate>);

  loadBoxTemplate(boxTemplateId: string) {
    const boxTpl = this.boxTemplates.find(b => b.id === boxTemplateId);
    if (boxTpl) {
      this.activeBoxTemplateId = boxTemplateId;
      // Deep clone to prevent mutating the original template
      this.rootNode = JSON.parse(JSON.stringify(boxTpl.rootNode));
      this.setSelectedNodeId(this.rootNode.id);
      this.unfoldProgress = 0; // Reset animation
      this.assemblies = [];
      this.activeAssemblyId = 'main';
      this.assemblyOpenProgress = 0;

      if (boxTemplateId === 'multi-matchbox') {
        const trayRoot = this.createTrayNode('tray', 'Inner Tray', 2.0, 1.4, 0.5, '#d2b48c', false);
        const sleeveRoot = this.createSleeveNode('sleeve', 'Outer Sleeve', 2.08, 1.48, 0.58, '#334155');
        this.assemblies = [
          {
            id: 'tray',
            name: 'Inner Tray',
            rootNode: trayRoot,
            offset: [0, 0.02, 0.04],
            openMidOffset: [0, 0.02, 1.85],
          },
          {
            id: 'sleeve',
            name: 'Outer Sleeve',
            rootNode: sleeveRoot,
            offset: [0, 0, 0],
          },
        ];
        this.activeAssemblyId = 'tray';
        this.rootNode = trayRoot;
        this.setSelectedNodeId(trayRoot.id);
      } else if (boxTemplateId === 'multi-sweet-box') {
        const baseRoot = this.createTrayNode('base', 'Base Tray', 2.2, 1.6, 0.6, '#f1f5f9', false);
        const lidRoot = this.createTrayNode('lid', 'Top Lid', 2.28, 1.68, 0.35, '#4f46e5', true);
        this.assemblies = [
          {
            id: 'base',
            name: 'Base Tray',
            rootNode: baseRoot,
            offset: [0, 0, 0],
          },
          {
            id: 'lid',
            name: 'Top Lid',
            rootNode: lidRoot,
            offset: [0, 0.61, 1.64],
            openLiftY: 0.75,
            openRotation: [90, 0, 0],
          },
        ];
        this.activeAssemblyId = 'base';
        this.rootNode = baseRoot;
        this.setSelectedNodeId(baseRoot.id);
      }

      if (boxTemplateId === 'spot-uv-foil-test') {
        this.activePattern = 'none';
        const layout = this.flattenedLayout[this.rootNode.id];
        const bounds = this.layoutBounds;
        const cx = layout ? layout.x - bounds.minX : bounds.width / 2;
        const cy = layout ? layout.y - bounds.minY - (layout.h * DESIGN_SCALE) / 2 : bounds.height / 2;
        this.designElements = [
          {
            id: 'test-spot-uv-1',
            type: 'text',
            text: 'TRIKOMI',
            x: cx,
            y: cy - 18,
            scale: 1,
            rotation: 0,
            width: 180,
            height: 44,
            fontSize: 36,
            fontFamily: 'Impact',
            color: '#0f172a',
            finish: 'spot-uv',
          },
          {
            id: 'test-foil-1',
            type: 'text',
            text: 'GOLD FOIL EDITION',
            x: cx,
            y: cy + 22,
            scale: 1,
            rotation: 0,
            width: 180,
            height: 28,
            fontSize: 18,
            fontFamily: 'Inter',
            color: '#eab308',
            finish: 'metallic-foil',
          },
        ];
        const boxPlugin = this.viewerInstance?.getPlugin(BoxPlugin);
        if (boxPlugin) {
          boxPlugin.roughness = 0.9;
          boxPlugin.metalness = 0.0;
        }
      }
      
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
  showGrainDirection: boolean = false;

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
  roughnessCanvas: HTMLCanvasElement | null = null;
  metalnessCanvas: HTMLCanvasElement | null = null;
  normalCanvas: HTMLCanvasElement | null = null;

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

  setUnfoldProgress(val: number) { this.unfoldProgress = val; }
  setAssemblyOpenProgress(val: number) { this.assemblyOpenProgress = val; }
  setActiveAssembly(id: string) {
    const found = this.assemblies.find((a) => a.id === id);
    if (!found) return;
    const prev = this.assemblies.find((a) => a.id === this.activeAssemblyId);
    if (prev) prev.rootNode = this.rootNode;
    this.activeAssemblyId = id;
    this.rootNode = found.rootNode;
    this.setSelectedNodeId(found.rootNode.id);
  }

  private createTrayNode(idPrefix: string, name: string, w: number, d: number, h: number, color: string, isLid: boolean = false): BoxNode {
    return {
      id: `${idPrefix}-root`,
      name,
      type: 'panel',
      extent: d,
      crossExtent: w,
      rotation: isLid ? [-90, 0, 0] : [90, 0, 0],
      foldedAngle: 0,
      unfoldedAngle: 0,
      color,
      attachments: {
        top: { id: `${idPrefix}-top`, name: `${name} Back`, type: 'panel', extent: h, foldedAngle: -90, unfoldedAngle: 0, color, attachments: {} },
        bottom: { id: `${idPrefix}-bot`, name: `${name} Front`, type: 'panel', extent: h, foldedAngle: -90, unfoldedAngle: 0, color, attachments: {} },
        left: { id: `${idPrefix}-left`, name: `${name} Left`, type: 'panel', extent: h, foldedAngle: -90, unfoldedAngle: 0, color, attachments: {} },
        right: { id: `${idPrefix}-right`, name: `${name} Right`, type: 'panel', extent: h, foldedAngle: -90, unfoldedAngle: 0, color, attachments: {} },
      },
    };
  }

  private createSleeveNode(idPrefix: string, name: string, w: number, d: number, h: number, color: string): BoxNode {
    return {
      id: `${idPrefix}-root`,
      name,
      type: 'panel',
      extent: d,
      crossExtent: w,
      rotation: [90, 0, 0],
      foldedAngle: 0,
      unfoldedAngle: 0,
      color,
      attachments: {
        left: { id: `${idPrefix}-left`, name: `${name} Left`, type: 'panel', extent: h, foldedAngle: -90, unfoldedAngle: 0, color, attachments: {} },
        right: {
          id: `${idPrefix}-right`,
          name: `${name} Right`,
          type: 'panel',
          extent: h,
          foldedAngle: -90,
          unfoldedAngle: 0,
          color,
          attachments: {
            top: { id: `${idPrefix}-top-wrap`, name: `${name} Top`, type: 'panel', extent: w, foldedAngle: -90, unfoldedAngle: 0, color, attachments: {} },
          },
        },
      },
    };
  }
  setTextureCanvas(canvas: HTMLCanvasElement | null) { this.textureCanvas = canvas; }
  setFinishCanvases(
    roughness: HTMLCanvasElement | null,
    metalness: HTMLCanvasElement | null,
    normal: HTMLCanvasElement | null = null
  ) {
    this.roughnessCanvas = roughness;
    this.metalnessCanvas = metalness;
    this.normalCanvas = normal;
  }
  setSelectedNodeId(id: string | null) {
    this.selectedNodeId = id;
    if (id !== null) {
      this.selectedDesignElementId = null;
    }
  }
  setEditingTemplateId(id: string | null) { this.editingTemplateId = id; }
  setShowMeasurements(val: boolean) { this.showMeasurements = val; }
  setShowGrainDirection(val: boolean) { this.showGrainDirection = val; }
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

  get boxWidth(): number {
    return this.rootNode.crossExtent ?? 1.5;
  }
  set boxWidth(v: number) {
    if (v > 0) applyBoxDimensions(this.rootNode, 'width', v);
  }

  get boxHeight(): number {
    return this.rootNode.extent ?? 2.0;
  }
  set boxHeight(v: number) {
    if (v > 0) applyBoxDimensions(this.rootNode, 'height', v);
  }

  get boxDepth(): number {
    const att = this.rootNode.attachments;
    return att.left?.extent ?? att.right?.extent ?? att.top?.extent ?? 1.0;
  }
  set boxDepth(v: number) {
    if (v > 0) applyBoxDimensions(this.rootNode, 'depth', v);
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

  exportDielineToSVG(fallbackSvg?: string) {
    const secureSdk = this.viewerInstance?.secureSdk;
    if (!secureSdk || !secureSdk.isInitialised) {
      alert("Verification Pending: License authentication required to export dielines.");
      return;
    }

    try {
      const flattenedLayoutJson = JSON.stringify(this.flattenedLayout);
      const layoutBoundsJson = JSON.stringify(this.layoutBounds);
      const templatesJson = JSON.stringify(this.templates);

      let svgContent = secureSdk.generateDielineSvg(
        flattenedLayoutJson,
        layoutBoundsJson,
        templatesJson,
        DESIGN_SCALE,
        this.showMeasurements,
        this.activeUnit,
        this.activeBoxTemplateId
      );

      if ((!svgContent || svgContent === '<svg></svg>') && fallbackSvg) {
        svgContent = fallbackSvg;
      }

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

  exportHighResArtwork(canvas: HTMLCanvasElement) {
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `box-artwork-4k-${this.activeBoxTemplateId}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 'image/png');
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
