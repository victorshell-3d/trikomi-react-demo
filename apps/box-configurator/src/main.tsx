import { createRoot, render } from '@trikomi/core/ui';
import { App } from './App';
import './index.css';

const root = document.getElementById('root');
if (root) {
  createRoot(() => {
    render(root, <App />);
  });
}
