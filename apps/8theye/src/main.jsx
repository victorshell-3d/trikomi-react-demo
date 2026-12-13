import React from 'react';
import ReactDOM from 'react-dom/client';
import { ViewerStore, ViewerStoreContext } from '@trikomi/core';
import App from './App';

const viewerStore = new ViewerStore();

ReactDOM.createRoot(document.getElementById('root')).render(
  <ViewerStoreContext.Provider value={viewerStore}>
    <App />
  </ViewerStoreContext.Provider>
);
