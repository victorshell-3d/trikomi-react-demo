import { createState, onMount } from '@trikomi/core/ui';
import { router, navigate } from './router';
import VirtualTour from './components/VirtualTour';
import PanoramaEditor2D from './components/PanoramaEditor2D';
import Dashboard from './components/Dashboard';
import TourEditor from './components/TourEditor';
import virtualTourStore from './store/VirtualTourStore';
import './App.css';

function App({ widgetOptions }) {
  const state = createState({
    configLoaded: !widgetOptions?.config,
  });

  onMount(() => {
    if (widgetOptions?.config) {
      fetch(widgetOptions.config)
        .then((res) => res.json())
        .then((data) => {
          virtualTourStore.setTourData(data);
          state.configLoaded = true;
        })
        .catch((err) => {
          console.error('[TourApp] Failed to load config:', err);
          state.configLoaded = true;
        });
    }
  });

  return (
    <>
      {() => {
        if (!state.configLoaded) return null;
        if (widgetOptions?.config) {
          return (
            <div style={{ width: '100%', height: '100%' }}>
              <VirtualTour customConfigMode={true} />
            </div>
          );
        }

        const path = router.pathname;
        if (path === '/dashboard') {
          navigate('/', { replace: true });
          return <Dashboard />;
        }
        const editorMatch = router.match('/editor/:tourId');
        if (editorMatch) {
          return (
            <div style={{ width: '100%', minHeight: '100vh' }}>
              <TourEditor tourId={editorMatch.tourId} />
            </div>
          );
        }
        const tourMatch = router.match('/tour/:tourId');
        if (tourMatch) {
          return (
            <div style={{ width: '100%', minHeight: '100vh' }}>
              <VirtualTour tourId={tourMatch.tourId} />
            </div>
          );
        }
        if (path === '/editor2d') {
          return (
            <div style={{ width: '100%', minHeight: '100vh' }}>
              <PanoramaEditor2D />
            </div>
          );
        }
        return (
          <div style={{ width: '100%', minHeight: '100vh' }}>
            <Dashboard />
          </div>
        );
      }}
    </>
  );
}

export default App;
