import React, {useMemo, useState} from 'react';
import {Modal} from '../../components/Modal';
import {useApp} from '../../context/AppContext';
import {
  fmt,
  formatMinutesLabel,
  trBreakLabel,
  trServiceName,
  trStatus,
} from '../../i18n/translations';
import {
  addDaysToDateStr,
  buildSlotsForDate,
  formatCurrency,
  formatDateReadable,
  formatMinutesTo12h,
  formatTimeRangeHHMM,
  getLunchBreakInfo,
  getNowIST,
} from '../../lib/time';
import {cloudApi} from '../../repositories/cloudApiRepo';
import type {
  BlockedTimeItem,
  BookingRecord,
  HolidayItem,
  SalonSettings,
} from '../../types/salon';

interface Props {
  bookings: BookingRecord[];
  settings: SalonSettings;
  holidays: HolidayItem[];
  blockedTimes: BlockedTimeItem[];
  focusedBookingId?: string | null;
  toast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
  onRefresh: () => void;
}

function statusPill(status: BookingRecord['status']): string {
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
  }
}

export const AdminAppointmentsTab: React.FC<Props> = ({
  bookings,
  settings,
  holidays,
  blockedTimes,
  focusedBookingId,
  toast,
  onRefresh,
}) => {
  const {lang, t} = useApp();
  const today = getNowIST().date;
  const [filter, setFilter] = useState<'all' | 'pending' | 'today' | 'upi' | 'completed'>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const [rejectTarget, setRejectTarget] = useState<BookingRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const [rescheduleTarget, setRescheduleTarget] = useState<BookingRecord | null>(null);
  const [newDate, setNewDate] = useState(today);
  const [newStartMin, setNewStartMin] = useState<number | null>(null);

  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return bookings
      .filter((b) => {
        if (filter === 'pending' && b.status !== 'Pending') return false;
        if (filter === 'today' && b.date !== today) return false;
        if (filter === 'upi' && b.paymentStatus !== 'verification_pending') return false;
        if (filter === 'completed' && b.status !== 'Completed') return false;
        if (q) {
          return (
            b.customerName.toLowerCase().includes(q) ||
            b.customerMobile.includes(q) ||
            b.reference.toLowerCase().includes(q) ||
            (b.utrNumber || '').toLowerCase().includes(q) ||
            b.serviceName.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (a.status === 'Pending' && b.status !== 'Pending') return -1;
        if (b.status === 'Pending' && a.status !== 'Pending') return 1;
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return a.startMinutes - b.startMinutes;
      });
  }, [bookings, filter, searchTerm, today]);

  const rescheduleSlots = useMemo(() => {
    if (!rescheduleTarget) return [];
    return buildSlotsForDate({
      date: newDate,
      durationMinutes: rescheduleTarget.durationMinutes,
      settings,
      bookings,
      holidays,
      blockedTimes,
      excludeBookingId: rescheduleTarget.id,
      allowPastForWalkIn: true,
    }).slots.filter((s) => s.state === 'free');
  }, [rescheduleTarget, newDate, settings, bookings, holidays, blockedTimes]);

  const runAction = async (bookingId: string, fn: () => Promise<unknown>, okMsg: string) => {
    setBusyId(bookingId);
    try {
      await fn();
      toast(okMsg);
      onRefresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Action failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const dateOptions = Array.from({length: 14}, (_, i) => addDaysToDateStr(today, i));

  React.useEffect(() => {
    if (!focusedBookingId) return;
    setFilter('all');
    const timer = setTimeout(() => {
      const el = document.getElementById(`booking-card-${focusedBookingId}`);
      el?.scrollIntoView({behavior: 'smooth', block: 'center'});
    }, 150);
    return () => clearTimeout(timer);
  }, [focusedBookingId, bookings.length]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            {key: 'all' as const, label: `${t.common.all} (${bookings.length})`},
            {key: 'pending' as const, label: `${t.common.pending} (${bookings.filter((b) => b.status === 'Pending').length})`},
            {key: 'today' as const, label: `${t.common.today} (${bookings.filter((b) => b.date === today).length})`},
            {
              key: 'upi' as const,
              label: `${lang === 'mr' ? 'UPI बाकी' : 'UPI Pending'} (${bookings.filter((b) => b.paymentStatus === 'verification_pending').length})`,
            },
            {
              key: 'completed' as const,
              label: `${trStatus('Completed', lang)} (${bookings.filter((b) => b.status === 'Completed').length})`,
            },
          ].map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold min-h-[36px] whitespace-nowrap transition-colors ${
                filter === f.key
                  ? 'bg-accent'
                  : 'bg-surface border border-token text-ink-muted hover:text-ink'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder={t.admin.searchAppointments}
          className="input-token px-3.5 py-2 text-xs min-h-[38px] md:w-60"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="card-surface p-10 text-center text-sm text-ink-muted">
          {t.admin.noAppointments}
        </div>
      ) : (
        <div className="space-y-3.5">
          {filtered.map((b) => {
            const busy = busyId === b.id;
            const alertFailed = b.alertStatus === 'failed' || b.alertStatus === 'partial_failed';
            const isFocused = focusedBookingId === b.id;
            return (
              <article
                id={`booking-card-${b.id}`}
                key={b.id}
                className={`card-surface p-5 space-y-3.5 ${
                  isFocused ? 'border-2 border-[var(--accent)] ring-2 ring-[var(--accent)]/20' : ''
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-sans text-base font-bold text-ink">{b.customerName}</h3>
                      <span className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold ${statusPill(b.status)}`}>
                        {trStatus(b.status, lang)}
                      </span>
                      {b.paymentStatus === 'verification_pending' && (
                        <span className="status-warn px-2 py-0.5 rounded-lg text-[11px] font-semibold">
                          {t.bookings.verificationPending}
                        </span>
                      )}
                      {b.paymentStatus === 'paid' && (
                        <span className="status-success px-2 py-0.5 rounded-lg text-[11px] font-semibold">
                          {t.bookings.paid} ({b.paymentMethod.toUpperCase()})
                        </span>
                      )}
                      {b.isWalkIn && (
                        <span className="bg-elevated text-ink-muted px-2 py-0.5 rounded-lg text-[11px] font-semibold">
                          {lang === 'mr' ? 'वॉक-इन' : 'Walk-In'}
                        </span>
                      )}
                      {alertFailed && (
                        <span className="status-danger px-2 py-0.5 rounded-lg text-[11px] font-semibold">
                          {lang === 'mr' ? 'अलर्ट अयशस्वी' : 'Alert Failed'}
                        </span>
                      )}
                    </div>

                    <p className="text-sm text-ink">
                      {trServiceName(b.serviceName, lang)} ·{' '}
                      <span className="font-mono-num font-semibold text-accent">
                        {formatCurrency(b.finalAmount, settings.currencySymbol)}
                      </span>
                      {b.offerCode && (
                        <span className="text-xs text-[var(--status-success)] font-mono-num ml-2">
                          ({b.offerCode})
                        </span>
                      )}
                    </p>

                    <p className="text-xs font-mono-num text-ink-muted leading-relaxed">
                      {formatDateReadable(b.date)} · {formatMinutesLabel(formatMinutesTo12h(b.startMinutes), lang)} –{' '}
                      {formatMinutesLabel(formatMinutesTo12h(b.endMinutes), lang)} · {lang === 'mr' ? 'मोबाईल' : 'Mobile'}: {b.customerMobile || '—'}
                      {b.utrNumber ? ` · UTR: ${b.utrNumber}` : ''}
                    </p>
                    {b.notes && (
                      <p className="text-xs text-ink-muted">{lang === 'mr' ? 'सूचना' : 'Note'}: {b.notes}</p>
                    )}
                    {b.rejectionReason && (
                      <p className="text-xs text-[var(--status-danger)]">
                        {lang === 'mr' ? 'नाकारण्याचे कारण' : 'Rejection reason'}: {b.rejectionReason}
                      </p>
                    )}
                    {alertFailed && (
                      <p className="text-xs text-[var(--status-danger)]">
                        {lang === 'mr' ? 'WhatsApp/SMS अलर्ट त्रुटी' : 'Alert error'}: {b.alertError || 'Delivery failed'}
                      </p>
                    )}
                  </div>
                  <span className="text-[11px] font-mono-num text-ink-muted shrink-0">
                    {b.reference}
                  </span>
                </div>

                {/* Action buttons matching screen_48672749.png */}
                <div className="pt-3 border-t border-token flex flex-wrap gap-2">
                  {b.status === 'Pending' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(
                          b.id,
                          () => cloudApi.admin.updateBookingStatus(b.id, 'Confirmed'),
                          `Accepted ${b.customerFirstName}'s booking.`
                        )
                      }
                      className="px-4 py-2 rounded-xl text-xs font-semibold min-h-[38px] bg-[#0F9668] text-white hover:opacity-90 disabled:opacity-50"
                    >
                      {t.admin.accept}
                    </button>
                  )}

                  {(b.status === 'Pending' || b.status === 'Confirmed') && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setRejectTarget(b);
                        setRejectReason('');
                      }}
                      className="px-4 py-2 rounded-xl text-xs font-semibold min-h-[38px] bg-[#DC2626] text-white hover:opacity-90 disabled:opacity-50"
                    >
                      {t.admin.reject}
                    </button>
                  )}

                  {(b.status === 'Pending' || b.status === 'Confirmed') && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setRescheduleTarget(b);
                        setNewDate(b.date);
                        setNewStartMin(null);
                      }}
                      className="btn-secondary px-4 py-2 text-xs min-h-[38px]"
                    >
                      {t.admin.reschedule}
                    </button>
                  )}

                  {alertFailed && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(
                          b.id,
                          async () => {
                            const res = await cloudApi.admin.retryBookingAlert(b.id);
                            if (res.booking.alertStatus === 'failed' || res.booking.alertStatus === 'partial_failed') {
                              throw new Error(res.booking.alertError || 'Retry failed');
                            }
                            return res;
                          },
                          lang === 'mr'
                            ? `${b.reference} साठी मोबाईल अलर्ट पुन्हा पाठवला.`
                            : `Retried mobile alert for ${b.reference}.`
                        )
                      }
                      className="btn-secondary px-4 py-2 text-xs min-h-[38px] text-[var(--status-danger)] border-[var(--status-danger)]"
                    >
                      {lang === 'mr' ? 'अलर्ट पुन्हा पाठवा' : 'Retry Alert'}
                    </button>
                  )}

                  {b.paymentStatus === 'verification_pending' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(
                          b.id,
                          () => cloudApi.admin.updatePaymentStatus(b.id, 'paid'),
                          `Verified UPI payment for ${b.reference}.`
                        )
                      }
                      className="btn-primary px-4 py-2 text-xs min-h-[38px]"
                    >
                      {t.admin.verifyUpi}
                    </button>
                  )}

                  {b.status === 'Confirmed' && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          runAction(
                            b.id,
                            () => cloudApi.admin.updateBookingStatus(b.id, 'Completed'),
                            `Marked ${b.reference} as Completed.`
                          )
                        }
                        className="btn-secondary px-4 py-2 text-xs min-h-[38px] text-[var(--status-success)]"
                      >
                        {t.admin.complete}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          runAction(
                            b.id,
                            () => cloudApi.admin.updateBookingStatus(b.id, 'No-show'),
                            `Marked ${b.reference} as No-show.`
                          )
                        }
                        className="btn-secondary px-4 py-2 text-xs min-h-[38px] text-[var(--status-danger)]"
                      >
                        {t.admin.noShow}
                      </button>
                    </>
                  )}

                  {b.paymentMethod === 'cash' &&
                    b.paymentStatus === 'unpaid' &&
                    b.status !== 'Cancelled' &&
                    b.status !== 'Rejected' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          runAction(
                            b.id,
                            () => cloudApi.admin.updatePaymentStatus(b.id, 'paid'),
                            `Cash payment recorded for ${b.reference}.`
                          )
                        }
                        className="btn-secondary px-4 py-2 text-xs min-h-[38px]"
                      >
                        {t.admin.markCashPaid}
                      </button>
                    )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Reject Reason Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={lang === 'mr' ? 'बुकिंग नाकारा' : 'Reject Booking'}
        subtitle={rejectTarget ? `${rejectTarget.customerName} · ${trServiceName(rejectTarget.serviceName, lang)}` : undefined}
        maxWidthClass="max-w-sm"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="reject-reason" className="block text-xs font-semibold text-ink">
              {lang === 'mr' ? 'कारण (ग्राहकाला दिसेल) *' : 'Reason (shown to customer) *'}
            </label>
            <textarea
              id="reject-reason"
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder={lang === 'mr' ? 'उदा. देखभालीमुळे स्लॉट उपलब्ध नाही.' : 'e.g. Slot temporarily unavailable due to power maintenance.'}
              className="input-token w-full px-3 py-2 text-sm"
            />
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setRejectTarget(null)} className="btn-secondary flex-1 py-2.5 text-sm">
              {t.common.cancel}
            </button>
            <button
              type="button"
              disabled={!rejectReason.trim() || !rejectTarget}
              onClick={async () => {
                if (!rejectTarget) return;
                await runAction(
                  rejectTarget.id,
                  () => cloudApi.admin.updateBookingStatus(rejectTarget.id, 'Rejected', rejectReason),
                  `Rejected ${rejectTarget.customerFirstName}'s request.`
                );
                setRejectTarget(null);
              }}
              className="flex-1 py-2.5 text-sm font-semibold rounded-xl bg-[#DC2626] text-white disabled:opacity-50"
            >
              {lang === 'mr' ? 'नकार निश्चित करा' : 'Confirm Reject'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Admin Reschedule Modal */}
      <Modal
        open={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        title={t.bookings.rescheduleTitle}
        subtitle={rescheduleTarget ? `${rescheduleTarget.customerName} · ${trServiceName(rescheduleTarget.serviceName, lang)}` : undefined}
      >
        {rescheduleTarget && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="adm-resched-date" className="block text-xs font-semibold text-ink">
                {t.book.date}
              </label>
              <select
                id="adm-resched-date"
                value={newDate}
                onChange={(e) => {
                  setNewDate(e.target.value);
                  setNewStartMin(null);
                }}
                className="input-token w-full px-3 py-2.5 text-sm min-h-[42px]"
              >
                {dateOptions.map((d) => (
                  <option key={d} value={d}>
                    {formatDateReadable(d)} {d === today ? `(${t.common.today})` : ''}
                  </option>
                ))}
              </select>
            </div>
            {(() => {
              const brk = getLunchBreakInfo(settings);
              return brk.enabled ? (
                <p className="text-[11px] text-ink-muted">
                  {fmt(t.bookings.breakReserved, {
                    range: formatMinutesLabel(formatTimeRangeHHMM(brk.startTime, brk.endTime), lang),
                    label: trBreakLabel(brk.label, lang),
                  })}
                </p>
              ) : null;
            })()}
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-56 overflow-y-auto pr-1">
              {rescheduleSlots.map((slot) => (
                <button
                  key={slot.startMinutes}
                  type="button"
                  onClick={() => setNewStartMin(slot.startMinutes)}
                  className={`rounded-xl border px-2 py-2 text-xs font-mono-num font-semibold min-h-[40px] ${
                    newStartMin === slot.startMinutes
                      ? 'bg-accent border-transparent'
                      : 'bg-surface border-token text-ink hover:bg-elevated'
                  }`}
                >
                  {formatMinutesLabel(slot.label, lang)}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setRescheduleTarget(null)} className="btn-secondary flex-1 py-2.5 text-sm">
                {t.common.close}
              </button>
              <button
                type="button"
                disabled={newStartMin === null}
                onClick={async () => {
                  if (newStartMin === null) return;
                  await runAction(
                    rescheduleTarget.id,
                    () =>
                      cloudApi.admin.rescheduleBooking({
                        bookingId: rescheduleTarget.id,
                        newDate,
                        newStartMinutes: newStartMin,
                      }),
                    `Moved ${rescheduleTarget.reference} to ${formatMinutesTo12h(newStartMin)}.`
                  );
                  setRescheduleTarget(null);
                }}
                className="btn-primary flex-1 py-2.5 text-sm"
              >
                {t.bookings.confirmNewTime}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
