import { reaction } from 'mobx';
import { eyewearStore } from '@trikomi/core/eyewear';

export interface EyewearViewportLifecycle {
  dispose: () => void;
}

/**
 * Pure MobX lifecycle bridge for eyewear-builder.
 * Tracks reactive subscriptions so React and Vanilla share identical cleanup semantics.
 */
export function createEyewearViewportLifecycle(
  onParamsChange?: () => void,
): EyewearViewportLifecycle {
  const disposers: Array<() => void> = [];

  if (onParamsChange) {
    disposers.push(
      reaction(
        () => [
          eyewearStore.activeFrameId,
          eyewearStore.frameMaterialId,
          eyewearStore.templeMaterialId,
          eyewearStore.lensMaterialId,
          eyewearStore.frameColor,
          eyewearStore.lensTint,
          eyewearStore.lensOpacity,
          eyewearStore.wireframe,
          eyewearStore.pointsVersion,
        ],
        () => onParamsChange(),
      ),
    );
  }

  return {
    dispose: () => {
      for (const d of disposers) d();
    },
  };
}
