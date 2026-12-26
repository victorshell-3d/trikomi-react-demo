import { defineReactiveElement, watch } from '@trikomi/core/ui';
import App from './App.tsx';
import { viewerStore, viewerUiStore } from './store';
import styles from './index.css?inline';

// Scope viewer root styles cleanly inside Shadow DOM
const shadowStyles = `
:host {
  display: block;
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #03050c;
}
#root {
  width: 100%;
  height: 100%;
  position: relative;
}
${styles.replace(/:root\b/g, ':host').replace(/\bhtml,\s*body\b/g, ':host').replace(/\bbody\b/g, '#root')}
`;

defineReactiveElement(
  { tagName: 'trikomi-viewer', styles: shadowStyles, requireStore: false },
  (_store, host) => {
    const modelAttr = host.getAttribute('model');
    if (modelAttr) {
      viewerStore.options.model = modelAttr;
    }

    // Emit configuration changes across Shadow DOM for Shopify / WooCommerce forms
    watch(
      () => ({
        presetId: viewerUiStore.activePresetId,
        presetLabel: viewerUiStore.activePreset.label,
        modelUrl: viewerUiStore.activePreset.url,
        activeModelName: viewerStore.activeModelName,
      }),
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
