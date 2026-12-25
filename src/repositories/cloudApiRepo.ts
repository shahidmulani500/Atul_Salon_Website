import {
  adminFetch,
  clearAdminSessionToken,
  setAdminSessionToken,
  type AdminIdentity,
} from '../lib/adminAuth';
import {
  auth,
  authFetch,
  clearCustomerSessionToken,
  getCustomerSessionToken,
  logOutFirebase,
  requireAuthFetch,
  setCustomerSessionToken,
} from '../lib/firebase';
import type {
  AccentKey,
  AdminMobileAlertRecord,
  BlockedTimeItem,
  BookingRecord,
  BookingStatus,
  GalleryItem,
  HolidayItem,
  MobileAlertProviderStatus,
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

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as {error?: string} & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status}).`);
  }
  return data;
}

function notifyUpdated() {
  window.dispatchEvent(new CustomEvent('atul-salon-db-changed'));
}

export const cloudApi = {
  async getPublicBootstrap(): Promise<{
    settings: SalonSettings;
    services: ServiceItem[];
    offers: OfferItem[];
    holidays: HolidayItem[];
    gallery: GalleryItem[];
  }> {
    const res = await fetch('/api/public/bootstrap');
    return parseJsonOrThrow(res);
  },

  async getSlotBoard(date: string): Promise<{
    bookings: BookingRecord[];
    blockedTimes: BlockedTimeItem[];
  }> {
    const res = await authFetch(`/api/slot-board?date=${encodeURIComponent(date)}`);
    return parseJsonOrThrow(res);
  },

  async evaluateOffer(
    code: string,
    serviceId: string
  ): Promise<{valid: boolean; offer?: OfferItem; discountAmount: number; finalAmount: number; message: string}> {
    const res = await fetch('/api/offers/evaluate', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({code, serviceId}),
    });
    return parseJsonOrThrow(res);
  },

  auth: {
    async getSessionUser(): Promise<PublicUserSummary | null> {
      if (!getCustomerSessionToken()) {
        await auth.authStateReady();
        if (!auth.currentUser) return null;
      }
      const res = await authFetch('/api/me');
      if (res.status === 401) {
        if (getCustomerSessionToken()) clearCustomerSessionToken();
        return null;
      }
      const data = await parseJsonOrThrow<{user: PublicUserSummary}>(res);
      return data.user;
    },

    async signup(input: {
      name: string;
      mobile: string;
      email: string;
      password: string;
    }): Promise<PublicUserSummary> {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(input),
      });
      const data = await parseJsonOrThrow<{token: string; user: PublicUserSummary}>(res);
      setCustomerSessionToken(data.token);
      notifyUpdated();
      return data.user;
    },

    async login(input: {email: string; password: string}): Promise<PublicUserSummary> {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(input),
      });
      const data = await parseJsonOrThrow<{token: string; user: PublicUserSummary}>(res);
      setCustomerSessionToken(data.token);
      notifyUpdated();
      return data.user;
    },

    async forgotPassword(email: string): Promise<{message: string}> {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({email}),
      });
      return parseJsonOrThrow(res);
    },

    async resetPassword(input: {token: string; newPassword: string}): Promise<{message: string}> {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(input),
      });
      return parseJsonOrThrow(res);
    },

    async logout(): Promise<void> {
      try {
        if (getCustomerSessionToken()) {
          await authFetch('/api/auth/logout', {method: 'POST'});
        }
      } catch {
        // Ignore if session already expired
      } finally {
        clearCustomerSessionToken();
      }
      await logOutFirebase().catch(() => {});
    },

    async updateProfile(patch: {name?: string; mobile?: string; email?: string}): Promise<PublicUserSummary> {
      const res = await requireAuthFetch('/api/me', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      const data = await parseJsonOrThrow<{user: PublicUserSummary}>(res);
      notifyUpdated();
      return data.user;
    },

    async updatePreferences(patch: {
      themePreference?: ThemeMode;
      accentPreference?: AccentKey;
      notificationPrefs?: NotificationPrefs;
    }): Promise<PublicUserSummary> {
      const res = await requireAuthFetch('/api/me/preferences', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      const data = await parseJsonOrThrow<{user: PublicUserSummary}>(res);
      return data.user;
    },
  },

  bookings: {
    async listMine(): Promise<BookingRecord[]> {
      const res = await requireAuthFetch('/api/my/bookings');
      const data = await parseJsonOrThrow<{bookings: BookingRecord[]}>(res);
      return data.bookings;
    },

    async create(input: {
      serviceId: string;
      date: string;
      startMinutes: number;
      offerCode?: string;
      paymentMethod: PaymentMethod;
      utrNumber?: string;
      notes?: string;
      customerName?: string;
      customerMobile?: string;
      customerEmail?: string;
    }): Promise<{booking: BookingRecord; adminAlertResults?: Array<{deliveryStatus: string; channel: string}>}> {
      const res = await requireAuthFetch('/api/bookings', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      const data = await parseJsonOrThrow<{
        booking: BookingRecord;
        adminAlertResults?: Array<{deliveryStatus: string; channel: string}>;
      }>(res);
      notifyUpdated();
      return data;
    },

    async cancel(bookingId: string): Promise<BookingRecord> {
      const res = await requireAuthFetch(`/api/bookings/${encodeURIComponent(bookingId)}/cancel`, {
        method: 'POST',
      });
      const data = await parseJsonOrThrow<{booking: BookingRecord}>(res);
      notifyUpdated();
      return data.booking;
    },

    async reschedule(params: {
      bookingId: string;
      newDate: string;
      newStartMinutes: number;
    }): Promise<BookingRecord> {
      const res = await requireAuthFetch(
        `/api/bookings/${encodeURIComponent(params.bookingId)}/reschedule`,
        {
          method: 'POST',
          body: JSON.stringify({
            newDate: params.newDate,
            newStartMinutes: params.newStartMinutes,
          }),
        }
      );
      const data = await parseJsonOrThrow<{booking: BookingRecord}>(res);
      notifyUpdated();
      return data.booking;
    },
  },

  notifications: {
    async list(): Promise<NotificationItem[]> {
      const res = await requireAuthFetch('/api/notifications');
      const data = await parseJsonOrThrow<{notifications: NotificationItem[]}>(res);
      return data.notifications;
    },
    async markRead(id: string): Promise<void> {
      await requireAuthFetch(`/api/notifications/${encodeURIComponent(id)}/read`, {
        method: 'POST',
      });
      notifyUpdated();
    },
    async markAllRead(): Promise<void> {
      await requireAuthFetch('/api/notifications/read-all', {method: 'POST'});
      notifyUpdated();
    },
  },

  adminAuth: {
    async getStatus(): Promise<{
      setupRequired: boolean;
      envConfigured: boolean;
      hasDatabaseAccount: boolean;
    }> {
      const res = await fetch('/api/admin-auth/status');
      return parseJsonOrThrow(res);
    },

    async setup(input: {
      username: string;
      displayName: string;
      password: string;
    }): Promise<{token: string; expiresAt: string; admin: AdminIdentity}> {
      const res = await fetch('/api/admin-auth/setup', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(input),
      });
      const data = await parseJsonOrThrow<{token: string; expiresAt: string; admin: AdminIdentity}>(res);
      setAdminSessionToken(data.token);
      return data;
    },

    async login(input: {
      username: string;
      password: string;
    }): Promise<{token: string; expiresAt: string; admin: AdminIdentity}> {
      const res = await fetch('/api/admin-auth/login', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(input),
      });
      const data = await parseJsonOrThrow<{token: string; expiresAt: string; admin: AdminIdentity}>(res);
      setAdminSessionToken(data.token);
      return data;
    },

    async logout(): Promise<void> {
      try {
        await adminFetch('/api/admin-auth/logout', {method: 'POST'});
      } catch {
        // Ignore if session already expired
      } finally {
        clearAdminSessionToken();
      }
    },

    async getMe(): Promise<AdminIdentity> {
      const res = await adminFetch('/api/admin-auth/me');
      const data = await parseJsonOrThrow<{admin: AdminIdentity}>(res);
      return data.admin;
    },

    async updateCredentials(input: {
      currentPassword: string;
      newUsername?: string;
      displayName?: string;
      newPassword?: string;
    }): Promise<AdminIdentity> {
      const res = await adminFetch('/api/admin-auth/credentials', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      const data = await parseJsonOrThrow<{admin: AdminIdentity}>(res);
      return data.admin;
    },
  },

  admin: {
    async getBootstrap(): Promise<{
      settings: SalonSettings;
      bookings: BookingRecord[];
      services: ServiceItem[];
      offers: OfferItem[];
      gallery: GalleryItem[];
      customers: PublicUserSummary[];
      holidays: HolidayItem[];
      blockedTimes: BlockedTimeItem[];
      mobileAlerts: AdminMobileAlertRecord[];
      alertProviders: MobileAlertProviderStatus;
    }> {
      const res = await adminFetch('/api/admin/bootstrap');
      return parseJsonOrThrow(res);
    },

    async rescheduleBooking(params: {
      bookingId: string;
      newDate: string;
      newStartMinutes: number;
    }): Promise<BookingRecord> {
      const res = await adminFetch(
        `/api/bookings/${encodeURIComponent(params.bookingId)}/reschedule`,
        {
          method: 'POST',
          body: JSON.stringify({
            newDate: params.newDate,
            newStartMinutes: params.newStartMinutes,
          }),
        }
      );
      const data = await parseJsonOrThrow<{booking: BookingRecord}>(res);
      notifyUpdated();
      return data.booking;
    },

    async cancelBooking(bookingId: string): Promise<BookingRecord> {
      const res = await adminFetch(`/api/bookings/${encodeURIComponent(bookingId)}/cancel`, {
        method: 'POST',
      });
      const data = await parseJsonOrThrow<{booking: BookingRecord}>(res);
      notifyUpdated();
      return data.booking;
    },

    async addWalkIn(input: {
      customerName: string;
      customerMobile: string;
      serviceId: string;
      date: string;
      startMinutes: number;
      paymentMethod: PaymentMethod;
    }): Promise<BookingRecord> {
      const res = await adminFetch('/api/admin/walk-in', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      const data = await parseJsonOrThrow<{booking: BookingRecord}>(res);
      notifyUpdated();
      return data.booking;
    },

    async updateBookingStatus(
      bookingId: string,
      status: BookingStatus,
      rejectionReason?: string
    ): Promise<BookingRecord> {
      const res = await adminFetch(
        `/api/admin/bookings/${encodeURIComponent(bookingId)}/status`,
        {
          method: 'POST',
          body: JSON.stringify({status, rejectionReason}),
        }
      );
      const data = await parseJsonOrThrow<{booking: BookingRecord}>(res);
      notifyUpdated();
      return data.booking;
    },

    async retryBookingAlert(bookingId: string): Promise<{
      booking: BookingRecord;
      results: Array<{channel: string; deliveryStatus: string; errorDetail?: string}>;
    }> {
      const res = await adminFetch(
        `/api/admin/bookings/${encodeURIComponent(bookingId)}/retry-alert`,
        {method: 'POST'}
      );
      const data = await parseJsonOrThrow<{
        booking: BookingRecord;
        results: Array<{channel: string; deliveryStatus: string; errorDetail?: string}>;
      }>(res);
      notifyUpdated();
      return data;
    },

    async updatePaymentStatus(bookingId: string, paymentStatus: PaymentStatus): Promise<BookingRecord> {
      const res = await adminFetch(
        `/api/admin/bookings/${encodeURIComponent(bookingId)}/payment`,
        {
          method: 'POST',
          body: JSON.stringify({paymentStatus}),
        }
      );
      const data = await parseJsonOrThrow<{booking: BookingRecord}>(res);
      notifyUpdated();
      return data.booking;
    },

    async saveService(service: Omit<ServiceItem, 'id'> & {id?: string}): Promise<ServiceItem> {
      const res = await adminFetch('/api/admin/services', {
        method: 'POST',
        body: JSON.stringify(service),
      });
      const data = await parseJsonOrThrow<{service: ServiceItem}>(res);
      notifyUpdated();
      return data.service;
    },

    async deleteService(id: string): Promise<void> {
      const res = await adminFetch(`/api/admin/services/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      await parseJsonOrThrow(res);
      notifyUpdated();
    },

    async saveOffer(offer: Omit<OfferItem, 'id'> & {id?: string}): Promise<OfferItem> {
      const res = await adminFetch('/api/admin/offers', {
        method: 'POST',
        body: JSON.stringify(offer),
      });
      const data = await parseJsonOrThrow<{offer: OfferItem}>(res);
      notifyUpdated();
      return data.offer;
    },

    async deleteOffer(id: string): Promise<void> {
      const res = await adminFetch(`/api/admin/offers/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      await parseJsonOrThrow(res);
      notifyUpdated();
    },

    async addHoliday(date: string, reason: string): Promise<HolidayItem> {
      const res = await adminFetch('/api/admin/holidays', {
        method: 'POST',
        body: JSON.stringify({date, reason}),
      });
      const data = await parseJsonOrThrow<{holiday: HolidayItem}>(res);
      notifyUpdated();
      return data.holiday;
    },

    async removeHoliday(id: string): Promise<void> {
      const res = await adminFetch(`/api/admin/holidays/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      await parseJsonOrThrow(res);
      notifyUpdated();
    },

    async addBlockedTime(input: Omit<BlockedTimeItem, 'id'>): Promise<BlockedTimeItem> {
      const res = await adminFetch('/api/admin/blocked-times', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      const data = await parseJsonOrThrow<{blockedTime: BlockedTimeItem}>(res);
      notifyUpdated();
      return data.blockedTime;
    },

    async removeBlockedTime(id: string): Promise<void> {
      const res = await adminFetch(`/api/admin/blocked-times/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      await parseJsonOrThrow(res);
      notifyUpdated();
    },

    async saveGalleryItem(item: Omit<GalleryItem, 'id' | 'createdAt'> & {id?: string}): Promise<GalleryItem> {
      const res = await adminFetch('/api/admin/gallery', {
        method: 'POST',
        body: JSON.stringify(item),
      });
      const data = await parseJsonOrThrow<{item: GalleryItem}>(res);
      notifyUpdated();
      return data.item;
    },

    async deleteGalleryItem(id: string): Promise<void> {
      const res = await adminFetch(`/api/admin/gallery/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      await parseJsonOrThrow(res);
      notifyUpdated();
    },

    async updateSettings(patch: Partial<SalonSettings>): Promise<SalonSettings> {
      const res = await adminFetch('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      const data = await parseJsonOrThrow<{settings: SalonSettings}>(res);
      notifyUpdated();
      return data.settings;
    },

    async sendTestAlert(): Promise<{
      results: Array<{channel: string; deliveryStatus: string; errorDetail?: string}>;
      providers: MobileAlertProviderStatus;
      testBooking?: BookingRecord;
    }> {
      const res = await adminFetch('/api/admin/alerts/test', {method: 'POST'});
      const data = await parseJsonOrThrow<{
        results: Array<{channel: string; deliveryStatus: string; errorDetail?: string}>;
        providers: MobileAlertProviderStatus;
        testBooking?: BookingRecord;
      }>(res);
      notifyUpdated();
      return data;
    },

    async exportSnapshot(): Promise<SalonDatabaseSnapshot> {
      const res = await adminFetch('/api/admin/export-snapshot');
      return parseJsonOrThrow(res);
    },
  },

  quickAction: {
    async getDetails(token: string): Promise<{
      booking: BookingRecord;
      currencySymbol: string;
      brandName: string;
      alreadyUsed: boolean;
      actionTaken: string | null;
      expired: boolean;
    }> {
      const res = await adminFetch(`/api/quick-action?token=${encodeURIComponent(token)}`);
      return parseJsonOrThrow(res);
    },

    async respond(params: {
      token: string;
      action: 'accept' | 'reject';
      rejectionReason?: string;
    }): Promise<{booking: BookingRecord; actionTaken: string}> {
      const res = await adminFetch('/api/quick-action/respond', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      const data = await parseJsonOrThrow<{booking: BookingRecord; actionTaken: string}>(res);
      notifyUpdated();
      return data;
    },
  },
};
