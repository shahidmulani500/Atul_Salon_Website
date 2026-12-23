import {auth} from './firebase';

/**
 * Holds the standalone Admin session token strictly in JS memory.
 * Never persisted to localStorage or sessionStorage.
 */
let inMemoryAdminToken: string | null = null;

export interface AdminIdentity {
  username: string;
  displayName: string;
  source: 'database' | 'env' | 'firebase';
}

export function setAdminSessionToken(token: string | null): void {
  inMemoryAdminToken = token;
}

export function getAdminSessionToken(): string | null {
  return inMemoryAdminToken;
}

export function clearAdminSessionToken(): void {
  inMemoryAdminToken = null;
}

/**
 * Calls Admin-protected API routes using either the in-memory standalone
 * Admin Bearer token (`adm_...`) or the signed-in Firebase Admin ID token.
 */
export async function adminFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (inMemoryAdminToken) {
    headers.set('Authorization', `Bearer ${inMemoryAdminToken}`);
  } else {
    await auth.authStateReady();
    const user = auth.currentUser;
    if (!user) {
      throw new Error('Admin sign-in required.');
    }
    const idToken = await user.getIdToken();
    headers.set('Authorization', `Bearer ${idToken}`);
  }
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, {...init, headers});
}
