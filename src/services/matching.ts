import { and, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { BLOOD_GROUPS, donorProfiles, users, type BloodGroup } from '../db/schema.ts';
import { approximateDisplayCoords, haversineKm } from './geo.ts';

export interface DonorMatchResult {
  donorId: number;
  donorUserId: number;
  displayName: string;
  avatarUrl?: string;
  bloodGroup: string;
  locality: string;
  city: string;
  district: string;
  distanceKm: number;
  availability: boolean;
  verificationStatus: string;
  lastDonationDate: string | null;
  canCall: boolean;
  phone: string | null;
  contactConsent: boolean;
  approximateLat: number;
  approximateLng: number;
  isDemo: boolean;
}

export function isValidBloodGroup(value: string): value is BloodGroup {
  return (BLOOD_GROUPS as readonly string[]).includes(value);
}

export function sanitizePhoneForTel(phone: string): string | null {
  const cleaned = phone.replace(/[^\d+]/g, '');
  if (cleaned.length < 7 || cleaned.length > 18) {
    return null;
  }
  return cleaned;
}

/**
 * Exact blood-group matching returning the nearest 10 eligible available donors.
 * Excludes unavailable donors and never exposes exact home addresses or coordinates.
 * Phone numbers are disclosed ONLY when donor contactConsent is true AND the
 * caller is an authorized REQUESTER or ADMIN.
 */
export async function findNearestEligibleDonors(params: {
  bloodGroup: BloodGroup;
  latitude: number;
  longitude: number;
  isAuthorizedRequester: boolean;
  excludeUserId?: number;
}): Promise<DonorMatchResult[]> {
  const rows = await db
    .select({
      profile: donorProfiles,
      user: users,
    })
    .from(donorProfiles)
    .innerJoin(users, eq(donorProfiles.userId, users.id))
    .where(
      and(
        eq(donorProfiles.bloodGroup, params.bloodGroup),
        eq(donorProfiles.availability, true),
        eq(users.isActive, true),
        eq(users.role, 'DONOR'),
      ),
    );

  const enriched: DonorMatchResult[] = [];

  for (const row of rows) {
    if (params.excludeUserId && row.user.id === params.excludeUserId) {
      continue;
    }

    const distanceKm = haversineKm(
      params.latitude,
      params.longitude,
      row.profile.latitude,
      row.profile.longitude,
    );

    const validPhone = sanitizePhoneForTel(row.user.phone);
    const canCall = Boolean(
      params.isAuthorizedRequester && row.profile.contactConsent && validPhone,
    );

    const approx = approximateDisplayCoords(
      row.profile.latitude,
      row.profile.longitude,
      row.profile.id,
    );

    const fullName = `${row.user.firstName} ${row.user.lastName}`.trim() || 'Registered Donor';

    enriched.push({
      donorId: row.profile.id,
      donorUserId: row.user.id,
      displayName: fullName,
      avatarUrl: row.user.avatarUrl || '',
      bloodGroup: row.profile.bloodGroup,
      locality: row.profile.locality,
      city: row.profile.city,
      district: row.profile.district,
      distanceKm,
      availability: row.profile.availability,
      verificationStatus: row.profile.verificationStatus,
      lastDonationDate: row.profile.lastDonationDate || null,
      canCall,
      phone: canCall ? validPhone : null,
      contactConsent: row.profile.contactConsent,
      approximateLat: approx.approximateLat,
      approximateLng: approx.approximateLng,
      isDemo: row.user.isDemo,
    });
  }

  enriched.sort((a, b) => a.distanceKm - b.distanceKm);
  return enriched.slice(0, 10);
}
