/* eslint-disable */
import { createRoot, render } from '@trikomi/core/ui';
import VirtualTour from '../components/VirtualTour';
import '../index.css';

window.__STANDALONE__ = true;

const container = document.getElementById('app');
const spinner = document.getElementById('spinner');
if (spinner) spinner.style.display = 'none';

if (container) {
  createRoot(() => {
    render(container, <VirtualTour />);
  });
}
