import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { authProvider, type AppUser } from './provider';
import { syncLibrary } from '../state/sync';

type AuthStatus = 'loading' | 'signed-in' | 'signed-out';

interface AuthValue {
  user: AppUser | null;
  status: AuthStatus;
  /** True when the visitor chose to browse without an account. */
  isGuest: boolean;
  signIn: () => Promise<void>;
  continueAsGuest: () => void;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const GUEST_KEY = 'academic-assistant:guest';

function readGuest(): boolean {
  try {
    return localStorage.getItem(GUEST_KEY) === '1';
  } catch {
    return false;
  }
}

function writeGuest(value: boolean): void {
  try {
    if (value) localStorage.setItem(GUEST_KEY, '1');
    else localStorage.removeItem(GUEST_KEY);
  } catch {
    /* private mode: the choice just does not survive a reload */
  }
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProviderComponent({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [isGuest, setIsGuest] = useState<boolean>(() => readGuest());

  useEffect(() => {
    let cancelled = false;
    authProvider
      .getCurrentUser()
      .then((current) => {
        if (cancelled) return;
        setUser(current);
        setStatus(current ? 'signed-in' : 'signed-out');
        if (current && authProvider.kind === 'firebase') {
          void syncLibrary(current.id);
        }
      })
      .catch(() => {
        if (!cancelled) setStatus('signed-out');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback(async () => {
    const signedIn = await authProvider.signInWithGoogle();
    writeGuest(false);
    setIsGuest(false);
    setUser(signedIn);
    setStatus('signed-in');
    if (authProvider.kind === 'firebase') {
      void syncLibrary(signedIn.id);
    }
  }, []);

  const continueAsGuest = useCallback(() => {
    writeGuest(true);
    setIsGuest(true);
  }, []);

  const signOut = useCallback(async () => {
    await authProvider.signOut();
    writeGuest(false);
    setIsGuest(false);
    setUser(null);
    setStatus('signed-out');
  }, []);

  const deleteAccount = useCallback(async () => {
    await authProvider.deleteAccount();
    writeGuest(false);
    setIsGuest(false);
    setUser(null);
    setStatus('signed-out');
  }, []);

  const value = useMemo<AuthValue>(
    () => ({ user, status, isGuest, signIn, continueAsGuest, signOut, deleteAccount }),
    [user, status, isGuest, signIn, continueAsGuest, signOut, deleteAccount]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProviderComponent');
  return value;
}
