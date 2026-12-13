import { observer } from 'mobx-react-lite';
import { ThreeCanvas } from './components/ThreeCanvas';
import { MaterialControls } from './components/MaterialControls';
import { FloatingActions } from './components/FloatingActions';
import { useViewerPlugins } from './hooks/useViewerPlugins';

const App = observer(() => {
  const { gltfPlugin, diamondPlugin } = useViewerPlugins();
  const isModelLoading = Boolean(gltfPlugin?.isLoading || diamondPlugin?.isProcessing);

  return (
    <>
      {/* 3D Canvas Viewport */}
      <ThreeCanvas />

      {/* Loading Overlay */}
      {isModelLoading && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', position: 'absolute', inset: 0, zIndex: 100, background: 'rgba(10, 12, 28, 0.8)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', color: '#00f2fe' }}>
          <img src={`${import.meta.env.BASE_URL}svgs/spinner.svg`} width={60} alt="Loading..." style={{ marginBottom: '15px' }} />
          <div style={{ letterSpacing: '2px', fontSize: '0.9rem', fontWeight: 600 }}>LOADING MODEL...</div>
        </div>
      )}

      <FloatingActions />
      {/* Material Color Controls */}
      <MaterialControls />
    </>
  );
});

export default App;
