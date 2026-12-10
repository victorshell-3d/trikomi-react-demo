import type { BoxTemplateDefinition } from './kraftBoxTemplate';

/**
 * Watermark-free Telescoping Lift-Lid Box template.
 * Matches Screen_Recording_2026-12-10_004052.mp4:
 * - Lower stationary box base (Bottom Base + 4 vertical walls kept at -90 deg).
 * - Upper removable telescoping lid (managed in vertical mode by TelescopingLidController)
 *   that moves purely vertically upward to reveal the interior and downward to close.
 */
export const telescopingLiftBoxTemplate: BoxTemplateDefinition = {
  id: 'box-telescoping-lift',
  name: 'Telescoping Lift-Lid Box',
  description:
    'Two-piece rectangular white cardboard box with a stationary base and an overlapping upper telescoping lid that lifts vertically open.',
  rootNode: {
    id: 'lift-bottom',
    name: 'Bottom Base',
    type: 'panel',
    extent: 1.8,
    crossExtent: 2.6,
    rotation: [90, 0, 0],
    foldedAngle: 0,
    unfoldedAngle: 0,
    color: '#ffffff',
    attachments: {
      left: {
        id: 'lift-left',
        name: 'Left Wall',
        type: 'panel',
        extent: 0.9,
        foldedAngle: -90,
        unfoldedAngle: -90,
        animStart: 0.0,
        animEnd: 1.0,
        color: '#ffffff',
        attachments: {},
      },
      right: {
        id: 'lift-right',
        name: 'Right Wall',
        type: 'panel',
        extent: 0.9,
        foldedAngle: -90,
        unfoldedAngle: -90,
        animStart: 0.0,
        animEnd: 1.0,
        color: '#ffffff',
        attachments: {},
      },
      bottom: {
        id: 'lift-front',
        name: 'Front Wall',
        type: 'panel',
        extent: 0.9,
        foldedAngle: -90,
        unfoldedAngle: -90,
        animStart: 0.0,
        animEnd: 1.0,
        color: '#ffffff',
        attachments: {},
      },
      top: {
        id: 'lift-back',
        name: 'Back Wall',
        type: 'panel',
        extent: 0.9,
        foldedAngle: -90,
        unfoldedAngle: -90,
        animStart: 0.0,
        animEnd: 1.0,
        color: '#ffffff',
        attachments: {},
      },
    },
  },
};
