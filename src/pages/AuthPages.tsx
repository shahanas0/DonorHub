import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Eye, EyeOff, LockKeyhole, ShieldAlert, UserPlus } from 'lucide-react';
import { AvatarUpload } from '../components/AvatarUpload.tsx';
import { LocationPicker } from '../components/LocationPicker.tsx';
import { authFetch, setCustomSessionToken, signInWithGoogle } from '../lib/firebase.ts';
import { BLOOD_GROUPS, type BloodGroup, type LocationData } from '../types/donorhub.ts';
import type { AppRoute } from '../components/TopNav.tsx';

const GoogleIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);

interface AuthPageProps {
  firebaseUser: { uid: string; email: string; name: string; picture?: string } | null;
  registered: boolean;
  userEmail?: string;
  initialMode?: 'login' | 'register';
  onAuthenticated: () => Promise<void>;
  onNavigate: (r: AppRoute) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({
  firebaseUser,
  registered,
  userEmail,
  initialMode = 'login',
  onAuthenticated,
  onNavigate,
}) => {
  const [authTab, setAuthTab] = useState<'login' | 'register'>(initialMode);

  useEffect(() => {
    setAuthTab(initialMode);
  }, [initialMode]);

  // Sign In form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Registration credentials + profile state
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegConfirmPassword, setShowRegConfirmPassword] = useState(false);
  const [role, setRole] = useState<'DONOR' | 'REQUESTER' | 'BLOOD_BANK'>('DONOR');
  const [firstName, setFirstName] = useState(() => (firebaseUser?.name || '').split(' ')[0] || '');
  const [lastName, setLastName] = useState(
    () => (firebaseUser?.name || '').split(' ').slice(1).join(' ') || '',
  );
  const [countryCode, setCountryCode] = useState('+91');
  const [phone, setPhone] = useState('');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [availability, setAvailability] = useState(true);
  const [contactConsent, setContactConsent] = useState(true);
  const [organizationName, setOrganizationName] = useState('');
  const [bankName, setBankName] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [operatingHours, setOperatingHours] = useState('08:00 - 20:00 Daily');
  const [documentRef, setDocumentRef] = useState('');
  const [avatarUrl, setAvatarUrl] = useState(() => firebaseUser?.picture || '');

  useEffect(() => {
    if (firebaseUser?.picture) {
      setAvatarUrl((prev) => prev || firebaseUser.picture || '');
    }
  }, [firebaseUser?.picture]);

  const [location, setLocation] = useState<LocationData>({
    country: '',
    state: '',
    district: '',
    city: '',
    locality: '',
    address: '',
    latitude: null,
    longitude: null,
  });
  const [locationConfirmed, setLocationConfirmed] = useState(false);

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleGoogleSignIn = async () => {
    setError('');
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In was cancelled or failed.');
    }
  };

  const handleCredentialsLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const resp = await fetch('/api/auth/login-credentials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: loginEmail.trim(),
          password: loginPassword,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'Sign in failed.');
        return;
      }
      setCustomSessionToken(data.token);
      await onAuthenticated();
      onNavigate('/portal');
    } catch {
      setError('Network error while signing in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCredentialsRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (regPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!locationConfirmed || location.latitude === null || location.longitude === null) {
      setError('Mandatory location confirmation is required before creating your account.');
      return;
    }

    setSubmitting(true);
    try {
      const resp = await fetch('/api/auth/register-credentials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: regEmail.trim(),
          password: regPassword,
          role,
          firstName,
          lastName,
          phone: phone.trim() ? `${countryCode} ${phone.trim()}` : '',
          bloodGroup,
          dateOfBirth,
          availability,
          contactConsent,
          organizationName,
          bankName,
          registrationNumber,
          operatingHours,
          documentType: 'Blood Bank License',
          documentNotes: documentRef,
          avatarUrl,
          ...location,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'Registration failed.');
        return;
      }
      setCustomSessionToken(data.token);
      await onAuthenticated();
      onNavigate('/portal');
    } catch {
      setError('Network error while creating your account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitGoogleRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!locationConfirmed || location.latitude === null || location.longitude === null) {
      setError('Mandatory location confirmation is required before creating your account.');
      return;
    }

    setSubmitting(true);
    try {
      const resp = await authFetch('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          role,
          firstName,
          lastName,
          phone: phone.trim() ? `${countryCode} ${phone.trim()}` : '',
          bloodGroup,
          dateOfBirth,
          availability,
          contactConsent,
          organizationName,
          bankName,
          registrationNumber,
          operatingHours,
          documentType: 'Blood Bank License',
          documentNotes: documentRef,
          avatarUrl,
          ...location,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'Registration failed.');
        return;
      }
      await onAuthenticated();
      onNavigate('/portal');
    } catch {
      setError('Network error while completing registration.');
    } finally {
      setSubmitting(false);
    }
  };

  if (registered) {
    return (
      <div className="flex-1 min-h-0 w-full flex items-center justify-center px-3 sm:px-4 py-6">
        <div className="max-w-md w-full bg-white dark:bg-[#171515] border border-[#E5DFD5] dark:border-[#2C2727] rounded-2xl p-6 sm:p-7 text-center space-y-4">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-[#F4EFEA]">Already Signed In</h1>
          <p className="text-sm text-slate-600 dark:text-stone-300">
            Your DonorHub profile is active{userEmail || firebaseUser?.email ? ` for ${userEmail || firebaseUser?.email}` : ''}.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/portal')}
            className="px-5 py-2.5 rounded-lg bg-[#8B0D1A] hover:bg-[#670626] text-white text-sm font-semibold cursor-pointer"
          >
            Open Dashboard
          </button>
        </div>
      </div>
    );
  }

  const renderProfileFields = (
    <div className="space-y-3">
      {/* Public Role Selection (ADMIN strictly excluded) */}
      <div className="space-y-1.5">
        <label className="block text-[11px] font-semibold text-slate-700 dark:text-stone-300">Select Account Role *</label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {[
            { id: 'DONOR' as const, title: 'Blood Donor', sub: 'Donate & respond' },
            { id: 'REQUESTER' as const, title: 'Requester', sub: 'Find donors & request' },
            { id: 'BLOOD_BANK' as const, title: 'Blood Bank', sub: 'Manage inventory' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRole(opt.id)}
              className={`text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
                role === opt.id
                  ? 'border-[#8B0D1A] bg-red-50/50 dark:bg-[#2E1418] text-slate-900 dark:text-[#F4EFEA]'
                  : 'border-slate-200 dark:border-[#302A2A] bg-white dark:bg-[#1E1A1A] hover:bg-slate-50 dark:hover:bg-[#262121] text-slate-700 dark:text-stone-300'
              }`}
            >
              <p className="text-xs font-semibold truncate">{opt.title}</p>
              <p className="text-[11px] text-slate-500 dark:text-stone-400 truncate">{opt.sub}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div>
          <label className="block text-[11px] font-medium text-slate-700 dark:text-stone-300 mb-0.5">First Name *</label>
          <input
            type="text"
            required
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-2.5 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-700 dark:text-stone-300 mb-0.5">Last Name *</label>
          <input
            type="text"
            required
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-2.5 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-700 dark:text-stone-300 mb-0.5">
            Phone {role !== 'REQUESTER' ? '*' : '(Optional)'}
          </label>
          <div className="flex gap-1.5">
            <select
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
              aria-label="Country Code"
              className="rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-2 py-1.5 text-xs lg:text-sm shrink-0 cursor-pointer"
            >
              <option value="+91">+91 (IN)</option>
              <option value="+1">+1 (US/CA)</option>
              <option value="+44">+44 (UK)</option>
              <option value="+971">+971 (UAE)</option>
              <option value="+965">+965 (KW)</option>
              <option value="+974">+974 (QA)</option>
              <option value="+966">+966 (SA)</option>
              <option value="+65">+65 (SG)</option>
              <option value="+60">+60 (MY)</option>
              <option value="+61">+61 (AU)</option>
            </select>
            <input
              type="tel"
              required={role !== 'REQUESTER'}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="9847123401"
              className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] placeholder:text-slate-400 dark:placeholder:text-stone-500 px-2.5 py-1.5 text-xs lg:text-sm"
            />
          </div>
        </div>
      </div>

      <AvatarUpload
        compact
        value={avatarUrl}
        onChange={setAvatarUrl}
        fallbackLabel={`${firstName} ${lastName}`.trim() || regEmail || firebaseUser?.email}
      />

      {role === 'DONOR' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100 dark:border-[#262222]">
          <div>
            <label className="block text-[11px] font-medium text-slate-700 dark:text-stone-300 mb-0.5">Blood Group *</label>
            <select
              value={bloodGroup}
              onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}
              className="w-full rounded-lg border border-slate-300 dark:border-[#383030] px-2.5 py-1.5 text-xs bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA]"
            >
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-700 dark:text-stone-300 mb-0.5">Date of Birth</label>
            <input
              type="date"
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-2.5 py-1.5 text-xs"
            />
          </div>
          <div className="flex flex-col justify-center space-y-1.5 pt-1">
            <label className="inline-flex items-center gap-2 text-[11px] text-slate-700 dark:text-stone-300 cursor-pointer">
              <input
                type="checkbox"
                checked={availability}
                onChange={(e) => setAvailability(e.target.checked)}
                className="rounded border-slate-300 dark:border-stone-600 text-red-700"
              />
              <span>Available to donate</span>
            </label>
            <label className="inline-flex items-center gap-2 text-[11px] text-slate-700 dark:text-stone-300 cursor-pointer">
              <input
                type="checkbox"
                checked={contactConsent}
                onChange={(e) => setContactConsent(e.target.checked)}
                className="rounded border-slate-300 dark:border-stone-600 text-red-700"
              />
              <span>Allow direct Call access</span>
            </label>
          </div>
        </div>
      )}

      {role === 'REQUESTER' && (
        <div className="pt-2 border-t border-slate-100 dark:border-[#262222]">
          <label className="block text-[11px] font-medium text-slate-700 dark:text-stone-300 mb-0.5">
            Hospital / Organization Name (Optional)
          </label>
          <input
            type="text"
            value={organizationName}
            onChange={(e) => setOrganizationName(e.target.value)}
            placeholder="Leave blank if registering as an individual requester"
            className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] placeholder:text-slate-400 dark:placeholder:text-stone-500 px-2.5 py-1.5 text-xs"
          />
        </div>
      )}

      {role === 'BLOOD_BANK' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 dark:border-[#262222]">
          <div>
            <label className="block text-[11px] font-medium text-slate-700 dark:text-stone-300 mb-0.5">Blood Bank Name *</label>
            <input
              type="text"
              required
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-700 dark:text-stone-300 mb-0.5">
              License / Reg Number *
            </label>
            <input
              type="text"
              required
              value={registrationNumber}
              onChange={(e) => setRegistrationNumber(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-700 dark:text-stone-300 mb-0.5">Operating Hours</label>
            <input
              type="text"
              value={operatingHours}
              onChange={(e) => setOperatingHours(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-700 dark:text-stone-300 mb-0.5">
              Verification Doc Notes
            </label>
            <input
              type="text"
              value={documentRef}
              onChange={(e) => setDocumentRef(e.target.value)}
              placeholder="Accreditation authority & reference"
              className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] placeholder:text-slate-400 dark:placeholder:text-stone-500 px-2.5 py-1.5 text-xs"
            />
          </div>
        </div>
      )}
    </div>
  );

  // Google-authenticated user finishing profile & mandatory location inside viewport
  if (firebaseUser) {
    return (
      <div className="flex-1 min-h-0 w-full max-w-340 mx-auto px-3 sm:px-6 py-2 sm:py-2.5 flex flex-col justify-center">
        <form onSubmit={handleSubmitGoogleRegistration} className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch min-h-0 max-h-[calc(100vh-120px)] overflow-y-auto pr-1">
          <div className="lg:col-span-6 bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-3 sm:p-4 flex flex-col justify-between gap-2.5">
            <div className="space-y-2.5">
              <div className="border-b border-slate-100 dark:border-[#262222] pb-2">
                <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-[#F4EFEA] flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-[#8B0D1A] dark:text-[#F87171]" />
                  <span>Complete DonorHub Registration</span>
                </h1>
                <p className="text-[11px] text-slate-500 dark:text-stone-400 mt-0.5">
                  Signed in as {firebaseUser.email} · Confirm your role and geographical location
                </p>
              </div>
              {renderProfileFields}
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 px-3 py-1.5 text-xs text-red-800 dark:text-red-300">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
          </div>

          <div className="lg:col-span-6 flex flex-col justify-between gap-2">
            <LocationPicker
              value={location}
              confirmed={locationConfirmed}
              onChange={setLocation}
              onConfirmChange={setLocationConfirmed}
              viewportFit
              label="Mandatory Registration Location *"
            />

            <div className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2.5">
              <span className="text-[11px] sm:text-xs text-slate-600 dark:text-stone-300">
                {locationConfirmed ? 'Location confirmed — ready to save.' : 'Confirm your map pin above to continue.'}
              </span>
              <button
                type="submit"
                disabled={submitting || !locationConfirmed}
                className="px-4 py-1.5 rounded-lg bg-[#8B0D1A] hover:bg-[#670626] disabled:opacity-50 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {submitting ? 'Creating Account...' : 'Confirm & Complete Registration'}
              </button>
            </div>
          </div>
        </form>
      </div>
    );
  }

  const switchTab = (next: 'login' | 'register') => {
    setAuthTab(next);
    setError('');
  };

  return (
    <div
      className={`flex-1 min-h-0 w-full max-w-340 mx-auto px-3 sm:px-6 pt-4 sm:pt-6 pb-8 sm:pb-10 flex flex-col ${
        authTab === 'login' ? 'justify-center' : 'justify-start'
      } gap-5 sm:gap-6 overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] scrollbar-none`}
    >
      {/* Shared Persistent Top Bar with Smooth Sliding Tab Indicator */}
      <div className="relative w-full flex flex-wrap items-center justify-center gap-2 shrink-0 min-h-9.5 mb-2">
        <AnimatePresence>
          {authTab === 'register' && (
            <motion.h1
              key="reg-title"
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="hidden md:flex md:absolute md:left-0 text-base lg:text-lg font-bold text-slate-900 dark:text-[#F4EFEA] items-center gap-2"
            >
              <UserPlus className="w-4 h-4 text-[#8B0D1A] dark:text-[#F87171]" />
              <span>Register on DonorHub</span>
            </motion.h1>
          )}
          {authTab === 'login' && (
            <motion.h1
              key="login-title"
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="hidden md:flex md:absolute md:left-0 text-base lg:text-lg font-bold text-slate-900 dark:text-[#F4EFEA] items-center gap-2"
            >
              <LockKeyhole className="w-4 h-4 text-[#8B0D1A] dark:text-[#F87171]" />
              <span>Sign In to DonorHub</span>
            </motion.h1>
          )}
        </AnimatePresence>

        <div className="relative inline-grid grid-cols-2 rounded-xl border border-[#EDE3E5] dark:border-[#302A2A] bg-white dark:bg-[#171515] p-1 shadow-2xs">
          {(
            [
              { id: 'login', label: 'Sign In' },
              { id: 'register', label: 'Create Account' },
            ] as const
          ).map((tabOption) => {
            const active = authTab === tabOption.id;
            return (
              <button
                key={tabOption.id}
                type="button"
                onClick={() => switchTab(tabOption.id)}
                className={`relative px-5 sm:px-6 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active ? 'text-white' : 'text-slate-600 dark:text-stone-300 hover:text-[#0B0B0B] dark:hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="auth-tab-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-[#8B0D1A]"
                  />
                )}
                <span className="relative z-10">{tabOption.label}</span>
              </button>
            );
          })}
        </div>

        <AnimatePresence>
          <motion.button
            key="google-auth-btn"
            type="button"
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 12 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={handleGoogleSignIn}
            aria-label="Continue with Google"
            title="Continue with Google"
            className="md:absolute md:right-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#1E1A1A] hover:bg-slate-50 dark:hover:bg-[#2A2424] text-xs font-semibold text-slate-700 dark:text-[#F4EFEA] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Continue with</span>
            <GoogleIcon className="w-4 h-4" />
          </motion.button>
        </AnimatePresence>
      </div>

      {/* Smooth Directional Panel Swap between Sign In and Create Account */}
      <AnimatePresence mode="wait" initial={false}>
        {authTab === 'login' ? (
          <motion.div
            key="login-panel"
            initial={{ opacity: 0, y: 16, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.99 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            className="w-full max-w-4xl mx-auto flex flex-col gap-4"
          >
            {error && (
              <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 px-4 py-3 text-xs lg:text-sm text-red-800 dark:text-red-300">
                {error}
              </div>
            )}

            <form onSubmit={handleCredentialsLogin} className="space-y-4">
              <div>
                <label className="block text-xs lg:text-sm font-medium text-slate-700 dark:text-stone-300 mb-1.5">Email Address *</label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] placeholder:text-slate-400 dark:placeholder:text-stone-500 px-3.5 py-2.5 text-xs lg:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs lg:text-sm font-medium text-slate-700 dark:text-stone-300 mb-1.5">Password *</label>
                <div className="relative">
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-xl border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] placeholder:text-slate-400 dark:placeholder:text-stone-500 px-3.5 py-2.5 pr-10 text-xs lg:text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((v) => !v)}
                    aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-stone-200 cursor-pointer"
                  >
                    {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#8B0D1A] hover:bg-[#670626] disabled:opacity-60 text-white text-sm lg:text-base font-semibold transition-colors cursor-pointer shadow-md"
                >
                  <LockKeyhole className="w-4 h-4" />
                  <span>{submitting ? 'Signing In...' : 'Sign In'}</span>
                </button>
              </div>
            </form>

            <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-[#2C2727] text-xs lg:text-sm text-slate-500 dark:text-stone-400">
              <span>New to DonorHub?</span>
              <button
                type="button"
                onClick={() => switchTab('register')}
                className="text-red-700 dark:text-[#F87171] font-semibold hover:underline cursor-pointer"
              >
                Create Account (Donor, Requester, or Blood Bank) →
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.form
            key="register-panel"
            initial={{ opacity: 0, y: 16, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.99 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            onSubmit={handleCredentialsRegister}
            className="w-full shrink-0 flex flex-col gap-2.5"
          >
            {/* Direct Flow Registration Container without boxed card div */}
            <div className="w-full max-w-4xl mx-auto flex flex-col gap-4 pb-10 sm:pb-14">
              {/* Step 1: Account Credentials */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 border-b border-slate-100 dark:border-[#262222] pb-2">
                  <span className="flex items-center justify-center w-6 h-6 rounded-full bg-[#8B0D1A] text-white text-xs font-bold">1</span>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-[#F4EFEA]">Account Credentials</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs lg:text-sm font-medium text-slate-700 dark:text-stone-300 mb-1">Email Address *</label>
                    <input
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-3 py-2 text-xs lg:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs lg:text-sm font-medium text-slate-700 dark:text-stone-300 mb-1">Password * (min 8)</label>
                    <div className="relative">
                      <input
                        type={showRegPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Minimum 8 characters"
                        className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-3 py-2 pr-9 text-xs lg:text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPassword((v) => !v)}
                        aria-label={showRegPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-stone-200 cursor-pointer"
                      >
                        {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs lg:text-sm font-medium text-slate-700 dark:text-stone-300 mb-1">Confirm Password *</label>
                    <div className="relative">
                      <input
                        type={showRegConfirmPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        placeholder="Re-enter password"
                        className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-3 py-2 pr-9 text-xs lg:text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegConfirmPassword((v) => !v)}
                        aria-label={showRegConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-stone-200 cursor-pointer"
                      >
                        {showRegConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Step 2: Role & Profile Details */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center gap-2 border-b border-slate-100 dark:border-[#262222] pb-2">
                  <span className="flex items-center justify-center w-6 h-6 rounded-full bg-[#8B0D1A] text-white text-xs font-bold">2</span>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-[#F4EFEA]">Profile & Role Information</h3>
                </div>
                {renderProfileFields}
              </div>

              {/* Step 3: Location Picker */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center gap-2 border-b border-slate-100 dark:border-[#262222] pb-2">
                  <span className="flex items-center justify-center w-6 h-6 rounded-full bg-[#8B0D1A] text-white text-xs font-bold">3</span>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-[#F4EFEA]">Geographical Location</h3>
                </div>
                <LocationPicker
                  value={location}
                  confirmed={locationConfirmed}
                  onChange={setLocation}
                  onConfirmChange={setLocationConfirmed}
                  viewportFit
                  label="Mandatory Registration Location *"
                />
              </div>

              {/* Error and Submit Action */}
              <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-[#262222]">
                {error && (
                  <div className="flex items-start gap-2 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 px-3 py-2 text-xs text-red-800 dark:text-red-300">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 dark:bg-[#1F1B1B] p-3.5 rounded-xl border border-slate-200 dark:border-[#2C2727]">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => switchTab('login')}
                      className="text-xs font-medium text-slate-600 dark:text-stone-300 hover:underline cursor-pointer"
                    >
                      Already have an account? Sign In
                    </button>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-slate-500 dark:text-stone-400">
                      {locationConfirmed ? 'Location confirmed!' : 'Confirm location pin above to enable register.'}
                    </span>
                    <button
                      type="submit"
                      disabled={submitting || !locationConfirmed}
                      className="px-6 py-2.5 rounded-xl bg-[#8B0D1A] hover:bg-[#670626] disabled:opacity-50 text-white text-sm font-bold transition-colors cursor-pointer shadow-md"
                    >
                      {submitting ? 'Creating Account...' : 'Complete Registration'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
};
