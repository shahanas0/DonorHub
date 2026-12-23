import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Building2,
  Clock,
  Droplet,
  ExternalLink,
  Heart,
  HeartPulse,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  ColdStorageLabIllustration,
  ContinuousLifelineOverlay,
  ForearmHandDestination,
  HeroBloodBagScene,
  NetworkFlowStage,
  PrivacyShieldBanner,
  RadarScoutBanner,
} from '../components/BloodIllustrations.tsx';
import { BloodBankMap, DonorMap } from '../components/Maps.tsx';
import { LocationPicker } from '../components/LocationPicker.tsx';
import { optionalAuthFetch, authFetch } from '../lib/firebase.ts';
import { scrollToElement } from '../lib/scroll.ts';
import {
  BLOOD_GROUPS,
  type AuthUser,
  type BloodGroup,
  type DonorMatch,
  type LocationData,
  type NearbyBloodBank,
} from '../types/donorhub.ts';
import type { AppRoute } from '../components/TopNav.tsx';

const COMPATIBILITY_MAP: Record<
  BloodGroup,
  { donateTo: string[]; receiveFrom: string[]; note: string }
> = {
  'O-': {
    donateTo: ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
    receiveFrom: ['O-'],
    note: 'Universal red cell donor; critical for emergency trauma dispatch when patient typing is pending.',
  },
  'O+': {
    donateTo: ['O+', 'A+', 'B+', 'AB+'],
    receiveFrom: ['O-', 'O+'],
    note: 'Most frequently requested group across regional surgical and trauma wards.',
  },
  'A-': {
    donateTo: ['A-', 'A+', 'AB-', 'AB+'],
    receiveFrom: ['O-', 'A-'],
    note: 'Essential Rh-negative reserve for A-negative and AB-negative recipients.',
  },
  'A+': {
    donateTo: ['A+', 'AB+'],
    receiveFrom: ['O-', 'O+', 'A-', 'A+'],
    note: 'High-demand group supported by wide regional donor availability.',
  },
  'B-': {
    donateTo: ['B-', 'B+', 'AB-', 'AB+'],
    receiveFrom: ['O-', 'B-'],
    note: 'Specialized Rh-negative supply; rapid nearest-10 donor matching speeds fulfillment.',
  },
  'B+': {
    donateTo: ['B+', 'AB+'],
    receiveFrom: ['O-', 'O+', 'B-', 'B+'],
    note: 'Key regional match for B-positive and AB-positive inpatient transfusions.',
  },
  'AB-': {
    donateTo: ['AB-', 'AB+'],
    receiveFrom: ['O-', 'A-', 'B-', 'AB-'],
    note: 'Rare group where verified blood bank cold-storage reserves complement live donor search.',
  },
  'AB+': {
    donateTo: ['AB+'],
    receiveFrom: ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
    note: 'Universal red cell recipient; DonorHub still matches exact-group donors first.',
  },
};

const AnimatedNumber: React.FC<{ value: number | undefined }> = ({ value }) => {
  const [display, setDisplay] = useState<number>(0);

  useEffect(() => {
    if (value === undefined) return;
    const duration = 650;
    const start = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(value * eased));
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      }
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  if (value === undefined) return <>—</>;
  return <>{display}</>;
};

interface OverviewStats {
  totalDonors: number;
  availableDonors: number;
  verifiedBanks: number;
  totalBanks: number;
  activeRequests: number;
  fulfilledRequests: number;
  reportedUnitsAvailable: number;
}

export const HomePage: React.FC<{
  onNavigate: (r: AppRoute) => void;
  onSelectBloodGroup?: (bg: BloodGroup) => void;
}> = ({ onNavigate, onSelectBloodGroup }) => {
  const homeRef = useRef<HTMLDivElement | null>(null);
  const bagPortRef = useRef<HTMLDivElement | null>(null);
  const impactAnchorRef = useRef<HTMLDivElement | null>(null);
  const handPortRef = useRef<HTMLDivElement | null>(null);

  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<BloodGroup>('O+');

  useEffect(() => {
    fetch('/api/public/overview')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setStats(data);
      })
      .catch(() => {});
  }, []);

  const compat = COMPATIBILITY_MAP[selectedGroup];

  const handleDispatchGroup = () => {
    if (onSelectBloodGroup) {
      onSelectBloodGroup(selectedGroup);
    } else {
      onNavigate('/find-blood');
    }
  };

  return (
    <div ref={homeRef} className="relative space-y-10 sm:space-y-14 pb-10 sm:pb-12 overflow-x-clip">
      <ContinuousLifelineOverlay
        containerRef={homeRef}
        bagPortRef={bagPortRef}
        impactAnchorRef={impactAnchorRef}
        handPortRef={handPortRef}
      />

      {/* 1. Hero Section matching reference layout */}
      <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-4 sm:pt-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 space-y-4 sm:space-y-6"
          >
            <h1
              className="font-display font-bold tracking-tight text-[#0B0B0B] dark:text-[#F4EFEA] leading-[1.08]"
              style={{ fontSize: 'clamp(1.95rem, 4.3vw, 3.65rem)', textWrap: 'balance' }}
            >
              <span className="text-[#0B0B0B] dark:text-[#F4EFEA]">Donor</span>
              <span className="text-[#B91C1C] dark:text-[#F87171]">Hub</span>
              <br />
              Together for a
              <br />
              <span className="text-[#B91C1C] dark:text-[#F87171]">Healthier</span> Tomorrow
            </h1>

            <p className="text-sm sm:text-base text-slate-700 dark:text-stone-300 leading-relaxed max-w-lg">
              Be a donor, find a donor, or support those in need. Locate the nearest 10 eligible
              blood donors by exact blood group and confirmed coordinates with consent-protected
              direct calling.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <motion.button
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => onNavigate('/find-blood')}
                className="inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 sm:py-3 rounded-full bg-[#B91C1C] hover:bg-[#8B0D1A] text-white text-xs sm:text-sm font-semibold shadow-[0_10px_24px_rgba(185,28,28,0.24)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Find Donors</span>
                <ArrowRight className="w-4 h-4" />
              </motion.button>
              <motion.button
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => onNavigate('/register')}
                className="inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 sm:py-3 rounded-full border border-[#D8C5C8] dark:border-[#3A2D2F] bg-white dark:bg-[#191616] hover:bg-[#FDF2F4] dark:hover:bg-[#26191C] text-[#0B0B0B] dark:text-[#F4EFEA] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Donate Blood</span>
              </motion.button>
            </div>
          </motion.div>

          <div className="lg:col-span-6">
            <HeroBloodBagScene
              selectedGroup={selectedGroup}
              bagPortRef={bagPortRef}
            />
          </div>
        </div>
      </section>

      {/* 2. 4-Card Soft Blush Feature Grid */}
      <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          {[
            {
              icon: Droplet,
              title: 'Be a Donor',
              desc: 'Your donation can save multiple lives across your community.',
              route: '/register' as AppRoute,
            },
            {
              icon: Search,
              title: 'Find Donors',
              desc: 'Locate up to 10 nearest eligible matching donors quickly.',
              route: '/find-blood' as AppRoute,
            },
            {
              icon: Building2,
              title: 'Blood Banks',
              desc: 'Check verified nearby blood bank stock and directions.',
              route: '/blood-banks' as AppRoute,
            },
            {
              icon: Users,
              title: 'Build a Community',
              desc: 'Donors, hospitals, and administrators coordinating together.',
              route: '/how-it-works' as AppRoute,
            },
          ].map((item, idx) => (
            <motion.button
              key={item.title}
              type="button"
              onClick={() => onNavigate(item.route)}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.24, delay: idx * 0.04 }}
              whileHover={{ y: -3 }}
              className="text-left rounded-2xl bg-[#FDF2F4]/95 dark:bg-[#1A1315] hover:bg-[#FCE8EC] dark:hover:bg-[#24181B] border border-[#F5D6DC] dark:border-[#382327] p-4 sm:p-5 space-y-2.5 transition-colors cursor-pointer shadow-xs"
            >
              <div className="w-9 h-9 rounded-xl bg-white dark:bg-[#120E0F] border border-[#F5D6DC] dark:border-[#3E272B] text-[#B91C1C] dark:text-[#F87171] flex items-center justify-center">
                <item.icon className="w-4 h-4" />
              </div>
              <h2 className="text-base font-bold text-[#0B0B0B] dark:text-[#F4EFEA]">{item.title}</h2>
              <p className="text-xs text-slate-600 dark:text-stone-300 leading-relaxed">{item.desc}</p>
            </motion.button>
          ))}
        </div>
      </section>

      {/* 3. How It Works? 3-Step Flow */}
      <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6">
        <div className="rounded-2xl bg-white/95 dark:bg-[#171515]/95 border border-[#EDE3E5] dark:border-[#2E2627] p-5 sm:p-8 lg:p-9 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center">
          <div className="lg:col-span-4 space-y-3">
            <div className="w-9 h-1 rounded-full bg-[#B91C1C]" />
            <h2 className="text-xl sm:text-3xl font-bold tracking-tight text-[#0B0B0B] dark:text-[#F4EFEA]">
              How It <span className="text-[#B91C1C] dark:text-[#F87171]">Works?</span>
            </h2>
            <p className="text-sm text-slate-600 dark:text-stone-300">Simple steps to make a big difference.</p>
            <button
              type="button"
              onClick={() => onNavigate('/how-it-works')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#B91C1C] hover:bg-[#8B0D1A] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <span>Learn More</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-6 items-start">
            {[
              {
                icon: UserPlus,
                title: '1. Register',
                desc: 'Create your account and confirm your location in minutes.',
              },
              {
                icon: Droplet,
                title: '2. Donate / Request',
                desc: 'Toggle donor availability or publish urgent blood requests.',
              },
              {
                icon: HeartPulse,
                title: '3. Get Connected',
                desc: 'Match with nearest donors or verified blood bank stock.',
              },
            ].map((step) => (
              <div key={step.title} className="flex flex-col items-center text-center space-y-2.5">
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#FDF2F4] dark:bg-[#251619] border border-[#F5D0D6] dark:border-[#46252A] text-[#B91C1C] dark:text-[#F87171] flex items-center justify-center shadow-xs">
                  <step.icon className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>
                <h3 className="text-sm font-bold text-[#0B0B0B] dark:text-[#F4EFEA]">{step.title}</h3>
                <p className="text-xs text-slate-600 dark:text-stone-300 leading-relaxed max-w-55">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Our Impact Soft Blush Gradient Band (Heart Loop Lifeline Anchor) */}
      <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6">
        <div className="relative rounded-2xl bg-linear-to-r from-[#FDF2F4] via-[#FCE7EC] to-[#FADCE2] dark:from-[#1B1315] dark:via-[#231417] dark:to-[#2B151A] border border-[#F4CCD4] dark:border-[#3D2429] px-4 sm:px-10 py-6 sm:py-7 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-center">
          <div className="lg:col-span-3 space-y-1.5">
            <div className="w-9 h-1 rounded-full bg-[#B91C1C]" />
            <h2 className="text-xl sm:text-2xl font-bold text-[#0B0B0B] dark:text-[#F4EFEA]">
              Our <span className="text-[#B91C1C] dark:text-[#F87171]">Impact</span>
            </h2>
            <p className="text-xs text-slate-600 dark:text-stone-300">Together, we&apos;re making a difference.</p>
          </div>

          <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-0 sm:divide-x divide-[#E8BFC6] dark:divide-[#462B30]">
            <div className="rounded-xl bg-white/55 sm:bg-transparent dark:bg-[#141111]/55 sm:dark:bg-transparent py-3 px-2 sm:py-0 sm:px-4 text-center space-y-1">
              <p className="text-xl sm:text-3xl font-bold font-mono tabular-nums text-[#B91C1C] dark:text-[#F87171]">
                <AnimatedNumber value={stats?.availableDonors} />
              </p>
              <p className="text-[11px] sm:text-xs font-medium text-slate-700 dark:text-stone-300">Available Donors</p>
            </div>
            <div className="rounded-xl bg-white/55 sm:bg-transparent dark:bg-[#141111]/55 sm:dark:bg-transparent py-3 px-2 sm:py-0 sm:px-4 text-center space-y-1">
              <p className="text-xl sm:text-3xl font-bold font-mono tabular-nums text-[#B91C1C] dark:text-[#F87171]">
                {stats ? (
                  <>
                    <AnimatedNumber value={stats.verifiedBanks} /> / {stats.totalBanks}
                  </>
                ) : (
                  '—'
                )}
              </p>
              <p className="text-[11px] sm:text-xs font-medium text-slate-700 dark:text-stone-300">Verified Blood Banks</p>
            </div>
            <div className="rounded-xl bg-white/55 sm:bg-transparent dark:bg-[#141111]/55 sm:dark:bg-transparent py-3 px-2 sm:py-0 sm:px-4 text-center space-y-1">
              <p className="text-xl sm:text-3xl font-bold font-mono tabular-nums text-[#B91C1C] dark:text-[#F87171]">
                <AnimatedNumber value={stats?.activeRequests} />
              </p>
              <p className="text-[11px] sm:text-xs font-medium text-slate-700 dark:text-stone-300">Active Requests</p>
            </div>
            <div className="rounded-xl bg-white/55 sm:bg-transparent dark:bg-[#141111]/55 sm:dark:bg-transparent py-3 px-2 sm:py-0 sm:px-4 text-center space-y-1">
              <p className="text-xl sm:text-3xl font-bold font-mono tabular-nums text-[#B91C1C] dark:text-[#F87171]">
                <AnimatedNumber value={stats?.reportedUnitsAvailable} />
              </p>
              <p className="text-[11px] sm:text-xs font-medium text-slate-700 dark:text-stone-300">Units In Stock</p>
            </div>
          </div>

          {/* Anchor point for the continuous lifeline heart loop on lg+ */}
          <div className="hidden lg:flex lg:col-span-1 justify-end">
            <div ref={impactAnchorRef} className="w-4 h-4 pointer-events-none" />
          </div>
        </div>
      </section>

      {/* 5. Animated Red-Cell Network Flow + Blood Group Compatibility Guide */}
      <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
          <div className="lg:col-span-6">
            <NetworkFlowStage />
          </div>

          <div className="lg:col-span-6 rounded-2xl bg-white/95 dark:bg-[#171515]/95 border border-[#EDE3E5] dark:border-[#2E2627] p-4 sm:p-6 lg:p-7 flex flex-col justify-between gap-4 sm:gap-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-mono font-semibold text-[#8B0D1A] dark:text-[#F87171]">
                    Blood Group Compatibility
                  </p>
                  <h2 className="text-base sm:text-lg font-bold text-[#0B0B0B] dark:text-[#F4EFEA] mt-0.5">
                    Select a Group to Preview &amp; Search
                  </h2>
                </div>
                <div className="relative flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-[#FDF2F4] dark:bg-[#251619] border border-[#F2D5DA] dark:border-[#46252A] shrink-0">
                  <motion.span
                    key={selectedGroup}
                    initial={{ scale: 0.8, opacity: 0.4 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                    className="font-mono text-sm font-extrabold text-[#8B0D1A] dark:text-[#F87171]"
                  >
                    {selectedGroup}
                  </motion.span>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {BLOOD_GROUPS.map((bg) => {
                  const isSelected = selectedGroup === bg;
                  return (
                    <button
                      key={bg}
                      type="button"
                      onClick={() => setSelectedGroup(bg)}
                      className={`relative py-2 rounded-lg font-mono text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                        isSelected
                          ? 'text-white'
                          : 'bg-[#FDF2F4] dark:bg-[#24171A] hover:bg-[#FCE4E8] dark:hover:bg-[#311B20] text-[#0B0B0B] dark:text-[#F4EFEA] border border-[#F5D6DC] dark:border-[#45262C]'
                      }`}
                    >
                      {isSelected && (
                        <motion.span
                          layoutId="home-bloodgroup-pill"
                          transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                          className="absolute inset-0 rounded-lg bg-[#8B0D1A]"
                        />
                      )}
                      <span className="relative z-10">{bg}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={selectedGroup}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18 }}
                className="rounded-xl bg-[#FDF6F7] dark:bg-[#1E1517] border border-[#F2DFE2] dark:border-[#382528] p-4 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p className="text-[11px] font-medium text-slate-500 dark:text-stone-400">Can Donate Red Cells To</p>
                    <p className="font-mono text-xs font-bold text-[#0B0B0B] dark:text-[#F4EFEA] mt-1">
                      {compat.donateTo.join(' · ')}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-slate-500 dark:text-stone-400">Can Receive Red Cells From</p>
                    <p className="font-mono text-xs font-bold text-[#0B0B0B] dark:text-[#F4EFEA] mt-1">
                      {compat.receiveFrom.join(' · ')}
                    </p>
                  </div>
                </div>
                <div className="pt-2 border-t border-[#EED9DC] dark:border-[#382528] flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-slate-600 dark:text-stone-300 max-w-xs">{compat.note}</p>
                  <button
                    type="button"
                    onClick={handleDispatchGroup}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#8B0D1A] hover:bg-[#670626] text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>Find {selectedGroup} Donors</span>
                  </button>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* 6. 3-Column Platform Guarantees (clean editorial proof cards) */}
      <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
        <div className="space-y-1">
          <div className="w-8 h-1 rounded-full bg-[#B91C1C]" />
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0B0B0B] dark:text-[#F4EFEA]">
            Built for Fast <span className="text-[#B91C1C] dark:text-[#F87171]">Coordination</span> &amp; Privacy
          </h2>
          <p className="text-xs text-slate-600 dark:text-stone-300">Clinical safeguards engineered into every search.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {[
            {
              title: 'Nearest 10 Exact-Group Matching',
              body: 'Filters active donors matching the exact requested blood group and sorts closest first via confirmed coordinates—never exposing home street addresses.',
              tag: 'Spatial Matching · ~500m Privacy Zones',
            },
            {
              title: 'Consent-Controlled Direct Calling',
              body: 'Phone numbers stay hidden from unauthenticated listings. Authorized requesters see a direct dialer link only when a donor permits phone sharing.',
              tag: 'Donor Consent · Direct Dialer',
            },
            {
              title: '42-Hour Expiry & Cold-Storage Audit',
              body: 'Emergency requests expire automatically at 42 hours and expired blood bank inventory is excluded from public stock totals.',
              tag: 'Automated Hygiene · Audit Trail',
            },
          ].map((card) => (
            <div
              key={card.title}
              className="rounded-2xl bg-white/95 dark:bg-[#171515]/95 border border-[#EDE3E5] dark:border-[#2E2627] p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-xs"
            >
              <div className="space-y-2">
                <p className="text-xs font-mono font-semibold text-[#B91C1C] dark:text-[#F87171]">{card.tag}</p>
                <h3 className="text-base font-bold text-[#0B0B0B] dark:text-[#F4EFEA]">{card.title}</h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-stone-300 leading-relaxed">{card.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 7. Crimson Banner CTA matching reference */}
      <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6">
        <div className="rounded-2xl bg-linear-to-r from-[#8B0D1A] via-[#A61121] to-[#670626] dark:from-[#6F0A14] dark:via-[#800D1A] dark:to-[#4B051C] text-white px-5 sm:px-10 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5 shadow-[0_14px_32px_rgba(139,13,26,0.22)]">
          <div className="flex items-center gap-4">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-white text-[#B91C1C] flex items-center justify-center shrink-0">
              <Heart className="w-5 h-5 sm:w-6 sm:h-6 fill-[#B91C1C]" />
            </div>
            <div className="border-l border-white/25 pl-4 space-y-0.5">
              <h2 className="text-base sm:text-xl font-bold text-white">
                Be the Reason Someone Lives
              </h2>
              <p className="text-xs sm:text-sm text-white/85">
                Register as a donor, search nearby blood banks, or coordinate urgent hospital requests.
              </p>
            </div>
          </div>
          <motion.button
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.98 }}
            type="button"
            onClick={() => onNavigate('/register')}
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-white hover:bg-[#FDF2F4] text-[#8B0D1A] text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Donate Now</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </motion.button>
        </div>
      </section>

      {/* 8. Forearm & Hand IV Connection + Medical Safety Notice */}
      <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6">
        <ForearmHandDestination
          handPortRef={handPortRef}
          onJoinClick={() => onNavigate('/login')}
        />
      </section>
    </div>
  );
};

export const FindBloodPage: React.FC<{
  user: AuthUser | null;
  defaultLocation?: LocationData | null;
  initialBloodGroup?: BloodGroup;
  onNavigate: (r: AppRoute) => void;
}> = ({ user, defaultLocation, initialBloodGroup = 'O+', onNavigate }) => {
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>(initialBloodGroup);
  const [location, setLocation] = useState<LocationData>(
    defaultLocation ?? {
      country: '',
      state: '',
      district: '',
      city: '',
      locality: '',
      address: '',
      latitude: null,
      longitude: null,
    },
  );
  const [locationConfirmed, setLocationConfirmed] = useState<boolean>(
    Boolean(defaultLocation?.latitude !== null && defaultLocation?.latitude !== undefined),
  );
  const [donors, setDonors] = useState<DonorMatch[]>([]);
  const [authorizedForContact, setAuthorizedForContact] = useState(false);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pingNotice, setPingNotice] = useState('');
  const [requestingDonorId, setRequestingDonorId] = useState<number | null>(null);
  const [requestedDonorIds, setRequestedDonorIds] = useState<number[]>([]);

  const resultsRef = useRef<HTMLDivElement | null>(null);
  const errorRef = useRef<HTMLDivElement | null>(null);
  const pingNoticeRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setBloodGroup(initialBloodGroup);
  }, [initialBloodGroup]);

  const handleSearch = async () => {
    setError('');
    setPingNotice('');
    if (!locationConfirmed || location.latitude === null || location.longitude === null) {
      setError('Please detect, select on the map, and confirm your search location first.');
      scrollToElement(errorRef.current, 60);
      return;
    }

    setLoading(true);
    try {
      const resp = await optionalAuthFetch(
        `/api/donors/search?bloodGroup=${encodeURIComponent(bloodGroup)}&lat=${location.latitude}&lng=${location.longitude}`,
      );
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'Unable to search donors.');
        scrollToElement(errorRef.current, 60);
        return;
      }
      setDonors(data.donors || []);
      setAuthorizedForContact(Boolean(data.authorizedForContact));
      setSearched(true);
      scrollToElement(resultsRef.current, 90);
    } catch {
      setError('Network error while searching nearby donors.');
      scrollToElement(errorRef.current, 60);
    } finally {
      setLoading(false);
    }
  };

  const handleRequestDonor = async (donor: DonorMatch) => {
    setPingNotice('');
    setRequestingDonorId(donor.donorUserId);
    try {
      const area = location.locality || location.city || donor.locality || donor.city;
      const resp = await authFetch('/api/requester/requests/ping-donor', {
        method: 'POST',
        body: JSON.stringify({
          donorUserId: donor.donorUserId,
          bloodGroup: donor.bloodGroup,
          message: `Urgent ${donor.bloodGroup} donation inquiry near ${area}.`,
          hospitalOrLocationName: area ? `Direct Inquiry near ${area}` : undefined,
          address: location.address,
          district: location.district,
          city: location.city,
          locality: location.locality,
          latitude: location.latitude,
          longitude: location.longitude,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setPingNotice(data.error || 'Could not notify donor.');
        scrollToElement(pingNoticeRef.current, 60);
        return;
      }
      setRequestedDonorIds((prev) =>
        prev.includes(donor.donorUserId) ? prev : [...prev, donor.donorUserId],
      );
      setPingNotice(
        data.message ||
          `Request sent to ${donor.displayName} and logged under your requests.`,
      );
      scrollToElement(pingNoticeRef.current, 60);
    } catch {
      setPingNotice('Sign in to send direct donor requests.');
      scrollToElement(pingNoticeRef.current, 60);
    } finally {
      setRequestingDonorId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-6 sm:py-8 space-y-6 sm:space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5DFD5] dark:border-[#2C2727] pb-5 sm:pb-6">
        <div>
          <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-[#0B0B0B] dark:text-[#F4EFEA]">
            Find Nearest Eligible Donors
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-stone-300 mt-1">
            Exact blood group matching returning up to 10 closest available donors from your confirmed coordinates.
          </p>
        </div>
        {!user && (
          <button
            type="button"
            onClick={() => onNavigate('/login')}
            className="px-4 py-2 rounded-lg border border-[#D8D0C5] dark:border-[#3A3232] bg-white dark:bg-[#191616] hover:bg-[#EAE4DC] dark:hover:bg-[#252020] text-xs font-medium text-[#0B0B0B] dark:text-[#F4EFEA] whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
          >
            Sign In to Unlock Call Access
          </button>
        )}
      </div>

      {/* Blood Group Segmented Selector + Search Action */}
      <div className="bg-white dark:bg-[#171515] border border-[#E5DFD5] dark:border-[#2C2727] rounded-xl p-4 sm:p-5 space-y-4 sm:space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-700 dark:text-stone-300">
              Select Exact Required Blood Group
            </span>
            <div className="flex flex-wrap gap-1.5">
              {BLOOD_GROUPS.map((bg) => {
                const active = bloodGroup === bg;
                return (
                  <button
                    key={bg}
                    type="button"
                    onClick={() => setBloodGroup(bg)}
                    className={`relative px-3 sm:px-3.5 py-2 rounded-lg text-xs sm:text-sm font-mono font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'text-white'
                        : 'bg-[#F5F2ED] dark:bg-[#231F1F] text-[#0B0B0B] dark:text-[#F4EFEA] hover:bg-[#EAE4DC] dark:hover:bg-[#2E2929]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="find-blood-group-pill"
                        transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                        className="absolute inset-0 rounded-lg bg-[#8B0D1A]"
                      />
                    )}
                    <span className="relative z-10">{bg}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <motion.button
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.98 }}
            type="button"
            onClick={handleSearch}
            disabled={loading}
            className="inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 sm:py-3 rounded-lg bg-[#8B0D1A] hover:bg-[#670626] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Search className="w-4 h-4" />
            <span>{loading ? 'Searching...' : `Search ${bloodGroup} Donors`}</span>
          </motion.button>
        </div>

        <RadarScoutBanner
          bloodGroup={bloodGroup}
          searching={loading}
          resultCount={searched ? donors.length : null}
        />

        <LocationPicker
          value={location}
          confirmed={locationConfirmed}
          onChange={setLocation}
          onConfirmChange={setLocationConfirmed}
          compact
          label="Step 2: Confirm Search Origin Location"
        />

        {error && (
          <div
            ref={errorRef}
            className="scroll-mt-36 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 px-4 py-3 text-xs text-red-800 dark:text-red-300"
          >
            {error}
          </div>
        )}
      </div>

      {/* Results Area */}
      {searched && (
        <div
          ref={resultsRef}
          className="scroll-mt-36 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
        >
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base sm:text-lg font-semibold text-[#0B0B0B] dark:text-[#F4EFEA]">
                Nearest Matching Donors ({donors.length} of 10 max)
              </h2>
              <span className="text-xs text-slate-500 dark:text-stone-400">
                Sorted closest first · Exact {bloodGroup} match
              </span>
            </div>

            {pingNotice && (
              <div
                ref={pingNoticeRef}
                className="scroll-mt-36 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/50 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-300"
              >
                {pingNotice}
              </div>
            )}

            {donors.length === 0 ? (
              <div className="border border-[#E5DFD5] dark:border-[#2C2727] rounded-xl bg-white dark:bg-[#171515] p-6 sm:p-8 text-center space-y-3">
                <p className="text-sm font-medium text-[#0B0B0B] dark:text-[#F4EFEA]">
                  No available {bloodGroup} donors matched right now.
                </p>
                <p className="text-xs text-slate-600 dark:text-stone-300">
                  Check nearby blood banks for reported stock or create an emergency request so newly
                  available donors are notified.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('/blood-banks')}
                  className="px-4 py-2 rounded-lg bg-[#0B0B0B] dark:bg-[#8B0D1A] text-white text-xs font-medium cursor-pointer"
                >
                  Check Nearby Blood Banks
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {donors.map((donor, idx) => (
                  <motion.div
                    key={donor.donorId}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, delay: Math.min(idx * 0.035, 0.25) }}
                    className="border border-[#E5DFD5] dark:border-[#2C2727] rounded-xl bg-white dark:bg-[#171515] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-[#C9BFAF] dark:hover:border-[#494040] transition-colors"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-stone-400">
                        <span className="font-mono font-semibold text-[#8B0D1A] dark:text-[#F87171]">#{idx + 1}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono font-semibold text-[#0B0B0B] dark:text-[#F4EFEA]">{donor.bloodGroup}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{donor.distanceKm} km away</span>
                        {donor.isDemo && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Demonstration Sample</span>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-full overflow-hidden bg-[#FDF2F4] dark:bg-[#2A171B] border border-[#F2D5DA] dark:border-[#4B272D] text-[#8B0D1A] dark:text-[#FCA5A5] text-xs font-bold flex items-center justify-center shrink-0">
                          {donor.avatarUrl ? (
                            <img
                              src={donor.avatarUrl}
                              alt={donor.displayName}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            donor.displayName
                              .split(/\s+/)
                              .filter(Boolean)
                              .slice(0, 2)
                              .map((p) => p[0])
                              .join('')
                              .toUpperCase() || 'DH'
                          )}
                        </span>
                        <h3 className="text-base font-semibold text-[#0B0B0B] dark:text-[#F4EFEA] truncate">{donor.displayName}</h3>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-stone-300">
                        <span>
                          {donor.locality}, {donor.city} ({donor.district})
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-emerald-700 dark:text-emerald-400 font-medium">Available</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {donor.verificationStatus === 'VERIFIED' ? 'Verified Donor' : 'Registered Donor'}
                        </span>
                        {donor.lastDonationDate && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">Last donation: {donor.lastDonationDate}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {donor.canCall && donor.phone ? (
                        <a
                          href={`tel:${donor.phone}`}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#8B0D1A] hover:bg-[#670626] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>Call Donor</span>
                        </a>
                      ) : (
                        <span className="text-xs text-slate-500 dark:text-stone-300 px-3 py-2 border border-[#E5DFD5] dark:border-[#2F2A2A] rounded-lg bg-[#F5F2ED] dark:bg-[#1E1A1A]">
                          {!authorizedForContact
                            ? 'Sign in to call'
                            : !donor.contactConsent
                              ? 'Phone sharing disabled by donor'
                              : 'Phone unavailable'}
                        </span>
                      )}

                      {user && user.id !== donor.donorUserId && (
                        <button
                          type="button"
                          disabled={
                            requestingDonorId === donor.donorUserId ||
                            requestedDonorIds.includes(donor.donorUserId)
                          }
                          onClick={() => handleRequestDonor(donor)}
                          className="px-3.5 py-2 rounded-lg border border-[#D8D0C5] dark:border-[#3A3232] bg-white dark:bg-[#211C1C] hover:bg-[#F5F2ED] dark:hover:bg-[#2B2525] disabled:opacity-60 text-[#0B0B0B] dark:text-[#F4EFEA] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {requestedDonorIds.includes(donor.donorUserId)
                            ? 'Request Sent'
                            : requestingDonorId === donor.donorUserId
                              ? 'Sending...'
                              : 'Request Donor'}
                        </button>
                      )}
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-3">
            <h2 className="text-base sm:text-lg font-semibold text-[#0B0B0B] dark:text-[#F4EFEA]">Approximate Donor Zones</h2>
            <p className="text-xs text-slate-500 dark:text-stone-400">
              Circles indicate approximate neighborhoods (~500m zone). Exact donor street addresses
              and coordinates are never exposed.
            </p>
            {location.latitude !== null && location.longitude !== null && (
              <DonorMap centerLat={location.latitude} centerLng={location.longitude} donors={donors} />
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const BloodBanksPage: React.FC<{
  initialCoords?: { lat: number; lng: number } | null;
}> = ({ initialCoords }) => {
  const [filterGroup, setFilterGroup] = useState<string>('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    initialCoords ?? {
      lat: 1.312,
      lng: 103.842,
    },
  );
  const [banks, setBanks] = useState<NearbyBloodBank[]>([]);
  const [disclaimer, setDisclaimer] = useState('');
  const [loading, setLoading] = useState(true);
  const bankResultsRef = useRef<HTMLDivElement | null>(null);

  const loadBanks = async (lat?: number, lng?: number, group?: string, scrollOnDone = false) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (lat !== undefined && lng !== undefined) {
        qs.set('lat', String(lat));
        qs.set('lng', String(lng));
      }
      if (group) qs.set('bloodGroup', group);

      const resp = await fetch(`/api/bloodbanks/nearby?${qs.toString()}`);
      const data = await resp.json();
      setBanks(data.bloodBanks || []);
      setDisclaimer(data.disclaimer || '');
      if (scrollOnDone) {
        scrollToElement(bankResultsRef.current, 90);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBanks(coords?.lat, coords?.lng, filterGroup);
  }, [filterGroup]);

  const useBrowserLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      setCoords(next);
      void loadBanks(next.lat, next.lng, filterGroup, true);
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-6 sm:py-8 space-y-6 sm:space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 lg:gap-6 items-stretch bg-white dark:bg-[#171515] border border-[#E5DFD5] dark:border-[#2C2727] rounded-2xl overflow-hidden">
        <div className="lg:col-span-7 p-5 sm:p-8 flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-[#0B0B0B] dark:text-[#F4EFEA]">
              Nearby Blood Banks &amp; Reported Inventory
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-stone-300 leading-relaxed">
              {disclaimer ||
                'Reported inventory is updated by registered blood banks. Expired stock is automatically excluded. Call the blood bank directly to verify availability.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <select
              value={filterGroup}
              onChange={(e) => {
                setFilterGroup(e.target.value);
                scrollToElement(bankResultsRef.current, 90);
              }}
              className="rounded-lg border border-[#D8D0C5] dark:border-[#383030] bg-white dark:bg-[#110F0F] px-3 py-2 text-xs font-medium text-[#0B0B0B] dark:text-[#F4EFEA]"
            >
              <option value="">All Blood Groups</option>
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>
                  Filter: {bg}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={useBrowserLocation}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B0B0B] dark:bg-[#8B0D1A] hover:bg-[#242424] dark:hover:bg-[#670626] text-white text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Sort by My GPS Location</span>
            </button>
          </div>
        </div>
        <div className="lg:col-span-5">
          <ColdStorageLabIllustration />
        </div>
      </div>

      <div
        ref={bankResultsRef}
        className="scroll-mt-36 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
      >
        <div className="lg:col-span-7 space-y-4">
          {loading ? (
            <div className="border border-[#E5DFD5] dark:border-[#2C2727] rounded-xl bg-white dark:bg-[#171515] p-6 sm:p-8 text-sm text-slate-500 dark:text-stone-400">
              Loading nearby blood banks...
            </div>
          ) : banks.length === 0 ? (
            <div className="border border-[#E5DFD5] dark:border-[#2C2727] rounded-xl bg-white dark:bg-[#171515] p-6 sm:p-8 text-sm text-slate-600 dark:text-stone-300">
              No blood banks match the selected blood group filter.
            </div>
          ) : (
            banks.map((bank, idx) => (
              <motion.div
                key={bank.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: Math.min(idx * 0.04, 0.24) }}
                className="border border-[#E5DFD5] dark:border-[#2C2727] rounded-xl bg-white dark:bg-[#171515] p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-stone-400">
                      <span className={bank.isVerified ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : 'text-amber-700 dark:text-amber-400 font-medium'}>
                        {bank.isVerified ? 'Verified Blood Bank' : 'Pending Verification'}
                      </span>
                      {bank.distanceKm !== null && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{bank.distanceKm} km away</span>
                        </>
                      )}
                      {bank.isDemo && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Demonstration Sample</span>
                        </>
                      )}
                    </div>
                    <h2 className="text-base sm:text-lg font-semibold text-[#0B0B0B] dark:text-[#F4EFEA]">{bank.name}</h2>
                    <p className="text-xs text-slate-600 dark:text-stone-300">
                      {bank.approximateAddress} · Reg #{bank.registrationNumber}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={`tel:${bank.phone}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#8B0D1A] hover:bg-[#670626] text-white text-xs font-semibold whitespace-nowrap shrink-0"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>Call Bank</span>
                    </a>
                    <a
                      href={`https://www.openstreetmap.org/directions?to=${bank.latitude}%2C${bank.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D8D0C5] dark:border-[#3A3232] bg-white dark:bg-[#211C1C] hover:bg-[#F5F2ED] dark:hover:bg-[#2B2525] text-[#0B0B0B] dark:text-[#F4EFEA] text-xs font-medium whitespace-nowrap shrink-0"
                    >
                      <span>Directions</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs text-slate-600 dark:text-stone-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-400 dark:text-stone-500" />
                    <span>{bank.operatingHours}</span>
                  </span>
                  <span className="font-mono text-[11px] sm:text-xs">
                    {bank.inventoryUpdatedAt
                      ? `Reported inventory updated: ${new Date(bank.inventoryUpdatedAt).toLocaleString()}`
                      : 'No reported stock timestamp'}
                  </span>
                </div>

                {bank.reportedInventory.length > 0 ? (
                  <div className="overflow-x-auto border-t border-slate-100 dark:border-[#262222] pt-3">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-left text-slate-500 dark:text-stone-400 border-b border-slate-100 dark:border-[#262222]">
                          <th className="py-1.5 pr-3 font-medium">Group</th>
                          <th className="py-1.5 pr-3 font-medium">Component</th>
                          <th className="py-1.5 pr-3 font-medium text-right whitespace-nowrap">Reported Units</th>
                          <th className="py-1.5 pr-3 font-medium">Expiry</th>
                          <th className="py-1.5 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-[#262222]">
                        {bank.reportedInventory.map((item) => (
                          <tr key={item.id}>
                            <td className="py-2 pr-3 font-mono font-semibold text-[#8B0D1A] dark:text-[#F87171] whitespace-nowrap">{item.bloodGroup}</td>
                            <td className="py-2 pr-3 text-slate-700 dark:text-stone-300 whitespace-nowrap">{item.component}</td>
                            <td className="py-2 pr-3 font-mono tabular-nums text-right font-semibold text-[#0B0B0B] dark:text-[#F4EFEA]">
                              {item.units}
                            </td>
                            <td className="py-2 pr-3 font-mono tabular-nums text-slate-600 dark:text-stone-400 whitespace-nowrap">{item.expiryDate}</td>
                            <td className="py-2 font-medium text-slate-700 dark:text-stone-300 whitespace-nowrap">{item.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-stone-400 border-t border-slate-100 dark:border-[#262222] pt-3">
                    No active non-expired units currently reported. Call desk to inquire.
                  </p>
                )}
              </motion.div>
            ))
          )}
        </div>

        <div className="lg:col-span-5 space-y-3">
          <h2 className="text-base sm:text-lg font-semibold text-[#0B0B0B] dark:text-[#F4EFEA]">Blood Bank Locations</h2>
          <p className="text-xs text-slate-500 dark:text-stone-400">
            Teal pins denote verified blood banks; amber pins denote facilities awaiting verification.
          </p>
          <BloodBankMap centerLat={coords?.lat} centerLng={coords?.lng} banks={banks} />
        </div>
      </div>
    </div>
  );
};

export const HowItWorksPage: React.FC<{ onNavigate: (r: AppRoute) => void }> = ({ onNavigate }) => (
  <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8 sm:space-y-10">
    <div className="space-y-3 border-b border-[#E5DFD5] dark:border-[#2C2727] pb-6">
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0B0B0B] dark:text-[#F4EFEA]">How DonorHub Works</h1>
      <p className="text-sm text-slate-600 dark:text-stone-300 max-w-2xl">
        Four clear roles—Donors, Requesters, Blood Banks, and Platform Administrators—collaborate
        using verified locations, consent controls, and auditable request workflows.
      </p>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
      {[
        {
          icon: UserCheck,
          activity: 'Ready to Donate',
          title: '01. Donors',
          desc: 'Register with your blood group and confirmed area location. Control availability anytime, choose whether to share phone contact, search nearby donors or blood banks when needed, and track self-reported vs verified donations.',
        },
        {
          icon: Search,
          activity: 'Searching Nearby',
          title: '02. Requesters & Hospitals',
          desc: 'Search exact blood groups to view the nearest 10 eligible donors, call consenting donors directly, check nearby blood bank reported inventory, and publish emergency requests with live donor response tracking.',
        },
        {
          icon: Building2,
          activity: 'Managing Stock',
          title: '03. Blood Banks',
          desc: 'Submit registration and license details for verification, maintain component-level stock batches with automatic expiry filtering and audit history, and review incoming nearby requests.',
        },
        {
          icon: ShieldCheck,
          activity: 'Live Governance',
          title: '04. Custom Admin Console',
          desc: 'Dedicated administrator portal with role management, blood bank verification approvals, inventory & request monitoring, audit logs, and statistical demand forecasting.',
        },
      ].map((card, i) => (
        <motion.div
          key={card.title}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: i * 0.05 }}
          whileHover={{ y: -2 }}
          className="border border-[#EDE3E5] dark:border-[#2E2627] rounded-2xl bg-white dark:bg-[#171515] p-5 sm:p-6 space-y-3 flex flex-col justify-between hover:border-[#E5C5CB] dark:hover:border-[#493337] transition-colors"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-[#FDF2F4] dark:bg-[#251619] border border-[#F5D0D6] dark:border-[#46252A] flex items-center justify-center">
                <card.icon className="w-5 h-5 text-[#8B0D1A] dark:text-[#F87171]" />
              </div>
              <h2 className="text-base font-semibold text-[#0B0B0B] dark:text-[#F4EFEA]">{card.title}</h2>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF2F4] dark:bg-[#251619] border border-[#F5D0D6] dark:border-[#46252A] px-2.5 py-1 text-[11px] font-mono font-semibold text-[#8B0D1A] dark:text-[#FCA5A5]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#B91C1C] dark:bg-[#F87171] animate-pulse" />
              <span>{card.activity}</span>
            </span>
          </div>
          <p className="text-sm text-slate-600 dark:text-stone-300 leading-relaxed">{card.desc}</p>
        </motion.div>
      ))}
    </div>

    <div>
      <motion.button
        whileHover={{ y: -1 }}
        whileTap={{ scale: 0.98 }}
        type="button"
        onClick={() => onNavigate('/login')}
        className="px-6 py-3 rounded-lg bg-[#8B0D1A] hover:bg-[#670626] text-white text-sm font-semibold cursor-pointer"
      >
        Register or Sign In
      </motion.button>
    </div>
  </div>
);

export const AboutPage: React.FC = () => (
  <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6 sm:space-y-8">
    <div className="space-y-3 border-b border-[#E5DFD5] dark:border-[#2C2727] pb-6">
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0B0B0B] dark:text-[#F4EFEA]">About DonorHub</h1>
      <p className="text-sm sm:text-base text-slate-700 dark:text-stone-300 leading-relaxed">
        DonorHub is a smart blood donation and availability network designed to reduce critical
        search delays between patients, hospitals, blood donors, and licensed blood banks.
      </p>
    </div>

    <PrivacyShieldBanner />

    <div className="space-y-4 sm:space-y-5 text-sm text-slate-700 dark:text-stone-300 leading-relaxed bg-white dark:bg-[#171515] border border-[#E5DFD5] dark:border-[#2C2727] rounded-xl p-5 sm:p-8">
      <h2 className="text-lg font-semibold text-[#0B0B0B] dark:text-[#F4EFEA]">Privacy &amp; Clinical Boundaries</h2>
      <ul className="list-disc pl-5 space-y-2">
        <li>
          Exact donor home addresses and precise coordinates are never displayed to requesters or in
          public search listings—only approximate locality and calculated distance.
        </li>
        <li>
          Direct phone contact via the device dialer is available strictly when the donor has opted
          into contact sharing and the viewer is an authorized registered user.
        </li>
        <li>
          DonorHub uses exact blood group matching and does not substitute clinical transfusion
          compatibility testing or medical donor eligibility screening.
        </li>
        <li>
          Blood demand forecasts provide statistical estimates from historical and demonstration
          baselines to assist regional planning—not guaranteed clinical demand.
        </li>
      </ul>
    </div>
  </div>
);
