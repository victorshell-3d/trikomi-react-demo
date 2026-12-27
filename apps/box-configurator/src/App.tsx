import React, { useState, useEffect } from 'react';
import { observer } from 'mobx-react-lite';
import { ShapeEditorModal } from './components/ShapeEditorModal';
import { Playground } from './components/Playground';
import { LandingPage } from './components/LandingPage';
import { Sidebar } from './components/Sidebar';
import { MainContent } from './components/MainContent';
import { boxConfigStore as configStore, BoxTemplatesData } from '@trikomi/core/box';
import templatesData from './data/templates.json';
import { uiStore } from './store/uiStore';
import './index.css';

const rawTemplates = templatesData as BoxTemplatesData;
const resolvedTemplates: BoxTemplatesData = {
  ...rawTemplates,
  boxTemplates: rawTemplates.boxTemplates?.map((tpl) => ({
    ...tpl,
    designElements: tpl.designElements?.map((el) =>
      typeof el.src === 'string' && el.src.startsWith('/')
        ? { ...el, src: `${import.meta.env.BASE_URL}${el.src.slice(1)}` }
        : el
    ),
  })),
};
configStore.setTemplates(resolvedTemplates);

/** Options passed in by the widget host (e.g. a CMS embed or iframe parent). */
export interface WidgetOptions {
  /** URL to a remote JSON config file to load on mount. */
  config?: string;
}

export const App = observer(({ widgetOptions }: { widgetOptions?: WidgetOptions }) => {
  const [currentRoute, setCurrentRoute] = useState(window.location.hash || '#/');

  useEffect(() => {
    const handleHashChange = () => {
      setCurrentRoute(window.location.hash || '#/');
    };
    window.addEventListener('hashchange', handleHashChange);
    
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

    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  if (currentRoute === '#/playground') {
    return <Playground onBack={() => { window.location.hash = '#/'; }} />;
  }

  if (uiStore.landingPageOpen) {
    return <LandingPage />;
  }

  return (
    <div className="app-container">
      <Sidebar />
      <MainContent />
      {configStore.editingTemplateId && <ShapeEditorModal />}
    </div>
  );
});
