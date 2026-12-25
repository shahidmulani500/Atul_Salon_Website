export type ThemeMode = 'light' | 'dark' | 'system';

export type AccentKey = 'gold' | 'copper' | 'emerald' | 'slate' | 'rose';

export type UserRole = 'customer' | 'admin';

export type ServiceCategory = 'Hair' | 'Beard' | 'Combo' | 'Skin' | 'Spa' | 'Other';

export type BookingStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Completed'
  | 'Cancelled'
  | 'Rejected'
  | 'No-show';

export type PaymentMethod = 'cash' | 'upi';

export type PaymentStatus =
  | 'unpaid'
  | 'verification_pending'
  | 'paid'
  | 'refunded';

export type DayRangeHours = {
  openTime: string; // HH:mm 24-hour e.g. "09:00"
  closeTime: string; // HH:mm 24-hour e.g. "22:00"
};

export interface LunchBreakWindow {
  enabled: boolean;
  startTime: string; // HH:mm 24-hour e.g. "14:00"
  endTime: string; // HH:mm 24-hour e.g. "17:00"
  label: string; // e.g. "Lunch & Rest Time"
}

export interface SalonSettings {
  brandName: string;
  ownerName: string;
  mobile: string;
  address: string;
  currencySymbol: string;
  timezone: string;
  weekdayHours: DayRangeHours; // Mon-Fri
  weekendHours: DayRangeHours; // Sat-Sun
  lunchBreak?: LunchBreakWindow; // default 14:00 - 17:00 Lunch & Rest Time
  slotIntervalMinutes: number; // e.g. 15, 20, 30
  cancellationNoticeHours: number; // default 2
  upiId: string; // empty string keeps UPI switched off
  upiPayeeName: string;
  logoUrl?: string;
  maxAdvanceDays?: number;
  notifyAdminSms?: boolean;
  notifyAdminWhatsapp?: boolean;
  autoAcceptBookings?: boolean;
}

export interface AdminMobileAlertRecord {
  id: string;
  bookingId: string | null;
  bookingReference: string;
  recipientMobile: string;
  channel: string;
  deliveryStatus: 'sent' | 'queued_no_provider' | 'failed';
  providerMessageId?: string | null;
  messageBody: string;
  errorDetail?: string | null;
  createdAt: string;
}

export interface MobileAlertProviderStatus {
  fast2smsConfigured: boolean;
  twilioSmsConfigured: boolean;
  twilioWhatsappConfigured: boolean;
  metaWhatsappConfigured: boolean;
  whatsappWebhookReady?: boolean;
}

export interface ServiceItem {
  id: string;
  name: string;
  category: ServiceCategory;
  description: string;
  price: number;
  durationMinutes: number;
  active: boolean;
  displayOrder: number;
}

export interface OfferItem {
  id: string;
  code: string;
  title: string;
  description: string;
  discountPercent: number;
  applicableServiceId: string; // service id or 'all'
  active: boolean;
  validUntil?: string; // YYYY-MM-DD optional
}

export interface NotificationPrefs {
  bookingUpdates: boolean;
  offers: boolean;
  reminders: boolean;
}

export interface UserAccount {
  id: string;
  name: string;
  firstName: string;
  mobile: string;
  email: string;
  passwordHash: string; // demo local auth credential
  role: UserRole;
  createdAt: string;
  themePreference: ThemeMode;
  accentPreference: AccentKey;
  notificationPrefs: NotificationPrefs;
}

/** Public-safe user projection with zero private contact details */
export interface PublicUserSummary {
  id: string;
  name: string;
  firstName: string;
  mobile: string;
  email: string;
  role: UserRole;
  createdAt: string;
  themePreference: ThemeMode;
  accentPreference: AccentKey;
  notificationPrefs: NotificationPrefs;
}

export interface BookingRecord {
  id: string;
  reference: string; // e.g. AS-2412-01
  customerId: string | null; // null for walk-ins without account
  customerName: string;
  customerFirstName: string;
  customerMobile: string; // only visible to booking owner & admin
  customerEmail: string; // only visible to booking owner & admin
  isWalkIn: boolean;
  serviceId: string;
  serviceName: string;
  date: string; // YYYY-MM-DD in Asia/Kolkata
  startMinutes: number; // minutes from midnight IST
  endMinutes: number; // minutes from midnight IST
  durationMinutes: number;
  basePrice: number;
  discountAmount: number;
  finalAmount: number;
  offerCode?: string;
  status: BookingStatus;
  rejectionReason?: string;
  notes?: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  utrNumber?: string;
  upiPaidAt?: string;
  alertStatus?: 'pending' | 'sent' | 'partial_failed' | 'failed';
  alertError?: string;
  alertAttempts?: number;
  lastAlertAt?: string;
  createdAt: string;
  updatedAt: string;
}

/** Strictly privacy-filtered slot block for public / customer slot board */
export interface SlotBoardReservation {
  id: string;
  startMinutes: number;
  endMinutes: number;
  status: 'Pending' | 'Booked';
  firstName: string;
  isOwn: boolean;
}

export interface TimeSlotOption {
  startMinutes: number;
  endMinutes: number;
  label: string; // e.g. "9:00 AM"
  endLabel: string; // e.g. "9:45 AM"
  state: 'free' | 'pending' | 'booked' | 'past' | 'blocked' | 'exceeds_close';
  occupantFirstName?: string;
  isOwn?: boolean;
  reason?: string;
}

export interface HolidayItem {
  id: string;
  date: string; // YYYY-MM-DD
  reason: string;
}

export interface BlockedTimeItem {
  id: string;
  date: string; // YYYY-MM-DD
  startMinutes: number;
  endMinutes: number;
  reason: string;
}

export interface GalleryItem {
  id: string;
  title: string;
  category: 'Haircuts' | 'Beard' | 'Facials' | 'Hair Spa' | 'Studio';
  caption: string;
  imageUrl?: string; // uploaded data URL (compressed)
  lookbookStyle: 'shear' | 'blade' | 'comb' | 'botanical' | 'serum' | 'mirror';
  visible: boolean;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'booking' | 'payment' | 'offer' | 'system';
  read: boolean;
  relatedBookingId?: string;
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  bookingId: string;
  bookingReference: string;
  customerName: string;
  serviceName: string;
  date: string;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  utrNumber?: string;
  updatedAt: string;
}

export interface SalonDatabaseSnapshot {
  version: number;
  settings: SalonSettings;
  services: ServiceItem[];
  offers: OfferItem[];
  users: UserAccount[];
  bookings: BookingRecord[];
  holidays: HolidayItem[];
  blockedTimes: BlockedTimeItem[];
  gallery: GalleryItem[];
  notifications: NotificationItem[];
}
