import React from 'react';
import { observer } from 'mobx-react-lite';
import { GARMENT_SIZES, useConfigStore } from '../store/ConfiguratorStore';
import { getPatternById, getWearById } from '../catalog/garmentCatalog';
import { BOTTOM_STYLE_OPTIONS, FABRIC_OPTIONS } from '../catalog/garmentPresets';
import { useViewerPlugins } from '../hooks/useViewerPlugins';
import './OrderFormModal.css';

declare global {
  interface Window {
    kendo?: {
      drawing?: {
        drawDOM: (
          selector: string,
          options: { scale: number; height: string; width: string }
        ) => Promise<Record<string, unknown> | string | number | boolean>;
        pdf: {
          toBlob: (
            group: Record<string, unknown> | string | number | boolean,
            callback: (blob: Blob) => void
          ) => void;
        };
      };
    };
  }
}

export const OrderFormModal: React.FC = observer(() => {
  const configStore = useConfigStore();
  const { sportswearPlugin } = useViewerPlugins();
  if (!configStore.showOrderForm) return null;

  const parts = sportswearPlugin?.parts ?? [];
  const logos = sportswearPlugin?.logos ?? [];
  const texts = sportswearPlugin?.texts ?? [];
  const fabricLabel =
    FABRIC_OPTIONS.find((f) => f.id === configStore.fabricMode)?.label ??
    configStore.fabricMode;
  const currentWear = getWearById(configStore.selectedWearId);
  const currentPattern = getPatternById(currentWear, configStore.selectedPatternId);
  const garmentLabel =
    configStore.garmentCategory === 'bottom'
      ? (BOTTOM_STYLE_OPTIONS.find((b) => b.id === configStore.bottomStyle)?.label ?? 'Shorts')
      : currentWear.name;

  const generateAndDownloadPDF = () => {
    if (window.kendo && window.kendo.drawing) {
      const sheet = document.getElementById('TechPackExport');
      sheet?.classList.add('exporting-pdf');
      const cleanup = () => sheet?.classList.remove('exporting-pdf');
      window.kendo.drawing
        .drawDOM("#TechPackExport", {
          scale: 1,
          height: "297mm",
          width: "210mm",
        })
        .then(
          (group: Record<string, unknown> | string | number | boolean) => {
            window.kendo.drawing.pdf.toBlob(group, (blob: Blob) => {
              const url = window.URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = 'Sinalli_Tech_Pack.pdf';
              a.click();
              cleanup();
            });
          },
          cleanup
        );
    } else {
      console.error("Kendo not loaded. Make sure kendo.all.min.js is in index.html");
    }
  };

  return (
    <div className="order-form-overlay">
      <div className="order-form-modal">
        <div className="order-form-header">
          <div>
            <h2>Tech Pack / Order Form</h2>
            <p className="subtitle">Sportswear Configurator Details</p>
          </div>
          <div className="header-actions">
            <button className="btn-print" onClick={generateAndDownloadPDF}>Download PDF</button>
            <button className="btn-close" onClick={() => configStore.setShowOrderForm(false)}>✕</button>
          </div>
        </div>

        <div className="order-form-content">
          <div id="TechPackExport" className="tech-pack-a4">
            
            {/* Header */}
            <div className="tp-header">
              <div className="tp-brand">
                <div className="tp-logo-placeholder">Trikomi</div>
                <h1>TECH PACK / ORDER FORM</h1>
              </div>
              <div className="tp-meta">
                <div className="tp-meta-item">
                  <span className="tp-meta-label">Date Generated</span>
                  <span className="tp-meta-value">{new Date().toLocaleDateString()}</span>
                </div>
                <div className="tp-meta-item">
                  <span className="tp-meta-label">Garment &amp; Pattern</span>
                  <span className="tp-meta-value">{garmentLabel} — {currentPattern.name}</span>
                </div>
              </div>
            </div>

            {/* Renders */}
            <div className="tp-section">
              <h3 className="tp-section-title">3D Visualizations</h3>
              <div className="tp-renders-grid">
                {configStore.orderScreenshots.map((src, i) => (
                  <div key={i} className="tp-render-item">
                    <img src={src} alt={`View ${i}`} />
                    <span className="tp-render-label">{['FRONT', 'BACK', 'LEFT', 'RIGHT'][i]}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Specifications & Colors */}
            <div className="tp-row">
              <div className="tp-section" style={{ flex: 1 }}>
                <h3 className="tp-section-title">Material Spec</h3>
                <div className="tp-box">
                  <span className="tp-label">Fabric Type:</span>
                  <span className="tp-value">{fabricLabel}</span>
                </div>
              </div>

              <div className="tp-section" style={{ flex: 2 }}>
                <h3 className="tp-section-title">Color Breakdown</h3>
                <div className="tp-colors-grid">
                  {parts.map(part => (
                    <div key={part.id} className="tp-color-item">
                      <div className="tp-color-swatch" style={{ background: part.color }}></div>
                      <div className="tp-color-info">
                        <span className="tp-color-name">{part.name.toUpperCase()}</span>
                        <span className="tp-color-hex">{part.color}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Graphics */}
            <div className="tp-section">
              <h3 className="tp-section-title">Graphics & Typography</h3>
              <div className="tp-assets-list">
                {logos.length === 0 && texts.length === 0 && (
                  <p className="tp-empty">No graphics or text applied to this garment.</p>
                )}
                {logos.map(logo => (
                  <div key={logo.id} className="tp-asset-item">
                    <div className="tp-asset-thumb">
                      <img src={logo.src} alt="logo" />
                    </div>
                    <div className="tp-asset-details">
                      <strong>CUSTOM LOGO</strong>
                      <span>W: {Math.round(logo.width)}px &nbsp;|&nbsp; H: {Math.round(logo.height)}px &nbsp;|&nbsp; Rot: {Math.round(logo.rotation || 0)}°</span>
                    </div>
                  </div>
                ))}
                {texts.map(text => (
                  <div key={text.id} className="tp-asset-item">
                    <div className="tp-asset-thumb tp-text-thumb">
                      <span style={{ fontFamily: text.fontFamily, color: text.textColor || '#ffffff' }}>T</span>
                    </div>
                    <div className="tp-asset-details">
                      <strong>"{text.text}"</strong>
                      <span>Font: {text.fontFamily} &nbsp;|&nbsp; Color: {text.textColor || '#ffffff'} &nbsp;|&nbsp; Size: {Math.round(text.height)}px</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Team Roster & Size Breakdown */}
            <div className="tp-section">
              <h3 className="tp-section-title">
                Sizes &amp; Team Roster ({configStore.roster.length} pcs)
              </h3>
              <div className="tp-size-summary">
                {GARMENT_SIZES.map((sz) => (
                  <div key={sz} className="tp-size-chip">
                    <span className="tp-size-label">{sz}</span>
                    <span className="tp-size-val">{configStore.sizeBreakdown[sz]}</span>
                  </div>
                ))}
              </div>
              {configStore.roster.length > 0 && (
                <table className="tp-roster-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Player Name</th>
                      <th>Number</th>
                      <th>Size</th>
                    </tr>
                  </thead>
                  <tbody>
                    {configStore.roster.map((entry, idx) => (
                      <tr key={entry.id}>
                        <td>{idx + 1}</td>
                        <td>{entry.name}</td>
                        <td>#{entry.number}</td>
                        <td>{entry.size}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

          </div>
        </div>
      </div>
    </div>
  );
});
