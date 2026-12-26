import { createState } from '@trikomi/core/ui';
import { useLocalImage } from '../../hooks/useLocalImage';
import ImageSelectDialog from '../ImageSelectDialog';

const TourSettingsModal = (props) => {
  const readIsOpen = () => (typeof props.isOpen === 'function' ? props.isOpen() : Boolean(props.isOpen));
  const readTourData = () => (typeof props.tourData === 'function' ? props.tourData() : props.tourData);

  const state = createState({
    activeTab: 'general',
    galleryOpen: false,
    galleryTarget: null,
  });

  const getSettings = () =>
    readTourData()?.settings || {
      auto_rotate: false,
      auto_rotate_speed: 1.0,
      global_audio_url: null,
      nadir_patch_url: null,
      nadir_patch_scale: 1.0,
      welcome_screen: { enabled: false, html: '' },
    };

  const getGlobalAudioLocalUrl = useLocalImage(() => props.tourId, () => getSettings()?.global_audio_url);
  const getNadirPatchLocalUrl = useLocalImage(() => props.tourId, () => getSettings()?.nadir_patch_url);

  const handleChange = (key, value) => {
    props.onUpdateSettings({ ...getSettings(), [key]: value });
  };

  const handleWelcomeChange = (key, value) => {
    const settings = getSettings();
    props.onUpdateSettings({
      ...settings,
      welcome_screen: { ...settings.welcome_screen, [key]: value },
    });
  };

  return (
    <>
      {() => {
        if (!readIsOpen() || !readTourData()) return null;
        const settings = getSettings();

        return (
          <div className="modal-overlay">
            <div className="modal-box modal-md">
              <div className="modal-head">
                <span className="modal-head-title">⚙️ Tour Settings</span>
                <button className="modal-close-btn" onClick={props.onClose}>×</button>
              </div>

              <div className="modal-body">
                <div className="tab-bar">
                  <button className={() => `tab-btn ${state.activeTab === 'general' ? 'active' : ''}`} onClick={() => { state.activeTab = 'general'; }}>General</button>
                  <button className={() => `tab-btn ${state.activeTab === 'welcome' ? 'active' : ''}`} onClick={() => { state.activeTab = 'welcome'; }}>Welcome Screen</button>
                  <button className={() => `tab-btn ${state.activeTab === 'branding' ? 'active' : ''}`} onClick={() => { state.activeTab = 'branding'; }}>Audio &amp; Branding</button>
                </div>

                {() => state.activeTab === 'general' && (
                  <div className="section" style={{ gap: '16px' }}>
                    <div className="settings-row">
                      <div>
                        <div style={{ color: 'var(--color-text-primary)' }}>Auto-Rotation</div>
                        <div style={{ fontSize: '0.7rem' }}>Rotate scene when idle</div>
                      </div>
                      <div className={`toggle-switch ${settings.auto_rotate ? 'active' : ''}`} onClick={() => handleChange('auto_rotate', !settings.auto_rotate)} />
                    </div>
                    {settings.auto_rotate && (
                      <div>
                        <label className="label">{`Rotation Speed (${settings.auto_rotate_speed}x)`}</label>
                        <input
                          type="range"
                          min="-5"
                          max="5"
                          step="0.5"
                          value={settings.auto_rotate_speed}
                          onInput={(e) => handleChange('auto_rotate_speed', parseFloat(e.currentTarget.value))}
                          className="w-full"
                        />
                      </div>
                    )}
                  </div>
                )}

                {() => state.activeTab === 'welcome' && (
                  <div className="section" style={{ gap: '16px' }}>
                    <div className="settings-row">
                      <div>
                        <div style={{ color: 'var(--color-text-primary)' }}>Enable Welcome Screen</div>
                        <div style={{ fontSize: '0.7rem' }}>Show an intro overlay before starting</div>
                      </div>
                      <div className={`toggle-switch ${settings.welcome_screen?.enabled ? 'active' : ''}`} onClick={() => handleWelcomeChange('enabled', !settings.welcome_screen?.enabled)} />
                    </div>

                    {settings.welcome_screen?.enabled && (
                      <div>
                        <label className="label">Custom HTML Content</label>
                        <textarea
                          value={settings.welcome_screen.html || ''}
                          onInput={(e) => handleWelcomeChange('html', e.currentTarget.value)}
                          className="input-field"
                          placeholder="<div>Welcome to our tour!</div>"
                          style={{ minHeight: '150px', fontFamily: 'monospace' }}
                        />
                        <div style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)', marginTop: '4px' }}>
                          Enter standard HTML here. This will be centered over the tour before it starts.
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {() => state.activeTab === 'branding' && (
                  <div className="section" style={{ gap: '16px' }}>
                    <div>
                      <label className="label">Global Background Audio (mp3)</label>
                      {settings.global_audio_url && (
                        <div style={{ marginBottom: '12px' }}>
                          {() => {
                            const url = getGlobalAudioLocalUrl();
                            return url ? (
                              <audio src={url} controls style={{ width: '100%', height: '32px' }} />
                            ) : (
                              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Loading audio preview...</div>
                            );
                          }}
                        </div>
                      )}
                      <button type="button" onClick={() => { state.galleryTarget = 'global_audio_url'; state.galleryOpen = true; }} className="btn btn-secondary btn-sm w-full">
                        Select / Upload Audio
                      </button>
                      {settings.global_audio_url && (
                        <button onClick={() => handleChange('global_audio_url', null)} className="btn btn-danger btn-sm" style={{ marginTop: '8px' }}>Remove Audio</button>
                      )}
                    </div>

                    <hr className="divider" />

                    <div>
                      <label className="label">Nadir Patch (Tripod Cover)</label>
                      {settings.nadir_patch_url && (
                        <div style={{ marginBottom: '12px' }}>
                          {() => {
                            const url = getNadirPatchLocalUrl();
                            return url ? (
                              <div style={{ width: '100px', height: '100px', borderRadius: 'var(--radius-sm)', overflow: 'hidden', border: '1px solid var(--color-panel-border)', background: 'rgba(255,255,255,0.05)' }}>
                                <img src={url} alt="Nadir Patch" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                              </div>
                            ) : (
                              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Loading image preview...</div>
                            );
                          }}
                        </div>
                      )}
                      <button type="button" onClick={() => { state.galleryTarget = 'nadir_patch_url'; state.galleryOpen = true; }} className="btn btn-secondary btn-sm w-full">
                        Select / Upload Patch
                      </button>

                      {settings.nadir_patch_url && (
                        <div style={{ marginTop: '12px' }}>
                          <label className="label">{`Patch Scale (${settings.nadir_patch_scale || 1.0}x)`}</label>
                          <input
                            type="range"
                            min="0.1"
                            max="3"
                            step="0.1"
                            value={settings.nadir_patch_scale || 1.0}
                            onInput={(e) => handleChange('nadir_patch_scale', parseFloat(e.currentTarget.value))}
                            className="w-full"
                          />
                          <button onClick={() => handleChange('nadir_patch_url', null)} className="btn btn-danger btn-sm" style={{ marginTop: '8px' }}>Remove Patch</button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <ImageSelectDialog
              isOpen={() => state.galleryOpen}
              onClose={() => { state.galleryOpen = false; }}
              tourId={props.tourId}
              onImageSelect={(image) => {
                if (state.galleryTarget) handleChange(state.galleryTarget, image.url);
                state.galleryOpen = false;
              }}
            />
          </div>
        );
      }}
    </>
  );
};

export default TourSettingsModal;
