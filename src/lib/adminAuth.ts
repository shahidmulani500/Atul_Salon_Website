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
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('atul-salon-admin-session-changed'));
  }
}

export function getAdminSessionToken(): string | null {
  return inMemoryAdminToken;
}

export function clearAdminSessionToken(): void {
  inMemoryAdminToken = null;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('atul-salon-admin-session-changed'));
  }
}

/**
 * Calls Admin-protected API routes strictly using the in-memory standalone
 * Admin Panel Bearer token (`adm_...`). Never falls back to customer/Firebase tokens.
 */
export async function adminFetch(input: string, init: RequestInit = {}): Promise<Response> {
  if (!inMemoryAdminToken) {
    throw new Error('Admin Panel login required.');
  }
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${inMemoryAdminToken}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, {...init, headers});
}
