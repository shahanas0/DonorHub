import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Phone } from 'lucide-react';
import { AccountCredentialsSection } from '../components/AccountCredentialsSection.tsx';
import { AvatarUpload } from '../components/AvatarUpload.tsx';
import { LocationPicker } from '../components/LocationPicker.tsx';
import type { RequesterTab } from '../components/PortalSubNav.tsx';
import { authFetch } from '../lib/firebase.ts';
import { scrollToElement } from '../lib/scroll.ts';
import {
  BLOOD_COMPONENTS,
  BLOOD_GROUPS,
  URGENCY_LEVELS,
  type AuthUser,
  type BloodGroup,
  type LocationData,
  type NotificationItem,
} from '../types/donorhub.ts';
import type { AppRoute } from '../components/TopNav.tsx';

interface RequesterDashboardData {
  user: AuthUser;
  profile: {
    id: number;
    organizationName: string;
    country: string;
    state: string;
    district: string;
    city: string;
    locality: string;
    address: string;
    latitude: number;
    longitude: number;
  } | null;
  requests: Array<{
    id: number;
    bloodGroup: string;
    component: string;
    requiredUnits: number;
    patientName: string;
    hospitalOrLocationName: string;
    address: string;
    requiredDatetime: string;
    urgency: string;
    contactNumber: string;
    notes: string;
    status: string;
    createdAt: string;
    responses: Array<{
      id: number;
      donorUserId: number;
      donorName: string;
      locality: string;
      bloodGroup: string;
      status: string;
      message: string;
      respondedAt: string;
      canCall: boolean;
      phone: string | null;
    }>;
  }>;
  notifications: NotificationItem[];
}

export const RequesterPortal: React.FC<{
  onProfileRefresh: () => Promise<void>;
  onNavigate: (r: AppRoute) => void;
  activeTab?: RequesterTab;
  onTabChange?: (tab: RequesterTab) => void;
}> = ({ onProfileRefresh, onNavigate, activeTab, onTabChange }) => {
  const mainTopRef = useRef<HTMLElement | null>(null);
  const [internalTab, setInternalTab] = useState<RequesterTab>('overview');
  const tab = activeTab ?? internalTab;
  const setTab = (next: RequesterTab) => {
    setInternalTab(next);
    onTabChange?.(next);
    scrollToElement(mainTopRef.current, 60);
  };
  const [data, setData] = useState<RequesterDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  // Create request form state
  const [reqBloodGroup, setReqBloodGroup] = useState<BloodGroup>('O+');
  const [reqComponent, setReqComponent] = useState('Whole Blood');
  const [reqUnits, setReqUnits] = useState(2);
  const [patientName, setPatientName] = useState('');
  const [hospitalName, setHospitalName] = useState('');
  const [reqDatetime, setReqDatetime] = useState(() =>
    new Date(Date.now() + 4 * 3600000).toISOString().slice(0, 16),
  );
  const [urgency, setUrgency] = useState<string>('CRITICAL');
  const [contactNumber, setContactNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [reqLoc, setReqLoc] = useState<LocationData>({
    country: '',
    state: '',
    district: '',
    city: '',
    locality: '',
    address: '',
    latitude: null,
    longitude: null,
  });
  const [reqLocConfirmed, setReqLocConfirmed] = useState(false);

  // Profile edit state
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [orgName, setOrgName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [profileLoc, setProfileLoc] = useState<LocationData>({
    country: '',
    state: '',
    district: '',
    city: '',
    locality: '',
    address: '',
    latitude: null,
    longitude: null,
  });
  const [profileLocConfirmed, setProfileLocConfirmed] = useState(false);

  const loadDashboard = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const resp = await authFetch('/api/requester/dashboard');
      const json: RequesterDashboardData = await resp.json();
      if (!resp.ok) {
        setError((json as unknown as { error?: string }).error || 'Failed to load dashboard.');
        return;
      }
      setData(json);
      setFirstName(json.user.firstName);
      setLastName(json.user.lastName);
      setPhone(json.user.phone);
      setAvatarUrl(json.user.avatarUrl || '');
      setContactNumber((prev) => prev || json.user.phone);
      if (json.profile) {
        const org = json.profile.organizationName;
        setOrgName(org);
        setHospitalName((prev) => prev || org);
        const locObj: LocationData = {
          country: json.profile.country,
          state: json.profile.state,
          district: json.profile.district,
          city: json.profile.city,
          locality: json.profile.locality,
          address: json.profile.address,
          latitude: json.profile.latitude,
          longitude: json.profile.longitude,
        };
        setProfileLoc(locObj);
        setProfileLocConfirmed(true);
        setReqLoc((prev) => (prev.latitude === null ? locObj : prev));
        setReqLocConfirmed((prev) => (reqLoc.latitude === null ? true : prev));
      }
    } catch {
      setError('Unable to load requester dashboard.');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboard(Boolean(data));
  }, [tab]);

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    setError('');
    if (!reqLocConfirmed || reqLoc.latitude === null || reqLoc.longitude === null) {
      setError('Please confirm the emergency hospital/location coordinates first.');
      return;
    }

    try {
      const resp = await authFetch('/api/requester/requests', {
        method: 'POST',
        body: JSON.stringify({
          bloodGroup: reqBloodGroup,
          component: reqComponent,
          requiredUnits: reqUnits,
          patientName,
          hospitalOrLocationName: hospitalName,
          address: reqLoc.address,
          district: reqLoc.district,
          city: reqLoc.city,
          latitude: reqLoc.latitude,
          longitude: reqLoc.longitude,
          requiredDatetime: reqDatetime,
          urgency,
          contactNumber,
          notes,
        }),
      });
      const d = await resp.json();
      if (!resp.ok) {
        setError(d.error || 'Could not create request.');
        return;
      }
      setFeedback(
        `Emergency request published. ${d.notifiedDonorsCount ?? 0} nearest matching donor(s) were notified.`,
      );
      setNotes('');
      setPatientName('');
      setTab('requests');
      await loadDashboard();
      scrollToElement(mainTopRef.current, 90);
    } catch {
      setError('Network error while publishing emergency request.');
      scrollToElement(mainTopRef.current, 60);
    }
  };

  const handleUpdateRequestStatus = async (requestId: number, status: string) => {
    setFeedback('');
    setError('');
    const resp = await authFetch(`/api/requester/requests/${requestId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (!resp.ok) {
      const d = await resp.json();
      setError(d.error || 'Unable to update status.');
      return;
    }
    setFeedback(`Request #${requestId} marked ${status}.`);
    await loadDashboard();
  };

  const handleConfirmDonation = async (responseId: number) => {
    setFeedback('');
    setError('');
    const resp = await authFetch(`/api/requester/responses/${responseId}/confirm-donation`, {
      method: 'POST',
    });
    const d = await resp.json();
    if (!resp.ok) {
      setError(d.error || 'Could not verify donation completion.');
      return;
    }
    setFeedback('Donation completion verified! Request fulfilled and donor record updated.');
    await loadDashboard();
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    setError('');
    const resp = await authFetch('/api/requester/profile', {
      method: 'PUT',
      body: JSON.stringify({
        firstName,
        lastName,
        phone,
        organizationName: orgName,
        avatarUrl,
      }),
    });
    if (!resp.ok) {
      setError('Failed to save profile.');
      return;
    }
    if (profileLocConfirmed && profileLoc.latitude !== null) {
      await authFetch('/api/locations/me', {
        method: 'PUT',
        body: JSON.stringify(profileLoc),
      });
    }
    setFeedback('Requester profile & location updated.');
    await onProfileRefresh();
    await loadDashboard();
  };

  if (loading && !data) {
    return <div className="max-w-7xl mx-auto px-3 sm:px-6 py-12 text-sm text-slate-500 dark:text-stone-400">Loading requester workspace...</div>;
  }

  return (
    <div>
      <main ref={mainTopRef} className="scroll-mt-36 max-w-7xl mx-auto px-3 sm:px-6 py-5 sm:py-7 space-y-5 sm:space-y-6">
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
                  <p className="text-xs text-slate-500 dark:text-stone-400">Total Requests Created</p>
                  <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-[#F4EFEA]">
                    {data.requests.length}
                  </p>
                </div>
                <div className="p-4 sm:p-5">
                  <p className="text-xs text-slate-500 dark:text-stone-400">Active / Searching</p>
                  <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-red-700 dark:text-[#F87171]">
                    {data.requests.filter((r) => !['FULFILLED', 'CANCELLED', 'EXPIRED'].includes(r.status)).length}
                  </p>
                </div>
                <div className="p-4 sm:p-5">
                  <p className="text-xs text-slate-500 dark:text-stone-400">Fulfilled Requests</p>
                  <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {data.requests.filter((r) => r.status === 'FULFILLED').length}
                  </p>
                </div>
              </div>

              <div className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-[#F4EFEA]">Immediate Actions</h2>
                  <p className="text-xs text-slate-500 dark:text-stone-400 mt-0.5">
                    Search the nearest 10 eligible donors with direct Call access or publish an emergency request.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2.5 sm:gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('/find-blood')}
                    className="px-4 py-2.5 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-semibold cursor-pointer"
                  >
                    Find Nearest 10 Donors
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('create-request')}
                    className="px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-[#2A2323] hover:bg-slate-800 dark:hover:bg-[#382F2F] text-white text-xs font-semibold cursor-pointer"
                  >
                    Create Emergency Request
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'create-request' && (
            <form onSubmit={handleCreateRequest} className="space-y-5 sm:space-y-6">
              <div className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-6 space-y-4">
                <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-[#F4EFEA]">Create Emergency Blood Request</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">Blood Group *</label>
                    <select
                      value={reqBloodGroup}
                      onChange={(e) => setReqBloodGroup(e.target.value as BloodGroup)}
                      className="w-full rounded-lg border border-slate-300 dark:border-[#383030] px-3 py-2 text-sm bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA]"
                    >
                      {BLOOD_GROUPS.map((bg) => (
                        <option key={bg} value={bg}>
                          {bg}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">Blood Component</label>
                    <select
                      value={reqComponent}
                      onChange={(e) => setReqComponent(e.target.value)}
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
                    <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">Units Required *</label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      required
                      value={reqUnits}
                      onChange={(e) => setReqUnits(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">Urgency Level *</label>
                    <select
                      value={urgency}
                      onChange={(e) => setUrgency(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-[#383030] px-3 py-2 text-sm bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA]"
                    >
                      {URGENCY_LEVELS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">Hospital / Location Name *</label>
                    <input
                      type="text"
                      required
                      value={hospitalName}
                      onChange={(e) => setHospitalName(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">Contact Phone *</label>
                    <input
                      type="tel"
                      required
                      value={contactNumber}
                      onChange={(e) => setContactNumber(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">Required By *</label>
                    <input
                      type="datetime-local"
                      required
                      value={reqDatetime}
                      onChange={(e) => setReqDatetime(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">Patient Name (Optional)</label>
                    <input
                      type="text"
                      value={patientName}
                      onChange={(e) => setPatientName(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">Notes</label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Ward, gate instructions, etc."
                      className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] placeholder:text-slate-400 dark:placeholder:text-stone-500 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>

              <LocationPicker
                value={reqLoc}
                confirmed={reqLocConfirmed}
                onChange={setReqLoc}
                onConfirmChange={setReqLocConfirmed}
                compact
                label="Confirm Emergency Facility Location *"
              />

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!reqLocConfirmed}
                  className="w-full sm:w-auto px-6 py-3 rounded-lg bg-red-700 hover:bg-red-800 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
                >
                  Publish Request &amp; Notify Nearest Donors
                </button>
              </div>
            </form>
          )}

          {tab === 'requests' && data && (
            <div className="space-y-4">
              <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-[#F4EFEA]">My Blood Requests &amp; Donor Responses</h2>
              {data.requests.length === 0 ? (
                <div className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-6 sm:p-8 text-center text-sm text-slate-600 dark:text-stone-300">
                  You have not created any emergency blood requests yet.
                </div>
              ) : (
                data.requests.map((reqItem) => (
                  <div key={reqItem.id} className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-stone-400">
                          <span className="font-mono font-semibold text-red-700 dark:text-[#F87171]">#{reqItem.id}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-slate-900 dark:text-[#F4EFEA]">{reqItem.bloodGroup}</span>
                          <span aria-hidden="true">·</span>
                          <span>{reqItem.component}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{reqItem.urgency}</span>
                        </div>
                        <h3 className="text-base font-semibold text-slate-900 dark:text-[#F4EFEA] mt-1">
                          {reqItem.hospitalOrLocationName} ({reqItem.requiredUnits} unit(s))
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-stone-400 font-mono mt-0.5">
                          Status: {reqItem.status} · Needed: {reqItem.requiredDatetime}
                        </p>
                      </div>

                      {!['FULFILLED', 'CANCELLED', 'EXPIRED'].includes(reqItem.status) && (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => handleUpdateRequestStatus(reqItem.id, 'PARTIALLY_FULFILLED')}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#383030] text-slate-700 dark:text-stone-300 text-xs font-medium cursor-pointer"
                          >
                            Mark Partial
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateRequestStatus(reqItem.id, 'CANCELLED')}
                            className="px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-400 text-xs font-medium cursor-pointer"
                          >
                            Cancel Request
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="border-t border-slate-100 dark:border-[#262222] pt-3 space-y-2">
                      <p className="text-xs font-semibold text-slate-700 dark:text-stone-300">
                        Donor Responses ({reqItem.responses.length})
                      </p>
                      {reqItem.responses.length === 0 ? (
                        <p className="text-xs text-slate-500 dark:text-stone-400">Awaiting donor responses.</p>
                      ) : (
                        reqItem.responses.map((resp) => (
                          <div
                            key={resp.id}
                            className="flex flex-wrap items-center justify-between gap-3 py-2 px-3 rounded-lg bg-slate-50 dark:bg-[#1F1A1A] border border-slate-200 dark:border-[#2E2828]"
                          >
                            <div className="text-xs">
                              <span className="font-semibold text-slate-900 dark:text-[#F4EFEA]">{resp.donorName}</span>
                              <span className="text-slate-500 dark:text-stone-400">
                                {' '}
                                · {resp.locality} · Response: {resp.status === 'PENDING' ? 'Awaiting Response' : resp.status}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              {resp.canCall && resp.phone && (
                                <a
                                  href={`tel:${resp.phone}`}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-red-700 text-white text-xs font-semibold"
                                >
                                  <Phone className="w-3 h-3" />
                                  <span>Call</span>
                                </a>
                              )}
                              {resp.status === 'ACCEPTED' && (
                                <button
                                  type="button"
                                  onClick={() => handleConfirmDonation(resp.id)}
                                  className="px-3 py-1.5 rounded-md bg-emerald-700 text-white text-xs font-medium cursor-pointer"
                                >
                                  Confirm Actual Donation
                                </button>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'profile' && data && (
            <div className="space-y-5 sm:space-y-6">
              <form onSubmit={handleSaveProfile} className="space-y-5 sm:space-y-6">
                <div className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-6 space-y-4">
                  <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-[#F4EFEA]">Requester Profile</h2>
                  <AvatarUpload
                    value={avatarUrl}
                    onChange={setAvatarUrl}
                    fallbackLabel={orgName || `${firstName} ${lastName}`.trim()}
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">First Name</label>
                      <input
                        type="text"
                        required
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">Last Name</label>
                      <input
                        type="text"
                        required
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">Phone</label>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">
                        Hospital / Organization Name (Optional)
                      </label>
                      <input
                        type="text"
                        value={orgName}
                        onChange={(e) => setOrgName(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                </div>

                <LocationPicker
                  value={profileLoc}
                  confirmed={profileLocConfirmed}
                  onChange={setProfileLoc}
                  onConfirmChange={setProfileLocConfirmed}
                  label="Update Confirmed Requester Location"
                />

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-lg bg-red-700 hover:bg-red-800 text-white text-sm font-semibold cursor-pointer"
                  >
                    Save Profile &amp; Location
                  </button>
                </div>
              </form>

              <AccountCredentialsSection
                email={data.user.email}
                hasPassword={data.user.hasPassword}
                onUpdated={async () => {
                  await onProfileRefresh();
                  await loadDashboard();
                }}
              />
            </div>
          )}

          {tab === 'notifications' && data && (
            <div className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-6 space-y-3">
              <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-[#F4EFEA]">Notifications</h2>
              {data.notifications.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-stone-400">No notifications yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-[#262222]">
                  {data.notifications.map((n) => (
                    <div key={n.id} className="py-3">
                      <p className="text-sm font-medium text-slate-900 dark:text-[#F4EFEA]">{n.title}</p>
                      <p className="text-xs text-slate-600 dark:text-stone-300 mt-0.5">{n.message}</p>
                      <p className="text-xs text-slate-400 dark:text-stone-500 font-mono mt-1">
                        {new Date(n.createdAt).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
            </motion.div>
          </AnimatePresence>
        </main>
    </div>
  );
};
