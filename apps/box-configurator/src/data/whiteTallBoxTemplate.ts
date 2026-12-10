import type { BoxTemplateDefinition } from './kraftBoxTemplate';

/**
 * Watermark-free White Tall Cardboard Box template.
 * Two-piece rigid telescoping box:
 * - Base tray (this BoxNode tree): 5-panel '+' cross dieline (Bottom Base + 4 tall walls)
 *   that folds up to form the tall rectangular body and unfolds flat into a 2D cross dieline.
 * - Telescoping Top Lid: 5-sided rigid lid rendered in ThreeCanvas.tsx that lifts and slides
 *   off to the right as the base unfolds, and re-seats on top when closed.
 */
export const whiteTallBoxTemplate: BoxTemplateDefinition = {
  id: 'box-white-tall',
  name: 'White Tall Cardboard Box',
  description:
    'Tall rectangular white cardboard two-piece box with a telescoping top lid and clean 5-panel cross unfolding dieline.',
  rootNode: {
    id: 'white-bottom',
    name: 'Bottom Base',
    type: 'panel',
    extent: 1.8,
    crossExtent: 2.0,
    rotation: [90, 0, 0],
    foldedAngle: 0,
    unfoldedAngle: 0,
    color: '#ffffff',
    attachments: {
      left: {
        id: 'white-left-wall',
        name: 'Left Side Panel',
        type: 'panel',
        extent: 2.2,
        foldedAngle: -90,
        unfoldedAngle: 0,
        animStart: 0.5,
        animEnd: 1.0,
        color: '#ffffff',
        attachments: {},
      },
      right: {
        id: 'white-right-wall',
        name: 'Right Side Panel',
        type: 'panel',
        extent: 2.2,
        foldedAngle: -90,
        unfoldedAngle: 0,
        animStart: 0.5,
        animEnd: 1.0,
        color: '#ffffff',
        attachments: {},
      },
      bottom: {
        id: 'white-front-wall',
        name: 'Front Panel',
        type: 'panel',
        extent: 2.2,
        foldedAngle: -90,
        unfoldedAngle: 0,
        animStart: 0.5,
        animEnd: 1.0,
        color: '#ffffff',
        attachments: {},
      },
      top: {
        id: 'white-back-wall',
        name: 'Back Wall',
        type: 'panel',
        extent: 2.2,
        foldedAngle: -90,
        unfoldedAngle: 0,
        animStart: 0.5,
        animEnd: 1.0,
        color: '#ffffff',
        attachments: {},
      },
    },
  },
};
