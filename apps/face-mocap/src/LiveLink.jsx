/* eslint-disable */
import { observer } from "mobx-react-lite";
import { useViewerPlugins } from "./hooks/useViewerPlugins";

const LiveLink = observer(() => {
    const { faceMocapPlugin } = useViewerPlugins();
    const serverAddress = (faceMocapPlugin?.liveLinkUrl ?? 'ws://127.0.0.1:5000').replace(/^ws:\/\//, '');
    const connected = faceMocapPlugin?.enableLiveLink ?? false;

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', width: '100%' }}>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}> ws:// </span> 
                <input 
                    type="text"
                    className="premium-input"
                    style={{ flex: 1 }} 
                    value={serverAddress} 
                    onChange={e => {
                        if (faceMocapPlugin) {
                            faceMocapPlugin.liveLinkUrl = 'ws://' + e.target.value;
                        }
                    }}
                />
            </div>
            <button 
                className={`premium-btn ${connected ? 'danger' : 'accent'}`}
                style={{ width: '100%' }}
                onClick={() => {
                    if (faceMocapPlugin) {
                        faceMocapPlugin.enableLiveLink = !faceMocapPlugin.enableLiveLink;
                    }
                }}
            >
                {connected ? 'Disconnect LiveLink' : 'Connect LiveLink'}
            </button>
        </div>
    );
})

export default LiveLink;