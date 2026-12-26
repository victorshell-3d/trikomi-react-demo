import { Show } from '@trikomi/core/ui';
import { FrameFinish, FrameShape } from '../types/eyewear';

let nextUid = 0;

export interface EyewearSvgProps {
  shape: FrameShape;
  frameColor: string;
  finish?: FrameFinish;
  lensColor?: string;
  lensOpacity?: number;
  isTortoise?: boolean;
  bridgeScale?: number;
  heightScale?: number;
  class?: string;
}

export const EyewearSvg = ({
  shape,
  frameColor,
  finish = 'Glossy',
  lensColor = '#dbe4ff',
  lensOpacity = 0.16,
  isTortoise = false,
  bridgeScale = 1,
  heightScale = 1,
  class: className = '',
}: EyewearSvgProps) => {
  const uid = `ew${++nextUid}`;
  const strokeWidth = shape === 'round' ? 3.4 : shape === 'clubmaster' ? 4.4 : 5.4;
  const bridgeOffset = (bridgeScale - 1) * 8;

  const h = 54 * heightScale;
  const topY = 26;
  const botY = topY + h;

  let left = '';
  let right = '';
  let bridge = '';

  switch (shape) {
    case 'round':
      left = `M 28 ${topY + h * 0.5} a 32 ${h * 0.5} 0 1 0 64 0 a 32 ${h * 0.5} 0 1 0 -64 0`;
      right = `M 128 ${topY + h * 0.5} a 32 ${h * 0.5} 0 1 0 64 0 a 32 ${h * 0.5} 0 1 0 -64 0`;
      bridge = `M 92 ${topY + h * 0.4} Q 110 ${topY + h * 0.22 - bridgeOffset} 128 ${topY + h * 0.4}`;
      break;
    case 'aviator':
      left = `M 20 ${topY + 4} Q 58 ${topY - 2} 96 ${topY + 8} Q 95 ${botY + 8} 60 ${botY + 4} Q 22 ${botY - 2} 20 ${topY + 4} Z`;
      right = `M 124 ${topY + 8} Q 162 ${topY - 2} 200 ${topY + 4} Q 198 ${botY - 2} 160 ${botY + 4} Q 125 ${botY + 8} 124 ${topY + 8} Z`;
      bridge = `M 94 ${topY + 10} Q 110 ${topY + 2} 126 ${topY + 10} M 86 ${topY + 2} L 134 ${topY + 2}`;
      break;
    case 'catEye':
      left = `M 16 ${topY - 4} Q 60 ${topY + 4} 96 ${topY + 14} Q 92 ${botY} 58 ${botY - 2} Q 24 ${botY - 6} 16 ${topY - 4} Z`;
      right = `M 124 ${topY + 14} Q 160 ${topY + 4} 204 ${topY - 4} Q 196 ${botY - 6} 162 ${botY - 2} Q 128 ${botY} 124 ${topY + 14} Z`;
      bridge = `M 95 ${topY + 18} Q 110 ${topY + 10} 125 ${topY + 18}`;
      break;
    case 'shield':
      left = `M 16 ${topY + 2} Q 110 ${topY - 8} 204 ${topY + 2} L 194 ${botY - 4} Q 155 ${botY + 4} 124 ${botY - 12} Q 110 ${botY - 22} 96 ${botY - 12} Q 65 ${botY + 4} 26 ${botY - 4} Z`;
      break;
    case 'rectangle':
      left = `M 22 ${topY + 4} Q 22 ${topY} 34 ${topY} L 86 ${topY} Q 96 ${topY} 96 ${topY + 10} L 92 ${botY - 10} Q 90 ${botY - 2} 76 ${botY - 2} L 38 ${botY - 2} Q 24 ${botY - 2} 22 ${botY - 14} Z`;
      right = `M 124 ${topY + 10} Q 124 ${topY} 134 ${topY} L 186 ${topY} Q 198 ${topY} 198 ${topY + 4} L 198 ${botY - 14} Q 196 ${botY - 2} 182 ${botY - 2} L 144 ${botY - 2} Q 130 ${botY - 2} 128 ${botY - 10} Z`;
      bridge = `M 96 ${topY + 14} Q 110 ${topY + 8} 124 ${topY + 14}`;
      break;
    default:
      left = `M 20 ${topY + 6} Q 20 ${topY} 32 ${topY} L 84 ${topY + 2} Q 96 ${topY + 4} 96 ${topY + 16} L 90 ${botY - 6} Q 86 ${botY + 4} 64 ${botY + 4} L 42 ${botY + 4} Q 24 ${botY + 2} 20 ${botY - 14} Z`;
      right = `M 124 ${topY + 16} Q 124 ${topY + 4} 136 ${topY + 2} L 188 ${topY} Q 200 ${topY} 200 ${topY + 6} L 200 ${botY - 14} Q 196 ${botY + 2} 178 ${botY + 4} L 156 ${botY + 4} Q 134 ${botY + 4} 130 ${botY - 6} Z`;
      bridge = `M 95 ${topY + 15} Q 110 ${topY + 7 - bridgeOffset} 125 ${topY + 15}`;
      break;
  }

  const sheenOpacity = finish === 'Glossy' ? 0.55 : finish === 'Brushed' ? 0.28 : 0.08;

  return (
    <svg
      class={`trikomi-eyewear-svg ${className}`}
      viewBox="0 0 220 110"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={`${shape} eyewear frame`}
    >
      <defs>
        <linearGradient id={`lensGrad-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity={String(Math.min(lensOpacity + 0.24, 0.85))} />
          <stop offset="45%" stop-color={lensColor} stop-opacity={String(lensOpacity)} />
          <stop offset="100%" stop-color="#818cf8" stop-opacity={String(Math.min(lensOpacity + 0.14, 0.8))} />
        </linearGradient>

        <linearGradient id={`frameSheen-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity={String(sheenOpacity)} />
          <stop offset="40%" stop-color={frameColor} stop-opacity="1" />
          <stop offset="100%" stop-color="#090910" stop-opacity="0.85" />
        </linearGradient>

        <Show when={() => isTortoise}>
          <pattern id={`tortoise-${uid}`} width="16" height="16" patternUnits="userSpaceOnUse">
            <rect width="16" height="16" fill="#2d190e" />
            <circle cx="4" cy="5" r="3.5" fill="#9a5b28" />
            <circle cx="12" cy="11" r="4" fill="#c27a34" />
            <circle cx="13" cy="3" r="2.2" fill="#633519" />
          </pattern>
        </Show>
      </defs>

      <path d="M 18 32 L 6 35" stroke={frameColor} stroke-width="4.2" stroke-linecap="round" opacity="0.8" />
      <path d="M 202 32 L 214 35" stroke={frameColor} stroke-width="4.2" stroke-linecap="round" opacity="0.8" />

      <path
        d={left}
        fill={`url(#lensGrad-${uid})`}
        stroke={isTortoise ? `url(#tortoise-${uid})` : frameColor}
        stroke-width={String(strokeWidth)}
        stroke-linejoin="round"
      />

      <Show when={() => Boolean(right)}>
        <path
          d={right}
          fill={`url(#lensGrad-${uid})`}
          stroke={isTortoise ? `url(#tortoise-${uid})` : frameColor}
          stroke-width={String(strokeWidth)}
          stroke-linejoin="round"
        />
      </Show>

      <Show when={() => Boolean(bridge)}>
        <path
          d={bridge}
          stroke={isTortoise ? `url(#tortoise-${uid})` : frameColor}
          stroke-width={String(Math.max(strokeWidth - 1.2, 2.8))}
          stroke-linecap="round"
        />
      </Show>

      <circle cx="24" cy="34" r="1.7" fill="#e2e8f0" opacity={finish === 'Matte' ? '0.35' : '0.85'} />
      <circle cx="196" cy="34" r="1.7" fill="#e2e8f0" opacity={finish === 'Matte' ? '0.35' : '0.85'} />

      <Show when={() => finish !== 'Matte'}>
        <>
          <path d="M 32 34 L 54 34 L 38 66 L 28 66 Z" fill="#ffffff" opacity={finish === 'Glossy' ? '0.16' : '0.08'} />
          <path d="M 136 34 L 158 34 L 142 66 L 132 66 Z" fill="#ffffff" opacity={finish === 'Glossy' ? '0.16' : '0.08'} />
        </>
      </Show>

      <path d="M 26 28 Q 58 25 90 29" stroke={`url(#frameSheen-${uid})`} stroke-width="1.4" stroke-linecap="round" opacity={String(sheenOpacity)} />
      <path d="M 130 29 Q 162 25 194 28" stroke={`url(#frameSheen-${uid})`} stroke-width="1.4" stroke-linecap="round" opacity={String(sheenOpacity)} />
    </svg>
  );
};
