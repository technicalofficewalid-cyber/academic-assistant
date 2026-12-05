import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { authProvider, type AppUser } from './provider';
import { syncLibrary } from '../state/sync';

type AuthStatus = 'loading' | 'signed-in' | 'signed-out';

interface AuthValue {
  user: AppUser | null;
  status: AuthStatus;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProviderComponent({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');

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
    setUser(signedIn);
    setStatus('signed-in');
    if (authProvider.kind === 'firebase') {
      void syncLibrary(signedIn.id);
    }
  }, []);

  const signOut = useCallback(async () => {
    await authProvider.signOut();
    setUser(null);
    setStatus('signed-out');
  }, []);

  const deleteAccount = useCallback(async () => {
    await authProvider.deleteAccount();
    setUser(null);
    setStatus('signed-out');
  }, []);

  const value = useMemo<AuthValue>(
    () => ({ user, status, signIn, signOut, deleteAccount }),
    [user, status, signIn, signOut, deleteAccount]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProviderComponent');
  return value;
}
