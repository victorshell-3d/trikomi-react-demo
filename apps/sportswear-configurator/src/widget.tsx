import { defineReactiveElement, watch } from '@trikomi/core/ui';
import App from './App.tsx';
import { sportswearUiStore } from './store';
import styles from './index.css?inline';

const shadowStyles = `
:host {
  display: block;
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #f8fafc;
}
#root {
  width: 100%;
  height: 100%;
  position: relative;
}
${styles.replace(/:root\b/g, ':host').replace(/\bhtml,\s*body\b/g, ':host').replace(/\bbody\b/g, '#root')}
`;

defineReactiveElement(
  { tagName: 'trikomi-sportswear', styles: shadowStyles, requireStore: false },
  (_store, host) => {
    watch(
      () => sportswearUiStore.cartPayload,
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
