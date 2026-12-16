/* eslint-disable */
import { _StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ViewerStore, ViewerStoreContext } from '@trikomi/core'
import App from './App.jsx'
import './index.css'

const viewerStore = new ViewerStore()

createRoot(document.getElementById('root')).render(
  <ViewerStoreContext.Provider value={viewerStore}>
    <App />
  </ViewerStoreContext.Provider>
)
