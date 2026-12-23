import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useScroll, useSpring } from 'motion/react';
import { Activity, Droplets, Search, ShieldCheck, ThermometerSnowflake } from 'lucide-react';
import type { BloodGroup } from '../types/donorhub.ts';

export type DropType = 'A' | 'B' | 'O' | 'AB';

/**
 * Hero Right-Column Scene:
 * Soft rose-blush organic cloud shapes and glossy hanging blood bag with live liquid wave.
 */
export const HeroBloodBagScene: React.FC<{
  selectedGroup: BloodGroup;
  bagPortRef: React.RefObject<HTMLDivElement | null>;
}> = ({ selectedGroup, bagPortRef }) => {
  return (
    <div className="relative w-full min-h-[300px] sm:min-h-[390px] lg:min-h-[470px] flex items-center justify-center select-none">
      {/* Soft layered rose-blush organic backdrop */}
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
        <div className="absolute top-6 right-4 w-56 h-56 sm:w-84 sm:h-84 lg:w-96 lg:h-96 rounded-[44%_56%_62%_38%/46%_42%_58%_54%] bg-gradient-to-br from-[#FDE2E7] via-[#FCE7EC] to-[#FFF5F6] dark:from-[#4C1119]/65 dark:via-[#2E1015]/55 dark:to-[#181213]/45 opacity-90 blur-[1px]" />
        <div className="absolute bottom-8 left-4 w-44 h-44 sm:w-56 sm:h-56 rounded-[58%_42%_48%_52%/42%_60%_40%_58%] bg-[#FDECEF]/80 dark:bg-[#331318]/55" />

        {/* Subtle decorative '+' crosses & small droplets matching reference */}
        <span className="absolute top-12 left-10 sm:left-16 text-[#F5B7C0] dark:text-[#7F1D1D] text-2xl font-bold">+</span>
        <span className="absolute top-36 right-6 text-[#F2A7B3] dark:text-[#881337] text-xl font-bold">+</span>
        <span className="absolute bottom-24 left-16 sm:left-24 text-[#F5B7C0] dark:text-[#7F1D1D] text-2xl font-bold">+</span>
        <span className="absolute bottom-14 right-10 text-[#F2A7B3] dark:text-[#881337] text-lg font-bold">+</span>

        <motion.svg
          animate={{ y: [0, -7, 0] }}
          transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
          viewBox="0 0 24 30"
          className="absolute top-8 left-20 sm:left-24 w-4 h-5 drop-shadow-sm"
        >
          <path d="M12 1 C15 8, 22 14, 22 20 A10 10 0 1 1 2 20 C2 14, 9 8, 12 1 Z" fill="#DC2626" />
        </motion.svg>
        <motion.svg
          animate={{ y: [0, 6, 0] }}
          transition={{ duration: 4.1, repeat: Infinity, ease: 'easeInOut', delay: 0.6 }}
          viewBox="0 0 24 30"
          className="absolute bottom-36 left-28 sm:left-40 w-4 h-5 drop-shadow-sm"
        >
          <path d="M12 1 C15 8, 22 14, 22 20 A10 10 0 1 1 2 20 C2 14, 9 8, 12 1 Z" fill="#B91C1C" />
        </motion.svg>
      </div>

      {/* Central Glossy 3D-Styled Blood Bag */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 flex flex-col items-center"
      >
        <motion.div
          animate={{ y: [0, -5, 0] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
          className="relative w-[168px] sm:w-[202px] lg:w-[220px]"
        >
          <svg
            viewBox="0 0 220 300"
            className="w-full h-auto drop-shadow-[0_22px_35px_rgba(153,27,27,0.18)] dark:drop-shadow-[0_22px_40px_rgba(0,0,0,0.65)]"
            fill="none"
          >
            <defs>
              <linearGradient id="bag-outer-shell" x1="30" y1="16" x2="190" y2="250" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="55%" stopColor="#F8FAFC" />
                <stop offset="100%" stopColor="#E2E8F0" />
              </linearGradient>
              <linearGradient id="bag-blood-fill" x1="50" y1="60" x2="170" y2="230" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#EF4444" />
                <stop offset="48%" stopColor="#C81422" />
                <stop offset="100%" stopColor="#880915" />
              </linearGradient>
              <clipPath id="bag-inner-clip">
                <rect x="42" y="54" width="136" height="176" rx="22" />
              </clipPath>
            </defs>

            {/* Top Hanging Eyelet Tab */}
            <rect x="86" y="14" width="48" height="22" rx="11" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="2" />
            <rect x="98" y="20" width="24" height="8" rx="4" fill="#FDFBF9" />

            {/* Translucent Soft-Edge Outer Plastic Pouch */}
            <rect
              x="28"
              y="32"
              width="164"
              height="218"
              rx="30"
              fill="url(#bag-outer-shell)"
              stroke="#E2E8F0"
              strokeWidth="2.5"
            />
            {/* Inner bevel border */}
            <rect
              x="36"
              y="44"
              width="148"
              height="194"
              rx="24"
              fill="#FFF1F2"
              stroke="#FECDD3"
              strokeWidth="1.5"
            />

            {/* Clipped Sloshing Crimson Blood Chamber */}
            <g clipPath="url(#bag-inner-clip)">
              <rect x="42" y="54" width="136" height="176" fill="url(#bag-blood-fill)" />
              <motion.path
                d="M28 66 Q72 56 110 66 T192 66 L192 48 L28 48 Z"
                fill="#FFF1F2"
                animate={{ x: [-12, 12, -12] }}
                transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
              />
              {/* Glossy curved highlight along left edge of blood */}
              <path
                d="M52 72 C50 112, 50 165, 56 206"
                stroke="#FFFFFF"
                strokeWidth="5"
                strokeLinecap="round"
                opacity="0.28"
              />
            </g>

            {/* Crisp White Specimen Label Card (matching reference image) */}
            <rect
              x="68"
              y="88"
              width="84"
              height="104"
              rx="11"
              fill="#FFFFFF"
              fillOpacity="0.96"
            />
            {/* Red Drop Icon on Label */}
            <path
              d="M110 102 C113 108, 120 114, 120 120 A10 10 0 1 1 100 120 C100 114, 107 108, 110 102 Z"
              fill="#DC2626"
            />
            {/* Specimen Lines & Active Blood Group */}
            <rect x="84" y="138" width="52" height="4.5" rx="2.25" fill="#CBD5E1" />
            <rect x="90" y="148" width="40" height="4.5" rx="2.25" fill="#E2E8F0" />
            <text
              x="110"
              y="175"
              textAnchor="middle"
              fill="#991B1B"
              fontSize="16"
              fontWeight="800"
              fontFamily="ui-monospace, SFMono-Regular, monospace"
            >
              {selectedGroup}
            </text>
            {/* Bottom-right '+' mark on pouch */}
            <path d="M150 198 H164 M157 191 V205" stroke="#FFFFFF" strokeWidth="4.5" strokeLinecap="round" />

            {/* Bottom Three Outlet Ports */}
            <rect x="64" y="246" width="14" height="14" rx="4" fill="#E2E8F0" />
            <rect x="103" y="248" width="14" height="22" rx="4" fill="#DC2626" stroke="#E2E8F0" strokeWidth="2.5" />
            <rect x="142" y="246" width="14" height="14" rx="4" fill="#E2E8F0" />

            {/* Falling animated droplet into center tube */}
            <motion.circle
              cx="110"
              cy="264"
              r="3.2"
              fill="#EF4444"
              animate={{ cy: [256, 274], opacity: [1, 0.2] }}
              transition={{ duration: 1.4, repeat: Infinity, ease: 'easeIn' }}
            />
          </svg>

          {/* Exact DOM anchor where the continuous SVG lifeline tube starts */}
          <div
            ref={bagPortRef}
            className="absolute bottom-[20px] left-1/2 -translate-x-1/2 w-2 h-2 pointer-events-none"
          />
        </motion.div>
      </motion.div>
    </div>
  );
};

/**
 * Pixel-accurate continuous crimson IV lifeline connecting:
 * Hero Blood Bag outlet port -> graceful S-curve -> Heart Loop beside Impact -> Forearm & Hand IV insertion.
 * Uses ResizeObserver + getBoundingClientRect so heart-loop proportions never stretch or break.
 */
export const ContinuousLifelineOverlay: React.FC<{
  containerRef: React.RefObject<HTMLDivElement | null>;
  bagPortRef: React.RefObject<HTMLDivElement | null>;
  impactAnchorRef: React.RefObject<HTMLDivElement | null>;
  handPortRef: React.RefObject<HTMLDivElement | null>;
}> = ({ containerRef, bagPortRef, impactAnchorRef, handPortRef }) => {
  const [coords, setCoords] = useState<{
    w: number;
    h: number;
    d: string;
  } | null>(null);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end end'],
  });
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 26,
    mass: 0.4,
  });

  useEffect(() => {
    const computePath = () => {
      const root = containerRef.current;
      const bag = bagPortRef.current;
      const impact = impactAnchorRef.current;
      const hand = handPortRef.current;
      if (!root || !bag || !impact || !hand) return;

      const rootRect = root.getBoundingClientRect();
      const bagRect = bag.getBoundingClientRect();
      const impRect = impact.getBoundingClientRect();
      const handRect = hand.getBoundingClientRect();

      const sx = bagRect.left - rootRect.left + bagRect.width / 2;
      const sy = bagRect.top - rootRect.top + bagRect.height / 2;

      const ix = impRect.left - rootRect.left + impRect.width / 2;
      const iy = impRect.top - rootRect.top + impRect.height / 2;

      const hx = handRect.left - rootRect.left + handRect.width / 2;
      const hy = handRect.top - rootRect.top + handRect.height / 2;

      const w = root.scrollWidth;
      const h = root.scrollHeight;

      // Graceful S-curve from Blood Bag port down along right corridor into Impact Heart Loop, then down into Hand IV hub
      const mid1Y = sy + (iy - sy) * 0.48;
      const rightLaneX = Math.min(w - 36, Math.max(sx + 60, ix + 34));

      // Heart loop geometry around (ix, iy)
      const hInX = ix - 26;
      const hInY = iy + 18;
      const hOutX = ix + 14;
      const hOutY = iy + 30;

      const d = [
        `M ${sx.toFixed(1)} ${sy.toFixed(1)}`,
        `C ${sx.toFixed(1)} ${(sy + 90).toFixed(1)}, ${(rightLaneX + 26).toFixed(1)} ${(mid1Y - 80).toFixed(1)}, ${(rightLaneX - 18).toFixed(1)} ${mid1Y.toFixed(1)}`,
        `C ${(rightLaneX - 54).toFixed(1)} ${(mid1Y + 95).toFixed(1)}, ${(ix + 64).toFixed(1)} ${(iy - 55).toFixed(1)}, ${hInX.toFixed(1)} ${hInY.toFixed(1)}`,
        // Crisp crimson heart loop matching reference image
        `C ${(ix - 48).toFixed(1)} ${(iy - 22).toFixed(1)}, ${(ix - 12).toFixed(1)} ${(iy - 46).toFixed(1)}, ${ix.toFixed(1)} ${(iy - 16).toFixed(1)}`,
        `C ${(ix + 14).toFixed(1)} ${(iy - 46).toFixed(1)}, ${(ix + 54).toFixed(1)} ${(iy - 20).toFixed(1)}, ${hOutX.toFixed(1)} ${hOutY.toFixed(1)}`,
        // Sweep down cleanly behind lower cards to Forearm & Hand catheter
        `C ${(ix - 46).toFixed(1)} ${(iy + 125).toFixed(1)}, ${(hx + 90).toFixed(1)} ${(hy - 180).toFixed(1)}, ${hx.toFixed(1)} ${(hy - 45).toFixed(1)}`,
        `C ${(hx - 14).toFixed(1)} ${(hy - 12).toFixed(1)}, ${(hx - 6).toFixed(1)} ${hy.toFixed(1)}, ${hx.toFixed(1)} ${hy.toFixed(1)}`,
      ].join(' ');

      setCoords({ w, h, d });
    };

    computePath();
    const ro = new ResizeObserver(computePath);
    if (containerRef.current) ro.observe(containerRef.current);
    window.addEventListener('resize', computePath);
    const t = window.setTimeout(computePath, 350);

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', computePath);
      window.clearTimeout(t);
    };
  }, [containerRef, bagPortRef, impactAnchorRef, handPortRef]);

  if (!coords) return null;

  return (
    <svg
      aria-hidden="true"
      width={coords.w}
      height={coords.h}
      viewBox={`0 0 ${coords.w} ${coords.h}`}
      className="hidden lg:block pointer-events-none absolute inset-0 z-[5]"
      fill="none"
    >
      {/* Translucent empty tube outline */}
      <path
        d={coords.d}
        stroke="#F5C2C7"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="opacity-70 dark:opacity-30"
      />
      {/* Scroll-driven blood fill along the lifeline */}
      <motion.path
        d={coords.d}
        stroke="#C81422"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ pathLength: smoothProgress }}
      />
      {/* Subtle traveling pulse highlight */}
      <motion.path
        d={coords.d}
        stroke="#F87171"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray="16 140"
        animate={{ strokeDashoffset: [0, -156] }}
        transition={{ duration: 2.6, repeat: Infinity, ease: 'linear' }}
        opacity="0.85"
      />
    </svg>
  );
};

/**
 * Sleek Animated Red-Cell Blood Flow & Clinical Network Stage (no cartoon characters).
 */
const NETWORK_MODES = [
  {
    id: 'dispatch',
    label: 'Emergency Dispatch',
    tips: {
      A: 'Group A alerts nearby compatible donors within seconds of emergency request posting.',
      B: 'Group B coordinates direct phone calling strictly when donor consent is active.',
      O: 'O- serves as the universal red-cell reserve during critical hospital admissions.',
      AB: 'Group AB monitors verified cold-storage stock batches across nearby blood banks.',
    },
  },
  {
    id: 'compatibility',
    label: 'Compatibility Flow',
    tips: {
      A: 'A+ supplies red cells smoothly to both A+ and AB+ hospital patients.',
      B: 'B+ donors strengthen regional trauma readiness with every verified donation.',
      O: 'O+ is the most frequently requested blood group across surgical wards.',
      AB: 'AB+ can receive red cells from all 8 compatible groups when stocked.',
    },
  },
  {
    id: 'safety',
    label: 'Donor Care & Safety',
    tips: {
      A: 'Hydrate well and rest 90 days between whole-blood donations.',
      B: 'Update your confirmed location anytime—exact home addresses stay private.',
      O: 'Accept or decline urgent blood requests freely with zero penalties.',
      AB: 'Expired inventory batches are automatically excluded for clinical safety.',
    },
  },
] as const;

const FLOATING_CELLS = [
  { id: 1, y: 24, rx: 12, ry: 7.5, dur: 4.4, delay: 0 },
  { id: 2, y: 44, rx: 14, ry: 8.5, dur: 5.2, delay: 0.9 },
  { id: 3, y: 30, rx: 10, ry: 6.5, dur: 3.9, delay: 1.7 },
  { id: 4, y: 48, rx: 13, ry: 8, dur: 4.8, delay: 2.4 },
  { id: 5, y: 26, rx: 11, ry: 7, dur: 4.2, delay: 3.1 },
];

export const NetworkFlowStage: React.FC = () => {
  const [modeIdx, setModeIdx] = useState(0);
  const [activeGroup, setActiveGroup] = useState<DropType>('O');

  const mode = NETWORK_MODES[modeIdx];

  return (
    <div className="rounded-2xl bg-[#FDF6F7] dark:bg-[#191415] border border-[#F2DFE2] dark:border-[#322426] p-4 sm:p-6 lg:p-7 flex flex-col justify-between gap-4 sm:gap-5 h-full">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-mono font-semibold text-[#8B0D1A] dark:text-[#F87171] inline-flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5" />
            <span>Live Red-Cell Flow &amp; Care</span>
          </p>
          <h3 className="text-base sm:text-lg font-bold text-[#0B0B0B] dark:text-[#F4EFEA] mt-0.5">
            Clinical Network Stages by Blood Group
          </h3>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {NETWORK_MODES.map((m, idx) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setModeIdx(idx)}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                modeIdx === idx
                  ? 'bg-[#8B0D1A] text-white'
                  : 'bg-white dark:bg-[#221C1D] text-slate-700 dark:text-stone-300 border border-[#EED9DC] dark:border-[#382B2D] hover:bg-[#FCECEE] dark:hover:bg-[#2C2022]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Animated Blood Vessel with Flowing Biconcave Red Cells & Group Selector Nodes */}
      <div className="relative rounded-xl bg-white/95 dark:bg-[#141111] border border-[#F5E6E8] dark:border-[#2C2224] px-3 sm:px-4 py-3.5 sm:py-4 space-y-3.5 sm:space-y-4 overflow-hidden">
        <div className="relative h-14 sm:h-16 rounded-lg bg-gradient-to-r from-[#FFF5F6] via-[#FDE6EA] to-[#FFF5F6] dark:from-[#261316] dark:via-[#36161B] dark:to-[#261316] border border-[#F6D5DB] dark:border-[#4A2027] overflow-hidden">
          <svg viewBox="0 0 460 72" className="w-full h-full" preserveAspectRatio="none" fill="none">
            {/* Subtle vessel lumen lines */}
            <path d="M0 16 Q115 8 230 18 T460 14" stroke="#F4C7CF" strokeOpacity="0.65" strokeWidth="1.5" />
            <path d="M0 56 Q115 64 230 54 T460 58" stroke="#F4C7CF" strokeOpacity="0.65" strokeWidth="1.5" />
            {/* Animated ECG / flow pulse line */}
            <motion.path
              d="M0 36 H130 L146 36 L156 18 L168 54 L180 28 L190 36 H460"
              stroke="#C81422"
              strokeOpacity="0.34"
              strokeWidth="2"
              strokeDasharray="18 10"
              animate={{ strokeDashoffset: [0, -56] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'linear' }}
            />
            {/* Smoothly flowing biconcave red blood cells */}
            {FLOATING_CELLS.map((cell) => (
              <motion.g
                key={cell.id}
                initial={{ x: -30, y: cell.y, opacity: 0.9 }}
                animate={{
                  x: [-30, 490],
                  y: [cell.y - 3, cell.y + 4, cell.y - 3],
                  rotate: [-8, 12, -8],
                }}
                transition={{
                  x: { duration: cell.dur, repeat: Infinity, ease: 'linear', delay: cell.delay },
                  y: { duration: 2.2, repeat: Infinity, ease: 'easeInOut' },
                  rotate: { duration: 2.6, repeat: Infinity, ease: 'easeInOut' },
                }}
              >
                <ellipse cx="0" cy="0" rx={cell.rx} ry={cell.ry} fill="#C81422" />
                <ellipse cx="0" cy="0" rx={cell.rx * 0.56} ry={cell.ry * 0.45} fill="#8B0D1A" opacity="0.65" />
                <ellipse cx={-cell.rx * 0.25} cy={-cell.ry * 0.25} rx={cell.rx * 0.26} ry={cell.ry * 0.16} fill="#FCA5A5" opacity="0.7" />
              </motion.g>
            ))}
          </svg>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(['A', 'B', 'O', 'AB'] as const).map((group) => {
            const isSelected = activeGroup === group;
            return (
              <button
                key={group}
                type="button"
                onClick={() => setActiveGroup(group)}
                className={`relative py-2.5 rounded-lg flex items-center justify-center gap-1.5 font-mono text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#8B0D1A] text-white shadow-xs'
                    : 'bg-[#FDF2F4] dark:bg-[#24171A] text-[#8B0D1A] dark:text-[#FCA5A5] border border-[#F2D5DA] dark:border-[#45262C] hover:bg-[#FCE4E8] dark:hover:bg-[#311B20]'
                }`}
              >
                <Droplets className="w-3.5 h-3.5 shrink-0" />
                <span>Group {group}</span>
              </button>
            );
          })}
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={`${mode.id}-${activeGroup}`}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.16 }}
          className="rounded-xl bg-white dark:bg-[#141111] border border-[#EED9DC] dark:border-[#322426] px-4 py-3 text-xs sm:text-sm text-slate-700 dark:text-stone-300 leading-relaxed"
        >
          <span className="font-mono font-bold text-[#8B0D1A] dark:text-[#F87171] mr-1.5">
            Group {activeGroup}:
          </span>
          <span>{mode.tips[activeGroup]}</span>
        </motion.div>
      </AnimatePresence>
    </div>
  );
};

/**
 * Bottom Crimson Wave + Upturned Forearm & Hand IV Connection (matching reference image bottom-right).
 */
export const ForearmHandDestination: React.FC<{
  handPortRef: React.RefObject<HTMLDivElement | null>;
  onJoinClick: () => void;
}> = ({ handPortRef, onJoinClick }) => {
  return (
    <div className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-[#FFF9FA] via-[#FDECEF] to-[#FAD3DA] dark:from-[#1A1314] dark:via-[#231417] dark:to-[#2D1419] border border-[#F2D3D8] dark:border-[#3E2428] px-5 sm:px-10 pt-7 pb-8 min-h-[240px] flex flex-col md:flex-row md:items-center justify-between gap-6">
      {/* Subtle bottom crimson wave */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 120"
        preserveAspectRatio="none"
        className="pointer-events-none absolute bottom-0 inset-x-0 w-full h-16"
      >
        <path
          d="M0 45 C 280 95, 620 10, 920 55 C 1060 75, 1140 50, 1200 35 L 1200 120 L 0 120 Z"
          fill="#B91C1C"
          opacity="0.18"
        />
        <path
          d="M0 78 C 340 40, 740 105, 1200 62 L 1200 120 L 0 120 Z"
          fill="#991B1B"
          opacity="0.88"
        />
      </svg>

      <div className="relative z-10 space-y-3 max-w-xl pb-2 md:pb-8">
        <p className="text-xs font-mono font-semibold text-[#8B0D1A] dark:text-[#FCA5A5]">
          Safe Donor-to-Patient Connection
        </p>
        <h2 className="text-xl sm:text-2xl font-bold text-[#0B0B0B] dark:text-[#F4EFEA]">
          Medical Safety &amp; Privacy Notice
        </h2>
        <p className="text-sm text-slate-700 dark:text-stone-300 leading-relaxed">
          DonorHub connects nearby consenting donors and verified blood banks rapidly. It does not
          perform clinical cross-matching or eligibility screening—always verify directly with
          licensed medical professionals before transfusion.
        </p>
        <motion.button
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.98 }}
          type="button"
          onClick={onJoinClick}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#8B0D1A] hover:bg-[#670626] text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          <span>Join Network Today</span>
        </motion.button>
      </div>

      {/* Upturned Forearm & Hand Illustration receiving IV tube with 3 white adhesive strips */}
      <div className="relative z-10 shrink-0 self-end md:self-auto -mb-8 md:-mr-2 flex justify-end">
        <div className="relative w-[170px] sm:w-[195px]">
          <svg viewBox="0 0 200 265" className="w-full h-auto" fill="none">
            <defs>
              <linearGradient id="arm-skin" x1="70" y1="60" x2="145" y2="255" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#F5B895" />
                <stop offset="55%" stopColor="#EDA27B" />
                <stop offset="100%" stopColor="#DC855D" />
              </linearGradient>
            </defs>

            {/* Forearm & upturned hand reaching gently upward */}
            <path
              d="M72 265 L78 134 C78 122, 66 105, 58 92 C52 84, 60 76, 67 84 L79 98 L77 44 C77 36, 87 35, 88 44 L91 84 L95 26 C95 17, 106 17, 106 26 L106 82 L114 30 C115 21, 125 22, 124 31 L118 86 L130 46 C133 38, 142 41, 139 50 L127 104 C124 118, 122 130, 124 148 L138 265 Z"
              fill="url(#arm-skin)"
            />

            {/* Subtle palm crease & warmth */}
            <path d="M88 104 Q103 114 116 104" stroke="#D17852" strokeWidth="2.5" strokeLinecap="round" opacity="0.6" />
            <path d="M92 122 Q105 129 115 119" stroke="#D17852" strokeWidth="2" strokeLinecap="round" opacity="0.45" />

            {/* Crimson IV Line entering from top-left into taped catheter */}
            <path
              d="M28 8 C28 58, 72 98, 99 124 L99 208 C99 235, 135 232, 138 202 C140 180, 120 172, 114 192"
              stroke="#C81422"
              strokeWidth="4"
              strokeLinecap="round"
            />
            {/* Three clean white medical adhesive tapes (matching reference image) */}
            <rect x="86" y="138" width="26" height="12" rx="4" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
            <rect x="86" y="168" width="26" height="12" rx="4" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
            <rect x="91" y="200" width="24" height="12" rx="4" transform="rotate(-12 91 200)" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
          </svg>

          {/* Exact DOM anchor where the continuous SVG lifeline tube connects to the hand catheter */}
          <div
            ref={handPortRef}
            className="absolute top-[10px] left-[28px] w-2 h-2 pointer-events-none"
          />
        </div>
      </div>
    </div>
  );
};

/**
 * Animated 4.0°C Cold-Storage Blood Bank Lab Illustration (for BloodBanksPage).
 */
export const ColdStorageLabIllustration: React.FC = () => {
  return (
    <div className="relative w-full h-full min-h-[210px] sm:min-h-[250px] bg-gradient-to-br from-[#FFF9FA] to-[#FCECEF] dark:from-[#1B1315] dark:to-[#281518] p-4 sm:p-5 flex flex-col justify-between overflow-hidden select-none">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#8B0D1A] dark:text-[#FCA5A5]">
          <ThermometerSnowflake className="w-4 h-4" />
          <span>4.0°C Cold-Storage Lab</span>
        </span>
        <span className="text-slate-500 dark:text-stone-400">Auto-Expiry Guard</span>
      </div>

      <div className="my-2 flex items-center justify-center gap-4">
        {/* Glass cold-storage cabinet with swaying glossy blood bags */}
        <div className="rounded-xl bg-white/95 dark:bg-[#141111]/95 border border-[#EED9DC] dark:border-[#3A272A] px-4 sm:px-5 py-3.5 shadow-sm flex items-center gap-2.5 sm:gap-3.5">
          {['O-', 'A+', 'B+', 'AB+'].map((grp, idx) => (
            <motion.div
              key={grp}
              animate={{ rotate: [-2.5, 2.5, -2.5] }}
              transition={{ duration: 3.4 + idx * 0.4, repeat: Infinity, ease: 'easeInOut' }}
              style={{ transformOrigin: 'top center' }}
              className="flex flex-col items-center"
            >
              <div className="w-0.5 h-3 bg-slate-300 dark:bg-stone-600" />
              <div className="w-9 sm:w-10 h-12 sm:h-13 rounded-lg bg-gradient-to-b from-[#EF4444] to-[#991B1B] border-2 border-white dark:border-stone-800 shadow-sm flex items-center justify-center">
                <span className="text-[10px] font-mono font-bold text-white">{grp}</span>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      <p className="text-[11px] text-slate-600 dark:text-stone-300 text-center">
        Expired units are automatically excluded from public inventory counts.
      </p>
    </div>
  );
};

/**
 * Pulsing Radar Scout Banner (for FindBloodPage).
 */
export const RadarScoutBanner: React.FC<{
  bloodGroup: BloodGroup;
  searching: boolean;
  resultCount: number | null;
}> = ({ bloodGroup, searching, resultCount }) => {
  return (
    <div className="rounded-xl bg-[#FDF6F7] dark:bg-[#1B1415] border border-[#F2DFE2] dark:border-[#352427] px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
      <div className="flex items-center gap-3 sm:gap-4 min-w-0">
        <div className="relative w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center shrink-0">
          <motion.span
            animate={{ scale: searching ? [0.7, 1.5] : [0.85, 1.25], opacity: [0.65, 0] }}
            transition={{ duration: searching ? 1.1 : 2.4, repeat: Infinity, ease: 'easeOut' }}
            className="absolute inset-0 rounded-full border-2 border-[#B91C1C]"
          />
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white dark:bg-[#141111] border border-[#EED9DC] dark:border-[#3B2A2D] flex items-center justify-center">
            <Search className="w-4 h-4 text-[#8B0D1A] dark:text-[#F87171]" />
          </div>
        </div>
        <div className="min-w-0">
          <p className="text-xs font-mono font-semibold text-[#8B0D1A] dark:text-[#FCA5A5]">
            {searching
              ? `Scouting Nearest ${bloodGroup} Donors...`
              : resultCount !== null
                ? `Found ${resultCount} Nearest Eligible ${bloodGroup} Match(es)`
                : `Ready to Scout Nearest 10 ${bloodGroup} Donors`}
          </p>
          <p className="text-xs text-slate-600 dark:text-stone-300">
            Haversine coordinate sorting · Approximate ~500m privacy zones · Direct Call consent
          </p>
        </div>
      </div>

      <div className="relative flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-white dark:bg-[#141111] border border-[#EED9DC] dark:border-[#3B2A2D] shadow-2xs shrink-0">
        {searching && (
          <motion.span
            animate={{ scale: [1, 1.35], opacity: [0.45, 0] }}
            transition={{ duration: 1.0, repeat: Infinity, ease: 'easeOut' }}
            className="absolute inset-0 rounded-xl border-2 border-[#8B0D1A]"
          />
        )}
        <span className="font-mono text-sm font-extrabold text-[#8B0D1A] dark:text-[#F87171]">{bloodGroup}</span>
      </div>
    </div>
  );
};

/**
 * Privacy & Safety Shield Banner (for AboutPage).
 */
export const PrivacyShieldBanner: React.FC = () => (
  <div className="rounded-2xl bg-[#FDF6F7] dark:bg-[#1B1415] border border-[#F2DFE2] dark:border-[#352427] p-5 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
    <div className="space-y-2 max-w-xl">
      <p className="text-xs font-mono font-semibold text-[#8B0D1A] dark:text-[#FCA5A5]">
        Privacy &amp; Clinical Boundaries
      </p>
      <h2 className="text-lg sm:text-xl font-bold text-[#0B0B0B] dark:text-[#F4EFEA]">
        Protected Zones, Consent-Controlled Calling
      </h2>
      <p className="text-sm text-slate-600 dark:text-stone-300 leading-relaxed">
        Exact donor home addresses never appear in search listings, and direct phone calling unlocks
        only when an individual donor grants explicit consent.
      </p>
    </div>

    <div className="relative w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center shrink-0">
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 12, repeat: Infinity, ease: 'linear' }}
        className="absolute inset-0 rounded-full border border-dashed border-[#D9828D] dark:border-[#7F1D1D]"
      />
      <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#8B0D1A] text-white flex items-center justify-center shadow-lg">
        <ShieldCheck className="w-7 h-7 sm:w-8 sm:h-8" />
      </div>
    </div>
  </div>
);
