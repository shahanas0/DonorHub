import React from 'react';
import { AnimatePresence, motion } from 'motion/react';

interface PageTransitionOverlayProps {
  visible: boolean;
  slow?: boolean;
}

export const PageTransitionOverlay: React.FC<PageTransitionOverlayProps> = ({
  visible,
  slow = false,
}) => {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="page-transition-curtain"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: slow ? 0.48 : 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#F5F2ED]/96 dark:bg-[#0E0D0D]/96 text-[#0B0B0B] dark:text-[#F4EFEA] backdrop-blur-sm pointer-events-none select-none"
          aria-hidden="true"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.02 }}
            transition={{ duration: slow ? 0.55 : 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="w-64 sm:w-84 flex flex-col items-center gap-3"
          >
            <svg
              viewBox="0 0 360 220"
              className="w-full h-auto overflow-visible"
              fill="none"
            >
              {/* Left Arm & Hand (slides gently from left) */}
              <motion.g
                initial={{ x: -14, opacity: 0.5 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ duration: slow ? 0.6 : 0.28, ease: [0.16, 1, 0.3, 1] }}
              >
                {/* Upper & lower left forearm */}
                <path
                  d="M22 104 L144 134 C158 137 170 132 182 136 C192 139 194 146 184 150 C174 154 162 150 156 154"
                  stroke="currentColor"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M22 136 L124 160 C130 162 132 169 138 172"
                  stroke="currentColor"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Curled fingers on clasp */}
                <path
                  d="M138 164 C143 158 151 161 148 168 C145 174 137 171 138 164 Z"
                  className="fill-[#F5F2ED] dark:fill-[#0E0D0D]"
                  stroke="currentColor"
                  strokeWidth="2.8"
                />
                <path
                  d="M147 170 C152 164 160 167 157 174 C154 180 146 177 147 170 Z"
                  className="fill-[#F5F2ED] dark:fill-[#0E0D0D]"
                  stroke="currentColor"
                  strokeWidth="2.8"
                />
                <path
                  d="M156 175 C161 169 169 172 166 179 C163 185 155 182 156 175 Z"
                  className="fill-[#F5F2ED] dark:fill-[#0E0D0D]"
                  stroke="currentColor"
                  strokeWidth="2.8"
                />
                {/* Left medical bandage patch */}
                <g transform="translate(68 126) rotate(14)">
                  <rect
                    x="-11"
                    y="-19"
                    width="22"
                    height="38"
                    rx="7"
                    className="fill-[#F5F2ED] dark:fill-[#1A1717]"
                    stroke="currentColor"
                    strokeWidth="2.8"
                  />
                  <rect
                    x="-6"
                    y="-6"
                    width="12"
                    height="12"
                    rx="2"
                    fill="currentColor"
                    fillOpacity="0.12"
                    stroke="currentColor"
                    strokeWidth="2"
                  />
                  <circle cx="0" cy="-12" r="1.4" fill="currentColor" />
                  <circle cx="-4" cy="-11" r="1.1" fill="currentColor" />
                  <circle cx="4" cy="-11" r="1.1" fill="currentColor" />
                  <circle cx="0" cy="12" r="1.4" fill="currentColor" />
                  <circle cx="-4" cy="11" r="1.1" fill="currentColor" />
                  <circle cx="4" cy="11" r="1.1" fill="currentColor" />
                </g>
              </motion.g>

              {/* Right Arm & Hand (slides gently from right) */}
              <motion.g
                initial={{ x: 14, opacity: 0.5 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ duration: slow ? 0.6 : 0.28, ease: [0.16, 1, 0.3, 1] }}
              >
                {/* Upper & lower right forearm + clasping hand */}
                <path
                  d="M338 104 L216 134 C202 137 188 133 176 138 C166 142 168 152 178 153 C188 154 196 150 202 154"
                  stroke="currentColor"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M338 136 L236 160 C228 162 222 170 212 174 C202 178 188 182 174 182 C168 182 165 178 168 174"
                  stroke="currentColor"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Palm finger crease lines */}
                <path
                  d="M174 166 L190 179 M183 161 L200 176 M192 157 L209 171"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                {/* Right medical bandage patch */}
                <g transform="translate(292 126) rotate(-14)">
                  <rect
                    x="-11"
                    y="-19"
                    width="22"
                    height="38"
                    rx="7"
                    className="fill-[#F5F2ED] dark:fill-[#1A1717]"
                    stroke="currentColor"
                    strokeWidth="2.8"
                  />
                  <rect
                    x="-6"
                    y="-6"
                    width="12"
                    height="12"
                    rx="2"
                    fill="currentColor"
                    fillOpacity="0.12"
                    stroke="currentColor"
                    strokeWidth="2"
                  />
                  <circle cx="0" cy="-12" r="1.4" fill="currentColor" />
                  <circle cx="-4" cy="-11" r="1.1" fill="currentColor" />
                  <circle cx="4" cy="-11" r="1.1" fill="currentColor" />
                  <circle cx="0" cy="12" r="1.4" fill="currentColor" />
                  <circle cx="-4" cy="11" r="1.1" fill="currentColor" />
                  <circle cx="4" cy="11" r="1.1" fill="currentColor" />
                </g>
              </motion.g>

              {/* Continuous Crimson Line connecting both arms via a Heart Loop */}
              <motion.path
                d="M 74 128 C 122 140, 158 124, 180 103 C 206 80, 232 62, 224 38 C 216 18, 192 16, 178 32 C 173 39, 174 49, 180 49 C 186 49, 187 39, 182 32 C 168 16, 144 18, 136 38 C 128 62, 154 80, 180 103 C 202 124, 238 140, 286 128"
                className="stroke-[#8B0D1A] dark:stroke-[#EF4444]"
                strokeWidth="3.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0, opacity: 0.4 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{
                  duration: slow ? 0.95 : 0.46,
                  delay: slow ? 0.16 : 0.08,
                  ease: [0.16, 1, 0.3, 1],
                }}
              />
            </svg>

            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: slow ? 0.45 : 0.25, delay: slow ? 0.45 : 0.14 }}
              className="text-center space-y-0.5"
            >
              <p className="text-sm font-display font-semibold tracking-wide text-[#0B0B0B] dark:text-[#F4EFEA]">
                Donor<span className="text-[#8B0D1A] dark:text-[#F87171]">Hub</span>
              </p>
              <p className="text-xs text-slate-600 dark:text-stone-400 font-medium tracking-normal">
                Connecting Donors. Saving Lives.
              </p>
            </motion.div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
