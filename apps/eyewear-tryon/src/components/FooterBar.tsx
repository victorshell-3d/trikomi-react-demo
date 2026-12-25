import React from 'react';

export interface FooterBarProps {
  highlights?: string[];
  tagline?: string;
}

export const FooterBar: React.FC<FooterBarProps> = ({
  highlights = ['VIRTUAL TRY-ON', '3D EXPERIENCE', 'PREMIUM QUALITY'],
  tagline = 'SEE IT. WEAR IT. LOVE IT.',
}) => {
  return (
    <footer className="trikomi-footer">
      <div className="trikomi-footer__left">
        {highlights.map((item, idx) => (
          <React.Fragment key={item}>
            <span>{item}</span>
            {idx < highlights.length - 1 && (
              <span className="trikomi-footer__dot" aria-hidden="true">
                •
              </span>
            )}
          </React.Fragment>
        ))}
      </div>
      <div className="trikomi-footer__right">{tagline}</div>
    </footer>
  );
};
