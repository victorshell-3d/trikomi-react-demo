import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three/webgpu';
import { observer } from 'mobx-react-lite';
import { EnvironmentPlugin, useViewerStore } from '@trikomi/core';

export interface EnvMapOption {
  id: string;
  label: string;
  url: string;
}

export const ENV_MAP_OPTIONS: EnvMapOption[] = [
  { id: 'default', label: 'Classic Studio', url: `${import.meta.env.BASE_URL}environments/default-env.jpg` },
  { id: 'studio', label: 'Studio Neon', url: `${import.meta.env.BASE_URL}environments/studio-env.jpg` },
  { id: 'box-stage', label: 'Packaging Stage', url: `${import.meta.env.BASE_URL}environments/78070459-878f-4cc4-971a-d4887e0b60c6.webp` },
  { id: 'showroom', label: 'Showroom Warm', url: `${import.meta.env.BASE_URL}environments/4ddc1287-1a10-4faf-aaef-a8543ab4a030.webp` },
  { id: 'gallery', label: 'Gallery Soft', url: `${import.meta.env.BASE_URL}environments/1c44ef3f-b9c3-49f6-a1ab-f77584056d1c.webp` },
  { id: 'atelier', label: 'Atelier Dark', url: `${import.meta.env.BASE_URL}environments/88c6b6e9-ef90-4a86-bc48-53c6f1af6282.webp` },
  { id: 'loft', label: 'Modern Loft', url: `${import.meta.env.BASE_URL}environments/b3563c52-0260-4e85-a5bc-615b2bfa0974.webp` },
];

export const EnvMapMenu: React.FC = observer(() => {
  const viewerStore = useViewerStore();
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState<string>(ENV_MAP_OPTIONS[0].id);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const cacheRef = useRef<Map<string, THREE.Texture>>(new Map());
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    const cache = cacheRef.current;
    return () => {
      cache.forEach((tex) => tex.dispose());
      cache.clear();
    };
  }, []);

  const handleSelect = (opt: EnvMapOption) => {
    const viewer = viewerStore.viewer;
    const envPlugin = viewer?.getPlugin(EnvironmentPlugin);
    if (!viewer || !envPlugin) return;

    const cached = cacheRef.current.get(opt.id);
    if (cached) {
      setActiveId(opt.id);
      envPlugin.changeMap(cached, envPlugin.showEnvironment, envPlugin.useEnvAsBackground);
      setOpen(false);
      return;
    }

    setLoadingId(opt.id);
    const loader = new THREE.TextureLoader();
    loader.load(
      opt.url,
      (tex) => {
        tex.mapping = THREE.EquirectangularReflectionMapping;
        tex.colorSpace = THREE.SRGBColorSpace;
        cacheRef.current.set(opt.id, tex);
        if (viewer.renderer.initialized) {
          viewer.renderer.initTexture(tex);
        }
        setActiveId(opt.id);
        setLoadingId(null);
        envPlugin.changeMap(tex, envPlugin.showEnvironment, envPlugin.useEnvAsBackground);
        setOpen(false);
      },
      undefined,
      (err) => {
        console.error(`Failed to load environment map ${opt.url}:`, err);
        setLoadingId(null);
      },
    );
  };

  const activeLabel = ENV_MAP_OPTIONS.find((e) => e.id === activeId)?.label ?? 'Classic Studio';

  return (
    <div className="env-menu" ref={rootRef}>
      <button
        type="button"
        className={`env-menu-trigger${open ? ' open' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Switch Environment Map"
        title="Switch Environment Map"
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
          <path d="M2 12h20" />
        </svg>
        <span className="env-menu-trigger-label">{activeLabel}</span>
        <svg className="env-menu-chevron" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && (
        <div className="env-menu-popover" role="menu" aria-label="Environment Maps">
          <div className="env-menu-header">Environment Maps</div>
          {ENV_MAP_OPTIONS.map((opt) => {
            const isActive = opt.id === activeId;
            const isLoading = opt.id === loadingId;
            return (
              <button
                key={opt.id}
                type="button"
                role="menuitemradio"
                aria-checked={isActive}
                className={`env-menu-item${isActive ? ' active' : ''}`}
                onClick={() => handleSelect(opt)}
              >
                <img src={opt.url} alt="" className="env-menu-thumb" loading="lazy" />
                <span className="env-menu-item-label">{isLoading ? 'Loading...' : opt.label}</span>
                {isActive && <span className="env-menu-dot" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
});

export default EnvMapMenu;
