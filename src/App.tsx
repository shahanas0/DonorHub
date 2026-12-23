import React, { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { TopNav, type AppRoute } from './components/TopNav.tsx';
import { PageTransitionOverlay } from './components/PageTransitionOverlay.tsx';
import { AmbientSilkBackground } from './components/AmbientSilkBackground.tsx';
import {
  RolePortalSubNav,
  type AdminTab,
  type BankTab,
  type DonorTab,
  type RequesterTab,
} from './components/PortalSubNav.tsx';
import { auth, authFetch, getCustomSessionToken, logOut, setCustomSessionToken } from './lib/firebase.ts';
import { useTheme } from './lib/theme.ts';
import { AboutPage, BloodBanksPage, FindBloodPage, HomePage, HowItWorksPage } from './pages/PublicPages.tsx';
import { AuthPage } from './pages/AuthPages.tsx';
import { DonorPortal } from './pages/DonorPortal.tsx';
import { RequesterPortal } from './pages/RequesterPortal.tsx';
import { BloodBankPortal } from './pages/BloodBankPortal.tsx';
import { AdminPortal } from './pages/AdminPortal.tsx';
import type { AuthUser, BloodGroup, LocationData } from './types/donorhub.ts';

interface AuthMeResponse {
  registered: boolean;
  firebaseUser: { uid: string; email: string; name: string; picture?: string } | null;
  user: AuthUser | null;
  profile: Record<string, unknown> | null;
  unreadNotifications: number;
  isInitialAdminCandidate: boolean;
  adminPasscodeConfigured: boolean;
}

function getRouteFromPath(): AppRoute {
  const p = window.location.pathname;
  if (p.startsWith('/find-blood')) return '/find-blood';
  if (p.startsWith('/blood-banks')) return '/blood-banks';
  if (p.startsWith('/how-it-works')) return '/how-it-works';
  if (p.startsWith('/about')) return '/about';
  if (p.startsWith('/register')) return '/register';
  if (p.startsWith('/login')) return '/login';
  if (p.startsWith('/adminpanel')) return '/adminpanel';
  if (p.startsWith('/donor') || p.startsWith('/requester') || p.startsWith('/bloodbank') || p.startsWith('/portal')) {
    return '/portal';
  }
  return '/';
}

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const [route, setRoute] = useState<AppRoute>(getRouteFromPath);
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<{ uid: string; email: string; name: string; picture?: string } | null>(null);
  const [authState, setAuthState] = useState<AuthMeResponse | null>(null);
  const [quickBloodGroup, setQuickBloodGroup] = useState<BloodGroup>('O+');
  const [portalTab, setPortalTab] = useState<string>('overview');
  const [transitioning, setTransitioning] = useState(false);
  const [initialOpening, setInitialOpening] = useState(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return false;
    }
    return true;
  });
  const transitionTimersRef = useRef<number[]>([]);

  useEffect(() => {
    if (!initialOpening) return;
    const timer = window.setTimeout(() => {
      setInitialOpening(false);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [initialOpening]);

  useEffect(() => {
    return () => {
      transitionTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const navigate = (next: AppRoute) => {
    if (next === route) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setRoute(next);
      window.history.pushState({}, '', next);
      window.scrollTo({ top: 0 });
      return;
    }

    transitionTimersRef.current.forEach((id) => window.clearTimeout(id));
    setTransitioning(true);

    const swapTimer = window.setTimeout(() => {
      setRoute(next);
      window.history.pushState({}, '', next);
      window.scrollTo({ top: 0 });
    }, 210);

    const finishTimer = window.setTimeout(() => {
      setTransitioning(false);
    }, 680);

    transitionTimersRef.current = [swapTimer, finishTimer];
  };

  useEffect(() => {
    const onPop = () => setRoute(getRouteFromPath());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const refreshMe = async () => {
    if (!auth.currentUser && !getCustomSessionToken()) {
      setAuthState(null);
      return;
    }
    try {
      const resp = await authFetch('/api/auth/me');
      if (resp.ok) {
        const data: AuthMeResponse = await resp.json();
        setAuthState(data);
      } else if (resp.status === 401) {
        setCustomSessionToken(null);
        setAuthState(null);
      }
    } catch (err) {
      console.error('Failed to sync account state:', err);
    }
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        setFirebaseUser({
          uid: fbUser.uid,
          email: fbUser.email || '',
          name: fbUser.displayName || '',
          picture: fbUser.photoURL || '',
        });
        await refreshMe();
      } else {
        setFirebaseUser(null);
        if (getCustomSessionToken()) {
          await refreshMe();
        } else {
          setAuthState(null);
        }
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const handleSignOut = async () => {
    await logOut();
    setAuthState(null);
    setFirebaseUser(null);
    setPortalTab('overview');
    navigate('/');
  };

  const handleSelectQuickBloodGroup = (bg: BloodGroup) => {
    setQuickBloodGroup(bg);
    navigate('/find-blood');
  };

  const dbUser = authState?.user ?? null;

  useEffect(() => {
    if (!dbUser) return;
    if (dbUser.role === 'ADMIN' && portalTab === 'overview') {
      setPortalTab('dashboard');
    } else if (dbUser.role !== 'ADMIN' && portalTab === 'dashboard') {
      setPortalTab('overview');
    }
  }, [dbUser?.role]);

  const handleSelectRoleSubNavTab = (nextTab: string) => {
    setPortalTab(nextTab);
    if (!dbUser) return;
    const targetRoute: AppRoute = dbUser.role === 'ADMIN' ? '/adminpanel' : '/portal';
    if (route !== targetRoute) {
      navigate(targetRoute);
    }
  };

  const [detectedLocation, setDetectedLocation] = useState<LocationData | null>(null);

  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        try {
          const resp = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`,
          );
          if (resp.ok) {
            const data = await resp.json();
            const addr = data.address || {};
            const locality = addr.suburb || addr.neighbourhood || addr.quarter || addr.village || addr.town || '';
            const city = addr.city || addr.town || addr.municipality || addr.state_district || '';
            const district = addr.city_district || addr.county || addr.state_district || city || '';
            const state = addr.state || addr.region || city || '';
            const country = addr.country || '';
            const displayAddress = data.display_name ? String(data.display_name).slice(0, 240) : '';

            setDetectedLocation({
              country,
              state,
              district,
              city,
              locality,
              address: displayAddress || `${locality}, ${city}`.trim(),
              latitude: Math.round(lat * 100000) / 100000,
              longitude: Math.round(lng * 100000) / 100000,
            });
            return;
          }
        } catch {
          // Keep coordinates fallback
        }
        setDetectedLocation({
          country: '',
          state: '',
          district: '',
          city: '',
          locality: '',
          address: '',
          latitude: Math.round(lat * 100000) / 100000,
          longitude: Math.round(lng * 100000) / 100000,
        });
      },
      () => {},
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }, []);

  const isViewingPortal =
    Boolean(dbUser) && (route === '/portal' || (dbUser?.role === 'ADMIN' && route === '/adminpanel'));

  const profileLocation: LocationData | null =
    authState?.profile && typeof authState.profile.latitude === 'number'
      ? {
          country: String(authState.profile.country ?? ''),
          state: String(authState.profile.state ?? ''),
          district: String(authState.profile.district ?? ''),
          city: String(authState.profile.city ?? ''),
          locality: String(authState.profile.locality ?? ''),
          address: String(authState.profile.address ?? ''),
          latitude: Number(authState.profile.latitude),
          longitude: Number(authState.profile.longitude),
        }
      : null;

  const activeDefaultLocation = profileLocation ?? detectedLocation;

  const renderMain = () => {
    if (!authReady) {
      return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 text-sm text-slate-500 dark:text-stone-400">
          Initializing DonorHub...
        </div>
      );
    }

    if (route === '/') {
      return <HomePage onNavigate={navigate} onSelectBloodGroup={handleSelectQuickBloodGroup} />;
    }
    if (route === '/find-blood') {
      return (
        <FindBloodPage
          user={dbUser}
          defaultLocation={activeDefaultLocation}
          initialBloodGroup={quickBloodGroup}
          onNavigate={navigate}
        />
      );
    }
    if (route === '/blood-banks') {
      return (
        <BloodBanksPage
          initialCoords={
            activeDefaultLocation?.latitude != null && activeDefaultLocation?.longitude != null
              ? { lat: activeDefaultLocation.latitude, lng: activeDefaultLocation.longitude }
              : null
          }
        />
      );
    }
    if (route === '/how-it-works') {
      return <HowItWorksPage onNavigate={navigate} />;
    }
    if (route === '/about') {
      return <AboutPage />;
    }
    if (route === '/login' || route === '/register') {
      return (
        <AuthPage
          firebaseUser={firebaseUser}
          registered={Boolean(authState?.registered)}
          userEmail={dbUser?.email}
          initialMode={route === '/register' ? 'register' : 'login'}
          onAuthenticated={refreshMe}
          onNavigate={navigate}
        />
      );
    }
    if (route === '/adminpanel') {
      return (
        <AdminPortal
          firebaseUser={firebaseUser}
          user={dbUser}
          isInitialAdminCandidate={Boolean(authState?.isInitialAdminCandidate)}
          adminPasscodeConfigured={Boolean(authState?.adminPasscodeConfigured)}
          onAdminAuthenticated={refreshMe}
          activeTab={portalTab as AdminTab}
          onTabChange={setPortalTab}
        />
      );
    }
    if (route === '/portal') {
      if (!dbUser && !firebaseUser) {
        return (
          <AuthPage
            firebaseUser={null}
            registered={false}
            onAuthenticated={refreshMe}
            onNavigate={navigate}
          />
        );
      }
      if (!dbUser) {
        return (
          <AuthPage
            firebaseUser={firebaseUser}
            registered={false}
            userEmail={firebaseUser?.email}
            onAuthenticated={refreshMe}
            onNavigate={navigate}
          />
        );
      }
      if (dbUser.role === 'DONOR') {
        return (
          <DonorPortal
            onProfileRefresh={refreshMe}
            onNavigate={navigate}
            activeTab={portalTab as DonorTab}
            onTabChange={setPortalTab}
          />
        );
      }
      if (dbUser.role === 'REQUESTER') {
        return (
          <RequesterPortal
            onProfileRefresh={refreshMe}
            onNavigate={navigate}
            activeTab={portalTab as RequesterTab}
            onTabChange={setPortalTab}
          />
        );
      }
      if (dbUser.role === 'BLOOD_BANK') {
        return (
          <BloodBankPortal
            onProfileRefresh={refreshMe}
            activeTab={portalTab as BankTab}
            onTabChange={setPortalTab}
          />
        );
      }
      if (dbUser.role === 'ADMIN') {
        return (
          <AdminPortal
            firebaseUser={firebaseUser}
            user={dbUser}
            isInitialAdminCandidate={Boolean(authState?.isInitialAdminCandidate)}
            adminPasscodeConfigured={Boolean(authState?.adminPasscodeConfigured)}
            onAdminAuthenticated={refreshMe}
            activeTab={portalTab as AdminTab}
            onTabChange={setPortalTab}
          />
        );
      }
    }

    return <HomePage onNavigate={navigate} onSelectBloodGroup={handleSelectQuickBloodGroup} />;
  };

  const isAuthRoute = route === '/login' || route === '/register';

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={`relative flex flex-col bg-[#F5F2ED] dark:bg-[#0E0D0D] text-[#0B0B0B] dark:text-[#F4EFEA] transition-colors duration-200 ${
          isAuthRoute ? 'min-h-dvh lg:h-dvh w-full max-w-[100vw] lg:overflow-hidden' : 'min-h-screen'
        }`}
      >
        <AmbientSilkBackground />
        <PageTransitionOverlay visible={initialOpening || transitioning} slow={initialOpening} />
        <div className="sticky top-0 z-30 w-full shadow-[0_6px_24px_-14px_rgba(11,11,11,0.16)] dark:shadow-[0_10px_28px_-12px_rgba(0,0,0,0.65)]">
          <TopNav
            currentRoute={route}
            onNavigate={navigate}
            user={dbUser}
            profile={authState?.profile ?? null}
            unreadNotifications={authState?.unreadNotifications ?? 0}
            hasSubNav={Boolean(authReady && authState?.registered && dbUser)}
            theme={theme}
            onToggleTheme={toggleTheme}
            onOpenProfileTab={() => {
              if (!dbUser) return;
              handleSelectRoleSubNavTab(dbUser.role === 'BLOOD_BANK' ? 'verification' : 'profile');
            }}
            onOpenNotificationsTab={() => {
              if (!dbUser) return;
              handleSelectRoleSubNavTab('notifications');
            }}
            onSignOut={handleSignOut}
          />
          {authReady && authState?.registered && dbUser && (
            <RolePortalSubNav
              user={dbUser}
              profile={authState.profile}
              unreadNotifications={authState.unreadNotifications}
              activeTab={isViewingPortal ? portalTab : null}
              onSelectTab={handleSelectRoleSubNavTab}
            />
          )}
        </div>

        {/* Prompt unregistered signed-in users to finish role + location setup */}
        {authReady &&
          firebaseUser &&
          authState &&
          !authState.registered &&
          route !== '/login' &&
          route !== '/register' &&
          route !== '/adminpanel' && (
          <div className="relative z-10 bg-amber-50/95 dark:bg-amber-950/75 backdrop-blur-xs border-b border-amber-200 dark:border-amber-800/60 px-4 py-2.5 text-center text-xs text-amber-900 dark:text-amber-200">
            <span>
              Signed in as {firebaseUser.email}. Complete your DonorHub role and mandatory location
              confirmation to unlock portal actions.{' '}
            </span>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="font-semibold underline ml-1 cursor-pointer"
            >
              Complete Registration
            </button>
          </div>
        )}

        <div
          className={`relative z-10 flex-1 ${
            isAuthRoute ? 'min-h-0 flex flex-col lg:overflow-hidden' : ''
          }`}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={route}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className={isAuthRoute ? 'flex-1 min-h-0 flex flex-col' : undefined}
            >
              {renderMain()}
            </motion.div>
          </AnimatePresence>
        </div>

        {!isAuthRoute && (
          <footer className="relative z-10 mt-6 text-white">
            {/* Flowing Crimson Wave Top Edge */}
            <div aria-hidden="true" className="pointer-events-none w-full overflow-hidden leading-none -mb-px">
              <svg
                viewBox="0 0 1440 64"
                preserveAspectRatio="none"
                className="w-full h-8 sm:h-11 block"
              >
                <defs>
                  <linearGradient id="footer-wave-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#8B0D1A" />
                    <stop offset="50%" stopColor="#7A0A16" />
                    <stop offset="100%" stopColor="#670626" />
                  </linearGradient>
                </defs>
                <path
                  d="M0 36 C240 6, 520 58, 820 28 C1080 2, 1270 48, 1440 20 L1440 64 L0 64 Z"
                  fill="url(#footer-wave-grad)"
                  fillOpacity="0.22"
                />
                <path
                  d="M0 44 C260 18, 540 62, 850 32 C1100 10, 1285 48, 1440 26 L1440 64 L0 64 Z"
                  fill="url(#footer-wave-grad)"
                />
              </svg>
            </div>
            <div className="bg-gradient-to-r from-[#8B0D1A] via-[#7A0A16] to-[#670626] dark:from-[#6F0A14] dark:via-[#5E0811] dark:to-[#4B051C]">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row flex-wrap items-start sm:items-center justify-between gap-4 text-xs text-white/85">
                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                  <span className="font-display font-bold text-sm text-white">DonorHub</span>
                  <span aria-hidden="true" className="text-white/40">·</span>
                  <span>Connecting Donors. Saving Lives.</span>
                </div>
                <div className="flex flex-wrap items-center gap-4 sm:gap-5">
                  <button type="button" onClick={() => navigate('/find-blood')} className="hover:text-white cursor-pointer">
                    Find Blood
                  </button>
                  <button type="button" onClick={() => navigate('/blood-banks')} className="hover:text-white cursor-pointer">
                    Blood Banks
                  </button>
                  <button type="button" onClick={() => navigate('/how-it-works')} className="hover:text-white cursor-pointer">
                    How It Works
                  </button>
                  <button type="button" onClick={() => navigate('/about')} className="hover:text-white cursor-pointer">
                    Privacy &amp; Safety
                  </button>
                </div>
              </div>
            </div>
          </footer>
        )}
      </div>
    </MotionConfig>
  );
}
