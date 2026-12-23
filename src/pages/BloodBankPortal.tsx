import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { AccountCredentialsSection } from '../components/AccountCredentialsSection.tsx';
import { AvatarUpload } from '../components/AvatarUpload.tsx';
import { LocationPicker } from '../components/LocationPicker.tsx';
import type { BankTab } from '../components/PortalSubNav.tsx';
import { authFetch } from '../lib/firebase.ts';
import { scrollToElement } from '../lib/scroll.ts';
import {
  BLOOD_COMPONENTS,
  BLOOD_GROUPS,
  type AuthUser,
  type BloodGroup,
  type LocationData,
  type NotificationItem,
} from '../types/donorhub.ts';

interface BloodBankDashboardData {
  user?: AuthUser;
  bank: {
    id: number;
    name: string;
    registrationNumber: string;
    email: string;
    phone: string;
    country: string;
    state: string;
    district: string;
    city: string;
    locality: string;
    address: string;
    latitude: number;
    longitude: number;
    operatingHours: string;
    verificationStatus: string;
  };
  inventory: Array<{
    id: number;
    bloodGroup: string;
    component: string;
    units: number;
    collectionDate: string;
    expiryDate: string;
    status: string;
    isExpired: boolean;
    updatedAt: string;
  }>;
  inventoryHistory: Array<{
    id: number;
    bloodGroup: string;
    component: string;
    deltaUnits: number;
    resultingUnits: number;
    reason: string;
    createdAt: string;
  }>;
  verifications: Array<{
    id: number;
    documentType: string;
    documentRef: string;
    status: string;
    remarks: string;
    createdAt: string;
  }>;
  incomingRequests: Array<{
    id: number;
    bloodGroup: string;
    component: string;
    requiredUnits: number;
    hospitalOrLocationName: string;
    urgency: string;
    contactNumber: string;
    status: string;
    distanceKm: number;
  }>;
  notifications: NotificationItem[];
}

export const BloodBankPortal: React.FC<{
  activeTab?: BankTab;
  onTabChange?: (tab: BankTab) => void;
  onProfileRefresh?: () => Promise<void>;
}> = ({ activeTab, onTabChange, onProfileRefresh }) => {
  const mainTopRef = useRef<HTMLElement | null>(null);
  const stockTableRef = useRef<HTMLDivElement | null>(null);
  const verifHistoryRef = useRef<HTMLDivElement | null>(null);

  const [internalTab, setInternalTab] = useState<BankTab>('overview');
  const tab = activeTab ?? internalTab;
  const setTab = (next: BankTab) => {
    setInternalTab(next);
    onTabChange?.(next);
    scrollToElement(mainTopRef.current, 60);
  };
  const [data, setData] = useState<BloodBankDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  // Add inventory batch form
  const [bg, setBg] = useState<BloodGroup>('O+');
  const [component, setComponent] = useState('Whole Blood');
  const [units, setUnits] = useState(5);
  const [collectionDate, setCollectionDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [expiryDate, setExpiryDate] = useState(() =>
    new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
  );

  // Bank profile edit
  const [bankName, setBankName] = useState('');
  const [bankPhone, setBankPhone] = useState('');
  const [operatingHours, setOperatingHours] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');

  // Verification submission
  const [docType, setDocType] = useState('Blood Bank Operating License');
  const [docRef, setDocRef] = useState('');
  const [docNotes, setDocNotes] = useState('');

  // Location edit
  const [loc, setLoc] = useState<LocationData>({
    country: '',
    state: '',
    district: '',
    city: '',
    locality: '',
    address: '',
    latitude: null,
    longitude: null,
  });
  const [locConfirmed, setLocConfirmed] = useState(false);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const resp = await authFetch('/api/bloodbank/dashboard');
      const json: BloodBankDashboardData = await resp.json();
      if (!resp.ok) {
        setError((json as unknown as { error?: string }).error || 'Failed to load blood bank portal.');
        return;
      }
      setData(json);
      setBankName(json.bank.name);
      setBankPhone(json.bank.phone);
      setOperatingHours(json.bank.operatingHours);
      setAvatarUrl(json.user?.avatarUrl || '');
      setLoc({
        country: json.bank.country,
        state: json.bank.state,
        district: json.bank.district,
        city: json.bank.city,
        locality: json.bank.locality,
        address: json.bank.address,
        latitude: json.bank.latitude,
        longitude: json.bank.longitude,
      });
      setLocConfirmed(true);
    } catch {
      setError('Unable to load blood bank portal.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboard();
  }, []);

  const handleAddStock = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    setError('');
    const resp = await authFetch('/api/bloodbank/inventory', {
      method: 'POST',
      body: JSON.stringify({
        bloodGroup: bg,
        component,
        units,
        collectionDate,
        expiryDate,
      }),
    });
    const d = await resp.json();
    if (!resp.ok) {
      setError(d.error || 'Could not add inventory batch.');
      return;
    }
    setFeedback(`Added ${units} unit(s) of ${bg} (${component}).`);
    await loadDashboard();
    scrollToElement(stockTableRef.current, 90);
  };

  const handleAdjustStock = async (id: number, delta: number) => {
    setFeedback('');
    setError('');
    const resp = await authFetch(`/api/bloodbank/inventory/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        delta,
        reason: delta > 0 ? 'Stock replenishment' : 'Unit issued / dispatched',
      }),
    });
    const d = await resp.json();
    if (!resp.ok) {
      setError(d.error || 'Cannot adjust stock.');
      return;
    }
    setFeedback('Inventory batch updated.');
    await loadDashboard();
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    setError('');
    const resp = await authFetch('/api/bloodbank/profile', {
      method: 'PUT',
      body: JSON.stringify({
        name: bankName,
        phone: bankPhone,
        operatingHours,
        avatarUrl,
      }),
    });
    if (!resp.ok) {
      setError('Failed to save profile.');
      return;
    }
    setFeedback('Blood bank profile saved.');
    await onProfileRefresh?.();
    await loadDashboard();
  };

  const handleSubmitVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    setError('');
    const resp = await authFetch('/api/bloodbank/verification', {
      method: 'POST',
      body: JSON.stringify({
        documentType: docType,
        documentRef: docRef,
        documentNotes: docNotes,
      }),
    });
    const d = await resp.json();
    if (!resp.ok) {
      setError(d.error || 'Failed to submit verification.');
      return;
    }
    setDocRef('');
    setDocNotes('');
    setFeedback('Verification documents submitted for administrator review.');
    await loadDashboard();
    scrollToElement(verifHistoryRef.current, 90);
  };

  const handleSaveLocation = async () => {
    setFeedback('');
    setError('');
    if (!locConfirmed || loc.latitude === null) {
      setError('Confirm your facility map location first.');
      return;
    }
    const resp = await authFetch('/api/locations/me', {
      method: 'PUT',
      body: JSON.stringify(loc),
    });
    if (!resp.ok) {
      setError('Failed to update location.');
      return;
    }
    setFeedback('Blood bank location updated.');
    await loadDashboard();
  };

  if (loading && !data) {
    return <div className="max-w-7xl mx-auto px-3 sm:px-6 py-12 text-sm text-slate-500 dark:text-stone-400">Loading blood bank portal...</div>;
  }

  const activeUnits = data?.inventory.filter((i) => !i.isExpired).reduce((s, i) => s + i.units, 0) ?? 0;
  const expiredBatches = data?.inventory.filter((i) => i.isExpired).length ?? 0;

  return (
    <div>
      <main ref={mainTopRef} className="scroll-mt-36 max-w-7xl mx-auto px-3 sm:px-6 py-5 sm:py-7 space-y-5 sm:space-y-6">
          {data?.bank.verificationStatus !== 'VERIFIED' && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/60 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700 dark:text-amber-400" />
              <span>
                Your facility is currently {data?.bank.verificationStatus}. Only verified blood banks
                receive Verified status in public listings.
              </span>
            </div>
          )}

          {feedback && (
            <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/50 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}
          {error && (
            <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 px-4 py-3 text-xs text-red-800 dark:text-red-300">
              {error}
            </div>
          )}

          <AnimatePresence mode="wait">
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >

          {tab === 'overview' && data && (
            <div className="space-y-5 sm:space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 border border-slate-200 dark:border-[#2C2727] rounded-xl bg-white dark:bg-[#171515] divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-[#2C2727]">
                <div className="p-4 sm:p-5">
                  <p className="text-xs text-slate-500 dark:text-stone-400">Available Reported Units</p>
                  <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-[#F4EFEA]">
                    {activeUnits}
                  </p>
                </div>
                <div className="p-4 sm:p-5">
                  <p className="text-xs text-slate-500 dark:text-stone-400">Expired Batches Excluded</p>
                  <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
                    {expiredBatches}
                  </p>
                </div>
                <div className="p-4 sm:p-5">
                  <p className="text-xs text-slate-500 dark:text-stone-400">Nearby Active Requests</p>
                  <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-red-700 dark:text-[#F87171]">
                    {data.incomingRequests.length}
                  </p>
                </div>
              </div>
            </div>
          )}

          {tab === 'inventory' && data && (
            <div className="space-y-5 sm:space-y-6">
              <form onSubmit={handleAddStock} className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-6 space-y-4">
                <h2 className="text-base font-semibold text-slate-900 dark:text-[#F4EFEA]">Add Blood Inventory Batch</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">Blood Group</label>
                    <select
                      value={bg}
                      onChange={(e) => setBg(e.target.value as BloodGroup)}
                      className="w-full rounded-lg border border-slate-300 dark:border-[#383030] px-3 py-2 text-sm bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA]"
                    >
                      {BLOOD_GROUPS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">Component</label>
                    <select
                      value={component}
                      onChange={(e) => setComponent(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-[#383030] px-3 py-2 text-sm bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA]"
                    >
                      {BLOOD_COMPONENTS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">Units</label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={units}
                      onChange={(e) => setUnits(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">Collected</label>
                    <input
                      type="date"
                      required
                      value={collectionDate}
                      onChange={(e) => setCollectionDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">Expiry Date</label>
                    <input
                      type="date"
                      required
                      value={expiryDate}
                      onChange={(e) => setExpiryDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-semibold cursor-pointer"
                >
                  Record Stock Batch
                </button>
              </form>

              <div ref={stockTableRef} className="scroll-mt-36 bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-6 space-y-3">
                <h2 className="text-base font-semibold text-slate-900 dark:text-[#F4EFEA]">Reported Blood Stock</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-slate-500 dark:text-stone-400 border-b border-slate-200 dark:border-[#2C2727]">
                        <th className="py-2 pr-3 font-medium">Group</th>
                        <th className="py-2 pr-3 font-medium">Component</th>
                        <th className="py-2 pr-3 font-medium text-right">Units</th>
                        <th className="py-2 pr-3 font-medium">Expiry</th>
                        <th className="py-2 pr-3 font-medium">Status</th>
                        <th className="py-2 text-right font-medium">Adjust</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#262222]">
                      {data.inventory.map((item) => (
                        <tr key={item.id}>
                          <td className="py-2.5 pr-3 font-mono font-semibold text-red-700 dark:text-[#F87171] whitespace-nowrap">{item.bloodGroup}</td>
                          <td className="py-2.5 pr-3 text-slate-800 dark:text-stone-200 whitespace-nowrap">{item.component}</td>
                          <td className="py-2.5 pr-3 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-[#F4EFEA]">
                            {item.units}
                          </td>
                          <td className="py-2.5 pr-3 font-mono tabular-nums text-slate-600 dark:text-stone-400 whitespace-nowrap">{item.expiryDate}</td>
                          <td className="py-2.5 pr-3 whitespace-nowrap">
                            <span
                              className={
                                item.isExpired
                                  ? 'text-red-700 dark:text-red-400 font-semibold'
                                  : item.status === 'LOW'
                                    ? 'text-amber-700 dark:text-amber-400 font-semibold'
                                    : 'text-emerald-700 dark:text-emerald-400 font-medium'
                              }
                            >
                              {item.isExpired ? 'EXPIRED (Excluded)' : item.status}
                            </span>
                          </td>
                          <td className="py-2.5 text-right space-x-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleAdjustStock(item.id, -1)}
                              disabled={item.units <= 0}
                              className="px-2.5 py-1 rounded border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#211C1C] text-slate-800 dark:text-[#F4EFEA] disabled:opacity-40 cursor-pointer"
                            >
                              -1
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAdjustStock(item.id, 1)}
                              className="px-2.5 py-1 rounded border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#211C1C] text-slate-800 dark:text-[#F4EFEA] cursor-pointer"
                            >
                              +1
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'history' && data && (
            <div className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-6 space-y-3 transition-colors">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-[#F4EFEA]">Inventory Movement History</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-slate-500 dark:text-stone-400 border-b border-slate-200 dark:border-[#2C2727]">
                      <th className="py-2 pr-3 font-medium">Timestamp</th>
                      <th className="py-2 pr-3 font-medium">Group / Component</th>
                      <th className="py-2 pr-3 font-medium text-right">Delta</th>
                      <th className="py-2 pr-3 font-medium text-right">Result</th>
                      <th className="py-2 font-medium">Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#262222] text-slate-800 dark:text-stone-200">
                    {data.inventoryHistory.map((h) => (
                      <tr key={h.id}>
                        <td className="py-2 pr-3 font-mono tabular-nums text-slate-500 dark:text-stone-400 whitespace-nowrap">
                          {new Date(h.createdAt).toLocaleString()}
                        </td>
                        <td className="py-2 pr-3 whitespace-nowrap">
                          <span className="font-mono font-semibold text-red-700 dark:text-[#F87171]">{h.bloodGroup}</span> · {h.component}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono tabular-nums">
                          {h.deltaUnits > 0 ? `+${h.deltaUnits}` : h.deltaUnits}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono tabular-nums font-semibold">
                          {h.resultingUnits}
                        </td>
                        <td className="py-2 text-slate-700 dark:text-stone-300">{h.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'requests' && data && (
            <div className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-6 space-y-3 transition-colors">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-[#F4EFEA]">Incoming Nearby Blood Requests</h2>
              <div className="divide-y divide-slate-100 dark:divide-[#262222]">
                {data.incomingRequests.map((r) => (
                  <div key={r.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-[#F4EFEA]">
                        {r.hospitalOrLocationName} · {r.requiredUnits} unit(s) {r.bloodGroup} ({r.component})
                      </p>
                      <p className="text-xs text-slate-500 dark:text-stone-400 font-mono">
                        {r.distanceKm} km · {r.urgency} · Status: {r.status}
                      </p>
                    </div>
                    <a
                      href={`tel:${r.contactNumber}`}
                      className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#211C1C] text-xs font-medium text-slate-800 dark:text-[#F4EFEA] hover:bg-slate-50 dark:hover:bg-[#2B2525] transition-colors"
                    >
                      Call Requester
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'verification' && data && (
            <div className="space-y-6">
              <form onSubmit={handleSaveProfile} className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-6 space-y-4 transition-colors">
                <h2 className="text-base font-semibold text-slate-900 dark:text-[#F4EFEA]">Blood Bank Profile</h2>
                <AvatarUpload
                  value={avatarUrl}
                  onChange={setAvatarUrl}
                  fallbackLabel={bankName}
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">Facility Name</label>
                    <input
                      type="text"
                      required
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">Desk Phone</label>
                    <input
                      type="tel"
                      required
                      value={bankPhone}
                      onChange={(e) => setBankPhone(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">Operating Hours</label>
                    <input
                      type="text"
                      required
                      value={operatingHours}
                      onChange={(e) => setOperatingHours(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-[#8B0D1A] hover:bg-slate-800 dark:hover:bg-[#670626] text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  Save Facility Profile
                </button>
              </form>

              <AccountCredentialsSection
                email={data.user?.email || data.bank.email}
                hasPassword={data.user?.hasPassword}
                onUpdated={async () => {
                  await onProfileRefresh?.();
                  await loadDashboard();
                }}
              />

              <form onSubmit={handleSubmitVerification} className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-6 space-y-4 transition-colors">
                <h2 className="text-base font-semibold text-slate-900 dark:text-[#F4EFEA]">Submit Verification Document</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">Document Type</label>
                    <input
                      type="text"
                      required
                      value={docType}
                      onChange={(e) => setDocType(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">License / Certificate ID *</label>
                    <input
                      type="text"
                      required
                      value={docRef}
                      onChange={(e) => setDocRef(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">Issuing Authority Notes</label>
                    <input
                      type="text"
                      value={docNotes}
                      onChange={(e) => setDocNotes(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  Submit for Admin Verification
                </button>

                <div ref={verifHistoryRef} className="scroll-mt-36 border-t border-slate-100 dark:border-[#262222] pt-4 space-y-2">
                  <p className="text-xs font-semibold text-slate-700 dark:text-stone-300">Verification History</p>
                  {data.verifications.map((v) => (
                    <div key={v.id} className="text-xs text-slate-600 dark:text-stone-300 flex justify-between gap-3 border-b border-slate-100 dark:border-[#262222] py-1.5">
                      <span>
                        {v.documentType} ({v.documentRef})
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-[#F4EFEA] shrink-0">{v.status}</span>
                    </div>
                  ))}
                </div>
              </form>
            </div>
          )}

          {tab === 'location' && (
            <div className="space-y-4">
              <LocationPicker
                value={loc}
                confirmed={locConfirmed}
                onChange={setLoc}
                onConfirmChange={setLocConfirmed}
                label="Update Confirmed Blood Bank Location"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleSaveLocation}
                  disabled={!locConfirmed}
                  className="px-5 py-2.5 rounded-lg bg-red-700 hover:bg-red-800 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer transition-colors"
                >
                  Save Facility Location
                </button>
              </div>
            </div>
          )}

          {tab === 'reports' && data && (
            <div className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-6 space-y-4 transition-colors">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-[#F4EFEA]">Stock Summary by Blood Group</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {BLOOD_GROUPS.map((g) => {
                  const total = data.inventory
                    .filter((i) => i.bloodGroup === g && !i.isExpired)
                    .reduce((s, i) => s + i.units, 0);
                  return (
                    <div key={g} className="border border-slate-200 dark:border-[#2C2727] bg-slate-50/50 dark:bg-[#1F1A1A] rounded-lg p-3.5 sm:p-4">
                      <p className="text-xs font-mono font-semibold text-red-700 dark:text-[#F87171]">{g}</p>
                      <p className="text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-[#F4EFEA] mt-1">
                        {total} units
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'notifications' && data && (
            <div className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-6 space-y-3 transition-colors">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-[#F4EFEA]">Notifications</h2>
              {data.notifications.map((n) => (
                <div key={n.id} className="border-b border-slate-100 dark:border-[#262222] py-2.5 last:border-b-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-[#F4EFEA]">{n.title}</p>
                  <p className="text-xs text-slate-600 dark:text-stone-300">{n.message}</p>
                </div>
              ))}
            </div>
          )}
            </motion.div>
          </AnimatePresence>
        </main>
    </div>
  );
};
