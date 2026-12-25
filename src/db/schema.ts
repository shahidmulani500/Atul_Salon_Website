import {sql} from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const salonSettings = pgTable('salon_settings', {
  id: integer('id').primaryKey(),
  brandName: text('brand_name').notNull(),
  ownerName: text('owner_name').notNull(),
  mobile: text('mobile').notNull(),
  address: text('address').notNull(),
  currencySymbol: text('currency_symbol').notNull().default('₹'),
  timezone: text('timezone').notNull().default('Asia/Kolkata'),
  weekdayOpen: text('weekday_open').notNull().default('09:00'),
  weekdayClose: text('weekday_close').notNull().default('22:00'),
  weekendOpen: text('weekend_open').notNull().default('09:00'),
  weekendClose: text('weekend_close').notNull().default('22:30'),
  lunchBreakEnabled: boolean('lunch_break_enabled').notNull().default(true),
  lunchBreakStart: text('lunch_break_start').notNull().default('14:00'),
  lunchBreakEnd: text('lunch_break_end').notNull().default('17:00'),
  lunchBreakLabel: text('lunch_break_label').notNull().default('Lunch & Rest Time'),
  slotIntervalMinutes: integer('slot_interval_minutes').notNull().default(15),
  cancellationNoticeHours: integer('cancellation_notice_hours').notNull().default(2),
  upiId: text('upi_id').notNull().default(''),
  upiPayeeName: text('upi_payee_name').notNull().default('Salon'),
  logoUrl: text('logo_url').notNull().default('/assets/aistudio/barber_8d27f3a7.jpeg'),
  maxAdvanceDays: integer('max_advance_days').notNull().default(30),
  notifyAdminSms: boolean('notify_admin_sms').notNull().default(true),
  notifyAdminWhatsapp: boolean('notify_admin_whatsapp').notNull().default(true),
  autoAcceptBookings: boolean('auto_accept_bookings').notNull().default(false),
  googleSheetId: text('google_sheet_id').notNull().default(''),
  googleSheetTitle: text('google_sheet_title').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID
  name: text('name').notNull(),
  firstName: text('first_name').notNull(),
  mobile: text('mobile').notNull().default(''),
  email: text('email').notNull(),
  passwordHash: text('password_hash'), // nullable for Google-only accounts; scrypt$<salt>$<hash> for email signup
  role: text('role').notNull().default('customer'), // 'customer' | 'admin'
  themePreference: text('theme_preference').notNull().default('light'),
  accentPreference: text('accent_preference').notNull().default('gold'),
  notifyBookingUpdates: boolean('notify_booking_updates').notNull().default(true),
  notifyOffers: boolean('notify_offers').notNull().default(true),
  notifyReminders: boolean('notify_reminders').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const services = pgTable('services', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  description: text('description').notNull(),
  price: integer('price').notNull(),
  durationMinutes: integer('duration_minutes').notNull(),
  active: boolean('active').notNull().default(true),
  displayOrder: integer('display_order').notNull().default(1),
});

export const offers = pgTable('offers', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  discountPercent: integer('discount_percent').notNull(),
  applicableServiceId: text('applicable_service_id').notNull().default('all'),
  active: boolean('active').notNull().default(true),
  validUntil: text('valid_until'),
});

export const bookings = pgTable('bookings', {
  id: text('id').primaryKey(),
  reference: text('reference').notNull().unique(),
  customerId: integer('customer_id').references(() => users.id, {onDelete: 'set null'}),
  customerName: text('customer_name').notNull(),
  customerFirstName: text('customer_first_name').notNull(),
  customerMobile: text('customer_mobile').notNull(),
  customerEmail: text('customer_email').notNull().default(''),
  isWalkIn: boolean('is_walk_in').notNull().default(false),
  serviceId: text('service_id').notNull(),
  serviceName: text('service_name').notNull(),
  date: text('date').notNull(), // YYYY-MM-DD (IST)
  startMinutes: integer('start_minutes').notNull(),
  endMinutes: integer('end_minutes').notNull(),
  durationMinutes: integer('duration_minutes').notNull(),
  basePrice: integer('base_price').notNull(),
  discountAmount: integer('discount_amount').notNull().default(0),
  finalAmount: integer('final_amount').notNull(),
  offerCode: text('offer_code'),
  status: text('status').notNull().default('Pending'),
  rejectionReason: text('rejection_reason'),
  notes: text('notes'),
  paymentMethod: text('payment_method').notNull().default('cash'),
  paymentStatus: text('payment_status').notNull().default('unpaid'),
  utrNumber: text('utr_number'),
  upiPaidAt: text('upi_paid_at'),
  alertStatus: text('alert_status').notNull().default('pending'),
  alertError: text('alert_error'),
  alertAttempts: integer('alert_attempts').notNull().default(0),
  lastAlertAt: timestamp('last_alert_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => [
  uniqueIndex('bookings_active_start_unique')
    .on(table.date, table.startMinutes)
    .where(sql`${table.status} IN ('Pending', 'Confirmed')`),
]);

export const holidays = pgTable('holidays', {
  id: text('id').primaryKey(),
  date: text('date').notNull().unique(),
  reason: text('reason').notNull(),
});

export const blockedTimes = pgTable('blocked_times', {
  id: text('id').primaryKey(),
  date: text('date').notNull(),
  startMinutes: integer('start_minutes').notNull(),
  endMinutes: integer('end_minutes').notNull(),
  reason: text('reason').notNull(),
});

export const galleryItems = pgTable('gallery_items', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  caption: text('caption').notNull(),
  imageUrl: text('image_url'),
  lookbookStyle: text('lookbook_style').notNull().default('shear'),
  visible: boolean('visible').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: text('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, {onDelete: 'cascade'}),
  title: text('title').notNull(),
  message: text('message').notNull(),
  type: text('type').notNull().default('booking'),
  read: boolean('read').notNull().default(false),
  relatedBookingId: text('related_booking_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const adminMobileAlerts = pgTable('admin_mobile_alerts', {
  id: text('id').primaryKey(),
  bookingId: text('booking_id'),
  bookingReference: text('booking_reference').notNull(),
  recipientMobile: text('recipient_mobile').notNull(),
  channel: text('channel').notNull(), // 'fast2sms' | 'twilio_sms' | 'twilio_whatsapp' | 'meta_whatsapp' | 'log'
  deliveryStatus: text('delivery_status').notNull(), // 'sent' | 'queued_no_provider' | 'failed'
  providerMessageId: text('provider_message_id'),
  messageBody: text('message_body').notNull(),
  errorDetail: text('error_detail'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const bookingActionTokens = pgTable('booking_action_tokens', {
  tokenHash: text('token_hash').primaryKey(), // SHA-256 hex of opaque qat_ mobile quick-action token
  bookingId: text('booking_id')
    .notNull()
    .references(() => bookings.id, {onDelete: 'cascade'}),
  expiresAt: timestamp('expires_at').notNull(),
  usedAt: timestamp('used_at'),
  actionTaken: text('action_taken'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const adminAccounts = pgTable('admin_accounts', {
  id: serial('id').primaryKey(),
  username: text('username').notNull().unique(),
  displayName: text('display_name').notNull().default('Salon Owner'),
  passwordHash: text('password_hash').notNull(), // scrypt$<saltHex>$<hashHex>
  role: text('role').notNull().default('admin'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const adminSessions = pgTable('admin_sessions', {
  tokenHash: text('token_hash').primaryKey(), // SHA-256 hex of opaque Bearer token
  adminAccountId: integer('admin_account_id').references(() => adminAccounts.id, {onDelete: 'cascade'}),
  username: text('username').notNull(),
  displayName: text('display_name').notNull(),
  source: text('source').notNull().default('database'), // 'database' | 'env'
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const customerSessions = pgTable('customer_sessions', {
  tokenHash: text('token_hash').primaryKey(), // SHA-256 hex of opaque usr_ Bearer token
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, {onDelete: 'cascade'}),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const passwordResetTokens = pgTable('password_reset_tokens', {
  tokenHash: text('token_hash').primaryKey(), // SHA-256 hex of opaque rst_ token
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, {onDelete: 'cascade'}),
  expiresAt: timestamp('expires_at').notNull(),
  usedAt: timestamp('used_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
