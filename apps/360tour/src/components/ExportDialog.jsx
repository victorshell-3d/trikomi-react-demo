import { createState, watch } from '@trikomi/core/ui';
import { exportApi } from '../api/exportApi';

const ExportDialog = (props) => {
  const readIsOpen = () => (typeof props.isOpen === 'function' ? props.isOpen() : Boolean(props.isOpen));
  const readTourId = () => (typeof props.tourId === 'function' ? props.tourId() : props.tourId);
  const readTourTitle = () => (typeof props.tourTitle === 'function' ? props.tourTitle() : props.tourTitle);

  const state = createState({
    isExporting: false,
    progress: 0,
    statusText: '',
    error: '',
  });

  watch(readIsOpen, (open) => {
    if (open) {
      state.isExporting = false;
      state.progress = 0;
      state.statusText = '';
      state.error = '';
    }
  });

  const handleExport = async () => {
    try {
      state.isExporting = true;
      state.error = '';
      const conf = window.trikomi_config || {};
      const actualToken = conf.fallbackJwt || conf.apiKey || '';
      await exportApi.exportTourAsZip(readTourId(), actualToken, (status, percent) => {
        state.statusText = status;
        state.progress = percent;
      });
      setTimeout(() => { props.onClose(); }, 1500);
    } catch (err) {
      state.error = 'Export failed: ' + (err.message || 'Unknown error');
      state.isExporting = false;
    }
  };

  return (
    <>
      {() => {
        if (!readIsOpen()) return null;
        return (
          <div className="modal-overlay">
            <div className="modal-box modal-md">
              <div className="modal-head">
                <span className="modal-head-title">Export Tour</span>
                {() => !state.isExporting && <button className="modal-close-btn" onClick={props.onClose}>×</button>}
              </div>

              <div className="modal-body">
                <div style={{ marginBottom: '16px' }}>
                  <label className="label">Tour Name</label>
                  <div className="input-field" style={{ opacity: 0.7 }}>
                    {() => readTourTitle() || `Tour #${readTourId()}`}
                  </div>
                </div>

                <p style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', marginBottom: '20px' }}>
                  The standalone viewer will be exported with the auto-auth testing token automatically injected.
                </p>

                {() => state.error && <div className="error-bar">{() => state.error}</div>}

                {() => state.isExporting && (
                  <div style={{ marginBottom: '16px' }}>
                    <div className="flex items-center justify-between" style={{ marginBottom: '4px' }}>
                      <span style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>{() => state.statusText}</span>
                      <span style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>{() => `${Math.round(state.progress)}%`}</span>
                    </div>
                    <div style={{ width: '100%', height: '6px', background: 'rgba(255,255,255,0.05)', borderRadius: 'var(--radius-sm)', overflow: 'hidden' }}>
                      <div style={() => ({
                        width: `${state.progress}%`,
                        height: '100%',
                        background: 'linear-gradient(90deg, var(--color-accent) 0%, #a5b4fc 100%)',
                        borderRadius: 'var(--radius-sm)',
                        transition: 'width 0.3s ease-out',
                      })} />
                    </div>
                  </div>
                )}
              </div>

              <div className="modal-foot">
                <button onClick={props.onClose} disabled={() => state.isExporting} className="btn btn-secondary">Cancel</button>
                <button onClick={() => void handleExport()} disabled={() => state.isExporting} className="btn btn-primary">
                  {() => (state.isExporting ? 'Exporting…' : 'Export Tour')}
                </button>
              </div>
            </div>
          </div>
        );
      }}
    </>
  );
};

export default ExportDialog;
