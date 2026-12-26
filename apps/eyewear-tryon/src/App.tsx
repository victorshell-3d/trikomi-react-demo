import { For, onMount, Show } from '@trikomi/core/ui';
import { BuilderWorkspace } from './components/BuilderWorkspace';
import { CartDrawer } from './components/CartDrawer';
import { CategoryRail } from './components/CategoryRail';
import { CustomizePanel } from './components/CustomizePanel';
import { ExplorePanel } from './components/ExplorePanel';
import { FooterBar } from './components/FooterBar';
import { TopNav } from './components/TopNav';
import { TryOnStage, type TrackingBackend } from './components/TryOnStage';
import { COLLECTION_GROUPS, eyewearTryOnStore } from './store';
import './styles/trikomi.css';

export interface AppProps {
  trackingBackend?: TrackingBackend;
}

export const App = ({ trackingBackend = 'mediapipe' }: AppProps) => {
  onMount(() => eyewearTryOnStore.startPersistence());

  return (
    <div class="trikomi-app">
      <div class="trikomi-backdrop" aria-hidden="true">
        <div class="trikomi-backdrop__glow trikomi-backdrop__glow--top" />
        <div class="trikomi-backdrop__glow trikomi-backdrop__glow--bottom" />
        <div class="trikomi-backdrop__glow trikomi-backdrop__glow--center" />
        <svg
          class="trikomi-backdrop__ribbons"
          viewBox="0 0 1440 810"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="silverArc1" x1="650" y1="0" x2="1200" y2="600" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#f2f5ff" stop-opacity="0.85" />
              <stop offset="28%" stop-color="#9ca3c9" stop-opacity="0.45" />
              <stop offset="65%" stop-color="#2c2b4a" stop-opacity="0.2" />
              <stop offset="100%" stop-color="#06060b" stop-opacity="0" />
            </linearGradient>
            <linearGradient id="silverArc2" x1="0" y1="680" x2="620" y2="520" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#e4e9fa" stop-opacity="0.7" />
              <stop offset="40%" stop-color="#7c82a8" stop-opacity="0.35" />
              <stop offset="85%" stop-color="#1b1c30" stop-opacity="0.1" />
              <stop offset="100%" stop-color="#06060b" stop-opacity="0" />
            </linearGradient>
            <linearGradient id="bottomRim" x1="900" y1="810" x2="1440" y2="660" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#8b7aff" stop-opacity="0.35" />
              <stop offset="50%" stop-color="#dce2f7" stop-opacity="0.55" />
              <stop offset="100%" stop-color="#161728" stop-opacity="0" />
            </linearGradient>
            <filter id="softBlur" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="16" />
            </filter>
          </defs>
          <path d="M 1180 -80 C 960 60, 920 340, 1080 560 C 1180 700, 1340 760, 1520 740" stroke="url(#silverArc1)" stroke-width="115" stroke-linecap="round" filter="url(#softBlur)" />
          <path d="M 1155 -60 C 955 75, 920 335, 1070 545" stroke="rgba(255,255,255,0.42)" stroke-width="2.5" />
          <path d="M -80 760 C 120 620, 380 570, 590 730 C 660 785, 720 820, 760 850" stroke="url(#silverArc2)" stroke-width="130" stroke-linecap="round" filter="url(#softBlur)" />
          <path d="M -40 725 C 165 615, 395 620, 560 820" stroke="rgba(235,240,255,0.35)" stroke-width="2" />
          <path d="M 920 830 C 1120 700, 1310 645, 1490 695" stroke="url(#bottomRim)" stroke-width="2.5" />
          <path d="M 960 845 C 1140 730, 1320 680, 1480 725" stroke="rgba(124,92,255,0.22)" stroke-width="24" filter="url(#softBlur)" />
        </svg>
      </div>

      <TopNav />

      <Show
        when={() => eyewearTryOnStore.activeNav === 'Builder'}
        fallback={() => (
          <div class="trikomi-workspace">
            <Show when={() => eyewearTryOnStore.activeNav === 'Collections'}>
              <div class="trikomi-collections-bar" role="tablist" aria-label="Curated Collections">
                <For each={() => COLLECTION_GROUPS} key={(g) => g.id}>
                  {(grp) => (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={() => String(eyewearTryOnStore.activeCollection === grp.id)}
                      class={() => `trikomi-pill ${eyewearTryOnStore.activeCollection === grp.id ? 'trikomi-pill--active' : ''}`}
                      onClick={() => eyewearTryOnStore.setActiveCollection(grp.id)}
                    >
                      {grp.label}
                    </button>
                  )}
                </For>
              </div>
            </Show>

            <CategoryRail />
            <ExplorePanel />
            <TryOnStage
              trackingBackend={trackingBackend}
              onSnapshotCaptured={(msg) => eyewearTryOnStore.showToast(msg)}
            />
            <CustomizePanel />
          </div>
        )}
      >
        <BuilderWorkspace trackingBackend={trackingBackend} />
      </Show>

      <FooterBar />
      <CartDrawer />

      <Show when={() => Boolean(eyewearTryOnStore.toastMessage)}>
        <div class="trikomi-toast" role="status" aria-live="polite">
          {() => eyewearTryOnStore.toastMessage}
        </div>
      </Show>
    </div>
  );
};

export default App;
