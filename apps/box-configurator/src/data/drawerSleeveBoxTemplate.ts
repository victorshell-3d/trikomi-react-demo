import type { BoxTemplateDefinition } from './kraftBoxTemplate';

/**
 * Watermark-free Drawer-Style Sliding Sleeve Box template.
 * Matches Screen_Recording_2026-12-10_010444.mp4:
 * - Outer Sleeve (this BoxNode tree): 4-sided rectangular hollow cardboard sleeve
 *   that remains completely stationary (foldedAngle === unfoldedAngle).
 * - Inner Drawer Tray: managed by DrawerTrayController in ThreeCanvas.tsx,
 *   sliding purely horizontally (+X to open, -X to close).
 */
export const drawerSleeveBoxTemplate: BoxTemplateDefinition = {
  id: 'box-drawer-sleeve',
  name: 'Drawer Sliding Sleeve Box',
  description:
    'Two-part white cardboard drawer box with a stationary outer sleeve and an inner tray that slides horizontally open and closed.',
  rootNode: {
    id: 'sleeve-bottom',
    name: 'Outer Sleeve Bottom',
    type: 'panel',
    extent: 1.8,
    crossExtent: 2.4,
    rotation: [90, 0, 0],
    foldedAngle: 0,
    unfoldedAngle: 0,
    color: '#ffffff',
    attachments: {
      bottom: {
        id: 'sleeve-front',
        name: 'Outer Sleeve Front',
        type: 'panel',
        extent: 0.85,
        foldedAngle: -90,
        unfoldedAngle: -90,
        animStart: 0.0,
        animEnd: 1.0,
        color: '#ffffff',
        attachments: {},
      },
      top: {
        id: 'sleeve-back',
        name: 'Outer Sleeve Back',
        type: 'panel',
        extent: 0.85,
        foldedAngle: -90,
        unfoldedAngle: -90,
        animStart: 0.0,
        animEnd: 1.0,
        color: '#ffffff',
        attachments: {
          top: {
            id: 'sleeve-top',
            name: 'Outer Sleeve Top',
            type: 'panel',
            extent: 1.8,
            foldedAngle: -90,
            unfoldedAngle: -90,
            animStart: 0.0,
            animEnd: 1.0,
            color: '#ffffff',
            attachments: {},
          },
        },
      },
    },
  },
};
