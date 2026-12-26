import { createState, onMount, onCleanup } from '@trikomi/core/ui';
import { ShapeEditorModal } from './components/ShapeEditorModal';
import { Playground } from './components/Playground';
import { LandingPage } from './components/LandingPage';
import { Sidebar } from './components/Sidebar';
import { MainContent } from './components/MainContent';
import { boxConfigStore as configStore, BoxTemplatesData } from '@trikomi/core/box';
import templatesData from './data/templates.json';
import { uiStore } from './store/uiStore';
import './index.css';

configStore.setTemplates(templatesData as BoxTemplatesData);

/** Options passed in by the widget host (e.g. a CMS embed or iframe parent). */
export interface WidgetOptions {
  /** URL to a remote JSON config file to load on mount. */
  config?: string;
}

export function App({ widgetOptions }: { widgetOptions?: WidgetOptions }) {
  const state = createState({
    currentRoute: window.location.hash || '#/',
  });

  onMount(() => {
    const handleHashChange = () => {
      state.currentRoute = window.location.hash || '#/';
    };
    window.addEventListener('hashchange', handleHashChange);
    onCleanup(() => window.removeEventListener('hashchange', handleHashChange));

    // Restore template from URL query param on refresh
    const params = new URLSearchParams(window.location.search);
    const templateParam = params.get('template');
    if (templateParam) {
      configStore.loadBoxTemplate(templateParam);
      uiStore.setLandingPageOpen(false);
    }

    // Check for data-config provided by widget
    if (widgetOptions?.config) {
      configStore.fetchRemoteConfig(widgetOptions.config, () => uiStore.setLandingPageOpen(false));
    }
  });

  return (
    <>
      {() => {
        if (state.currentRoute === '#/playground') {
          return <Playground onBack={() => { window.location.hash = '#/'; }} />;
        }
        if (uiStore.landingPageOpen) {
          return <LandingPage />;
        }
        return (
          <div className="app-container">
            <Sidebar />
            <MainContent />
            {() => (configStore.editingTemplateId ? <ShapeEditorModal /> : null)}
          </div>
        );
      }}
    </>
  );
}
