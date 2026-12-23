import type {
  AccentKey,
  BlockedTimeItem,
  BookingRecord,
  BookingStatus,
  GalleryItem,
  HolidayItem,
  NotificationItem,
  NotificationPrefs,
  OfferItem,
  PaymentMethod,
  PaymentStatus,
  PublicUserSummary,
  SalonDatabaseSnapshot,
  SalonSettings,
  ServiceItem,
  ThemeMode,
} from '../types/salon';

export interface SignUpInput {
  name: string;
  mobile: string;
  email: string;
  password: string;
}

export interface CreateBookingInput {
  customerId: string | null;
  customerName: string;
  customerMobile: string;
  customerEmail: string;
  isWalkIn?: boolean;
  serviceId: string;
  date: string;
  startMinutes: number;
  offerCode?: string;
  paymentMethod: PaymentMethod;
  utrNumber?: string;
  notes?: string;
  initialStatus?: BookingStatus;
  initialPaymentStatus?: PaymentStatus;
}

export interface AuthRepository {
  getSessionUser(): Promise<PublicUserSummary | null>;
  signUp(input: SignUpInput): Promise<PublicUserSummary>;
  login(identifier: string, password: string): Promise<PublicUserSummary>;
  logout(): Promise<void>;
  requestPasswordReset(identifier: string): Promise<{message: string}>;
  updateProfile(userId: string, patch: {name?: string; mobile?: string; email?: string}): Promise<PublicUserSummary>;
  updatePreferences(
    userId: string,
    patch: {
      themePreference?: ThemeMode;
      accentPreference?: AccentKey;
      notificationPrefs?: NotificationPrefs;
    }
  ): Promise<PublicUserSummary>;
  changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void>;
  listCustomersForAdmin(): Promise<PublicUserSummary[]>;
}

export interface CatalogRepository {
  listServices(includeInactive?: boolean): Promise<ServiceItem[]>;
  saveService(service: Omit<ServiceItem, 'id'> & {id?: string}): Promise<ServiceItem>;
  deleteService(id: string): Promise<void>;
  listOffers(includeInactive?: boolean): Promise<OfferItem[]>;
  saveOffer(offer: Omit<OfferItem, 'id'> & {id?: string}): Promise<OfferItem>;
  deleteOffer(id: string): Promise<void>;
  evaluateOffer(code: string, serviceId: string): Promise<{valid: boolean; offer?: OfferItem; discountAmount: number; finalAmount: number; message: string}>;
}

export interface BookingRepository {
  listBookingsForAdmin(): Promise<BookingRecord[]>;
  listBookingsForCustomer(userId: string): Promise<BookingRecord[]>;
  listBookingsForSlotBoard(date: string): Promise<BookingRecord[]>;
  createBooking(input: CreateBookingInput): Promise<BookingRecord>;
  rescheduleBooking(params: {
    bookingId: string;
    newDate: string;
    newStartMinutes: number;
    actorRole: 'customer' | 'admin';
    actorUserId?: string;
  }): Promise<BookingRecord>;
  cancelBookingByCustomer(bookingId: string, userId: string): Promise<BookingRecord>;
  adminUpdateBookingStatus(params: {
    bookingId: string;
    status: BookingStatus;
    rejectionReason?: string;
  }): Promise<BookingRecord>;
  adminUpdatePaymentStatus(params: {
    bookingId: string;
    paymentStatus: PaymentStatus;
  }): Promise<BookingRecord>;
}

export interface ScheduleRepository {
  listHolidays(): Promise<HolidayItem[]>;
  addHoliday(date: string, reason: string): Promise<HolidayItem>;
  removeHoliday(id: string): Promise<void>;
  listBlockedTimes(): Promise<BlockedTimeItem[]>;
  addBlockedTime(input: Omit<BlockedTimeItem, 'id'>): Promise<BlockedTimeItem>;
  removeBlockedTime(id: string): Promise<void>;
}

export interface GalleryRepository {
  listGallery(includeHidden?: boolean): Promise<GalleryItem[]>;
  saveGalleryItem(item: Omit<GalleryItem, 'id' | 'createdAt'> & {id?: string}): Promise<GalleryItem>;
  deleteGalleryItem(id: string): Promise<void>;
}

export interface SettingsRepository {
  getSettings(): Promise<SalonSettings>;
  updateSettings(patch: Partial<SalonSettings>): Promise<SalonSettings>;
  exportSnapshot(): Promise<SalonDatabaseSnapshot>;
  resetDemoData(): Promise<void>;
}

export interface NotificationRepository {
  listForUser(userId: string): Promise<NotificationItem[]>;
  markRead(userId: string, notificationId: string): Promise<void>;
  markAllRead(userId: string): Promise<void>;
}

export interface SalonRepositoryBundle {
  auth: AuthRepository;
  catalog: CatalogRepository;
  bookings: BookingRepository;
  schedule: ScheduleRepository;
  gallery: GalleryRepository;
  settings: SettingsRepository;
  notifications: NotificationRepository;
}
