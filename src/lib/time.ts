import type {
  BlockedTimeItem,
  BookingRecord,
  HolidayItem,
  SalonSettings,
  TimeSlotOption,
} from '../types/salon';

export const IST_TIMEZONE = 'Asia/Kolkata';

/** Returns current date parts in Asia/Kolkata (IST) */
export function getNowIST(): {date: string; minutes: number; dayOfWeek: number; displayTime: string} {
  const now = new Date();
  const dateFmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const timeFmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: IST_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const date = dateFmt.format(now); // YYYY-MM-DD
  const timeStr = timeFmt.format(now); // HH:mm
  const [hStr, mStr] = timeStr.split(':');
  const h = Number(hStr) % 24;
  const m = Number(mStr);
  const minutes = h * 60 + m;

  const weekdayFmt = new Intl.DateTimeFormat('en-US', {
    timeZone: IST_TIMEZONE,
    weekday: 'short',
  });
  const wdMap: Record<string, number> = {Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6};
  const dayOfWeek = wdMap[weekdayFmt.format(now)] ?? 1;

  return {date, minutes, dayOfWeek, displayTime: formatMinutesTo12h(minutes)};
}

/** Adds n days to a YYYY-MM-DD date string safely without timezone drift */
export function addDaysToDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/** Returns day of week (0=Sun..6=Sat) for YYYY-MM-DD */
export function getDayOfWeek(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Validates YYYY-MM-DD strictly without Date rollover (e.g. rejects 2026-02-31) */
export function isValidCalendarDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/** Checks that dateStr is today..today+maxAdvanceDays in IST */
export function isWithinAdvanceWindow(dateStr: string, maxAdvanceDays = 30): boolean {
  if (!isValidCalendarDate(dateStr)) return false;
  const today = getNowIST().date;
  const clampedDays = Math.max(1, Math.min(365, Math.floor(maxAdvanceDays || 30)));
  const maxDate = addDaysToDateStr(today, clampedDays);
  return dateStr >= today && dateStr <= maxDate;
}

export function isWeekend(dateStr: string): boolean {
  const dow = getDayOfWeek(dateStr);
  return dow === 0 || dow === 6;
}

export function parseTimeHHMM(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 9 * 60;
  return h * 60 + m;
}

export function formatMinutesToHHMM(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60 - 1, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatMinutesTo12h(totalMinutes: number): string {
  const h24 = Math.floor(totalMinutes / 60) % 24;
  const m = totalMinutes % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatTimeRangeHHMM(openTime: string, closeTime: string): string {
  return `${formatMinutesTo12h(parseTimeHHMM(openTime))} – ${formatMinutesTo12h(parseTimeHHMM(closeTime))}`;
}

export function formatDateReadable(dateStr: string, lang: 'en' | 'mr' = 'en'): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat(lang === 'mr' ? 'mr-IN' : 'en-IN', {
    timeZone: IST_TIMEZONE,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(dt);
}

export function formatDateLong(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(dt);
}

export function formatDateShortChip(dateStr: string): {weekday: string; day: string; month: string} {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return {
    weekday: new Intl.DateTimeFormat('en-IN', {timeZone: IST_TIMEZONE, weekday: 'short'}).format(dt),
    day: String(d),
    month: new Intl.DateTimeFormat('en-IN', {timeZone: IST_TIMEZONE, month: 'short'}).format(dt),
  };
}

export function getHoursForDate(dateStr: string, settings: SalonSettings): {openMin: number; closeMin: number} {
  const range = isWeekend(dateStr) ? settings.weekendHours : settings.weekdayHours;
  return {
    openMin: parseTimeHHMM(range.openTime),
    closeMin: parseTimeHHMM(range.closeTime),
  };
}

export interface ResolvedLunchBreak {
  enabled: boolean;
  startTime: string;
  endTime: string;
  startMinutes: number;
  endMinutes: number;
  label: string;
}

export function getLunchBreakInfo(settings: SalonSettings): ResolvedLunchBreak {
  const raw = settings.lunchBreak;
  const enabled = raw?.enabled ?? true;
  const startTime = raw?.startTime && /^\d{2}:\d{2}$/.test(raw.startTime) ? raw.startTime : '14:00';
  const endTime = raw?.endTime && /^\d{2}:\d{2}$/.test(raw.endTime) ? raw.endTime : '17:00';
  const startMinutes = parseTimeHHMM(startTime);
  const endMinutes = parseTimeHHMM(endTime);
  const label = raw?.label?.trim() || 'Lunch & Rest Time';
  return {
    enabled: enabled && endMinutes > startMinutes,
    startTime,
    endTime,
    startMinutes,
    endMinutes,
    label,
  };
}

export function isSalonOpenNow(settings: SalonSettings, holidays: HolidayItem[]): {open: boolean; label: string} {
  const now = getNowIST();
  const holiday = holidays.find((h) => h.date === now.date);
  if (holiday) {
    return {open: false, label: `Closed · ${holiday.reason}`};
  }
  const {openMin, closeMin} = getHoursForDate(now.date, settings);
  const lunchBreak = getLunchBreakInfo(settings);
  if (lunchBreak.enabled && now.minutes >= lunchBreak.startMinutes && now.minutes < lunchBreak.endMinutes) {
    return {open: false, label: `${lunchBreak.label} · Opens ${formatMinutesTo12h(lunchBreak.endMinutes)}`};
  }
  if (now.minutes >= openMin && now.minutes < closeMin) {
    return {open: true, label: `Open until ${formatMinutesTo12h(closeMin)}`};
  }
  if (now.minutes < openMin) {
    return {open: false, label: `Opens at ${formatMinutesTo12h(openMin)}`};
  }
  return {open: false, label: 'Closed for today'};
}

export function rangesOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

/**
 * Computes privacy-safe time slots for a given date & service duration.
 * Strictly blocks full service duration, overlaps with Pending/Confirmed bookings,
 * blocked times, holidays, past IST slots, and slots ending after closing time.
 */
export function buildSlotsForDate(params: {
  date: string;
  durationMinutes: number;
  settings: SalonSettings;
  bookings: BookingRecord[];
  holidays: HolidayItem[];
  blockedTimes: BlockedTimeItem[];
  currentUserId?: string | null;
  excludeBookingId?: string;
  allowPastForWalkIn?: boolean;
}): {
  holiday?: HolidayItem;
  openMin: number;
  closeMin: number;
  lunchBreak: ResolvedLunchBreak;
  slots: TimeSlotOption[];
} {
  const {
    date,
    durationMinutes,
    settings,
    bookings,
    holidays,
    blockedTimes,
    currentUserId,
    excludeBookingId,
    allowPastForWalkIn = false,
  } = params;

  const {openMin, closeMin} = getHoursForDate(date, settings);
  const lunchBreak = getLunchBreakInfo(settings);
  const holiday = holidays.find((h) => h.date === date);
  if (holiday) {
    return {holiday, openMin, closeMin, lunchBreak, slots: []};
  }

  const now = getNowIST();
  const isToday = date === now.date;
  const isPastDate = date < now.date;

  const interval = Math.max(10, Math.min(60, settings.slotIntervalMinutes || 15));

  const activeBookings = bookings.filter(
    (b) =>
      b.date === date &&
      b.id !== excludeBookingId &&
      (b.status === 'Pending' || b.status === 'Confirmed')
  );

  const dayBlocks = blockedTimes.filter((bl) => bl.date === date);

  const slots: TimeSlotOption[] = [];

  for (let start = openMin; start < closeMin; start += interval) {
    const end = start + durationMinutes;

    // Remove Lunch & Rest Time slots completely and prevent morning slots from running into the break.
    if (lunchBreak.enabled) {
      if (start >= lunchBreak.startMinutes && start < lunchBreak.endMinutes) {
        continue;
      }
      if (rangesOverlap(start, end, lunchBreak.startMinutes, lunchBreak.endMinutes)) {
        continue;
      }
    }

    const label = formatMinutesTo12h(start);
    const endLabel = formatMinutesTo12h(end);

    if (end > closeMin) {
      slots.push({
        startMinutes: start,
        endMinutes: end,
        label,
        endLabel,
        state: 'exceeds_close',
        reason: 'Ends after closing time',
      });
      continue;
    }

    if (!allowPastForWalkIn && (isPastDate || (isToday && start <= now.minutes))) {
      slots.push({
        startMinutes: start,
        endMinutes: end,
        label,
        endLabel,
        state: 'past',
        reason: 'Past time',
      });
      continue;
    }

    const blockHit = dayBlocks.find((bl) => rangesOverlap(start, end, bl.startMinutes, bl.endMinutes));
    if (blockHit) {
      slots.push({
        startMinutes: start,
        endMinutes: end,
        label,
        endLabel,
        state: 'blocked',
        reason: blockHit.reason || 'Unavailable',
      });
      continue;
    }

    const bookingHit = activeBookings.find((b) =>
      rangesOverlap(start, end, b.startMinutes, b.endMinutes)
    );
    if (bookingHit) {
      const isPending = bookingHit.status === 'Pending';
      slots.push({
        startMinutes: start,
        endMinutes: end,
        label,
        endLabel,
        state: isPending ? 'pending' : 'booked',
        occupantFirstName: bookingHit.customerFirstName,
        isOwn: Boolean(currentUserId && bookingHit.customerId === currentUserId),
      });
      continue;
    }

    slots.push({
      startMinutes: start,
      endMinutes: end,
      label,
      endLabel,
      state: 'free',
    });
  }

  return {openMin, closeMin, lunchBreak, slots};
}

/** Returns true if booking is outside the minimum cancellation notice window (in IST) */
export function canCustomerModifyBooking(booking: BookingRecord, noticeHours: number): {
  allowed: boolean;
  reason?: string;
} {
  if (booking.status !== 'Pending' && booking.status !== 'Confirmed') {
    return {allowed: false, reason: `Cannot modify a ${booking.status.toLowerCase()} booking.`};
  }
  const now = getNowIST();
  const [y1, m1, d1] = now.date.split('-').map(Number);
  const [y2, m2, d2] = booking.date.split('-').map(Number);
  const nowEpochMin = Math.floor(Date.UTC(y1, m1 - 1, d1) / 60000) + now.minutes;
  const bookingEpochMin = Math.floor(Date.UTC(y2, m2 - 1, d2) / 60000) + booking.startMinutes;
  const diffMinutes = bookingEpochMin - nowEpochMin;
  const requiredMinutes = Math.max(0, noticeHours) * 60;

  if (diffMinutes <= 0) {
    return {allowed: false, reason: 'This appointment time has already started or passed.'};
  }
  if (booking.status === 'Confirmed' && diffMinutes < requiredMinutes) {
    return {
      allowed: false,
      reason: `Changes require at least ${noticeHours} hour${noticeHours === 1 ? '' : 's'} notice. Please call the salon.`,
    };
  }
  return {allowed: true};
}

export function formatCurrency(amount: number, symbol = '₹'): string {
  return `${symbol}${Math.round(amount).toLocaleString('en-IN')}`;
}

export function extractFirstName(fullName: string): string {
  const clean = fullName.trim().split(/\s+/)[0] || 'Guest';
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}
