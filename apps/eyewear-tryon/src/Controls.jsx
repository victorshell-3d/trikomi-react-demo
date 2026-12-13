import { observer } from "mobx-react-lite";
import store, { keyFrames } from "./Store";
import { recordBlendshapesToCSV } from "./Recorder";
import { useViewerPlugins } from "./hooks/useViewerPlugins";

const Controls = observer(() => {
    const { faceMocapPlugin } = useViewerPlugins();

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', alignItems: 'flex-start' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.9rem' }}>
                <input 
                    type="checkbox" 
                    className="premium-checkbox"
                    checked={store.showOccluderWireframe} 
                    onChange={e => store.showOccluderWireframe = e.target.checked} 
                />
                Show Occluder Wireframe
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.9rem' }}>
                <input 
                    type="checkbox" 
                    className="premium-checkbox"
                    checked={store.showDummyGlasses} 
                    onChange={e => store.showDummyGlasses = e.target.checked} 
                />
                Show Dummy Glasses
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.9rem' }}>
                <input 
                    type="checkbox" 
                    className="premium-checkbox"
                    checked={faceMocapPlugin?.debugGrid ?? false} 
                    onChange={e => {
                        if (faceMocapPlugin) {
                            faceMocapPlugin.debugGrid = e.target.checked;
                        }
                    }} 
                />
                Show Grid
            </label>
            <button 
                className={`premium-btn ${store.recording ? 'danger' : 'accent'}`}
                style={{ width: '100%' }}
                onClick={recordBlendshapesToCSV} 
                disabled={!faceMocapPlugin?.isTracking}
            >
                {store.recording ? 'Stop Recording' : 'Record'}
            </button>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                {keyFrames.length ? 'decoded frames: ' + keyFrames.length : ''}
            </div>
        </div>
    );
});

export default Controls;