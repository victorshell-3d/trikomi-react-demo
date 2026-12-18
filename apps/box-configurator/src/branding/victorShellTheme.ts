import {
  BoxAssembly,
  BoxNode,
  BoxTemplate,
  DESIGN_SCALE,
  DesignElement,
  NodeLayout,
  computeFlattenedLayout,
} from '@trikomi/core/box';

export const VICTORSHELL_BASE_COLOR = '#0b0c12';
export const VICTORSHELL_INNER_COLOR = '#6d28d9';
export const VICTORSHELL_ROUGHNESS = 0.88;
export const VICTORSHELL_METALNESS = 0.05;
export const VICTORSHELL_LOGO_SRC = '/logos/victorshell/victorshell-logo.svg';
export const VICTORSHELL_STRIPES_SRC = '/logos/victorshell/diagonal-stripes.svg';

const LOGO_ASPECT = 260 / 110;

interface TemplatePanelRoles {
  front: string[];
  side: string[];
  back: string[];
  top: string[];
}

/**
 * Explicit panel role mapping for every box template so that front, side,
 * back, and top panels receive coordinated VictorShell graphics regardless
 * of internal node naming conventions.
 */
const TEMPLATE_PANEL_ROLES: Record<string, TemplatePanelRoles> = {
  'box-tuck-end': {
    front: ['panel-front'],
    side: ['panel-left', 'panel-right'],
    back: ['panel-back'],
    top: ['panel-top'],
  },
  'box-open-tray': {
    front: ['wall-bottom'],
    side: ['wall-left', 'wall-right'],
    back: ['wall-top'],
    top: [],
  },
  'box-mailer': {
    front: ['mailer-front-wall'],
    side: ['mailer-left-wall', 'mailer-right-wall'],
    back: ['mailer-back-wall'],
    top: ['mailer-top-lid'],
  },
  'box-custom': {
    front: ['panel-custom-bottom'],
    side: ['panel-custom-left', 'panel-custom-right'],
    back: ['panel-custom-top'],
    top: ['panel-custom-lid'],
  },
  'spot-uv-foil-test': {
    front: ['panel-front'],
    side: ['panel-left', 'panel-right'],
    back: ['panel-back'],
    top: ['panel-top'],
  },
  'multi-matchbox': {
    front: ['tray-bot'],
    side: ['tray-left', 'tray-right'],
    back: ['tray-top'],
    top: [],
  },
  'multi-sweet-box': {
    front: ['base-bot'],
    side: ['base-left', 'base-right'],
    back: ['base-top'],
    top: [],
  },
  'box-reverse-tuck': {
    front: ['rte-front'],
    side: ['rte-left', 'rte-right'],
    back: ['rte-back'],
    top: ['rte-top'],
  },
  'box-autolock': {
    front: ['al-front'],
    side: ['al-left', 'al-right'],
    back: ['al-back'],
    top: ['al-top'],
  },
  'box-gable': {
    front: ['gb-front'],
    side: ['gb-left', 'gb-right'],
    back: ['gb-back'],
    top: ['gb-roof-f', 'gb-roof-b'],
  },
  'box-pillow': {
    front: ['pw-a'],
    side: [],
    back: ['pw-b'],
    top: [],
  },
  'box-rsc': {
    front: ['rsc-front'],
    side: ['rsc-side1', 'rsc-side2'],
    back: ['rsc-back'],
    top: ['rsc-flap-ft', 'rsc-flap-bt'],
  },
  'box-rollend': {
    front: ['re-wall-f'],
    side: ['re-wall-l', 're-wall-r'],
    back: ['re-wall-b'],
    top: ['re-lid'],
  },
  'box-hexagon': {
    front: ['hx-5'],
    side: ['hx-4', 'hx-6', 'hx-2', 'hx-3'],
    back: ['hx-1'],
    top: ['hx-flap-t1'],
  },
  'box-hanger': {
    front: ['hg-front'],
    side: ['hg-left', 'hg-right'],
    back: ['hg-back'],
    top: ['hg-top'],
  },
  'box-pizza': {
    front: ['pz-wall-f'],
    side: ['pz-wall-l', 'pz-wall-r'],
    back: ['pz-wall-b'],
    top: ['pz-lid'],
  },
  'box-magnetic': {
    front: ['mg-wall-f', 'mg-lid-wall-f'],
    side: ['mg-wall-l', 'mg-wall-r', 'mg-lid-wall-l', 'mg-lid-wall-r'],
    back: ['mg-wall-b'],
    top: ['mg-lid'],
  },
  'box-triangle': {
    front: ['tr-2'],
    side: ['tr-3'],
    back: ['tr-1'],
    top: [],
  },
  'box-pyramid': {
    front: ['py-face-f'],
    side: ['py-face-l', 'py-face-r'],
    back: ['py-face-b'],
    top: [],
  },
  'box-window': {
    front: ['wb-front'],
    side: ['wb-left', 'wb-right'],
    back: ['wb-back'],
    top: ['wb-top'],
  },
  'box-takeaway': {
    front: ['tk-wall-f'],
    side: ['tk-wall-l', 'tk-wall-r'],
    back: ['tk-wall-b'],
    top: ['tk-close-f'],
  },
  'box-carrier': {
    front: ['cr-front'],
    side: ['cr-end-l', 'cr-end-r'],
    back: ['cr-back'],
    top: ['cr-lid-f', 'cr-lid-b'],
  },
  'box-kraft-shipping': {
    front: ['kraft-front-wall'],
    side: ['kraft-left-wall', 'kraft-right-wall'],
    back: ['kraft-back-wall'],
    top: ['kraft-top-lid'],
  },
  'box-white-tall': {
    front: ['white-front-wall'],
    side: ['white-left-wall', 'white-right-wall'],
    back: ['white-back-wall'],
    top: [],
  },
  'box-tall-folding-carton': {
    front: ['carton-front'],
    side: ['carton-left', 'carton-right'],
    back: ['carton-back'],
    top: ['carton-top'],
  },
  'box-telescoping-lift': {
    front: ['lift-front'],
    side: ['lift-left', 'lift-right'],
    back: ['lift-back'],
    top: [],
  },
  'box-gable-carrier': {
    front: ['gable-front'],
    side: ['gable-left', 'gable-right'],
    back: ['gable-back'],
    top: ['gable-front-shoulder', 'gable-back-shoulder'],
  },
  'box-drawer-sleeve': {
    front: ['ds-tray-bot'],
    side: ['ds-tray-left', 'ds-tray-right'],
    back: ['ds-tray-top'],
    top: [],
  },
  'box-two-piece-unfold': {
    front: ['unfold-front-wall'],
    side: ['unfold-left-wall', 'unfold-right-wall'],
    back: ['unfold-back-wall'],
    top: [],
  },
  'box-rsc-shipping': {
    front: ['rsc-front'],
    side: ['rsc-left', 'rsc-right'],
    back: ['rsc-back'],
    top: ['rsc-front-top-flap', 'rsc-back-top-flap'],
  },
  'box-hinged-mailer-lid': {
    front: ['hm-front-wall'],
    side: ['hm-left-wall', 'hm-right-wall'],
    back: ['hm-back-wall'],
    top: ['hm-top-lid'],
  },
  'box-peaked-gable': {
    front: ['pk-front'],
    side: ['pk-left', 'pk-right'],
    back: ['pk-back'],
    top: ['pk-front-gable', 'pk-back-gable'],
  },
  'box-split-wing': {
    front: ['split-front'],
    side: ['split-left', 'split-right'],
    back: ['split-back'],
    top: ['split-wing-l', 'split-wing-r'],
  },
  'box-cube-handle': {
    front: ['cube-front'],
    side: ['cube-left', 'cube-right'],
    back: ['cube-back'],
    top: ['cube-top-lid'],
  },
  'box-paper-bag': {
    front: ['bag-front'],
    side: ['bag-left-gusset-1', 'bag-right-gusset-1'],
    back: ['bag-back'],
    top: [],
  },
  'box-candy-bonbon': {
    front: ['candy-front'],
    side: ['candy-neck-fl', 'candy-neck-fr'],
    back: ['candy-back'],
    top: ['candy-top'],
  },
};

/**
 * Phase 1 (0.0 - 0.5) animation windows for top lid and top opening nodes.
 * Every node not listed here is constrained to Phase 2 (0.5 - 1.0).
 */
const PHASE1_NODE_TIMINGS: Record<string, [number, number]> = {
  // Tuck-end & window boxes
  'flap-toptuck': [0, 0.25],
  'panel-top': [0.15, 0.5],
  'flap-tl': [0.25, 0.5],
  'flap-tr': [0.25, 0.5],
  'rte-tuck-t': [0, 0.25],
  'rte-top': [0.15, 0.5],
  'rte-flap-tl': [0.25, 0.5],
  'rte-flap-tr': [0.25, 0.5],
  'al-tuck-t': [0, 0.25],
  'al-top': [0.15, 0.5],
  'al-flap-tl': [0.25, 0.5],
  'al-flap-tr': [0.25, 0.5],
  'wb-tuck-t': [0, 0.25],
  'wb-top': [0.15, 0.5],
  'wb-flap-tl': [0.25, 0.5],
  'wb-flap-tr': [0.25, 0.5],
  'carton-flap-toptuck': [0, 0.25],
  'carton-top': [0.15, 0.5],
  'carton-flap-tl': [0.25, 0.5],
  'carton-flap-tr': [0.25, 0.5],
  'hg-hang-tab': [0, 0.25],
  'hg-top': [0.15, 0.5],
  'hg-flap-tl': [0.25, 0.5],
  'hg-flap-tr': [0.25, 0.5],

  // Mailer, roll-end, pizza, magnetic, custom, hinged, cube-handle
  'mailer-lid-front-tuck': [0, 0.25],
  'mailer-top-lid': [0.15, 0.5],
  'mailer-lid-left-flap': [0.25, 0.5],
  'mailer-lid-right-flap': [0.25, 0.5],
  'panel-custom-lid': [0.15, 0.5],
  're-lid-tuck': [0, 0.25],
  're-lid': [0.15, 0.5],
  're-lid-flap-l': [0.25, 0.5],
  're-lid-flap-r': [0.25, 0.5],
  'pz-lid-tuck': [0, 0.25],
  'pz-lid': [0.15, 0.5],
  'mg-magnet-flap': [0, 0.25],
  'mg-lid': [0.15, 0.5],
  'mg-lid-wall-f': [0.25, 0.5],
  'mg-lid-wall-l': [0.25, 0.5],
  'mg-lid-wall-r': [0.25, 0.5],
  'kraft-lid-front-tuck': [0, 0.25],
  'kraft-lid-left-flap': [0, 0.25],
  'kraft-lid-right-flap': [0, 0.25],
  'kraft-top-lid': [0.15, 0.5],
  'hm-lid-front-lip': [0, 0.25],
  'hm-lid-left-lip': [0, 0.25],
  'hm-lid-right-lip': [0, 0.25],
  'hm-top-lid': [0.15, 0.5],
  'cube-lid-front-tab': [0, 0.25],
  'cube-lid-left': [0, 0.25],
  'cube-lid-right': [0, 0.25],
  'cube-top-lid': [0.15, 0.5],

  // RSC cartons (top flaps only)
  'rsc-flap-ft': [0.15, 0.5],
  'rsc-flap-bt': [0.15, 0.5],
  'rsc-flap-s1t': [0.25, 0.5],
  'rsc-flap-s2t': [0.25, 0.5],
  'rsc-front-top-flap': [0.15, 0.5],
  'rsc-back-top-flap': [0.15, 0.5],
  'rsc-left-top-flap': [0.25, 0.5],
  'rsc-right-top-flap': [0.25, 0.5],

  // Gable, carrier, takeaway, split-wing, specialty
  'gb-roof-b': [0, 0.35],
  'gb-roof-f': [0, 0.35],
  'gb-handle': [0.25, 0.5],
  'gb-gable-l': [0.2, 0.5],
  'gb-gable-r': [0.2, 0.5],
  'gable-front-handle': [0, 0.25],
  'gable-back-handle': [0, 0.25],
  'gable-front-shoulder': [0.15, 0.5],
  'gable-back-shoulder': [0.15, 0.5],
  'gable-left-gusset': [0.25, 0.5],
  'gable-right-gusset': [0.25, 0.5],
  'pk-top-closure': [0, 0.25],
  'pk-front-gable': [0.15, 0.5],
  'pk-back-gable': [0.15, 0.5],
  'pk-left-peak': [0.2, 0.5],
  'pk-right-peak': [0.2, 0.5],
  'cr-lid-b': [0, 0.35],
  'cr-lid-f': [0, 0.35],
  'cr-handle-b': [0.25, 0.5],
  'cr-handle-f': [0.25, 0.5],
  'tk-close-b': [0.15, 0.5],
  'tk-close-f': [0.15, 0.5],
  'split-wing-l': [0, 0.5],
  'split-wing-r': [0, 0.5],

  // Hexagon, triangle, pillow, candy bonbon
  'hx-flap-t1': [0, 0.2],
  'hx-flap-t4': [0.3, 0.5],
  'hx-flap-t2': [0.1, 0.3],
  'hx-flap-t5': [0.3, 0.5],
  'hx-flap-t3': [0.2, 0.4],
  'hx-flap-t6': [0.3, 0.5],
  'tr-flap-t1': [0.15, 0.5],
  'pw-end-at': [0.15, 0.5],
  'candy-neck-tl': [0, 0.28],
  'candy-neck-tr': [0, 0.28],
  'candy-neck-kl': [0, 0.28],
  'candy-neck-kr': [0, 0.28],
  'candy-neck-fl': [0, 0.28],
  'candy-neck-fr': [0, 0.28],
  'candy-neck-bl': [0, 0.28],
  'candy-neck-br': [0, 0.28],
  'candy-end-tl': [0.22, 0.5],
  'candy-end-tr': [0.22, 0.5],
  'candy-end-kl': [0.22, 0.5],
  'candy-end-kr': [0.22, 0.5],
  'candy-end-fl': [0.22, 0.5],
  'candy-end-fr': [0.22, 0.5],
  'candy-end-bl': [0.22, 0.5],
  'candy-end-br': [0.22, 0.5],

  // Multi-piece lids / outer sleeves (open in Phase 1 before inner tray/base in Phase 2)
  'sleeve-top-wrap': [0, 0.25],
  'sleeve-left': [0.2, 0.5],
  'sleeve-right': [0.2, 0.5],
  'sleeve-top': [0, 0.25],
  'sleeve-front': [0.2, 0.5],
  'sleeve-back': [0.2, 0.5],
  'lid-top': [0.15, 0.5],
  'lid-bot': [0.15, 0.5],
  'lid-left': [0.15, 0.5],
  'lid-right': [0.15, 0.5],
  'tl-lid-top': [0.15, 0.5],
  'tl-lid-bot': [0.15, 0.5],
  'tl-lid-left': [0.15, 0.5],
  'tl-lid-right': [0.15, 0.5],
};

/**
 * Staggered Phase 2 (0.5 - 1.0) windows where bottom tuck tabs must clear
 * bottom dust flaps before the dust flaps unfold.
 */
const PHASE2_NODE_TIMINGS: Record<string, [number, number]> = {
  'rte-tuck-b': [0.5, 0.64],
  'rte-bottom': [0.56, 0.74],
  'rte-left': [0.74, 1],
  'rte-right': [0.74, 1],
  'rte-front': [0.74, 1],
  'rte-gum': [0.74, 1],
  'rte-flap-bl': [0.76, 1],
  'rte-flap-br': [0.76, 1],
  'wb-tuck-b': [0.5, 0.64],
  'wb-bottom': [0.56, 0.74],
  'wb-left': [0.74, 1],
  'wb-right': [0.74, 1],
  'wb-front': [0.74, 1],
  'wb-gum': [0.74, 1],
  'wb-flap-bl': [0.76, 1],
  'wb-flap-br': [0.76, 1],
  'hg-tuck-b': [0.5, 0.64],
  'hg-bottom': [0.56, 0.74],
  'hg-left': [0.74, 1],
  'hg-right': [0.74, 1],
  'hg-front': [0.74, 1],
  'hg-gum': [0.74, 1],
  'hg-flap-bl': [0.76, 1],
  'hg-flap-br': [0.76, 1],
};

function applyTwoPhaseTimingTree(node: BoxNode): BoxNode {
  const phase1 = PHASE1_NODE_TIMINGS[node.id];
  const phase2 = PHASE2_NODE_TIMINGS[node.id];
  let animStart = 0.5;
  let animEnd = 1;

  if (phase1) {
    animStart = phase1[0];
    animEnd = phase1[1];
  } else if (phase2) {
    animStart = phase2[0];
    animEnd = phase2[1];
  } else if (
    node.animStart !== undefined &&
    node.animEnd !== undefined &&
    node.animStart >= 0.5 &&
    node.animEnd <= 1 &&
    node.animStart < node.animEnd
  ) {
    animStart = node.animStart;
    animEnd = node.animEnd;
  }

  const nextAttachments: BoxNode['attachments'] = {};
  if (node.attachments) {
    if (node.attachments.top) nextAttachments.top = applyTwoPhaseTimingTree(node.attachments.top);
    if (node.attachments.bottom) nextAttachments.bottom = applyTwoPhaseTimingTree(node.attachments.bottom);
    if (node.attachments.left) nextAttachments.left = applyTwoPhaseTimingTree(node.attachments.left);
    if (node.attachments.right) nextAttachments.right = applyTwoPhaseTimingTree(node.attachments.right);
  }

  return {
    ...node,
    animStart,
    animEnd,
    attachments: nextAttachments,
  };
}

function recolorTree(node: BoxNode, color: string): BoxNode {
  const nextAttachments: BoxNode['attachments'] = {};
  if (node.attachments) {
    if (node.attachments.top) nextAttachments.top = recolorTree(node.attachments.top, color);
    if (node.attachments.bottom) nextAttachments.bottom = recolorTree(node.attachments.bottom, color);
    if (node.attachments.left) nextAttachments.left = recolorTree(node.attachments.left, color);
    if (node.attachments.right) nextAttachments.right = recolorTree(node.attachments.right, color);
  }
  return {
    ...node,
    color,
    attachments: nextAttachments,
  };
}

function getUprightRotation(
  layout: NodeLayout,
  rootNode: BoxNode,
  role: 'front' | 'side' | 'back' | 'top'
): number {
  const isFlatBase = Boolean(rootNode.rotation && Math.abs(rootNode.rotation[0] - 90) < 1);
  const rot = ((layout.rotation % 360) + 360) % 360;

  if (isFlatBase) {
    if (role === 'top') return 180;
    if (rot === 180) return 0;
    if (rot === 270) return 90;
    if (rot === 90) return 270;
    return 0;
  }

  if (role === 'top') {
    return (180 - rot + 360) % 360;
  }
  return (-rot + 360) % 360;
}

function getVisualDimensions(layout: NodeLayout, elementRot: number): { visualW: number; visualH: number } {
  const pw = Math.max(1, layout.w * DESIGN_SCALE);
  const ph = Math.max(1, layout.h * DESIGN_SCALE);
  const norm = ((elementRot % 360) + 360) % 360;
  if (norm === 90 || norm === 270) {
    return { visualW: ph, visualH: pw };
  }
  return { visualW: pw, visualH: ph };
}

function createCenteredLogoElement(
  id: string,
  panelId: string,
  visualW: number,
  visualH: number,
  rotation: number
): DesignElement {
  const maxW = visualW * 0.62;
  const maxH = visualH * 0.44;
  const width = Math.max(48, Math.round(Math.min(maxW, maxH * LOGO_ASPECT)));
  const height = Math.max(20, Math.round(width / LOGO_ASPECT));

  return {
    id,
    type: 'logo',
    src: VICTORSHELL_LOGO_SRC,
    panelId,
    x: 0,
    y: 0,
    scale: 1,
    rotation,
    width,
    height,
    finish: 'spot-uv',
  };
}

function createStripesElement(
  id: string,
  panelId: string,
  visualW: number,
  visualH: number,
  rotation: number
): DesignElement {
  return {
    id,
    type: 'logo',
    src: VICTORSHELL_STRIPES_SRC,
    panelId,
    x: 0,
    y: 0,
    scale: 1,
    rotation,
    width: Math.max(1, Math.round(visualW) - 4),
    height: Math.max(1, Math.round(visualH) - 4),
    finish: 'spot-uv',
  };
}

function collectLayoutsWithRoots(template: BoxTemplate): Array<{
  rootNode: BoxNode;
  layoutMap: Record<string, NodeLayout>;
}> {
  const results: Array<{ rootNode: BoxNode; layoutMap: Record<string, NodeLayout> }> = [
    { rootNode: template.rootNode, layoutMap: computeFlattenedLayout(template.rootNode) },
  ];
  if (template.assemblies) {
    for (const asm of template.assemblies) {
      results.push({ rootNode: asm.rootNode, layoutMap: computeFlattenedLayout(asm.rootNode) });
    }
  }
  return results;
}

function findPanelLayout(
  panelId: string,
  sources: Array<{ rootNode: BoxNode; layoutMap: Record<string, NodeLayout> }>
): { layout: NodeLayout; rootNode: BoxNode } | null {
  for (const src of sources) {
    const layout = src.layoutMap[panelId];
    if (layout) {
      return { layout, rootNode: src.rootNode };
    }
  }
  return null;
}

/**
 * Generates coordinated VictorShell design elements for a box template
 * based on its exact panel dimensions and dieline orientations.
 */
export function buildVictorShellDesignElements(template: BoxTemplate): DesignElement[] {
  const roles = TEMPLATE_PANEL_ROLES[template.id];
  if (!roles) return template.designElements ?? [];

  const sources = collectLayoutsWithRoots(template);
  const elements: DesignElement[] = [];

  for (const panelId of roles.front) {
    const found = findPanelLayout(panelId, sources);
    if (!found) continue;
    const rot = getUprightRotation(found.layout, found.rootNode, 'front');
    const { visualW, visualH } = getVisualDimensions(found.layout, rot);
    elements.push(
      createStripesElement(`${template.id}-${panelId}-stripes`, panelId, visualW, visualH, rot)
    );
    elements.push(
      createCenteredLogoElement(`${template.id}-${panelId}-logo`, panelId, visualW, visualH, rot)
    );
  }

  for (const panelId of roles.side) {
    const found = findPanelLayout(panelId, sources);
    if (!found) continue;
    const rot = getUprightRotation(found.layout, found.rootNode, 'side');
    const { visualW, visualH } = getVisualDimensions(found.layout, rot);
    elements.push(
      createStripesElement(`${template.id}-${panelId}-stripes`, panelId, visualW, visualH, rot)
    );
  }

  for (const panelId of roles.back) {
    const found = findPanelLayout(panelId, sources);
    if (!found) continue;
    const rot = getUprightRotation(found.layout, found.rootNode, 'back');
    const { visualW, visualH } = getVisualDimensions(found.layout, rot);
    elements.push(
      createStripesElement(`${template.id}-${panelId}-stripes`, panelId, visualW, visualH, rot)
    );
  }

  for (const panelId of roles.top) {
    const found = findPanelLayout(panelId, sources);
    if (!found) continue;
    const rot = getUprightRotation(found.layout, found.rootNode, 'top');
    const { visualW, visualH } = getVisualDimensions(found.layout, rot);
    elements.push(
      createCenteredLogoElement(`${template.id}-${panelId}-logo`, panelId, visualW, visualH, rot)
    );
  }

  return elements;
}

/**
 * Applies the unified VictorShell visual identity to a single box template
 * without altering any panel geometry, dimensions, or fold/unfold animations.
 */
export function applyVictorShellThemeToTemplate(template: BoxTemplate): BoxTemplate {
  const updatedRoot = applyTwoPhaseTimingTree(recolorTree(template.rootNode, VICTORSHELL_BASE_COLOR));
  const updatedAssemblies: BoxAssembly[] | undefined = template.assemblies?.map((asm) => ({
    ...asm,
    rootNode: applyTwoPhaseTimingTree(recolorTree(asm.rootNode, VICTORSHELL_BASE_COLOR)),
  }));

  const themedTemplate: BoxTemplate = {
    ...template,
    rootNode: updatedRoot,
    assemblies: updatedAssemblies,
    activePattern: 'none',
    innerColor: VICTORSHELL_INNER_COLOR,
    roughness: VICTORSHELL_ROUGHNESS,
    metalness: VICTORSHELL_METALNESS,
  };

  return {
    ...themedTemplate,
    designElements: buildVictorShellDesignElements(themedTemplate),
  };
}

/**
 * Applies the unified VictorShell visual identity across all box templates.
 */
export function applyVictorShellThemeToTemplates(templates: BoxTemplate[]): BoxTemplate[] {
  return templates.map(applyVictorShellThemeToTemplate);
}
