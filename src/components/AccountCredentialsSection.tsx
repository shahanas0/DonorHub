import React, { useEffect, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, Mail, PencilLine, ShieldCheck, X } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';

interface AccountCredentialsSectionProps {
  email: string;
  hasPassword?: boolean;
  onUpdated: () => Promise<void>;
  title?: string;
  subtitle?: string;
}

type EditMode = 'closed' | 'email' | 'password';

export const AccountCredentialsSection: React.FC<AccountCredentialsSectionProps> = ({
  email,
  hasPassword = false,
  onUpdated,
  title = 'Email & Password Credentials',
  subtitle = 'View your sign-in email and password status, or update either credential securely.',
}) => {
  const [mode, setMode] = useState<EditMode>('closed');
  const [nextEmail, setNextEmail] = useState(email);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (mode !== 'email') {
      setNextEmail(email);
    }
  }, [email, mode]);

  const openMode = (target: EditMode) => {
    setError('');
    setFeedback('');
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowCurrent(false);
    setShowNew(false);
    setShowConfirm(false);
    setNextEmail(email);
    setMode(target);
  };

  const closeForm = () => {
    setMode('closed');
    setError('');
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');

    if (mode === 'email') {
      const normalized = nextEmail.trim().toLowerCase();
      if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
        setError('Please enter a valid email address.');
        return;
      }
      if (normalized === email.trim().toLowerCase()) {
        setError('Please enter a different email address.');
        return;
      }
      if (hasPassword && !currentPassword) {
        setError('Enter your current password to verify this email change.');
        return;
      }
    }

    if (mode === 'password') {
      if (hasPassword && !currentPassword) {
        setError('Enter your current password first.');
        return;
      }
      if (newPassword.length < 8) {
        setError('New password must be at least 8 characters long.');
        return;
      }
      if (newPassword !== confirmPassword) {
        setError('New password and confirmation do not match.');
        return;
      }
    }

    setSaving(true);
    try {
      const payload =
        mode === 'email'
          ? {
              email: nextEmail.trim().toLowerCase(),
              currentPassword: hasPassword ? currentPassword : undefined,
            }
          : {
              currentPassword: hasPassword ? currentPassword : undefined,
              newPassword,
            };

      const resp = await authFetch('/api/auth/credentials', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'Unable to update credentials.');
        return;
      }

      setFeedback(data.message || 'Credentials updated successfully.');
      setMode('closed');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      await onUpdated();
    } catch {
      setError('Network error while updating account credentials.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-[#282323] pb-4">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#8B0D1A]/10 dark:bg-[#8B0D1A]/25 text-[#8B0D1A] dark:text-[#FCA5A5] flex items-center justify-center shrink-0 mt-0.5">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-[#F4EFEA]">{title}</h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-stone-400 mt-0.5">{subtitle}</p>
          </div>
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-800 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Email & Password summary rows */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-[#2C2727] bg-[#F5F2ED]/50 dark:bg-[#1E1A1A] p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-stone-400">
              <Mail className="w-3.5 h-3.5 text-[#8B0D1A] dark:text-[#F87171]" />
              <span>Account Email</span>
            </div>
            <p className="mt-1.5 text-sm font-medium text-slate-900 dark:text-[#F4EFEA] font-mono truncate" title={email}>
              {email || 'No email on file'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => (mode === 'email' ? closeForm() : openMode('email'))}
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#3A3333] bg-white dark:bg-[#141111] hover:bg-slate-50 dark:hover:bg-[#262121] text-xs font-semibold text-slate-800 dark:text-stone-200 transition-colors cursor-pointer"
          >
            <PencilLine className="w-3.5 h-3.5 text-[#8B0D1A] dark:text-[#F87171]" />
            <span>{mode === 'email' ? 'Editing' : 'Change'}</span>
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#2C2727] bg-[#F5F2ED]/50 dark:bg-[#1E1A1A] p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-stone-400">
              <KeyRound className="w-3.5 h-3.5 text-[#8B0D1A] dark:text-[#F87171]" />
              <span>Password</span>
            </div>
            {hasPassword ? (
              <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-[#F4EFEA] font-mono tracking-widest">
                ••••••••••••
              </p>
            ) : (
              <p className="mt-1.5 text-xs font-medium text-slate-600 dark:text-stone-400">
                Not set (Google Sign-In active)
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => (mode === 'password' ? closeForm() : openMode('password'))}
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#3A3333] bg-white dark:bg-[#141111] hover:bg-slate-50 dark:hover:bg-[#262121] text-xs font-semibold text-slate-800 dark:text-stone-200 transition-colors cursor-pointer"
          >
            <PencilLine className="w-3.5 h-3.5 text-[#8B0D1A] dark:text-[#F87171]" />
            <span>{mode === 'password' ? 'Editing' : hasPassword ? 'Change' : 'Set Password'}</span>
          </button>
        </div>
      </div>

      {/* Inline Change Form */}
      {mode !== 'closed' && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 dark:border-[#2C2727] bg-slate-50/80 dark:bg-[#1E1A1A] p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F4EFEA]">
                {mode === 'email'
                  ? 'Change Account Email Address'
                  : hasPassword
                    ? 'Change Account Password'
                    : 'Set an Account Password'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-stone-400 mt-0.5">
                {mode === 'email'
                  ? hasPassword
                    ? 'Confirm your current password to update your sign-in email.'
                    : 'Update the email address associated with your DonorHub account.'
                  : hasPassword
                    ? 'Enter your current password followed by a new password (at least 8 characters).'
                    : 'Add a password so you can also sign in with email and password alongside Google.'}
              </p>
            </div>
            <button
              type="button"
              onClick={closeForm}
              aria-label="Close credential editor"
              className="p-1.5 rounded-lg text-slate-500 dark:text-stone-400 hover:bg-slate-200/70 dark:hover:bg-[#2B2525] hover:text-slate-800 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {mode === 'email' && (
              <div className={hasPassword ? '' : 'sm:col-span-2'}>
                <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">
                  New Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={nextEmail}
                  onChange={(e) => setNextEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-lg border border-slate-300 dark:border-[#342E2E] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-3 py-2 text-sm focus:border-[#8B0D1A] dark:focus:border-[#EF4444] focus:outline-none"
                />
              </div>
            )}

            {hasPassword && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">
                  Current Password *
                </label>
                <div className="relative">
                  <input
                    type={showCurrent ? 'text' : 'password'}
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password"
                    className="w-full rounded-lg border border-slate-300 dark:border-[#342E2E] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-3 py-2 pr-9 text-sm focus:border-[#8B0D1A] dark:focus:border-[#EF4444] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrent((v) => !v)}
                    aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-stone-200 cursor-pointer"
                  >
                    {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {mode === 'password' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">
                    New Password * (min 8 chars)
                  </label>
                  <div className="relative">
                    <input
                      type={showNew ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="w-full rounded-lg border border-slate-300 dark:border-[#342E2E] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-3 py-2 pr-9 text-sm focus:border-[#8B0D1A] dark:focus:border-[#EF4444] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNew((v) => !v)}
                      aria-label={showNew ? 'Hide new password' : 'Show new password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-stone-200 cursor-pointer"
                    >
                      {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">
                    Confirm New Password *
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirm ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className="w-full rounded-lg border border-slate-300 dark:border-[#342E2E] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-3 py-2 pr-9 text-sm focus:border-[#8B0D1A] dark:focus:border-[#EF4444] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((v) => !v)}
                      aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-stone-200 cursor-pointer"
                    >
                      {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={closeForm}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#3A3333] bg-white dark:bg-[#141111] hover:bg-slate-100 dark:hover:bg-[#262121] text-xs font-semibold text-slate-700 dark:text-stone-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-[#8B0D1A] hover:bg-[#670626] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              {saving
                ? 'Saving...'
                : mode === 'email'
                  ? 'Update Email'
                  : hasPassword
                    ? 'Update Password'
                    : 'Set Password'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
