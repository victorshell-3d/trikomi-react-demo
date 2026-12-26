/* eslint-disable */
import { createState, watch } from '@trikomi/core/ui';
import { getImageObjectURL } from '@trikomi/core/tour';

export function useLocalImage(getTourId, getRelativePath) {
  const state = createState({ objectUrl: null });
  const readTourId = typeof getTourId === 'function' ? getTourId : () => getTourId;
  const readPath = typeof getRelativePath === 'function' ? getRelativePath : () => getRelativePath;

  watch(
    () => [readTourId(), readPath()],
    ([tourId, relativePath]) => {
      if (!relativePath) {
        state.objectUrl = null;
        return;
      }
      if (relativePath.startsWith('blob:') || relativePath.startsWith('data:') || relativePath.startsWith('http')) {
        state.objectUrl = relativePath;
        return;
      }

      let url = null;
      let alive = true;

      if (window.__STANDALONE__) {
        const parts = relativePath.split('/');
        const fileName = parts[parts.length - 1];
        url = `./images/${fileName}`;
        state.objectUrl = url;
      } else {
        getImageObjectURL(tourId, relativePath)
          .then((resolvedUrl) => {
            if (alive && resolvedUrl) {
              url = resolvedUrl;
              state.objectUrl = url;
            }
          })
          .catch((err) => {
            console.warn('Failed to load local image', relativePath, err);
          });
      }

      return () => {
        alive = false;
        if (url && url.startsWith('blob:')) {
          URL.revokeObjectURL(url);
        }
      };
    },
    { immediate: true }
  );

  return () => state.objectUrl;
}
