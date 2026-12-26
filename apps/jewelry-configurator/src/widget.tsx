import { defineReactiveElement, watch } from '@trikomi/core/ui';
import App from './App.tsx';
import { jewelryStore } from './store';
import { CATALOG } from './catalog';
import styles from './index.css?inline';

const shadowStyles = `
:host {
  display: block;
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #08070d;
}
#root {
  width: 100%;
  height: 100%;
  position: relative;
}
${styles.replace(/:root\b/g, ':host').replace(/\bhtml,\s*body\b/g, ':host').replace(/\bbody\b/g, '#root')}
`;

defineReactiveElement(
  { tagName: 'trikomi-jewelry', styles: shadowStyles, requireStore: false },
  (_store, host) => {
    const piece = host.getAttribute('piece');
    if (piece) {
      const idx = CATALOG.findIndex((p) => p.id === piece);
      if (idx >= 0) jewelryStore.selectSpecimen(idx);
    }

    watch(
      () => jewelryStore.cartPayload,
      (config) => {
        host.dispatchEvent(
          new CustomEvent('trikomi:change', {
            detail: config,
            bubbles: true,
            composed: true,
          })
        );
      },
      { immediate: true }
    );

    return (
      <div id="root">
        <App />
      </div>
    );
  }
);
