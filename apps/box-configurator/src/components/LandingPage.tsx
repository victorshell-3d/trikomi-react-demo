import { observer } from 'mobx-react-lite';
import { boxConfigStore as configStore } from '@trikomi/core/box';
import { uiStore } from '../store/uiStore';

export const LandingPage = observer(() => {
  if (!uiStore.landingPageOpen) return null;

  return (
    <div className="landing-page">
      <div className="landing-header">
        <div className="landing-logo-badge">
          <img
            src={`${import.meta.env.BASE_URL}logos/box.png`}
            style={{ height: '30px', width: 'auto', objectFit: 'contain' }}
            alt="Trikomi Studio"
          />
        </div>
        <div className="landing-eyebrow">
          <span
            style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              background: '#22d3ee',
              boxShadow: '0 0 8px #22d3ee',
            }}
          />
          Trikomi Packaging Studio · {configStore.boxTemplates.length} Presets
        </div>
        <h1>Select Your Box Template</h1>
        <p>
          Choose a pre-engineered structural dieline to customize in real-time 2D &amp; 3D,
          or start from a blank custom setup.
        </p>
      </div>
      <div className="landing-grid">
        {configStore.boxTemplates.map((tpl, idx) => {
          let category = tpl.category || 'TUCK END';
          let svgIcon = (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
              <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
              <line x1="12" y1="22.08" x2="12" y2="12" />
            </svg>
          );

          if (tpl.id === 'box-open-tray') {
            category = 'OPEN TRAY';
            svgIcon = (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 12L2 12M22 12L18 20H6L2 12M22 12V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v6" />
              </svg>
            );
          } else if (tpl.id === 'box-mailer') {
            category = 'MAILER BOX';
            svgIcon = (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 8V20a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8" />
                <path d="M21 8l-9 6-9-6" />
                <path d="M2 8V4a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4" />
              </svg>
            );
          } else if (tpl.id === 'box-custom') {
            category = 'CUSTOM SETUP';
            svgIcon = (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
              </svg>
            );
          }

          return (
            <div
              key={tpl.id}
              className="landing-card"
              onClick={() => {
                configStore.loadBoxTemplate(tpl.id);
                uiStore.setLandingPageOpen(false);
                const url = new URL(window.location.href);
                url.searchParams.set('template', tpl.id);
                window.history.replaceState(null, '', url.toString());
              }}
            >
              <div className="landing-card-preview">
                <span className="landing-card-index">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <img
                  src={`${import.meta.env.BASE_URL}thumbnails/${tpl.id}.webp`}
                  alt={tpl.name}
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                    const fallback = e.currentTarget.nextElementSibling as HTMLElement | null;
                    if (fallback) fallback.style.display = 'block';
                  }}
                />
                <span style={{ display: 'none' }}>{svgIcon}</span>
              </div>
              <div className="landing-card-content">
                <div className="landing-card-category">{category}</div>
                <div className="landing-card-title">{tpl.name}</div>
                <div className="landing-card-desc">{tpl.description}</div>
              </div>
              <button className="primary-btn landing-card-btn">
                Select Design
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
});
