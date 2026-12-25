import { createRoot } from 'react-dom/client';
import { ViewerStore, ViewerStoreContext } from '@trikomi/core';
import { App } from '../../eyewear-tryon/src/App';

const viewerStore = new ViewerStore();

createRoot(document.getElementById('root')!).render(
  <ViewerStoreContext.Provider value={viewerStore}>
    <App trackingBackend="8thwall" />
  </ViewerStoreContext.Provider>
);
