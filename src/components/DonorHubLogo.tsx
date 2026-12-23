import React, { useId } from 'react';

interface DonorHubLogoMarkProps {
  className?: string;
}

export const DonorHubLogoMark: React.FC<DonorHubLogoMarkProps> = ({
  className = 'w-8 h-8 shrink-0',
}) => {
  const uid = useId().replace(/:/g, '');
  const clipId = `dh-drop-clip-${uid}`;
  const outlineGradId = `dh-drop-outline-${uid}`;
  const backWaveGradId = `dh-drop-back-${uid}`;
  const frontWaveGradId = `dh-drop-front-${uid}`;

  const dropPath =
    'M32 6.5 C35.6 13.8 52 26.8 52 38.5 A20 20 0 1 1 12 38.5 C12 26.8 28.4 13.8 32 6.5 Z';

  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          <path d={dropPath} />
        </clipPath>

        <linearGradient id={outlineGradId} x1="18" y1="8" x2="48" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E31B23" />
          <stop offset="55%" stopColor="#B8101C" />
          <stop offset="100%" stopColor="#7A0915" />
        </linearGradient>

        <linearGradient id={backWaveGradId} x1="28" y1="28" x2="48" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#670616" />
          <stop offset="65%" stopColor="#940B1A" />
          <stop offset="100%" stopColor="#C91520" />
        </linearGradient>

        <linearGradient id={frontWaveGradId} x1="16" y1="54" x2="50" y2="29" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6E0713" />
          <stop offset="48%" stopColor="#A60E1C" />
          <stop offset="100%" stopColor="#E51C24" />
        </linearGradient>
      </defs>

      {/* Clipped swirling liquid blood fill inside the teardrop */}
      <g clipPath={`url(#${clipId})`}>
        {/* Inner darker crimson back meniscus */}
        <path
          d="M10 34.5 C21 33.5 29.5 40 39.5 34.8 C44.5 32.2 46.8 27.6 54 29.5 L54 62 L10 62 Z"
          fill={`url(#${backWaveGradId})`}
        />

        {/* Foreground luminous crimson wave */}
        <path
          d="M10 33.5 C21.5 33 29.5 42.2 40.2 41.4 C47.5 40.8 47 29.5 52.8 29.5 L55 31 L55 62 L10 62 Z"
          fill={`url(#${frontWaveGradId})`}
        />

        {/* Crisp lower-left crescent specular gleam */}
        <path
          d="M18.2 43.2 A15 15 0 0 0 28.6 53.5"
          stroke="#F5F2ED"
          strokeWidth="2.9"
          strokeLinecap="round"
        />
      </g>

      {/* Teardrop outline */}
      <path
        d={dropPath}
        stroke={`url(#${outlineGradId})`}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
