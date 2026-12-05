/**
 * Firebase bootstrap. The values are public identifiers, not secrets: the web
 * config ships in every Firebase app, and access is controlled by Firestore
 * rules plus the authorized-domains list.
 *
 * Nothing here runs unless VITE_AUTH_MODE is 'firebase' and the config is
 * complete, so the local placeholder keeps working when the values are missing
 * or wrong. The SDK is imported lazily for the same reason.
 */

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId?: string;
}

function readConfig(): FirebaseConfig | null {
  const env = import.meta.env;
  const config: FirebaseConfig = {
    apiKey: (env.VITE_FIREBASE_API_KEY ?? '').trim(),
    authDomain: (env.VITE_FIREBASE_AUTH_DOMAIN ?? '').trim(),
    projectId: (env.VITE_FIREBASE_PROJECT_ID ?? '').trim(),
    storageBucket: (env.VITE_FIREBASE_STORAGE_BUCKET ?? '').trim(),
    messagingSenderId: (env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '').trim(),
    appId: (env.VITE_FIREBASE_APP_ID ?? '').trim(),
    measurementId: (env.VITE_FIREBASE_MEASUREMENT_ID ?? '').trim() || undefined,
  };
  const required: Array<keyof FirebaseConfig> = ['apiKey', 'authDomain', 'projectId', 'appId'];
  if (required.some((key) => !config[key])) return null;
  return config;
}

export const firebaseConfig: FirebaseConfig | null = readConfig();

/** True when the build is meant to use Firebase and carries a complete config. */
export function firebaseEnabled(): boolean {
  return import.meta.env.VITE_AUTH_MODE === 'firebase' && firebaseConfig !== null;
}

type FirebaseBundle = {
  auth: import('firebase/auth').Auth;
  db: import('firebase/firestore').Firestore;
};

let bundle: Promise<FirebaseBundle | null> | null = null;

/** Loads and initialises the SDK once, on first use. */
export function getFirebase(): Promise<FirebaseBundle | null> {
  if (!firebaseEnabled()) return Promise.resolve(null);
  if (bundle) return bundle;
  bundle = (async () => {
    try {
      const [{ initializeApp, getApps }, { getAuth }, { getFirestore }] = await Promise.all([
        import('firebase/app'),
        import('firebase/auth'),
        import('firebase/firestore'),
      ]);
      const app = getApps()[0] ?? initializeApp(firebaseConfig!);
      return { auth: getAuth(app), db: getFirestore(app) };
    } catch (error) {
      console.warn('firebase: initialisation failed, staying on the local provider', error);
      return null;
    }
  })();
  return bundle;
}
