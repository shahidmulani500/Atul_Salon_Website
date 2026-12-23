import type {Request, Response, NextFunction} from 'express';
import {and, eq, gt} from 'drizzle-orm';
import type {DecodedIdToken} from 'firebase-admin/auth';
import {db} from '../db/index.ts';
import {adminSessions, customerSessions, users} from '../db/schema.ts';
import {
  ADMIN_TOKEN_PREFIX,
  hashSessionToken,
  USER_TOKEN_PREFIX,
} from '../lib/adminPassword.ts';
import {adminAuth} from '../lib/firebase-admin.ts';

export type DbUser = typeof users.$inferSelect;

export interface AdminPrincipal {
  username: string;
  displayName: string;
  source: 'database' | 'env' | 'firebase';
  adminAccountId: number | null;
  tokenHash?: string;
}

export interface AuthRequest extends Request {
  firebaseUser?: DecodedIdToken;
  dbUser?: DbUser;
  adminPrincipal?: AdminPrincipal;
}

const DEFAULT_ADMIN_EMAILS = ['shahidmulani500@gmail.com', 'atul@atulsalon.in'];

function isInitialAdminEmail(email: string): boolean {
  const envAdmin = (process.env['ADMIN_EMAIL'] || '').trim().toLowerCase();
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  if (envAdmin && normalized === envAdmin) return true;
  return DEFAULT_ADMIN_EMAILS.includes(normalized);
}

function firstNameFrom(name: string): string {
  const word = (name || '').trim().split(/\s+/)[0] || 'Guest';
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function extractBearerToken(req: Request): string {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return '';
  return header.slice('Bearer '.length).trim();
}

export async function lookupAdminSession(rawToken: string): Promise<AdminPrincipal | null> {
  if (!rawToken || !rawToken.startsWith(ADMIN_TOKEN_PREFIX)) return null;
  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();
  const rows = await db
    .select()
    .from(adminSessions)
    .where(and(eq(adminSessions.tokenHash, tokenHash), gt(adminSessions.expiresAt, now)))
    .limit(1);
  const session = rows[0];
  if (!session) return null;
  return {
    username: session.username,
    displayName: session.displayName,
    source: session.source === 'env' ? 'env' : 'database',
    adminAccountId: session.adminAccountId,
    tokenHash: session.tokenHash,
  };
}

export async function lookupCustomerSession(rawToken: string): Promise<DbUser | null> {
  if (!rawToken || !rawToken.startsWith(USER_TOKEN_PREFIX)) return null;
  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();
  const rows = await db
    .select({user: users})
    .from(customerSessions)
    .innerJoin(users, eq(customerSessions.userId, users.id))
    .where(and(eq(customerSessions.tokenHash, tokenHash), gt(customerSessions.expiresAt, now)))
    .limit(1);
  return rows[0]?.user ?? null;
}

export async function syncFirebaseUser(decoded: DecodedIdToken): Promise<DbUser> {
  const uid = decoded.uid;
  const email = (decoded.email || '').trim().toLowerCase();
  const displayName = (decoded.name || email.split('@')[0] || 'Guest').trim();
  const shouldBeAdmin = isInitialAdminEmail(email);

  try {
    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existing[0]) {
      if (shouldBeAdmin && existing[0].role !== 'admin') {
        const [promoted] = await db
          .update(users)
          .set({role: 'admin', email: email || existing[0].email})
          .where(eq(users.id, existing[0].id))
          .returning();
        return promoted;
      }
      if (email && existing[0].email !== email) {
        const [updated] = await db
          .update(users)
          .set({email})
          .where(eq(users.id, existing[0].id))
          .returning();
        return updated;
      }
      return existing[0];
    }

    const [inserted] = await db
      .insert(users)
      .values({
        uid,
        name: displayName,
        firstName: firstNameFrom(displayName),
        mobile: '',
        email,
        role: shouldBeAdmin ? 'admin' : 'customer',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {email: email || ''},
      })
      .returning();

    return inserted;
  } catch (error) {
    console.error('Database user sync failed:', error);
    throw new Error('Authentication sync failed. Please try again later.', {cause: error});
  }
}

export async function optionalAuth(
  req: AuthRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractBearerToken(req);
  if (!token || token.startsWith(ADMIN_TOKEN_PREFIX)) {
    next();
    return;
  }
  if (token.startsWith(USER_TOKEN_PREFIX)) {
    try {
      const dbUser = await lookupCustomerSession(token);
      if (dbUser) req.dbUser = dbUser;
    } catch {
      // Treat failed lookup as guest
    }
    next();
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.firebaseUser = decoded;
    req.dbUser = await syncFirebaseUser(decoded);
  } catch {
    // Treat invalid optional token as signed-out guest
  }
  next();
}

export async function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractBearerToken(req);
  if (!token || token.startsWith(ADMIN_TOKEN_PREFIX)) {
    res.status(401).json({error: 'Please sign in to continue.'});
    return;
  }
  if (token.startsWith(USER_TOKEN_PREFIX)) {
    try {
      const dbUser = await lookupCustomerSession(token);
      if (!dbUser) {
        res.status(401).json({error: 'Session expired. Please sign in again.'});
        return;
      }
      req.dbUser = dbUser;
      next();
      return;
    } catch (error) {
      console.error('Customer session lookup failed:', error);
      res.status(500).json({error: 'Unable to verify session.'});
      return;
    }
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.firebaseUser = decoded;
    req.dbUser = await syncFirebaseUser(decoded);
    next();
  } catch (error) {
    console.error('Token verification failed:', error);
    res.status(401).json({error: 'Session expired or invalid. Please sign in again.'});
  }
}

export function requireAdmin(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void {
  if (req.adminPrincipal || (req.dbUser && req.dbUser.role === 'admin')) {
    next();
    return;
  }
  res.status(403).json({error: 'Admin access required.'});
}

export async function requireAdminAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({error: 'Admin sign-in required.'});
    return;
  }

  if (token.startsWith(ADMIN_TOKEN_PREFIX)) {
    try {
      const principal = await lookupAdminSession(token);
      if (!principal) {
        res.status(401).json({error: 'Admin session expired. Please sign in again.'});
        return;
      }
      req.adminPrincipal = principal;
      next();
      return;
    } catch (error) {
      console.error('Admin session lookup failed:', error);
      res.status(500).json({error: 'Unable to verify Admin session.'});
      return;
    }
  }

  if (token.startsWith(USER_TOKEN_PREFIX)) {
    res.status(403).json({error: 'Admin username and password required.'});
    return;
  }

  // Fallback: Firebase ID token with admin role
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const dbUser = await syncFirebaseUser(decoded);
    req.firebaseUser = decoded;
    req.dbUser = dbUser;
    if (dbUser.role !== 'admin') {
      res.status(403).json({error: 'Admin access required.'});
      return;
    }
    req.adminPrincipal = {
      username: dbUser.email,
      displayName: dbUser.name,
      source: 'firebase',
      adminAccountId: null,
    };
    next();
  } catch (error) {
    console.error('Admin Firebase token verification failed:', error);
    res.status(401).json({error: 'Admin session expired or invalid. Please sign in again.'});
  }
}

export async function requireAdminOrCustomerAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({error: 'Please sign in to continue.'});
    return;
  }

  if (token.startsWith(ADMIN_TOKEN_PREFIX)) {
    try {
      const principal = await lookupAdminSession(token);
      if (!principal) {
        res.status(401).json({error: 'Admin session expired. Please sign in again.'});
        return;
      }
      req.adminPrincipal = principal;
      next();
      return;
    } catch (error) {
      console.error('Admin session check failed:', error);
      res.status(500).json({error: 'Unable to verify session.'});
      return;
    }
  }

  if (token.startsWith(USER_TOKEN_PREFIX)) {
    try {
      const dbUser = await lookupCustomerSession(token);
      if (!dbUser) {
        res.status(401).json({error: 'Session expired. Please sign in again.'});
        return;
      }
      req.dbUser = dbUser;
      next();
      return;
    } catch (error) {
      console.error('Customer session check failed:', error);
      res.status(500).json({error: 'Unable to verify session.'});
      return;
    }
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const dbUser = await syncFirebaseUser(decoded);
    req.firebaseUser = decoded;
    req.dbUser = dbUser;
    if (dbUser.role === 'admin') {
      req.adminPrincipal = {
        username: dbUser.email,
        displayName: dbUser.name,
        source: 'firebase',
        adminAccountId: null,
      };
    }
    next();
  } catch (error) {
    console.error('Customer/Admin token verification failed:', error);
    res.status(401).json({error: 'Session expired or invalid. Please sign in again.'});
  }
}
