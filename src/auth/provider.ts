/**
 * The auth seam. Phase 1 ships a local provider that keeps a demo identity on
 * this device. Phase 2 swaps in Firebase Auth by implementing the same
 * interface (signInWithPopup on the web, Credential Manager on Android) and
 * returning it from createAuthProvider; nothing in the UI changes.
 */

export interface AppUser {
  id: string;
  name: string;
  email: string | null;
  provider: 'local' | 'google';
  photoUrl: string | null;
}

export interface AuthProvider {
  readonly kind: 'local' | 'firebase';
  getCurrentUser(): Promise<AppUser | null>;
  signInWithGoogle(): Promise<AppUser>;
  signOut(): Promise<void>;
  deleteAccount(): Promise<void>;
}

const STORAGE_KEY = 'academic-assistant.user.v1';
const SIGNED_OUT_KEY = 'academic-assistant.signed-out';

function readStored(): AppUser | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppUser;
    if (!parsed || typeof parsed.id !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Local, offline placeholder. It is deliberately honest: the account exists only
 * in this browser, and the login screen says so.
 */
export class LocalAuthProvider implements AuthProvider {
  readonly kind = 'local' as const;

  async getCurrentUser(): Promise<AppUser | null> {
    if (sessionStorage.getItem(SIGNED_OUT_KEY) === '1') return null;
    return readStored();
  }

  async signInWithGoogle(): Promise<AppUser> {
    const existing = readStored();
    if (existing) {
      sessionStorage.removeItem(SIGNED_OUT_KEY);
      return existing;
    }
    const user: AppUser = {
      id: `local-${Math.random().toString(36).slice(2, 10)}`,
      name: 'باحث',
      email: null,
      provider: 'local',
      photoUrl: null,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
    sessionStorage.removeItem(SIGNED_OUT_KEY);
    return user;
  }

  async signOut(): Promise<void> {
    sessionStorage.setItem(SIGNED_OUT_KEY, '1');
  }

  async deleteAccount(): Promise<void> {
    localStorage.removeItem(STORAGE_KEY);
    sessionStorage.removeItem(SIGNED_OUT_KEY);
  }
}

export function createAuthProvider(): AuthProvider {
  // Phase 2: if (import.meta.env.VITE_AUTH_MODE === 'firebase') return new FirebaseAuthProvider();
  return new LocalAuthProvider();
}

export const authProvider: AuthProvider = createAuthProvider();
