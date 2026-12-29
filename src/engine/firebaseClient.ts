import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';

interface RuntimeFirebaseConfig {
  configured?: boolean;
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  appId?: string;
}

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let authInitPromise: Promise<Auth | null> | null = null;

async function initFirebaseAuth(): Promise<Auth | null> {
  if (typeof window === 'undefined') return null;
  if (authInstance) return authInstance;
  if (authInitPromise) return authInitPromise;

  authInitPromise = (async () => {
    try {
      const res = await fetch('/api/firebase-config');
      if (!res.ok) return null;
      const cfg = (await res.json()) as RuntimeFirebaseConfig;
      if (!cfg.configured || !cfg.apiKey || !cfg.projectId) return null;

      if (!appInstance) {
        appInstance =
          getApps().length > 0
            ? getApps()[0]
            : initializeApp({
                apiKey: cfg.apiKey,
                authDomain: cfg.authDomain,
                projectId: cfg.projectId,
                appId: cfg.appId,
              });
      }
      authInstance = getAuth(appInstance);
      return authInstance;
    } catch {
      return null;
    }
  })();

  return authInitPromise;
}

export async function signInWithGoogleAccount(): Promise<User | null> {
  const auth = await initFirebaseAuth();
  if (!auth) return null;
  const provider = new GoogleAuthProvider();
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutAccount(): Promise<void> {
  const auth = await initFirebaseAuth();
  if (!auth) return;
  await signOut(auth);
}

export function subscribeAuthState(cb: (user: User | null) => void): () => void {
  let unsubscribe: (() => void) | null = null;
  let cancelled = false;

  initFirebaseAuth()
    .then((auth) => {
      if (cancelled) return;
      if (!auth) {
        cb(null);
        return;
      }
      unsubscribe = onAuthStateChanged(auth, cb);
    })
    .catch(() => {
      if (!cancelled) cb(null);
    });

  return () => {
    cancelled = true;
    if (unsubscribe) unsubscribe();
  };
}

export async function getCurrentIdToken(): Promise<string | null> {
  const auth = await initFirebaseAuth();
  if (!auth?.currentUser) return null;
  try {
    return await auth.currentUser.getIdToken();
  } catch {
    return null;
  }
}
