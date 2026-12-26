import { createRoot, render } from '@trikomi/core/ui';
import App from './App';

const root = document.getElementById('root');
if (root) {
  createRoot(() => {
    render(root, <App />);
  });
}
