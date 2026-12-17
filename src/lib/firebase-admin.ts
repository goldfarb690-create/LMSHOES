import { createRemoteJWKSet, jwtVerify } from 'jose';
import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };

const FIREBASE_JWKS_URL = new URL(
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
);

let cachedJwks: ReturnType<typeof createRemoteJWKSet> | null = null;

function getFirebaseJwks() {
  if (!cachedJwks) {
    cachedJwks = createRemoteJWKSet(FIREBASE_JWKS_URL);
  }
  return cachedJwks;
}

export interface VerifiedFirebaseToken {
  uid: string;
  sub: string;
  email?: string;
  name?: string;
  email_verified?: boolean;
  auth_time?: number;
  firebase?: {
    sign_in_provider?: string;
    identities?: Record<string, unknown>;
  };
  [key: string]: unknown;
}

export async function verifyFirebaseIdToken(
  token: string
): Promise<VerifiedFirebaseToken> {
  const projectId = process.env.FIREBASE_PROJECT_ID?.trim() || firebaseConfig.projectId;
  const issuer = `https://securetoken.google.com/${projectId}`;

  const { payload } = await jwtVerify(token, getFirebaseJwks(), {
    issuer,
    audience: projectId,
  });

  if (
    typeof payload.sub !== 'string' ||
    payload.sub.length === 0 ||
    payload.sub.length > 128
  ) {
    throw new Error('Invalid Firebase token subject.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof payload.auth_time === 'number' && payload.auth_time > nowSec + 300) {
    throw new Error('Invalid Firebase token auth_time.');
  }

  return {
    ...(payload as Record<string, unknown>),
    uid: payload.sub,
    sub: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : undefined,
    name: typeof payload.name === 'string' ? payload.name : undefined,
    email_verified:
      typeof payload.email_verified === 'boolean' ? payload.email_verified : undefined,
    auth_time: typeof payload.auth_time === 'number' ? payload.auth_time : undefined,
    firebase:
      payload.firebase && typeof payload.firebase === 'object'
        ? (payload.firebase as VerifiedFirebaseToken['firebase'])
        : undefined,
  };
}

export const adminAuth = {
  verifyIdToken: verifyFirebaseIdToken,
};
