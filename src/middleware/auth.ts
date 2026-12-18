import type { Request, Response, NextFunction } from 'express';
import { adminAuth, type VerifiedFirebaseToken } from '../lib/firebase-admin.ts';
import { verifySessionToken } from '../lib/authSession.ts';
import { getOrCreateUser, getUserByIdForAuth } from '../db/queries.ts';

export interface DbUser {
  id: number;
  uid: string;
  email: string;
  name: string;
  phone: string;
  role: string;
  wholesalerStatus: string;
  companyName: string;
  tradeLicense: string;
  address: string;
  discountPercent: number;
  hasPassword?: boolean;
}

export interface AuthRequest extends Request {
  user?: VerifiedFirebaseToken;
  dbUser?: DbUser;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing token' });
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return res.status(401).json({ error: 'Unauthorized: Missing token' });
  }

  if (token.startsWith('lm.')) {
    const session = verifySessionToken(token);
    if (!session) {
      return res.status(401).json({ error: 'Unauthorized: Invalid or expired session' });
    }
    try {
      const dbUser = await getUserByIdForAuth(session.id);
      if (!dbUser || dbUser.uid !== session.uid) {
        return res.status(401).json({ error: 'Unauthorized: Account not found' });
      }
      req.dbUser = dbUser;
      return next();
    } catch (error) {
      console.error('Session lookup failed:', error);
      return res.status(401).json({ error: 'Unauthorized: Session check failed' });
    }
  }

  let decodedToken: VerifiedFirebaseToken;
  try {
    decodedToken = await adminAuth.verifyIdToken(token);
  } catch (error) {
    console.error('Firebase token verification failed:', error);
    return res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }

  try {
    req.user = decodedToken;
    const dbUser = await getOrCreateUser(
      decodedToken.uid,
      decodedToken.email || '',
      decodedToken.name || decodedToken.email?.split('@')[0] || 'LM Customer',
      Boolean(decodedToken.email_verified)
    );
    req.dbUser = dbUser;
    next();
  } catch (error) {
    console.error('Database user sync failed:', error);
    return res.status(500).json({
      error: 'Database error: Please ensure database tables are initialized.',
    });
  }
};

export type DashboardRole = 'ADMIN' | 'STORE_MANAGER' | 'SALESMAN';

export function isDashboardRole(role?: string | null): role is DashboardRole {
  return role === 'ADMIN' || role === 'STORE_MANAGER' || role === 'SALESMAN';
}

export const requireDashboardAccess = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.dbUser || !isDashboardRole(req.dbUser.role)) {
    return res.status(403).json({ error: 'Forbidden: Staff or Admin access required' });
  }
  next();
};

export const requireManagerOrAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (
    !req.dbUser ||
    (req.dbUser.role !== 'ADMIN' && req.dbUser.role !== 'STORE_MANAGER')
  ) {
    return res.status(403).json({ error: 'Forbidden: Store Manager or Admin access required' });
  }
  next();
};

export const requireAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.dbUser || req.dbUser.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Forbidden: Admin access required' });
  }
  next();
};
