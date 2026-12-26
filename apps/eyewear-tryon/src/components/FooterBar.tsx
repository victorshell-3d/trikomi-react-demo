import { For, Show } from '@trikomi/core/ui';

export interface FooterBarProps {
  highlights?: string[];
  tagline?: string;
}

export const FooterBar = ({
  highlights = ['VIRTUAL TRY-ON', '3D EXPERIENCE', 'PREMIUM QUALITY'],
  tagline = 'SEE IT. WEAR IT. LOVE IT.',
}: FooterBarProps) => (
  <footer class="trikomi-footer">
    <div class="trikomi-footer__left">
      <For each={() => highlights} key={(h) => h}>
        {(item, idx) => (
          <>
            <span>{item}</span>
            <Show when={() => idx < highlights.length - 1}>
              <span class="trikomi-footer__dot" aria-hidden="true">•</span>
            </Show>
          </>
        )}
      </For>
    </div>
    <div class="trikomi-footer__right">{tagline}</div>
  </footer>
);
