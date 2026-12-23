import React, {useEffect, useMemo, useState} from 'react';
import {Calendar, CalendarClock, XCircle} from 'lucide-react';
import {Modal} from '../components/Modal';
import {useApp} from '../context/AppContext';
import {
  addDaysToDateStr,
  buildSlotsForDate,
  canCustomerModifyBooking,
  formatCurrency,
  formatDateReadable,
  formatMinutesTo12h,
  formatTimeRangeHHMM,
  getLunchBreakInfo,
  getNowIST,
} from '../lib/time';
import {cloudApi} from '../repositories/cloudApiRepo';
import type {BlockedTimeItem, BookingRecord} from '../types/salon';

function statusClass(status: BookingRecord['status']): string {
  switch (status) {
    case 'Confirmed':
    case 'Completed':
      return 'status-success';
    case 'Pending':
      return 'status-warn';
    case 'Rejected':
    case 'Cancelled':
    case 'No-show':
      return 'status-danger';
    default:
      return 'bg-elevated text-ink-muted';
  }
}

function paymentBadgeLabel(b: BookingRecord): {label: string; cls: string} {
  if (b.paymentStatus === 'paid') return {label: `${b.paymentMethod.toUpperCase()} · Paid`, cls: 'status-success'};
  if (b.paymentStatus === 'verification_pending')
    return {label: 'Verification pending', cls: 'status-warn'};
  if (b.paymentStatus === 'refunded') return {label: 'Refunded', cls: 'status-info'};
  return {label: 'Cash at salon', cls: 'bg-elevated text-ink-muted'};
}

export const MyBookingsPage: React.FC<{navigate: (to: string) => void}> = ({navigate}) => {
  const {user, settings, holidays, toast, dbTick} = useApp();
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');

  const [cancelTarget, setCancelTarget] = useState<BookingRecord | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<BookingRecord | null>(null);
  const [newDate, setNewDate] = useState(getNowIST().date);
  const [newStartMin, setNewStartMin] = useState<number | null>(null);
  const [slotBookings, setSlotBookings] = useState<BookingRecord[]>([]);
  const [blockedTimes, setBlockedTimes] = useState<BlockedTimeItem[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate('/login?next=/bookings');
      return;
    }
    let active = true;
    setLoading(true);
    cloudApi.bookings
      .listMine()
      .then((rows) => {
        if (active) setBookings(rows);
      })
      .catch(() => {
        if (active) toast('Unable to load your bookings.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user, dbTick, navigate, toast]);

  useEffect(() => {
    if (!rescheduleTarget) return;
    let active = true;
    cloudApi.getSlotBoard(newDate).then(({bookings: bkgs, blockedTimes: blks}) => {
      if (!active) return;
      setSlotBookings(bkgs);
      setBlockedTimes(blks);
    });
    return () => {
      active = false;
    };
  }, [rescheduleTarget, newDate, dbTick]);

  const upcoming = useMemo(
    () => bookings.filter((b) => b.status === 'Pending' || b.status === 'Confirmed'),
    [bookings]
  );
  const past = useMemo(
    () => bookings.filter((b) => b.status !== 'Pending' && b.status !== 'Confirmed'),
    [bookings]
  );
  const displayed = tab === 'upcoming' ? upcoming : past;

  const rescheduleSlots = useMemo(() => {
    if (!rescheduleTarget || !settings) return [];
    return buildSlotsForDate({
      date: newDate,
      durationMinutes: rescheduleTarget.durationMinutes,
      settings,
      bookings: slotBookings,
      holidays,
      blockedTimes,
      excludeBookingId: rescheduleTarget.id,
      currentUserId: user?.id,
    }).slots.filter((s) => s.state === 'free');
  }, [rescheduleTarget, settings, newDate, slotBookings, holidays, blockedTimes, user?.id]);

  const handleCancel = async () => {
    if (!cancelTarget || !user) return;
    setBusy(true);
    try {
      await cloudApi.bookings.cancel(cancelTarget.id);
      toast('Booking cancelled.');
      setCancelTarget(null);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to cancel booking.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleReschedule = async () => {
    if (!rescheduleTarget || !user || newStartMin === null) return;
    setBusy(true);
    try {
      await cloudApi.bookings.reschedule({
        bookingId: rescheduleTarget.id,
        newDate,
        newStartMinutes: newStartMin,
      });
      toast('Booking rescheduled successfully.');
      setRescheduleTarget(null);
      setNewStartMin(null);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to reschedule.', 'error');
    } finally {
      setBusy(false);
    }
  };

  if (!user || !settings) return null;

  const today = getNowIST().date;
  const dateOptions = Array.from({length: 14}, (_, i) => addDaysToDateStr(today, i));

  return (
    <div className="max-w-4xl mx-auto px-4 md:px-6 py-8 md:py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-accent">Your Appointments</p>
          <h1 className="text-3xl font-bold text-ink mt-1">My Bookings</h1>
          <p className="text-sm text-ink-muted mt-1">
            Cancel or reschedule at least {settings.cancellationNoticeHours} hour
            {settings.cancellationNoticeHours === 1 ? '' : 's'} before a confirmed slot.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/book')}
          className="btn-primary px-5 py-2.5 text-sm min-h-[42px] self-start sm:self-auto"
        >
          Book New Slot
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'upcoming'}
          onClick={() => setTab('upcoming')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold min-h-[38px] transition-colors ${
            tab === 'upcoming'
              ? 'bg-accent'
              : 'bg-surface border border-token text-ink-muted hover:text-ink'
          }`}
        >
          Upcoming ({upcoming.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'past'}
          onClick={() => setTab('past')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold min-h-[38px] transition-colors ${
            tab === 'past'
              ? 'bg-accent'
              : 'bg-surface border border-token text-ink-muted hover:text-ink'
          }`}
        >
          History ({past.length})
        </button>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-36 rounded-2xl bg-elevated animate-pulse" />
          ))}
        </div>
      ) : displayed.length === 0 ? (
        <div className="card-surface p-10 text-center space-y-3">
          <Calendar className="w-8 h-8 text-ink-muted mx-auto opacity-70" />
          <p className="text-sm font-medium text-ink">
            {tab === 'upcoming' ? 'No upcoming bookings yet.' : 'No past bookings yet.'}
          </p>
          <p className="text-xs text-ink-muted">
            Check live chair availability and book your next visit in seconds.
          </p>
          <button
            type="button"
            onClick={() => navigate('/book')}
            className="btn-primary px-5 py-2.5 text-sm mt-2"
          >
            Browse Slots
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {displayed.map((b) => {
            const modifyCheck = canCustomerModifyBooking(b, settings.cancellationNoticeHours);
            const payBadge = paymentBadgeLabel(b);

            return (
              <article key={b.id} className="card-surface p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-sans text-base font-bold text-ink">{b.serviceName}</h2>
                      <span className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold ${statusClass(b.status)}`}>
                        {b.status}
                      </span>
                      <span className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold ${payBadge.cls}`}>
                        {payBadge.label}
                      </span>
                    </div>
                    <p className="text-xs font-mono-num text-ink-muted">
                      Ref {b.reference} · {formatDateReadable(b.date)} ·{' '}
                      {formatMinutesTo12h(b.startMinutes)} – {formatMinutesTo12h(b.endMinutes)}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="font-mono-num text-base font-bold text-accent">
                      {formatCurrency(b.finalAmount, settings.currencySymbol)}
                    </div>
                    {b.offerCode && (
                      <div className="text-[11px] text-[var(--status-success)] font-mono-num">
                        Code {b.offerCode}
                      </div>
                    )}
                  </div>
                </div>

                {b.utrNumber && (
                  <p className="text-xs font-mono-num text-ink-muted">
                    UPI UTR: <span className="text-ink">{b.utrNumber}</span>
                  </p>
                )}

                {b.status === 'Rejected' && b.rejectionReason && (
                  <div className="status-danger rounded-xl px-3.5 py-2.5 text-xs leading-relaxed">
                    <strong>Reason from salon:</strong> {b.rejectionReason}
                  </div>
                )}

                {(b.status === 'Pending' || b.status === 'Confirmed') && (
                  <div className="pt-3 border-t border-token flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={!modifyCheck.allowed}
                        onClick={() => {
                          setRescheduleTarget(b);
                          setNewDate(b.date);
                          setNewStartMin(null);
                        }}
                        className="btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs min-h-[38px] disabled:opacity-50"
                      >
                        <CalendarClock className="w-3.5 h-3.5" />
                        <span>Reschedule</span>
                      </button>
                      <button
                        type="button"
                        disabled={!modifyCheck.allowed}
                        onClick={() => setCancelTarget(b)}
                        className="btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs min-h-[38px] text-[var(--status-danger)] disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Cancel</span>
                      </button>
                    </div>
                    {!modifyCheck.allowed && modifyCheck.reason && (
                      <p className="text-[11px] text-ink-muted">{modifyCheck.reason}</p>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Cancel Confirm Modal */}
      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Cancel Booking"
        subtitle={cancelTarget ? `${cancelTarget.serviceName} · ${cancelTarget.reference}` : undefined}
        maxWidthClass="max-w-sm"
      >
        <p className="text-sm text-ink-muted leading-relaxed">
          Are you sure you want to cancel your appointment on{' '}
          <strong className="text-ink">
            {cancelTarget ? formatDateReadable(cancelTarget.date) : ''}
          </strong>{' '}
          at{' '}
          <span className="font-mono-num text-ink">
            {cancelTarget ? formatMinutesTo12h(cancelTarget.startMinutes) : ''}
          </span>
          ? The slot will be released immediately.
        </p>
        <div className="flex gap-2.5 mt-5">
          <button
            type="button"
            onClick={() => setCancelTarget(null)}
            className="btn-secondary flex-1 py-2.5 text-sm"
          >
            Keep Slot
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleCancel}
            className="flex-1 py-2.5 text-sm font-semibold rounded-xl bg-[var(--status-danger)] text-white hover:opacity-90 disabled:opacity-50"
          >
            {busy ? 'Cancelling…' : 'Yes, Cancel'}
          </button>
        </div>
      </Modal>

      {/* Reschedule Modal */}
      <Modal
        open={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        title="Reschedule Booking"
        subtitle={
          rescheduleTarget
            ? `${rescheduleTarget.serviceName} (${rescheduleTarget.durationMinutes} min)`
            : undefined
        }
        maxWidthClass="max-w-lg"
      >
        {rescheduleTarget && (
          <div className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="resched-date" className="text-xs font-semibold text-ink block">
                New date
              </label>
              <select
                id="resched-date"
                value={newDate}
                onChange={(e) => {
                  setNewDate(e.target.value);
                  setNewStartMin(null);
                }}
                className="input-token w-full px-3 py-2.5 text-sm min-h-[42px]"
              >
                {dateOptions.map((d) => (
                  <option key={d} value={d}>
                    {formatDateReadable(d)} {d === today ? '(Today)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-ink">Available free slots (IST)</div>
              {(() => {
                const brk = getLunchBreakInfo(settings);
                return brk.enabled ? (
                  <p className="text-[11px] text-ink-muted">
                    {formatTimeRangeHHMM(brk.startTime, brk.endTime)} is reserved for {brk.label}.
                  </p>
                ) : null;
              })()}
              {rescheduleSlots.length === 0 ? (
                <p className="text-xs text-ink-muted py-4 text-center bg-elevated rounded-xl">
                  No free slots for this date. Try another day.
                </p>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-56 overflow-y-auto pr-1">
                  {rescheduleSlots.map((slot) => {
                    const active = newStartMin === slot.startMinutes;
                    return (
                      <button
                        key={slot.startMinutes}
                        type="button"
                        onClick={() => setNewStartMin(slot.startMinutes)}
                        className={`rounded-xl border px-2 py-2 text-xs font-mono-num font-semibold min-h-[40px] ${
                          active
                            ? 'bg-accent border-transparent'
                            : 'bg-surface border-token text-ink hover:bg-elevated'
                        }`}
                      >
                        {slot.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="btn-secondary flex-1 py-2.5 text-sm"
              >
                Close
              </button>
              <button
                type="button"
                disabled={busy || newStartMin === null}
                onClick={handleReschedule}
                className="btn-primary flex-1 py-2.5 text-sm"
              >
                {busy ? 'Saving…' : 'Confirm New Time'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
