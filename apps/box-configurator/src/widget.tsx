import { defineReactiveElement, watch } from '@trikomi/core/ui';
import { boxConfigStore as configStore } from '@trikomi/core/box';
import { App } from './App';
import { uiStore } from './store/uiStore';
import styles from './index.css?inline';

const shadowStyles = `
:host {
  display: block;
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #0a0b0d;
}
#root {
  width: 100%;
  height: 100%;
  position: relative;
}
${styles.replace(/:root\b/g, ':host').replace(/\bhtml,\s*body\b/g, ':host').replace(/\bbody\b/g, '#root')}
`;

defineReactiveElement(
  { tagName: 'trikomi-box', styles: shadowStyles, requireStore: false },
  (_store, host) => {
    const templateAttr = host.getAttribute('template');
    const configAttr = host.getAttribute('config');

    if (templateAttr) {
      configStore.loadBoxTemplate(templateAttr);
      uiStore.setLandingPageOpen(false);
    }

    watch(
      () => ({
        templateId: configStore.activeBoxTemplateId,
        width: configStore.boxWidth,
        height: configStore.boxHeight,
        depth: configStore.boxDepth,
        unit: configStore.activeUnit,
        unfoldProgress: configStore.unfoldProgress,
        pattern: configStore.activePattern,
        color: configStore.rootNode.color,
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
        <App widgetOptions={configAttr ? { config: configAttr } : undefined} />
      </div>
    );
  }
);
