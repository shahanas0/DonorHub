import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;
export type BloodGroup = (typeof BLOOD_GROUPS)[number];

export const USER_ROLES = ['DONOR', 'REQUESTER', 'BLOOD_BANK', 'ADMIN'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const BLOOD_COMPONENTS = [
  'Whole Blood',
  'Packed RBC',
  'Platelets',
  'Fresh Frozen Plasma',
  'Cryoprecipitate',
] as const;

export const REQUEST_STATUSES = [
  'PENDING',
  'SEARCHING',
  'DONOR_CONTACTED',
  'PARTIALLY_FULFILLED',
  'FULFILLED',
  'CANCELLED',
  'EXPIRED',
] as const;

export const RESPONSE_STATUSES = [
  'PENDING',
  'ACCEPTED',
  'DECLINED',
  'WITHDRAWN',
  'COMPLETED',
] as const;

export const URGENCY_LEVELS = ['CRITICAL', 'HIGH', 'MODERATE', 'SCHEDULED'] as const;

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull().default(''),
  firstName: text('first_name').notNull().default(''),
  lastName: text('last_name').notNull().default(''),
  phone: text('phone').notNull().default(''),
  role: text('role').notNull().default('REQUESTER'), // DONOR | REQUESTER | BLOOD_BANK | ADMIN
  avatarUrl: text('avatar_url').notNull().default(''),
  isActive: boolean('is_active').notNull().default(true),
  isVerified: boolean('is_verified').notNull().default(false),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const donorProfiles = pgTable('donor_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  bloodGroup: text('blood_group').notNull(),
  dateOfBirth: text('date_of_birth').notNull().default(''),
  gender: text('gender').notNull().default(''),
  country: text('country').notNull(),
  state: text('state').notNull(),
  district: text('district').notNull(),
  city: text('city').notNull(),
  locality: text('locality').notNull(),
  address: text('address').notNull(),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  lastDonationDate: text('last_donation_date').notNull().default(''),
  availability: boolean('availability').notNull().default(true),
  contactConsent: boolean('contact_consent').notNull().default(false),
  verificationStatus: text('verification_status').notNull().default('UNVERIFIED'), // UNVERIFIED | PENDING | VERIFIED | REJECTED
  locationUpdatedAt: timestamp('location_updated_at').defaultNow().notNull(),
});

export const requesterProfiles = pgTable('requester_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  organizationName: text('organization_name').notNull().default(''),
  country: text('country').notNull(),
  state: text('state').notNull(),
  district: text('district').notNull(),
  city: text('city').notNull(),
  locality: text('locality').notNull(),
  address: text('address').notNull(),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  locationUpdatedAt: timestamp('location_updated_at').defaultNow().notNull(),
});

export const bloodBanks = pgTable('blood_banks', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  name: text('name').notNull(),
  registrationNumber: text('registration_number').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  country: text('country').notNull(),
  state: text('state').notNull(),
  district: text('district').notNull(),
  city: text('city').notNull(),
  locality: text('locality').notNull(),
  address: text('address').notNull(),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  operatingHours: text('operating_hours').notNull().default('08:00 - 20:00 Daily'),
  verificationStatus: text('verification_status').notNull().default('PENDING'), // PENDING | VERIFIED | REJECTED
  isDemo: boolean('is_demo').notNull().default(false),
  locationUpdatedAt: timestamp('location_updated_at').defaultNow().notNull(),
});

export const bloodInventory = pgTable('blood_inventory', {
  id: serial('id').primaryKey(),
  bloodBankId: integer('blood_bank_id')
    .references(() => bloodBanks.id, { onDelete: 'cascade' })
    .notNull(),
  bloodGroup: text('blood_group').notNull(),
  component: text('component').notNull().default('Whole Blood'),
  units: integer('units').notNull().default(0),
  collectionDate: text('collection_date').notNull(),
  expiryDate: text('expiry_date').notNull(),
  status: text('status').notNull().default('AVAILABLE'), // AVAILABLE | LOW | EXPIRED
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const inventoryHistory = pgTable('inventory_history', {
  id: serial('id').primaryKey(),
  inventoryId: integer('inventory_id').references(() => bloodInventory.id, { onDelete: 'set null' }),
  bloodBankId: integer('blood_bank_id')
    .references(() => bloodBanks.id, { onDelete: 'cascade' })
    .notNull(),
  bloodGroup: text('blood_group').notNull(),
  component: text('component').notNull(),
  deltaUnits: integer('delta_units').notNull(),
  resultingUnits: integer('resulting_units').notNull(),
  reason: text('reason').notNull(),
  performedByUserId: integer('performed_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const bloodRequests = pgTable('blood_requests', {
  id: serial('id').primaryKey(),
  requesterUserId: integer('requester_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  bloodGroup: text('blood_group').notNull(),
  component: text('component').notNull().default('Whole Blood'),
  requiredUnits: integer('required_units').notNull().default(1),
  patientName: text('patient_name').notNull().default(''),
  hospitalOrLocationName: text('hospital_or_location_name').notNull(),
  address: text('address').notNull(),
  district: text('district').notNull().default(''),
  city: text('city').notNull().default(''),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  requiredDatetime: text('required_datetime').notNull(),
  urgency: text('urgency').notNull().default('HIGH'), // CRITICAL | HIGH | MODERATE | SCHEDULED
  contactNumber: text('contact_number').notNull(),
  notes: text('notes').notNull().default(''),
  status: text('status').notNull().default('SEARCHING'),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const requestStatusHistory = pgTable('request_status_history', {
  id: serial('id').primaryKey(),
  requestId: integer('request_id')
    .references(() => bloodRequests.id, { onDelete: 'cascade' })
    .notNull(),
  fromStatus: text('from_status').notNull().default(''),
  toStatus: text('to_status').notNull(),
  changedByUserId: integer('changed_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  note: text('note').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const donorResponses = pgTable(
  'donor_responses',
  {
    id: serial('id').primaryKey(),
    requestId: integer('request_id')
      .references(() => bloodRequests.id, { onDelete: 'cascade' })
      .notNull(),
    donorUserId: integer('donor_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    status: text('status').notNull().default('PENDING'), // PENDING | ACCEPTED | DECLINED | WITHDRAWN | COMPLETED
    message: text('message').notNull().default(''),
    respondedAt: timestamp('responded_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('donor_responses_request_donor_idx').on(table.requestId, table.donorUserId)],
);

export const donationHistory = pgTable('donation_history', {
  id: serial('id').primaryKey(),
  donorUserId: integer('donor_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  requestId: integer('request_id').references(() => bloodRequests.id, { onDelete: 'set null' }),
  donationDate: text('donation_date').notNull(),
  location: text('location').notNull(),
  verificationStatus: text('verification_status').notNull().default('SELF_REPORTED'), // SELF_REPORTED | VERIFIED
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  notificationType: text('notification_type').notNull().default('SYSTEM'),
  relatedObject: text('related_object').notNull().default(''),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const verifications = pgTable('verifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  bloodBankId: integer('blood_bank_id').references(() => bloodBanks.id, { onDelete: 'cascade' }),
  documentType: text('document_type').notNull(),
  documentRef: text('document_ref').notNull(),
  documentNotes: text('document_notes').notNull().default(''),
  status: text('status').notNull().default('PENDING'), // PENDING | APPROVED | REJECTED
  reviewedByUserId: integer('reviewed_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  reviewedAt: timestamp('reviewed_at'),
  remarks: text('remarks').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const demandPredictions = pgTable('demand_predictions', {
  id: serial('id').primaryKey(),
  bloodGroup: text('blood_group').notNull(),
  district: text('district').notNull(),
  periodLabel: text('period_label').notNull(),
  predictedUnits: doublePrecision('predicted_units').notNull(),
  confidenceLower: doublePrecision('confidence_lower').notNull(),
  confidenceUpper: doublePrecision('confidence_upper').notNull(),
  modelVersion: text('model_version').notNull().default('ols-seasonal-v1'),
  isSyntheticBaseline: boolean('is_synthetic_baseline').notNull().default(true),
  generatedAt: timestamp('generated_at').defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  actorUserId: integer('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
  actorEmail: text('actor_email').notNull().default(''),
  action: text('action').notNull(),
  targetType: text('target_type').notNull(),
  targetId: text('target_id').notNull().default(''),
  details: text('details').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const platformSettings = pgTable('platform_settings', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  value: text('value').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
