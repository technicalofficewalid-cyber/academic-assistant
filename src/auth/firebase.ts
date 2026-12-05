import { getFirebase } from '../lib/firebase';
import type { AppUser, AuthProvider } from './provider';

/**
 * Firebase Auth behind the same contract as the local placeholder. Google
 * sign-in uses a popup on the web; nothing else in the app knows the difference.
 * If the SDK or the config is unavailable, every call rejects and the caller
 * falls back to the local provider.
 */

function toAppUser(user: {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}): AppUser {
  return {
    id: user.uid,
    name: user.displayName?.trim() || user.email?.split('@')[0] || 'باحث',
    email: user.email,
    provider: 'google',
    photoUrl: user.photoURL,
  };
}

export class FirebaseAuthProvider implements AuthProvider {
  readonly kind = 'firebase' as const;

  async getCurrentUser(): Promise<AppUser | null> {
    const bundle = await getFirebase();
    if (!bundle) throw new Error('firebase:unavailable');
    const { onAuthStateChanged } = await import('firebase/auth');
    return new Promise<AppUser | null>((resolve, reject) => {
      const stop = onAuthStateChanged(
        bundle.auth,
        (user) => {
          stop();
          resolve(user ? toAppUser(user) : null);
        },
        (error) => {
          stop();
          reject(error);
        }
      );
    });
  }

  async signInWithGoogle(): Promise<AppUser> {
    const bundle = await getFirebase();
    if (!bundle) throw new Error('firebase:unavailable');
    const { GoogleAuthProvider, signInWithPopup } = await import('firebase/auth');
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const credential = await signInWithPopup(bundle.auth, provider);
    return toAppUser(credential.user);
  }

  async signOut(): Promise<void> {
    const bundle = await getFirebase();
    if (!bundle) return;
    const { signOut } = await import('firebase/auth');
    await signOut(bundle.auth);
  }

  async deleteAccount(): Promise<void> {
    const bundle = await getFirebase();
    if (!bundle) return;
    const { deleteUser } = await import('firebase/auth');
    if (bundle.auth.currentUser) await deleteUser(bundle.auth.currentUser);
  }
}
