import React from 'react'
import ReactDOM from 'react-dom/client'
import { ViewerStore, ViewerStoreContext } from '@trikomi/core'
import { App } from './App'
import './index.css'

const store = new ViewerStore();

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <ViewerStoreContext.Provider value={store}>
      <App />
    </ViewerStoreContext.Provider>
  </React.StrictMode>,
)
