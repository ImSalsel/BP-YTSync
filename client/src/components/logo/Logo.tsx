import React, { useId } from 'react';
import { LogoSvg } from './styled';
import type { LogoProps } from './types';

/**
 * The SalselDJ mark: headphones around an equalizer on the brand gradient.
 * `assets/logo.svg` (the favicon) is the same artwork – keep the two in sync.
 */
const Logo: React.FC<LogoProps> = ({ size = 40, animated = false, title }) => {
  // Gradient ids must be unique when the logo is on the page more than once.
  const id = useId().replace(/:/g, '');
  const fillId = `${id}-fill`;
  const shineId = `${id}-shine`;

  return (
    <LogoSvg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      $animated={animated}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        <linearGradient id={fillId} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#7a70ff" />
          <stop offset=".55" stopColor="#8b5cf6" />
          <stop offset="1" stopColor="#b14ef5" />
        </linearGradient>
        <linearGradient id={shineId} x1="0" y1="0" x2="0" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff" stopOpacity=".2" />
          <stop offset=".55" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill={`url(#${fillId})`} />
      <rect width="64" height="64" rx="15" fill={`url(#${shineId})`} />
      <path d="M15 40v-7a17 17 0 0 1 34 0v7" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <g fill="#fff">
        <rect x="9.5" y="34" width="11" height="17" rx="4.5" />
        <rect x="43.5" y="34" width="11" height="17" rx="4.5" />
      </g>
      <g className="bars" fill="#fff">
        <rect x="23.25" y="38" width="4.5" height="9" rx="2.25" />
        <rect x="29.75" y="34" width="4.5" height="17" rx="2.25" />
        <rect x="36.25" y="36.5" width="4.5" height="12" rx="2.25" />
      </g>
    </LogoSvg>
  );
};

export default Logo;
