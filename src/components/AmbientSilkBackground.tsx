import React from 'react';

const VEIL_TEXTURE = '/assets/aistudio/152c4ce409316f6580810186b7b70a64_e744e663.jpg';
const SILK_RIBBON_TEXTURE = '/assets/aistudio/download_3b12c188.png';

export const AmbientSilkBackground: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden"
    >
      {/* Subtle crimson atmospheric corner blooms over canvas */}
      <div className="absolute -top-28 -left-24 w-[34rem] h-[34rem] rounded-full bg-[#8B0D1A]/[0.06] dark:bg-[#8B0D1A]/[0.18] blur-3xl" />
      <div className="absolute -bottom-32 -right-24 w-[38rem] h-[38rem] rounded-full bg-[#670626]/[0.07] dark:bg-[#B91C1C]/[0.16] blur-3xl" />

      {/* Top translucent crimson organza veil framing upper corners */}
      <div className="absolute top-0 inset-x-0 h-[44vh] min-h-[260px] max-h-[430px] silk-mask-top overflow-hidden opacity-[0.30] dark:opacity-[0.18]">
        <img
          src={VEIL_TEXTURE}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-top mix-blend-multiply dark:mix-blend-screen animate-silk-primary"
        />
      </div>

      {/* Bottom translucent crimson organza veil framing lower corners */}
      <div className="absolute bottom-0 inset-x-0 h-[48vh] min-h-[280px] max-h-[460px] silk-mask-bottom overflow-hidden opacity-[0.32] dark:opacity-[0.18]">
        <img
          src={VEIL_TEXTURE}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-bottom mix-blend-multiply dark:mix-blend-screen animate-silk-primary"
        />
      </div>

      {/* Sweeping right-side luminous crimson silk fold (scaled & masked so PNG bounds/bars never show) */}
      <div className="hidden md:block absolute top-[14%] -right-[10%] w-[54vw] max-w-[780px] h-[72vh] silk-mask-ribbon overflow-hidden opacity-[0.20] dark:opacity-[0.14]">
        <img
          src={SILK_RIBBON_TEXTURE}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center mix-blend-multiply dark:mix-blend-screen animate-silk-secondary"
        />
      </div>

      {/* Secondary soft left-side counter-fold for balanced framing on wide viewports */}
      <div className="hidden lg:block absolute bottom-[8%] -left-[12%] w-[44vw] max-w-[620px] h-[60vh] silk-mask-ribbon overflow-hidden opacity-[0.14] dark:opacity-[0.11] -scale-x-100">
        <img
          src={SILK_RIBBON_TEXTURE}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center mix-blend-multiply dark:mix-blend-screen animate-silk-secondary"
        />
      </div>

      {/* Crisp vector silk ribbons & subtle gold hairline veins across the canvas perimeter */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full opacity-80"
        fill="none"
      >
        <defs>
          <linearGradient id="dh-silk-crimson-a" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#8B0D1A" stopOpacity="0.11" />
            <stop offset="50%" stopColor="#670626" stopOpacity="0.05" />
            <stop offset="100%" stopColor="#8B0D1A" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="dh-silk-crimson-b" x1="100%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#670626" stopOpacity="0.10" />
            <stop offset="55%" stopColor="#8B0D1A" stopOpacity="0.04" />
            <stop offset="100%" stopColor="#8B0D1A" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="dh-gold-vein" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#C49A45" stopOpacity="0" />
            <stop offset="35%" stopColor="#C49A45" stopOpacity="0.22" />
            <stop offset="70%" stopColor="#B88934" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#C49A45" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Upper sweeping organza wave */}
        <path
          d="M-60 110 C 180 205, 410 45, 720 120 C 1020 195, 1240 60, 1500 145 L 1500 -40 L -60 -40 Z"
          fill="url(#dh-silk-crimson-a)"
        />
        <path
          d="M-40 128 C 210 218, 430 62, 740 132 C 1030 198, 1250 78, 1490 158"
          stroke="url(#dh-gold-vein)"
          strokeWidth="1.25"
        />

        {/* Lower sweeping organza wave */}
        <path
          d="M-60 760 C 230 675, 490 835, 810 748 C 1080 675, 1270 795, 1500 710 L 1500 940 L -60 940 Z"
          fill="url(#dh-silk-crimson-b)"
        />
        <path
          d="M-40 748 C 245 668, 505 820, 820 738 C 1085 668, 1285 782, 1495 700"
          stroke="url(#dh-gold-vein)"
          strokeWidth="1.25"
        />
      </svg>

      {/* Central warm off-white readability mist so foreground text stays crisp */}
      <div className="absolute inset-0 silk-center-vignette" />
    </div>
  );
};
