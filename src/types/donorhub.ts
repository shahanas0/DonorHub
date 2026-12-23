export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';
export type UserRole = 'DONOR' | 'REQUESTER' | 'BLOOD_BANK' | 'ADMIN';

export const BLOOD_GROUPS: BloodGroup[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
export const BLOOD_COMPONENTS = [
  'Whole Blood',
  'Packed RBC',
  'Platelets',
  'Fresh Frozen Plasma',
  'Cryoprecipitate',
];
export const URGENCY_LEVELS = ['CRITICAL', 'HIGH', 'MODERATE', 'SCHEDULED'] as const;

export interface LocationData {
  country: string;
  state: string;
  district: string;
  city: string;
  locality: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
}

export interface AuthUser {
  id: number;
  uid: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  role: UserRole;
  avatarUrl?: string;
  hasPassword?: boolean;
  isActive: boolean;
  isVerified: boolean;
  isDemo: boolean;
  createdAt: string;
}

export interface DonorMatch {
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

export interface NearbyBloodBank {
  id: number;
  name: string;
  registrationNumber: string;
  approximateAddress: string;
  fullAddress: string;
  phone: string;
  operatingHours: string;
  verificationStatus: string;
  isVerified: boolean;
  latitude: number;
  longitude: number;
  distanceKm: number | null;
  isDemo: boolean;
  reportedInventory: Array<{
    id: number;
    bloodGroup: string;
    component: string;
    units: number;
    expiryDate: string;
    status: string;
    updatedAt: string;
  }>;
  inventoryUpdatedAt: string | null;
  totalReportedUnits: number;
}

export interface NotificationItem {
  id: number;
  userId: number;
  title: string;
  message: string;
  notificationType: string;
  relatedObject: string;
  isRead: boolean;
  createdAt: string;
}

export interface ForecastSummary {
  modelVersion: string;
  isSyntheticBaseline: boolean;
  realRequestCount: number;
  disclaimer: string;
  months: string[];
  byBloodGroup: Array<{
    bloodGroup: string;
    historicalMonthlyAvg: number;
    nextMonthEstimate: number;
    threeMonthTotalEstimate: number;
    trendPercent: number;
  }>;
  byDistrict: Array<{
    district: string;
    nextMonthEstimate: number;
    peakBloodGroup: string;
  }>;
  monthlySeries: Array<{
    periodLabel: string;
    totalUnits: number;
    isForecast: boolean;
  }>;
  predictions: Array<{
    bloodGroup: string;
    district: string;
    periodLabel: string;
    predictedUnits: number;
    confidenceLower: number;
    confidenceUpper: number;
    isSyntheticBaseline: boolean;
  }>;
}
