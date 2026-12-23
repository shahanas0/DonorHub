import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  CheckCircle2,
  ClipboardList,
  Download,
  Droplets,
  Eye,
  EyeOff,
  FileSpreadsheet,
  HeartHandshake,
  LayoutDashboard,
  Lock,
  RefreshCw,
  ScrollText,
  Settings,
  ShieldCheck,
  Trash2,
  TrendingUp,
  User,
  UserCheck,
  Users,
} from 'lucide-react';
import { AccountCredentialsSection } from '../components/AccountCredentialsSection.tsx';
import { AvatarUpload } from '../components/AvatarUpload.tsx';
import { BarComparisonChart, ForecastLineChart } from '../components/Charts.tsx';
import type { AdminTab } from '../components/PortalSubNav.tsx';
import { authFetch, setCustomSessionToken, signInWithGoogle } from '../lib/firebase.ts';
import { scrollToElement } from '../lib/scroll.ts';
import { BLOOD_GROUPS, type AuthUser, type ForecastSummary } from '../types/donorhub.ts';

interface AdminOverview {
  stats: {
    totalUsers: number;
    totalDonors: number;
    availableDonors: number;
    totalRequesters: number;
    totalBloodBanks: number;
    verifiedBloodBanks: number;
    pendingVerifications: number;
    totalRequests: number;
    pendingRequests: number;
    fulfilledRequests: number;
    cancelledRequests: number;
    activeInventoryUnits: number;
    expiredInventoryBatches: number;
  };
  charts: {
    bloodGroupDemand: Record<string, number>;
    bloodGroupSupply: Record<string, number>;
    regionalDemand: Record<string, number>;
  };
}

interface AdminPortalProps {
  firebaseUser: { uid: string; email: string; name: string } | null;
  user: AuthUser | null;
  isInitialAdminCandidate: boolean;
  adminPasscodeConfigured: boolean;
  onAdminAuthenticated: () => Promise<void>;
  activeTab?: AdminTab;
  onTabChange?: (tab: AdminTab) => void;
}

export const AdminPortal: React.FC<AdminPortalProps> = ({
  firebaseUser,
  user,
  onAdminAuthenticated,
  activeTab,
  onTabChange,
}) => {
  const adminMainRef = useRef<HTMLElement | null>(null);
  const [internalTab, setInternalTab] = useState<AdminTab>('dashboard');
  const tab = activeTab ?? internalTab;
  const setTab = (next: AdminTab) => {
    setInternalTab(next);
    onTabChange?.(next);
    scrollToElement(adminMainRef.current, 60);
  };
  const [adminStatusLoading, setAdminStatusLoading] = useState(true);
  const [adminConfigured, setAdminConfigured] = useState(true);
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirmPassword, setSetupConfirmPassword] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [showSetupPassword, setShowSetupPassword] = useState(false);
  const [showSetupConfirmPassword, setShowSetupConfirmPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [usersList, setUsersList] = useState<AuthUser[]>([]);
  const [donorsList, setDonorsList] = useState<Array<{ user: AuthUser; profile: Record<string, unknown> }>>([]);
  const [requestersList, setRequestersList] = useState<Array<{ user: AuthUser; profile: Record<string, unknown> }>>([]);
  const [banksList, setBanksList] = useState<Array<{ user: AuthUser; bank: Record<string, unknown> }>>([]);
  const [verifsList, setVerifsList] = useState<
    Array<{ verification: Record<string, unknown>; user: AuthUser; bloodBank: Record<string, unknown> | null }>
  >([]);
  const [requestsList, setRequestsList] = useState<Array<{ request: Record<string, unknown>; requester: AuthUser }>>([]);
  const [inventoryList, setInventoryList] = useState<Array<Record<string, unknown>>>([]);
  const [forecast, setForecast] = useState<ForecastSummary | null>(null);
  const [adminNotifications, setAdminNotifications] = useState<
    Array<{ notification: Record<string, unknown>; user: AuthUser }>
  >([]);
  const [auditLogs, setAuditLogs] = useState<Array<Record<string, unknown>>>([]);
  const [settingsList, setSettingsList] = useState<Array<{ id: number; key: string; value: string }>>([]);

  const [remarksMap, setRemarksMap] = useState<Record<number, string>>({});
  const [broadcastRole, setBroadcastRole] = useState('ALL');
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [refreshingForecast, setRefreshingForecast] = useState(false);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<number | null>(null);
  const [deletingUserId, setDeletingUserId] = useState<number | null>(null);

  // Admin profile editing state
  const [adminFirstName, setAdminFirstName] = useState(user?.firstName ?? '');
  const [adminLastName, setAdminLastName] = useState(user?.lastName ?? '');
  const [adminPhone, setAdminPhone] = useState(user?.phone ?? '');
  const [adminAvatarUrl, setAdminAvatarUrl] = useState(user?.avatarUrl ?? '');
  const [adminProfileSaving, setAdminProfileSaving] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState('');
  const [profileError, setProfileError] = useState('');

  useEffect(() => {
    if (user) {
      setAdminFirstName(user.firstName || '');
      setAdminLastName(user.lastName || '');
      setAdminPhone(user.phone || '');
      setAdminAvatarUrl(user.avatarUrl || '');
    }
  }, [user]);

  const handleSaveAdminProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    setError('');
    setProfileFeedback('');
    setProfileError('');

    setAdminProfileSaving(true);
    try {
      const resp = await authFetch('/api/admin/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: adminFirstName,
          lastName: adminLastName,
          phone: adminPhone,
          avatarUrl: adminAvatarUrl,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        const msg = data.error || 'Failed to update administrator profile.';
        setError(msg);
        setProfileError(msg);
        return;
      }
      if (data.user) {
        setAdminFirstName(data.user.firstName || '');
        setAdminLastName(data.user.lastName || '');
        setAdminPhone(data.user.phone || '');
        setAdminAvatarUrl(data.user.avatarUrl || '');
      }
      const successMsg = data.message || 'Administrator profile updated successfully.';
      setFeedback(successMsg);
      setProfileFeedback(successMsg);
      await onAdminAuthenticated();
    } catch {
      const msg = 'Network error while updating administrator profile.';
      setError(msg);
      setProfileError(msg);
    } finally {
      setAdminProfileSaving(false);
    }
  };

  const isAdmin = user?.role === 'ADMIN';

  useEffect(() => {
    if (isAdmin) return;
    let active = true;
    setAdminStatusLoading(true);
    fetch('/api/auth/admin-status')
      .then((r) => r.json())
      .then((d) => {
        if (active && typeof d.adminConfigured === 'boolean') {
          setAdminConfigured(d.adminConfigured);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setAdminStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isAdmin]);

  const loadTab = async (activeTab: AdminTab) => {
    setError('');
    try {
      if (activeTab === 'dashboard' || activeTab === 'analytics' || activeTab === 'reports') {
        const resp = await authFetch('/api/admin/overview');
        if (resp.ok) setOverview(await resp.json());
      }
      if (activeTab === 'users') {
        const resp = await authFetch('/api/admin/users');
        if (resp.ok) setUsersList((await resp.json()).users || []);
      }
      if (activeTab === 'donors') {
        const resp = await authFetch('/api/admin/donors');
        if (resp.ok) setDonorsList((await resp.json()).donors || []);
      }
      if (activeTab === 'requesters') {
        const resp = await authFetch('/api/admin/requesters');
        if (resp.ok) setRequestersList((await resp.json()).requesters || []);
      }
      if (activeTab === 'bloodbanks') {
        const resp = await authFetch('/api/admin/bloodbanks');
        if (resp.ok) setBanksList((await resp.json()).bloodBanks || []);
      }
      if (activeTab === 'verifications') {
        const resp = await authFetch('/api/admin/verifications');
        if (resp.ok) setVerifsList((await resp.json()).verifications || []);
      }
      if (activeTab === 'requests') {
        const resp = await authFetch('/api/admin/requests');
        if (resp.ok) setRequestsList((await resp.json()).requests || []);
      }
      if (activeTab === 'inventory') {
        const resp = await authFetch('/api/admin/inventory');
        if (resp.ok) setInventoryList((await resp.json()).inventory || []);
      }
      if (activeTab === 'forecast') {
        const resp = await authFetch('/api/admin/demand-forecast');
        if (resp.ok) setForecast((await resp.json()).forecast || null);
      }
      if (activeTab === 'notifications') {
        const resp = await authFetch('/api/admin/notifications');
        if (resp.ok) setAdminNotifications((await resp.json()).notifications || []);
      }
      if (activeTab === 'audit') {
        const resp = await authFetch('/api/admin/audit-logs');
        if (resp.ok) setAuditLogs((await resp.json()).auditLogs || []);
      }
      if (activeTab === 'settings') {
        const resp = await authFetch('/api/admin/settings');
        if (resp.ok) setSettingsList((await resp.json()).settings || []);
      }
    } catch {
      setError('Failed to fetch administrator data.');
    }
  };

  useEffect(() => {
    if (isAdmin) {
      void loadTab(tab);
    }
  }, [isAdmin, tab]);

  const handleAdminCredentialsLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');

    if (!adminConfigured) {
      if (setupPassword.length < 8) {
        setAuthError('Administrator password must be at least 8 characters.');
        return;
      }
      if (setupPassword !== setupConfirmPassword) {
        setAuthError('Passwords do not match.');
        return;
      }
    }

    setAuthBusy(true);
    try {
      const resp = await fetch('/api/auth/admin-credentials-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          adminConfigured
            ? { email: adminEmail.trim(), password: adminPassword }
            : { email: adminEmail.trim(), setupPassword },
        ),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setAuthError(data.error || 'Administrator authentication rejected.');
        return;
      }
      setCustomSessionToken(data.token);
      await onAdminAuthenticated();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to authenticate as Admin.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAdminGoogleLogin = async () => {
    setAuthError('');
    setAuthBusy(true);
    try {
      setCustomSessionToken(null);
      if (!firebaseUser) {
        await signInWithGoogle();
      }
      const resp = await authFetch('/api/auth/admin-login', {
        method: 'POST',
        body: JSON.stringify({ passcode: adminPassword }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setAuthError(data.error || 'Google account is not authorized for Administrator access.');
        return;
      }
      await onAdminAuthenticated();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleToggleUserActive = async (targetUser: AuthUser) => {
    setFeedback('');
    setError('');
    const resp = await authFetch(`/api/admin/users/${targetUser.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !targetUser.isActive }),
    });
    const d = await resp.json();
    if (!resp.ok) {
      setError(d.error || 'Unable to update user.');
      return;
    }
    setFeedback(`Updated status for ${targetUser.email}.`);
    await loadTab('users');
  };

  const handleDeleteUser = async (targetUser: AuthUser) => {
    setFeedback('');
    setError('');
    setDeletingUserId(targetUser.id);
    try {
      const resp = await authFetch(`/api/admin/users/${targetUser.id}`, {
        method: 'DELETE',
      });
      const raw = await resp.text();
      let d: { error?: string } = {};
      if (raw) {
        try {
          d = JSON.parse(raw) as { error?: string };
        } catch {
          setError(
            resp.ok
              ? 'Server returned an unexpected response. Copy the latest server.ts and restart the backend server.'
              : `Delete failed (${resp.status}). Make sure server.ts is updated and restarted.`,
          );
          return;
        }
      }
      if (!resp.ok) {
        setError(
          d.error ||
            (resp.status === 404
              ? 'Delete route not active on the running server (404). Copy server.ts and restart your backend server.'
              : `Unable to delete user account (${resp.status}).`),
        );
        return;
      }
      setConfirmDeleteUserId(null);
      setFeedback(`Deleted account ${targetUser.email}.`);
      await loadTab('users');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach the server while deleting user account.');
    } finally {
      setDeletingUserId(null);
    }
  };

  const handleReviewVerification = async (id: number, status: 'APPROVED' | 'REJECTED') => {
    setFeedback('');
    setError('');
    const resp = await authFetch(`/api/admin/verifications/${id}/review`, {
      method: 'POST',
      body: JSON.stringify({ status, remarks: remarksMap[id] || '' }),
    });
    const d = await resp.json();
    if (!resp.ok) {
      setError(d.error || 'Failed to review verification.');
      return;
    }
    setFeedback(`Verification #${id} marked ${status}.`);
    await loadTab('verifications');
  };

  const handleRefreshForecast = async () => {
    setRefreshingForecast(true);
    setFeedback('');
    try {
      const resp = await authFetch('/api/admin/demand-forecast/refresh', { method: 'POST' });
      const d = await resp.json();
      if (resp.ok) {
        setForecast(d.forecast);
        setFeedback('Demand forecast recalculated and snapshot saved.');
      }
    } finally {
      setRefreshingForecast(false);
    }
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    setError('');
    const resp = await authFetch('/api/admin/notifications/broadcast', {
      method: 'POST',
      body: JSON.stringify({
        targetRole: broadcastRole,
        title: broadcastTitle,
        message: broadcastMsg,
      }),
    });
    const d = await resp.json();
    if (!resp.ok) {
      setError(d.error || 'Broadcast failed.');
      return;
    }
    setBroadcastTitle('');
    setBroadcastMsg('');
    setFeedback(`Broadcast delivered to ${d.sentCount} active user(s).`);
    await loadTab('notifications');
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    setError('');
    const resp = await authFetch('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({ settings: settingsList }),
    });
    if (!resp.ok) {
      setError('Failed to save settings.');
      return;
    }
    setFeedback('Platform settings updated and audited.');
  };

  const downloadCsvReport = () => {
    if (!overview) return;
    const rows = [
      ['Metric', 'Value'],
      ['Total Users', String(overview.stats.totalUsers)],
      ['Total Donors', String(overview.stats.totalDonors)],
      ['Available Donors', String(overview.stats.availableDonors)],
      ['Total Requesters', String(overview.stats.totalRequesters)],
      ['Total Blood Banks', String(overview.stats.totalBloodBanks)],
      ['Verified Blood Banks', String(overview.stats.verifiedBloodBanks)],
      ['Pending Verifications', String(overview.stats.pendingVerifications)],
      ['Total Requests', String(overview.stats.totalRequests)],
      ['Pending Requests', String(overview.stats.pendingRequests)],
      ['Fulfilled Requests', String(overview.stats.fulfilledRequests)],
      ['Cancelled Requests', String(overview.stats.cancelledRequests)],
      ['Active Inventory Units', String(overview.stats.activeInventoryUnits)],
      ...BLOOD_GROUPS.map((bg) => [`Demand Units (${bg})`, String(overview.charts.bloodGroupDemand[bg] ?? 0)]),
      ...BLOOD_GROUPS.map((bg) => [`Supply Units (${bg})`, String(overview.charts.bloodGroupSupply[bg] ?? 0)]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DonorHub_Network_Report_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Custom Admin-Only Login Gate (No public or admin registration)
  if (!isAdmin) {
    return (
      <div className="max-w-md mx-auto px-3 sm:px-4 py-10 sm:py-14">
        <div className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-2xl p-6 sm:p-8 space-y-5 transition-colors">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-red-700 dark:text-[#F87171]">
              <Lock className="w-4 h-4" />
              <span>DonorHub Custom Admin Console</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F4EFEA]">
              {adminConfigured ? 'Administrator Sign In' : 'Initial Administrator Setup'}
            </h1>
            <p className="text-xs text-slate-600 dark:text-stone-300 leading-relaxed">
              {adminConfigured
                ? 'Administrator login only. Public accounts cannot register or escalate to administrator privileges.'
                : 'No administrator credentials exist yet. Set the initial administrator email and password to lock and open the console.'}
            </p>
          </div>

          {adminStatusLoading ? (
            <p className="text-xs text-slate-500 dark:text-stone-400 py-4">Checking administrator status...</p>
          ) : (
            <form onSubmit={handleAdminCredentialsLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">
                  Administrator Email *
                </label>
                <input
                  type="email"
                  required
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="admin@donorhub.org"
                  className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] placeholder:text-slate-400 dark:placeholder:text-stone-500 px-3 py-2 text-sm"
                />
              </div>

              {adminConfigured ? (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">
                    Administrator Password *
                  </label>
                  <div className="relative">
                    <input
                      type={showAdminPassword ? 'text' : 'password'}
                      required
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="Enter administrator password"
                      className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] placeholder:text-slate-400 dark:placeholder:text-stone-500 px-3 py-2 pr-10 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminPassword((v) => !v)}
                      aria-label={showAdminPassword ? 'Hide administrator password' : 'Show administrator password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-stone-200 cursor-pointer"
                    >
                      {showAdminPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">
                      Set Administrator Password * (min 8 chars)
                    </label>
                    <div className="relative">
                      <input
                        type={showSetupPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={setupPassword}
                        onChange={(e) => setSetupPassword(e.target.value)}
                        placeholder="Minimum 8 characters"
                        className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] placeholder:text-slate-400 dark:placeholder:text-stone-500 px-3 py-2 pr-10 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSetupPassword((v) => !v)}
                        aria-label={showSetupPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-stone-200 cursor-pointer"
                      >
                        {showSetupPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">
                      Confirm Administrator Password *
                    </label>
                    <div className="relative">
                      <input
                        type={showSetupConfirmPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={setupConfirmPassword}
                        onChange={(e) => setSetupConfirmPassword(e.target.value)}
                        placeholder="Re-enter administrator password"
                        className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] placeholder:text-slate-400 dark:placeholder:text-stone-500 px-3 py-2 pr-10 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSetupConfirmPassword((v) => !v)}
                        aria-label={showSetupConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-stone-200 cursor-pointer"
                      >
                        {showSetupConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </>
              )}

              {authError && (
                <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-800 dark:text-red-300">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-2.5 px-4 rounded-lg bg-slate-900 dark:bg-[#8B0D1A] hover:bg-slate-800 dark:hover:bg-[#670626] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer transition-colors"
              >
                {authBusy
                  ? 'Verifying...'
                  : adminConfigured
                    ? 'Sign In to Admin Console'
                    : 'Set Password & Open Admin Console'}
              </button>
            </form>
          )}

          {adminConfigured && (
            <div className="pt-2 border-t border-slate-100 dark:border-[#262222] space-y-2">
              <button
                type="button"
                disabled={authBusy}
                onClick={handleAdminGoogleLogin}
                className="w-full py-2 px-4 rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#211C1C] hover:bg-slate-50 dark:hover:bg-[#2B2525] text-xs font-semibold text-slate-700 dark:text-[#F4EFEA] cursor-pointer transition-colors"
              >
                Or Verify with Authorized Google Account
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'profile', label: 'Admin Profile', icon: User },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'donors', label: 'Donors', icon: HeartHandshake },
    { id: 'requesters', label: 'Requesters', icon: UserCheck },
    { id: 'bloodbanks', label: 'Blood Banks', icon: Building2 },
    { id: 'verifications', label: 'Verifications', icon: ShieldCheck },
    { id: 'requests', label: 'Blood Requests', icon: ClipboardList },
    { id: 'inventory', label: 'Inventory Monitor', icon: Droplets },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'forecast', label: 'AI Demand Forecast', icon: TrendingUp },
    { id: 'reports', label: 'Reports', icon: FileSpreadsheet },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'audit', label: 'Audit Logs', icon: ScrollText },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="max-w-360 mx-auto px-3 sm:px-6 py-4 sm:py-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        <aside className="lg:col-span-3 xl:col-span-2 lg:sticky lg:top-28 bg-slate-900 dark:bg-[#161313] border border-transparent dark:border-[#2C2727] text-slate-100 rounded-xl p-2.5 sm:p-3">
          <div className="px-2.5 sm:px-3 py-2 border-b border-slate-800 dark:border-[#262222] mb-2 flex items-center justify-between lg:block gap-2">
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs text-slate-400">Custom Admin Console</p>
              <p className="text-xs sm:text-sm font-semibold text-white truncate">{user.email}</p>
            </div>
            <span className="lg:hidden px-2 py-0.5 rounded bg-red-900/60 text-red-200 text-[10px] font-semibold uppercase tracking-wide shrink-0">
              Admin
            </span>
          </div>
          <nav
            aria-label="Admin Console Sections"
            className="flex lg:flex-col overflow-x-auto lg:overflow-visible gap-1 pb-1 lg:pb-0 no-scrollbar"
          >
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`shrink-0 lg:w-full flex items-center gap-2 sm:gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  tab === item.id
                    ? 'bg-red-700 text-white'
                    : 'text-slate-300 hover:bg-slate-800 dark:hover:bg-[#241F1F] hover:text-white'
                }`}
              >
                <item.icon className="w-4 h-4 shrink-0" />
                <span className="lg:truncate">{item.label}</span>
              </button>
            ))}
          </nav>
        </aside>

        <main ref={adminMainRef} className="scroll-mt-36 lg:col-span-9 xl:col-span-10 space-y-6 min-w-0">
          {feedback && (
            <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}
          {error && (
            <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-800 dark:text-red-300">
              {error}
            </div>
          )}

          {tab === 'profile' && user && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-[#2C2727] pb-4">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F4EFEA]">
                    Administrator Profile &amp; Security
                  </h1>
                  <p className="text-xs text-slate-600 dark:text-stone-300 mt-1">
                    Manage your administrator credentials, contact information, and platform access settings.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full bg-red-100 dark:bg-red-950/60 text-[#8B0D1A] dark:text-[#F87171] text-xs font-semibold">
                    Super Admin
                  </span>
                  <span className="px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-xs font-medium">
                    Active Account
                  </span>
                </div>
              </div>

              {/* Profile Summary Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 border border-slate-200 dark:border-[#2C2727] rounded-xl bg-white dark:bg-[#171515] divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-[#2C2727] transition-colors">
                <div className="p-4">
                  <p className="text-xs text-slate-500 dark:text-stone-400">Administrator Email</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-[#F4EFEA] font-mono truncate">
                    {user.email}
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-xs text-slate-500 dark:text-stone-400">System Role &amp; Access</p>
                  <p className="mt-1 text-sm font-semibold text-[#8B0D1A] dark:text-[#F87171]">
                    Full Platform Control
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-xs text-slate-500 dark:text-stone-400">Member Since</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-[#F4EFEA] font-mono">
                    {new Date(user.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveAdminProfile} className="space-y-6">
                {/* Personal Information */}
                <div className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-6 space-y-4 transition-colors">
                  <div className="flex items-center gap-2 border-b border-slate-100 dark:border-[#262222] pb-3">
                    <User className="w-4 h-4 text-[#8B0D1A] dark:text-[#F87171]" />
                    <h2 className="text-base font-semibold text-slate-900 dark:text-[#F4EFEA]">Admin Identity &amp; Contact Details</h2>
                  </div>

                  <AvatarUpload
                    value={adminAvatarUrl}
                    onChange={setAdminAvatarUrl}
                    fallbackLabel={`${adminFirstName} ${adminLastName}`.trim() || user.email}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">
                        First Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={adminFirstName}
                        onChange={(e) => setAdminFirstName(e.target.value)}
                        placeholder="Administrator first name"
                        className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] placeholder:text-slate-400 dark:placeholder:text-stone-500 px-3 py-2 text-sm focus:border-[#8B0D1A] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">
                        Last Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={adminLastName}
                        onChange={(e) => setAdminLastName(e.target.value)}
                        placeholder="Administrator last name"
                        className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] placeholder:text-slate-400 dark:placeholder:text-stone-500 px-3 py-2 text-sm focus:border-[#8B0D1A] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">
                      Emergency Contact Phone
                    </label>
                    <input
                      type="tel"
                      value={adminPhone}
                      onChange={(e) => setAdminPhone(e.target.value)}
                      placeholder="+65 9123 4567"
                      className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] placeholder:text-slate-400 dark:placeholder:text-stone-500 px-3 py-2 text-sm focus:border-[#8B0D1A] focus:outline-none"
                    />
                    <p className="text-[11px] text-slate-500 dark:text-stone-400 mt-1">
                      For critical regional blood escalation alerts.
                    </p>
                  </div>
                </div>

                {profileFeedback && (
                  <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{profileFeedback}</span>
                  </div>
                )}
                {profileError && (
                  <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-800 dark:text-red-300">
                    {profileError}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100 dark:border-[#262222]">
                  <p className="text-xs text-slate-500 dark:text-stone-400">
                    Changes are automatically logged to the administrator audit trail.
                  </p>
                  <button
                    type="submit"
                    disabled={adminProfileSaving}
                    className="px-6 py-2.5 rounded-lg bg-[#8B0D1A] hover:bg-[#670626] disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    {adminProfileSaving ? 'Saving Profile...' : 'Save Administrator Profile'}
                  </button>
                </div>
              </form>

              <AccountCredentialsSection
                email={user.email}
                hasPassword={user.hasPassword}
                title="Administrator Email & Password"
                subtitle="View your primary login email and password status, or update either credential."
                onUpdated={async () => {
                  await onAdminAuthenticated();
                }}
              />
            </div>
          )}

          {(tab === 'dashboard' || tab === 'analytics') && overview && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F4EFEA]">
                  {tab === 'dashboard' ? 'Platform Administration Overview' : 'Blood Demand & Supply Analytics'}
                </h1>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3">
                {[
                  { label: 'Total Users', val: overview.stats.totalUsers },
                  { label: 'Total Donors', val: overview.stats.totalDonors },
                  { label: 'Available Donors', val: overview.stats.availableDonors },
                  { label: 'Total Requesters', val: overview.stats.totalRequesters },
                  { label: 'Blood Banks', val: overview.stats.totalBloodBanks },
                  { label: 'Verified Banks', val: overview.stats.verifiedBloodBanks },
                  { label: 'Pending Verifications', val: overview.stats.pendingVerifications },
                  { label: 'Total Blood Requests', val: overview.stats.totalRequests },
                  { label: 'Pending / Active Requests', val: overview.stats.pendingRequests },
                  { label: 'Fulfilled Requests', val: overview.stats.fulfilledRequests },
                  { label: 'Cancelled Requests', val: overview.stats.cancelledRequests },
                  { label: 'Reported Active Units', val: overview.stats.activeInventoryUnits },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-xl border border-slate-200 dark:border-[#2C2727] bg-white dark:bg-[#171515] p-3.5 sm:p-4 transition-colors"
                  >
                    <p className="text-[11px] sm:text-xs text-slate-500 dark:text-stone-400">{kpi.label}</p>
                    <p className="mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-[#F4EFEA]">
                      {kpi.val}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-5 space-y-3 transition-colors">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F4EFEA]">
                    Blood Group Demand vs Reported Supply
                  </h2>
                  <BarComparisonChart
                    labels={[...BLOOD_GROUPS]}
                    datasets={[
                      {
                        label: 'Requested Units',
                        data: BLOOD_GROUPS.map((bg) => overview.charts.bloodGroupDemand[bg] ?? 0),
                        backgroundColor: '#B91C1C',
                      },
                      {
                        label: 'Reported Stock Units',
                        data: BLOOD_GROUPS.map((bg) => overview.charts.bloodGroupSupply[bg] ?? 0),
                        backgroundColor: '#0F172A',
                      },
                    ]}
                  />
                </div>

                <div className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-5 space-y-3 transition-colors">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F4EFEA]">Regional Request Demand</h2>
                  <BarComparisonChart
                    labels={Object.keys(overview.charts.regionalDemand)}
                    datasets={[
                      {
                        label: 'Requested Units by Region',
                        data: Object.values(overview.charts.regionalDemand),
                        backgroundColor: '#0F766E',
                      },
                    ]}
                  />
                </div>
              </div>
            </div>
          )}

          {tab === 'users' && (
            <div className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-6 space-y-4 transition-colors">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-[#F4EFEA]">User &amp; Role Management</h1>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-slate-500 dark:text-stone-400 border-b border-slate-200 dark:border-[#2C2727]">
                      <th className="py-2 pr-3 font-medium">Name</th>
                      <th className="py-2 pr-3 font-medium">Email</th>
                      <th className="py-2 pr-3 font-medium">Role</th>
                      <th className="py-2 pr-3 font-medium">Status</th>
                      <th className="py-2 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#262222] text-slate-800 dark:text-stone-200">
                    {usersList.map((u) => (
                      <tr key={u.id}>
                        <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-[#F4EFEA] whitespace-nowrap">
                          {u.firstName} {u.lastName}
                          {u.isDemo && <span className="text-slate-400 dark:text-stone-500 ml-1">(Demo)</span>}
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-slate-600 dark:text-stone-300 whitespace-nowrap">{u.email}</td>
                        <td className="py-2.5 pr-3 font-mono font-semibold whitespace-nowrap">{u.role}</td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">{u.isActive ? 'Active' : 'Deactivated'}</td>
                        <td className="py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleToggleUserActive(u)}
                              disabled={u.id === user.id}
                              className="px-3 py-1 rounded border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#211C1C] hover:bg-slate-50 dark:hover:bg-[#2B2525] text-slate-800 dark:text-[#F4EFEA] disabled:opacity-40 cursor-pointer transition-colors"
                            >
                              {u.isActive ? 'Deactivate' : 'Activate'}
                            </button>
                            {u.id !== user.id &&
                              (confirmDeleteUserId === u.id ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={deletingUserId === u.id}
                                    onClick={() => handleDeleteUser(u)}
                                    className="px-2.5 py-1 rounded bg-red-700 hover:bg-red-800 disabled:opacity-50 text-white font-semibold cursor-pointer transition-colors"
                                  >
                                    {deletingUserId === u.id ? 'Deleting...' : 'Confirm'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteUserId(null)}
                                    className="px-2 py-1 rounded border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#211C1C] text-slate-600 dark:text-stone-300 hover:bg-slate-50 dark:hover:bg-[#2B2525] cursor-pointer transition-colors"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteUserId(u.id)}
                                  title={`Delete ${u.email}`}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-red-200 dark:border-red-900/60 bg-white dark:bg-[#211C1C] hover:bg-red-50 dark:hover:bg-red-950/40 text-red-700 dark:text-red-400 cursor-pointer transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Delete</span>
                                </button>
                              ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'donors' && (
            <div className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-6 space-y-4 transition-colors">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-[#F4EFEA]">Registered Donors</h1>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-slate-500 dark:text-stone-400 border-b border-slate-200 dark:border-[#2C2727]">
                      <th className="py-2 pr-3 font-medium">Donor</th>
                      <th className="py-2 pr-3 font-medium">Group</th>
                      <th className="py-2 pr-3 font-medium">Locality / District</th>
                      <th className="py-2 pr-3 font-medium">Available</th>
                      <th className="py-2 font-medium">Call Consent</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#262222] text-slate-800 dark:text-stone-200">
                    {donorsList.map(({ user: u, profile: p }) => (
                      <tr key={u.id}>
                        <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-[#F4EFEA] whitespace-nowrap">
                          {u.firstName} {u.lastName}
                        </td>
                        <td className="py-2.5 pr-3 font-mono font-semibold text-red-700 dark:text-[#F87171] whitespace-nowrap">
                          {String(p.bloodGroup)}
                        </td>
                        <td className="py-2.5 pr-3">
                          {String(p.locality)}, {String(p.district)}
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">{p.availability ? 'Yes' : 'No'}</td>
                        <td className="py-2.5 whitespace-nowrap">{p.contactConsent ? 'Enabled' : 'Disabled'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'requesters' && (
            <div className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-6 space-y-4 transition-colors">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-[#F4EFEA]">Registered Requesters &amp; Hospitals</h1>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-slate-500 dark:text-stone-400 border-b border-slate-200 dark:border-[#2C2727]">
                      <th className="py-2 pr-3 font-medium">Name</th>
                      <th className="py-2 pr-3 font-medium">Organization</th>
                      <th className="py-2 pr-3 font-medium">Email</th>
                      <th className="py-2 font-medium">Area</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#262222] text-slate-800 dark:text-stone-200">
                    {requestersList.map(({ user: u, profile: p }) => (
                      <tr key={u.id}>
                        <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-[#F4EFEA] whitespace-nowrap">
                          {u.firstName} {u.lastName}
                        </td>
                        <td className="py-2.5 pr-3">{String(p.organizationName || 'Individual')}</td>
                        <td className="py-2.5 pr-3 font-mono text-slate-600 dark:text-stone-300 whitespace-nowrap">{u.email}</td>
                        <td className="py-2.5">
                          {String(p.locality)}, {String(p.district)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'bloodbanks' && (
            <div className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-6 space-y-4 transition-colors">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-[#F4EFEA]">Registered Blood Banks</h1>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-slate-500 dark:text-stone-400 border-b border-slate-200 dark:border-[#2C2727]">
                      <th className="py-2 pr-3 font-medium">Facility</th>
                      <th className="py-2 pr-3 font-medium">Reg #</th>
                      <th className="py-2 pr-3 font-medium">District</th>
                      <th className="py-2 pr-3 font-medium">Hours</th>
                      <th className="py-2 font-medium">Verification</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#262222] text-slate-800 dark:text-stone-200">
                    {banksList.map(({ bank }) => (
                      <tr key={String(bank.id)}>
                        <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-[#F4EFEA] whitespace-nowrap">{String(bank.name)}</td>
                        <td className="py-2.5 pr-3 font-mono whitespace-nowrap">{String(bank.registrationNumber)}</td>
                        <td className="py-2.5 pr-3">{String(bank.district)}</td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">{String(bank.operatingHours)}</td>
                        <td className="py-2.5 font-semibold whitespace-nowrap">{String(bank.verificationStatus)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'verifications' && (
            <div className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-6 space-y-4 transition-colors">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-[#F4EFEA]">Blood Bank Verification Queue</h1>
              <div className="space-y-3">
                {verifsList.map(({ verification: v, user: u, bloodBank }) => {
                  const vid = Number(v.id);
                  return (
                    <div key={vid} className="border border-slate-200 dark:border-[#2C2727] bg-slate-50/40 dark:bg-[#1F1A1A] rounded-xl p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-[#F4EFEA]">
                            {bloodBank ? String(bloodBank.name) : `${u.firstName} ${u.lastName}`}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-stone-300 font-mono">
                            {String(v.documentType)} · Ref: {String(v.documentRef)} · Status:{' '}
                            <span className="font-semibold text-slate-900 dark:text-[#F4EFEA]">{String(v.status)}</span>
                          </p>
                        </div>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-stone-300">{String(v.documentNotes || '')}</p>
                      {v.status === 'PENDING' && (
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-[#262222]">
                          <input
                            type="text"
                            placeholder="Review remarks..."
                            value={remarksMap[vid] || ''}
                            onChange={(e) => setRemarksMap({ ...remarksMap, [vid]: e.target.value })}
                            className="flex-1 min-w-50 rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] placeholder:text-slate-400 dark:placeholder:text-stone-500 px-3 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => handleReviewVerification(vid, 'APPROVED')}
                            className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer transition-colors"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReviewVerification(vid, 'REJECTED')}
                            className="px-3.5 py-1.5 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-semibold cursor-pointer transition-colors"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'requests' && (
            <div className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-6 space-y-4 transition-colors">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-[#F4EFEA]">All Emergency Blood Requests</h1>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-slate-500 dark:text-stone-400 border-b border-slate-200 dark:border-[#2C2727]">
                      <th className="py-2 pr-3 font-medium">ID</th>
                      <th className="py-2 pr-3 font-medium">Group</th>
                      <th className="py-2 pr-3 font-medium">Hospital / Location</th>
                      <th className="py-2 pr-3 font-medium text-right">Units</th>
                      <th className="py-2 pr-3 font-medium">Urgency</th>
                      <th className="py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#262222] text-slate-800 dark:text-stone-200">
                    {requestsList.map(({ request: r }) => (
                      <tr key={String(r.id)}>
                        <td className="py-2.5 pr-3 font-mono whitespace-nowrap">#{String(r.id)}</td>
                        <td className="py-2.5 pr-3 font-mono font-semibold text-red-700 dark:text-[#F87171] whitespace-nowrap">
                          {String(r.bloodGroup)}
                        </td>
                        <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-[#F4EFEA]">
                          {String(r.hospitalOrLocationName)}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {String(r.requiredUnits)}
                        </td>
                        <td className="py-2.5 pr-3 font-mono whitespace-nowrap">{String(r.urgency)}</td>
                        <td className="py-2.5 font-semibold whitespace-nowrap">{String(r.status)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'inventory' && (
            <div className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-6 space-y-4 transition-colors">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-[#F4EFEA]">Cross-Network Inventory Monitoring</h1>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-slate-500 dark:text-stone-400 border-b border-slate-200 dark:border-[#2C2727]">
                      <th className="py-2 pr-3 font-medium">Blood Bank</th>
                      <th className="py-2 pr-3 font-medium">Group</th>
                      <th className="py-2 pr-3 font-medium">Component</th>
                      <th className="py-2 pr-3 font-medium text-right">Units</th>
                      <th className="py-2 pr-3 font-medium">Expiry</th>
                      <th className="py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#262222] text-slate-800 dark:text-stone-200">
                    {inventoryList.map((item) => (
                      <tr key={String(item.id)}>
                        <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-[#F4EFEA] whitespace-nowrap">{String(item.bankName)}</td>
                        <td className="py-2.5 pr-3 font-mono font-semibold text-red-700 dark:text-[#F87171] whitespace-nowrap">
                          {String(item.bloodGroup)}
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">{String(item.component)}</td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap">
                          {String(item.units)}
                        </td>
                        <td className="py-2.5 pr-3 font-mono tabular-nums whitespace-nowrap">{String(item.expiryDate)}</td>
                        <td className="py-2.5 font-semibold whitespace-nowrap">
                          {item.isExpired ? 'EXPIRED' : String(item.status)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'forecast' && forecast && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                    AI-Assisted Blood Demand Forecasting
                  </h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Model: {forecast.modelVersion} · Live requests analyzed: {forecast.realRequestCount}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleRefreshForecast}
                  disabled={refreshingForecast}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshingForecast ? 'animate-spin' : ''}`} />
                  <span>{refreshingForecast ? 'Recalculating...' : 'Recalculate & Save Snapshot'}</span>
                </button>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                {forecast.disclaimer}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Monthly Aggregate Trend &amp; 3-Month Projection
                  </h2>
                  <ForecastLineChart
                    labels={forecast.monthlySeries.map((m) => m.periodLabel)}
                    historicalValues={forecast.monthlySeries.map((m) => (!m.isForecast ? m.totalUnits : null))}
                    forecastValues={forecast.monthlySeries.map((m, idx) =>
                      m.isForecast || idx === 5 ? m.totalUnits : null,
                    )}
                  />
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Next-Month Estimated Demand by Blood Group
                  </h2>
                  <BarComparisonChart
                    labels={forecast.byBloodGroup.map((g) => g.bloodGroup)}
                    datasets={[
                      {
                        label: 'Historical Avg / Mo',
                        data: forecast.byBloodGroup.map((g) => g.historicalMonthlyAvg),
                        backgroundColor: '#64748B',
                      },
                      {
                        label: 'Next-Month Estimate',
                        data: forecast.byBloodGroup.map((g) => g.nextMonthEstimate),
                        backgroundColor: '#B91C1C',
                      },
                    ]}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <h2 className="text-sm font-semibold text-slate-900">Blood Group Demand Estimates</h2>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-slate-500 border-b border-slate-200">
                        <th className="py-2 pr-3 font-medium">Group</th>
                        <th className="py-2 pr-3 font-medium text-right">Hist Avg/Mo</th>
                        <th className="py-2 pr-3 font-medium text-right">Next Mo Est</th>
                        <th className="py-2 pr-3 font-medium text-right">3-Mo Est</th>
                        <th className="py-2 text-right font-medium">Trend</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {forecast.byBloodGroup.map((g) => (
                        <tr key={g.bloodGroup}>
                          <td className="py-2 pr-3 font-mono font-semibold text-red-700">{g.bloodGroup}</td>
                          <td className="py-2 pr-3 text-right font-mono tabular-nums">{g.historicalMonthlyAvg}</td>
                          <td className="py-2 pr-3 text-right font-mono tabular-nums font-semibold">
                            {g.nextMonthEstimate}
                          </td>
                          <td className="py-2 pr-3 text-right font-mono tabular-nums">
                            {g.threeMonthTotalEstimate}
                          </td>
                          <td className="py-2 text-right font-mono tabular-nums">
                            {g.trendPercent > 0 ? `+${g.trendPercent}%` : `${g.trendPercent}%`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <h2 className="text-sm font-semibold text-slate-900">Regional Demand Estimates</h2>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-slate-500 border-b border-slate-200">
                        <th className="py-2 pr-3 font-medium">District / Region</th>
                        <th className="py-2 pr-3 font-medium">Peak Group</th>
                        <th className="py-2 text-right font-medium">Next Mo Est</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {forecast.byDistrict.map((d) => (
                        <tr key={d.district}>
                          <td className="py-2 pr-3 font-medium text-slate-900">{d.district}</td>
                          <td className="py-2 pr-3 font-mono font-semibold text-red-700">{d.peakBloodGroup}</td>
                          <td className="py-2 text-right font-mono tabular-nums font-semibold">
                            {d.nextMonthEstimate} units
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'reports' && overview && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-bold text-slate-900">Operational Reports</h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Export current network metrics, inventory supply, and blood group demand as CSV.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={downloadCsvReport}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download CSV Report</span>
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                {BLOOD_GROUPS.map((bg) => (
                  <div key={bg} className="border border-slate-200 rounded-lg p-4">
                    <p className="text-xs font-mono font-semibold text-red-700">{bg}</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Demand: <span className="font-mono font-semibold text-slate-900">{overview.charts.bloodGroupDemand[bg] ?? 0}</span>
                    </p>
                    <p className="text-xs text-slate-500">
                      Stock: <span className="font-mono font-semibold text-slate-900">{overview.charts.bloodGroupSupply[bg] ?? 0}</span>
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'notifications' && (
            <div className="space-y-6">
              <form onSubmit={handleBroadcast} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h1 className="text-lg font-bold text-slate-900">Broadcast Platform Notification</h1>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Target Role</label>
                    <select
                      value={broadcastRole}
                      onChange={(e) => setBroadcastRole(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    >
                      <option value="ALL">All Active Users</option>
                      <option value="DONOR">Donors</option>
                      <option value="REQUESTER">Requesters</option>
                      <option value="BLOOD_BANK">Blood Banks</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">Title *</label>
                    <input
                      type="text"
                      required
                      value={broadcastTitle}
                      onChange={(e) => setBroadcastTitle(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Message *</label>
                  <textarea
                    rows={2}
                    required
                    value={broadcastMsg}
                    onChange={(e) => setBroadcastMsg(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Send Broadcast
                </button>
              </form>

              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                <h2 className="text-base font-semibold text-slate-900">Recent Notifications Log</h2>
                <div className="divide-y divide-slate-100">
                  {adminNotifications.slice(0, 20).map(({ notification: n, user: u }) => (
                    <div key={String(n.id)} className="py-2.5 text-xs flex justify-between gap-4">
                      <div>
                        <span className="font-semibold text-slate-900">{String(n.title)}</span>
                        <span className="text-slate-500"> · to {u.email}</span>
                        <p className="text-slate-600 mt-0.5">{String(n.message)}</p>
                      </div>
                      <span className="font-mono text-slate-400 shrink-0">
                        {new Date(String(n.createdAt)).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'audit' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h1 className="text-xl font-bold text-slate-900">Administrator Audit Logs</h1>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-slate-500 border-b border-slate-200">
                      <th className="py-2 pr-3 font-medium">Timestamp</th>
                      <th className="py-2 pr-3 font-medium">Actor</th>
                      <th className="py-2 pr-3 font-medium">Action</th>
                      <th className="py-2 pr-3 font-medium">Target</th>
                      <th className="py-2 font-medium">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {auditLogs.map((log) => (
                      <tr key={String(log.id)}>
                        <td className="py-2.5 pr-3 font-mono tabular-nums text-slate-500">
                          {new Date(String(log.createdAt)).toLocaleString()}
                        </td>
                        <td className="py-2.5 pr-3 font-mono">{String(log.actorEmail || 'system')}</td>
                        <td className="py-2.5 pr-3 font-mono font-semibold text-slate-900">
                          {String(log.action)}
                        </td>
                        <td className="py-2.5 pr-3 font-mono">
                          {String(log.targetType)}:{String(log.targetId)}
                        </td>
                        <td className="py-2.5 text-slate-700">{String(log.details)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'settings' && (
            <form onSubmit={handleSaveSettings} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h1 className="text-xl font-bold text-slate-900">Platform Configuration Settings</h1>
              <div className="space-y-3">
                {settingsList.map((s, idx) => (
                  <div key={s.key} className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center border-b border-slate-100 pb-3">
                    <label className="text-xs font-mono font-medium text-slate-700">{s.key}</label>
                    <input
                      type="text"
                      value={s.value}
                      onChange={(e) => {
                        const copy = [...settingsList];
                        copy[idx] = { ...copy[idx], value: e.target.value };
                        setSettingsList(copy);
                      }}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono"
                    />
                  </div>
                ))}
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
              >
                Save Platform Settings
              </button>
            </form>
          )}
        </main>
      </div>
    </div>
  );
};
