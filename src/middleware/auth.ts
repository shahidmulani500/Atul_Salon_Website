import type {Request, Response, NextFunction} from 'express';
import {eq} from 'drizzle-orm';
import type {DecodedIdToken} from 'firebase-admin/auth';
import {db} from '../db/index.ts';
import {users} from '../db/schema.ts';
import {adminAuth} from '../lib/firebase-admin.ts';

export type DbUser = typeof users.$inferSelect;

export interface AuthRequest extends Request {
  firebaseUser?: DecodedIdToken;
  dbUser?: DbUser;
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

export async function syncFirebaseUser(decoded: DecodedIdToken): Promise<DbUser> {
  const uid = decoded.uid;
  const email = (decoded.email || '').trim().toLowerCase();
  const displayName = (decoded.name || email.split('@')[0] || 'Guest').trim();
  const shouldBeAdmin = isInitialAdminEmail(email);

  try {
    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existing[0]) {
      // Elevate initial owner email automatically if needed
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
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next();
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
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
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({error: 'Please sign in to continue.'});
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({error: 'Please sign in to continue.'});
    return;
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
  if (!req.dbUser || req.dbUser.role !== 'admin') {
    res.status(403).json({error: 'Admin access required.'});
    return;
  }
  next();
}
