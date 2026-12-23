import crypto from 'crypto';

const SCRYPT_KEYLEN = 64;
const SCRYPT_PARAMS = {N: 16384, r: 8, p: 1};

export const ADMIN_TOKEN_PREFIX = 'adm_';
export const USER_TOKEN_PREFIX = 'usr_';
export const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
export const USER_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export function normalizeAdminUsername(raw: string): string {
  return String(raw || '').trim().toLowerCase();
}

export function isValidAdminUsername(username: string): boolean {
  return /^[a-z0-9._-]{3,32}$/.test(username);
}

export function validateAdminPassword(password: string): string | null {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (password.length > 128) {
    return 'Password must be under 128 characters.';
  }
  if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
    return 'Password must contain at least one letter and one number.';
  }
  return null;
}

export function validateCustomerPassword(password: string): string | null {
  if (typeof password !== 'string' || password.length < 6) {
    return 'Password must be at least 6 characters long.';
  }
  if (password.length > 128) {
    return 'Password must be under 128 characters.';
  }
  return null;
}

export function hashAdminPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN, SCRYPT_PARAMS);
  return `scrypt$${salt.toString('hex')}$${derived.toString('hex')}`;
}

export function verifyAdminPassword(password: string, storedHash: string): boolean {
  if (!password || !storedHash) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const salt = Buffer.from(parts[1], 'hex');
  const expected = Buffer.from(parts[2], 'hex');
  if (salt.length < 8 || expected.length !== SCRYPT_KEYLEN) return false;
  try {
    const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN, SCRYPT_PARAMS);
    return crypto.timingSafeEqual(expected, derived);
  } catch {
    return false;
  }
}

export function timingSafeEqualText(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a || '').digest();
  const digestB = crypto.createHash('sha256').update(b || '').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export function createAdminSessionToken(): {rawToken: string; tokenHash: string} {
  const rawToken = `${ADMIN_TOKEN_PREFIX}${crypto.randomBytes(32).toString('base64url')}`;
  return {rawToken, tokenHash: hashSessionToken(rawToken)};
}

export function createCustomerSessionToken(): {rawToken: string; tokenHash: string} {
  const rawToken = `${USER_TOKEN_PREFIX}${crypto.randomBytes(32).toString('base64url')}`;
  return {rawToken, tokenHash: hashSessionToken(rawToken)};
}

export function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function getEnvAdminCredentials(): {username: string; password: string} | null {
  const envPass = process.env['ADMIN_PASSWORD'] || '';
  if (!envPass.trim()) return null;
  const envUser = normalizeAdminUsername(process.env['ADMIN_USERNAME'] || 'admin');
  return {username: envUser || 'admin', password: envPass};
}

// --------------------------------------------------------------------------
// In-memory brute-force protection for Admin sign-in (5 fails / 15 min)
// --------------------------------------------------------------------------

interface RateRecord {
  count: number;
  resetAt: number;
}

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const attemptMap = new Map<string, RateRecord>();

function pruneRateMap(now: number) {
  if (attemptMap.size < 250) return;
  for (const [key, rec] of attemptMap.entries()) {
    if (rec.resetAt <= now) attemptMap.delete(key);
  }
}

export function checkLoginRateLimit(key: string): {allowed: boolean; retryAfterSec: number} {
  const now = Date.now();
  pruneRateMap(now);
  const rec = attemptMap.get(key);
  if (!rec || rec.resetAt <= now) return {allowed: true, retryAfterSec: 0};
  if (rec.count >= MAX_ATTEMPTS) {
    return {allowed: false, retryAfterSec: Math.max(1, Math.ceil((rec.resetAt - now) / 1000))};
  }
  return {allowed: true, retryAfterSec: 0};
}

export function recordLoginFailure(key: string): void {
  const now = Date.now();
  const rec = attemptMap.get(key);
  if (!rec || rec.resetAt <= now) {
    attemptMap.set(key, {count: 1, resetAt: now + WINDOW_MS});
    return;
  }
  rec.count += 1;
}

export function clearLoginFailures(key: string): void {
  attemptMap.delete(key);
}
