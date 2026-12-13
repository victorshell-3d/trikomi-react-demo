import React, { useRef } from 'react';
import { observer } from 'mobx-react-lite';
import { useViewerPlugins } from '../hooks/useViewerPlugins';

export const FloatingActions: React.FC = observer(() => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { gltfPlugin, exportPlugin } = useViewerPlugins();

  const handleExport = () => {
    if (exportPlugin) {
      exportPlugin.exportGLTF();
    } else {
      alert("Export plugin not found.");
    }
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const url = URL.createObjectURL(file);
    if (gltfPlugin) {
      gltfPlugin.loadModel(url, file.name);
    }

    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div style={{
      position: 'absolute',
      top: '20px',
      right: '20px',
      display: 'flex',
      gap: '8px',
      zIndex: 20
    }}>
      <input
        type="file"
        accept=".glb,.gltf"
        ref={fileInputRef}
        style={{ display: 'none' }}
        onChange={handleImport}
      />
      <button
        onClick={() => fileInputRef.current?.click()}
        style={{
          background: 'rgba(14, 11, 22, 0.78)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          border: '1px solid rgba(212, 175, 55, 0.28)',
          color: '#f5efe6',
          padding: '9px 18px',
          borderRadius: '10px',
          cursor: 'pointer',
          fontFamily: "'Plus Jakarta Sans', sans-serif",
          fontWeight: 600,
          fontSize: '0.78rem',
          letterSpacing: '0.8px',
          textTransform: 'uppercase',
          transition: 'all 0.25s ease',
          boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)'
        }}
        onMouseOver={e => {
          e.currentTarget.style.background = 'rgba(212, 175, 55, 0.14)';
          e.currentTarget.style.borderColor = 'rgba(243, 229, 171, 0.55)';
        }}
        onMouseOut={e => {
          e.currentTarget.style.background = 'rgba(14, 11, 22, 0.78)';
          e.currentTarget.style.borderColor = 'rgba(212, 175, 55, 0.28)';
        }}
      >
        Import GLB
      </button>
      <button
        onClick={handleExport}
        style={{
          background: 'linear-gradient(135deg, #f3e5ab 0%, #d4af37 55%, #b8860b 100%)',
          border: '1px solid rgba(255, 244, 204, 0.45)',
          color: '#140f1d',
          padding: '9px 20px',
          borderRadius: '10px',
          cursor: 'pointer',
          fontFamily: "'Plus Jakarta Sans', sans-serif",
          fontWeight: 700,
          fontSize: '0.78rem',
          letterSpacing: '0.8px',
          textTransform: 'uppercase',
          transition: 'all 0.25s ease',
          boxShadow: '0 8px 24px rgba(212, 175, 55, 0.28)'
        }}
        onMouseOver={e => {
          e.currentTarget.style.filter = 'brightness(1.08)';
          e.currentTarget.style.transform = 'translateY(-1px)';
        }}
        onMouseOut={e => {
          e.currentTarget.style.filter = 'brightness(1)';
          e.currentTarget.style.transform = 'translateY(0)';
        }}
      >
        Export
      </button>
    </div>
  );
});
