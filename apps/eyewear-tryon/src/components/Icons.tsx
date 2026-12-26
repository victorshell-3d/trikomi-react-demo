import { EyewearCategory } from '../types/eyewear';

interface IconProps {
  class?: string;
  size?: number;
}

export const BrandLogoMark = ({ class: className = '', size = 28 }: IconProps) => (
  <svg
    class={className}
    width={String(size)}
    height={String(size)}
    viewBox="0 0 36 32"
    fill="none"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="trikomiLogoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#a78bfa" />
        <stop offset="50%" stop-color="#7c5cff" />
        <stop offset="100%" stop-color="#5b3df5" />
      </linearGradient>
    </defs>
    <path d="M4 5L14.5 27H20.5L10 5H4Z" fill="url(#trikomiLogoGrad)" />
    <path d="M26 5L15.5 27H21.5L32 5H26Z" fill="#c4b5fd" fill-opacity="0.9" />
    <path d="M20 18L26.5 27H32L24.5 16L20 18Z" fill="#7c5cff" />
  </svg>
);

export const SearchIcon = ({ class: className = '', size = 18 }: IconProps) => (
  <svg class={className} width={String(size)} height={String(size)} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20L16.2 16.2" />
  </svg>
);

export const BagIcon = ({ class: className = '', size = 18 }: IconProps) => (
  <svg class={className} width={String(size)} height={String(size)} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M6 8h12l-1 12H7L6 8z" />
    <path d="M9 8V6a3 3 0 0 1 6 0v2" />
  </svg>
);

export const HeartIcon = ({ class: className = '', size = 18, filled = false }: IconProps & { filled?: boolean | (() => boolean) }) => (
  <svg
    class={className}
    width={String(size)}
    height={String(size)}
    viewBox="0 0 24 24"
    fill={() => ((typeof filled === 'function' ? filled() : filled) ? 'currentColor' : 'none')}
    stroke="currentColor"
    stroke-width="1.75"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path d="M12 20.5s-7.5-4.8-9.3-9.2C1.4 8.2 3.4 5 6.8 5c2 0 3.6 1 5.2 2.8C13.6 6 15.2 5 17.2 5c3.4 0 5.4 3.2 4.1 6.3-1.8 4.4-9.3 9.2-9.3 9.2z" />
  </svg>
);

export const RotateIcon = ({ class: className = '', size = 18 }: IconProps) => (
  <svg class={className} width={String(size)} height={String(size)} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
    <path d="M21 12a9 9 0 1 1-2.64-6.36" />
    <path d="M21 4v5h-5" />
  </svg>
);

export const ZoomIcon = ({ class: className = '', size = 18 }: IconProps) => (
  <svg class={className} width={String(size)} height={String(size)} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="11" cy="11" r="6.5" />
    <path d="M20 20l-4.2-4.2" />
    <path d="M11 8.5v5M8.5 11h5" />
  </svg>
);

export const CameraIcon = ({ class: className = '', size = 20 }: IconProps) => (
  <svg class={className} width={String(size)} height={String(size)} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h2l1.5-2h4l1.5 2h2A2.5 2.5 0 0 1 20 8.5v9A2.5 2.5 0 0 1 17.5 20h-11A2.5 2.5 0 0 1 4 17.5v-9z" />
    <circle cx="12" cy="13" r="3.2" />
  </svg>
);

export const CompareIcon = ({ class: className = '', size = 18 }: IconProps) => (
  <svg class={className} width={String(size)} height={String(size)} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
    <rect x="4" y="4" width="16" height="16" rx="2.5" />
    <path d="M12 4v16" />
    <rect x="8.5" y="8.5" width="7" height="7" rx="1" />
  </svg>
);

export const SnapshotIcon = ({ class: className = '', size = 18 }: IconProps) => (
  <svg class={className} width={String(size)} height={String(size)} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

export const CategoryIcon = ({ category, size = 20 }: { category: EyewearCategory; size?: number }) => {
  switch (category) {
    case 'Frames':
      return (
        <svg width={String(size)} height={String(size)} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
          <rect x="2.5" y="8" width="7.5" height="6" rx="2" />
          <rect x="14" y="8" width="7.5" height="6" rx="2" />
          <path d="M10 10.5h4" />
        </svg>
      );
    case 'Sunglasses':
      return (
        <svg width={String(size)} height={String(size)} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
          <path d="M2.5 8.5h8l-.8 5.2a2.5 2.5 0 0 1-2.5 2.1H5.5a2.5 2.5 0 0 1-2.5-2.1L2.5 8.5z" fill="currentColor" fill-opacity="0.22" />
          <path d="M13.5 8.5h8l-.5 5.2a2.5 2.5 0 0 1-2.5 2.1h-1.7a2.5 2.5 0 0 1-2.5-2.1l-.8-5.2z" fill="currentColor" fill-opacity="0.22" />
          <path d="M10.5 10h3" />
        </svg>
      );
    case 'Premium':
      return (
        <svg width={String(size)} height={String(size)} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
          <circle cx="6.5" cy="11.5" r="3.6" />
          <circle cx="17.5" cy="11.5" r="3.6" />
          <path d="M10.1 11.5h3.8" />
          <path d="M12 4.5l.8 1.7 1.7.8-1.7.8-.8 1.7-.8-1.7-1.7-.8 1.7-.8.8-1.7z" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'Sport':
      return (
        <svg width={String(size)} height={String(size)} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
          <path d="M2.5 9.5c3.5-2 15.5-2 19 0l-1.5 5.5c-2.5 1-5 .3-6.5-1.5h-3c-1.5 1.8-4 2.5-6.5 1.5L2.5 9.5z" />
        </svg>
      );
    case 'Futuristic':
      return (
        <svg width={String(size)} height={String(size)} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
          <polygon points="12,3 20,7.5 18,16.5 12,21 6,16.5 4,7.5" />
          <path d="M7 11h10" />
        </svg>
      );
  }
};
