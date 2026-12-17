import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  User as FirebaseUser,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import { apiFetch, getSessionToken, setSessionToken } from '../lib/api';
import type { DbUser } from '../types';

export interface RegisterEmailInput {
  name: string;
  email: string;
  phone: string;
  address: string;
  password: string;
  confirmPassword: string;
}

export interface CompleteGoogleSetupInput {
  name: string;
  phone: string;
  address: string;
  password: string;
  confirmPassword: string;
}

export interface ChangePasswordInput {
  currentPassword?: string;
  newPassword: string;
  confirmPassword: string;
}

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  profile: DbUser | null;
  loading: boolean;
  authError: string | null;
  needsGoogleSetup: boolean;
  signInWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<DbUser>;
  registerWithEmail: (input: RegisterEmailInput) => Promise<DbUser>;
  completeGoogleSetup: (input: CompleteGoogleSetupInput) => Promise<DbUser>;
  changePassword: (input: ChangePasswordInput) => Promise<DbUser>;
  reverifyWithGoogleAndChangePassword: (input: {
    newPassword: string;
    confirmPassword: string;
  }) => Promise<DbUser>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<DbUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [needsGoogleSetup, setNeedsGoogleSetup] = useState(false);

  const syncProfile = useCallback(async (user: FirebaseUser | null): Promise<DbUser | null> => {
    if (!user && !getSessionToken()) {
      setProfile(null);
      return null;
    }
    try {
      const me = await apiFetch<DbUser>('/api/auth/me');
      setProfile(me);
      setAuthError(null);
      return me;
    } catch (err: any) {
      console.error('Failed to sync profile:', err);
      setAuthError(err?.message || 'Unable to sync account');
      return null;
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user || getSessionToken()) {
        await syncProfile(user);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });
    return () => unsub();
  }, [syncProfile]);

  useEffect(() => {
    const refreshOnFocus = () => {
      if (document.visibilityState === 'visible' && (auth.currentUser || getSessionToken())) {
        syncProfile(auth.currentUser);
      }
    };
    window.addEventListener('focus', refreshOnFocus);
    document.addEventListener('visibilitychange', refreshOnFocus);
    return () => {
      window.removeEventListener('focus', refreshOnFocus);
      document.removeEventListener('visibilitychange', refreshOnFocus);
    };
  }, [syncProfile]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    setSessionToken(null);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      const me = await syncProfile(cred.user);
      if (me && !me.hasPassword) {
        setNeedsGoogleSetup(true);
      } else {
        setNeedsGoogleSetup(false);
      }
    } catch (err: any) {
      console.error('Google sign-in error:', err);
      setAuthError(err?.message || 'Sign-in cancelled or failed.');
    }
  }, [syncProfile]);

  const loginWithEmail = useCallback(async (email: string, password: string): Promise<DbUser> => {
    setAuthError(null);
    if (auth.currentUser) {
      await signOut(auth).catch(() => {});
    }
    const res = await apiFetch<{ token: string; user: DbUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setSessionToken(res.token);
    setFirebaseUser(null);
    setProfile(res.user);
    setNeedsGoogleSetup(false);
    return res.user;
  }, []);

  const registerWithEmail = useCallback(async (input: RegisterEmailInput): Promise<DbUser> => {
    setAuthError(null);
    if (auth.currentUser) {
      await signOut(auth).catch(() => {});
    }
    const res = await apiFetch<{ token: string; user: DbUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    setSessionToken(res.token);
    setFirebaseUser(null);
    setProfile(res.user);
    setNeedsGoogleSetup(false);
    return res.user;
  }, []);

  const completeGoogleSetup = useCallback(
    async (input: CompleteGoogleSetupInput): Promise<DbUser> => {
      const res = await apiFetch<{ user: DbUser; token?: string }>(
        '/api/auth/complete-google-setup',
        {
          method: 'POST',
          body: JSON.stringify(input),
        }
      );
      if (res.token && !auth.currentUser) {
        setSessionToken(res.token);
      }
      setProfile(res.user);
      setNeedsGoogleSetup(false);
      setAuthError(null);
      return res.user;
    },
    []
  );

  const changePassword = useCallback(async (input: ChangePasswordInput): Promise<DbUser> => {
    const res = await apiFetch<{ user: DbUser }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    setProfile(res.user);
    return res.user;
  }, []);

  const reverifyWithGoogleAndChangePassword = useCallback(
    async (input: { newPassword: string; confirmPassword: string }): Promise<DbUser> => {
      if (!auth.currentUser) {
        throw new Error('Google session is not active.');
      }
      await reauthenticateWithPopup(auth.currentUser, googleAuthProvider);
      const freshToken = await auth.currentUser.getIdToken(true);
      const res = await apiFetch<{ user: DbUser }>('/api/auth/change-password', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${freshToken}`,
        },
        body: JSON.stringify({
          newPassword: input.newPassword,
          confirmPassword: input.confirmPassword,
        }),
      });
      setProfile(res.user);
      return res.user;
    },
    []
  );

  const logout = useCallback(async () => {
    setSessionToken(null);
    setNeedsGoogleSetup(false);
    setAuthError(null);
    setProfile(null);
    await signOut(auth).catch(() => {});
  }, []);

  const refreshProfile = useCallback(async () => {
    await syncProfile(auth.currentUser);
  }, [syncProfile]);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        loading,
        authError,
        needsGoogleSetup,
        signInWithGoogle,
        loginWithEmail,
        registerWithEmail,
        completeGoogleSetup,
        changePassword,
        reverifyWithGoogleAndChangePassword,
        logout,
        refreshProfile,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
