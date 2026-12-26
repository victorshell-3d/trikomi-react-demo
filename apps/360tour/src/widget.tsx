import { defineReactiveElement, watch } from '@trikomi/core/ui';
import App from './App.jsx';
import virtualTourStore from './store/VirtualTourStore';
import appStyles from './App.css?inline';
import indexStyles from './index.css?inline';

const shadowStyles = `
:host {
  display: block;
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #0d1117;
}
#root {
  width: 100%;
  height: 100%;
  position: relative;
}
${indexStyles.replace(/:root\b/g, ':host').replace(/\bhtml,\s*body\b/g, ':host').replace(/\bbody\b/g, '#root')}
${appStyles.replace(/:root\b/g, ':host').replace(/\bhtml,\s*body\b/g, ':host').replace(/\bbody\b/g, '#root')}
`;

defineReactiveElement(
  { tagName: 'trikomi-tour', styles: shadowStyles, requireStore: false },
  (_store, host) => {
    const configAttr = host.getAttribute('config');

    watch(
      () => ({
        tourId: virtualTourStore.tourData?.id ?? null,
        tourTitle: virtualTourStore.tourData?.title ?? null,
        sceneId: virtualTourStore.currentSceneId ?? null,
        sceneName: virtualTourStore.currentScene?.name ?? null,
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
