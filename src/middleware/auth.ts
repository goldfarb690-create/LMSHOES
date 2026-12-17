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

  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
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
    console.error('Auth verification failed:', error);
    return res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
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
