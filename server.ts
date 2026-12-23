import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { and, desc, eq, inArray, lt, ne, sql } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { db } from './src/db/index.ts';
import {
  auditLogs,
  BLOOD_COMPONENTS,
  BLOOD_GROUPS,
  bloodBanks,
  bloodInventory,
  bloodRequests,
  donationHistory,
  donorProfiles,
  donorResponses,
  inventoryHistory,
  notifications,
  platformSettings,
  REQUEST_STATUSES,
  requestStatusHistory,
  requesterProfiles,
  URGENCY_LEVELS,
  users,
  verifications,
} from './src/db/schema.ts';
import {
  optionalAuth,
  requireAuth,
  requireRegisteredUser,
  requireRole,
  type AuthRequest,
} from './src/middleware/auth.ts';
import {
  hashPassword,
  signSessionToken,
  timingSafeEqualString,
  verifyPassword,
} from './src/lib/session.ts';
import { generateAndFetchDemandForecast } from './src/services/forecasting.ts';
import { haversineKm, validateCoordinates, validateLocationPayload } from './src/services/geo.ts';
import { findNearestEligibleDonors, isValidBloodGroup, sanitizePhoneForTel } from './src/services/matching.ts';
import { ensureDemoDataSeeded } from './src/services/seed.ts';

const PORT = Number(process.env.PORT || 3000);
const INITIAL_ADMIN_EMAIL = (process.env.INITIAL_ADMIN_EMAIL || 'kshahanas729@gmail.com').toLowerCase();

function sanitizeUser<T extends { passwordHash?: string }>(
  u: T,
): Omit<T, 'passwordHash'> & { hasPassword: boolean } {
  const { passwordHash, ...safe } = u;
  return {
    ...safe,
    hasPassword: Boolean(passwordHash),
  };
}

function sanitizeAvatarUrl(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed) return '';
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed.length <= 220_000 ? trimmed : null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' && trimmed.length <= 512) {
      return trimmed;
    }
  } catch {
    return null;
  }
  return null;
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function computeInventoryStatus(units: number, expiryDate: string): 'AVAILABLE' | 'LOW' | 'EXPIRED' {
  if (expiryDate < getTodayIso()) {
    return 'EXPIRED';
  }
  if (units <= 5) {
    return 'LOW';
  }
  return 'AVAILABLE';
}

async function logAudit(params: {
  actorUserId?: number | null;
  actorEmail?: string;
  action: string;
  targetType: string;
  targetId?: string | number;
  details: string;
}): Promise<void> {
  await db.insert(auditLogs).values({
    actorUserId: params.actorUserId ?? null,
    actorEmail: params.actorEmail ?? '',
    action: params.action,
    targetType: params.targetType,
    targetId: String(params.targetId ?? ''),
    details: params.details,
  });
}

async function getRoleProfile(user: typeof users.$inferSelect) {
  if (user.role === 'DONOR') {
    const rows = await db.select().from(donorProfiles).where(eq(donorProfiles.userId, user.id)).limit(1);
    return rows[0] ?? null;
  }
  if (user.role === 'REQUESTER') {
    const rows = await db.select().from(requesterProfiles).where(eq(requesterProfiles.userId, user.id)).limit(1);
    return rows[0] ?? null;
  }
  if (user.role === 'BLOOD_BANK') {
    const rows = await db.select().from(bloodBanks).where(eq(bloodBanks.userId, user.id)).limit(1);
    return rows[0] ?? null;
  }
  return null;
}

let singleAdminConsolidated = false;

async function consolidateSingleAdmin(): Promise<void> {
  if (singleAdminConsolidated) return;
  const adminRows = await db.select().from(users).where(eq(users.role, 'ADMIN'));
  if (adminRows.length === 0) {
    singleAdminConsolidated = true;
    return;
  }
  if (adminRows.length === 1) {
    if (!adminRows[0].isActive) {
      await db
        .update(users)
        .set({ isActive: true, updatedAt: new Date() })
        .where(eq(users.id, adminRows[0].id));
    }
    singleAdminConsolidated = true;
    return;
  }

  const scoreAdmin = (u: typeof users.$inferSelect): number => {
    let score = 0;
    if (u.isActive) score += 1000;
    if (u.email.toLowerCase() === INITIAL_ADMIN_EMAIL) score += 500;
    if (u.firstName && u.firstName !== 'Platform') score += 100;
    if (u.phone) score += 50;
    if (u.avatarUrl) score += 25;
    if (u.passwordHash) score += 10;
    return score;
  };

  const sorted = [...adminRows].sort((a, b) => {
    const diff = scoreAdmin(b) - scoreAdmin(a);
    if (diff !== 0) return diff;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });

  const primary = sorted[0];
  const duplicates = sorted.slice(1);

  const patch: Partial<typeof users.$inferInsert> = {};
  if (!primary.isActive) {
    patch.isActive = true;
  }
  if (primary.firstName === 'Platform') {
    const customized = duplicates.find((d) => d.firstName && d.firstName !== 'Platform');
    if (customized) {
      patch.firstName = customized.firstName;
      patch.lastName = customized.lastName;
    }
  }
  if (!primary.phone) {
    const withPhone = duplicates.find((d) => d.phone);
    if (withPhone) patch.phone = withPhone.phone;
  }
  if (!primary.avatarUrl) {
    const withAvatar = duplicates.find((d) => d.avatarUrl);
    if (withAvatar) patch.avatarUrl = withAvatar.avatarUrl;
  }
  if (!primary.passwordHash) {
    const withHash = duplicates.find((d) => d.passwordHash);
    if (withHash) patch.passwordHash = withHash.passwordHash;
  }

  await db.transaction(async (tx) => {
    if (Object.keys(patch).length > 0) {
      await tx
        .update(users)
        .set({ ...patch, updatedAt: new Date() })
        .where(eq(users.id, primary.id));
    }
    const dupIds = duplicates.map((d) => d.id);
    await tx.delete(users).where(inArray(users.id, dupIds));
  });

  singleAdminConsolidated = true;
}

async function createServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '1mb' }));

  // Lazy seed, single-admin enforcement, and auto-expiration middleware on API calls
  app.use('/api', async (_req, _res, next) => {
    try {
      await ensureDemoDataSeeded();
      await consolidateSingleAdmin();

      // Automatically check and mark requests as EXPIRED if createdAt is older than 42 hours and status is active
      const cutoff = new Date(Date.now() - 42 * 3600 * 1000);
      await db
        .update(bloodRequests)
        .set({ status: 'EXPIRED', updatedAt: new Date() })
        .where(
          and(
            lt(bloodRequests.createdAt, cutoff),
            inArray(bloodRequests.status, ['PENDING', 'SEARCHING', 'DONOR_CONTACTED', 'PARTIALLY_FULFILLED'])
          )
        );
    } catch (error) {
      console.error('Lazy seed or request auto-expire error:', error);
    }
    next();
  });

  // ---------------------------------------------------------------------------
  // AUTH & REGISTRATION ROUTES
  // ---------------------------------------------------------------------------

  app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const fb = req.firebaseUser;
      let user = req.dbUser ?? null;

      if (!user && fb?.email) {
        const byEmail = await db.select().from(users).where(eq(users.email, fb.email.toLowerCase())).limit(1);
        if (byEmail[0]) {
          user = byEmail[0];
        }
      }

      const emailLower = (fb?.email || user?.email || '').toLowerCase();
      const isInitialAdminCandidate = emailLower === INITIAL_ADMIN_EMAIL;

      const settingRows = await db
        .select()
        .from(platformSettings)
        .where(eq(platformSettings.key, 'admin_passcode_hash'))
        .limit(1);
      const adminPasscodeConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim() || settingRows[0]);

      if (!user) {
        res.json({
          registered: false,
          firebaseUser: fb
            ? {
                uid: fb.uid,
                email: fb.email || '',
                name: fb.name || '',
                picture: typeof fb.picture === 'string' ? fb.picture : '',
              }
            : null,
          user: null,
          profile: null,
          unreadNotifications: 0,
          isInitialAdminCandidate,
          adminPasscodeConfigured,
        });
        return;
      }

      const profile = await getRoleProfile(user);
      const unreadRows = await db
        .select({ id: notifications.id })
        .from(notifications)
        .where(and(eq(notifications.userId, user.id), eq(notifications.isRead, false)));

      res.json({
        registered: true,
        firebaseUser: fb
          ? {
              uid: fb.uid,
              email: fb.email || user.email,
              name: fb.name || `${user.firstName} ${user.lastName}`.trim(),
              picture: typeof fb.picture === 'string' ? fb.picture : user.avatarUrl || '',
            }
          : {
              uid: user.uid,
              email: user.email,
              name: `${user.firstName} ${user.lastName}`.trim(),
              picture: user.avatarUrl || '',
            },
        user: sanitizeUser(user),
        profile,
        unreadNotifications: unreadRows.length,
        isInitialAdminCandidate,
        adminPasscodeConfigured,
      });
    } catch (error) {
      console.error('Failed to fetch /api/auth/me:', error);
      res.status(500).json({ error: 'Unable to load account state.' });
    }
  });

  // Public credential registration (DONOR, REQUESTER, BLOOD_BANK ONLY — strictly blocks ADMIN)
  app.post('/api/auth/register-credentials', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      const requestedRole = String(body.role ?? '').trim().toUpperCase();

      if (requestedRole === 'ADMIN' || !['DONOR', 'REQUESTER', 'BLOOD_BANK'].includes(requestedRole)) {
        res.status(403).json({
          error: 'Public registration is restricted to Donor, Requester, or Blood Bank roles.',
        });
        return;
      }

      const email = String(body.email ?? '').trim().toLowerCase();
      const password = String(body.password ?? '');
      const firstName = String(body.firstName ?? '').trim();
      const lastName = String(body.lastName ?? '').trim();
      const phone = String(body.phone ?? '').trim();

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'A valid email address is required.' });
        return;
      }
      if (password.length < 8) {
        res.status(400).json({ error: 'Password must be at least 8 characters long.' });
        return;
      }
      if (!firstName || !lastName) {
        res.status(400).json({ error: 'First name and last name are required.' });
        return;
      }
      if ((requestedRole === 'DONOR' || requestedRole === 'BLOOD_BANK') && !sanitizePhoneForTel(phone)) {
        res.status(400).json({ error: 'A valid contact phone number is required.' });
        return;
      }

      const existingEmail = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (existingEmail[0]) {
        res.status(409).json({ error: 'An account with this email already exists. Please sign in instead.' });
        return;
      }

      const locValidation = validateLocationPayload(body);
      if (!locValidation.valid) {
        res.status(400).json({ error: locValidation.error });
        return;
      }
      const loc = locValidation.data;

      const bloodGroup = String(body.bloodGroup ?? '').trim();
      if (requestedRole === 'DONOR' && !isValidBloodGroup(bloodGroup)) {
        res.status(400).json({ error: 'Please select a valid blood group.' });
        return;
      }

      const bankName = String(body.bankName ?? '').trim();
      const registrationNumber = String(body.registrationNumber ?? '').trim();
      const operatingHours = String(body.operatingHours ?? '08:00 - 20:00 Daily').trim();
      if (requestedRole === 'BLOOD_BANK' && (!bankName || !registrationNumber)) {
        res.status(400).json({ error: 'Blood bank name and registration/license number are required.' });
        return;
      }

      let avatarUrl = '';
      if (body.avatarUrl !== undefined) {
        const sanitizedAvatar = sanitizeAvatarUrl(body.avatarUrl);
        if (sanitizedAvatar === null) {
          res.status(400).json({ error: 'Profile picture must be a valid PNG, JPG, WEBP, or GIF image under 200 KB.' });
          return;
        }
        avatarUrl = sanitizedAvatar;
      }

      const passwordHash = hashPassword(password);
      const localUid = `local-${crypto.randomUUID()}`;

      const created = await db.transaction(async (tx) => {
        const [newUser] = await tx
          .insert(users)
          .values({
            uid: localUid,
            email,
            passwordHash,
            firstName: firstName.slice(0, 80),
            lastName: lastName.slice(0, 80),
            phone: phone.slice(0, 24),
            role: requestedRole,
            avatarUrl,
            isActive: true,
            isVerified: requestedRole === 'REQUESTER',
            isDemo: false,
          })
          .returning();

        if (requestedRole === 'DONOR') {
          await tx.insert(donorProfiles).values({
            userId: newUser.id,
            bloodGroup,
            dateOfBirth: String(body.dateOfBirth ?? '').slice(0, 20),
            gender: String(body.gender ?? '').slice(0, 30),
            country: loc.country,
            state: loc.state,
            district: loc.district,
            city: loc.city,
            locality: loc.locality,
            address: loc.address,
            latitude: loc.latitude,
            longitude: loc.longitude,
            lastDonationDate: String(body.lastDonationDate ?? '').slice(0, 20),
            availability: body.availability !== false,
            contactConsent: Boolean(body.contactConsent),
            verificationStatus: 'UNVERIFIED',
          });
        } else if (requestedRole === 'REQUESTER') {
          await tx.insert(requesterProfiles).values({
            userId: newUser.id,
            organizationName: String(body.organizationName ?? '').trim().slice(0, 140),
            country: loc.country,
            state: loc.state,
            district: loc.district,
            city: loc.city,
            locality: loc.locality,
            address: loc.address,
            latitude: loc.latitude,
            longitude: loc.longitude,
          });
        } else if (requestedRole === 'BLOOD_BANK') {
          const [newBank] = await tx
            .insert(bloodBanks)
            .values({
              userId: newUser.id,
              name: bankName.slice(0, 150),
              registrationNumber: registrationNumber.slice(0, 80),
              email,
              phone: phone.slice(0, 24),
              country: loc.country,
              state: loc.state,
              district: loc.district,
              city: loc.city,
              locality: loc.locality,
              address: loc.address,
              latitude: loc.latitude,
              longitude: loc.longitude,
              operatingHours: operatingHours.slice(0, 120),
              verificationStatus: 'PENDING',
              isDemo: false,
            })
            .returning();

          await tx.insert(verifications).values({
            userId: newUser.id,
            bloodBankId: newBank.id,
            documentType: String(body.documentType ?? 'Blood Bank Operating License').slice(0, 100),
            documentRef: registrationNumber.slice(0, 120),
            documentNotes: String(body.documentNotes ?? 'Submitted during registration').slice(0, 400),
            status: 'PENDING',
          });
        }

        await tx.insert(notifications).values({
          userId: newUser.id,
          title: 'Welcome to DonorHub',
          message:
            requestedRole === 'BLOOD_BANK'
              ? 'Your blood bank registration has been submitted and is awaiting administrator verification.'
              : 'Your confirmed location and profile are active on DonorHub.',
          notificationType: 'SYSTEM',
          relatedObject: 'account',
        });

        return newUser;
      });

      const token = signSessionToken(created.id, created.role);
      const profile = await getRoleProfile(created);
      res.status(201).json({ token, user: sanitizeUser(created), profile });
    } catch (error) {
      console.error('Credential registration error:', error);
      res.status(500).json({ error: 'Unable to complete registration. Please verify your details.' });
    }
  });

  // User login with email & password (for Donor, Requester, Blood Bank)
  app.post('/api/auth/login-credentials', async (req: Request, res: Response) => {
    try {
      const body = req.body as { email?: string; password?: string };
      const email = String(body.email ?? '').trim().toLowerCase();
      const password = String(body.password ?? '');

      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
      const user = rows[0];

      if (!user || user.isDemo || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      if (!user.isActive) {
        res.status(403).json({ error: 'This account is currently deactivated.' });
        return;
      }

      if (user.role === 'ADMIN') {
        res.status(403).json({ error: 'Administrator accounts must sign in via the Admin Login portal.' });
        return;
      }

      const token = signSessionToken(user.id, user.role);
      const profile = await getRoleProfile(user);
      res.json({ token, user: sanitizeUser(user), profile });
    } catch (error) {
      console.error('Credential login error:', error);
      res.status(500).json({ error: 'Unable to sign in right now.' });
    }
  });

  app.post('/api/auth/register', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const fb = req.firebaseUser;
      if (!fb) {
        res.status(400).json({ error: 'Use credential registration for email/password signups.' });
        return;
      }
      const body = req.body as Record<string, unknown>;
      const requestedRole = String(body.role ?? '').trim().toUpperCase();

      // Strictly block public ADMIN registration
      if (requestedRole === 'ADMIN' || !['DONOR', 'REQUESTER', 'BLOOD_BANK'].includes(requestedRole)) {
        res.status(403).json({
          error: 'Public registration is restricted to Donor, Requester, or Blood Bank roles.',
        });
        return;
      }

      if (req.dbUser) {
        res.status(409).json({ error: 'Account is already registered.' });
        return;
      }

      const firstName = String(body.firstName ?? '').trim();
      const lastName = String(body.lastName ?? '').trim();
      const phone = String(body.phone ?? '').trim();

      if (!firstName || !lastName) {
        res.status(400).json({ error: 'First name and last name are required.' });
        return;
      }

      if (requestedRole === 'DONOR' && !sanitizePhoneForTel(phone)) {
        res.status(400).json({ error: 'A valid contact phone number is required for donor registration.' });
        return;
      }

      if (requestedRole === 'BLOOD_BANK' && !sanitizePhoneForTel(phone)) {
        res.status(400).json({ error: 'A valid blood bank phone number is required.' });
        return;
      }

      // Mandatory confirmed location check (never silently assign default)
      const locValidation = validateLocationPayload(body);
      if (!locValidation.valid) {
        res.status(400).json({ error: locValidation.error });
        return;
      }
      const loc = locValidation.data;

      // Role-specific pre-validation before transaction
      const bloodGroup = String(body.bloodGroup ?? '').trim();
      if (requestedRole === 'DONOR' && !isValidBloodGroup(bloodGroup)) {
        res.status(400).json({ error: 'Please select a valid blood group.' });
        return;
      }

      const bankName = String(body.bankName ?? '').trim();
      const registrationNumber = String(body.registrationNumber ?? '').trim();
      const operatingHours = String(body.operatingHours ?? '08:00 - 20:00 Daily').trim();
      if (requestedRole === 'BLOOD_BANK' && (!bankName || !registrationNumber)) {
        res.status(400).json({ error: 'Blood bank name and registration/license number are required.' });
        return;
      }

      let avatarUrl = '';
      if (body.avatarUrl !== undefined) {
        const sanitizedAvatar = sanitizeAvatarUrl(body.avatarUrl);
        if (sanitizedAvatar === null) {
          res.status(400).json({ error: 'Profile picture must be a valid PNG, JPG, WEBP, or GIF image under 200 KB.' });
          return;
        }
        avatarUrl = sanitizedAvatar;
      } else if (typeof fb.picture === 'string') {
        avatarUrl = sanitizeAvatarUrl(fb.picture) ?? '';
      }

      const email = (fb.email || `${fb.uid}@donorhub.local`).toLowerCase();

      const created = await db.transaction(async (tx) => {
        const [newUser] = await tx
          .insert(users)
          .values({
            uid: fb.uid,
            email,
            firstName: firstName.slice(0, 80),
            lastName: lastName.slice(0, 80),
            phone: phone.slice(0, 24),
            role: requestedRole,
            avatarUrl,
            isActive: true,
            isVerified: requestedRole === 'REQUESTER',
            isDemo: false,
          })
          .returning();

        if (requestedRole === 'DONOR') {
          await tx.insert(donorProfiles).values({
            userId: newUser.id,
            bloodGroup,
            dateOfBirth: String(body.dateOfBirth ?? '').slice(0, 20),
            gender: String(body.gender ?? '').slice(0, 30),
            country: loc.country,
            state: loc.state,
            district: loc.district,
            city: loc.city,
            locality: loc.locality,
            address: loc.address,
            latitude: loc.latitude,
            longitude: loc.longitude,
            lastDonationDate: String(body.lastDonationDate ?? '').slice(0, 20),
            availability: body.availability !== false,
            contactConsent: Boolean(body.contactConsent),
            verificationStatus: 'UNVERIFIED',
          });
        } else if (requestedRole === 'REQUESTER') {
          await tx.insert(requesterProfiles).values({
            userId: newUser.id,
            organizationName: String(body.organizationName ?? '').trim().slice(0, 140),
            country: loc.country,
            state: loc.state,
            district: loc.district,
            city: loc.city,
            locality: loc.locality,
            address: loc.address,
            latitude: loc.latitude,
            longitude: loc.longitude,
          });
        } else if (requestedRole === 'BLOOD_BANK') {
          const [newBank] = await tx
            .insert(bloodBanks)
            .values({
              userId: newUser.id,
              name: bankName.slice(0, 150),
              registrationNumber: registrationNumber.slice(0, 80),
              email,
              phone: phone.slice(0, 24),
              country: loc.country,
              state: loc.state,
              district: loc.district,
              city: loc.city,
              locality: loc.locality,
              address: loc.address,
              latitude: loc.latitude,
              longitude: loc.longitude,
              operatingHours: operatingHours.slice(0, 120),
              verificationStatus: 'PENDING',
              isDemo: false,
            })
            .returning();

          await tx.insert(verifications).values({
            userId: newUser.id,
            bloodBankId: newBank.id,
            documentType: String(body.documentType ?? 'Blood Bank Operating License').slice(0, 100),
            documentRef: registrationNumber.slice(0, 120),
            documentNotes: String(body.documentNotes ?? 'Submitted during registration').slice(0, 400),
            status: 'PENDING',
          });
        }

        await tx.insert(notifications).values({
          userId: newUser.id,
          title: 'Welcome to DonorHub',
          message:
            requestedRole === 'BLOOD_BANK'
              ? 'Your blood bank registration has been submitted and is awaiting administrator verification.'
              : 'Your confirmed location and profile are active on DonorHub.',
          notificationType: 'SYSTEM',
          relatedObject: 'account',
        });

        return newUser;
      });

      const profile = await getRoleProfile(created);
      res.status(201).json({ user: sanitizeUser(created), profile });
    } catch (error) {
      console.error('Registration error:', error);
      res.status(500).json({ error: 'Unable to complete registration. Please verify your details.' });
    }
  });

  app.get('/api/auth/admin-status', async (_req: Request, res: Response) => {
    try {
      const envPasscode = Boolean(process.env.ADMIN_PASSCODE?.trim());
      const [settingRows, adminRows] = await Promise.all([
        db
          .select()
          .from(platformSettings)
          .where(eq(platformSettings.key, 'admin_passcode_hash'))
          .limit(1),
        db.select({ id: users.id, passwordHash: users.passwordHash }).from(users).where(eq(users.role, 'ADMIN')),
      ]);
      const hasAdminWithPassword = adminRows.some((a) => Boolean(a.passwordHash));
      const adminConfigured = envPasscode || Boolean(settingRows[0]) || hasAdminWithPassword;
      res.json({ adminConfigured });
    } catch (error) {
      console.error('Admin status error:', error);
      res.status(500).json({ error: 'Unable to check admin status.' });
    }
  });

  // Authenticated email & password change endpoint for all registered roles
  app.put('/api/auth/credentials', requireAuth, requireRegisteredUser, async (req: AuthRequest, res: Response) => {
    try {
      const user = req.dbUser!;
      const body = req.body as {
        email?: string;
        currentPassword?: string;
        newPassword?: string;
      };

      const rawEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
      const isChangingEmail = Boolean(rawEmail && rawEmail !== user.email.toLowerCase());
      const isChangingPassword = Boolean(newPassword);

      if (!isChangingEmail && !isChangingPassword) {
        res.status(400).json({ error: 'Enter a new email address or a new password to update.' });
        return;
      }

      if (isChangingEmail) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail) || rawEmail.length > 254) {
          res.status(400).json({ error: 'Please enter a valid email address.' });
          return;
        }
        const existingEmail = await db
          .select({ id: users.id })
          .from(users)
          .where(and(eq(users.email, rawEmail), ne(users.id, user.id)))
          .limit(1);
        if (existingEmail[0]) {
          res.status(409).json({ error: 'That email address is already registered to another account.' });
          return;
        }
      }

      if (isChangingPassword) {
        if (newPassword.length < 8 || newPassword.length > 128) {
          res.status(400).json({ error: 'New password must be between 8 and 128 characters long.' });
          return;
        }
      }

      // Enforce current password verification whenever the account already has a password configured
      if (user.passwordHash) {
        const current = String(body.currentPassword ?? '');
        if (!current || !verifyPassword(current, user.passwordHash)) {
          res.status(403).json({ error: 'Current password is incorrect.' });
          return;
        }
      }

      const updatedUser = await db.transaction(async (tx) => {
        const updates: Partial<typeof users.$inferInsert> = {
          updatedAt: new Date(),
        };
        if (isChangingEmail) {
          updates.email = rawEmail;
        }
        if (isChangingPassword) {
          updates.passwordHash = hashPassword(newPassword);
        }

        const [updated] = await tx
          .update(users)
          .set(updates)
          .where(eq(users.id, user.id))
          .returning();

        if (user.role === 'BLOOD_BANK' && isChangingEmail) {
          await tx
            .update(bloodBanks)
            .set({ email: rawEmail })
            .where(eq(bloodBanks.userId, user.id));
        }

        if (user.role === 'ADMIN') {
          if (updates.passwordHash) {
            await tx
              .insert(platformSettings)
              .values({ key: 'admin_passcode_hash', value: updates.passwordHash })
              .onConflictDoUpdate({
                target: platformSettings.key,
                set: { value: updates.passwordHash, updatedAt: new Date() },
              });
          }

          await tx.insert(auditLogs).values({
            actorUserId: user.id,
            actorEmail: updated.email,
            action: 'UPDATE_ADMIN_CREDENTIALS',
            targetType: 'USER',
            targetId: String(user.id),
            details: [
              isChangingEmail ? `email changed from ${user.email} to ${rawEmail}` : null,
              isChangingPassword ? 'password updated' : null,
            ]
              .filter(Boolean)
              .join('; '),
          });
        }

        return updated;
      });

      const changedParts = [
        isChangingEmail ? 'email address' : null,
        isChangingPassword ? (user.passwordHash ? 'password' : 'account password') : null,
      ].filter(Boolean);

      res.json({
        user: sanitizeUser(updatedUser),
        message: `Your ${changedParts.join(' and ')} updated successfully.`,
      });
    } catch (error) {
      console.error('Update credentials error:', error);
      res.status(500).json({ error: 'Unable to update account credentials.' });
    }
  });

  // Admin-only login (no public admin registration; supports credentials or one-time first-run setup)
  app.post('/api/auth/admin-credentials-login', async (req: Request, res: Response) => {
    try {
      const body = req.body as { email?: string; password?: string; setupPassword?: string };
      const email = String(body.email ?? '').trim().toLowerCase();
      const envPasscode = process.env.ADMIN_PASSCODE?.trim();

      const [settingRows, adminRows] = await Promise.all([
        db
          .select()
          .from(platformSettings)
          .where(eq(platformSettings.key, 'admin_passcode_hash'))
          .limit(1),
        db.select().from(users).where(eq(users.role, 'ADMIN')),
      ]);

      const hasAdminWithPassword = adminRows.some((a) => Boolean(a.passwordHash));
      const adminConfigured = Boolean(envPasscode || settingRows[0] || hasAdminWithPassword);

      // One-time first-run setup when no ADMIN_PASSCODE or admin password exists yet
      if (!adminConfigured) {
        const chosen = String(body.setupPassword ?? body.password ?? '').trim();
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          res.status(400).json({ error: 'Enter a valid administrator email address.' });
          return;
        }
        if (chosen.length < 8) {
          res.status(400).json({ error: 'Administrator password must be at least 8 characters.' });
          return;
        }

        const existingRows = await db.select().from(users).where(eq(users.email, email)).limit(1);
        const existingUser = existingRows[0] ?? null;

        if (existingUser && existingUser.role !== 'ADMIN') {
          res.status(403).json({ error: 'This email is registered to a non-administrator account.' });
          return;
        }

        if (!existingUser && adminRows.length > 0) {
          res.status(403).json({
            error: 'Use the existing administrator email address to set the initial password.',
          });
          return;
        }

        const hashed = hashPassword(chosen);
        await db
          .insert(platformSettings)
          .values({ key: 'admin_passcode_hash', value: hashed })
          .onConflictDoNothing();

        const activeAdmin = existingUser
          ? (
              await db
                .update(users)
                .set({ passwordHash: hashed, updatedAt: new Date() })
                .where(eq(users.id, existingUser.id))
                .returning()
            )[0]
          : (
              await db
                .insert(users)
                .values({
                  uid: `admin-${crypto.randomUUID()}`,
                  email,
                  passwordHash: hashed,
                  firstName: 'Platform',
                  lastName: 'Administrator',
                  phone: '',
                  role: 'ADMIN',
                  isActive: true,
                  isVerified: true,
                  isDemo: false,
                })
                .returning()
            )[0];

        await logAudit({
          actorUserId: activeAdmin.id,
          actorEmail: activeAdmin.email,
          action: 'ADMIN_INITIAL_SETUP',
          targetType: 'USER',
          targetId: activeAdmin.id,
          details: 'Initial administrator credentials provisioned on first run.',
        });

        const token = signSessionToken(activeAdmin.id, 'ADMIN');
        res.json({ token, user: sanitizeUser(activeAdmin) });
        return;
      }

      // Standard Admin-only login
      const password = String(body.password ?? '');
      if (!email || !password) {
        res.status(400).json({ error: 'Administrator email and password are required.' });
        return;
      }

      const existingRows = await db.select().from(users).where(eq(users.email, email)).limit(1);
      let adminUser = existingRows[0] ?? null;

      // Enforce strictly one ADMIN account: once an admin exists, never create a duplicate row
      if (!adminUser && adminRows.length > 0) {
        res.status(401).json({
          error: 'Only one administrator account is allowed. Sign in with your registered administrator email address.',
        });
        return;
      }

      if (adminUser && adminUser.role !== 'ADMIN') {
        res.status(403).json({ error: 'This email is registered to a non-administrator account.' });
        return;
      }

      let verified = false;
      if (adminUser && adminUser.passwordHash && verifyPassword(password, adminUser.passwordHash)) {
        verified = true;
      } else if (envPasscode && timingSafeEqualString(password, envPasscode)) {
        verified = true;
      } else if (
        settingRows[0] &&
        verifyPassword(password, settingRows[0].value) &&
        (adminUser !== null || email === INITIAL_ADMIN_EMAIL)
      ) {
        verified = true;
      }

      if (!verified) {
        res.status(401).json({ error: 'Invalid administrator credentials.' });
        return;
      }

      if (!adminUser) {
        const [created] = await db
          .insert(users)
          .values({
            uid: `admin-${crypto.randomUUID()}`,
            email,
            passwordHash: hashPassword(password),
            firstName: 'Platform',
            lastName: 'Administrator',
            phone: '',
            role: 'ADMIN',
            isActive: true,
            isVerified: true,
            isDemo: false,
          })
          .returning();
        adminUser = created;
      }

      if (!adminUser.isActive) {
        res.status(403).json({ error: 'Administrator account is deactivated.' });
        return;
      }

      await logAudit({
        actorUserId: adminUser.id,
        actorEmail: adminUser.email,
        action: 'ADMIN_LOGIN',
        targetType: 'USER',
        targetId: adminUser.id,
        details: 'Administrator signed in via custom admin login.',
      });

      const token = signSessionToken(adminUser.id, 'ADMIN');
      res.json({ token, user: sanitizeUser(adminUser) });
    } catch (error) {
      console.error('Admin credential login error:', error);
      res.status(500).json({ error: 'Unable to authenticate administrator.' });
    }
  });

  app.post('/api/auth/admin-login', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const fb = req.firebaseUser;
      if (!fb) {
        res.status(400).json({ error: 'Use /api/auth/admin-credentials-login for email/password login.' });
        return;
      }
      const emailLower = (fb.email || '').toLowerCase();
      const body = req.body as { passcode?: string; setupPasscode?: string };

      let matchedUser = req.dbUser ?? null;
      if (!matchedUser && emailLower && fb.email_verified) {
        const byEmail = await db.select().from(users).where(eq(users.email, emailLower)).limit(1);
        matchedUser = byEmail[0] ?? null;
      }

      if (matchedUser && matchedUser.role === 'ADMIN') {
        if (!matchedUser.isActive) {
          res.status(403).json({ error: 'Admin account is deactivated.' });
          return;
        }
        if (matchedUser.uid !== fb.uid && matchedUser.uid.startsWith('admin-')) {
          const [linked] = await db
            .update(users)
            .set({ uid: fb.uid, updatedAt: new Date() })
            .where(eq(users.id, matchedUser.id))
            .returning();
          if (linked) matchedUser = linked;
        }
        await logAudit({
          actorUserId: matchedUser.id,
          actorEmail: matchedUser.email,
          action: 'ADMIN_LOGIN',
          targetType: 'USER',
          targetId: matchedUser.id,
          details: 'Administrator authenticated into custom admin panel.',
        });
        res.json({ user: sanitizeUser(matchedUser) });
        return;
      }

      // Check initial admin email OR environment passcode OR claimed first-run passcode
      const envPasscode = process.env.ADMIN_PASSCODE?.trim();
      const [storedSetting, existingAdmins] = await Promise.all([
        db
          .select()
          .from(platformSettings)
          .where(eq(platformSettings.key, 'admin_passcode_hash'))
          .limit(1),
        db.select().from(users).where(eq(users.role, 'ADMIN')).limit(1),
      ]);

      let authorized = false;

      if (emailLower === INITIAL_ADMIN_EMAIL) {
        authorized = true;
      } else if (envPasscode) {
        if (body.passcode && timingSafeEqualString(body.passcode.trim(), envPasscode)) {
          authorized = true;
        }
      } else if (storedSetting[0]) {
        if (body.passcode && verifyPassword(body.passcode.trim(), storedSetting[0].value)) {
          authorized = true;
        }
      } else if (body.setupPasscode && body.setupPasscode.trim().length >= 8) {
        if (existingAdmins.length === 0) {
          const hashed = hashPassword(body.setupPasscode.trim());
          await db
            .insert(platformSettings)
            .values({ key: 'admin_passcode_hash', value: hashed })
            .onConflictDoNothing();
          authorized = true;
        }
      }

      if (!authorized) {
        res.status(403).json({
          error: 'Unauthorized for Administrator access. Provide valid admin credentials.',
        });
        return;
      }

      let adminUser = matchedUser;
      if (!adminUser) {
        if (existingAdmins.length > 0) {
          res.status(403).json({
            error: 'Only one administrator account is allowed. Sign in with your existing administrator email address.',
          });
          return;
        }
        const displayName = (fb.name || 'Platform Admin').split(' ');
        const [created] = await db
          .insert(users)
          .values({
            uid: fb.uid,
            email: emailLower || `${fb.uid}@admin.donorhub`,
            firstName: displayName[0] || 'Platform',
            lastName: displayName.slice(1).join(' ') || 'Admin',
            phone: '',
            role: 'ADMIN',
            isActive: true,
            isVerified: true,
            isDemo: false,
          })
          .returning();
        adminUser = created;
      } else if (adminUser.role !== 'ADMIN') {
        if (existingAdmins.length > 0) {
          res.status(403).json({
            error: 'Only one administrator account is allowed on the platform.',
          });
          return;
        }
        const [updated] = await db
          .update(users)
          .set({ role: 'ADMIN', isVerified: true, updatedAt: new Date() })
          .where(eq(users.id, adminUser.id))
          .returning();
        adminUser = updated;
      }

      await logAudit({
        actorUserId: adminUser.id,
        actorEmail: adminUser.email,
        action: 'ADMIN_LOGIN',
        targetType: 'USER',
        targetId: adminUser.id,
        details: 'Administrator accessed custom admin dashboard.',
      });

      res.json({ user: sanitizeUser(adminUser) });
    } catch (error) {
      console.error('Admin login error:', error);
      res.status(500).json({ error: 'Unable to verify administrator credentials.' });
    }
  });

  // ---------------------------------------------------------------------------
  // PUBLIC & DISCOVERY ROUTES
  // ---------------------------------------------------------------------------

  app.get('/api/public/overview', async (_req: Request, res: Response) => {
    try {
      const [allDonors, allBanks, allReqs, allInv] = await Promise.all([
        db.select().from(donorProfiles),
        db.select().from(bloodBanks),
        db.select().from(bloodRequests),
        db.select().from(bloodInventory),
      ]);

      const today = getTodayIso();
      const activeUnits = allInv
        .filter((i) => i.expiryDate >= today && i.units > 0)
        .reduce((sum, i) => sum + i.units, 0);

      res.json({
        totalDonors: allDonors.length,
        availableDonors: allDonors.filter((d) => d.availability).length,
        verifiedBanks: allBanks.filter((b) => b.verificationStatus === 'VERIFIED').length,
        totalBanks: allBanks.length,
        activeRequests: allReqs.filter((r) =>
          ['PENDING', 'SEARCHING', 'DONOR_CONTACTED', 'PARTIALLY_FULFILLED'].includes(r.status),
        ).length,
        fulfilledRequests: allReqs.filter((r) => r.status === 'FULFILLED').length,
        reportedUnitsAvailable: activeUnits,
        bloodGroups: BLOOD_GROUPS,
      });
    } catch (error) {
      console.error('Overview error:', error);
      res.status(500).json({ error: 'Failed to load network metrics.' });
    }
  });

  app.get('/api/donors/search', optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      const bloodGroup = String(req.query.bloodGroup ?? '').trim();
      if (!isValidBloodGroup(bloodGroup)) {
        res.status(400).json({ error: 'Please select a valid blood group (e.g. O+, A-, AB+).' });
        return;
      }

      const coords = validateCoordinates(req.query.lat, req.query.lng);
      if (!coords) {
        res.status(400).json({ error: 'Confirmed search coordinates (lat, lng) are required.' });
        return;
      }

      const isAuthorizedRequester = Boolean(
        req.dbUser &&
          req.dbUser.isActive &&
          (req.dbUser.role === 'REQUESTER' ||
            req.dbUser.role === 'DONOR' ||
            req.dbUser.role === 'BLOOD_BANK' ||
            req.dbUser.role === 'ADMIN'),
      );

      const donors = await findNearestEligibleDonors({
        bloodGroup,
        latitude: coords.lat,
        longitude: coords.lng,
        isAuthorizedRequester,
        excludeUserId: req.dbUser?.id,
      });

      res.json({
        bloodGroup,
        searchLocation: coords,
        maxResults: 10,
        count: donors.length,
        authorizedForContact: isAuthorizedRequester,
        donors,
      });
    } catch (error) {
      console.error('Donor search error:', error);
      res.status(500).json({ error: 'Failed to search nearby eligible donors.' });
    }
  });

  app.get('/api/bloodbanks/nearby', optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      const coords = validateCoordinates(req.query.lat, req.query.lng);
      const filterBloodGroup = String(req.query.bloodGroup ?? '').trim();
      const today = getTodayIso();

      const banks = await db.select().from(bloodBanks);
      const inventoryRows = await db.select().from(bloodInventory);

      const invByBank = new Map<number, typeof inventoryRows>();
      for (const row of inventoryRows) {
        // Exclude expired stock and zero-unit rows from available inventory
        if (row.expiryDate < today || row.units <= 0) {
          continue;
        }
        if (filterBloodGroup && isValidBloodGroup(filterBloodGroup) && row.bloodGroup !== filterBloodGroup) {
          continue;
        }
        const list = invByBank.get(row.bloodBankId) ?? [];
        list.push(row);
        invByBank.set(row.bloodBankId, list);
      }

      const enriched = banks
        .map((bank) => {
          const distanceKm = coords ? haversineKm(coords.lat, coords.lng, bank.latitude, bank.longitude) : null;
          const items = invByBank.get(bank.id) ?? [];
          const latestUpdate = items.reduce<Date | null>((latest, item) => {
            if (!latest || item.updatedAt > latest) return item.updatedAt;
            return latest;
          }, null);

          return {
            id: bank.id,
            name: bank.name,
            registrationNumber: bank.registrationNumber,
            approximateAddress: `${bank.locality}, ${bank.city}, ${bank.district}`,
            fullAddress: bank.address,
            phone: bank.phone,
            operatingHours: bank.operatingHours,
            verificationStatus: bank.verificationStatus,
            isVerified: bank.verificationStatus === 'VERIFIED',
            latitude: bank.latitude,
            longitude: bank.longitude,
            distanceKm,
            isDemo: bank.isDemo,
            reportedInventory: items.map((i) => ({
              id: i.id,
              bloodGroup: i.bloodGroup,
              component: i.component,
              units: i.units,
              expiryDate: i.expiryDate,
              status: computeInventoryStatus(i.units, i.expiryDate),
              updatedAt: i.updatedAt,
            })),
            inventoryUpdatedAt: latestUpdate,
            totalReportedUnits: items.reduce((s, i) => s + i.units, 0),
          };
        })
        .filter((b) => {
          if (filterBloodGroup && isValidBloodGroup(filterBloodGroup)) {
            return b.reportedInventory.length > 0;
          }
          return true;
        });

      if (coords) {
        enriched.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
      } else {
        enriched.sort((a, b) => Number(b.isVerified) - Number(a.isVerified));
      }

      res.json({
        disclaimer:
          'Reported inventory is provided by registered blood banks and is not guaranteed real-time availability. Contact the blood bank directly to confirm stock before travel.',
        count: enriched.length,
        bloodBanks: enriched,
      });
    } catch (error) {
      console.error('Nearby blood banks error:', error);
      res.status(500).json({ error: 'Failed to retrieve nearby blood banks.' });
    }
  });

  // ---------------------------------------------------------------------------
  // SHARED PROFILE LOCATION UPDATE
  // ---------------------------------------------------------------------------

  app.put('/api/locations/me', requireAuth, requireRegisteredUser, async (req: AuthRequest, res: Response) => {
    try {
      const user = req.dbUser!;
      const locValidation = validateLocationPayload(req.body as Record<string, unknown>);
      if (!locValidation.valid) {
        res.status(400).json({ error: locValidation.error });
        return;
      }
      const loc = locValidation.data;
      const now = new Date();

      if (user.role === 'DONOR') {
        const [updated] = await db
          .update(donorProfiles)
          .set({ ...loc, locationUpdatedAt: now })
          .where(eq(donorProfiles.userId, user.id))
          .returning();
        res.json({ profile: updated });
        return;
      }
      if (user.role === 'REQUESTER') {
        const [updated] = await db
          .update(requesterProfiles)
          .set({ ...loc, locationUpdatedAt: now })
          .where(eq(requesterProfiles.userId, user.id))
          .returning();
        res.json({ profile: updated });
        return;
      }
      if (user.role === 'BLOOD_BANK') {
        const [updated] = await db
          .update(bloodBanks)
          .set({ ...loc, locationUpdatedAt: now })
          .where(eq(bloodBanks.userId, user.id))
          .returning();
        res.json({ profile: updated });
        return;
      }

      res.status(400).json({ error: 'Location profile does not apply to Admin accounts.' });
    } catch (error) {
      console.error('Location update error:', error);
      res.status(500).json({ error: 'Failed to update confirmed location.' });
    }
  });

  // ---------------------------------------------------------------------------
  // NOTIFICATIONS ROUTES
  // ---------------------------------------------------------------------------

  app.get('/api/notifications', requireAuth, requireRegisteredUser, async (req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(notifications)
        .where(eq(notifications.userId, req.dbUser!.id))
        .orderBy(desc(notifications.createdAt))
        .limit(60);
      res.json({ notifications: rows });
    } catch (error) {
      console.error('Notifications fetch error:', error);
      res.status(500).json({ error: 'Failed to load notifications.' });
    }
  });

  app.patch('/api/notifications/:id/read', requireAuth, requireRegisteredUser, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid notification id.' });
        return;
      }
      const [updated] = await db
        .update(notifications)
        .set({ isRead: true })
        .where(and(eq(notifications.id, id), eq(notifications.userId, req.dbUser!.id)))
        .returning();
      res.json({ notification: updated ?? null });
    } catch (error) {
      console.error('Notification mark read error:', error);
      res.status(500).json({ error: 'Failed to update notification.' });
    }
  });

  app.post('/api/notifications/read-all', requireAuth, requireRegisteredUser, async (req: AuthRequest, res: Response) => {
    try {
      await db
        .update(notifications)
        .set({ isRead: true })
        .where(eq(notifications.userId, req.dbUser!.id));
      res.json({ ok: true });
    } catch (error) {
      console.error('Read all notifications error:', error);
      res.status(500).json({ error: 'Failed to mark notifications read.' });
    }
  });

  // ---------------------------------------------------------------------------
  // DONOR PORTAL ROUTES
  // ---------------------------------------------------------------------------

  app.get(
    '/api/donor/dashboard',
    requireAuth,
    requireRole('DONOR'),
    async (req: AuthRequest, res: Response) => {
      try {
        res.setHeader('Cache-Control', 'no-store');
        const user = req.dbUser!;
        const [profileRows, historyRows, myResponses, activeRequests, myCreatedRequestRows, allResponses, allUsers, allDonorProfiles, notifRows] =
          await Promise.all([
            db.select().from(donorProfiles).where(eq(donorProfiles.userId, user.id)).limit(1),
            db
              .select()
              .from(donationHistory)
              .where(eq(donationHistory.donorUserId, user.id))
              .orderBy(desc(donationHistory.createdAt)),
            db
              .select()
              .from(donorResponses)
              .where(eq(donorResponses.donorUserId, user.id))
              .orderBy(desc(donorResponses.respondedAt)),
            db
              .select()
              .from(bloodRequests)
              .orderBy(desc(bloodRequests.createdAt)),
            db
              .select()
              .from(bloodRequests)
              .where(eq(bloodRequests.requesterUserId, user.id))
              .orderBy(desc(bloodRequests.createdAt)),
            db.select().from(donorResponses).orderBy(desc(donorResponses.respondedAt)),
            db.select().from(users),
            db.select().from(donorProfiles),
            db
              .select()
              .from(notifications)
              .where(eq(notifications.userId, user.id))
              .orderBy(desc(notifications.createdAt))
              .limit(25),
          ]);

        const profile = profileRows[0];
        if (!profile) {
          res.status(404).json({ error: 'Donor profile not found.' });
          return;
        }

        const responseByReqId = new Map(myResponses.map((r) => [r.requestId, r]));
        const requestById = new Map(activeRequests.map((r) => [r.id, r]));
        const userMap = new Map(allUsers.map((u) => [u.id, u]));
        const donorProfileMap = new Map(allDonorProfiles.map((p) => [p.userId, p]));

        const matchingRequests = activeRequests
          .filter(
            (r) =>
              r.requesterUserId !== user.id &&
              !['FULFILLED', 'CANCELLED', 'EXPIRED'].includes(r.status) &&
              (r.bloodGroup === profile.bloodGroup || responseByReqId.has(r.id)),
          )
          .map((r) => {
            const reqUser = userMap.get(r.requesterUserId);
            return {
              id: r.id,
              bloodGroup: r.bloodGroup,
              component: r.component,
              requiredUnits: r.requiredUnits,
              hospitalOrLocationName: r.hospitalOrLocationName,
              district: r.district,
              city: r.city,
              requiredDatetime: r.requiredDatetime,
              urgency: r.urgency,
              notes: r.notes,
              status: r.status,
              isDemo: r.isDemo,
              requesterName: reqUser ? `${reqUser.firstName} ${reqUser.lastName}`.trim() : 'Requester',
              distanceKm: haversineKm(profile.latitude, profile.longitude, r.latitude, r.longitude),
              myResponse: responseByReqId.get(r.id) ?? null,
            };
          })
          .sort((a, b) => {
            const aDirectPending = a.myResponse?.status === 'PENDING' ? 0 : 1;
            const bDirectPending = b.myResponse?.status === 'PENDING' ? 0 : 1;
            if (aDirectPending !== bDirectPending) return aDirectPending - bDirectPending;
            return a.distanceKm - b.distanceKm;
          });

        const requestHistory = myResponses
          .map((resp) => {
            const r = requestById.get(resp.requestId);
            if (!r) return null;
            const reqUser = userMap.get(r.requesterUserId);
            return {
              responseId: resp.id,
              requestId: r.id,
              bloodGroup: r.bloodGroup,
              component: r.component,
              requiredUnits: r.requiredUnits,
              hospitalOrLocationName: r.hospitalOrLocationName,
              district: r.district,
              city: r.city,
              urgency: r.urgency,
              requestStatus: r.status,
              responseStatus: resp.status,
              requesterName: reqUser ? `${reqUser.firstName} ${reqUser.lastName}`.trim() : 'Requester',
              message: resp.message,
              respondedAt: resp.respondedAt,
              createdAt: r.createdAt,
            };
          })
          .filter((item): item is NonNullable<typeof item> => item !== null);

        const myCreatedRequests = myCreatedRequestRows.map((r) => {
          const resps = allResponses
            .filter((resp) => resp.requestId === r.id)
            .map((resp) => {
              const dUser = userMap.get(resp.donorUserId);
              const dProf = donorProfileMap.get(resp.donorUserId);
              const canSharePhone = Boolean(dProf?.contactConsent && dUser?.phone);
              return {
                id: resp.id,
                donorUserId: resp.donorUserId,
                donorName: dUser ? `${dUser.firstName} ${dUser.lastName}`.trim() : 'Donor',
                locality: dProf?.locality || '',
                bloodGroup: dProf?.bloodGroup || r.bloodGroup,
                status: resp.status,
                message: resp.message,
                respondedAt: resp.respondedAt,
                canCall: canSharePhone,
                phone: canSharePhone ? sanitizePhoneForTel(dUser!.phone) : null,
              };
            });

          return {
            ...r,
            responses: resps,
          };
        });

        res.json({
          user: sanitizeUser(user),
          profile,
          matchingRequests,
          myCreatedRequests,
          myResponses,
          requestHistory,
          donationHistory: historyRows,
          notifications: notifRows,
        });
      } catch (error) {
        console.error('Donor dashboard error:', error);
        res.status(500).json({ error: 'Failed to load donor dashboard.' });
      }
    },
  );

  app.put(
    '/api/donor/profile',
    requireAuth,
    requireRole('DONOR'),
    async (req: AuthRequest, res: Response) => {
      try {
        const user = req.dbUser!;
        const body = req.body as Record<string, unknown>;

        const updatesUser: Partial<typeof users.$inferInsert> = { updatedAt: new Date() };
        if (typeof body.firstName === 'string' && body.firstName.trim()) {
          updatesUser.firstName = body.firstName.trim().slice(0, 80);
        }
        if (typeof body.lastName === 'string' && body.lastName.trim()) {
          updatesUser.lastName = body.lastName.trim().slice(0, 80);
        }
        if (typeof body.phone === 'string') {
          const valid = sanitizePhoneForTel(body.phone);
          if (!valid) {
            res.status(400).json({ error: 'Please provide a valid phone number.' });
            return;
          }
          updatesUser.phone = valid;
        }
        if (body.avatarUrl !== undefined) {
          const sanitizedAvatar = sanitizeAvatarUrl(body.avatarUrl);
          if (sanitizedAvatar === null) {
            res.status(400).json({ error: 'Profile picture must be a valid PNG, JPG, WEBP, or GIF image under 200 KB.' });
            return;
          }
          updatesUser.avatarUrl = sanitizedAvatar;
        }

        const updatesProfile: Partial<typeof donorProfiles.$inferInsert> = {};
        if (typeof body.bloodGroup === 'string') {
          if (!isValidBloodGroup(body.bloodGroup)) {
            res.status(400).json({ error: 'Invalid blood group.' });
            return;
          }
          updatesProfile.bloodGroup = body.bloodGroup;
        }
        if (typeof body.availability === 'boolean') {
          updatesProfile.availability = body.availability;
        }
        if (typeof body.contactConsent === 'boolean') {
          updatesProfile.contactConsent = body.contactConsent;
        }
        if (typeof body.lastDonationDate === 'string') {
          updatesProfile.lastDonationDate = body.lastDonationDate.slice(0, 20);
        }
        if (typeof body.dateOfBirth === 'string') {
          updatesProfile.dateOfBirth = body.dateOfBirth.slice(0, 20);
        }
        if (typeof body.gender === 'string') {
          updatesProfile.gender = body.gender.slice(0, 30);
        }

        const [updatedUser] = await db
          .update(users)
          .set(updatesUser)
          .where(eq(users.id, user.id))
          .returning();

        const [updatedProfile] =
          Object.keys(updatesProfile).length > 0
            ? await db
                .update(donorProfiles)
                .set(updatesProfile)
                .where(eq(donorProfiles.userId, user.id))
                .returning()
            : await db.select().from(donorProfiles).where(eq(donorProfiles.userId, user.id)).limit(1);

        res.json({ user: sanitizeUser(updatedUser), profile: updatedProfile });
      } catch (error) {
        console.error('Donor profile update error:', error);
        res.status(500).json({ error: 'Failed to update donor profile.' });
      }
    },
  );

  app.post(
    '/api/donor/requests/:requestId/respond',
    requireAuth,
    requireRole('DONOR'),
    async (req: AuthRequest, res: Response) => {
      try {
        const user = req.dbUser!;
        const requestId = Number(req.params.requestId);
        if (!Number.isInteger(requestId)) {
          res.status(400).json({ error: 'Invalid request ID.' });
          return;
        }

        const status = String((req.body as { status?: string }).status ?? '').toUpperCase();
        const message = String((req.body as { message?: string }).message ?? '').trim().slice(0, 300);

        if (!['ACCEPTED', 'DECLINED', 'WITHDRAWN'].includes(status)) {
          res.status(400).json({ error: 'Response status must be ACCEPTED, DECLINED, or WITHDRAWN.' });
          return;
        }

        const reqRows = await db.select().from(bloodRequests).where(eq(bloodRequests.id, requestId)).limit(1);
        const bloodReq = reqRows[0];
        if (!bloodReq) {
          res.status(404).json({ error: 'Blood request not found.' });
          return;
        }

        if (bloodReq.requesterUserId === user.id) {
          res.status(400).json({ error: 'You cannot respond to your own blood request.' });
          return;
        }

        if (['FULFILLED', 'CANCELLED', 'EXPIRED'].includes(bloodReq.status)) {
          res.status(400).json({ error: 'This blood request is no longer active.' });
          return;
        }

        const existing = await db
          .select()
          .from(donorResponses)
          .where(and(eq(donorResponses.requestId, requestId), eq(donorResponses.donorUserId, user.id)))
          .limit(1);

        if (existing[0]) {
          if (status === 'WITHDRAWN' && existing[0].status === 'ACCEPTED') {
            const [withdrawn] = await db
              .update(donorResponses)
              .set({ status: 'WITHDRAWN', message, respondedAt: new Date() })
              .where(eq(donorResponses.id, existing[0].id))
              .returning();

            await db.insert(notifications).values({
              userId: bloodReq.requesterUserId,
              title: 'Donor Withdrew Response',
              message: `${user.firstName} withdrew their response for ${bloodReq.bloodGroup} at ${bloodReq.hospitalOrLocationName}.`,
              notificationType: 'DONOR_RESPONSE',
              relatedObject: `request:${requestId}`,
            });

            res.json({ response: withdrawn });
            return;
          }
          if (existing[0].status === 'PENDING' && (status === 'ACCEPTED' || status === 'DECLINED')) {
            const [updatedResp] = await db
              .update(donorResponses)
              .set({ status, message: message || existing[0].message, respondedAt: new Date() })
              .where(eq(donorResponses.id, existing[0].id))
              .returning();

            if (status === 'ACCEPTED' && ['PENDING', 'SEARCHING'].includes(bloodReq.status)) {
              await db
                .update(bloodRequests)
                .set({ status: 'DONOR_CONTACTED', updatedAt: new Date() })
                .where(eq(bloodRequests.id, requestId));
              await db.insert(requestStatusHistory).values({
                requestId,
                fromStatus: bloodReq.status,
                toStatus: 'DONOR_CONTACTED',
                changedByUserId: user.id,
                note: 'Donor accepted direct request; awaiting donation completion confirmation.',
              });
            }

            await db.insert(notifications).values({
              userId: bloodReq.requesterUserId,
              title: status === 'ACCEPTED' ? 'Donor Accepted Request' : 'Donor Response Update',
              message:
                status === 'ACCEPTED'
                  ? `${user.firstName} ${user.lastName} accepted your ${bloodReq.bloodGroup} request for ${bloodReq.hospitalOrLocationName}.`
                  : `A donor declined the ${bloodReq.bloodGroup} request without penalty.`,
              notificationType: 'DONOR_RESPONSE',
              relatedObject: `request:${requestId}`,
            });

            res.json({ response: updatedResp });
            return;
          }
          res.status(409).json({
            error: `You have already responded (${existing[0].status}) to this request.`,
          });
          return;
        }

        if (status === 'WITHDRAWN') {
          res.status(400).json({ error: 'Cannot withdraw before accepting a request.' });
          return;
        }

        const [created] = await db
          .insert(donorResponses)
          .values({
            requestId,
            donorUserId: user.id,
            status,
            message,
          })
          .returning();

        if (status === 'ACCEPTED' && ['PENDING', 'SEARCHING'].includes(bloodReq.status)) {
          await db
            .update(bloodRequests)
            .set({ status: 'DONOR_CONTACTED', updatedAt: new Date() })
            .where(eq(bloodRequests.id, requestId));
          await db.insert(requestStatusHistory).values({
            requestId,
            fromStatus: bloodReq.status,
            toStatus: 'DONOR_CONTACTED',
            changedByUserId: user.id,
            note: 'Donor accepted request; awaiting donation completion confirmation.',
          });
        }

        await db.insert(notifications).values({
          userId: bloodReq.requesterUserId,
          title: status === 'ACCEPTED' ? 'Donor Accepted Request' : 'Donor Response Update',
          message:
            status === 'ACCEPTED'
              ? `${user.firstName} ${user.lastName} accepted your ${bloodReq.bloodGroup} request for ${bloodReq.hospitalOrLocationName}.`
              : `A donor declined the ${bloodReq.bloodGroup} request without penalty.`,
          notificationType: 'DONOR_RESPONSE',
          relatedObject: `request:${requestId}`,
        });

        res.status(201).json({ response: created });
      } catch (error) {
        console.error('Donor respond error:', error);
        res.status(500).json({ error: 'Failed to submit donor response.' });
      }
    },
  );

  app.post(
    '/api/donor/history',
    requireAuth,
    requireRole('DONOR'),
    async (req: AuthRequest, res: Response) => {
      try {
        const user = req.dbUser!;
        const body = req.body as { donationDate?: string; location?: string; notes?: string };
        const donationDate = String(body.donationDate ?? '').trim();
        const location = String(body.location ?? '').trim();
        const notes = String(body.notes ?? '').trim().slice(0, 400);

        if (!donationDate || !location) {
          res.status(400).json({ error: 'Donation date and location are required.' });
          return;
        }

        const [entry] = await db
          .insert(donationHistory)
          .values({
            donorUserId: user.id,
            donationDate: donationDate.slice(0, 20),
            location: location.slice(0, 160),
            verificationStatus: 'SELF_REPORTED',
            notes,
          })
          .returning();

        await db
          .update(donorProfiles)
          .set({ lastDonationDate: donationDate.slice(0, 20) })
          .where(eq(donorProfiles.userId, user.id));

        res.status(201).json({ entry });
      } catch (error) {
        console.error('Donor history add error:', error);
        res.status(500).json({ error: 'Failed to record self-reported donation.' });
      }
    },
  );

  // ---------------------------------------------------------------------------
  // REQUESTER PORTAL ROUTES
  // ---------------------------------------------------------------------------

  app.get(
    '/api/requester/dashboard',
    requireAuth,
    requireRole('REQUESTER', 'ADMIN'),
    async (req: AuthRequest, res: Response) => {
      try {
        res.setHeader('Cache-Control', 'no-store');
        const user = req.dbUser!;
        const [profileRows, myRequests, allResponses, allUsers, allDonorProfiles, notifRows] =
          await Promise.all([
            db.select().from(requesterProfiles).where(eq(requesterProfiles.userId, user.id)).limit(1),
            db
              .select()
              .from(bloodRequests)
              .where(eq(bloodRequests.requesterUserId, user.id))
              .orderBy(desc(bloodRequests.createdAt)),
            db.select().from(donorResponses).orderBy(desc(donorResponses.respondedAt)),
            db.select().from(users),
            db.select().from(donorProfiles),
            db
              .select()
              .from(notifications)
              .where(eq(notifications.userId, user.id))
              .orderBy(desc(notifications.createdAt))
              .limit(25),
          ]);

        const userMap = new Map(allUsers.map((u) => [u.id, u]));
        const donorProfileMap = new Map(allDonorProfiles.map((p) => [p.userId, p]));

        const requestsWithResponses = myRequests.map((r) => {
          const resps = allResponses
            .filter((resp) => resp.requestId === r.id)
            .map((resp) => {
              const dUser = userMap.get(resp.donorUserId);
              const dProf = donorProfileMap.get(resp.donorUserId);
              const canSharePhone = Boolean(dProf?.contactConsent && dUser?.phone);
              return {
                id: resp.id,
                donorUserId: resp.donorUserId,
                donorName: dUser ? `${dUser.firstName} ${dUser.lastName}`.trim() : 'Donor',
                locality: dProf?.locality || '',
                bloodGroup: dProf?.bloodGroup || r.bloodGroup,
                status: resp.status,
                message: resp.message,
                respondedAt: resp.respondedAt,
                canCall: canSharePhone,
                phone: canSharePhone ? sanitizePhoneForTel(dUser!.phone) : null,
              };
            });

          return {
            ...r,
            responses: resps,
          };
        });

        res.json({
          user: sanitizeUser(user),
          profile: profileRows[0] ?? null,
          requests: requestsWithResponses,
          notifications: notifRows,
        });
      } catch (error) {
        console.error('Requester dashboard error:', error);
        res.status(500).json({ error: 'Failed to load requester dashboard.' });
      }
    },
  );

  app.put(
    '/api/requester/profile',
    requireAuth,
    requireRole('REQUESTER', 'ADMIN'),
    async (req: AuthRequest, res: Response) => {
      try {
        const user = req.dbUser!;
        const body = req.body as {
          firstName?: string;
          lastName?: string;
          phone?: string;
          organizationName?: string;
          avatarUrl?: string;
        };

        let nextAvatarUrl: string | undefined;
        if (body.avatarUrl !== undefined) {
          const sanitizedAvatar = sanitizeAvatarUrl(body.avatarUrl);
          if (sanitizedAvatar === null) {
            res.status(400).json({ error: 'Profile picture must be a valid PNG, JPG, WEBP, or GIF image under 200 KB.' });
            return;
          }
          nextAvatarUrl = sanitizedAvatar;
        }

        const [updatedUser] = await db
          .update(users)
          .set({
            ...(body.firstName?.trim() ? { firstName: body.firstName.trim().slice(0, 80) } : {}),
            ...(body.lastName?.trim() ? { lastName: body.lastName.trim().slice(0, 80) } : {}),
            ...(body.phone !== undefined ? { phone: body.phone.trim().slice(0, 24) } : {}),
            ...(nextAvatarUrl !== undefined ? { avatarUrl: nextAvatarUrl } : {}),
            updatedAt: new Date(),
          })
          .where(eq(users.id, user.id))
          .returning();

        const [updatedProfile] =
          body.organizationName !== undefined
            ? await db
                .update(requesterProfiles)
                .set({ organizationName: body.organizationName.trim().slice(0, 140) })
                .where(eq(requesterProfiles.userId, user.id))
                .returning()
            : await db
                .select()
                .from(requesterProfiles)
                .where(eq(requesterProfiles.userId, user.id))
                .limit(1);

        res.json({ user: sanitizeUser(updatedUser), profile: updatedProfile ?? null });
      } catch (error) {
        console.error('Requester profile update error:', error);
        res.status(500).json({ error: 'Failed to update requester profile.' });
      }
    },
  );

  app.post(
    '/api/requester/requests',
    requireAuth,
    requireRole('DONOR', 'REQUESTER', 'BLOOD_BANK', 'ADMIN'),
    async (req: AuthRequest, res: Response) => {
      try {
        const user = req.dbUser!;
        const body = req.body as Record<string, unknown>;

        const bloodGroup = String(body.bloodGroup ?? '').trim();
        if (!isValidBloodGroup(bloodGroup)) {
          res.status(400).json({ error: 'Valid blood group is required.' });
          return;
        }

        const coords = validateCoordinates(body.latitude, body.longitude);
        if (!coords) {
          res.status(400).json({ error: 'Confirmed hospital or emergency coordinates are required.' });
          return;
        }

        const requiredUnits = Number(body.requiredUnits ?? 1);
        if (!Number.isInteger(requiredUnits) || requiredUnits < 1 || requiredUnits > 20) {
          res.status(400).json({ error: 'Required units must be between 1 and 20.' });
          return;
        }

        const component = String(body.component ?? 'Whole Blood').trim();
        const hospitalOrLocationName = String(body.hospitalOrLocationName ?? '').trim();
        const address = String(body.address ?? '').trim();
        const district = String(body.district ?? '').trim();
        const city = String(body.city ?? '').trim();
        const requiredDatetime = String(body.requiredDatetime ?? '').trim();
        const urgency = String(body.urgency ?? 'HIGH').toUpperCase();
        const contactNumber = String(body.contactNumber ?? '').trim();
        const patientName = String(body.patientName ?? '').trim();
        const notes = String(body.notes ?? '').trim();

        if (!hospitalOrLocationName || !address || !requiredDatetime || !sanitizePhoneForTel(contactNumber)) {
          res.status(400).json({
            error: 'Hospital/location name, address, required date/time, and valid contact phone are required.',
          });
          return;
        }

        if (!(URGENCY_LEVELS as readonly string[]).includes(urgency)) {
          res.status(400).json({ error: 'Invalid urgency level.' });
          return;
        }

        const created = await db.transaction(async (tx) => {
          const [reqRow] = await tx
            .insert(bloodRequests)
            .values({
              requesterUserId: user.id,
              bloodGroup,
              component: (BLOOD_COMPONENTS as readonly string[]).includes(component)
                ? component
                : 'Whole Blood',
              requiredUnits,
              patientName: patientName.slice(0, 120),
              hospitalOrLocationName: hospitalOrLocationName.slice(0, 160),
              address: address.slice(0, 300),
              district: district.slice(0, 100),
              city: city.slice(0, 100),
              latitude: coords.lat,
              longitude: coords.lng,
              requiredDatetime: requiredDatetime.slice(0, 40),
              urgency,
              contactNumber: contactNumber.slice(0, 24),
              notes: notes.slice(0, 500),
              status: 'SEARCHING',
              isDemo: false,
            })
            .returning();

          await tx.insert(requestStatusHistory).values({
            requestId: reqRow.id,
            fromStatus: 'PENDING',
            toStatus: 'SEARCHING',
            changedByUserId: user.id,
            note: 'Emergency blood request published to matching network.',
          });

          return reqRow;
        });

        // Notify nearest 10 matching eligible donors
        const matchingDonors = await findNearestEligibleDonors({
          bloodGroup,
          latitude: coords.lat,
          longitude: coords.lng,
          isAuthorizedRequester: true,
          excludeUserId: user.id,
        });

        if (matchingDonors.length > 0) {
          await db.insert(notifications).values(
            matchingDonors.map((d) => ({
              userId: d.donorUserId,
              title: `${urgency} ${bloodGroup} Request Nearby (${d.distanceKm} km)`,
              message: `${hospitalOrLocationName} requires ${requiredUnits} unit(s) of ${bloodGroup} (${component}). Open your Donor Requests to accept or decline.`,
              notificationType: 'NEW_REQUEST',
              relatedObject: `request:${created.id}`,
            })),
          );
        }

        res.status(201).json({
          request: created,
          notifiedDonorsCount: matchingDonors.length,
        });
      } catch (error) {
        console.error('Create request error:', error);
        res.status(500).json({ error: 'Failed to create emergency blood request.' });
      }
    },
  );

  app.post(
    '/api/requester/requests/ping-donor',
    requireAuth,
    requireRole('DONOR', 'REQUESTER', 'BLOOD_BANK', 'ADMIN'),
    async (req: AuthRequest, res: Response) => {
      try {
        const user = req.dbUser!;
        const body = req.body as {
          donorUserId?: number;
          bloodGroup?: string;
          message?: string;
          component?: string;
          requiredUnits?: number;
          urgency?: string;
          hospitalOrLocationName?: string;
          address?: string;
          district?: string;
          city?: string;
          locality?: string;
          latitude?: number;
          longitude?: number;
        };
        const donorUserId = Number(body.donorUserId);
        if (!Number.isInteger(donorUserId) || donorUserId <= 0) {
          res.status(400).json({ error: 'Valid donorUserId is required.' });
          return;
        }
        if (donorUserId === user.id) {
          res.status(400).json({ error: 'You cannot send a request notification to yourself.' });
          return;
        }

        const donorRows = await db
          .select({ user: users, profile: donorProfiles })
          .from(users)
          .innerJoin(donorProfiles, eq(donorProfiles.userId, users.id))
          .where(eq(users.id, donorUserId))
          .limit(1);

        const targetDonor = donorRows[0];
        if (!targetDonor || !targetDonor.profile.availability) {
          res.status(404).json({ error: 'Available donor not found.' });
          return;
        }

        // Check if this requester already has an active pending direct request with this donor
        const existingPendingRows = await db
          .select({ request: bloodRequests, response: donorResponses })
          .from(donorResponses)
          .innerJoin(bloodRequests, eq(donorResponses.requestId, bloodRequests.id))
          .where(
            and(
              eq(donorResponses.donorUserId, donorUserId),
              eq(donorResponses.status, 'PENDING'),
              eq(bloodRequests.requesterUserId, user.id),
              inArray(bloodRequests.status, ['PENDING', 'SEARCHING', 'DONOR_CONTACTED', 'PARTIALLY_FULFILLED']),
            ),
          )
          .limit(1);

        if (existingPendingRows[0]) {
          res.json({
            ok: true,
            alreadyRequested: true,
            request: existingPendingRows[0].request,
            message: `You already have an active request (#${existingPendingRows[0].request.id}) awaiting this donor's response.`,
          });
          return;
        }

        const customMsg = String(body.message ?? '').trim().slice(0, 300);
        const component = (BLOOD_COMPONENTS as readonly string[]).includes(String(body.component ?? ''))
          ? String(body.component)
          : 'Whole Blood';
        const urgency = (URGENCY_LEVELS as readonly string[]).includes(String(body.urgency ?? '').toUpperCase())
          ? String(body.urgency).toUpperCase()
          : 'HIGH';
        const rawUnits = Number(body.requiredUnits ?? 1);
        const requiredUnits = Number.isInteger(rawUnits) && rawUnits >= 1 && rawUnits <= 20 ? rawUnits : 1;

        const reqRoleProfile = await getRoleProfile(user);
        const bodyCoords = validateCoordinates(body.latitude, body.longitude);
        const fallbackLat =
          reqRoleProfile && 'latitude' in reqRoleProfile && typeof reqRoleProfile.latitude === 'number'
            ? reqRoleProfile.latitude
            : targetDonor.profile.latitude;
        const fallbackLng =
          reqRoleProfile && 'longitude' in reqRoleProfile && typeof reqRoleProfile.longitude === 'number'
            ? reqRoleProfile.longitude
            : targetDonor.profile.longitude;

        const lat = bodyCoords ? bodyCoords.lat : fallbackLat;
        const lng = bodyCoords ? bodyCoords.lng : fallbackLng;
        const locality = String(body.locality ?? '').trim().slice(0, 100);
        const city = String(body.city ?? (reqRoleProfile && 'city' in reqRoleProfile ? reqRoleProfile.city : targetDonor.profile.city) ?? '').trim().slice(0, 100);
        const district = String(body.district ?? (reqRoleProfile && 'district' in reqRoleProfile ? reqRoleProfile.district : targetDonor.profile.district) ?? '').trim().slice(0, 100);
        const address = String(body.address ?? (reqRoleProfile && 'address' in reqRoleProfile ? reqRoleProfile.address : `${locality || city}`) ?? '').trim().slice(0, 300) || `${city || district || 'Location specified'}`;
        const locationLabel =
          String(body.hospitalOrLocationName ?? '').trim().slice(0, 160) ||
          (locality || city ? `Direct Inquiry near ${locality || city}` : `Direct Inquiry (${targetDonor.profile.bloodGroup})`);
        const requesterName = `${user.firstName} ${user.lastName}`.trim() || user.email;
        const requiredDatetime = new Date(Date.now() + 24 * 3600000).toISOString().slice(0, 16);
        const noteText =
          customMsg ||
          `${requesterName} requested ${targetDonor.profile.bloodGroup} blood donation assistance via Find Blood.`;

        const createdRequest = await db.transaction(async (tx) => {
          const [reqRow] = await tx
            .insert(bloodRequests)
            .values({
              requesterUserId: user.id,
              bloodGroup: targetDonor.profile.bloodGroup,
              component,
              requiredUnits,
              patientName: '',
              hospitalOrLocationName: locationLabel,
              address,
              district,
              city,
              latitude: lat,
              longitude: lng,
              requiredDatetime,
              urgency,
              contactNumber: user.phone || '',
              notes: noteText,
              status: 'DONOR_CONTACTED',
              isDemo: false,
            })
            .returning();

          await tx.insert(requestStatusHistory).values({
            requestId: reqRow.id,
            fromStatus: 'PENDING',
            toStatus: 'DONOR_CONTACTED',
            changedByUserId: user.id,
            note: `Direct request sent to donor ${targetDonor.user.firstName} via Find Blood.`,
          });

          await tx.insert(donorResponses).values({
            requestId: reqRow.id,
            donorUserId,
            status: 'PENDING',
            message: noteText,
          });

          await tx.insert(notifications).values({
            userId: donorUserId,
            title: `Direct Blood Request (${targetDonor.profile.bloodGroup})`,
            message: `${noteText} Open your Donor Blood Requests to accept or decline.`,
            notificationType: 'NEW_REQUEST',
            relatedObject: `request:${reqRow.id}`,
          });

          return reqRow;
        });

        res.status(201).json({
          ok: true,
          request: createdRequest,
          message: `Request #${createdRequest.id} sent to donor and added to your requests.`,
        });
      } catch (error) {
        console.error('Ping donor error:', error);
        res.status(500).json({ error: 'Failed to send request to donor.' });
      }
    },
  );

  app.patch(
    '/api/requester/requests/:id/status',
    requireAuth,
    requireRole('DONOR', 'REQUESTER', 'BLOOD_BANK', 'ADMIN'),
    async (req: AuthRequest, res: Response) => {
      try {
        const user = req.dbUser!;
        const id = Number(req.params.id);
        const newStatus = String((req.body as { status?: string }).status ?? '').toUpperCase();
        const note = String((req.body as { note?: string }).note ?? '').trim().slice(0, 250);

        if (!(REQUEST_STATUSES as readonly string[]).includes(newStatus)) {
          res.status(400).json({ error: 'Invalid request status.' });
          return;
        }

        const rows = await db.select().from(bloodRequests).where(eq(bloodRequests.id, id)).limit(1);
        const existing = rows[0];
        if (!existing) {
          res.status(404).json({ error: 'Request not found.' });
          return;
        }

        if (user.role !== 'ADMIN' && existing.requesterUserId !== user.id) {
          res.status(403).json({ error: 'You do not own this blood request.' });
          return;
        }

        const [updated] = await db
          .update(bloodRequests)
          .set({ status: newStatus, updatedAt: new Date() })
          .where(eq(bloodRequests.id, id))
          .returning();

        await db.insert(requestStatusHistory).values({
          requestId: id,
          fromStatus: existing.status,
          toStatus: newStatus,
          changedByUserId: user.id,
          note: note || `Status updated to ${newStatus}`,
        });

        res.json({ request: updated });
      } catch (error) {
        console.error('Update request status error:', error);
        res.status(500).json({ error: 'Failed to update request status.' });
      }
    },
  );

  app.post(
    '/api/requester/responses/:responseId/confirm-donation',
    requireAuth,
    requireRole('DONOR', 'REQUESTER', 'BLOOD_BANK', 'ADMIN'),
    async (req: AuthRequest, res: Response) => {
      try {
        const user = req.dbUser!;
        const responseId = Number(req.params.responseId);
        const respRows = await db
          .select()
          .from(donorResponses)
          .where(eq(donorResponses.id, responseId))
          .limit(1);
        const resp = respRows[0];
        if (!resp) {
          res.status(404).json({ error: 'Donor response not found.' });
          return;
        }

        const reqRows = await db
          .select()
          .from(bloodRequests)
          .where(eq(bloodRequests.id, resp.requestId))
          .limit(1);
        const bloodReq = reqRows[0];
        if (!bloodReq) {
          res.status(404).json({ error: 'Associated request not found.' });
          return;
        }

        if (user.role !== 'ADMIN' && bloodReq.requesterUserId !== user.id) {
          res.status(403).json({ error: 'Forbidden: Only the request owner can confirm donation.' });
          return;
        }

        if (resp.status !== 'ACCEPTED') {
          res.status(400).json({ error: 'Only ACCEPTED responses can be confirmed as completed.' });
          return;
        }

        const today = getTodayIso();
        await db.transaction(async (tx) => {
          await tx
            .update(donorResponses)
            .set({ status: 'COMPLETED' })
            .where(eq(donorResponses.id, resp.id));

          await tx.insert(donationHistory).values({
            donorUserId: resp.donorUserId,
            requestId: bloodReq.id,
            donationDate: today,
            location: bloodReq.hospitalOrLocationName,
            verificationStatus: 'VERIFIED',
            notes: `Verified completion for request #${bloodReq.id}`,
          });

          await tx
            .update(donorProfiles)
            .set({ lastDonationDate: today })
            .where(eq(donorProfiles.userId, resp.donorUserId));

          await tx
            .update(bloodRequests)
            .set({ status: 'FULFILLED', updatedAt: new Date() })
            .where(eq(bloodRequests.id, bloodReq.id));

          await tx.insert(requestStatusHistory).values({
            requestId: bloodReq.id,
            fromStatus: bloodReq.status,
            toStatus: 'FULFILLED',
            changedByUserId: user.id,
            note: 'Actual blood donation verified and completed.',
          });

          await tx.insert(notifications).values({
            userId: resp.donorUserId,
            title: 'Donation Verified',
            message: `Your blood donation at ${bloodReq.hospitalOrLocationName} has been verified and added to your donation history.`,
            notificationType: 'REQUEST_STATUS',
            relatedObject: `request:${bloodReq.id}`,
          });
        });

        res.json({ ok: true });
      } catch (error) {
        console.error('Confirm donation error:', error);
        res.status(500).json({ error: 'Failed to confirm donation completion.' });
      }
    },
  );

  // ---------------------------------------------------------------------------
  // BLOOD BANK PORTAL ROUTES
  // ---------------------------------------------------------------------------

  app.get(
    '/api/bloodbank/dashboard',
    requireAuth,
    requireRole('BLOOD_BANK'),
    async (req: AuthRequest, res: Response) => {
      try {
        const user = req.dbUser!;
        const bankRows = await db.select().from(bloodBanks).where(eq(bloodBanks.userId, user.id)).limit(1);
        const bank = bankRows[0];
        if (!bank) {
          res.status(404).json({ error: 'Blood bank profile not found.' });
          return;
        }

        const today = getTodayIso();
        const [invRows, histRows, verifRows, reqRows, notifRows] = await Promise.all([
          db
            .select()
            .from(bloodInventory)
            .where(eq(bloodInventory.bloodBankId, bank.id))
            .orderBy(desc(bloodInventory.updatedAt)),
          db
            .select()
            .from(inventoryHistory)
            .where(eq(inventoryHistory.bloodBankId, bank.id))
            .orderBy(desc(inventoryHistory.createdAt))
            .limit(40),
          db
            .select()
            .from(verifications)
            .where(eq(verifications.bloodBankId, bank.id))
            .orderBy(desc(verifications.createdAt)),
          db
            .select()
            .from(bloodRequests)
            .where(ne(bloodRequests.status, 'CANCELLED'))
            .orderBy(desc(bloodRequests.createdAt)),
          db
            .select()
            .from(notifications)
            .where(eq(notifications.userId, user.id))
            .orderBy(desc(notifications.createdAt))
            .limit(25),
        ]);

        const inventory = invRows.map((i) => ({
          ...i,
          status: computeInventoryStatus(i.units, i.expiryDate),
          isExpired: i.expiryDate < today,
        }));

        const nearbyRequests = reqRows
          .filter((r) => !['FULFILLED', 'CANCELLED', 'EXPIRED'].includes(r.status))
          .map((r) => ({
            ...r,
            distanceKm: haversineKm(bank.latitude, bank.longitude, r.latitude, r.longitude),
          }))
          .sort((a, b) => a.distanceKm - b.distanceKm)
          .slice(0, 12);

        res.json({
          user: sanitizeUser(user),
          bank,
          inventory,
          inventoryHistory: histRows,
          verifications: verifRows,
          incomingRequests: nearbyRequests,
          notifications: notifRows,
        });
      } catch (error) {
        console.error('Blood bank dashboard error:', error);
        res.status(500).json({ error: 'Failed to load blood bank dashboard.' });
      }
    },
  );

  app.put(
    '/api/bloodbank/profile',
    requireAuth,
    requireRole('BLOOD_BANK'),
    async (req: AuthRequest, res: Response) => {
      try {
        const user = req.dbUser!;
        const body = req.body as {
          name?: string;
          phone?: string;
          operatingHours?: string;
          avatarUrl?: string;
        };

        const bankRows = await db.select().from(bloodBanks).where(eq(bloodBanks.userId, user.id)).limit(1);
        if (!bankRows[0]) {
          res.status(404).json({ error: 'Blood bank profile not found.' });
          return;
        }

        let updatedUser = user;
        if (body.avatarUrl !== undefined) {
          const sanitizedAvatar = sanitizeAvatarUrl(body.avatarUrl);
          if (sanitizedAvatar === null) {
            res.status(400).json({ error: 'Profile picture must be a valid PNG, JPG, WEBP, or GIF image under 200 KB.' });
            return;
          }
          const [u] = await db
            .update(users)
            .set({ avatarUrl: sanitizedAvatar, updatedAt: new Date() })
            .where(eq(users.id, user.id))
            .returning();
          if (u) updatedUser = u;
        }

        const [updated] = await db
          .update(bloodBanks)
          .set({
            ...(body.name?.trim() ? { name: body.name.trim().slice(0, 150) } : {}),
            ...(body.phone?.trim() ? { phone: body.phone.trim().slice(0, 24) } : {}),
            ...(body.operatingHours?.trim()
              ? { operatingHours: body.operatingHours.trim().slice(0, 120) }
              : {}),
          })
          .where(eq(bloodBanks.id, bankRows[0].id))
          .returning();

        res.json({ user: sanitizeUser(updatedUser), bank: updated });
      } catch (error) {
        console.error('Update bank profile error:', error);
        res.status(500).json({ error: 'Failed to update blood bank profile.' });
      }
    },
  );

  app.post(
    '/api/bloodbank/verification',
    requireAuth,
    requireRole('BLOOD_BANK'),
    async (req: AuthRequest, res: Response) => {
      try {
        const user = req.dbUser!;
        const body = req.body as { documentType?: string; documentRef?: string; documentNotes?: string };
        const bankRows = await db.select().from(bloodBanks).where(eq(bloodBanks.userId, user.id)).limit(1);
        const bank = bankRows[0];
        if (!bank) {
          res.status(404).json({ error: 'Blood bank not found.' });
          return;
        }

        if (!body.documentType?.trim() || !body.documentRef?.trim()) {
          res.status(400).json({ error: 'Document type and license reference number are required.' });
          return;
        }

        const [doc] = await db
          .insert(verifications)
          .values({
            userId: user.id,
            bloodBankId: bank.id,
            documentType: body.documentType.trim().slice(0, 100),
            documentRef: body.documentRef.trim().slice(0, 120),
            documentNotes: (body.documentNotes ?? '').trim().slice(0, 400),
            status: 'PENDING',
          })
          .returning();

        res.status(201).json({ verification: doc });
      } catch (error) {
        console.error('Verification submit error:', error);
        res.status(500).json({ error: 'Failed to submit verification document.' });
      }
    },
  );

  app.post(
    '/api/bloodbank/inventory',
    requireAuth,
    requireRole('BLOOD_BANK'),
    async (req: AuthRequest, res: Response) => {
      try {
        const user = req.dbUser!;
        const bankRows = await db.select().from(bloodBanks).where(eq(bloodBanks.userId, user.id)).limit(1);
        const bank = bankRows[0];
        if (!bank) {
          res.status(404).json({ error: 'Blood bank not found.' });
          return;
        }

        const body = req.body as Record<string, unknown>;
        const bloodGroup = String(body.bloodGroup ?? '').trim();
        const component = String(body.component ?? 'Whole Blood').trim();
        const units = Number(body.units);
        const collectionDate = String(body.collectionDate ?? '').trim();
        const expiryDate = String(body.expiryDate ?? '').trim();

        if (!isValidBloodGroup(bloodGroup)) {
          res.status(400).json({ error: 'Invalid blood group.' });
          return;
        }
        if (!Number.isInteger(units) || units < 0 || units > 5000) {
          res.status(400).json({ error: 'Units must be a non-negative integer.' });
          return;
        }
        if (!collectionDate || !expiryDate) {
          res.status(400).json({ error: 'Collection date and expiry date are required.' });
          return;
        }

        const status = computeInventoryStatus(units, expiryDate);

        const item = await db.transaction(async (tx) => {
          const [inserted] = await tx
            .insert(bloodInventory)
            .values({
              bloodBankId: bank.id,
              bloodGroup,
              component: (BLOOD_COMPONENTS as readonly string[]).includes(component)
                ? component
                : 'Whole Blood',
              units,
              collectionDate: collectionDate.slice(0, 20),
              expiryDate: expiryDate.slice(0, 20),
              status,
            })
            .returning();

          await tx.insert(inventoryHistory).values({
            inventoryId: inserted.id,
            bloodBankId: bank.id,
            bloodGroup: inserted.bloodGroup,
            component: inserted.component,
            deltaUnits: units,
            resultingUnits: units,
            reason: 'New stock batch added',
            performedByUserId: user.id,
          });

          return inserted;
        });

        res.status(201).json({ item });
      } catch (error) {
        console.error('Add inventory error:', error);
        res.status(500).json({ error: 'Failed to add inventory batch.' });
      }
    },
  );

  app.patch(
    '/api/bloodbank/inventory/:id',
    requireAuth,
    requireRole('BLOOD_BANK'),
    async (req: AuthRequest, res: Response) => {
      try {
        const user = req.dbUser!;
        const id = Number(req.params.id);
        const body = req.body as { delta?: number; units?: number; reason?: string };

        const bankRows = await db.select().from(bloodBanks).where(eq(bloodBanks.userId, user.id)).limit(1);
        const bank = bankRows[0];
        if (!bank) {
          res.status(404).json({ error: 'Blood bank not found.' });
          return;
        }

        const result = await db.transaction(async (tx) => {
          const rows = await tx
            .select()
            .from(bloodInventory)
            .where(and(eq(bloodInventory.id, id), eq(bloodInventory.bloodBankId, bank.id)))
            .limit(1);

          const existing = rows[0];
          if (!existing) {
            return { error: 'Inventory batch not found.', status: 404 as const };
          }

          let nextUnits = existing.units;
          if (typeof body.delta === 'number' && Number.isInteger(body.delta)) {
            nextUnits = existing.units + body.delta;
          } else if (typeof body.units === 'number' && Number.isInteger(body.units)) {
            nextUnits = body.units;
          } else {
            return { error: 'Provide an integer delta or units value.', status: 400 as const };
          }

          if (nextUnits < 0) {
            return { error: 'Inventory units cannot become negative.', status: 400 as const };
          }

          const deltaUnits = nextUnits - existing.units;
          const nextStatus = computeInventoryStatus(nextUnits, existing.expiryDate);

          const [updated] = await tx
            .update(bloodInventory)
            .set({
              units: nextUnits,
              status: nextStatus,
              updatedAt: new Date(),
            })
            .where(eq(bloodInventory.id, existing.id))
            .returning();

          await tx.insert(inventoryHistory).values({
            inventoryId: existing.id,
            bloodBankId: bank.id,
            bloodGroup: existing.bloodGroup,
            component: existing.component,
            deltaUnits,
            resultingUnits: nextUnits,
            reason: (body.reason ?? '').trim().slice(0, 200) || 'Manual stock adjustment',
            performedByUserId: user.id,
          });

          return { item: updated, status: 200 as const };
        });

        if ('error' in result) {
          res.status(result.status).json({ error: result.error });
          return;
        }

        res.json({ item: result.item });
      } catch (error) {
        console.error('Update inventory error:', error);
        res.status(500).json({ error: 'Failed to update inventory batch.' });
      }
    },
  );

  // ---------------------------------------------------------------------------
  // CUSTOM ADMIN PANEL ROUTES (STRICTLY BACKEND-RESTRICTED TO ADMIN)
  // ---------------------------------------------------------------------------

  app.get(
    '/api/admin/overview',
    requireAuth,
    requireRole('ADMIN'),
    async (_req: AuthRequest, res: Response) => {
      try {
        const [allUsers, allDonors, allRequesters, allBanks, allVerifs, allReqs, allInv] =
          await Promise.all([
            db.select().from(users),
            db.select().from(donorProfiles),
            db.select().from(requesterProfiles),
            db.select().from(bloodBanks),
            db.select().from(verifications),
            db.select().from(bloodRequests),
            db.select().from(bloodInventory),
          ]);

        const today = getTodayIso();

        const bloodGroupDemand: Record<string, number> = {};
        for (const bg of BLOOD_GROUPS) bloodGroupDemand[bg] = 0;
        const regionalDemand: Record<string, number> = {};

        for (const reqRow of allReqs) {
          bloodGroupDemand[reqRow.bloodGroup] =
            (bloodGroupDemand[reqRow.bloodGroup] ?? 0) + reqRow.requiredUnits;
          const region = reqRow.district || reqRow.city || 'Unspecified';
          regionalDemand[region] = (regionalDemand[region] ?? 0) + reqRow.requiredUnits;
        }

        const bloodGroupSupply: Record<string, number> = {};
        for (const bg of BLOOD_GROUPS) bloodGroupSupply[bg] = 0;
        for (const inv of allInv) {
          if (inv.expiryDate >= today && inv.units > 0) {
            bloodGroupSupply[inv.bloodGroup] = (bloodGroupSupply[inv.bloodGroup] ?? 0) + inv.units;
          }
        }

        res.json({
          stats: {
            totalUsers: allUsers.length,
            totalDonors: allDonors.length,
            availableDonors: allDonors.filter((d) => d.availability).length,
            totalRequesters: allRequesters.length,
            totalBloodBanks: allBanks.length,
            verifiedBloodBanks: allBanks.filter((b) => b.verificationStatus === 'VERIFIED').length,
            pendingVerifications: allVerifs.filter((v) => v.status === 'PENDING').length,
            totalRequests: allReqs.length,
            pendingRequests: allReqs.filter((r) =>
              ['PENDING', 'SEARCHING', 'DONOR_CONTACTED', 'PARTIALLY_FULFILLED'].includes(r.status),
            ).length,
            fulfilledRequests: allReqs.filter((r) => r.status === 'FULFILLED').length,
            cancelledRequests: allReqs.filter((r) => r.status === 'CANCELLED').length,
            activeInventoryUnits: Object.values(bloodGroupSupply).reduce((a, b) => a + b, 0),
            expiredInventoryBatches: allInv.filter((i) => i.expiryDate < today).length,
          },
          charts: {
            bloodGroupDemand,
            bloodGroupSupply,
            regionalDemand,
          },
        });
      } catch (error) {
        console.error('Admin overview error:', error);
        res.status(500).json({ error: 'Failed to load admin statistics.' });
      }
    },
  );

  app.put('/api/admin/profile', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res) => {
    try {
      const admin = req.dbUser!;
      const body = req.body as {
        firstName?: string;
        lastName?: string;
        phone?: string;
        avatarUrl?: string;
        currentPassword?: string;
        newPassword?: string;
      };

      const updates: Partial<typeof users.$inferInsert> = {
        updatedAt: new Date(),
      };

      if (typeof body.firstName === 'string') {
        const firstName = body.firstName.trim().slice(0, 80);
        if (!firstName) {
          res.status(400).json({ error: 'First name is required.' });
          return;
        }
        updates.firstName = firstName;
      }
      if (typeof body.lastName === 'string') {
        const lastName = body.lastName.trim().slice(0, 80);
        if (!lastName) {
          res.status(400).json({ error: 'Last name is required.' });
          return;
        }
        updates.lastName = lastName;
      }
      if (typeof body.phone === 'string') updates.phone = body.phone.trim().slice(0, 24);
      if (body.avatarUrl !== undefined) {
        const sanitizedAvatar = sanitizeAvatarUrl(body.avatarUrl);
        if (sanitizedAvatar === null) {
          res.status(400).json({ error: 'Profile picture must be a valid PNG, JPG, WEBP, or GIF image under 200 KB.' });
          return;
        }
        updates.avatarUrl = sanitizedAvatar;
      }

      if (body.newPassword) {
        const newPass = String(body.newPassword).trim();
        if (newPass.length < 8) {
          res.status(400).json({ error: 'New administrator password must be at least 8 characters long.' });
          return;
        }

        if (admin.passwordHash) {
          const current = String(body.currentPassword ?? '');
          if (!current || !verifyPassword(current, admin.passwordHash)) {
            res.status(400).json({ error: 'Current password is incorrect.' });
            return;
          }
        }

        const hashed = hashPassword(newPass);
        updates.passwordHash = hashed;

        await db
          .insert(platformSettings)
          .values({ key: 'admin_passcode_hash', value: hashed })
          .onConflictDoUpdate({
            target: platformSettings.key,
            set: { value: hashed, updatedAt: new Date() },
          });
      }

      const [updated] = await db
        .update(users)
        .set(updates)
        .where(eq(users.id, admin.id))
        .returning();

      await logAudit({
        actorUserId: admin.id,
        actorEmail: admin.email,
        action: 'UPDATE_ADMIN_PROFILE',
        targetType: 'USER',
        targetId: admin.id,
        details: `Administrator profile updated${body.newPassword ? ' with password change' : ''}.`,
      });

      res.json({
        user: sanitizeUser(updated),
        message: 'Administrator profile updated successfully.',
      });
    } catch (error) {
      console.error('Admin profile update error:', error);
      res.status(500).json({ error: 'Failed to update administrator profile.' });
    }
  });

  app.get('/api/admin/users', requireAuth, requireRole('ADMIN'), async (_req, res) => {
    try {
      const rows = await db.select().from(users).orderBy(desc(users.createdAt));
      res.json({ users: rows.map(sanitizeUser) });
    } catch (error) {
      console.error('Admin users error:', error);
      res.status(500).json({ error: 'Failed to load users.' });
    }
  });

  app.patch('/api/admin/users/:id', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res) => {
    try {
      const targetId = Number(req.params.id);
      const actor = req.dbUser!;
      const body = req.body as { isActive?: boolean; isVerified?: boolean; role?: string };

      if (targetId === actor.id && body.isActive === false) {
        res.status(400).json({ error: 'Administrators cannot deactivate their own account.' });
        return;
      }

      const existingTarget = await db.select().from(users).where(eq(users.id, targetId)).limit(1);
      if (!existingTarget[0]) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }

      if (body.role === 'ADMIN' && existingTarget[0].role !== 'ADMIN') {
        res.status(403).json({ error: 'Only one administrator account is permitted on the platform.' });
        return;
      }

      const updates: Partial<typeof users.$inferInsert> = { updatedAt: new Date() };
      if (typeof body.isActive === 'boolean') updates.isActive = body.isActive;
      if (typeof body.isVerified === 'boolean') updates.isVerified = body.isVerified;
      if (
        existingTarget[0].role !== 'ADMIN' &&
        body.role &&
        ['DONOR', 'REQUESTER', 'BLOOD_BANK'].includes(body.role)
      ) {
        updates.role = body.role;
      }

      const [updated] = await db.update(users).set(updates).where(eq(users.id, targetId)).returning();

      await logAudit({
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: 'ADMIN_UPDATE_USER',
        targetType: 'USER',
        targetId,
        details: `Updated user ${updated.email}: ${JSON.stringify(updates)}`,
      });

      res.json({ user: sanitizeUser(updated) });
    } catch (error) {
      console.error('Admin user update error:', error);
      res.status(500).json({ error: 'Failed to update user.' });
    }
  });

  app.delete('/api/admin/users/:id', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res) => {
    try {
      const targetId = Number(req.params.id);
      const actor = req.dbUser!;

      if (!Number.isInteger(targetId) || targetId <= 0) {
        res.status(400).json({ error: 'Invalid user ID.' });
        return;
      }

      if (targetId === actor.id) {
        res.status(400).json({ error: 'Administrators cannot delete their own currently signed-in account.' });
        return;
      }

      const [deleted] = await db.delete(users).where(eq(users.id, targetId)).returning();
      if (!deleted) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }

      await logAudit({
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: 'ADMIN_DELETE_USER',
        targetType: 'USER',
        targetId,
        details: `Deleted ${deleted.role} account (${deleted.email}).`,
      });

      res.json({ ok: true, deletedId: deleted.id, email: deleted.email });
    } catch (error) {
      console.error('Admin user delete error:', error);
      res.status(500).json({ error: 'Failed to delete user account.' });
    }
  });

  app.get('/api/admin/donors', requireAuth, requireRole('ADMIN'), async (_req, res) => {
    try {
      const rows = await db
        .select({ profile: donorProfiles, user: users })
        .from(donorProfiles)
        .innerJoin(users, eq(donorProfiles.userId, users.id))
        .orderBy(desc(users.createdAt));
      res.json({ donors: rows.map((r) => ({ profile: r.profile, user: sanitizeUser(r.user) })) });
    } catch (error) {
      console.error('Admin donors error:', error);
      res.status(500).json({ error: 'Failed to load donors.' });
    }
  });

  app.get('/api/admin/requesters', requireAuth, requireRole('ADMIN'), async (_req, res) => {
    try {
      const rows = await db
        .select({ profile: requesterProfiles, user: users })
        .from(requesterProfiles)
        .innerJoin(users, eq(requesterProfiles.userId, users.id))
        .orderBy(desc(users.createdAt));
      res.json({ requesters: rows.map((r) => ({ profile: r.profile, user: sanitizeUser(r.user) })) });
    } catch (error) {
      console.error('Admin requesters error:', error);
      res.status(500).json({ error: 'Failed to load requesters.' });
    }
  });

  app.get('/api/admin/bloodbanks', requireAuth, requireRole('ADMIN'), async (_req, res) => {
    try {
      const rows = await db
        .select({ bank: bloodBanks, user: users })
        .from(bloodBanks)
        .innerJoin(users, eq(bloodBanks.userId, users.id))
        .orderBy(desc(bloodBanks.locationUpdatedAt));
      res.json({ bloodBanks: rows.map((r) => ({ bank: r.bank, user: sanitizeUser(r.user) })) });
    } catch (error) {
      console.error('Admin blood banks error:', error);
      res.status(500).json({ error: 'Failed to load blood banks.' });
    }
  });

  app.get('/api/admin/verifications', requireAuth, requireRole('ADMIN'), async (_req, res) => {
    try {
      const rows = await db
        .select({
          verification: verifications,
          user: users,
          bloodBank: bloodBanks,
        })
        .from(verifications)
        .innerJoin(users, eq(verifications.userId, users.id))
        .leftJoin(bloodBanks, eq(verifications.bloodBankId, bloodBanks.id))
        .orderBy(desc(verifications.createdAt));
      res.json({
        verifications: rows.map((r) => ({
          verification: r.verification,
          user: sanitizeUser(r.user),
          bloodBank: r.bloodBank,
        })),
      });
    } catch (error) {
      console.error('Admin verifications error:', error);
      res.status(500).json({ error: 'Failed to load verifications.' });
    }
  });

  app.post(
    '/api/admin/verifications/:id/review',
    requireAuth,
    requireRole('ADMIN'),
    async (req: AuthRequest, res: Response) => {
      try {
        const actor = req.dbUser!;
        const id = Number(req.params.id);
        const body = req.body as { status?: string; remarks?: string };
        const decision = String(body.status ?? '').toUpperCase();
        const remarks = String(body.remarks ?? '').trim().slice(0, 400);

        if (!['APPROVED', 'REJECTED'].includes(decision)) {
          res.status(400).json({ error: 'Decision must be APPROVED or REJECTED.' });
          return;
        }

        const rows = await db.select().from(verifications).where(eq(verifications.id, id)).limit(1);
        const verif = rows[0];
        if (!verif) {
          res.status(404).json({ error: 'Verification request not found.' });
          return;
        }

        await db.transaction(async (tx) => {
          await tx
            .update(verifications)
            .set({
              status: decision,
              reviewedByUserId: actor.id,
              reviewedAt: new Date(),
              remarks,
            })
            .where(eq(verifications.id, id));

          if (verif.bloodBankId) {
            await tx
              .update(bloodBanks)
              .set({ verificationStatus: decision === 'APPROVED' ? 'VERIFIED' : 'REJECTED' })
              .where(eq(bloodBanks.id, verif.bloodBankId));
          }

          await tx
            .update(users)
            .set({ isVerified: decision === 'APPROVED', updatedAt: new Date() })
            .where(eq(users.id, verif.userId));

          await tx.insert(notifications).values({
            userId: verif.userId,
            title:
              decision === 'APPROVED'
                ? 'Blood Bank Verification Approved'
                : 'Verification Requires Attention',
            message:
              decision === 'APPROVED'
                ? 'Your blood bank is now marked Verified on DonorHub public and requester listings.'
                : `Your verification submission was declined. Remarks: ${remarks || 'Please resubmit valid license documents.'}`,
            notificationType: 'VERIFICATION',
            relatedObject: `verification:${id}`,
          });
        });

        await logAudit({
          actorUserId: actor.id,
          actorEmail: actor.email,
          action: `VERIFICATION_${decision}`,
          targetType: 'VERIFICATION',
          targetId: id,
          details: `Verification #${id} ${decision}. Remarks: ${remarks || 'None'}`,
        });

        res.json({ ok: true });
      } catch (error) {
        console.error('Verification review error:', error);
        res.status(500).json({ error: 'Failed to process verification review.' });
      }
    },
  );

  app.get('/api/admin/requests', requireAuth, requireRole('ADMIN'), async (_req, res) => {
    try {
      const rows = await db
        .select({ request: bloodRequests, requester: users })
        .from(bloodRequests)
        .innerJoin(users, eq(bloodRequests.requesterUserId, users.id))
        .orderBy(desc(bloodRequests.createdAt));
      res.json({ requests: rows.map((r) => ({ request: r.request, requester: sanitizeUser(r.requester) })) });
    } catch (error) {
      console.error('Admin requests error:', error);
      res.status(500).json({ error: 'Failed to load blood requests.' });
    }
  });

  app.get('/api/admin/inventory', requireAuth, requireRole('ADMIN'), async (_req, res) => {
    try {
      const today = getTodayIso();
      const rows = await db
        .select({ item: bloodInventory, bank: bloodBanks })
        .from(bloodInventory)
        .innerJoin(bloodBanks, eq(bloodInventory.bloodBankId, bloodBanks.id))
        .orderBy(desc(bloodInventory.updatedAt));

      res.json({
        inventory: rows.map((r) => ({
          ...r.item,
          status: computeInventoryStatus(r.item.units, r.item.expiryDate),
          isExpired: r.item.expiryDate < today,
          bankName: r.bank.name,
          bankVerified: r.bank.verificationStatus === 'VERIFIED',
          district: r.bank.district,
        })),
      });
    } catch (error) {
      console.error('Admin inventory error:', error);
      res.status(500).json({ error: 'Failed to monitor blood inventory.' });
    }
  });

  app.get('/api/admin/demand-forecast', requireAuth, requireRole('ADMIN'), async (_req, res) => {
    try {
      const forecast = await generateAndFetchDemandForecast(false);
      res.json({ forecast });
    } catch (error) {
      console.error('Demand forecast error:', error);
      res.status(500).json({ error: 'Failed to generate demand forecast.' });
    }
  });

  app.post(
    '/api/admin/demand-forecast/refresh',
    requireAuth,
    requireRole('ADMIN'),
    async (req: AuthRequest, res: Response) => {
      try {
        const forecast = await generateAndFetchDemandForecast(true);
        await logAudit({
          actorUserId: req.dbUser!.id,
          actorEmail: req.dbUser!.email,
          action: 'REFRESH_DEMAND_FORECAST',
          targetType: 'FORECAST',
          targetId: 'ols-seasonal-v1',
          details: 'Regenerated OLS + seasonal blood demand predictions and saved snapshot.',
        });
        res.json({ forecast });
      } catch (error) {
        console.error('Demand forecast refresh error:', error);
        res.status(500).json({ error: 'Failed to refresh demand forecast.' });
      }
    },
  );

  app.get('/api/admin/notifications', requireAuth, requireRole('ADMIN'), async (_req, res) => {
    try {
      const rows = await db
        .select({ notification: notifications, user: users })
        .from(notifications)
        .innerJoin(users, eq(notifications.userId, users.id))
        .orderBy(desc(notifications.createdAt))
        .limit(80);
      res.json({
        notifications: rows.map((r) => ({ notification: r.notification, user: sanitizeUser(r.user) })),
      });
    } catch (error) {
      console.error('Admin notifications error:', error);
      res.status(500).json({ error: 'Failed to load platform notifications.' });
    }
  });

  app.post(
    '/api/admin/notifications/broadcast',
    requireAuth,
    requireRole('ADMIN'),
    async (req: AuthRequest, res: Response) => {
      try {
        const body = req.body as { targetRole?: string; title?: string; message?: string };
        const title = String(body.title ?? '').trim().slice(0, 120);
        const message = String(body.message ?? '').trim().slice(0, 400);
        const targetRole = String(body.targetRole ?? 'ALL').toUpperCase();

        if (!title || !message) {
          res.status(400).json({ error: 'Title and message are required.' });
          return;
        }

        const allUsers = await db.select().from(users).where(eq(users.isActive, true));
        const targets =
          targetRole === 'ALL' ? allUsers : allUsers.filter((u) => u.role === targetRole);

        if (targets.length > 0) {
          await db.insert(notifications).values(
            targets.map((u) => ({
              userId: u.id,
              title,
              message,
              notificationType: 'ADMIN_BROADCAST',
              relatedObject: targetRole,
            })),
          );
        }

        await logAudit({
          actorUserId: req.dbUser!.id,
          actorEmail: req.dbUser!.email,
          action: 'ADMIN_BROADCAST_NOTIFICATION',
          targetType: 'NOTIFICATION',
          targetId: targetRole,
          details: `Sent "${title}" to ${targets.length} account(s) (${targetRole}).`,
        });

        res.status(201).json({ sentCount: targets.length });
      } catch (error) {
        console.error('Broadcast notification error:', error);
        res.status(500).json({ error: 'Failed to broadcast notification.' });
      }
    },
  );

  app.get('/api/admin/audit-logs', requireAuth, requireRole('ADMIN'), async (_req, res) => {
    try {
      const logs = await db
        .select()
        .from(auditLogs)
        .orderBy(desc(auditLogs.createdAt))
        .limit(120);
      res.json({ auditLogs: logs });
    } catch (error) {
      console.error('Audit logs error:', error);
      res.status(500).json({ error: 'Failed to load audit logs.' });
    }
  });

  app.get('/api/admin/settings', requireAuth, requireRole('ADMIN'), async (_req, res) => {
    try {
      const rows = await db
        .select()
        .from(platformSettings)
        .where(ne(platformSettings.key, 'admin_passcode_hash'));
      res.json({ settings: rows });
    } catch (error) {
      console.error('Admin settings error:', error);
      res.status(500).json({ error: 'Failed to load settings.' });
    }
  });

  app.put('/api/admin/settings', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
    try {
      const updates = (req.body as { settings?: Array<{ key: string; value: string }> }).settings ?? [];
      for (const item of updates) {
        if (!item.key || item.key === 'admin_passcode_hash') continue;
        await db
          .insert(platformSettings)
          .values({ key: item.key.slice(0, 80), value: String(item.value).slice(0, 200) })
          .onConflictDoUpdate({
            target: platformSettings.key,
            set: { value: String(item.value).slice(0, 200), updatedAt: new Date() },
          });
      }

      await logAudit({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        action: 'UPDATE_PLATFORM_SETTINGS',
        targetType: 'SETTINGS',
        targetId: 'global',
        details: `Updated ${updates.length} platform setting(s).`,
      });

      const rows = await db
        .select()
        .from(platformSettings)
        .where(ne(platformSettings.key, 'admin_passcode_hash'));
      res.json({ settings: rows });
    } catch (error) {
      console.error('Update settings error:', error);
      res.status(500).json({ error: 'Failed to save platform settings.' });
    }
  });

  // Health route (no eager DB queries on boot, only checks process health)
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // Unmatched /api routes should always return JSON 404 instead of falling through to SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // ---------------------------------------------------------------------------
  // VITE / STATIC SPA FALLBACK
  // ---------------------------------------------------------------------------

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  // Keep unused sql import suppressed if not used directly
  void sql;

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DonorHub server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start DonorHub server:', err);
  process.exit(1);
});
