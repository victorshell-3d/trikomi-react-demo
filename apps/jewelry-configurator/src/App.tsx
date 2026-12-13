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
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'absolute',
          inset: 0,
          zIndex: 100,
          background: 'radial-gradient(circle at center, rgba(24, 18, 36, 0.86) 0%, rgba(8, 6, 14, 0.94) 100%)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          color: '#f3e5ab'
        }}>
          <img src={`${import.meta.env.BASE_URL}svgs/spinner.svg`} width={54} alt="Loading..." style={{ marginBottom: '16px', filter: 'sepia(1) saturate(2.5) hue-rotate(8deg) brightness(1.05)' }} />
          <div style={{
            fontFamily: "'Cormorant Garamond', Georgia, serif",
            letterSpacing: '4px',
            fontSize: '1.05rem',
            fontWeight: 600,
            textTransform: 'uppercase',
            color: '#f3e5ab'
          }}>
            Preparing Piece...
          </div>
        </div>
      )}

      <FloatingActions />
      {/* Material Color Controls */}
      <MaterialControls />
    </>
  );
});

export default App;
