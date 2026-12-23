import React, { useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  ClipboardList,
  Droplets,
  FileCheck2,
  HeartHandshake,
  History,
  LayoutDashboard,
  MapPin,
  PlusCircle,
  ScrollText,
  Shield,
  ShieldCheck,
  TrendingUp,
  User,
  Users,
} from 'lucide-react';
import type { AuthUser } from '../types/donorhub.ts';

export type DonorTab =
  | 'overview'
  | 'requests'
  | 'request-blood'
  | 'profile'
  | 'location'
  | 'history'
  | 'notifications';
export type RequesterTab = 'overview' | 'create-request' | 'requests' | 'profile' | 'notifications';
export type BankTab =
  | 'overview'
  | 'inventory'
  | 'history'
  | 'requests'
  | 'verification'
  | 'location'
  | 'reports'
  | 'notifications';
export type AdminTab =
  | 'dashboard'
  | 'profile'
  | 'users'
  | 'donors'
  | 'requesters'
  | 'bloodbanks'
  | 'verifications'
  | 'requests'
  | 'inventory'
  | 'analytics'
  | 'forecast'
  | 'reports'
  | 'notifications'
  | 'audit'
  | 'settings';

export interface PortalNavItem<T extends string> {
  id: T;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  count?: number;
}

interface PortalSubNavProps<T extends string> {
  items: PortalNavItem<T>[];
  activeTab: T | null;
  onSelect: (tab: T) => void;
  contextTitle: string;
  contextMeta?: string;
  contextAccentClass?: string;
}

export function PortalSubNav<T extends string>({
  items,
  activeTab,
  onSelect,
  contextTitle,
  contextMeta,
  contextAccentClass = 'text-[#8B0D1A]',
}: PortalSubNavProps<T>) {
  const dockRef = useRef<HTMLDivElement | null>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [activeCenter, setActiveCenter] = useState<number | null>(null);

  useLayoutEffect(() => {
    const updatePosition = () => {
      if (!activeTab) {
        setActiveCenter(null);
        return;
      }
      const btn = btnRefs.current[activeTab];
      if (!btn) {
        setActiveCenter(null);
        return;
      }
      setActiveCenter(btn.offsetLeft + btn.offsetWidth / 2);
    };

    updatePosition();

    if (typeof ResizeObserver !== 'undefined' && dockRef.current) {
      const ro = new ResizeObserver(updatePosition);
      ro.observe(dockRef.current);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updatePosition);
    return () => window.removeEventListener('resize', updatePosition);
  }, [activeTab, items.length]);

  const notchWidth = 78;

  return (
    <div className="relative z-20 w-full bg-[#F5F2ED]/95 dark:bg-[#0E0D0D]/95 backdrop-blur-md border-b border-[#E2D9CD] dark:border-[#262222] transition-colors">
      <div className="w-full px-3 sm:px-6 pb-1.5 pt-0">
        {/* Compact scroll container with 12px top headroom for the floating crimson orb */}
        <div className="w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pt-3">
          <nav
            ref={dockRef}
            aria-label="Dashboard navigation"
            className="relative flex min-w-full w-max sm:w-full items-stretch justify-between rounded-xl bg-[#161414] dark:bg-[#1B1818] dark:border dark:border-[#2F2A2A] text-white px-2 sm:px-4 h-[44px] shadow-[0_8px_20px_-10px_rgba(11,11,11,0.36)]"
          >
            {/* Animated Curved SVG Notch + Compact Floating Crimson Orb */}
            {activeCenter !== null && (
              <motion.div
                aria-hidden="true"
                initial={false}
                animate={{ x: activeCenter - notchWidth / 2 }}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="pointer-events-none absolute left-0 top-0 z-10 text-[#F5F2ED] dark:text-[#0E0D0D]"
                style={{ width: notchWidth }}
              >
                <svg
                  viewBox="0 0 78 20"
                  className="w-[78px] h-[20px] block -mt-[1px]"
                  fill="none"
                >
                  <path
                    d="M 0 0 C 13 0, 17 19, 39 19 C 61 19, 65 0, 78 0 Z"
                    fill="currentColor"
                  />
                </svg>
                <div className="absolute left-1/2 -top-[11px] -translate-x-1/2 w-7 h-7 rounded-full bg-gradient-to-br from-[#DC2626] via-[#B91C1C] to-[#8B0D1A] shadow-[0_6px_14px_-3px_rgba(185,28,28,0.6)] ring-2 ring-white/25" />
              </motion.div>
            )}

            {items.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    btnRefs.current[item.id] = el;
                  }}
                  type="button"
                  onClick={() => onSelect(item.id)}
                  className={`group relative z-20 flex-1 flex flex-col items-center justify-between pt-1.5 pb-1 px-2 sm:px-3 min-w-[70px] sm:min-w-[76px] cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                    active ? 'text-white' : 'text-stone-400 hover:text-stone-100'
                  }`}
                >
                  <motion.span
                    animate={
                      active
                        ? { y: -11, scale: 1.05 }
                        : { y: 0, scale: 1 }
                    }
                    transition={{ type: 'spring', stiffness: 440, damping: 30 }}
                    className="relative flex items-center justify-center w-4 h-4"
                  >
                    <item.icon
                      className={`w-3.5 h-3.5 transition-colors ${
                        active ? 'text-white' : 'text-stone-400 group-hover:text-white'
                      }`}
                    />
                  </motion.span>

                  <span
                    className={`text-[10.5px] sm:text-[11px] leading-none tracking-tight inline-flex items-center gap-1 transition-colors ${
                      active ? 'text-white font-semibold' : 'text-stone-400 group-hover:text-stone-200 font-medium'
                    }`}
                  >
                    <span>{item.label}</span>
                    {typeof item.count === 'number' && item.count > 0 && (
                      <span
                        className={`font-mono tabular-nums text-[9.5px] font-bold ${
                          active ? 'text-[#FCA5A5]' : 'text-[#F87171]'
                        }`}
                      >
                        ({item.count})
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </div>
  );
}

interface RolePortalSubNavProps {
  user: AuthUser;
  profile: Record<string, unknown> | null;
  unreadNotifications: number;
  activeTab: string | null;
  onSelectTab: (tab: string) => void;
}

export const RolePortalSubNav: React.FC<RolePortalSubNavProps> = ({
  user,
  profile,
  unreadNotifications,
  activeTab,
  onSelectTab,
}) => {
  const fullName = `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim();

  if (user.role === 'DONOR') {
    const bloodGroup = typeof profile?.bloodGroup === 'string' ? profile.bloodGroup : '';
    const items: PortalNavItem<DonorTab>[] = [
      { id: 'overview', label: 'Overview', icon: HeartHandshake },
      { id: 'requests', label: 'Blood Requests', icon: Shield },
      { id: 'request-blood', label: 'Request Blood', icon: PlusCircle },
      { id: 'profile', label: 'Profile', icon: User },
      { id: 'location', label: 'Location', icon: MapPin },
      { id: 'history', label: 'History', icon: History },
      { id: 'notifications', label: 'Alerts', icon: Bell, count: unreadNotifications },
    ];

    return (
      <PortalSubNav
        items={items}
        activeTab={(activeTab as DonorTab | null) ?? null}
        onSelect={onSelectTab}
        contextTitle={fullName || user.email}
        contextMeta={bloodGroup ? `Donor · ${bloodGroup}` : 'Donor'}
        contextAccentClass="text-[#8B0D1A]"
      />
    );
  }

  if (user.role === 'REQUESTER') {
    const orgName = typeof profile?.organizationName === 'string' ? profile.organizationName : '';
    const items: PortalNavItem<RequesterTab>[] = [
      { id: 'overview', label: 'Overview', icon: ClipboardList },
      { id: 'create-request', label: 'New Request', icon: PlusCircle },
      { id: 'requests', label: 'My Requests', icon: ClipboardList },
      { id: 'profile', label: 'Profile', icon: User },
      { id: 'notifications', label: 'Alerts', icon: Bell, count: unreadNotifications },
    ];

    return (
      <PortalSubNav
        items={items}
        activeTab={(activeTab as RequesterTab | null) ?? null}
        onSelect={onSelectTab}
        contextTitle={orgName || fullName || user.email}
        contextMeta="Requester"
        contextAccentClass="text-[#8B0D1A]"
      />
    );
  }

  if (user.role === 'BLOOD_BANK') {
    const bankName = typeof profile?.name === 'string' ? profile.name : 'Blood Bank';
    const verified = profile?.verificationStatus === 'VERIFIED';
    const items: PortalNavItem<BankTab>[] = [
      { id: 'overview', label: 'Overview', icon: Building2 },
      { id: 'inventory', label: 'Inventory', icon: Droplets },
      { id: 'history', label: 'History', icon: History },
      { id: 'requests', label: 'Requests', icon: ClipboardList },
      { id: 'verification', label: 'Verification', icon: FileCheck2 },
      { id: 'location', label: 'Location', icon: MapPin },
      { id: 'reports', label: 'Reports', icon: Activity },
      { id: 'notifications', label: 'Alerts', icon: Bell, count: unreadNotifications },
    ];

    return (
      <PortalSubNav
        items={items}
        activeTab={(activeTab as BankTab | null) ?? null}
        onSelect={onSelectTab}
        contextTitle={bankName}
        contextMeta={verified ? 'Verified Bank' : 'Pending Verification'}
        contextAccentClass={verified ? 'text-emerald-700' : 'text-amber-700'}
      />
    );
  }

  const adminItems: PortalNavItem<AdminTab>[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'verifications', label: 'Verify', icon: ShieldCheck },
    { id: 'requests', label: 'Requests', icon: ClipboardList },
    { id: 'inventory', label: 'Inventory', icon: Droplets },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'forecast', label: 'AI Forecast', icon: TrendingUp },
    { id: 'audit', label: 'Audit Logs', icon: ScrollText },
  ];

  return (
    <PortalSubNav
      items={adminItems}
      activeTab={(activeTab as AdminTab | null) ?? null}
      onSelect={onSelectTab}
      contextTitle={user.email}
      contextMeta="Admin Console"
      contextAccentClass="text-[#8B0D1A]"
    />
  );
};
