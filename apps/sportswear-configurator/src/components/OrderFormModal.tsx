import { For, Show } from '@trikomi/core/ui';
import { viewerStore } from '@trikomi/core';
import { SportswearPlugin } from '@trikomi/core/sportswear';
import { configStore, GARMENT_SIZES } from '../store/ConfiguratorStore';
import { getPatternById, getWearById } from '../catalog/garmentCatalog';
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

export const OrderFormModal = () => {
  const getPlugin = () => viewerStore.viewer?.getPlugin(SportswearPlugin) ?? null;

  const generateAndDownloadPDF = () => {
    if (window.kendo && window.kendo.drawing) {
      window.kendo.drawing
        .drawDOM('#TechPackExport', { scale: 1, height: '297mm', width: '210mm' })
        .then((group) => {
          window.kendo?.drawing?.pdf.toBlob(group, (blob: Blob) => {
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'Sinalli_Tech_Pack.pdf';
            a.click();
          });
        });
    } else {
      console.error('Kendo not loaded. Make sure kendo.all.min.js is in index.html');
    }
  };

  return (
    <Show when={() => configStore.showOrderForm}>
      <div class="order-form-overlay">
        <div class="order-form-modal">
          <div class="order-form-header">
            <div>
              <h2>Tech Pack / Order Form</h2>
              <p class="subtitle">Sportswear Configurator Details</p>
            </div>
            <div class="header-actions">
              <button class="btn-print" onClick={generateAndDownloadPDF}>Download PDF</button>
              <button class="btn-close" onClick={() => configStore.setShowOrderForm(false)}>✕</button>
            </div>
          </div>

          <div class="order-form-content">
            <div id="TechPackExport" class="tech-pack-a4">
              <div class="tp-header">
                <div class="tp-brand">
                  <div class="tp-logo-placeholder">Trikomi</div>
                  <h1>TECH PACK / ORDER FORM</h1>
                </div>
                <div class="tp-meta">
                  <div class="tp-meta-item">
                    <span class="tp-meta-label">Date Generated</span>
                    <span class="tp-meta-value">{new Date().toLocaleDateString()}</span>
                  </div>
                  <div class="tp-meta-item">
                    <span class="tp-meta-label">Garment &amp; Pattern</span>
                    <span class="tp-meta-value">
                      {() => {
                        const wear = getWearById(configStore.selectedWearId);
                        const pattern = getPatternById(wear, configStore.selectedPatternId);
                        return `${wear.name} — ${pattern.name}`;
                      }}
                    </span>
                  </div>
                </div>
              </div>

              <div class="tp-section">
                <h3 class="tp-section-title">3D Visualizations</h3>
                <div class="tp-renders-grid">
                  <For each={() => configStore.orderScreenshots} key={(_s, i) => String(i)}>
                    {(src, i) => (
                      <div class="tp-render-item">
                        <img src={() => configStore.orderScreenshots[i] ?? src} alt={`View ${i}`} />
                        <span class="tp-render-label">{['FRONT', 'BACK', 'LEFT', 'RIGHT'][i] ?? ''}</span>
                      </div>
                    )}
                  </For>
                </div>
              </div>

              <div class="tp-row">
                <div class="tp-section" style={{ flex: '1' }}>
                  <h3 class="tp-section-title">Material Spec</h3>
                  <div class="tp-box">
                    <span class="tp-label">Fabric Type:</span>
                    <span class="tp-value">{() => (getPlugin()?.fabricType ?? 'mesh').toUpperCase()}</span>
                  </div>
                </div>

                <div class="tp-section" style={{ flex: '2' }}>
                  <h3 class="tp-section-title">Color Breakdown</h3>
                  <div class="tp-colors-grid">
                    <For each={() => getPlugin()?.parts ?? []} key={(p) => p.id}>
                      {(part) => (
                        <div class="tp-color-item">
                          <div class="tp-color-swatch" style={{ background: () => (getPlugin()?.parts ?? []).find((p) => p.id === part.id)?.color || part.color }} />
                          <div class="tp-color-info">
                            <span class="tp-color-name">{part.name.toUpperCase()}</span>
                            <span class="tp-color-hex">{() => (getPlugin()?.parts ?? []).find((p) => p.id === part.id)?.color || part.color}</span>
                          </div>
                        </div>
                      )}
                    </For>
                  </div>
                </div>
              </div>

              <div class="tp-section">
                <h3 class="tp-section-title">Graphics &amp; Typography</h3>
                <div class="tp-assets-list">
                  <Show when={() => (getPlugin()?.logos.length ?? 0) === 0 && (getPlugin()?.texts.length ?? 0) === 0}>
                    <p class="tp-empty">No graphics or text applied to this garment.</p>
                  </Show>
                  <For each={() => getPlugin()?.logos ?? []} key={(l) => l.id}>
                    {(logo) => (
                      <div class="tp-asset-item">
                        <div class="tp-asset-thumb"><img src={logo.src} alt="logo" /></div>
                        <div class="tp-asset-details">
                          <strong>CUSTOM LOGO</strong>
                          <span>{`W: ${Math.round(logo.width)}px | H: ${Math.round(logo.height)}px | Rot: ${Math.round(logo.rotation || 0)}°`}</span>
                        </div>
                      </div>
                    )}
                  </For>
                  <For each={() => getPlugin()?.texts ?? []} key={(t) => t.id}>
                    {(text) => (
                      <div class="tp-asset-item">
                        <div class="tp-asset-thumb tp-text-thumb">
                          <span style={{ fontFamily: () => (getPlugin()?.texts ?? []).find((t) => t.id === text.id)?.fontFamily || text.fontFamily, color: () => (getPlugin()?.texts ?? []).find((t) => t.id === text.id)?.textColor || text.textColor || '#ffffff' }}>T</span>
                        </div>
                        <div class="tp-asset-details">
                          <strong>{`"${text.text}"`}</strong>
                          <span>{`Font: ${text.fontFamily} | Color: ${text.textColor || '#ffffff'} | Size: ${Math.round(text.height)}px`}</span>
                        </div>
                      </div>
                    )}
                  </For>
                </div>
              </div>

              <div class="tp-section">
                <h3 class="tp-section-title">{() => `Sizes & Team Roster (${configStore.roster.length} pcs)`}</h3>
                <div class="tp-size-summary">
                  <For each={() => GARMENT_SIZES} key={(sz) => sz}>
                    {(sz) => (
                      <div class="tp-size-chip">
                        <span class="tp-size-label">{sz}</span>
                        <span class="tp-size-val">{() => configStore.sizeBreakdown[sz]}</span>
                      </div>
                    )}
                  </For>
                </div>
                <Show when={() => configStore.roster.length > 0}>
                  <table class="tp-roster-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Player Name</th>
                        <th>Number</th>
                        <th>Size</th>
                      </tr>
                    </thead>
                    <tbody>
                      <For each={() => configStore.roster} key={(entry) => entry.id}>
                        {(entry, idx) => (
                          <tr>
                            <td>{idx + 1}</td>
                            <td>{entry.name}</td>
                            <td>{`#${entry.number}`}</td>
                            <td>{entry.size}</td>
                          </tr>
                        )}
                      </For>
                    </tbody>
                  </table>
                </Show>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Show>
  );
};
