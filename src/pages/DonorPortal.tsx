import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Building2, CheckCircle2, Phone, PlusCircle, Search } from 'lucide-react';
import { AccountCredentialsSection } from '../components/AccountCredentialsSection.tsx';
import { AvatarUpload } from '../components/AvatarUpload.tsx';
import { LocationPicker } from '../components/LocationPicker.tsx';
import type { DonorTab } from '../components/PortalSubNav.tsx';
import type { AppRoute } from '../components/TopNav.tsx';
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

interface DonorDashboardData {
  user: AuthUser;
  profile: {
    id: number;
    bloodGroup: string;
    dateOfBirth: string;
    gender: string;
    country: string;
    state: string;
    district: string;
    city: string;
    locality: string;
    address: string;
    latitude: number;
    longitude: number;
    lastDonationDate: string;
    availability: boolean;
    contactConsent: boolean;
    verificationStatus: string;
    locationUpdatedAt: string;
  };
  matchingRequests: Array<{
    id: number;
    bloodGroup: string;
    component: string;
    requiredUnits: number;
    hospitalOrLocationName: string;
    district: string;
    city: string;
    requiredDatetime: string;
    urgency: string;
    notes: string;
    status: string;
    isDemo: boolean;
    requesterName?: string;
    distanceKm: number;
    myResponse: { id: number; status: string; message: string; respondedAt: string } | null;
  }>;
  requestHistory?: Array<{
    responseId: number;
    requestId: number;
    bloodGroup: string;
    component: string;
    requiredUnits: number;
    hospitalOrLocationName: string;
    district: string;
    city: string;
    urgency: string;
    requestStatus: string;
    responseStatus: string;
    requesterName: string;
    message: string;
    respondedAt: string;
    createdAt: string;
  }>;
  myCreatedRequests?: Array<{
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
  donationHistory: Array<{
    id: number;
    donationDate: string;
    location: string;
    verificationStatus: string;
    notes: string;
  }>;
  notifications: NotificationItem[];
}

export const DonorPortal: React.FC<{
  onProfileRefresh: () => Promise<void>;
  onNavigate?: (r: AppRoute) => void;
  activeTab?: DonorTab;
  onTabChange?: (tab: DonorTab) => void;
}> = ({ onProfileRefresh, onNavigate, activeTab, onTabChange }) => {
  const mainTopRef = useRef<HTMLElement | null>(null);
  const createdRequestsRef = useRef<HTMLDivElement | null>(null);
  const historyTableRef = useRef<HTMLDivElement | null>(null);

  const [internalTab, setInternalTab] = useState<DonorTab>('overview');
  const tab = activeTab ?? internalTab;
  const setTab = (next: DonorTab) => {
    setInternalTab(next);
    onTabChange?.(next);
    scrollToElement(mainTopRef.current, 60);
  };
  const [data, setData] = useState<DonorDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  // Editable profile state
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [availability, setAvailability] = useState(true);
  const [contactConsent, setContactConsent] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState('');

  // Location state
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

  // Self-reported donation history form
  const [histDate, setHistDate] = useState('');
  const [histLocation, setHistLocation] = useState('');
  const [histNotes, setHistNotes] = useState('');

  // Donor-initiated emergency blood request state
  const [reqBloodGroup, setReqBloodGroup] = useState<BloodGroup>('O+');
  const [reqComponent, setReqComponent] = useState('Whole Blood');
  const [reqUnits, setReqUnits] = useState(1);
  const [patientName, setPatientName] = useState('');
  const [hospitalName, setHospitalName] = useState('');
  const [reqDatetime, setReqDatetime] = useState(() =>
    new Date(Date.now() + 4 * 3600000).toISOString().slice(0, 16),
  );
  const [urgency, setUrgency] = useState<string>('HIGH');
  const [contactNumber, setContactNumber] = useState('');
  const [reqNotes, setReqNotes] = useState('');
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

  const loadDashboard = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const resp = await authFetch('/api/donor/dashboard');
      const json: DonorDashboardData = await resp.json();
      if (!resp.ok) {
        setError((json as unknown as { error?: string }).error || 'Unable to load donor dashboard.');
        return;
      }
      setData(json);
      setFirstName(json.user.firstName);
      setLastName(json.user.lastName);
      setPhone(json.user.phone);
      setBloodGroup(json.profile.bloodGroup as BloodGroup);
      setAvailability(json.profile.availability);
      setContactConsent(json.profile.contactConsent);
      setAvatarUrl(json.user.avatarUrl || '');
      const donorLocObj: LocationData = {
        country: json.profile.country,
        state: json.profile.state,
        district: json.profile.district,
        city: json.profile.city,
        locality: json.profile.locality,
        address: json.profile.address,
        latitude: json.profile.latitude,
        longitude: json.profile.longitude,
      };
      setLoc(donorLocObj);
      setLocConfirmed(true);
      setContactNumber((prev) => prev || json.user.phone);
      setReqLoc((prev) => (prev.latitude === null ? donorLocObj : prev));
      setReqLocConfirmed((prev) => (reqLoc.latitude === null ? true : prev));
    } catch {
      setError('Failed to connect to donor dashboard.');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboard(Boolean(data));
  }, [tab]);

  const handleToggleQuickSetting = async (field: 'availability' | 'contactConsent', nextVal: boolean) => {
    setFeedback('');
    setError('');
    try {
      const resp = await authFetch('/api/donor/profile', {
        method: 'PUT',
        body: JSON.stringify({ [field]: nextVal }),
      });
      if (!resp.ok) {
        const d = await resp.json();
        setError(d.error || 'Failed to update setting.');
        return;
      }
      if (field === 'availability') setAvailability(nextVal);
      if (field === 'contactConsent') setContactConsent(nextVal);
      setFeedback('Donor preferences updated.');
      await loadDashboard();
    } catch {
      setError('Network error while updating preference.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    setError('');
    try {
      const resp = await authFetch('/api/donor/profile', {
        method: 'PUT',
        body: JSON.stringify({
          firstName,
          lastName,
          phone,
          bloodGroup,
          availability,
          contactConsent,
          avatarUrl,
        }),
      });
      const d = await resp.json();
      if (!resp.ok) {
        setError(d.error || 'Failed to save profile.');
        return;
      }
      setFeedback('Donor profile saved.');
      await onProfileRefresh();
      await loadDashboard();
    } catch {
      setError('Failed to save profile.');
    }
  };

  const handleUpdateLocation = async () => {
    setFeedback('');
    setError('');
    if (!locConfirmed || loc.latitude === null || loc.longitude === null) {
      setError('Please confirm your new map location first.');
      return;
    }
    try {
      const resp = await authFetch('/api/locations/me', {
        method: 'PUT',
        body: JSON.stringify(loc),
      });
      const d = await resp.json();
      if (!resp.ok) {
        setError(d.error || 'Failed to update location.');
        return;
      }
      setFeedback('Confirmed donor location updated.');
      await loadDashboard();
    } catch {
      setError('Network error while updating location.');
    }
  };

  const handleRespondToRequest = async (
    requestId: number,
    status: 'ACCEPTED' | 'DECLINED' | 'WITHDRAWN',
  ) => {
    setFeedback('');
    setError('');
    try {
      const resp = await authFetch(`/api/donor/requests/${requestId}/respond`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      const d = await resp.json();
      if (!resp.ok) {
        setError(d.error || 'Failed to record response.');
        return;
      }
      setFeedback(
        status === 'DECLINED'
          ? 'Request declined without penalty.'
          : status === 'ACCEPTED'
            ? 'Request accepted. The requester has been notified.'
            : 'Response withdrawn.',
      );
      await loadDashboard();
    } catch {
      setError('Network error while submitting response.');
    }
  };

  const handleAddHistory = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    setError('');
    try {
      const resp = await authFetch('/api/donor/history', {
        method: 'POST',
        body: JSON.stringify({
          donationDate: histDate,
          location: histLocation,
          notes: histNotes,
        }),
      });
      const d = await resp.json();
      if (!resp.ok) {
        setError(d.error || 'Unable to log donation.');
        return;
      }
      setHistDate('');
      setHistLocation('');
      setHistNotes('');
      setFeedback('Self-reported donation recorded.');
      await loadDashboard();
      scrollToElement(historyTableRef.current, 90);
    } catch {
      setError('Network error while recording donation.');
      scrollToElement(mainTopRef.current, 60);
    }
  };

  const markNotificationRead = async (id: number) => {
    await authFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
    await loadDashboard();
    await onProfileRefresh();
  };

  const handleCreateBloodRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    setError('');
    if (!reqLocConfirmed || reqLoc.latitude === null || reqLoc.longitude === null) {
      setError('Please confirm the emergency hospital or location coordinates first.');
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
          notes: reqNotes,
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
      setReqNotes('');
      setPatientName('');
      await loadDashboard();
      scrollToElement(createdRequestsRef.current, 90);
    } catch {
      setError('Network error while publishing emergency request.');
      scrollToElement(mainTopRef.current, 60);
    }
  };

  const handleUpdateCreatedRequestStatus = async (requestId: number, status: string) => {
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

  const handleConfirmCreatedDonation = async (responseId: number) => {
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

  if (loading && !data) {
    return <div className="max-w-7xl mx-auto px-3 sm:px-6 py-12 text-sm text-slate-500 dark:text-stone-400">Loading donor portal...</div>;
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
                  <p className="text-xs text-slate-500 dark:text-stone-400">Donation Availability</p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className={`text-sm font-semibold ${availability ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-600 dark:text-stone-400'}`}>
                      {availability ? 'Available' : 'Unavailable'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleQuickSetting('availability', !availability)}
                      className="px-3 py-1.5 rounded-md border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#211C1C] text-slate-800 dark:text-[#F4EFEA] text-xs font-medium hover:bg-slate-50 dark:hover:bg-[#2B2525] cursor-pointer"
                    >
                      {availability ? 'Pause' : 'Set Available'}
                    </button>
                  </div>
                </div>

                <div className="p-4 sm:p-5">
                  <p className="text-xs text-slate-500 dark:text-stone-400">Direct Call Consent</p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className={`text-sm font-semibold ${contactConsent ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-600 dark:text-stone-400'}`}>
                      {contactConsent ? 'Enabled' : 'Disabled'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleQuickSetting('contactConsent', !contactConsent)}
                      className="px-3 py-1.5 rounded-md border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#211C1C] text-slate-800 dark:text-[#F4EFEA] text-xs font-medium hover:bg-slate-50 dark:hover:bg-[#2B2525] cursor-pointer"
                    >
                      {contactConsent ? 'Disable' : 'Enable'}
                    </button>
                  </div>
                </div>

                <div className="p-4 sm:p-5">
                  <p className="text-xs text-slate-500 dark:text-stone-400">Matching Active Requests</p>
                  <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-red-700 dark:text-[#F87171]">
                    {data.matchingRequests.length}
                  </p>
                </div>
              </div>

              <div className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-[#F4EFEA]">Find Blood, Blood Banks &amp; Requests</h2>
                  <p className="text-xs text-slate-500 dark:text-stone-400 mt-0.5">
                    Search nearest eligible donors with Call access, browse blood bank inventory, or publish an urgent request.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => onNavigate?.('/find-blood')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#8B0D1A] hover:bg-[#670626] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>Find Blood Donors</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate?.('/blood-banks')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#211C1C] hover:bg-slate-50 dark:hover:bg-[#2B2525] text-slate-900 dark:text-[#F4EFEA] text-xs font-semibold cursor-pointer"
                  >
                    <Building2 className="w-3.5 h-3.5 text-[#8B0D1A] dark:text-[#F87171]" />
                    <span>Blood Banks</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('request-blood')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B0B0B] dark:bg-[#2A2323] hover:bg-slate-800 dark:hover:bg-[#382F2F] text-white text-xs font-semibold cursor-pointer"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Request Blood</span>
                  </button>
                </div>
              </div>

              <div className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-[#F4EFEA]">
                    Nearby Requests Matching {data.profile.bloodGroup}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab('requests')}
                    className="text-xs font-medium text-red-700 dark:text-[#F87171] hover:underline cursor-pointer"
                  >
                    View All
                  </button>
                </div>

                {data.matchingRequests.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-stone-400">
                    No open blood requests currently match your blood group.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-[#262222]">
                    {data.matchingRequests.slice(0, 4).map((r) => (
                      <div key={r.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium text-slate-900 dark:text-[#F4EFEA]">
                            {r.hospitalOrLocationName} · {r.requiredUnits} unit(s) {r.bloodGroup}
                            {r.myResponse?.status === 'PENDING' && (
                              <span className="ml-2 text-xs font-semibold text-red-700 dark:text-[#F87171]">
                                (Direct Request)
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-stone-400 font-mono">
                            {r.distanceKm} km away · {r.urgency} · Needed: {r.requiredDatetime}
                          </p>
                        </div>
                        {!r.myResponse || r.myResponse.status === 'PENDING' ? (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleRespondToRequest(r.id, 'ACCEPTED')}
                              className="px-3 py-1.5 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-medium cursor-pointer"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRespondToRequest(r.id, 'DECLINED')}
                              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#383030] text-xs font-medium text-slate-700 dark:text-stone-300 hover:bg-slate-50 dark:hover:bg-[#241F1F] cursor-pointer"
                            >
                              Decline
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs font-medium text-slate-700 dark:text-stone-300">
                            Responded: {r.myResponse.status}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'requests' && data && (
            <div className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-6 space-y-4">
              <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-[#F4EFEA]">
                Matching Blood Requests ({data.profile.bloodGroup})
              </h2>
              {data.matchingRequests.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-stone-400">No active requests for {data.profile.bloodGroup}.</p>
              ) : (
                <div className="space-y-3">
                  {data.matchingRequests.map((r) => (
                    <div key={r.id} className="border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-stone-400">
                          <span className="font-mono font-semibold text-red-700 dark:text-[#F87171]">{r.urgency}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{r.distanceKm} km</span>
                          <span aria-hidden="true">·</span>
                          <span>{r.component}</span>
                          {r.isDemo && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>Demonstration Sample</span>
                            </>
                          )}
                        </div>
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F4EFEA]">
                          {r.hospitalOrLocationName} ({r.requiredUnits} units {r.bloodGroup})
                          {r.myResponse?.status === 'PENDING' && (
                            <span className="ml-2 text-xs font-semibold text-red-700 dark:text-[#F87171]">
                              · Direct Request
                            </span>
                          )}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-stone-300">{r.notes || 'No extra notes provided.'}</p>
                        {r.requesterName && r.myResponse?.status === 'PENDING' && (
                          <p className="text-[11px] text-slate-500 dark:text-stone-400">
                            Requested by {r.requesterName}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {!r.myResponse || r.myResponse.status === 'PENDING' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleRespondToRequest(r.id, 'ACCEPTED')}
                              className="px-4 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-semibold cursor-pointer"
                            >
                              Accept Request
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRespondToRequest(r.id, 'DECLINED')}
                              className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#383030] text-slate-700 dark:text-stone-300 text-xs font-medium cursor-pointer"
                            >
                              Decline
                            </button>
                          </>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-slate-700 dark:text-stone-300">
                              Status: {r.myResponse.status}
                            </span>
                            {r.myResponse.status === 'ACCEPTED' && (
                              <button
                                type="button"
                                onClick={() => handleRespondToRequest(r.id, 'WITHDRAWN')}
                                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#383030] text-xs text-slate-700 dark:text-stone-300 cursor-pointer"
                              >
                                Withdraw
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'request-blood' && data && (
            <div className="space-y-6 sm:space-y-8">
              <form onSubmit={handleCreateBloodRequest} className="space-y-5 sm:space-y-6">
                <div className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-6 space-y-4">
                  <div>
                    <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-[#F4EFEA]">Create Emergency Blood Request</h2>
                    <p className="text-xs text-slate-500 dark:text-stone-400 mt-0.5">
                      Need blood for family, a friend, or an emergency? Publish a request to alert the nearest 10 matching donors.
                    </p>
                  </div>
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
                        value={reqNotes}
                        onChange={(e) => setReqNotes(e.target.value)}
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
                  label="Confirm Emergency Hospital Location *"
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

              <div ref={createdRequestsRef} className="scroll-mt-36 space-y-4">
                <h3 className="text-base font-semibold text-slate-900 dark:text-[#F4EFEA]">Requests You Created</h3>
                {(!data.myCreatedRequests || data.myCreatedRequests.length === 0) ? (
                  <div className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-6 text-xs text-slate-500 dark:text-stone-400">
                    You have not published any emergency blood requests yet.
                  </div>
                ) : (
                  data.myCreatedRequests.map((reqItem) => (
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
                          <h4 className="text-base font-semibold text-slate-900 dark:text-[#F4EFEA] mt-1">
                            {reqItem.hospitalOrLocationName} ({reqItem.requiredUnits} unit(s))
                          </h4>
                          <p className="text-xs text-slate-500 dark:text-stone-400 font-mono mt-0.5">
                            Status: {reqItem.status} · Needed: {reqItem.requiredDatetime}
                          </p>
                        </div>

                        {!['FULFILLED', 'CANCELLED', 'EXPIRED'].includes(reqItem.status) && (
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => handleUpdateCreatedRequestStatus(reqItem.id, 'PARTIALLY_FULFILLED')}
                              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#383030] text-slate-700 dark:text-stone-300 text-xs font-medium cursor-pointer"
                            >
                              Mark Partial
                            </button>
                            <button
                              type="button"
                              onClick={() => handleUpdateCreatedRequestStatus(reqItem.id, 'CANCELLED')}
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
                                    onClick={() => handleConfirmCreatedDonation(resp.id)}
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
            </div>
          )}

          {tab === 'profile' && data && (
            <div className="space-y-5 sm:space-y-6">
              <form onSubmit={handleSaveProfile} className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-6 space-y-5">
                <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-[#F4EFEA]">Donor Profile &amp; Contact Consent</h2>
                <AvatarUpload
                  value={avatarUrl}
                  onChange={setAvatarUrl}
                  fallbackLabel={`${firstName} ${lastName}`.trim()}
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
                    <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">Phone Number</label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">Blood Group</label>
                    <select
                      value={bloodGroup}
                      onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}
                      className="w-full rounded-lg border border-slate-300 dark:border-[#383030] px-3 py-2 text-sm bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA]"
                    >
                      {BLOOD_GROUPS.map((bg) => (
                        <option key={bg} value={bg}>
                          {bg}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-2 border-t border-slate-100 dark:border-[#262222] pt-4">
                  <label className="flex items-start sm:items-center gap-2.5 text-xs sm:text-sm text-slate-800 dark:text-stone-200">
                    <input
                      type="checkbox"
                      checked={availability}
                      onChange={(e) => setAvailability(e.target.checked)}
                      className="mt-0.5 sm:mt-0 rounded border-slate-300 dark:border-stone-600 text-red-700"
                    />
                    <span>Available for nearby blood donation discovery</span>
                  </label>
                  <label className="flex items-start sm:items-center gap-2.5 text-xs sm:text-sm text-slate-800 dark:text-stone-200">
                    <input
                      type="checkbox"
                      checked={contactConsent}
                      onChange={(e) => setContactConsent(e.target.checked)}
                      className="mt-0.5 sm:mt-0 rounded border-slate-300 dark:border-stone-600 text-red-700"
                    />
                    <span>
                      Permit authorized requesters to contact me via the direct Call button (phone
                      number stays hidden on public listings)
                    </span>
                  </label>
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg bg-red-700 hover:bg-red-800 text-white text-sm font-semibold cursor-pointer"
                >
                  Save Changes
                </button>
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

          {tab === 'location' && (
            <div className="space-y-4">
              <LocationPicker
                value={loc}
                confirmed={locConfirmed}
                onChange={setLoc}
                onConfirmChange={setLocConfirmed}
                label="Update Confirmed Donor Location"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleUpdateLocation}
                  disabled={!locConfirmed}
                  className="px-5 py-2.5 rounded-lg bg-red-700 hover:bg-red-800 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
                >
                  Save Confirmed Location
                </button>
              </div>
            </div>
          )}

          {tab === 'history' && data && (
            <div className="space-y-5 sm:space-y-6">
              <form onSubmit={handleAddHistory} className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-6 space-y-4">
                <h2 className="text-base font-semibold text-slate-900 dark:text-[#F4EFEA]">Log Self-Reported Past Donation</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">Donation Date *</label>
                    <input
                      type="date"
                      required
                      value={histDate}
                      onChange={(e) => setHistDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">Donation Center / Hospital *</label>
                    <input
                      type="text"
                      required
                      value={histLocation}
                      onChange={(e) => setHistLocation(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-stone-300 mb-1">Notes</label>
                    <input
                      type="text"
                      value={histNotes}
                      onChange={(e) => setHistNotes(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-[#383030] bg-white dark:bg-[#110F0F] text-slate-900 dark:text-[#F4EFEA] px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-[#8B0D1A] hover:bg-slate-800 dark:hover:bg-[#670626] text-white text-xs font-semibold cursor-pointer"
                >
                  Add Self-Reported Entry
                </button>
              </form>

              <div ref={historyTableRef} className="scroll-mt-36 bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-6 space-y-3">
                <h2 className="text-base font-semibold text-slate-900 dark:text-[#F4EFEA]">Donation History</h2>
                {data.donationHistory.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-stone-400">No donations recorded yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-left text-slate-500 dark:text-stone-400 border-b border-slate-200 dark:border-[#2C2727]">
                          <th className="py-2 pr-3 font-medium">Date</th>
                          <th className="py-2 pr-3 font-medium">Location</th>
                          <th className="py-2 pr-3 font-medium">Record Type</th>
                          <th className="py-2 font-medium">Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-[#262222]">
                        {data.donationHistory.map((h) => (
                          <tr key={h.id}>
                            <td className="py-2.5 pr-3 font-mono tabular-nums text-slate-700 dark:text-stone-300 whitespace-nowrap">{h.donationDate}</td>
                            <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-[#F4EFEA]">{h.location}</td>
                            <td className="py-2.5 pr-3 whitespace-nowrap">
                              <span
                                className={
                                  h.verificationStatus === 'VERIFIED'
                                    ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                                    : 'text-slate-600 dark:text-stone-300'
                                }
                              >
                                {h.verificationStatus === 'VERIFIED'
                                  ? 'Verified Donation'
                                  : 'Self-Reported'}
                              </span>
                            </td>
                            <td className="py-2.5 text-slate-600 dark:text-stone-300">{h.notes || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
              <div className="bg-white dark:bg-[#171515] border border-slate-200 dark:border-[#2C2727] rounded-xl p-4 sm:p-6 space-y-3">
                <h2 className="text-base font-semibold text-slate-900 dark:text-[#F4EFEA]">
                  Blood Request &amp; Response History
                </h2>
                {(!data.requestHistory || data.requestHistory.length === 0) &&
                (!data.myCreatedRequests || data.myCreatedRequests.length === 0) ? (
                  <p className="text-xs text-slate-500 dark:text-stone-400">
                    No blood requests sent or received yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-left text-slate-500 dark:text-stone-400 border-b border-slate-200 dark:border-[#2C2727]">
                          <th className="py-2 pr-3 font-medium">Request</th>
                          <th className="py-2 pr-3 font-medium">Type</th>
                          <th className="py-2 pr-3 font-medium">Location / Hospital</th>
                          <th className="py-2 pr-3 font-medium">Blood</th>
                          <th className="py-2 pr-3 font-medium">Status</th>
                          <th className="py-2 font-medium">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-[#262222]">
                        {(data.requestHistory ?? []).map((item) => (
                          <tr key={`in-${item.responseId}`}>
                            <td className="py-2.5 pr-3 font-mono font-semibold text-red-700 dark:text-[#F87171] whitespace-nowrap">
                              #{item.requestId}
                            </td>
                            <td className="py-2.5 pr-3 whitespace-nowrap text-slate-700 dark:text-stone-300">
                              Incoming ({item.requesterName})
                            </td>
                            <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-[#F4EFEA]">
                              {item.hospitalOrLocationName}
                            </td>
                            <td className="py-2.5 pr-3 font-mono whitespace-nowrap">
                              {item.bloodGroup} · {item.requiredUnits}u
                            </td>
                            <td className="py-2.5 pr-3 whitespace-nowrap">
                              <span className="font-semibold text-slate-800 dark:text-stone-200">
                                {item.responseStatus === 'PENDING' ? 'Awaiting Response' : item.responseStatus}
                              </span>
                            </td>
                            <td className="py-2.5 font-mono tabular-nums text-slate-500 dark:text-stone-400 whitespace-nowrap">
                              {new Date(item.respondedAt).toLocaleDateString()}
                            </td>
                          </tr>
                        ))}
                        {(data.myCreatedRequests ?? []).map((reqItem) => (
                          <tr key={`out-${reqItem.id}`}>
                            <td className="py-2.5 pr-3 font-mono font-semibold text-red-700 dark:text-[#F87171] whitespace-nowrap">
                              #{reqItem.id}
                            </td>
                            <td className="py-2.5 pr-3 whitespace-nowrap text-slate-700 dark:text-stone-300">
                              Requested by You
                            </td>
                            <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-[#F4EFEA]">
                              {reqItem.hospitalOrLocationName}
                            </td>
                            <td className="py-2.5 pr-3 font-mono whitespace-nowrap">
                              {reqItem.bloodGroup} · {reqItem.requiredUnits}u
                            </td>
                            <td className="py-2.5 pr-3 whitespace-nowrap">
                              <span className="font-semibold text-slate-800 dark:text-stone-200">
                                {reqItem.status}
                              </span>
                            </td>
                            <td className="py-2.5 font-mono tabular-nums text-slate-500 dark:text-stone-400 whitespace-nowrap">
                              {new Date(reqItem.createdAt).toLocaleDateString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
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
                    <div key={n.id} className="py-3 flex items-start justify-between gap-4">
                      <div>
                        <p className={`text-sm ${n.isRead ? 'text-slate-700 dark:text-stone-300' : 'font-semibold text-slate-900 dark:text-[#F4EFEA]'}`}>
                          {n.title}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-stone-300 mt-0.5">{n.message}</p>
                        <p className="text-xs text-slate-400 dark:text-stone-500 font-mono mt-1">
                          {new Date(n.createdAt).toLocaleString()}
                        </p>
                      </div>
                      {!n.isRead && (
                        <button
                          type="button"
                          onClick={() => markNotificationRead(n.id)}
                          className="text-xs font-medium text-red-700 dark:text-[#F87171] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Mark Read
                        </button>
                      )}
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
