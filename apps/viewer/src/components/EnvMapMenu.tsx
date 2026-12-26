import * as THREE from 'three/webgpu';
import { createState, For, onMount, Show } from '@trikomi/core/ui';
import { EnvironmentPlugin } from '@trikomi/core';
import { viewerStore } from '../store';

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

export const EnvMapMenu = () => {
  const state = createState({
    open: false,
    activeId: ENV_MAP_OPTIONS[0].id,
    loadingId: null as string | null,
    get activeLabel() {
      return ENV_MAP_OPTIONS.find((e) => e.id === state.activeId)?.label ?? 'Classic Studio';
    },
  });

  const cache = new Map<string, THREE.Texture>();
  let rootEl: HTMLDivElement | null = null;

  onMount(() => {
    const onDocClick = (e: MouseEvent) => {
      if (rootEl && e.target instanceof Node && !rootEl.contains(e.target)) {
        state.open = false;
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') state.open = false;
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
      cache.forEach((tex) => tex.dispose());
      cache.clear();
    };
  });

  const handleSelect = (opt: EnvMapOption) => {
    const viewer = viewerStore.viewer;
    const envPlugin = viewer?.getPlugin(EnvironmentPlugin);
    if (!viewer || !envPlugin) return;

    const cached = cache.get(opt.id);
    if (cached) {
      state.activeId = opt.id;
      envPlugin.changeMap(cached, envPlugin.showEnvironment, envPlugin.useEnvAsBackground);
      state.open = false;
      return;
    }

    state.loadingId = opt.id;
    const loader = new THREE.TextureLoader();
    loader.load(
      opt.url,
      (tex) => {
        tex.mapping = THREE.EquirectangularReflectionMapping;
        tex.colorSpace = THREE.SRGBColorSpace;
        cache.set(opt.id, tex);
        if (viewer.renderer.initialized) {
          viewer.renderer.initTexture(tex);
        }
        state.activeId = opt.id;
        state.loadingId = null;
        envPlugin.changeMap(tex, envPlugin.showEnvironment, envPlugin.useEnvAsBackground);
        state.open = false;
      },
      undefined,
      (err) => {
        console.error(`Failed to load environment map ${opt.url}:`, err);
        state.loadingId = null;
      }
    );
  };

  return (
    <div class="env-menu" ref={(el) => { rootEl = el; }}>
      <button
        type="button"
        class={() => `env-menu-trigger${state.open ? ' open' : ''}`}
        onClick={() => { state.open = !state.open; }}
        aria-expanded={() => String(state.open)}
        aria-haspopup="menu"
        aria-label="Switch Environment Map"
        title="Switch Environment Map"
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
          <path d="M2 12h20" />
        </svg>
        <span class="env-menu-trigger-label">{() => state.activeLabel}</span>
        <svg class="env-menu-chevron" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      <Show when={() => state.open}>
        <div class="env-menu-popover" role="menu" aria-label="Environment Maps">
          <div class="env-menu-header">Environment Maps</div>
          <For each={() => ENV_MAP_OPTIONS} key={(opt) => opt.id}>
            {(opt) => (
              <button
                type="button"
                role="menuitemradio"
                aria-checked={() => String(opt.id === state.activeId)}
                class={() => `env-menu-item${opt.id === state.activeId ? ' active' : ''}`}
                onClick={() => handleSelect(opt)}
              >
                <img src={opt.url} alt="" class="env-menu-thumb" loading="lazy" />
                <span class="env-menu-item-label">
                  {() => (opt.id === state.loadingId ? 'Loading...' : opt.label)}
                </span>
                <Show when={() => opt.id === state.activeId}>
                  <span class="env-menu-dot" aria-hidden="true" />
                </Show>
              </button>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
};

export default EnvMapMenu;
