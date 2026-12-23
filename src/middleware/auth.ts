import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { verifySessionToken } from '../lib/session.ts';
import { db } from '../db/index.ts';
import { users, type UserRole } from '../db/schema.ts';

export type DbUser = typeof users.$inferSelect;

export interface AuthRequest extends Request {
  firebaseUser?: DecodedIdToken;
  dbUser?: DbUser | null;
}

async function resolveAuthFromToken(token: string): Promise<{
  firebaseUser?: DecodedIdToken;
  dbUser: DbUser | null;
  valid: boolean;
}> {
  if (token.startsWith('dh1.')) {
    const payload = verifySessionToken(token);
    if (!payload) {
      return { dbUser: null, valid: false };
    }
    const rows = await db.select().from(users).where(eq(users.id, payload.userId)).limit(1);
    const dbUser = rows[0] ?? null;
    if (!dbUser || !dbUser.isActive) {
      return { dbUser: null, valid: false };
    }
    return { dbUser, valid: true };
  }

  const decoded = await adminAuth.verifyIdToken(token);
  let rows = await db.select().from(users).where(eq(users.uid, decoded.uid)).limit(1);
  if (!rows[0] && decoded.email && decoded.email_verified) {
    rows = await db
      .select()
      .from(users)
      .where(eq(users.email, decoded.email.toLowerCase()))
      .limit(1);
  }
  return {
    firebaseUser: decoded,
    dbUser: rows[0] ?? null,
    valid: true,
  };
}

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next();
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    next();
    return;
  }

  try {
    const resolved = await resolveAuthFromToken(token);
    if (resolved.valid) {
      req.firebaseUser = resolved.firebaseUser;
      req.dbUser = resolved.dbUser;
    }
  } catch (error) {
    console.warn('Optional auth token could not be verified:', error);
  }
  next();
};

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing authentication token' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty token' });
    return;
  }

  try {
    const resolved = await resolveAuthFromToken(token);
    if (!resolved.valid) {
      res.status(401).json({ error: 'Unauthorized: Invalid or expired session' });
      return;
    }
    req.firebaseUser = resolved.firebaseUser;
    req.dbUser = resolved.dbUser;
    next();
  } catch (error) {
    console.error('Error verifying authentication token:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid or expired token' });
  }
};

export const requireRegisteredUser = (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): void => {
  if (!req.dbUser) {
    res.status(403).json({ error: 'Account profile setup is required before accessing this resource.' });
    return;
  }
  if (!req.dbUser.isActive) {
    res.status(403).json({ error: 'Account is currently deactivated. Contact platform administration.' });
    return;
  }
  next();
};

export const requireRole = (...allowedRoles: UserRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.dbUser) {
      res.status(403).json({ error: 'Forbidden: Registered profile required' });
      return;
    }
    if (!req.dbUser.isActive) {
      res.status(403).json({ error: 'Forbidden: Account is deactivated' });
      return;
    }
    if (!allowedRoles.includes(req.dbUser.role as UserRole)) {
      res.status(403).json({ error: `Forbidden: Requires role ${allowedRoles.join(' or ')}` });
      return;
    }
    next();
  };
};
