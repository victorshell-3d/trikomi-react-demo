import React from 'react';
import ReactDOM from 'react-dom/client';
import '../packages/ui-kit/src/styles/index.css';
import { VictorShellMainLandingPage } from '../packages/ui-kit/src/components/landing/VictorShellMainLandingPage';

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <VictorShellMainLandingPage />
  </React.StrictMode>
);
