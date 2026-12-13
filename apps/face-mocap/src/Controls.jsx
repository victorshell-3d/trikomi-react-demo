import { observer } from "mobx-react-lite";
import { useViewerPlugins } from "./hooks/useViewerPlugins";

const Controls = observer(() => {
    const { faceMocapPlugin } = useViewerPlugins();

    const handleRecordToggle = () => {
        if (!faceMocapPlugin) return;
        if (faceMocapPlugin.isRecording) {
            faceMocapPlugin.isRecording = false;
            faceMocapPlugin.downloadCSV('BlendshapeData.csv');
        } else {
            faceMocapPlugin.isRecording = true;
        }
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', alignItems: 'flex-start' }}>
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
                className={`premium-btn ${faceMocapPlugin?.isRecording ? 'danger' : 'accent'}`}
                style={{ width: '100%' }}
                onClick={handleRecordToggle} 
                disabled={!faceMocapPlugin?.isTracking}
            >
                {faceMocapPlugin?.isRecording ? 'Stop Recording' : 'Record'}
            </button>
        </div>
    );
});

export default Controls;