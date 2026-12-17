import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';
import { getOrCreateDbUser } from '../server/utils/userSync.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  dbUser?: {
    id: number;
    uid: string;
    email: string;
    fullName: string;
    role: string;
  };
}

function getErrorCode(error: unknown, depth = 0): string | undefined {
  if (depth > 3 || typeof error !== 'object' || error === null) return undefined;
  if ('code' in error && typeof error.code === 'string') return error.code;
  if ('cause' in error) {
    const causeCode = getErrorCode(error.cause, depth + 1);
    if (causeCode) return causeCode;
  }
  if ('errors' in error && Array.isArray(error.errors)) {
    for (const nestedError of error.errors) {
      const nestedCode = getErrorCode(nestedError, depth + 1);
      if (nestedCode) return nestedCode;
    }
  }
  return undefined;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.get('authorization') || '';
  const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!bearerMatch) {
    res.status(401).json({ error: 'Unauthorized: Missing or malformed bearer token' });
    return;
  }

  const token = bearerMatch[1].trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty token' });
    return;
  }

  let decoded: DecodedIdToken;
  try {
    decoded = await adminAuth.verifyIdToken(token);
  } catch (error) {
    const code = getErrorCode(error) || 'auth/unknown';
    console.error('Error verifying Firebase ID token:', { code, error });
    const message =
      code === 'auth/id-token-expired'
        ? 'Unauthorized: Firebase ID token expired'
        : 'Unauthorized: Invalid Firebase ID token';
    res.status(401).json({ error: message, code });
    return;
  }

  req.user = decoded;

  try {
    const existing = await db
      .select({
        id: users.id,
        uid: users.uid,
        email: users.email,
        fullName: users.fullName,
        role: users.role,
      })
      .from(users)
      .where(eq(users.uid, decoded.uid))
      .limit(1);

    if (existing.length > 0) {
      req.dbUser = existing[0];
    } else {
      const { user } = await getOrCreateDbUser({
        uid: decoded.uid,
        email: decoded.email || '',
        fullName: decoded.name,
        emailVerified: Boolean(decoded.email_verified),
      });
      req.dbUser = {
        id: user.id,
        uid: user.uid,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
      };
    }
  } catch (error) {
    const databaseCode = getErrorCode(error) || 'unknown';
    console.error('Failed to load user for authenticated request:', { databaseCode, error });
    res.status(503).json({
      error: 'Service unavailable: Could not load the authenticated user profile',
      code: `database/${databaseCode}`,
    });
    return;
  }

  next();
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  if (!req.dbUser || req.dbUser.role !== 'admin') {
    res.status(403).json({ error: 'Forbidden: Admin privileges required' });
    return;
  }
  next();
};
