import { createState } from '@trikomi/core/ui';
import { computeManufacturingEstimate, boxConfigStore as configStore } from '@trikomi/core/box';
import { getViewerPlugins } from '../hooks/useViewerPlugins';

export function ManufacturingEstimatorOverlay() {
  const state = createState({
    quantity: 500,
  });

  const getEstimate = () => {
    const { boxPlugin } = getViewerPlugins();
    const hasSpecialFinish = configStore.designElements.some(
      (el) => el.finish && el.finish !== 'standard'
    );
    return computeManufacturingEstimate({
      flattenedLayout: configStore.flattenedLayout,
      layoutBounds: configStore.layoutBounds,
      assemblies: configStore.assemblies,
      boardThickness: boxPlugin?.boardThickness ?? 0.015,
      quantity: state.quantity,
      hasSpecialFinish,
    });
  };

  return (
    <div
      className="manufacturing-estimator-overlay"
      style={{
        position: 'absolute',
        bottom: '76px',
        right: '16px',
        width: '280px',
        background: 'rgba(15, 17, 36, 0.84)',
        backdropFilter: 'blur(22px)',
        WebkitBackdropFilter: 'blur(22px)',
        border: '1px solid rgba(255, 255, 255, 0.09)',
        borderRadius: '18px',
        padding: '15px 16px',
        boxShadow: '0 20px 50px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.08)',
        zIndex: 5,
        color: '#e2e8f0',
        pointerEvents: 'auto',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          fontSize: '12px',
          fontWeight: 600,
          color: '#f8fafc',
          marginBottom: '8px',
        }}
      >
        <svg
          viewBox="0 0 24 24"
          width="14"
          height="14"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
          <line x1="8" y1="21" x2="16" y2="21" />
          <line x1="12" y1="17" x2="12" y2="21" />
        </svg>
        Manufacturing & Cost Estimator
      </div>

      <div style={{ marginBottom: '8px' }}>
        <div style={{ fontSize: '10px', color: '#94a3b8', marginBottom: '4px' }}>
          Run Quantity
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px' }}>
          {[100, 500, 1000, 5000].map((q) => (
            <button
              className="camera-btn"
              onClick={() => { state.quantity = q; }}
              style={() => ({
                fontSize: '11px',
                padding: '4px',
                background: state.quantity === q ? 'rgba(129, 140, 248, 0.18)' : 'rgba(15, 23, 42, 0.45)',
                borderColor: state.quantity === q ? '#818cf8' : 'rgba(255,255,255,0.1)',
                color: state.quantity === q ? '#c7d2fe' : '#cbd5e1',
              })}
            >
              {q.toLocaleString()}
            </button>
          ))}
        </div>
      </div>

      {() => {
        const est = getEstimate();
        return (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', fontSize: '11px', color: '#cbd5e1' }}>
            <div style={{ background: 'rgba(15, 23, 42, 0.5)', padding: '6px 8px', borderRadius: '6px' }}>
              <div style={{ color: '#94a3b8', fontSize: '10px' }}>Blank Size</div>
              <div>{est.blankWidthCm.toFixed(1)} × {est.blankHeightCm.toFixed(1)} cm</div>
            </div>
            <div style={{ background: 'rgba(15, 23, 42, 0.5)', padding: '6px 8px', borderRadius: '6px' }}>
              <div style={{ color: '#94a3b8', fontSize: '10px' }}>Net / Sheet Area</div>
              <div>{est.netPanelAreaCm2.toFixed(0)} / {est.boundingAreaCm2.toFixed(0)} cm²</div>
            </div>
            <div style={{ background: 'rgba(15, 23, 42, 0.5)', padding: '6px 8px', borderRadius: '6px' }}>
              <div style={{ color: '#94a3b8', fontSize: '10px' }}>B1 Sheet Nesting</div>
              <div>{est.unitsPerSheet} / sheet ({est.sheetUtilizationPct.toFixed(0)}%)</div>
            </div>
            <div style={{ background: 'rgba(15, 23, 42, 0.5)', padding: '6px 8px', borderRadius: '6px' }}>
              <div style={{ color: '#94a3b8', fontSize: '10px' }}>{est.stockLabel}</div>
              <div style={{ color: '#34d399', fontWeight: 600 }}>
                ${est.unitCostUsd.toFixed(2)}/ea · ${est.totalCostUsd.toFixed(0)}
              </div>
            </div>
          </div>
        );
      }}
    </div>
  );
}
