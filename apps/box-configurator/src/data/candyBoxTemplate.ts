import type { BoxTemplateDefinition } from './kraftBoxTemplate';

/**
 * Candy Bonbon Twist-End Box template matching Screen_Recording_2026-12-10_153059.mp4.
 * - Assembled (0): 4-sided rectangular body with pinched triangular neck folds and flared end tails.
 * - Unfolded (1): Complete flat rectangular dieline with 4 diamond-shaped neck cutouts.
 * - Rendered by CandyBoxController in ThreeCanvas.tsx using brown kraft cardboard.
 */
export const candyBoxTemplate: BoxTemplateDefinition = {
  id: 'box-candy-bonbon',
  name: 'Candy Bonbon Box',
  description:
    'Brown kraft cardboard candy/bonbon gift box with pinched triangular neck folds and flared ends that unfolds into a flat rectangular dieline.',
  rootNode: {
    id: 'candy-body',
    name: 'Central Body',
    type: 'panel',
    extent: 0.72,
    crossExtent: 1.6,
    rotation: [0, 0, 0],
    foldedAngle: 0,
    unfoldedAngle: 0,
    color: '#ffffff',
    attachments: {
      left: {
        id: 'candy-end-len',
        name: 'End Tail Length',
        type: 'panel',
        extent: 0.45,
        foldedAngle: 0,
        unfoldedAngle: 0,
        color: '#ffffff',
        attachments: {},
      },
    },
  },
};
