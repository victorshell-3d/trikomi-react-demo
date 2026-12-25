import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { ViewerStore, ViewerStoreContext } from '@trikomi/core'
import './index.css'
import App from './App.jsx'

const viewerStore = new ViewerStore()

createRoot(document.getElementById('root')).render(
  <ViewerStoreContext.Provider value={viewerStore}>
    <HashRouter>
      <App />
    </HashRouter>
  </ViewerStoreContext.Provider>
)
