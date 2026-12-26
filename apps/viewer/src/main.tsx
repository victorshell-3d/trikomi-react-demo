/// <reference types="vite/client" />
import { createRoot, render } from '@trikomi/core/ui';
import './index.css';
import App from './App.tsx';

const root = document.getElementById('root');
if (root) {
  createRoot(() => {
    render(root, <App />);
  });
}
