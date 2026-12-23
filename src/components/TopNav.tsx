import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  Building2,
  ChevronDown,
  Compass,
  Home,
  Info,
  LayoutDashboard,
  LogOut,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  UserCog,
} from 'lucide-react';
import { DonorHubLogoMark } from './DonorHubLogo.tsx';
import type { ThemeMode } from '../lib/theme.ts';
import type { AuthUser } from '../types/donorhub.ts';

export type AppRoute =
  | '/'
  | '/find-blood'
  | '/blood-banks'
  | '/how-it-works'
  | '/about'
  | '/login'
  | '/register'
  | '/portal'
  | '/adminpanel';

interface TopNavProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  user: AuthUser | null;
  profile?: Record<string, unknown> | null;
  unreadNotifications?: number;
  hasSubNav?: boolean;
  onOpenProfileTab?: () => void;
  onOpenNotificationsTab?: () => void;
  onSignOut: () => void;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
}

function getProfileSummary(user: AuthUser, profile?: Record<string, unknown> | null) {
  const fullName = `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim();

  if (user.role === 'DONOR') {
    const bloodGroup = typeof profile?.bloodGroup === 'string' ? profile.bloodGroup : '';
    const available = typeof profile?.availability === 'boolean' ? profile.availability : null;
    const displayName = fullName || user.email;
    const roleLabel = bloodGroup ? `Donor · ${bloodGroup}` : 'Donor';
    const statusText = available === null ? 'Donor Account' : available ? 'Available to Donate' : 'Donation Paused';
    return { displayName, roleLabel, statusText };
  }

  if (user.role === 'REQUESTER') {
    const orgName = typeof profile?.organizationName === 'string' ? profile.organizationName.trim() : '';
    const displayName = orgName || fullName || user.email;
    return {
      displayName,
      roleLabel: 'Requester',
      statusText: orgName ? 'Hospital / Organization' : 'Individual Requester',
    };
  }

  if (user.role === 'BLOOD_BANK') {
    const bankName = typeof profile?.name === 'string' ? profile.name.trim() : '';
    const verified = profile?.verificationStatus === 'VERIFIED';
    const displayName = bankName || fullName || user.email;
    return {
      displayName,
      roleLabel: verified ? 'Verified Bank' : 'Blood Bank',
      statusText: verified ? 'Verified Facility' : 'Verification Pending',
    };
  }

  return {
    displayName: fullName || user.email,
    roleLabel: 'Admin',
    statusText: 'Platform Administrator',
  };
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DH';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const TopNav: React.FC<TopNavProps> = ({
  currentRoute,
  onNavigate,
  user,
  profile,
  unreadNotifications = 0,
  hasSubNav = false,
  onOpenProfileTab,
  onOpenNotificationsTab,
  onSignOut,
  theme = 'light',
  onToggleTheme,
}) => {
  const links: Array<{
    route: AppRoute;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { route: '/', label: 'Home', icon: Home },
    { route: '/find-blood', label: 'Find Blood', icon: Search },
    { route: '/blood-banks', label: 'Blood Banks', icon: Building2 },
    { route: '/how-it-works', label: 'How It Works', icon: Compass },
    { route: '/about', label: 'About', icon: Info },
  ];

  if (user) {
    links.push({
      route: user.role === 'ADMIN' ? '/adminpanel' : '/portal',
      label: user.role === 'ADMIN' ? 'Admin Panel' : 'Dashboard',
      icon: LayoutDashboard,
    });
  }

  const profileSummary = user ? getProfileSummary(user, profile) : null;
  const [avatarBroken, setAvatarBroken] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setAvatarBroken(false);
  }, [user?.avatarUrl]);

  useEffect(() => {
    setMenuOpen(false);
  }, [currentRoute, user?.id]);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const portalRoute: AppRoute = user?.role === 'ADMIN' ? '/adminpanel' : '/portal';

  return (
    <header
      className={`relative z-30 bg-[#F5F2ED]/95 dark:bg-[#0E0D0D]/95 backdrop-blur-md transition-colors ${
        hasSubNav ? '' : 'border-b border-[#E2D9CD] dark:border-[#262222]'
      }`}
    >
      <div className="max-w-7xl mx-auto px-2.5 sm:px-6 h-[44px] sm:h-[48px] flex items-center justify-between gap-2 sm:gap-4">
        {/* Zone 1: Brand Logo + Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-1.5 text-sm sm:text-base font-bold tracking-tight text-[#0B0B0B] dark:text-[#F4EFEA] font-display whitespace-nowrap shrink-0 cursor-pointer transition-opacity hover:opacity-85"
        >
          <DonorHubLogoMark className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
          <span>
            Donor<span className="text-[#8B0D1A] dark:text-[#EF4444]">Hub</span>
          </span>
        </button>

        {/* Zone 2: Wider Expanding Capsule Nav Dock */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex flex-1 max-w-lg lg:max-w-xl items-center justify-between gap-1 rounded-full bg-white dark:bg-[#191616] border border-[#E4DDD2] dark:border-[#2D2727] px-1.5 py-0.5 shadow-[0_6px_18px_-12px_rgba(11,11,11,0.16)]"
        >
          {links.map((item) => {
            const active = currentRoute === item.route;
            return (
              <motion.button
                key={item.route}
                layout
                type="button"
                onClick={() => onNavigate(item.route)}
                title={item.label}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                transition={{ layout: { type: 'spring', stiffness: 460, damping: 34 } }}
                className={`group relative inline-flex items-center justify-center gap-1.5 h-8 rounded-full cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'px-4 text-[#8B0D1A] dark:text-[#FCA5A5] font-semibold'
                    : 'flex-1 max-w-[64px] text-slate-600 dark:text-stone-400 hover:text-[#0B0B0B] dark:hover:text-white hover:bg-[#F5F2ED] dark:hover:bg-[#252121]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="topnav-active-capsule"
                    transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-gradient-to-r from-[#FCE7EB] to-[#F9D6DD] dark:from-[#4C1119] dark:to-[#3A0D13] border border-[#F0BCC6] dark:border-[#7F1D1D] shadow-2xs"
                  />
                )}
                <item.icon
                  className={`relative z-10 w-4 h-4 shrink-0 transition-transform duration-200 ${
                    active ? 'text-[#8B0D1A] dark:text-[#FCA5A5] scale-105' : 'group-hover:scale-110'
                  }`}
                />
                {active && (
                  <motion.span
                    initial={{ opacity: 0, width: 0 }}
                    animate={{ opacity: 1, width: 'auto' }}
                    exit={{ opacity: 0, width: 0 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="relative z-10 text-[13px] tracking-[-0.01em] overflow-hidden"
                  >
                    {item.label}
                  </motion.span>
                )}
                {!active && (
                  <span className="pointer-events-none absolute top-[calc(100%+8px)] left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-lg bg-[#161414] dark:bg-[#292424] text-white text-[11px] font-medium opacity-0 group-hover:opacity-100 translate-y-1 group-hover:translate-y-0 transition-all duration-150 whitespace-nowrap shadow-md z-40 border border-white/10">
                    {item.label}
                  </span>
                )}
              </motion.button>
            );
          })}
        </nav>

        {/* Zone 3: Theme Toggle + Profile View / Sign In */}
        <div className="flex items-center gap-2 shrink-0" ref={menuRef}>
          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
              className="w-8 h-8 rounded-full border border-[#E2D8CC] dark:border-[#2E2929] bg-white/95 dark:bg-[#191616] hover:border-[#8B0D1A]/40 dark:hover:border-[#EF4444]/50 text-slate-700 dark:text-stone-200 flex items-center justify-center transition-colors shadow-[0_4px_14px_-10px_rgba(11,11,11,0.18)] cursor-pointer shrink-0"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-300" />
              ) : (
                <Moon className="w-4 h-4 text-slate-700" />
              )}
            </button>
          )}

          {user && profileSummary ? (
            <div className="relative flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                title={`${profileSummary.displayName} (${profileSummary.roleLabel})`}
                className={`inline-flex items-center gap-2 rounded-full border pl-1 pr-2.5 py-0.5 transition-all cursor-pointer ${
                  menuOpen
                    ? 'bg-white dark:bg-[#211D1D] border-[#8B0D1A]/50 dark:border-[#EF4444]/60 shadow-sm'
                    : 'bg-white/95 dark:bg-[#191616] border-[#E2D8CC] dark:border-[#2D2727] hover:border-[#8B0D1A]/40 hover:bg-white dark:hover:bg-[#211D1D] shadow-[0_4px_14px_-10px_rgba(11,11,11,0.18)]'
                }`}
              >
                <span className="w-7 h-7 rounded-full overflow-hidden ring-2 ring-[#DFC4C8] dark:ring-[#7F1D1D]/60 bg-[#8B0D1A] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  {user.avatarUrl && !avatarBroken ? (
                    <img
                      src={user.avatarUrl}
                      alt={profileSummary.displayName}
                      onError={() => setAvatarBroken(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    getInitials(profileSummary.displayName)
                  )}
                </span>

                <span className="hidden sm:flex flex-col items-start text-left leading-tight min-w-0">
                  <span className="text-[12px] font-semibold text-[#0B0B0B] dark:text-[#F4EFEA] max-w-[120px] lg:max-w-[150px] truncate">
                    {profileSummary.displayName}
                  </span>
                  <span className="text-[10px] font-semibold tracking-wide text-[#8B0D1A] dark:text-[#FCA5A5] truncate max-w-[135px]">
                    {profileSummary.roleLabel}
                  </span>
                </span>

                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-500 dark:text-stone-400 transition-transform duration-200 ${
                    menuOpen ? 'rotate-180 text-[#8B0D1A] dark:text-[#FCA5A5]' : ''
                  }`}
                />
              </button>

              {/* Rich Account Profile Dropdown Card */}
              <AnimatePresence>
                {menuOpen && (
                  <motion.div
                    role="menu"
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.97 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute right-0 top-[calc(100%+10px)] w-72 max-w-[calc(100vw-24px)] rounded-2xl bg-white dark:bg-[#191616] border border-[#E3DAD0] dark:border-[#2E2828] shadow-[0_18px_42px_-12px_rgba(11,11,11,0.28)] overflow-hidden z-50"
                  >
                    <div className="bg-gradient-to-br from-[#FDF2F4] via-[#FAF5F2] to-white dark:from-[#2C1216] dark:via-[#1F1718] dark:to-[#191616] px-4 py-3.5 border-b border-[#EDE4DA] dark:border-[#2E2828] flex items-center gap-3">
                      <span className="w-12 h-12 rounded-full overflow-hidden ring-2 ring-white dark:ring-[#3A2E2E] shadow-xs bg-[#8B0D1A] text-white text-sm font-bold flex items-center justify-center shrink-0">
                        {user.avatarUrl && !avatarBroken ? (
                          <img
                            src={user.avatarUrl}
                            alt={profileSummary.displayName}
                            onError={() => setAvatarBroken(true)}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          getInitials(profileSummary.displayName)
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-[#0B0B0B] dark:text-[#F4EFEA] truncate">
                          {profileSummary.displayName}
                        </p>
                        <p className="text-[11px] font-mono text-slate-600 dark:text-stone-400 truncate">
                          {user.email}
                        </p>
                        <p className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#8B0D1A] dark:text-[#FCA5A5]">
                          <ShieldCheck className="w-3 h-3 shrink-0" />
                          <span>{profileSummary.statusText}</span>
                        </p>
                      </div>
                    </div>

                    <div className="p-1.5 space-y-0.5 text-xs">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          onNavigate(portalRoute);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-800 dark:text-stone-200 hover:bg-[#FAF7F2] dark:hover:bg-[#252020] hover:text-[#0B0B0B] dark:hover:text-white font-medium transition-colors cursor-pointer"
                      >
                        <LayoutDashboard className="w-4 h-4 text-[#8B0D1A] dark:text-[#F87171]" />
                        <span>{user.role === 'ADMIN' ? 'Open Admin Console' : 'Open Dashboard'}</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          if (onOpenProfileTab) {
                            onOpenProfileTab();
                          } else {
                            onNavigate(portalRoute);
                          }
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-800 dark:text-stone-200 hover:bg-[#FAF7F2] dark:hover:bg-[#252020] hover:text-[#0B0B0B] dark:hover:text-white font-medium transition-colors cursor-pointer"
                      >
                        <UserCog className="w-4 h-4 text-[#8B0D1A] dark:text-[#F87171]" />
                        <span>Edit Profile &amp; Photo</span>
                      </button>

                      {onOpenNotificationsTab && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMenuOpen(false);
                            onOpenNotificationsTab();
                          }}
                          className="w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-slate-800 dark:text-stone-200 hover:bg-[#FAF7F2] dark:hover:bg-[#252020] hover:text-[#0B0B0B] dark:hover:text-white font-medium transition-colors cursor-pointer"
                        >
                          <span className="inline-flex items-center gap-2.5">
                            <Bell className="w-4 h-4 text-[#8B0D1A] dark:text-[#F87171]" />
                            <span>Notifications</span>
                          </span>
                          {unreadNotifications > 0 && (
                            <span className="px-1.5 py-0.5 rounded-md bg-[#8B0D1A] text-white font-mono text-[10px] font-bold">
                              {unreadNotifications}
                            </span>
                          )}
                        </button>
                      )}
                    </div>

                    <div className="border-t border-[#EDE4DA] dark:border-[#2E2828] p-1.5">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          onSignOut();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[#8B0D1A] dark:text-[#FCA5A5] hover:bg-[#FDF2F4] dark:hover:bg-[#3A1218] text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <motion.button
              whileTap={{ scale: 0.97 }}
              type="button"
              onClick={() => onNavigate('/login')}
              className="px-3.5 sm:px-4 py-1.5 text-xs font-semibold text-white bg-[#8B0D1A] hover:bg-[#670626] rounded-full shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </motion.button>
          )}
        </div>
      </div>

      {/* Mobile Expanding Capsule Nav */}
      <div className="flex md:hidden items-center justify-center px-3 pb-1.5">
        <nav
          aria-label="Mobile navigation"
          className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden rounded-full bg-white dark:bg-[#191616] border border-[#E4DDD2] dark:border-[#2D2727] p-1 shadow-xs max-w-full"
        >
          {links.map((item) => {
            const active = currentRoute === item.route;
            return (
              <motion.button
                key={item.route}
                layout
                type="button"
                onClick={() => onNavigate(item.route)}
                aria-label={item.label}
                className={`relative inline-flex items-center justify-center gap-1.5 h-8 rounded-full text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'px-3 text-[#8B0D1A] dark:text-[#FCA5A5] font-semibold'
                    : 'w-8 text-slate-600 dark:text-stone-400'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="topnav-mobile-capsule"
                    transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[#FCE7EB] dark:bg-[#4C1119] border border-[#F0BCC6] dark:border-[#7F1D1D]"
                  />
                )}
                <item.icon className="relative z-10 w-3.5 h-3.5 shrink-0" />
                {active && <span className="relative z-10">{item.label}</span>}
              </motion.button>
            );
          })}
        </nav>
      </div>
    </header>
  );
};
