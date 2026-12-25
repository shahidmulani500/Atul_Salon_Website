import {initializeApp, getApps, getApp} from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const resolvedFirebaseConfig = {
  ...firebaseConfig,
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || firebaseConfig.apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || firebaseConfig.authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || firebaseConfig.projectId,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || firebaseConfig.storageBucket,
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || firebaseConfig.messagingSenderId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || firebaseConfig.appId,
};

const app = getApps().length ? getApp() : initializeApp(resolvedFirebaseConfig);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();

export const signInWithGoogle = () => signInWithPopup(auth, googleAuthProvider);
export const logOutFirebase = () => signOut(auth);

export async function signUpWithEmail(params: {
  name: string;
  email: string;
  password: string;
}) {
  const cred = await createUserWithEmailAndPassword(auth, params.email, params.password);
  if (params.name.trim()) {
    await updateProfile(cred.user, {displayName: params.name.trim()});
  }
  // Force fresh ID token so backend sync receives the displayName claim
  await cred.user.getIdToken(true);
  return cred.user;
}

export async function signInWithEmail(email: string, password: string) {
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}

export async function resetPasswordWithEmail(email: string) {
  await sendPasswordResetEmail(auth, email);
}

export function formatFirebaseAuthError(err: unknown): string {
  const code = (err as {code?: string})?.code || '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters long.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Try again or use Forgot password.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes and try again.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing.';
    case 'auth/operation-not-allowed':
      return 'Email/password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method → Email/Password). You can still use Continue with Google below.';
    default:
      if (err instanceof Error && err.message.includes('popup-closed-by-user')) {
        return 'Sign-in popup was closed before completing.';
      }
      return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  }
}

/**
 * Holds PostgreSQL email/password customer session token strictly in JS memory.
 * Never stored in localStorage or sessionStorage.
 */
let inMemoryCustomerToken: string | null = null;

export function setCustomerSessionToken(token: string | null): void {
  inMemoryCustomerToken = token;
}

export function getCustomerSessionToken(): string | null {
  return inMemoryCustomerToken;
}

export function clearCustomerSessionToken(): void {
  inMemoryCustomerToken = null;
}

export function hasCustomerOrFirebaseAuth(): boolean {
  return Boolean(inMemoryCustomerToken || auth.currentUser);
}

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (inMemoryCustomerToken) {
    headers.set('Authorization', `Bearer ${inMemoryCustomerToken}`);
  } else {
    await auth.authStateReady();
    const user = auth.currentUser;
    if (user) {
      const token = await user.getIdToken();
      headers.set('Authorization', `Bearer ${token}`);
    }
  }
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, {...init, headers});
}

export async function requireAuthFetch(input: string, init: RequestInit = {}): Promise<Response> {
  if (inMemoryCustomerToken) {
    return authFetch(input, init);
  }
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to continue.');
  }
  return authFetch(input, init);
}
