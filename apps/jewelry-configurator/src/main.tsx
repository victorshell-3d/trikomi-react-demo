import { createRoot, render } from '@trikomi/core/ui';
import './index.css';
import App from './App.tsx';

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(() => {
    render(rootEl, App());
  });
}
