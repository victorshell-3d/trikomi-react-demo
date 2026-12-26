import { For, Show } from '@trikomi/core/ui';
import { AnimationPlugin } from '@trikomi/core';
import { viewerStore } from '../store';

export const AnimationTimeline = () => {
  const getAnimPlugin = () => viewerStore.viewer?.getPlugin(AnimationPlugin) ?? null;
  const getActiveAnim = () => {
    const p = getAnimPlugin();
    if (!p || p.activeAnimationIndex < 0) return null;
    return p.animations[p.activeAnimationIndex] ?? null;
  };

  return (
    <Show when={() => {
      const p = getAnimPlugin();
      return Boolean(p && p.animations.length > 0 && viewerStore.showAnimationTimeline);
    }}>
      <div style={{
        position: 'absolute',
        bottom: '83px',
        left: '50%',
        transform: 'translateX(-50%)',
        width: '600px',
        maxWidth: '90%',
        background: 'rgba(15, 15, 20, 0.85)',
        backdropFilter: 'blur(12px)',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        borderRadius: '12px',
        padding: '12px 16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        color: '#fff',
        zIndex: '10',
        boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            <button
              onClick={() => {
                const p = getAnimPlugin();
                if (p) p.isAnimationPlaying = !p.isAnimationPlaying;
              }}
              style={{
                background: 'rgba(255,255,255,0.1)',
                border: 'none',
                color: '#fff',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '32px',
                height: '32px',
                borderRadius: '50%',
              }}
            >
              <Show
                when={() => Boolean(getAnimPlugin()?.isAnimationPlaying)}
                fallback={() => (
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                    <polygon points="5 3 19 12 5 21 5 3" />
                  </svg>
                )}
              >
                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                  <rect x="6" y="4" width="4" height="16" />
                  <rect x="14" y="4" width="4" height="16" />
                </svg>
              </Show>
            </button>

            <button
              onClick={() => {
                const p = getAnimPlugin();
                if (!p) return;
                viewerStore.setIsAnimationPlaying(true);
                p.playAnimationInReverse(viewerStore.activeAnimationIndex, true);
              }}
              title="Play in Reverse"
              style={{
                background: 'rgba(255,255,255,0.1)',
                border: 'none',
                color: '#fff',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '32px',
                height: '32px',
                borderRadius: '50%',
              }}
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polygon points="19 21 5 12 19 3 19 21" />
              </svg>
            </button>

            <button
              onClick={() => {
                const p = getAnimPlugin();
                if (!p) return;
                viewerStore.setIsAnimationPlaying(true);
                p.playAnimation(p.activeAnimationIndex, true);
              }}
              title="Play Forward"
              style={{
                background: 'rgba(255,255,255,0.1)',
                border: 'none',
                color: '#fff',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '32px',
                height: '32px',
                borderRadius: '50%',
              }}
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polygon points="5 3 19 12 5 21 5 3" />
              </svg>
            </button>

            <select
              value={() => String(getAnimPlugin()?.activeAnimationIndex ?? 0)}
              onChange={(e) => {
                if (!(e.target instanceof HTMLSelectElement)) return;
                const idx = Number(e.target.value);
                viewerStore.setActiveAnimationIndex(idx);
                getAnimPlugin()?.playAnimation(idx, true);
              }}
              style={{
                background: 'rgba(0,0,0,0.3)',
                border: '1px solid rgba(255,255,255,0.1)',
                color: '#fff',
                padding: '4px 8px',
                borderRadius: '4px',
                outline: 'none',
                fontFamily: 'inherit',
                fontSize: '13px',
              }}
            >
              <For each={() => getAnimPlugin()?.animations ?? []} key={(a) => a.name}>
                {(anim, i) => <option value={String(i)}>{anim.name}</option>}
              </For>
            </select>
          </div>

          <div style={{ fontSize: '12px', fontFamily: 'monospace', opacity: '0.7' }}>
            {() => {
              const p = getAnimPlugin();
              const active = getActiveAnim();
              return active && p
                ? `${p.animationTime.toFixed(2)}s / ${active.duration.toFixed(2)}s`
                : '0.00s / 0.00s';
            }}
          </div>
        </div>

        <Show when={() => getActiveAnim() !== null}>
          <input
            type="range"
            min="0"
            max={() => String(getActiveAnim()?.duration ?? 1)}
            step="0.01"
            value={() => String(getAnimPlugin()?.animationTime ?? 0)}
            onInput={(e) => {
              if (!(e.target instanceof HTMLInputElement)) return;
              viewerStore.setIsAnimationPlaying(false);
              viewerStore.setAnimationTime(Number(e.target.value));
            }}
            style={{ width: '100%', cursor: 'pointer', accentColor: '#4f8fff' }}
          />
        </Show>
      </div>
    </Show>
  );
};
