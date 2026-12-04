import React from 'react';
import symbolLogoUrl from '../../assets/victorshell-symbol.png';
import './VictorShellLogo.css';

export type VictorShellLogoVariant = 'navbar' | 'mobile' | 'footer';
export type VictorShellLogoTheme = 'light' | 'dark';

export interface VictorShellLogoProps {
  /** Layout preset for desktop navbar, mobile navbar, or footer. */
  variant?: VictorShellLogoVariant;
  /** Optional explicit theme override; otherwise inherits ancestor `[data-theme]`. */
  theme?: VictorShellLogoTheme;
  /** Optional custom height in px. */
  height?: number;
  /** Optional className for container sizing hooks. */
  className?: string;
  /** Accessible label for the logo lockup. */
  ariaLabel?: string;
  /** Optional test ID for automated UI verification. */
  'data-testid'?: string;
}

export const VictorShellLogo: React.FC<VictorShellLogoProps> = ({
  variant = 'navbar',
  theme,
  height,
  className = '',
  ariaLabel = 'VictorShell — We Make U Stand Above All',
  'data-testid': testId
}) => {
  const variantClass =
    variant === 'mobile'
      ? 'vs-logo--mobile'
      : variant === 'footer'
        ? 'vs-logo--footer'
        : '';

  return (
    <span
      className={`vs-logo ${variantClass} ${className}`.trim()}
      data-vs-logo-theme={theme}
      data-testid={testId}
      role="img"
      aria-label={ariaLabel}
      style={height ? ({ '--vs-logo-size': `${height}px` } as React.CSSProperties) : undefined}
    >
      <img
        src={symbolLogoUrl}
        alt=""
        aria-hidden="true"
        width={841}
        height={650}
        className="vs-logo__mark"
        decoding="async"
      />
      <span className="vs-logo__text">
        <span className="vs-logo__wordmark">VICTORSHELL</span>
        <span className="vs-logo__tagline">WE MAKE U STAND ABOVE ALL</span>
      </span>
    </span>
  );
};

export default VictorShellLogo;
