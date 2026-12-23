import {buildSeedDatabase} from '../data/seed';
import {
  buildSlotsForDate,
  canCustomerModifyBooking,
  extractFirstName,
  formatMinutesTo12h,
  getNowIST,
  rangesOverlap,
} from '../lib/time';
import {isValidUpiId} from '../lib/upi';
import type {
  BookingRecord,
  NotificationItem,
  PublicUserSummary,
  SalonDatabaseSnapshot,
  SalonSettings,
  UserAccount,
} from '../types/salon';
import type {CreateBookingInput, SalonRepositoryBundle} from './interfaces';

const DB_KEY = 'atul_salon_db_v1';
const SESSION_KEY = 'atul_salon_session_uid_v1';

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function toPublicUser(u: UserAccount): PublicUserSummary {
  const {passwordHash: _hidden, ...rest} = u;
  return rest;
}

function readDb(): SalonDatabaseSnapshot {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) {
      const seeded = buildSeedDatabase();
      localStorage.setItem(DB_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as SalonDatabaseSnapshot;
    if (!parsed || typeof parsed !== 'object' || !parsed.settings || !Array.isArray(parsed.services)) {
      const seeded = buildSeedDatabase();
      localStorage.setItem(DB_KEY, JSON.stringify(seeded));
      return seeded;
    }
    // Non-destructive backfill: attach curated photos to default gallery items if missing
    if (Array.isArray(parsed.gallery)) {
      const seededGallery = buildSeedDatabase().gallery;
      let changed = false;
      parsed.gallery = parsed.gallery.map((item) => {
        if (!item.imageUrl) {
          const match = seededGallery.find((s) => s.id === item.id);
          if (match?.imageUrl) {
            changed = true;
            return {...item, imageUrl: match.imageUrl};
          }
        }
        return item;
      });
      if (changed) {
        try {
          localStorage.setItem(DB_KEY, JSON.stringify(parsed));
        } catch {
          // ignore storage quota errors
        }
      }
    }
    return parsed;
  } catch {
    const seeded = buildSeedDatabase();
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(seeded));
    } catch {
      // ignore storage quota errors gracefully
    }
    return seeded;
  }
}

function writeDb(db: SalonDatabaseSnapshot): void {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
    window.dispatchEvent(new CustomEvent('atul-salon-db-changed'));
  } catch {
    throw new Error('Could not save changes. Browser storage may be full (try removing large gallery images).');
  }
}

function pushNotification(
  db: SalonDatabaseSnapshot,
  item: Omit<NotificationItem, 'id' | 'read' | 'createdAt'>
): void {
  const target = db.users.find((u) => u.id === item.userId);
  if (!target) return;
  if (item.type === 'booking' && !target.notificationPrefs.bookingUpdates) return;
  if (item.type === 'offer' && !target.notificationPrefs.offers) return;

  db.notifications.unshift({
    ...item,
    id: uid('ntf'),
    read: false,
    createdAt: new Date().toISOString(),
  });
  // Keep latest 120 notifications
  if (db.notifications.length > 120) {
    db.notifications = db.notifications.slice(0, 120);
  }
}

function findAdminIds(db: SalonDatabaseSnapshot): string[] {
  return db.users.filter((u) => u.role === 'admin').map((u) => u.id);
}

function nextBookingReference(db: SalonDatabaseSnapshot): string {
  const nums = db.bookings
    .map((b) => {
      const m = b.reference.match(/(\d+)$/);
      return m ? Number(m[1]) : 100;
    })
    .filter((n) => !Number.isNaN(n));
  const max = nums.length ? Math.max(...nums) : 100;
  return `AS-${max + 1}`;
}

export const localStorageSalonRepositories: SalonRepositoryBundle = {
  auth: {
    async getSessionUser() {
      const sessionUid = localStorage.getItem(SESSION_KEY);
      if (!sessionUid) return null;
      const db = readDb();
      const user = db.users.find((u) => u.id === sessionUid);
      if (!user) {
        localStorage.removeItem(SESSION_KEY);
        return null;
      }
      return toPublicUser(user);
    },

    async signUp(input) {
      const name = input.name.trim();
      const mobile = input.mobile.replace(/\D/g, '');
      const email = input.email.trim().toLowerCase();
      const password = input.password;

      if (name.length < 2) throw new Error('Please enter your full name.');
      if (!/^[6-9]\d{9}$/.test(mobile)) throw new Error('Please enter a valid 10-digit Indian mobile number.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Please enter a valid email address.');
      if (password.length < 6) throw new Error('Password must be at least 6 characters.');

      const db = readDb();
      if (db.users.some((u) => u.email.toLowerCase() === email)) {
        throw new Error('An account with this email already exists. Please log in.');
      }
      if (db.users.some((u) => u.mobile === mobile)) {
        throw new Error('An account with this mobile number already exists.');
      }

      const newUser: UserAccount = {
        id: uid('usr'),
        name,
        firstName: extractFirstName(name),
        mobile,
        email,
        passwordHash: password,
        role: 'customer',
        createdAt: new Date().toISOString(),
        themePreference: (localStorage.getItem('atul_salon_theme') as UserAccount['themePreference']) || 'light',
        accentPreference: (localStorage.getItem('atul_salon_accent') as UserAccount['accentPreference']) || 'gold',
        notificationPrefs: {bookingUpdates: true, offers: true, reminders: true},
      };

      db.users.push(newUser);
      pushNotification(db, {
        userId: newUser.id,
        title: 'Welcome to Atul Salon',
        message: 'Your account is ready. Remember: the public slot board only shows your first name.',
        type: 'system',
      });
      writeDb(db);
      localStorage.setItem(SESSION_KEY, newUser.id);
      return toPublicUser(newUser);
    },

    async login(identifier, password) {
      const id = identifier.trim().toLowerCase();
      const digits = identifier.replace(/\D/g, '');
      if (!id || !password) throw new Error('Please enter your email/mobile and password.');

      const db = readDb();
      const user = db.users.find(
        (u) =>
          (u.email.toLowerCase() === id || (digits.length >= 10 && u.mobile === digits)) &&
          u.passwordHash === password
      );
      if (!user) throw new Error('Invalid email/mobile or password. Please check and try again.');

      localStorage.setItem(SESSION_KEY, user.id);
      return toPublicUser(user);
    },

    async logout() {
      localStorage.removeItem(SESSION_KEY);
    },

    async requestPasswordReset(identifier) {
      const id = identifier.trim().toLowerCase();
      const digits = identifier.replace(/\D/g, '');
      if (!id) throw new Error('Enter your registered email or mobile number.');
      const db = readDb();
      const found = db.users.find(
        (u) => u.email.toLowerCase() === id || (digits.length >= 10 && u.mobile === digits)
      );
      if (!found) {
        return {
          message:
            'If an account matches those details, a reset link will be sent. (Demo mode: please contact Atul Tathe on 9028502770 for manual reset.)',
        };
      }
      return {
        message: `Reset request noted for ${found.firstName}. Since this build runs locally without an email server, you can log in with your current password or contact Atul Tathe (9028502770).`,
      };
    },

    async updateProfile(userId, patch) {
      const db = readDb();
      const user = db.users.find((u) => u.id === userId);
      if (!user) throw new Error('User not found.');

      if (patch.name !== undefined) {
        const name = patch.name.trim();
        if (name.length < 2) throw new Error('Name must be at least 2 characters.');
        user.name = name;
        user.firstName = extractFirstName(name);
      }
      if (patch.mobile !== undefined) {
        const mobile = patch.mobile.replace(/\D/g, '');
        if (!/^[6-9]\d{9}$/.test(mobile)) throw new Error('Enter a valid 10-digit mobile number.');
        if (db.users.some((u) => u.id !== userId && u.mobile === mobile)) {
          throw new Error('This mobile number is already used by another account.');
        }
        user.mobile = mobile;
      }
      if (patch.email !== undefined) {
        const email = patch.email.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address.');
        if (db.users.some((u) => u.id !== userId && u.email.toLowerCase() === email)) {
          throw new Error('This email is already used by another account.');
        }
        user.email = email;
      }

      // Sync denormalized name on upcoming bookings for consistency
      db.bookings.forEach((b) => {
        if (b.customerId === userId) {
          b.customerName = user.name;
          b.customerFirstName = user.firstName;
          b.customerMobile = user.mobile;
          b.customerEmail = user.email;
        }
      });

      writeDb(db);
      return toPublicUser(user);
    },

    async updatePreferences(userId, patch) {
      const db = readDb();
      const user = db.users.find((u) => u.id === userId);
      if (!user) throw new Error('User not found.');
      if (patch.themePreference) user.themePreference = patch.themePreference;
      if (patch.accentPreference) user.accentPreference = patch.accentPreference;
      if (patch.notificationPrefs) user.notificationPrefs = patch.notificationPrefs;
      writeDb(db);
      return toPublicUser(user);
    },

    async changePassword(userId, currentPassword, newPassword) {
      if (newPassword.length < 6) throw new Error('New password must be at least 6 characters.');
      const db = readDb();
      const user = db.users.find((u) => u.id === userId);
      if (!user) throw new Error('User not found.');
      if (user.passwordHash !== currentPassword) throw new Error('Current password is incorrect.');
      user.passwordHash = newPassword;
      writeDb(db);
    },

    async listCustomersForAdmin() {
      const db = readDb();
      return db.users
        .filter((u) => u.role === 'customer')
        .map(toPublicUser)
        .sort((a, b) => a.name.localeCompare(b.name));
    },
  },

  catalog: {
    async listServices(includeInactive = false) {
      const db = readDb();
      return db.services
        .filter((s) => includeInactive || s.active)
        .sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name));
    },

    async saveService(input) {
      const db = readDb();
      const name = input.name.trim();
      if (!name) throw new Error('Service name is required.');
      if (input.price < 0) throw new Error('Price must be 0 or more.');
      if (input.durationMinutes < 10) throw new Error('Duration must be at least 10 minutes.');

      if (input.id) {
        const idx = db.services.findIndex((s) => s.id === input.id);
        if (idx === -1) throw new Error('Service not found.');
        db.services[idx] = {...db.services[idx], ...input, name, id: input.id};
        writeDb(db);
        return db.services[idx];
      }
      const created = {
        ...input,
        name,
        id: uid('srv'),
        displayOrder: input.displayOrder || db.services.length + 1,
      };
      db.services.push(created);
      writeDb(db);
      return created;
    },

    async deleteService(id) {
      const db = readDb();
      db.services = db.services.filter((s) => s.id !== id);
      writeDb(db);
    },

    async listOffers(includeInactive = false) {
      const db = readDb();
      return db.offers.filter((o) => includeInactive || o.active);
    },

    async saveOffer(input) {
      const db = readDb();
      const code = input.code.trim().toUpperCase();
      if (!code) throw new Error('Offer code is required.');
      if (input.discountPercent <= 0 || input.discountPercent > 90) {
        throw new Error('Discount percent must be between 1 and 90.');
      }
      if (input.id) {
        const idx = db.offers.findIndex((o) => o.id === input.id);
        if (idx === -1) throw new Error('Offer not found.');
        db.offers[idx] = {...db.offers[idx], ...input, code, id: input.id};
        writeDb(db);
        return db.offers[idx];
      }
      const created = {...input, code, id: uid('off')};
      db.offers.push(created);
      writeDb(db);
      return created;
    },

    async deleteOffer(id) {
      const db = readDb();
      db.offers = db.offers.filter((o) => o.id !== id);
      writeDb(db);
    },

    async evaluateOffer(rawCode, serviceId) {
      const db = readDb();
      const service = db.services.find((s) => s.id === serviceId);
      if (!service) {
        return {valid: false, discountAmount: 0, finalAmount: 0, message: 'Select a service first.'};
      }
      const code = rawCode.trim().toUpperCase();
      if (!code) {
        return {valid: false, discountAmount: 0, finalAmount: service.price, message: 'Enter an offer code.'};
      }
      const offer = db.offers.find((o) => o.code.toUpperCase() === code && o.active);
      if (!offer) {
        return {valid: false, discountAmount: 0, finalAmount: service.price, message: `Code "${code}" is invalid or inactive.`};
      }
      const today = getNowIST().date;
      if (offer.validUntil && offer.validUntil < today) {
        return {valid: false, discountAmount: 0, finalAmount: service.price, message: `Code "${code}" has expired.`};
      }
      if (offer.applicableServiceId !== 'all' && offer.applicableServiceId !== service.id) {
        const target = db.services.find((s) => s.id === offer.applicableServiceId);
        return {
          valid: false,
          discountAmount: 0,
          finalAmount: service.price,
          message: `${code} applies only to ${target ? target.name : 'a selected service'}.`,
        };
      }
      const discountAmount = Math.round((service.price * offer.discountPercent) / 100);
      const finalAmount = Math.max(0, service.price - discountAmount);
      return {
        valid: true,
        offer,
        discountAmount,
        finalAmount,
        message: `${offer.code} applied — you save ${db.settings.currencySymbol}${discountAmount}!`,
      };
    },
  },

  bookings: {
    async listBookingsForAdmin() {
      const db = readDb();
      return [...db.bookings].sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return a.startMinutes - b.startMinutes;
      });
    },

    async listBookingsForCustomer(userId) {
      const db = readDb();
      return db.bookings
        .filter((b) => b.customerId === userId)
        .sort((a, b) => {
          if (a.date !== b.date) return b.date.localeCompare(a.date);
          return b.startMinutes - a.startMinutes;
        });
    },

    /** Privacy projection: strips mobile, email, payment method, and UTR completely */
    async listBookingsForSlotBoard(date) {
      const db = readDb();
      return db.bookings
        .filter((b) => b.date === date && (b.status === 'Pending' || b.status === 'Confirmed'))
        .map((b) => ({
          id: b.id,
          reference: '',
          customerId: b.customerId,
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
          status: b.status,
          paymentMethod: 'cash',
          paymentStatus: 'unpaid',
          createdAt: '',
          updatedAt: '',
        }));
    },

    async createBooking(input: CreateBookingInput) {
      const db = readDb();
      const service = db.services.find((s) => s.id === input.serviceId);
      if (!service || !service.active) throw new Error('Selected service is no longer available.');

      if (input.paymentMethod === 'upi' && !isValidUpiId(db.settings.upiId)) {
        throw new Error('UPI payments are currently disabled until the salon configures a UPI ID.');
      }

      if (input.paymentMethod === 'upi' && !input.isWalkIn) {
        const utr = (input.utrNumber || '').trim();
        if (utr.length < 6) {
          throw new Error('Please enter your UPI UTR / transaction reference number (at least 6 characters).');
        }
      }

      const {holiday, slots} = buildSlotsForDate({
        date: input.date,
        durationMinutes: service.durationMinutes,
        settings: db.settings,
        bookings: db.bookings,
        holidays: db.holidays,
        blockedTimes: db.blockedTimes,
        allowPastForWalkIn: Boolean(input.isWalkIn),
      });

      if (holiday) throw new Error(`Atul Salon is closed on this date (${holiday.reason}).`);

      const match = slots.find((sl) => sl.startMinutes === input.startMinutes);
      if (!match || match.state !== 'free') {
        throw new Error('This time slot is no longer available. Please pick another free slot.');
      }

      // Compute final price & offer server-side (in repository)
      let discountAmount = 0;
      let appliedCode: string | undefined;
      if (input.offerCode?.trim()) {
        const code = input.offerCode.trim().toUpperCase();
        const offer = db.offers.find(
          (o) =>
            o.code.toUpperCase() === code &&
            o.active &&
            (o.applicableServiceId === 'all' || o.applicableServiceId === service.id)
        );
        const today = getNowIST().date;
        if (offer && (!offer.validUntil || offer.validUntil >= today)) {
          discountAmount = Math.round((service.price * offer.discountPercent) / 100);
          appliedCode = offer.code;
        }
      }

      const finalAmount = Math.max(0, service.price - discountAmount);
      const nowIso = new Date().toISOString();

      const record: BookingRecord = {
        id: uid('bkg'),
        reference: nextBookingReference(db),
        customerId: input.customerId,
        customerName: input.customerName.trim(),
        customerFirstName: extractFirstName(input.customerName),
        customerMobile: input.customerMobile.replace(/\D/g, ''),
        customerEmail: input.customerEmail.trim().toLowerCase(),
        isWalkIn: Boolean(input.isWalkIn),
        serviceId: service.id,
        serviceName: service.name,
        date: input.date,
        startMinutes: input.startMinutes,
        endMinutes: input.startMinutes + service.durationMinutes,
        durationMinutes: service.durationMinutes,
        basePrice: service.price,
        discountAmount,
        finalAmount,
        offerCode: appliedCode,
        status: input.initialStatus || (input.isWalkIn ? 'Confirmed' : 'Pending'),
        notes: input.notes?.trim() || undefined,
        paymentMethod: input.paymentMethod,
        paymentStatus:
          input.initialPaymentStatus ||
          (input.paymentMethod === 'upi' ? 'verification_pending' : 'unpaid'),
        utrNumber: input.paymentMethod === 'upi' ? input.utrNumber?.trim().toUpperCase() : undefined,
        upiPaidAt: input.paymentMethod === 'upi' ? nowIso : undefined,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      db.bookings.unshift(record);

      if (record.customerId && !record.isWalkIn) {
        pushNotification(db, {
          userId: record.customerId,
          title: 'Booking Request Submitted',
          message: `Your ${record.serviceName} slot on ${record.date} at ${formatMinutesTo12h(record.startMinutes)} is Pending confirmation${
            record.paymentMethod === 'upi' ? ' (UPI verification pending).' : '.'
          }`,
          type: 'booking',
          relatedBookingId: record.id,
        });
      }

      if (!record.isWalkIn) {
        findAdminIds(db).forEach((adminId) => {
          pushNotification(db, {
            userId: adminId,
            title: `New Booking: ${record.customerFirstName}`,
            message: `${record.serviceName} on ${record.date} at ${formatMinutesTo12h(record.startMinutes)} · ${
              record.paymentMethod === 'upi' ? `UPI (UTR ${record.utrNumber})` : 'Cash at salon'
            }`,
            type: 'booking',
            relatedBookingId: record.id,
          });
        });
      }

      writeDb(db);
      return record;
    },

    async rescheduleBooking({bookingId, newDate, newStartMinutes, actorRole, actorUserId}) {
      const db = readDb();
      const booking = db.bookings.find((b) => b.id === bookingId);
      if (!booking) throw new Error('Booking not found.');

      if (actorRole === 'customer') {
        if (!actorUserId || booking.customerId !== actorUserId) {
          throw new Error('You can only reschedule your own bookings.');
        }
        const check = canCustomerModifyBooking(booking, db.settings.cancellationNoticeHours);
        if (!check.allowed) throw new Error(check.reason || 'Cannot reschedule right now.');
      }

      const {holiday, slots} = buildSlotsForDate({
        date: newDate,
        durationMinutes: booking.durationMinutes,
        settings: db.settings,
        bookings: db.bookings,
        holidays: db.holidays,
        blockedTimes: db.blockedTimes,
        excludeBookingId: booking.id,
        allowPastForWalkIn: actorRole === 'admin',
      });

      if (holiday) throw new Error(`Atul Salon is closed on ${newDate} (${holiday.reason}).`);

      const match = slots.find((sl) => sl.startMinutes === newStartMinutes);
      if (!match || match.state !== 'free') {
        throw new Error('That slot is unavailable for the full service duration.');
      }

      booking.date = newDate;
      booking.startMinutes = newStartMinutes;
      booking.endMinutes = newStartMinutes + booking.durationMinutes;
      if (actorRole === 'customer' && booking.status === 'Confirmed') {
        booking.status = 'Pending';
      }
      booking.updatedAt = new Date().toISOString();

      if (booking.customerId) {
        pushNotification(db, {
          userId: booking.customerId,
          title: 'Booking Rescheduled',
          message: `${booking.serviceName} moved to ${newDate} at ${formatMinutesTo12h(newStartMinutes)}.`,
          type: 'booking',
          relatedBookingId: booking.id,
        });
      }

      if (actorRole === 'customer') {
        findAdminIds(db).forEach((adminId) => {
          pushNotification(db, {
            userId: adminId,
            title: `Rescheduled: ${booking.customerFirstName}`,
            message: `${booking.serviceName} moved to ${newDate} at ${formatMinutesTo12h(newStartMinutes)}.`,
            type: 'booking',
            relatedBookingId: booking.id,
          });
        });
      }

      writeDb(db);
      return booking;
    },

    async cancelBookingByCustomer(bookingId, userId) {
      const db = readDb();
      const booking = db.bookings.find((b) => b.id === bookingId);
      if (!booking) throw new Error('Booking not found.');
      if (booking.customerId !== userId) throw new Error('You can only cancel your own bookings.');

      const check = canCustomerModifyBooking(booking, db.settings.cancellationNoticeHours);
      if (!check.allowed) throw new Error(check.reason || 'Cannot cancel this booking.');

      booking.status = 'Cancelled';
      booking.updatedAt = new Date().toISOString();

      pushNotification(db, {
        userId,
        title: 'Booking Cancelled',
        message: `Your ${booking.serviceName} on ${booking.date} at ${formatMinutesTo12h(booking.startMinutes)} has been cancelled.`,
        type: 'booking',
        relatedBookingId: booking.id,
      });

      findAdminIds(db).forEach((adminId) => {
        pushNotification(db, {
          userId: adminId,
          title: `Cancelled: ${booking.customerFirstName}`,
          message: `${booking.serviceName} on ${booking.date} at ${formatMinutesTo12h(booking.startMinutes)} was cancelled by customer.`,
          type: 'booking',
          relatedBookingId: booking.id,
        });
      });

      writeDb(db);
      return booking;
    },

    async adminUpdateBookingStatus({bookingId, status, rejectionReason}) {
      const db = readDb();
      const booking = db.bookings.find((b) => b.id === bookingId);
      if (!booking) throw new Error('Booking not found.');

      if (status === 'Rejected' && !rejectionReason?.trim()) {
        throw new Error('Please provide a reason when rejecting a booking.');
      }

      booking.status = status;
      if (status === 'Rejected') {
        booking.rejectionReason = rejectionReason?.trim();
      }
      if (status === 'Completed' && booking.paymentMethod === 'cash' && booking.paymentStatus === 'unpaid') {
        booking.paymentStatus = 'paid';
      }
      booking.updatedAt = new Date().toISOString();

      if (booking.customerId) {
        let title = `Booking ${status}`;
        let message = `Your ${booking.serviceName} (${booking.date} · ${formatMinutesTo12h(booking.startMinutes)}) is now ${status}.`;
        if (status === 'Confirmed') {
          title = 'Booking Confirmed';
          message = `Atul confirmed your ${booking.serviceName} on ${booking.date} at ${formatMinutesTo12h(booking.startMinutes)}.`;
        } else if (status === 'Rejected') {
          title = 'Booking Request Declined';
          message = `Your request for ${booking.date} at ${formatMinutesTo12h(booking.startMinutes)} could not be accepted. Reason: ${booking.rejectionReason}`;
        } else if (status === 'Completed') {
          title = 'Thank You for Visiting';
          message = `Your ${booking.serviceName} appointment is marked Completed. See you next time at Atul Salon!`;
        }
        pushNotification(db, {
          userId: booking.customerId,
          title,
          message,
          type: 'booking',
          relatedBookingId: booking.id,
        });
      }

      writeDb(db);
      return booking;
    },

    async adminUpdatePaymentStatus({bookingId, paymentStatus}) {
      const db = readDb();
      const booking = db.bookings.find((b) => b.id === bookingId);
      if (!booking) throw new Error('Booking not found.');

      booking.paymentStatus = paymentStatus;
      booking.updatedAt = new Date().toISOString();

      if (booking.customerId && paymentStatus === 'paid') {
        pushNotification(db, {
          userId: booking.customerId,
          title: 'Payment Verified',
          message: `Your ${booking.paymentMethod.toUpperCase()} payment of ${db.settings.currencySymbol}${booking.finalAmount} for ${booking.reference} has been verified.`,
          type: 'payment',
          relatedBookingId: booking.id,
        });
      }

      writeDb(db);
      return booking;
    },
  },

  schedule: {
    async listHolidays() {
      const db = readDb();
      return [...db.holidays].sort((a, b) => a.date.localeCompare(b.date));
    },

    async addHoliday(date, reason) {
      if (!date) throw new Error('Please choose a date.');
      const db = readDb();
      if (db.holidays.some((h) => h.date === date)) {
        throw new Error('This date is already marked as a holiday.');
      }
      const created = {id: uid('hol'), date, reason: reason.trim() || 'Salon Holiday'};
      db.holidays.push(created);
      writeDb(db);
      return created;
    },

    async removeHoliday(id) {
      const db = readDb();
      db.holidays = db.holidays.filter((h) => h.id !== id);
      writeDb(db);
    },

    async listBlockedTimes() {
      const db = readDb();
      return [...db.blockedTimes].sort((a, b) => a.date.localeCompare(b.date) || a.startMinutes - b.startMinutes);
    },

    async addBlockedTime(input) {
      if (!input.date) throw new Error('Please choose a date.');
      if (input.endMinutes <= input.startMinutes) {
        throw new Error('End time must be after start time.');
      }
      const db = readDb();
      const overlap = db.blockedTimes.some(
        (bl) => bl.date === input.date && rangesOverlap(input.startMinutes, input.endMinutes, bl.startMinutes, bl.endMinutes)
      );
      if (overlap) {
        throw new Error('This blocked window overlaps an existing block.');
      }
      const created = {...input, id: uid('blk'), reason: input.reason.trim() || 'Unavailable'};
      db.blockedTimes.push(created);
      writeDb(db);
      return created;
    },

    async removeBlockedTime(id) {
      const db = readDb();
      db.blockedTimes = db.blockedTimes.filter((b) => b.id !== id);
      writeDb(db);
    },
  },

  gallery: {
    async listGallery(includeHidden = false) {
      const db = readDb();
      return db.gallery.filter((g) => includeHidden || g.visible);
    },

    async saveGalleryItem(input) {
      const db = readDb();
      const title = input.title.trim();
      if (!title) throw new Error('Title is required.');
      if (input.id) {
        const idx = db.gallery.findIndex((g) => g.id === input.id);
        if (idx === -1) throw new Error('Gallery item not found.');
        db.gallery[idx] = {...db.gallery[idx], ...input, title, id: input.id};
        writeDb(db);
        return db.gallery[idx];
      }
      const created = {
        ...input,
        title,
        id: uid('gal'),
        createdAt: new Date().toISOString(),
      };
      db.gallery.unshift(created);
      writeDb(db);
      return created;
    },

    async deleteGalleryItem(id) {
      const db = readDb();
      db.gallery = db.gallery.filter((g) => g.id !== id);
      writeDb(db);
    },
  },

  settings: {
    async getSettings() {
      return readDb().settings;
    },

    async updateSettings(patch: Partial<SalonSettings>) {
      const db = readDb();
      if (patch.upiId !== undefined && patch.upiId.trim() !== '' && !isValidUpiId(patch.upiId)) {
        throw new Error('Enter a valid UPI ID (e.g. atultathe@okaxis), or leave blank to keep UPI switched off.');
      }
      db.settings = {
        ...db.settings,
        ...patch,
        upiId: patch.upiId !== undefined ? patch.upiId.trim() : db.settings.upiId,
        address: patch.address !== undefined ? patch.address.trim() : db.settings.address,
      };
      writeDb(db);
      return db.settings;
    },

    async exportSnapshot() {
      return readDb();
    },

    async resetDemoData() {
      const seeded = buildSeedDatabase();
      writeDb(seeded);
    },
  },

  notifications: {
    async listForUser(userId) {
      const db = readDb();
      return db.notifications
        .filter((n) => n.userId === userId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },

    async markRead(userId, notificationId) {
      const db = readDb();
      const item = db.notifications.find((n) => n.id === notificationId && n.userId === userId);
      if (item) {
        item.read = true;
        writeDb(db);
      }
    },

    async markAllRead(userId) {
      const db = readDb();
      db.notifications.forEach((n) => {
        if (n.userId === userId) n.read = true;
      });
      writeDb(db);
    },
  },
};

export const salonRepo: SalonRepositoryBundle = localStorageSalonRepositories;
