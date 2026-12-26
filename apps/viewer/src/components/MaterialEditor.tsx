import * as THREE from 'three/webgpu';
import { Show } from '@trikomi/core/ui';
import { ThreeViewer, TrikomiMeshNode } from '@trikomi/core';
import { viewerStore } from '../store';

export const MaterialEditor = () => {
  let fileInput: HTMLInputElement | null = null;

  const getSelected = () => {
    const viewer = viewerStore.viewer as ThreeViewer | null;
    return viewer?.runtimeRoot?.selectedNode ?? null;
  };

  const getMeshNode = () => {
    const node = getSelected();
    return node instanceof TrikomiMeshNode ? node : null;
  };

  const getStandardMaterial = () => {
    const node = getSelected();
    const raw = node?.nativeObject;
    if (!(raw instanceof THREE.Mesh)) return null;
    const mat = Array.isArray(raw.material) ? raw.material[0] : raw.material;
    return mat instanceof THREE.MeshStandardMaterial ? mat : null;
  };

  const handleTextureUpload = (e: Event) => {
    if (!(e.target instanceof HTMLInputElement)) return;
    const file = e.target.files?.[0];
    const standardMaterial = getStandardMaterial();
    if (!file || !standardMaterial) return;
    const url = URL.createObjectURL(file);
    const textureLoader = new THREE.TextureLoader();
    textureLoader.load(url, (texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      standardMaterial.map = texture;
      standardMaterial.needsUpdate = true;
      URL.revokeObjectURL(url);
    });
  };

  const clearTexture = () => {
    const standardMaterial = getStandardMaterial();
    if (standardMaterial && standardMaterial.map) {
      standardMaterial.map.dispose();
      standardMaterial.map = null;
      standardMaterial.needsUpdate = true;
    }
    if (fileInput) fileInput.value = '';
  };

  const closeEditor = () => {
    const viewer = viewerStore.viewer as ThreeViewer | null;
    viewer?.runtimeRoot?.selectNode(null);
  };

  const inputStyle = {
    width: '100%',
    background: 'rgba(0,0,0,0.3)',
    border: '1px solid rgba(255,255,255,0.1)',
    color: '#fff',
    padding: '4px 8px',
    borderRadius: '4px',
    fontSize: '0.75rem',
    outline: 'none',
    minWidth: '0',
  };

  const labelStyle = { fontSize: '0.75rem', color: '#9ca3af', width: '24px', flexShrink: '0' };
  const rowStyle = { display: 'flex', gap: '4px', alignItems: 'center' };

  return (
    <Show when={() => getSelected() !== null}>
      <div
        style={{
          position: 'absolute',
          top: '24px',
          right: '24px',
          width: '240px',
          maxHeight: 'calc(100% - 48px)',
          overflowY: 'auto',
          backgroundColor: 'rgba(15, 15, 20, 0.85)',
          backdropFilter: 'blur(16px)',
          borderRadius: '12px',
          padding: '16px',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          color: '#f8f9fa',
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
          zIndex: '50',
          fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px', paddingBottom: '12px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
          <div>
            <h3 style={{ margin: '0', fontSize: '0.9rem', fontWeight: '600', color: '#a5b4fc' }}>
              Object Editor
            </h3>
            <p style={{ margin: '2px 0 0 0', fontSize: '0.7rem', color: '#9ca3af', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '160px' }}>
              {() => getSelected()?.nativeObject.name || 'Unnamed Object'}
            </p>
          </div>
          <button
            onClick={closeEditor}
            style={{ background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer', fontSize: '1.2rem', lineHeight: '1', padding: '0 4px' }}
          >
            &times;
          </button>
        </div>

        {/* Transform Section */}
        <div style={{ marginBottom: '16px' }}>
          <span style={{ display: 'block', fontSize: '0.8rem', fontWeight: '600', color: '#e5e7eb', marginBottom: '8px' }}>Transform</span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={rowStyle}>
              <span style={labelStyle}>Pos</span>
              <input type="number" step="0.1" style={inputStyle} value={() => String(getSelected()?.position.x ?? 0)} onInput={(e) => { const n = getSelected(); if (n && e.target instanceof HTMLInputElement) n.position.x = parseFloat(e.target.value) || 0; }} />
              <input type="number" step="0.1" style={inputStyle} value={() => String(getSelected()?.position.y ?? 0)} onInput={(e) => { const n = getSelected(); if (n && e.target instanceof HTMLInputElement) n.position.y = parseFloat(e.target.value) || 0; }} />
              <input type="number" step="0.1" style={inputStyle} value={() => String(getSelected()?.position.z ?? 0)} onInput={(e) => { const n = getSelected(); if (n && e.target instanceof HTMLInputElement) n.position.z = parseFloat(e.target.value) || 0; }} />
            </div>

            <div style={rowStyle}>
              <span style={labelStyle}>Rot</span>
              <input type="number" step="1" style={inputStyle} value={() => String(Math.round(((getSelected()?.rotation.x ?? 0) * 180) / Math.PI))} onInput={(e) => { const n = getSelected(); if (n && e.target instanceof HTMLInputElement) n.rotation.x = ((parseFloat(e.target.value) || 0) * Math.PI) / 180; }} />
              <input type="number" step="1" style={inputStyle} value={() => String(Math.round(((getSelected()?.rotation.y ?? 0) * 180) / Math.PI))} onInput={(e) => { const n = getSelected(); if (n && e.target instanceof HTMLInputElement) n.rotation.y = ((parseFloat(e.target.value) || 0) * Math.PI) / 180; }} />
              <input type="number" step="1" style={inputStyle} value={() => String(Math.round(((getSelected()?.rotation.z ?? 0) * 180) / Math.PI))} onInput={(e) => { const n = getSelected(); if (n && e.target instanceof HTMLInputElement) n.rotation.z = ((parseFloat(e.target.value) || 0) * Math.PI) / 180; }} />
            </div>

            <div style={rowStyle}>
              <span style={labelStyle}>Scl</span>
              <input type="number" step="0.1" style={inputStyle} value={() => String(getSelected()?.scale.x ?? 1)} onInput={(e) => { const n = getSelected(); if (n && e.target instanceof HTMLInputElement) n.scale.x = parseFloat(e.target.value) || 0; }} />
              <input type="number" step="0.1" style={inputStyle} value={() => String(getSelected()?.scale.y ?? 1)} onInput={(e) => { const n = getSelected(); if (n && e.target instanceof HTMLInputElement) n.scale.y = parseFloat(e.target.value) || 0; }} />
              <input type="number" step="0.1" style={inputStyle} value={() => String(getSelected()?.scale.z ?? 1)} onInput={(e) => { const n = getSelected(); if (n && e.target instanceof HTMLInputElement) n.scale.z = parseFloat(e.target.value) || 0; }} />
            </div>
          </div>
        </div>

        <Show when={() => getStandardMaterial() !== null}>
          <>
            <div style={{ height: '1px', background: 'rgba(255,255,255,0.1)', margin: '16px 0' }} />

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: '600', color: '#e5e7eb' }}>Base Color</span>
              <input
                type="color"
                value={() => getMeshNode()?.material.color ?? '#ffffff'}
                onInput={(e) => {
                  const m = getMeshNode();
                  if (m && e.target instanceof HTMLInputElement) m.material.color = e.target.value;
                }}
                style={{ width: '32px', height: '24px', border: 'none', borderRadius: '4px', cursor: 'pointer', backgroundColor: 'transparent', padding: '0' }}
              />
            </div>

            <div style={{ marginBottom: '16px' }}>
              <span style={{ display: 'block', fontSize: '0.8rem', fontWeight: '600', color: '#e5e7eb', marginBottom: '8px' }}>
                Albedo Texture
              </span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <input
                  type="file"
                  accept="image/*"
                  ref={(el) => { fileInput = el; }}
                  onChange={handleTextureUpload}
                  style={{ display: 'block', width: '100%', fontSize: '0.7rem', color: '#9ca3af', cursor: 'pointer' }}
                />
                <Show when={() => Boolean(getStandardMaterial()?.map)}>
                  <button
                    onClick={clearTexture}
                    style={{
                      background: 'rgba(239, 68, 68, 0.2)',
                      color: '#fca5a5',
                      border: '1px solid rgba(239, 68, 68, 0.3)',
                      padding: '4px 8px',
                      borderRadius: '4px',
                      fontSize: '0.7rem',
                      fontWeight: '600',
                      cursor: 'pointer',
                    }}
                  >
                    Clear Texture
                  </button>
                </Show>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <span style={{ fontSize: '0.75rem', color: '#e5e7eb' }}>Metalness</span>
                  <span style={{ fontSize: '0.75rem', color: '#9ca3af' }}>{() => (getMeshNode()?.material.metalness ?? 0).toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={() => String(getMeshNode()?.material.metalness ?? 0)}
                  onInput={(e) => {
                    const m = getMeshNode();
                    if (m && e.target instanceof HTMLInputElement) m.material.metalness = parseFloat(e.target.value);
                  }}
                  style={{ width: '100%', accentColor: '#818cf8', cursor: 'pointer', height: '4px' }}
                />
              </div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <span style={{ fontSize: '0.75rem', color: '#e5e7eb' }}>Roughness</span>
                  <span style={{ fontSize: '0.75rem', color: '#9ca3af' }}>{() => (getMeshNode()?.material.roughness ?? 0.5).toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={() => String(getMeshNode()?.material.roughness ?? 0.5)}
                  onInput={(e) => {
                    const m = getMeshNode();
                    if (m && e.target instanceof HTMLInputElement) m.material.roughness = parseFloat(e.target.value);
                  }}
                  style={{ width: '100%', accentColor: '#818cf8', cursor: 'pointer', height: '4px' }}
                />
              </div>
            </div>
          </>
        </Show>
      </div>
    </Show>
  );
};

export default MaterialEditor;
