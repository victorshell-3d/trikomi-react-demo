import type { BoxTemplateDefinition } from './kraftBoxTemplate';

/**
 * Watermark-free Center-Split Wing Box template.
 * Matches Screen_Recording_2026-12-10_011209.mp4:
 * - Stationary inner rectangular base tray (Bottom Base + 4 walls at -90 deg).
 * - Left and right outer wings (managed by SplitWingController in ThreeCanvas.tsx)
 *   pivoting outward around the bottom-left and bottom-right edges.
 */
export const splitWingBoxTemplate: BoxTemplateDefinition = {
  id: 'box-split-wing',
  name: 'Center-Split Wing Box',
  description:
    'Rectangular white cardboard display box with a stationary inner tray and split left/right lid-and-wall wings that pivot outward.',
  rootNode: {
    id: 'split-bottom',
    name: 'Inner Base',
    type: 'panel',
    extent: 1.8,
    crossExtent: 2.6,
    rotation: [90, 0, 0],
    foldedAngle: 0,
    unfoldedAngle: 0,
    color: '#ffffff',
    attachments: {
      left: {
        id: 'split-left',
        name: 'Inner Left Wall',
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
        id: 'split-right',
        name: 'Inner Right Wall',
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
        id: 'split-front',
        name: 'Inner Front Wall',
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
        id: 'split-back',
        name: 'Inner Back Wall',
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
