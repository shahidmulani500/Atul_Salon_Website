import 'dotenv/config';
import express, {type Request, type Response} from 'express';
import path from 'path';
import {fileURLToPath} from 'url';
import crypto from 'crypto';
import {and, asc, desc, eq, inArray, ne, sql} from 'drizzle-orm';
import {db} from './src/db/index.ts';
import {
  adminAccounts,
  adminMobileAlerts,
  adminSessions,
  blockedTimes,
  bookings,
  customerSessions,
  galleryItems,
  holidays,
  notifications,
  offers,
  salonSettings,
  services,
  users,
} from './src/db/schema.ts';
import {ensureSeeded} from './src/db/seedDb.ts';
import {
  dispatchAdminMobileAlert,
  getMobileAlertProviderStatus,
} from './src/lib/adminNotify.ts';
import {
  ADMIN_SESSION_TTL_MS,
  ADMIN_TOKEN_PREFIX,
  checkLoginRateLimit,
  clearLoginFailures,
  createAdminSessionToken,
  createCustomerSessionToken,
  getEnvAdminCredentials,
  hashAdminPassword,
  hashSessionToken,
  isValidAdminUsername,
  normalizeAdminUsername,
  recordLoginFailure,
  timingSafeEqualText,
  USER_SESSION_TTL_MS,
  USER_TOKEN_PREFIX,
  validateAdminPassword,
  validateCustomerPassword,
  verifyAdminPassword,
} from './src/lib/adminPassword.ts';
import {
  buildSlotsForDate,
  canCustomerModifyBooking,
  extractFirstName,
  formatMinutesTo12h,
  formatTimeRangeHHMM,
  getLunchBreakInfo,
  getNowIST,
  parseTimeHHMM,
  rangesOverlap,
} from './src/lib/time.ts';
import {isValidUpiId} from './src/lib/upi.ts';
import {
  optionalAuth,
  requireAdminAuth,
  requireAdminOrCustomerAuth,
  requireAuth,
  type AuthRequest,
  type DbUser,
} from './src/middleware/auth.ts';
import type {
  BookingRecord,
  BookingStatus,
  PaymentMethod,
  PaymentStatus,
  PublicUserSummary,
  SalonSettings,
} from './src/types/salon.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true);
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  next();
});
app.use(express.json({limit: '4mb'}));

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function mapSettings(row: typeof salonSettings.$inferSelect): SalonSettings {
  return {
    brandName: row.brandName,
    ownerName: row.ownerName,
    mobile: row.mobile,
    address: row.address,
    currencySymbol: row.currencySymbol,
    timezone: row.timezone,
    weekdayHours: {openTime: row.weekdayOpen, closeTime: row.weekdayClose},
    weekendHours: {openTime: row.weekendOpen, closeTime: row.weekendClose},
    lunchBreak: {
      enabled: row.lunchBreakEnabled,
      startTime: row.lunchBreakStart,
      endTime: row.lunchBreakEnd,
      label: row.lunchBreakLabel,
    },
    slotIntervalMinutes: row.slotIntervalMinutes,
    cancellationNoticeHours: row.cancellationNoticeHours,
    upiId: row.upiId,
    upiPayeeName: row.upiPayeeName,
    notifyAdminSms: row.notifyAdminSms,
    notifyAdminWhatsapp: row.notifyAdminWhatsapp,
  };
}

function mapUser(u: DbUser): PublicUserSummary {
  return {
    id: String(u.id),
    name: u.name,
    firstName: u.firstName,
    mobile: u.mobile,
    email: u.email,
    role: u.role === 'admin' ? 'admin' : 'customer',
    createdAt: u.createdAt.toISOString(),
    themePreference: (u.themePreference as PublicUserSummary['themePreference']) || 'light',
    accentPreference: (u.accentPreference as PublicUserSummary['accentPreference']) || 'gold',
    notificationPrefs: {
      bookingUpdates: u.notifyBookingUpdates,
      offers: u.notifyOffers,
      reminders: u.notifyReminders,
    },
  };
}

function mapBooking(b: typeof bookings.$inferSelect): BookingRecord {
  return {
    id: b.id,
    reference: b.reference,
    customerId: b.customerId !== null ? String(b.customerId) : null,
    customerName: b.customerName,
    customerFirstName: b.customerFirstName,
    customerMobile: b.customerMobile,
    customerEmail: b.customerEmail,
    isWalkIn: b.isWalkIn,
    serviceId: b.serviceId,
    serviceName: b.serviceName,
    date: b.date,
    startMinutes: b.startMinutes,
    endMinutes: b.endMinutes,
    durationMinutes: b.durationMinutes,
    basePrice: b.basePrice,
    discountAmount: b.discountAmount,
    finalAmount: b.finalAmount,
    offerCode: b.offerCode ?? undefined,
    status: b.status as BookingStatus,
    rejectionReason: b.rejectionReason ?? undefined,
    notes: b.notes ?? undefined,
    paymentMethod: b.paymentMethod as PaymentMethod,
    paymentStatus: b.paymentStatus as PaymentStatus,
    utrNumber: b.utrNumber ?? undefined,
    upiPaidAt: b.upiPaidAt ?? undefined,
    createdAt: b.createdAt.toISOString(),
    updatedAt: b.updatedAt.toISOString(),
  };
}

async function getSettingsRow(): Promise<typeof salonSettings.$inferSelect> {
  await ensureSeeded();
  const rows = await db.select().from(salonSettings).where(eq(salonSettings.id, 1)).limit(1);
  if (!rows[0]) throw new Error('Salon settings unavailable.');
  return rows[0];
}

async function nextReference(): Promise<string> {
  const existing = await db.select({ref: bookings.reference}).from(bookings);
  const nums = existing
    .map((r) => {
      const m = r.ref.match(/(\d+)$/);
      return m ? Number(m[1]) : 100;
    })
    .filter((n) => !Number.isNaN(n));
  const max = nums.length ? Math.max(...nums) : 100;
  return `AS-${max + 1}`;
}

async function createNotificationForUser(
  userId: number,
  item: {title: string; message: string; type: 'booking' | 'payment' | 'offer' | 'system'; relatedBookingId?: string}
) {
  const [target] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!target) return;
  if (item.type === 'booking' && !target.notifyBookingUpdates) return;
  if (item.type === 'offer' && !target.notifyOffers) return;
  await db.insert(notifications).values({
    id: uid('ntf'),
    userId,
    title: item.title,
    message: item.message,
    type: item.type,
    read: false,
    relatedBookingId: item.relatedBookingId ?? null,
  });
}

async function notifyAdminsInApp(item: {
  title: string;
  message: string;
  type: 'booking' | 'payment' | 'offer' | 'system';
  relatedBookingId?: string;
}) {
  const admins = await db.select({id: users.id}).from(users).where(eq(users.role, 'admin'));
  for (const a of admins) {
    await createNotificationForUser(a.id, item);
  }
}

// Health check (no eager DB query)
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({status: 'ok'});
});

// --------------------------------------------------------------------------
// CUSTOMER ACCOUNT AUTHENTICATION (Stored directly in PostgreSQL)
// --------------------------------------------------------------------------

app.post('/api/auth/signup', async (req: Request, res: Response) => {
  try {
    const name = String(req.body?.name || '').trim().slice(0, 80);
    const mobile = String(req.body?.mobile || '').replace(/\D/g, '');
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (name.length < 2) {
      res.status(400).json({error: 'Full name must be at least 2 characters.'});
      return;
    }
    if (!/^[6-9]\d{9}$/.test(mobile)) {
      res.status(400).json({error: 'Enter a valid 10-digit Indian mobile number.'});
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({error: 'Enter a valid email address.'});
      return;
    }
    const pwdErr = validateCustomerPassword(password);
    if (pwdErr) {
      res.status(400).json({error: pwdErr});
      return;
    }

    const existing = await db
      .select({id: users.id})
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (existing.length > 0) {
      res.status(409).json({
        error: 'An account with this email already exists. Please sign in instead.',
      });
      return;
    }

    const passwordHash = hashAdminPassword(password);
    const {rawToken, tokenHash} = createCustomerSessionToken();
    const expiresAt = new Date(Date.now() + USER_SESSION_TTL_MS);

    const [created] = await db
      .insert(users)
      .values({
        uid: `local:${crypto.randomUUID()}`,
        name,
        firstName: extractFirstName(name),
        mobile,
        email,
        passwordHash,
        role: 'customer',
      })
      .returning();

    await db.insert(customerSessions).values({
      tokenHash,
      userId: created.id,
      expiresAt,
    });

    res.status(201).json({
      token: rawToken,
      expiresAt: expiresAt.toISOString(),
      user: mapUser(created),
    });
  } catch (err) {
    console.error('Customer signup failed:', err);
    res.status(500).json({error: 'Unable to create your account right now.'});
  }
});

app.post('/api/auth/login', async (req: Request, res: Response) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const rateKey = `cust:${clientIp}:${email || 'blank'}`;

    const limit = checkLoginRateLimit(rateKey);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        error: `Too many failed attempts. Try again in ${Math.ceil(limit.retryAfterSec / 60)} minute(s).`,
      });
      return;
    }

    if (!email || !password) {
      recordLoginFailure(rateKey);
      res.status(400).json({error: 'Enter both email and password.'});
      return;
    }

    const rows = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    const account = rows[0];

    if (!account || !account.passwordHash || !verifyAdminPassword(password, account.passwordHash)) {
      recordLoginFailure(rateKey);
      res.status(401).json({error: 'Invalid email or password. Try again or use Forgot password.'});
      return;
    }

    clearLoginFailures(rateKey);
    const {rawToken, tokenHash} = createCustomerSessionToken();
    const expiresAt = new Date(Date.now() + USER_SESSION_TTL_MS);

    await db.insert(customerSessions).values({
      tokenHash,
      userId: account.id,
      expiresAt,
    });

    res.json({
      token: rawToken,
      expiresAt: expiresAt.toISOString(),
      user: mapUser(account),
    });
  } catch (err) {
    console.error('Customer login failed:', err);
    res.status(500).json({error: 'Unable to sign in right now.'});
  }
});

app.post('/api/auth/logout', async (req: Request, res: Response) => {
  try {
    const header = req.headers.authorization || '';
    if (header.startsWith('Bearer ')) {
      const token = header.slice('Bearer '.length).trim();
      if (token.startsWith(USER_TOKEN_PREFIX)) {
        await db.delete(customerSessions).where(eq(customerSessions.tokenHash, hashSessionToken(token)));
      }
    }
    res.json({ok: true});
  } catch (err) {
    console.error('Customer logout failed:', err);
    res.status(500).json({error: 'Unable to sign out.'});
  }
});

app.post('/api/auth/forgot-password', async (req: Request, res: Response) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({error: 'Enter a valid email address.'});
    return;
  }
  // Never reveal whether an account exists or return reset tokens in the HTTP response.
  res.json({
    ok: true,
    message:
      'If an account exists for this email, follow the reset email link (for Google accounts) or contact the salon owner for account assistance.',
  });
});

// --------------------------------------------------------------------------
// STANDALONE ADMIN AUTHENTICATION (Username + Password, White-Label Ready)
// --------------------------------------------------------------------------

app.get('/api/admin-auth/status', async (_req: Request, res: Response) => {
  try {
    const envCreds = getEnvAdminCredentials();
    const existing = await db.select({id: adminAccounts.id}).from(adminAccounts).limit(1);
    const hasDatabaseAccount = existing.length > 0;
    const setupRequired = !envCreds && !hasDatabaseAccount;
    res.json({
      setupRequired,
      envConfigured: Boolean(envCreds),
      hasDatabaseAccount,
    });
  } catch (err) {
    console.error('Admin auth status failed:', err);
    res.status(500).json({error: 'Unable to check Admin login status.'});
  }
});

// One-time atomic first-run claim when ADMIN_PASSWORD env is unset and DB has no Admin account
app.post('/api/admin-auth/setup', async (req: Request, res: Response) => {
  try {
    if (getEnvAdminCredentials()) {
      res.status(409).json({
        error: 'Admin credentials are already configured via environment secrets.',
      });
      return;
    }

    const username = normalizeAdminUsername(req.body?.username);
    const displayName = String(req.body?.displayName || 'Salon Owner').trim().slice(0, 60) || 'Salon Owner';
    const password = String(req.body?.password || '');

    if (!isValidAdminUsername(username)) {
      res.status(400).json({
        error: 'Username must be 3–32 characters using letters, numbers, dot, dash, or underscore.',
      });
      return;
    }
    const pwdErr = validateAdminPassword(password);
    if (pwdErr) {
      res.status(400).json({error: pwdErr});
      return;
    }

    const passwordHash = hashAdminPassword(password);
    const {rawToken, tokenHash} = createAdminSessionToken();
    const expiresAt = new Date(Date.now() + ADMIN_SESSION_TTL_MS);

    const created = await db.transaction(async (tx) => {
      // Advisory transaction lock prevents two simultaneous setup requests from both succeeding
      await tx.execute(sql`SELECT pg_advisory_xact_lock(7428193)`);
      const existing = await tx.select({id: adminAccounts.id}).from(adminAccounts).limit(1);
      if (existing.length > 0) {
        return null;
      }
      const [acct] = await tx
        .insert(adminAccounts)
        .values({username, displayName, passwordHash, role: 'admin'})
        .returning();
      await tx.insert(adminSessions).values({
        tokenHash,
        adminAccountId: acct.id,
        username: acct.username,
        displayName: acct.displayName,
        source: 'database',
        expiresAt,
      });
      return acct;
    });

    if (!created) {
      res.status(409).json({error: 'An Admin account has already been claimed. Please sign in.'});
      return;
    }

    res.status(201).json({
      token: rawToken,
      expiresAt: expiresAt.toISOString(),
      admin: {
        username: created.username,
        displayName: created.displayName,
        source: 'database',
      },
    });
  } catch (err) {
    console.error('Admin first-run setup failed:', err);
    res.status(500).json({error: 'Unable to complete initial Admin setup.'});
  }
});

app.post('/api/admin-auth/login', async (req: Request, res: Response) => {
  try {
    const username = normalizeAdminUsername(req.body?.username);
    const password = String(req.body?.password || '');
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const rateKey = `${clientIp}:${username || 'blank'}`;

    const limit = checkLoginRateLimit(rateKey);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        error: `Too many failed attempts. Try again in ${Math.ceil(limit.retryAfterSec / 60)} minute(s).`,
      });
      return;
    }

    if (!username || !password) {
      recordLoginFailure(rateKey);
      res.status(400).json({error: 'Enter both username and password.'});
      return;
    }

    const envCreds = getEnvAdminCredentials();
    let matched: {
      adminAccountId: number | null;
      username: string;
      displayName: string;
      source: 'env' | 'database';
    } | null = null;

    if (envCreds) {
      const userOk = timingSafeEqualText(username, envCreds.username);
      const passOk = timingSafeEqualText(password, envCreds.password);
      if (userOk && passOk) {
        matched = {
          adminAccountId: null,
          username: envCreds.username,
          displayName: 'Salon Owner',
          source: 'env',
        };
      }
    } else {
      const rows = await db
        .select()
        .from(adminAccounts)
        .where(eq(adminAccounts.username, username))
        .limit(1);
      const acct = rows[0];
      if (acct && verifyAdminPassword(password, acct.passwordHash)) {
        matched = {
          adminAccountId: acct.id,
          username: acct.username,
          displayName: acct.displayName,
          source: 'database',
        };
      }
    }

    if (!matched) {
      recordLoginFailure(rateKey);
      res.status(401).json({error: 'Invalid Admin username or password.'});
      return;
    }

    clearLoginFailures(rateKey);
    const {rawToken, tokenHash} = createAdminSessionToken();
    const expiresAt = new Date(Date.now() + ADMIN_SESSION_TTL_MS);

    await db.insert(adminSessions).values({
      tokenHash,
      adminAccountId: matched.adminAccountId,
      username: matched.username,
      displayName: matched.displayName,
      source: matched.source,
      expiresAt,
    });

    res.json({
      token: rawToken,
      expiresAt: expiresAt.toISOString(),
      admin: {
        username: matched.username,
        displayName: matched.displayName,
        source: matched.source,
      },
    });
  } catch (err) {
    console.error('Admin login failed:', err);
    res.status(500).json({error: 'Unable to sign in right now.'});
  }
});

app.post('/api/admin-auth/logout', async (req: Request, res: Response) => {
  try {
    const header = req.headers.authorization || '';
    if (header.startsWith('Bearer ')) {
      const token = header.slice('Bearer '.length).trim();
      if (token.startsWith(ADMIN_TOKEN_PREFIX)) {
        await db.delete(adminSessions).where(eq(adminSessions.tokenHash, hashSessionToken(token)));
      }
    }
    res.json({ok: true});
  } catch (err) {
    console.error('Admin logout failed:', err);
    res.status(500).json({error: 'Unable to log out.'});
  }
});

app.get('/api/admin-auth/me', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  const p = req.adminPrincipal!;
  res.json({
    admin: {
      username: p.username,
      displayName: p.displayName,
      source: p.source,
    },
  });
});

app.post('/api/admin-auth/credentials', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const principal = req.adminPrincipal!;
    if (principal.source === 'env') {
      res.status(400).json({
        error: 'Credentials are controlled by environment secrets (ADMIN_USERNAME / ADMIN_PASSWORD). Update them in Secrets instead.',
      });
      return;
    }
    if (principal.source === 'firebase' || principal.adminAccountId === null) {
      res.status(400).json({
        error: 'Sign in with your Admin username and password to rotate credentials.',
      });
      return;
    }

    const currentPassword = String(req.body?.currentPassword || '');
    const newUsername = req.body?.newUsername
      ? normalizeAdminUsername(req.body.newUsername)
      : principal.username;
    const newDisplayName = req.body?.displayName
      ? String(req.body.displayName).trim().slice(0, 60)
      : principal.displayName;
    const newPassword = req.body?.newPassword ? String(req.body.newPassword) : '';

    const [acct] = await db
      .select()
      .from(adminAccounts)
      .where(eq(adminAccounts.id, principal.adminAccountId))
      .limit(1);

    if (!acct || !verifyAdminPassword(currentPassword, acct.passwordHash)) {
      res.status(401).json({error: 'Current password is incorrect.'});
      return;
    }
    if (!isValidAdminUsername(newUsername)) {
      res.status(400).json({
        error: 'Username must be 3–32 characters using letters, numbers, dot, dash, or underscore.',
      });
      return;
    }

    let nextPasswordHash = acct.passwordHash;
    if (newPassword) {
      const pwdErr = validateAdminPassword(newPassword);
      if (pwdErr) {
        res.status(400).json({error: pwdErr});
        return;
      }
      nextPasswordHash = hashAdminPassword(newPassword);
    }

    const [updated] = await db
      .update(adminAccounts)
      .set({
        username: newUsername,
        displayName: newDisplayName || acct.displayName,
        passwordHash: nextPasswordHash,
        updatedAt: new Date(),
      })
      .where(eq(adminAccounts.id, acct.id))
      .returning();

    // Update current session label and revoke all other active sessions
    if (principal.tokenHash) {
      await db
        .update(adminSessions)
        .set({username: updated.username, displayName: updated.displayName})
        .where(eq(adminSessions.tokenHash, principal.tokenHash));
      await db
        .delete(adminSessions)
        .where(
          and(
            eq(adminSessions.adminAccountId, acct.id),
            ne(adminSessions.tokenHash, principal.tokenHash)
          )
        );
    }

    res.json({
      admin: {
        username: updated.username,
        displayName: updated.displayName,
        source: 'database',
      },
    });
  } catch (err) {
    console.error('Update admin credentials failed:', err);
    res.status(500).json({error: 'Unable to update Admin credentials.'});
  }
});

// --------------------------------------------------------------------------
// PUBLIC ENDPOINTS (No login required)
// --------------------------------------------------------------------------

app.get('/api/public/bootstrap', async (_req: Request, res: Response) => {
  try {
    const settingsRow = await getSettingsRow();
    const [srvRows, offRows, holRows, galRows] = await Promise.all([
      db.select().from(services).where(eq(services.active, true)).orderBy(asc(services.displayOrder), asc(services.name)),
      db.select().from(offers).where(eq(offers.active, true)),
      db.select().from(holidays).orderBy(asc(holidays.date)),
      db.select().from(galleryItems).where(eq(galleryItems.visible, true)).orderBy(asc(galleryItems.createdAt)),
    ]);

    res.json({
      settings: mapSettings(settingsRow),
      services: srvRows,
      offers: offRows.map((o) => ({...o, validUntil: o.validUntil ?? undefined})),
      holidays: holRows,
      gallery: galRows.map((g) => ({
        ...g,
        imageUrl: g.imageUrl ?? undefined,
        createdAt: g.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    console.error('Public bootstrap failed:', err);
    res.status(500).json({error: 'Unable to load salon details.'});
  }
});

// Privacy-safe slot board: exposes first name & status ONLY (no mobile, email, payment, or UTR)
app.get('/api/slot-board', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    await ensureSeeded();
    const date = String(req.query.date || getNowIST().date);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      res.status(400).json({error: 'Invalid date format (expected YYYY-MM-DD).'});
      return;
    }

    const [activeBkgs, blks] = await Promise.all([
      db
        .select({
          id: bookings.id,
          customerId: bookings.customerId,
          customerFirstName: bookings.customerFirstName,
          startMinutes: bookings.startMinutes,
          endMinutes: bookings.endMinutes,
          durationMinutes: bookings.durationMinutes,
          status: bookings.status,
          date: bookings.date,
          serviceId: bookings.serviceId,
          isWalkIn: bookings.isWalkIn,
        })
        .from(bookings)
        .where(
          and(
            eq(bookings.date, date),
            inArray(bookings.status, ['Pending', 'Confirmed'])
          )
        ),
      db.select().from(blockedTimes).where(eq(blockedTimes.date, date)),
    ]);

    const projected: BookingRecord[] = activeBkgs.map((b) => ({
      id: b.id,
      reference: '',
      customerId: b.customerId !== null ? String(b.customerId) : null,
      customerName: b.customerFirstName,
      customerFirstName: b.customerFirstName,
      customerMobile: '',
      customerEmail: '',
      isWalkIn: b.isWalkIn,
      serviceId: b.serviceId,
      serviceName: '',
      date: b.date,
      startMinutes: b.startMinutes,
      endMinutes: b.endMinutes,
      durationMinutes: b.durationMinutes,
      basePrice: 0,
      discountAmount: 0,
      finalAmount: 0,
      status: b.status as BookingStatus,
      paymentMethod: 'cash',
      paymentStatus: 'unpaid',
      createdAt: '',
      updatedAt: '',
    }));

    res.json({bookings: projected, blockedTimes: blks});
  } catch (err) {
    console.error('Slot board fetch failed:', err);
    res.status(500).json({error: 'Unable to load live slot board.'});
  }
});

app.post('/api/offers/evaluate', async (req: Request, res: Response) => {
  try {
    const settingsRow = await getSettingsRow();
    const rawCode = String(req.body?.code || '').trim().toUpperCase();
    const serviceId = String(req.body?.serviceId || '');

    const [service] = await db.select().from(services).where(eq(services.id, serviceId)).limit(1);
    if (!service) {
      res.json({valid: false, discountAmount: 0, finalAmount: 0, message: 'Select a service first.'});
      return;
    }
    if (!rawCode) {
      res.json({valid: false, discountAmount: 0, finalAmount: service.price, message: 'Enter an offer code.'});
      return;
    }
    const [offer] = await db.select().from(offers).where(eq(offers.code, rawCode)).limit(1);
    if (!offer || !offer.active) {
      res.json({
        valid: false,
        discountAmount: 0,
        finalAmount: service.price,
        message: `Code "${rawCode}" is invalid or inactive.`,
      });
      return;
    }
    const today = getNowIST().date;
    if (offer.validUntil && offer.validUntil < today) {
      res.json({
        valid: false,
        discountAmount: 0,
        finalAmount: service.price,
        message: `Code "${rawCode}" has expired.`,
      });
      return;
    }
    if (offer.applicableServiceId !== 'all' && offer.applicableServiceId !== service.id) {
      const [target] = await db
        .select({name: services.name})
        .from(services)
        .where(eq(services.id, offer.applicableServiceId))
        .limit(1);
      res.json({
        valid: false,
        discountAmount: 0,
        finalAmount: service.price,
        message: `${rawCode} applies only to ${target ? target.name : 'a selected service'}.`,
      });
      return;
    }
    const discountAmount = Math.round((service.price * offer.discountPercent) / 100);
    const finalAmount = Math.max(0, service.price - discountAmount);
    res.json({
      valid: true,
      offer: {...offer, validUntil: offer.validUntil ?? undefined},
      discountAmount,
      finalAmount,
      message: `${offer.code} applied — you save ${settingsRow.currencySymbol}${discountAmount}!`,
    });
  } catch (err) {
    console.error('Offer evaluation failed:', err);
    res.status(500).json({error: 'Unable to validate offer code.'});
  }
});

// --------------------------------------------------------------------------
// AUTHENTICATED CUSTOMER ENDPOINTS
// --------------------------------------------------------------------------

app.get('/api/me', requireAuth, async (req: AuthRequest, res: Response) => {
  res.json({user: mapUser(req.dbUser!)});
});

app.patch('/api/me', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const current = req.dbUser!;
    const name = req.body?.name !== undefined ? String(req.body.name).trim() : current.name;
    const mobile =
      req.body?.mobile !== undefined ? String(req.body.mobile).replace(/\D/g, '') : current.mobile;
    const email =
      req.body?.email !== undefined ? String(req.body.email).trim().toLowerCase() : current.email;

    if (name.length < 2) {
      res.status(400).json({error: 'Name must be at least 2 characters.'});
      return;
    }
    if (mobile && !/^[6-9]\d{9}$/.test(mobile)) {
      res.status(400).json({error: 'Enter a valid 10-digit Indian mobile number.'});
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({error: 'Enter a valid email address.'});
      return;
    }

    const firstName = extractFirstName(name);
    const [updated] = await db
      .update(users)
      .set({name, firstName, mobile, email})
      .where(eq(users.id, current.id))
      .returning();

    await db
      .update(bookings)
      .set({customerName: name, customerFirstName: firstName, customerMobile: mobile, customerEmail: email})
      .where(eq(bookings.customerId, current.id));

    res.json({user: mapUser(updated)});
  } catch (err) {
    console.error('Update profile failed:', err);
    res.status(500).json({error: 'Unable to update profile.'});
  }
});

app.patch('/api/me/preferences', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const current = req.dbUser!;
    const themePreference = req.body?.themePreference ?? current.themePreference;
    const accentPreference = req.body?.accentPreference ?? current.accentPreference;
    const prefs = req.body?.notificationPrefs;

    const [updated] = await db
      .update(users)
      .set({
        themePreference,
        accentPreference,
        notifyBookingUpdates: prefs?.bookingUpdates ?? current.notifyBookingUpdates,
        notifyOffers: prefs?.offers ?? current.notifyOffers,
        notifyReminders: prefs?.reminders ?? current.notifyReminders,
      })
      .where(eq(users.id, current.id))
      .returning();

    res.json({user: mapUser(updated)});
  } catch (err) {
    console.error('Update preferences failed:', err);
    res.status(500).json({error: 'Unable to save preferences.'});
  }
});

app.get('/api/my/bookings', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(bookings)
      .where(eq(bookings.customerId, req.dbUser!.id))
      .orderBy(desc(bookings.date), asc(bookings.startMinutes));
    res.json({bookings: rows.map(mapBooking)});
  } catch (err) {
    console.error('Fetch customer bookings failed:', err);
    res.status(500).json({error: 'Unable to load your bookings.'});
  }
});

// Create customer booking + trigger Admin mobile SMS/WhatsApp notification immediately
app.post('/api/bookings', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const user = req.dbUser!;
    const settingsRow = await getSettingsRow();
    const settingsObj = mapSettings(settingsRow);

    const serviceId = String(req.body?.serviceId || '');
    const date = String(req.body?.date || '');
    const startMinutes = Number(req.body?.startMinutes);
    const offerCode = req.body?.offerCode ? String(req.body.offerCode).trim().toUpperCase() : '';
    const paymentMethod: PaymentMethod = req.body?.paymentMethod === 'upi' ? 'upi' : 'cash';
    const utrNumber = String(req.body?.utrNumber || '').trim().toUpperCase();
    const notes = String(req.body?.notes || '').trim();
    const customerName = String(req.body?.customerName || user.name).trim();
    const customerMobile = String(req.body?.customerMobile || user.mobile).replace(/\D/g, '');
    const customerEmail = String(req.body?.customerEmail || user.email).trim().toLowerCase();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(startMinutes)) {
      res.status(400).json({error: 'Please select a valid date and time slot.'});
      return;
    }

    const [service] = await db.select().from(services).where(eq(services.id, serviceId)).limit(1);
    if (!service || !service.active) {
      res.status(400).json({error: 'Selected service is unavailable.'});
      return;
    }

    if (paymentMethod === 'upi') {
      if (!isValidUpiId(settingsRow.upiId)) {
        res.status(400).json({error: 'UPI payments are disabled until the salon sets a UPI ID.'});
        return;
      }
      if (utrNumber.length < 6) {
        res.status(400).json({error: 'Please enter a valid UPI UTR / reference number (min 6 characters).'});
        return;
      }
    }

    // Validate slot availability atomically against DB state
    const [existingBkgs, holRows, blkRows] = await Promise.all([
      db.select().from(bookings).where(eq(bookings.date, date)),
      db.select().from(holidays).where(eq(holidays.date, date)),
      db.select().from(blockedTimes).where(eq(blockedTimes.date, date)),
    ]);

    const {holiday, lunchBreak, slots} = buildSlotsForDate({
      date,
      durationMinutes: service.durationMinutes,
      settings: settingsObj,
      bookings: existingBkgs.map(mapBooking),
      holidays: holRows,
      blockedTimes: blkRows,
    });
    if (holiday) {
      res.status(409).json({error: `${settingsObj.brandName} is closed on this date (${holiday.reason}).`});
      return;
    }
    if (
      lunchBreak.enabled &&
      rangesOverlap(
        startMinutes,
        startMinutes + service.durationMinutes,
        lunchBreak.startMinutes,
        lunchBreak.endMinutes
      )
    ) {
      res.status(409).json({
        error: `${formatTimeRangeHHMM(lunchBreak.startTime, lunchBreak.endTime)} is reserved for ${lunchBreak.label}. Please choose a morning or evening slot.`,
      });
      return;
    }
    const match = slots.find((sl) => sl.startMinutes === startMinutes);
    if (!match || match.state !== 'free') {
      res.status(409).json({error: 'This slot is no longer available. Please choose another free slot.'});
      return;
    }

    // Server-side offer calculation
    let discountAmount = 0;
    let appliedCode: string | null = null;
    if (offerCode) {
      const [offer] = await db.select().from(offers).where(eq(offers.code, offerCode)).limit(1);
      const today = getNowIST().date;
      if (
        offer &&
        offer.active &&
        (!offer.validUntil || offer.validUntil >= today) &&
        (offer.applicableServiceId === 'all' || offer.applicableServiceId === service.id)
      ) {
        discountAmount = Math.round((service.price * offer.discountPercent) / 100);
        appliedCode = offer.code;
      }
    }

    const finalAmount = Math.max(0, service.price - discountAmount);
    const ref = await nextReference();
    const id = uid('bkg');
    const nowIso = new Date().toISOString();

    const [created] = await db
      .insert(bookings)
      .values({
        id,
        reference: ref,
        customerId: user.id,
        customerName: customerName || user.name,
        customerFirstName: extractFirstName(customerName || user.name),
        customerMobile: customerMobile || user.mobile || '',
        customerEmail: customerEmail || user.email,
        isWalkIn: false,
        serviceId: service.id,
        serviceName: service.name,
        date,
        startMinutes,
        endMinutes: startMinutes + service.durationMinutes,
        durationMinutes: service.durationMinutes,
        basePrice: service.price,
        discountAmount,
        finalAmount,
        offerCode: appliedCode,
        status: 'Pending',
        notes: notes || null,
        paymentMethod,
        paymentStatus: paymentMethod === 'upi' ? 'verification_pending' : 'unpaid',
        utrNumber: paymentMethod === 'upi' ? utrNumber : null,
        upiPaidAt: paymentMethod === 'upi' ? nowIso : null,
      })
      .returning();

    // Update saved mobile on user profile if missing
    if (!user.mobile && /^[6-9]\d{9}$/.test(customerMobile)) {
      await db.update(users).set({mobile: customerMobile}).where(eq(users.id, user.id));
    }

    const timeLabel = `${formatMinutesTo12h(startMinutes)} - ${formatMinutesTo12h(
      startMinutes + service.durationMinutes
    )}`;

    // In-app notifications
    await createNotificationForUser(user.id, {
      title: 'Booking Request Submitted',
      message: `Your ${service.name} request on ${date} at ${formatMinutesTo12h(startMinutes)} is Pending confirmation.`,
      type: 'booking',
      relatedBookingId: id,
    });

    await notifyAdminsInApp({
      title: `New Booking: ${created.customerFirstName}`,
      message: `${service.name} on ${date} at ${formatMinutesTo12h(startMinutes)} · ${
        paymentMethod === 'upi' ? `UPI (UTR ${utrNumber})` : 'Cash at salon'
      }`,
      type: 'booking',
      relatedBookingId: id,
    });

    // Fire Admin mobile SMS/WhatsApp notification (non-blocking failure safety)
    const alertMsg =
      `Atul Salon: New booking request (${ref})!\n` +
      `Customer: ${created.customerName}${created.customerMobile ? ` (${created.customerMobile})` : ''}\n` +
      `Service: ${service.name} · ${settingsRow.currencySymbol}${finalAmount}\n` +
      `When: ${date}, ${timeLabel} IST\n` +
      `Payment: ${paymentMethod === 'upi' ? `UPI pending (UTR ${utrNumber})` : 'Cash at salon'}`;

    const alertResults = await dispatchAdminMobileAlert({
      bookingId: id,
      bookingReference: ref,
      recipientMobile: settingsRow.mobile,
      messageBody: alertMsg,
      enableSms: settingsRow.notifyAdminSms,
      enableWhatsapp: settingsRow.notifyAdminWhatsapp,
    }).catch((err) => {
      console.error('Admin mobile alert dispatch failed:', err);
      return [];
    });

    res.status(201).json({booking: mapBooking(created), adminAlertResults: alertResults});
  } catch (err) {
    console.error('Create booking failed:', err);
    res.status(500).json({error: 'Unable to submit booking. Please try again.'});
  }
});

app.post('/api/bookings/:id/cancel', requireAdminOrCustomerAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id;
    const isAdmin = Boolean(req.adminPrincipal);
    const settingsRow = await getSettingsRow();
    const [existing] = await db.select().from(bookings).where(eq(bookings.id, id)).limit(1);
    if (!existing) {
      res.status(404).json({error: 'Booking not found.'});
      return;
    }
    if (!isAdmin && (!req.dbUser || existing.customerId !== req.dbUser.id)) {
      res.status(403).json({error: 'You can only cancel your own bookings.'});
      return;
    }
    const check = canCustomerModifyBooking(mapBooking(existing), settingsRow.cancellationNoticeHours);
    if (!isAdmin && !check.allowed) {
      res.status(400).json({error: check.reason || 'Cancellation window has passed.'});
      return;
    }
    const [updated] = await db
      .update(bookings)
      .set({status: 'Cancelled', updatedAt: new Date()})
      .where(eq(bookings.id, id))
      .returning();

    await notifyAdminsInApp({
      title: `Cancelled: ${existing.customerFirstName}`,
      message: `${existing.serviceName} (${existing.date} · ${formatMinutesTo12h(existing.startMinutes)}) was cancelled.`,
      type: 'booking',
      relatedBookingId: id,
    });

    res.json({booking: mapBooking(updated)});
  } catch (err) {
    console.error('Cancel booking failed:', err);
    res.status(500).json({error: 'Unable to cancel booking.'});
  }
});

app.post('/api/bookings/:id/reschedule', requireAdminOrCustomerAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id;
    const newDate = String(req.body?.newDate || '');
    const newStartMinutes = Number(req.body?.newStartMinutes);
    const isAdmin = Boolean(req.adminPrincipal);

    const settingsRow = await getSettingsRow();
    const [existing] = await db.select().from(bookings).where(eq(bookings.id, id)).limit(1);
    if (!existing) {
      res.status(404).json({error: 'Booking not found.'});
      return;
    }
    if (!isAdmin && (!req.dbUser || existing.customerId !== req.dbUser.id)) {
      res.status(403).json({error: 'You can only reschedule your own bookings.'});
      return;
    }
    if (!isAdmin) {
      const check = canCustomerModifyBooking(mapBooking(existing), settingsRow.cancellationNoticeHours);
      if (!check.allowed) {
        res.status(400).json({error: check.reason || 'Cannot reschedule now.'});
        return;
      }
    }

    const [dayBkgs, holRows, blkRows] = await Promise.all([
      db.select().from(bookings).where(eq(bookings.date, newDate)),
      db.select().from(holidays).where(eq(holidays.date, newDate)),
      db.select().from(blockedTimes).where(eq(blockedTimes.date, newDate)),
    ]);

    const {holiday, lunchBreak, slots} = buildSlotsForDate({
      date: newDate,
      durationMinutes: existing.durationMinutes,
      settings: mapSettings(settingsRow),
      bookings: dayBkgs.map(mapBooking),
      holidays: holRows,
      blockedTimes: blkRows,
      excludeBookingId: existing.id,
      allowPastForWalkIn: isAdmin,
    });
    if (holiday) {
      res.status(409).json({error: `${settingsRow.brandName} is closed on ${newDate} (${holiday.reason}).`});
      return;
    }
    if (
      lunchBreak.enabled &&
      rangesOverlap(
        newStartMinutes,
        newStartMinutes + existing.durationMinutes,
        lunchBreak.startMinutes,
        lunchBreak.endMinutes
      )
    ) {
      res.status(409).json({
        error: `${formatTimeRangeHHMM(lunchBreak.startTime, lunchBreak.endTime)} is reserved for ${lunchBreak.label}. Please choose another slot.`,
      });
      return;
    }
    const match = slots.find((sl) => sl.startMinutes === newStartMinutes);
    if (!match || match.state !== 'free') {
      res.status(409).json({error: 'Selected time slot is unavailable for full service duration.'});
      return;
    }

    const [updated] = await db
      .update(bookings)
      .set({
        date: newDate,
        startMinutes: newStartMinutes,
        endMinutes: newStartMinutes + existing.durationMinutes,
        status: !isAdmin && existing.status === 'Confirmed' ? 'Pending' : existing.status,
        updatedAt: new Date(),
      })
      .where(eq(bookings.id, id))
      .returning();

    if (existing.customerId) {
      await createNotificationForUser(existing.customerId, {
        title: 'Booking Rescheduled',
        message: `${existing.serviceName} moved to ${newDate} at ${formatMinutesTo12h(newStartMinutes)}.`,
        type: 'booking',
        relatedBookingId: id,
      });
    }

    res.json({booking: mapBooking(updated)});
  } catch (err) {
    console.error('Reschedule booking failed:', err);
    res.status(500).json({error: 'Unable to reschedule booking.'});
  }
});

app.get('/api/notifications', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, req.dbUser!.id))
      .orderBy(desc(notifications.createdAt))
      .limit(100);
    res.json({
      notifications: rows.map((n) => ({
        id: n.id,
        userId: String(n.userId),
        title: n.title,
        message: n.message,
        type: n.type,
        read: n.read,
        relatedBookingId: n.relatedBookingId ?? undefined,
        createdAt: n.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    console.error('Fetch notifications failed:', err);
    res.status(500).json({error: 'Unable to load notifications.'});
  }
});

app.post('/api/notifications/:id/read', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    await db
      .update(notifications)
      .set({read: true})
      .where(and(eq(notifications.id, req.params.id), eq(notifications.userId, req.dbUser!.id)));
    res.json({ok: true});
  } catch {
    res.status(500).json({error: 'Unable to update notification.'});
  }
});

app.post('/api/notifications/read-all', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    await db
      .update(notifications)
      .set({read: true})
      .where(eq(notifications.userId, req.dbUser!.id));
    res.json({ok: true});
  } catch {
    res.status(500).json({error: 'Unable to update notifications.'});
  }
});

// --------------------------------------------------------------------------
// ADMIN-ONLY ENDPOINTS
// --------------------------------------------------------------------------

app.get('/api/admin/bootstrap', requireAdminAuth, async (_req: AuthRequest, res: Response) => {
  try {
    const settingsRow = await getSettingsRow();
    const [bkgRows, srvRows, offRows, galRows, custRows, holRows, blkRows, alertRows] =
      await Promise.all([
        db.select().from(bookings).orderBy(desc(bookings.date), asc(bookings.startMinutes)),
        db.select().from(services).orderBy(asc(services.displayOrder), asc(services.name)),
        db.select().from(offers),
        db.select().from(galleryItems).orderBy(desc(galleryItems.createdAt)),
        db.select().from(users).where(eq(users.role, 'customer')).orderBy(asc(users.name)),
        db.select().from(holidays).orderBy(asc(holidays.date)),
        db.select().from(blockedTimes).orderBy(asc(blockedTimes.date), asc(blockedTimes.startMinutes)),
        db.select().from(adminMobileAlerts).orderBy(desc(adminMobileAlerts.createdAt)).limit(50),
      ]);

    res.json({
      settings: mapSettings(settingsRow),
      bookings: bkgRows.map(mapBooking),
      services: srvRows,
      offers: offRows.map((o) => ({...o, validUntil: o.validUntil ?? undefined})),
      gallery: galRows.map((g) => ({
        ...g,
        imageUrl: g.imageUrl ?? undefined,
        createdAt: g.createdAt.toISOString(),
      })),
      customers: custRows.map(mapUser),
      holidays: holRows,
      blockedTimes: blkRows,
      mobileAlerts: alertRows.map((a) => ({...a, createdAt: a.createdAt.toISOString()})),
      alertProviders: getMobileAlertProviderStatus(),
    });
  } catch (err) {
    console.error('Admin bootstrap failed:', err);
    res.status(500).json({error: 'Unable to load admin data.'});
  }
});

app.post('/api/admin/walk-in', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const settingsRow = await getSettingsRow();
    const serviceId = String(req.body?.serviceId || '');
    const customerName = String(req.body?.customerName || '').trim();
    const customerMobile = String(req.body?.customerMobile || '0000000000').replace(/\D/g, '');
    const date = String(req.body?.date || '');
    const startMinutes = Number(req.body?.startMinutes);
    const paymentMethod: PaymentMethod = req.body?.paymentMethod === 'upi' ? 'upi' : 'cash';

    if (!customerName || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(startMinutes)) {
      res.status(400).json({error: 'Please fill guest name, date, and slot.'});
      return;
    }

    const [service] = await db.select().from(services).where(eq(services.id, serviceId)).limit(1);
    if (!service) {
      res.status(400).json({error: 'Service not found.'});
      return;
    }

    const [dayBkgs, holRows, blkRows] = await Promise.all([
      db.select().from(bookings).where(eq(bookings.date, date)),
      db.select().from(holidays).where(eq(holidays.date, date)),
      db.select().from(blockedTimes).where(eq(blockedTimes.date, date)),
    ]);

    const {lunchBreak, slots} = buildSlotsForDate({
      date,
      durationMinutes: service.durationMinutes,
      settings: mapSettings(settingsRow),
      bookings: dayBkgs.map(mapBooking),
      holidays: holRows,
      blockedTimes: blkRows,
      allowPastForWalkIn: true,
    });
    if (
      lunchBreak.enabled &&
      rangesOverlap(
        startMinutes,
        startMinutes + service.durationMinutes,
        lunchBreak.startMinutes,
        lunchBreak.endMinutes
      )
    ) {
      res.status(409).json({
        error: `${formatTimeRangeHHMM(lunchBreak.startTime, lunchBreak.endTime)} is reserved for ${lunchBreak.label}. Please choose another slot.`,
      });
      return;
    }
    const match = slots.find((sl) => sl.startMinutes === startMinutes);
    if (!match || match.state !== 'free') {
      res.status(409).json({error: 'Slot unavailable for walk-in.'});
      return;
    }

    const ref = await nextReference();
    const [created] = await db
      .insert(bookings)
      .values({
        id: uid('bkg'),
        reference: ref,
        customerId: null,
        customerName,
        customerFirstName: extractFirstName(customerName),
        customerMobile,
        customerEmail: '',
        isWalkIn: true,
        serviceId: service.id,
        serviceName: service.name,
        date,
        startMinutes,
        endMinutes: startMinutes + service.durationMinutes,
        durationMinutes: service.durationMinutes,
        basePrice: service.price,
        discountAmount: 0,
        finalAmount: service.price,
        status: 'Confirmed',
        paymentMethod,
        paymentStatus: 'unpaid',
      })
      .returning();

    res.status(201).json({booking: mapBooking(created)});
  } catch (err) {
    console.error('Walk-in creation failed:', err);
    res.status(500).json({error: 'Unable to add walk-in booking.'});
  }
});

app.post('/api/admin/bookings/:id/status', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id;
    const status = String(req.body?.status || '') as BookingStatus;
    const rejectionReason = String(req.body?.rejectionReason || '').trim();
    if (status === 'Rejected' && !rejectionReason) {
      res.status(400).json({error: 'Please provide a rejection reason.'});
      return;
    }
    const [existing] = await db.select().from(bookings).where(eq(bookings.id, id)).limit(1);
    if (!existing) {
      res.status(404).json({error: 'Booking not found.'});
      return;
    }

    const nextPaymentStatus =
      status === 'Completed' && existing.paymentMethod === 'cash' && existing.paymentStatus === 'unpaid'
        ? 'paid'
        : existing.paymentStatus;

    const [updated] = await db
      .update(bookings)
      .set({
        status,
        rejectionReason: status === 'Rejected' ? rejectionReason : existing.rejectionReason,
        paymentStatus: nextPaymentStatus,
        updatedAt: new Date(),
      })
      .where(eq(bookings.id, id))
      .returning();

    if (existing.customerId) {
      let title = `Booking ${status}`;
      let message = `Your ${existing.serviceName} (${existing.date} · ${formatMinutesTo12h(existing.startMinutes)}) is now ${status}.`;
      if (status === 'Confirmed') {
        title = 'Booking Confirmed';
        message = `Atul confirmed your ${existing.serviceName} on ${existing.date} at ${formatMinutesTo12h(existing.startMinutes)}.`;
      } else if (status === 'Rejected') {
        title = 'Booking Request Declined';
        message = `Your request for ${existing.date} at ${formatMinutesTo12h(existing.startMinutes)} could not be accepted. Reason: ${rejectionReason}`;
      }
      await createNotificationForUser(existing.customerId, {
        title,
        message,
        type: 'booking',
        relatedBookingId: id,
      });
    }

    res.json({booking: mapBooking(updated)});
  } catch (err) {
    console.error('Update booking status failed:', err);
    res.status(500).json({error: 'Unable to update booking status.'});
  }
});

app.post('/api/admin/bookings/:id/payment', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id;
    const paymentStatus = String(req.body?.paymentStatus || '') as PaymentStatus;
    const settingsRow = await getSettingsRow();
    const [existing] = await db.select().from(bookings).where(eq(bookings.id, id)).limit(1);
    if (!existing) {
      res.status(404).json({error: 'Booking not found.'});
      return;
    }
    const [updated] = await db
      .update(bookings)
      .set({paymentStatus, updatedAt: new Date()})
      .where(eq(bookings.id, id))
      .returning();

    if (existing.customerId && paymentStatus === 'paid') {
      await createNotificationForUser(existing.customerId, {
        title: 'Payment Verified',
        message: `Your ${existing.paymentMethod.toUpperCase()} payment of ${settingsRow.currencySymbol}${existing.finalAmount} for ${existing.reference} is verified.`,
        type: 'payment',
        relatedBookingId: id,
      });
    }
    res.json({booking: mapBooking(updated)});
  } catch (err) {
    console.error('Update payment failed:', err);
    res.status(500).json({error: 'Unable to update payment status.'});
  }
});

app.post('/api/admin/services', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = req.body?.id ? String(req.body.id) : uid('srv');
    const name = String(req.body?.name || '').trim();
    const category = String(req.body?.category || 'Hair');
    const description = String(req.body?.description || '').trim();
    const price = Number(req.body?.price);
    const durationMinutes = Number(req.body?.durationMinutes);
    const active = req.body?.active !== false;
    const displayOrder = Number(req.body?.displayOrder || 1);

    if (!name || Number.isNaN(price) || price < 0 || Number.isNaN(durationMinutes) || durationMinutes < 10) {
      res.status(400).json({error: 'Provide valid service name, price, and duration (min 10 min).'});
      return;
    }

    const [saved] = await db
      .insert(services)
      .values({id, name, category, description, price, durationMinutes, active, displayOrder})
      .onConflictDoUpdate({
        target: services.id,
        set: {name, category, description, price, durationMinutes, active, displayOrder},
      })
      .returning();

    res.json({service: saved});
  } catch (err) {
    console.error('Save service failed:', err);
    res.status(500).json({error: 'Unable to save service.'});
  }
});

app.delete('/api/admin/services/:id', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    await db.delete(services).where(eq(services.id, req.params.id));
    res.json({ok: true});
  } catch {
    res.status(500).json({error: 'Unable to delete service.'});
  }
});

app.post('/api/admin/offers', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = req.body?.id ? String(req.body.id) : uid('off');
    const code = String(req.body?.code || '').trim().toUpperCase();
    const title = String(req.body?.title || '').trim();
    const description = String(req.body?.description || '').trim();
    const discountPercent = Number(req.body?.discountPercent);
    const applicableServiceId = String(req.body?.applicableServiceId || 'all');
    const active = req.body?.active !== false;
    const validUntil = req.body?.validUntil ? String(req.body.validUntil) : null;

    if (!code || !title || Number.isNaN(discountPercent) || discountPercent <= 0 || discountPercent > 90) {
      res.status(400).json({error: 'Provide valid code, title, and discount (1–90%).'});
      return;
    }

    const [saved] = await db
      .insert(offers)
      .values({id, code, title, description, discountPercent, applicableServiceId, active, validUntil})
      .onConflictDoUpdate({
        target: offers.id,
        set: {code, title, description, discountPercent, applicableServiceId, active, validUntil},
      })
      .returning();

    res.json({offer: {...saved, validUntil: saved.validUntil ?? undefined}});
  } catch (err) {
    console.error('Save offer failed:', err);
    res.status(500).json({error: 'Unable to save offer.'});
  }
});

app.delete('/api/admin/offers/:id', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    await db.delete(offers).where(eq(offers.id, req.params.id));
    res.json({ok: true});
  } catch {
    res.status(500).json({error: 'Unable to delete offer.'});
  }
});

app.post('/api/admin/holidays', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const date = String(req.body?.date || '');
    const reason = String(req.body?.reason || 'Salon Holiday').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      res.status(400).json({error: 'Select a valid holiday date.'});
      return;
    }
    const [created] = await db.insert(holidays).values({id: uid('hol'), date, reason}).returning();
    res.status(201).json({holiday: created});
  } catch (err) {
    console.error('Add holiday failed:', err);
    res.status(409).json({error: 'Holiday already exists for this date.'});
  }
});

app.delete('/api/admin/holidays/:id', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    await db.delete(holidays).where(eq(holidays.id, req.params.id));
    res.json({ok: true});
  } catch {
    res.status(500).json({error: 'Unable to remove holiday.'});
  }
});

app.post('/api/admin/blocked-times', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const date = String(req.body?.date || '');
    const startMinutes = Number(req.body?.startMinutes);
    const endMinutes = Number(req.body?.endMinutes);
    const reason = String(req.body?.reason || 'Unavailable').trim();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || endMinutes <= startMinutes) {
      res.status(400).json({error: 'Provide valid date and time range.'});
      return;
    }
    const dayBlocks = await db.select().from(blockedTimes).where(eq(blockedTimes.date, date));
    if (dayBlocks.some((bl) => rangesOverlap(startMinutes, endMinutes, bl.startMinutes, bl.endMinutes))) {
      res.status(409).json({error: 'This window overlaps an existing blocked range.'});
      return;
    }
    const [created] = await db
      .insert(blockedTimes)
      .values({id: uid('blk'), date, startMinutes, endMinutes, reason})
      .returning();
    res.status(201).json({blockedTime: created});
  } catch (err) {
    console.error('Add blocked time failed:', err);
    res.status(500).json({error: 'Unable to add blocked window.'});
  }
});

app.delete('/api/admin/blocked-times/:id', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    await db.delete(blockedTimes).where(eq(blockedTimes.id, req.params.id));
    res.json({ok: true});
  } catch {
    res.status(500).json({error: 'Unable to remove blocked window.'});
  }
});

app.post('/api/admin/gallery', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = req.body?.id ? String(req.body.id) : uid('gal');
    const title = String(req.body?.title || '').trim();
    const category = String(req.body?.category || 'Haircuts');
    const caption = String(req.body?.caption || '').trim();
    const imageUrl = req.body?.imageUrl ? String(req.body.imageUrl) : null;
    const lookbookStyle = String(req.body?.lookbookStyle || 'shear');
    const visible = req.body?.visible !== false;

    if (!title) {
      res.status(400).json({error: 'Title is required.'});
      return;
    }

    const [saved] = await db
      .insert(galleryItems)
      .values({id, title, category, caption, imageUrl, lookbookStyle, visible})
      .onConflictDoUpdate({
        target: galleryItems.id,
        set: {title, category, caption, imageUrl, lookbookStyle, visible},
      })
      .returning();

    res.json({
      item: {...saved, imageUrl: saved.imageUrl ?? undefined, createdAt: saved.createdAt.toISOString()},
    });
  } catch (err) {
    console.error('Save gallery item failed:', err);
    res.status(500).json({error: 'Unable to save gallery item.'});
  }
});

app.delete('/api/admin/gallery/:id', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    await db.delete(galleryItems).where(eq(galleryItems.id, req.params.id));
    res.json({ok: true});
  } catch {
    res.status(500).json({error: 'Unable to delete gallery item.'});
  }
});

app.patch('/api/admin/settings', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const current = await getSettingsRow();
    const rawUpi = req.body?.upiId !== undefined ? String(req.body.upiId).trim() : current.upiId;
    if (rawUpi && !isValidUpiId(rawUpi)) {
      res.status(400).json({error: 'Enter a valid UPI ID (e.g. atultathe@okaxis), or leave blank to switch off UPI.'});
      return;
    }
    const mobile =
      req.body?.mobile !== undefined ? String(req.body.mobile).replace(/\D/g, '') : current.mobile;

    const nextBrandName =
      req.body?.brandName !== undefined
        ? String(req.body.brandName).trim().slice(0, 60) || current.brandName
        : current.brandName;

    const nextWeekdayOpen = req.body?.weekdayHours?.openTime ?? current.weekdayOpen;
    const nextWeekdayClose = req.body?.weekdayHours?.closeTime ?? current.weekdayClose;
    const nextWeekendOpen = req.body?.weekendHours?.openTime ?? current.weekendOpen;
    const nextWeekendClose = req.body?.weekendHours?.closeTime ?? current.weekendClose;

    const hhmmRe = /^\d{2}:\d{2}$/;
    if (
      !hhmmRe.test(nextWeekdayOpen) ||
      !hhmmRe.test(nextWeekdayClose) ||
      parseTimeHHMM(nextWeekdayClose) <= parseTimeHHMM(nextWeekdayOpen)
    ) {
      res.status(400).json({error: 'Weekday closing time must be after opening time.'});
      return;
    }
    if (
      !hhmmRe.test(nextWeekendOpen) ||
      !hhmmRe.test(nextWeekendClose) ||
      parseTimeHHMM(nextWeekendClose) <= parseTimeHHMM(nextWeekendOpen)
    ) {
      res.status(400).json({error: 'Weekend closing time must be after opening time.'});
      return;
    }

    const currentLunch = getLunchBreakInfo(mapSettings(current));
    const nextLunchEnabled =
      req.body?.lunchBreak?.enabled !== undefined
        ? Boolean(req.body.lunchBreak.enabled)
        : current.lunchBreakEnabled;
    const nextLunchStart =
      req.body?.lunchBreak?.startTime !== undefined
        ? String(req.body.lunchBreak.startTime).trim()
        : current.lunchBreakStart || currentLunch.startTime;
    const nextLunchEnd =
      req.body?.lunchBreak?.endTime !== undefined
        ? String(req.body.lunchBreak.endTime).trim()
        : current.lunchBreakEnd || currentLunch.endTime;
    const nextLunchLabel =
      req.body?.lunchBreak?.label !== undefined
        ? String(req.body.lunchBreak.label).trim().slice(0, 60) || 'Lunch & Rest Time'
        : current.lunchBreakLabel || 'Lunch & Rest Time';

    if (
      nextLunchEnabled &&
      (!hhmmRe.test(nextLunchStart) ||
        !hhmmRe.test(nextLunchEnd) ||
        parseTimeHHMM(nextLunchEnd) <= parseTimeHHMM(nextLunchStart))
    ) {
      res.status(400).json({error: 'Break end time must be after break start time.'});
      return;
    }

    const [updated] = await db
      .update(salonSettings)
      .set({
        brandName: nextBrandName,
        upiPayeeName: nextBrandName,
        ownerName: req.body?.ownerName !== undefined ? String(req.body.ownerName).trim() : current.ownerName,
        mobile,
        address: req.body?.address !== undefined ? String(req.body.address).trim() : current.address,
        weekdayOpen: nextWeekdayOpen,
        weekdayClose: nextWeekdayClose,
        weekendOpen: nextWeekendOpen,
        weekendClose: nextWeekendClose,
        lunchBreakEnabled: nextLunchEnabled,
        lunchBreakStart: nextLunchStart,
        lunchBreakEnd: nextLunchEnd,
        lunchBreakLabel: nextLunchLabel,
        slotIntervalMinutes:
          req.body?.slotIntervalMinutes !== undefined
            ? Number(req.body.slotIntervalMinutes)
            : current.slotIntervalMinutes,
        cancellationNoticeHours:
          req.body?.cancellationNoticeHours !== undefined
            ? Number(req.body.cancellationNoticeHours)
            : current.cancellationNoticeHours,
        upiId: rawUpi,
        notifyAdminSms:
          req.body?.notifyAdminSms !== undefined ? Boolean(req.body.notifyAdminSms) : current.notifyAdminSms,
        notifyAdminWhatsapp:
          req.body?.notifyAdminWhatsapp !== undefined
            ? Boolean(req.body.notifyAdminWhatsapp)
            : current.notifyAdminWhatsapp,
        updatedAt: new Date(),
      })
      .where(eq(salonSettings.id, 1))
      .returning();

    res.json({settings: mapSettings(updated)});
  } catch (err) {
    console.error('Update settings failed:', err);
    res.status(500).json({error: 'Unable to save settings.'});
  }
});

// Admin mobile notification alert endpoints
app.get('/api/admin/alerts', requireAdminAuth, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(adminMobileAlerts)
      .orderBy(desc(adminMobileAlerts.createdAt))
      .limit(50);
    res.json({
      alerts: rows.map((a) => ({...a, createdAt: a.createdAt.toISOString()})),
      providers: getMobileAlertProviderStatus(),
    });
  } catch (err) {
    console.error('Fetch alerts failed:', err);
    res.status(500).json({error: 'Unable to load alert log.'});
  }
});

app.post('/api/admin/alerts/test', requireAdminAuth, async (_req: AuthRequest, res: Response) => {
  try {
    const settingsRow = await getSettingsRow();
    const messageBody =
      `Atul Salon TEST alert: Mobile booking notifications are wired to +91${settingsRow.mobile}. ` +
      `You will receive an alert here whenever a customer requests a new slot.`;
    const results = await dispatchAdminMobileAlert({
      bookingId: null,
      bookingReference: 'TEST',
      recipientMobile: settingsRow.mobile,
      messageBody,
      enableSms: settingsRow.notifyAdminSms,
      enableWhatsapp: settingsRow.notifyAdminWhatsapp,
    });
    res.json({results, providers: getMobileAlertProviderStatus()});
  } catch (err) {
    console.error('Test alert failed:', err);
    res.status(500).json({error: 'Could not send test alert.'});
  }
});

// Admin-only full snapshot for Excel (.xlsx) backup export
app.get('/api/admin/export-snapshot', requireAdminAuth, async (_req: AuthRequest, res: Response) => {
  try {
    const settingsRow = await getSettingsRow();
    const [bkgRows, srvRows, offRows, userRows, holRows, blkRows, galRows] = await Promise.all([
      db.select().from(bookings).orderBy(desc(bookings.date), asc(bookings.startMinutes)),
      db.select().from(services).orderBy(asc(services.displayOrder)),
      db.select().from(offers),
      db.select().from(users),
      db.select().from(holidays).orderBy(asc(holidays.date)),
      db.select().from(blockedTimes).orderBy(asc(blockedTimes.date)),
      db.select().from(galleryItems),
    ]);
    res.json({
      version: 1,
      settings: mapSettings(settingsRow),
      services: srvRows,
      offers: offRows.map((o) => ({...o, validUntil: o.validUntil ?? undefined})),
      users: userRows.map((u) => ({...mapUser(u), passwordHash: ''})),
      bookings: bkgRows.map(mapBooking),
      holidays: holRows,
      blockedTimes: blkRows,
      gallery: galRows.map((g) => ({
        ...g,
        imageUrl: g.imageUrl ?? undefined,
        createdAt: g.createdAt.toISOString(),
      })),
      notifications: [],
    });
  } catch (err) {
    console.error('Export snapshot failed:', err);
    res.status(500).json({error: 'Unable to export backup data.'});
  }
});

// --------------------------------------------------------------------------
// Static & Vite Dev Middleware (mounted AFTER all /api/* routes)
// --------------------------------------------------------------------------

const PORT = Number(process.env['PORT'] || 3000);
const isProd = process.env['NODE_ENV'] === 'production';

async function startServer() {
  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({error: 'API route not found.'});
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Atul Salon server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
