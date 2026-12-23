import React, {useEffect, useMemo, useState} from 'react';
import {
  Check,
  CheckCircle2,
  Coffee,
  Copy,
  ExternalLink,
  Info,
  QrCode,
  ShieldCheck,
  Smartphone,
  Tag,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {
  addDaysToDateStr,
  buildSlotsForDate,
  formatCurrency,
  formatDateLong,
  formatDateShortChip,
  formatMinutesTo12h,
  formatTimeRangeHHMM,
  getLunchBreakInfo,
  getNowIST,
} from '../lib/time';
import {buildUpiPaymentUri, generateUpiQrDataUrl, isValidUpiId} from '../lib/upi';
import {cloudApi} from '../repositories/cloudApiRepo';
import type {
  BlockedTimeItem,
  BookingRecord,
  PaymentMethod,
} from '../types/salon';

export const BookPage: React.FC<{
  search: URLSearchParams;
  navigate: (to: string) => void;
}> = ({search, navigate}) => {
  const {settings, services, offers, holidays, user, toast, dbTick} = useApp();

  const today = useMemo(() => getNowIST().date, []);
  const dateOptions = useMemo(
    () => Array.from({length: 14}, (_, i) => addDaysToDateStr(today, i)),
    [today]
  );

  const initialServiceId = search.get('service') || '';
  const initialCode = search.get('code') || '';

  const [selectedServiceId, setSelectedServiceId] = useState<string>(initialServiceId);
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [selectedStartMin, setSelectedStartMin] = useState<number | null>(null);

  const [offerInput, setOfferInput] = useState<string>(initialCode);
  const [appliedOffer, setAppliedOffer] = useState<{
    code: string;
    discountAmount: number;
    finalAmount: number;
    message: string;
  } | null>(null);
  const [offerError, setOfferError] = useState('');

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [utrNumber, setUtrNumber] = useState('');
  const [customerMobile, setCustomerMobile] = useState(user?.mobile || '');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (user?.mobile) setCustomerMobile(user.mobile);
  }, [user?.mobile]);

  const [slotBoardBookings, setSlotBoardBookings] = useState<BookingRecord[]>([]);
  const [blockedTimes, setBlockedTimes] = useState<BlockedTimeItem[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(true);

  const [qrDataUrl, setQrDataUrl] = useState('');
  const [upiCopied, setUpiCopied] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState<BookingRecord | null>(null);

  // Sync default service once loaded
  useEffect(() => {
    if (!services.length) return;
    const valid = services.some((s) => s.id === selectedServiceId);
    if (!valid) {
      setSelectedServiceId(
        initialServiceId && services.some((s) => s.id === initialServiceId)
          ? initialServiceId
          : services[0].id
      );
    }
  }, [services, selectedServiceId, initialServiceId]);

  const selectedService = useMemo(
    () => services.find((s) => s.id === selectedServiceId) || services[0] || null,
    [services, selectedServiceId]
  );

  // Load privacy-filtered slot board + blocked times from PostgreSQL API
  useEffect(() => {
    let active = true;
    setLoadingSlots(true);
    cloudApi
      .getSlotBoard(selectedDate)
      .then(({bookings: bkgs, blockedTimes: blks}) => {
        if (!active) return;
        setSlotBoardBookings(bkgs);
        setBlockedTimes(blks);
      })
      .catch(() => {
        if (active) toast('Could not load live slot board.', 'error');
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });
    return () => {
      active = false;
    };
  }, [selectedDate, dbTick, toast]);

  // Evaluate pre-filled promo code when service loads
  useEffect(() => {
    if (!selectedService || !initialCode) return;
    cloudApi.evaluateOffer(initialCode, selectedService.id).then((res) => {
      if (res.valid && res.offer) {
        setAppliedOffer({
          code: res.offer.code,
          discountAmount: res.discountAmount,
          finalAmount: res.finalAmount,
          message: res.message,
        });
        setOfferError('');
      }
    });
  }, [selectedService?.id, initialCode]);

  // Revalidate applied offer if service changes
  useEffect(() => {
    if (!appliedOffer || !selectedService) return;
    cloudApi.evaluateOffer(appliedOffer.code, selectedService.id).then((res) => {
      if (res.valid && res.offer) {
        setAppliedOffer({
          code: res.offer.code,
          discountAmount: res.discountAmount,
          finalAmount: res.finalAmount,
          message: res.message,
        });
      } else {
        setAppliedOffer(null);
      }
    });
  }, [selectedService?.id]);

  // Clear selected slot when service or date changes
  useEffect(() => {
    setSelectedStartMin(null);
  }, [selectedDate, selectedService?.id]);

  const upiEnabled = Boolean(settings && isValidUpiId(settings.upiId));

  useEffect(() => {
    if (!upiEnabled && paymentMethod === 'upi') {
      setPaymentMethod('cash');
    }
  }, [upiEnabled, paymentMethod]);

  const finalPrice = useMemo(() => {
    if (!selectedService) return 0;
    if (appliedOffer) return appliedOffer.finalAmount;
    return selectedService.price;
  }, [selectedService, appliedOffer]);

  const upiUri = useMemo(() => {
    if (!upiEnabled || !settings || !selectedService) return '';
    return buildUpiPaymentUri({
      upiId: settings.upiId,
      payeeName: settings.upiPayeeName || settings.brandName,
      amount: finalPrice,
      note: `Atul Salon ${selectedService.name}`.slice(0, 50),
    });
  }, [upiEnabled, settings, selectedService, finalPrice]);

  useEffect(() => {
    if (!upiEnabled || paymentMethod !== 'upi' || !upiUri) {
      setQrDataUrl('');
      return;
    }
    let cancelled = false;
    generateUpiQrDataUrl(upiUri)
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [upiEnabled, paymentMethod, upiUri]);

  const slotResult = useMemo(() => {
    if (!settings || !selectedService) {
      return {
        holiday: undefined,
        openMin: 540,
        closeMin: 1320,
        lunchBreak: {
          enabled: true,
          startTime: '14:00',
          endTime: '17:00',
          startMinutes: 840,
          endMinutes: 1020,
          label: 'Lunch & Rest Time',
        },
        slots: [],
      };
    }
    return buildSlotsForDate({
      date: selectedDate,
      durationMinutes: selectedService.durationMinutes,
      settings,
      bookings: slotBoardBookings,
      holidays,
      blockedTimes,
      currentUserId: user?.id,
    });
  }, [settings, selectedService, selectedDate, slotBoardBookings, holidays, blockedTimes, user?.id]);

  // Split slots cleanly around Lunch & Rest Time (default 2:00 PM – 5:00 PM)
  const visibleSlots = slotResult.slots;
  const activeBreak = settings ? getLunchBreakInfo(settings) : slotResult.lunchBreak;
  const morningSlots = activeBreak.enabled
    ? visibleSlots.filter((s) => s.startMinutes < activeBreak.startMinutes)
    : visibleSlots;
  const eveningSlots = activeBreak.enabled
    ? visibleSlots.filter((s) => s.startMinutes >= activeBreak.endMinutes)
    : [];
  const freeCount = visibleSlots.filter((s) => s.state === 'free').length;

  const handleApplyOffer = async () => {
    if (!selectedService) return;
    setOfferError('');
    try {
      const res = await cloudApi.evaluateOffer(offerInput, selectedService.id);
      if (res.valid && res.offer) {
        setAppliedOffer({
          code: res.offer.code,
          discountAmount: res.discountAmount,
          finalAmount: res.finalAmount,
          message: res.message,
        });
        toast(res.message);
      } else {
        setAppliedOffer(null);
        setOfferError(res.message);
      }
    } catch {
      setOfferError('Could not validate offer code.');
    }
  };

  const handleCopyUpi = () => {
    if (!settings?.upiId) return;
    navigator.clipboard?.writeText(settings.upiId).then(() => {
      setUpiCopied(true);
      toast('UPI ID copied.');
      setTimeout(() => setUpiCopied(false), 2000);
    });
  };

  const handleConfirmBooking = async () => {
    setSubmitError('');
    if (!user) {
      const qs = new URLSearchParams();
      if (selectedService) qs.set('service', selectedService.id);
      if (appliedOffer) qs.set('code', appliedOffer.code);
      navigate(`/login?next=${encodeURIComponent(`/book?${qs.toString()}`)}`);
      return;
    }
    if (!selectedService || selectedStartMin === null) {
      setSubmitError('Please choose a free time slot to continue.');
      return;
    }
    const digits = customerMobile.replace(/\D/g, '');
    if (digits.length > 0 && !/^[6-9]\d{9}$/.test(digits)) {
      setSubmitError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (paymentMethod === 'upi') {
      if (!upiEnabled) {
        setSubmitError('UPI payments are currently switched off. Please pay cash at the salon.');
        return;
      }
      if (utrNumber.trim().length < 6) {
        setSubmitError('Please enter your UPI UTR / reference number (at least 6 characters).');
        return;
      }
    }

    setSubmitting(true);
    try {
      const {booking: created} = await cloudApi.bookings.create({
        customerName: user.name,
        customerMobile: digits || user.mobile,
        customerEmail: user.email,
        serviceId: selectedService.id,
        date: selectedDate,
        startMinutes: selectedStartMin,
        offerCode: appliedOffer?.code,
        paymentMethod,
        utrNumber: paymentMethod === 'upi' ? utrNumber : undefined,
        notes,
      });
      setConfirmedBooking(created);
      setSelectedStartMin(null);
      setUtrNumber('');
      setNotes('');
      toast('Booking saved! Salon owner has been notified.');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to complete booking.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!settings) return null;

  if (confirmedBooking) {
    return (
      <div className="max-w-xl mx-auto px-4 md:px-6 py-10 md:py-16">
        <div className="card-surface p-6 md:p-8 space-y-6 text-center">
          <div className="w-14 h-14 rounded-2xl status-success flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-2xl md:text-3xl font-bold text-ink">
              Slot Request Held
            </h1>
            <p className="text-sm text-ink-muted">
              Reference <span className="font-mono-num text-ink font-semibold">{confirmedBooking.reference}</span>.
              Your slot is <strong className="text-ink">Pending</strong> and held until {settings.ownerName} confirms it.
            </p>
          </div>

          <div className="bg-elevated border border-token rounded-xl p-4 text-left space-y-2.5 text-sm">
            <div className="flex justify-between gap-2">
              <span className="text-ink-muted">Service</span>
              <span className="font-semibold text-ink">{confirmedBooking.serviceName}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-ink-muted">Date</span>
              <span className="font-mono-num text-ink">{formatDateLong(confirmedBooking.date)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-ink-muted">Time (IST)</span>
              <span className="font-mono-num text-ink">
                {formatMinutesTo12h(confirmedBooking.startMinutes)} – {formatMinutesTo12h(confirmedBooking.endMinutes)}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-ink-muted">Amount</span>
              <span className="font-mono-num font-bold text-accent">
                {formatCurrency(confirmedBooking.finalAmount, settings.currencySymbol)}
              </span>
            </div>
            <div className="flex justify-between gap-2 pt-2 border-t border-token">
              <span className="text-ink-muted">Payment</span>
              <span className="font-medium text-ink">
                {confirmedBooking.paymentMethod === 'upi'
                  ? `UPI · Verification pending`
                  : 'Cash at salon'}
              </span>
            </div>
            {confirmedBooking.utrNumber && (
              <div className="flex justify-between gap-2">
                <span className="text-ink-muted">UTR</span>
                <span className="font-mono-num text-ink">{confirmedBooking.utrNumber}</span>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => navigate('/bookings')}
              className="btn-primary flex-1 py-3 text-sm min-h-[44px]"
            >
              View My Bookings
            </button>
            <button
              type="button"
              onClick={() => setConfirmedBooking(null)}
              className="btn-secondary flex-1 py-3 text-sm min-h-[44px]"
            >
              Book Another Slot
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-6 py-8 md:py-10 space-y-8">
      {/* Header */}
      <div className="space-y-1.5">
        <p className="text-xs font-medium text-accent">Live Chair Availability · Asia/Kolkata (IST)</p>
        <h1 className="text-3xl md:text-4xl font-bold text-ink">Book a Slot</h1>
        <p className="text-sm text-ink-muted max-w-2xl">
          Pick your service, choose a date, and view real-time availability. New requests stay{' '}
          <strong className="text-ink">Pending</strong> and hold the full service duration until accepted or rejected.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Left: Steps 1–3 */}
        <div className="lg:col-span-8 space-y-6">
          {/* Step 1: Service Picker */}
          <section className="card-surface p-5 md:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-sans text-base font-bold text-ink">1. Select Service</h2>
              {selectedService && (
                <span className="font-mono-num text-xs text-ink-muted">
                  Blocks {selectedService.durationMinutes} min
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {services.map((srv) => {
                const active = srv.id === selectedService?.id;
                return (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => setSelectedServiceId(srv.id)}
                    className={`rounded-xl border p-4 text-left transition-all flex flex-col justify-between gap-2 min-h-[88px] ${
                      active
                        ? 'border-accent bg-accent-soft'
                        : 'border-token bg-surface hover:border-token-strong hover:bg-elevated'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-sans text-sm font-bold text-ink leading-snug">
                        {srv.name}
                      </span>
                      <span className="font-mono-num text-sm font-bold text-accent shrink-0">
                        {formatCurrency(srv.price, settings.currencySymbol)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-ink-muted">
                      <span>{srv.category}</span>
                      <span className="font-mono-num">{srv.durationMinutes} min</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 2: Date Picker */}
          <section className="card-surface p-5 md:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-sans text-base font-bold text-ink">2. Choose Date</h2>
              <span className="text-xs text-ink-muted">{formatDateLong(selectedDate)}</span>
            </div>

            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
              {dateOptions.map((d) => {
                const chip = formatDateShortChip(d);
                const active = d === selectedDate;
                const isHoliday = holidays.some((h) => h.date === d);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setSelectedDate(d)}
                    className={`shrink-0 min-w-[64px] py-2.5 px-3 rounded-xl border text-center transition-colors ${
                      active
                        ? 'bg-accent border-transparent'
                        : 'bg-surface border-token text-ink hover:bg-elevated'
                    }`}
                  >
                    <div className={`text-[11px] font-medium ${active ? 'opacity-90' : 'text-ink-muted'}`}>
                      {d === today ? 'Today' : chip.weekday}
                    </div>
                    <div className="font-mono-num text-base font-bold mt-0.5">{chip.day}</div>
                    <div className={`text-[10px] ${active ? 'opacity-85' : 'text-ink-muted'}`}>
                      {isHoliday ? 'Closed' : chip.month}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 3: Live Privacy-Safe Slot Board */}
          <section className="card-surface p-5 md:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-sans text-base font-bold text-ink">
                  3. Live Slot Board
                </h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Showing <strong className="text-ink">{freeCount} free</strong> slot{freeCount === 1 ? '' : 's'} for{' '}
                  {selectedService?.durationMinutes} min service. First names only are shown for privacy.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-muted">
                <span>
                  <span className="inline-block w-2 h-2 rounded-sm border border-token bg-surface mr-1 align-middle" />
                  Free
                </span>
                <span>
                  <span className="inline-block w-2 h-2 rounded-sm bg-[var(--status-warn)] mr-1 align-middle" />
                  Pending
                </span>
                <span>
                  <span className="inline-block w-2 h-2 rounded-sm bg-[var(--status-danger)] mr-1 align-middle" />
                  Booked
                </span>
              </div>
            </div>

            {loadingSlots ? (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                {Array.from({length: 10}).map((_, i) => (
                  <div key={i} className="h-[60px] rounded-xl bg-elevated animate-pulse" />
                ))}
              </div>
            ) : slotResult.holiday ? (
              <div className="rounded-xl bg-elevated border border-token p-6 text-center space-y-1.5">
                <p className="text-sm font-semibold text-ink">Salon Closed on This Date</p>
                <p className="text-xs text-ink-muted">{slotResult.holiday.reason}. Please choose another day.</p>
              </div>
            ) : visibleSlots.length === 0 ? (
              <div className="rounded-xl bg-elevated border border-token p-6 text-center">
                <p className="text-sm text-ink-muted">No time slots available on this date.</p>
              </div>
            ) : (
              <div className="space-y-5">
                {(() => {
                  const renderSlotGrid = (group: typeof visibleSlots) => (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                      {group.map((slot) => {
                        const isSelected = selectedStartMin === slot.startMinutes;
                        const disabled = slot.state !== 'free';

                        let toneClass =
                          'bg-surface border-token text-ink hover:border-accent hover:bg-accent-soft';
                        let statusLabel = 'Free';

                        if (isSelected) {
                          toneClass = 'bg-accent border-transparent shadow-sm';
                          statusLabel = 'Selected';
                        } else if (slot.state === 'pending') {
                          toneClass = 'status-warn border-transparent opacity-90 cursor-not-allowed';
                          statusLabel = slot.occupantFirstName
                            ? `Pending · ${slot.occupantFirstName}`
                            : 'Pending';
                        } else if (slot.state === 'booked') {
                          toneClass = 'status-danger border-transparent opacity-85 cursor-not-allowed';
                          statusLabel = slot.occupantFirstName
                            ? `Booked · ${slot.occupantFirstName}`
                            : 'Booked';
                        } else if (slot.state === 'blocked') {
                          toneClass = 'bg-elevated border-token text-ink-muted opacity-75 cursor-not-allowed';
                          statusLabel = slot.reason || 'Blocked';
                        } else if (slot.state === 'past') {
                          toneClass = 'bg-elevated border-token text-ink-muted opacity-55 cursor-not-allowed';
                          statusLabel = 'Past';
                        } else if (slot.state === 'exceeds_close') {
                          toneClass = 'bg-elevated border-token text-ink-muted opacity-55 cursor-not-allowed';
                          statusLabel = 'Past closing';
                        }

                        return (
                          <button
                            key={slot.startMinutes}
                            type="button"
                            disabled={disabled}
                            onClick={() => setSelectedStartMin(slot.startMinutes)}
                            className={`rounded-xl border px-3 py-2.5 text-left transition-all min-h-[58px] flex flex-col justify-center ${toneClass}`}
                          >
                            <span className="font-mono-num text-[13px] font-bold leading-tight">
                              {slot.label}
                            </span>
                            <span className="text-[11px] leading-tight mt-0.5 truncate opacity-90">
                              {statusLabel}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  );

                  if (!activeBreak.enabled) {
                    return renderSlotGrid(visibleSlots);
                  }

                  return (
                    <>
                      {morningSlots.length > 0 && (
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-ink-muted">
                            <span>Morning Session</span>
                            <span className="font-mono-num">
                              {formatMinutesTo12h(slotResult.openMin)} – {formatMinutesTo12h(activeBreak.startMinutes)}
                            </span>
                          </div>
                          {renderSlotGrid(morningSlots)}
                        </div>
                      )}

                      <div className="rounded-xl border border-dashed border-token bg-elevated/70 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-8 h-8 rounded-lg bg-accent-soft text-accent flex items-center justify-center shrink-0">
                            <Coffee className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-ink">{activeBreak.label}</div>
                            <div className="text-[11px] text-ink-muted">
                              Salon break — bookings pause and resume after rest time.
                            </div>
                          </div>
                        </div>
                        <span className="font-mono-num text-xs font-semibold text-accent whitespace-nowrap pl-10 sm:pl-0">
                          {formatTimeRangeHHMM(activeBreak.startTime, activeBreak.endTime)}
                        </span>
                      </div>

                      {eveningSlots.length > 0 && (
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-ink-muted">
                            <span>Evening Session</span>
                            <span className="font-mono-num">
                              {formatMinutesTo12h(activeBreak.endMinutes)} – {formatMinutesTo12h(slotResult.closeMin)}
                            </span>
                          </div>
                          {renderSlotGrid(eveningSlots)}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            )}

            <div className="flex items-start gap-2 text-xs text-ink-muted pt-1">
              <ShieldCheck className="w-4 h-4 text-accent shrink-0 mt-0.5" />
              <span>
                Only first names appear for occupied slots. Mobile numbers, emails, and payment
                records remain private.
              </span>
            </div>
          </section>
        </div>

        {/* Right: Summary, Offer, Payment & Confirm */}
        <aside className="lg:col-span-4 lg:sticky lg:top-[88px]">
          <div className="card-surface p-5 md:p-6 space-y-5">
            <h2 className="font-sans text-base font-bold text-ink">Booking Summary</h2>

            <div className="space-y-2.5 text-sm border-b border-token pb-4">
              <div className="flex justify-between gap-2">
                <span className="text-ink-muted">Service</span>
                <span className="font-semibold text-ink text-right">
                  {selectedService?.name || '—'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-ink-muted">Duration</span>
                <span className="font-mono-num text-ink">
                  {selectedService ? `${selectedService.durationMinutes} min` : '—'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-ink-muted">Date</span>
                <span className="font-mono-num text-ink">{selectedDate}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-ink-muted">Slot (IST)</span>
                <span className="font-mono-num text-ink text-right">
                  {selectedStartMin !== null && selectedService
                    ? `${formatMinutesTo12h(selectedStartMin)} – ${formatMinutesTo12h(
                        selectedStartMin + selectedService.durationMinutes
                      )}`
                    : 'Not selected'}
                </span>
              </div>
            </div>

            {/* Offer Code */}
            <div className="space-y-2 border-b border-token pb-4">
              <label htmlFor="offer-code" className="text-xs font-semibold text-ink flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-accent" />
                <span>Offer Code</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="offer-code"
                  type="text"
                  value={offerInput}
                  onChange={(e) => setOfferInput(e.target.value.toUpperCase())}
                  placeholder={offers[0]?.code || 'ATUL20'}
                  className="input-token flex-1 px-3 py-2 text-xs font-mono-num uppercase min-h-[40px]"
                />
                <button
                  type="button"
                  onClick={handleApplyOffer}
                  className="btn-secondary px-3.5 py-2 text-xs min-h-[40px] whitespace-nowrap"
                >
                  Apply
                </button>
              </div>
              {appliedOffer && (
                <p className="text-xs text-[var(--status-success)] font-medium">
                  {appliedOffer.message}
                </p>
              )}
              {offerError && (
                <p className="text-xs text-[var(--status-danger)] font-medium">{offerError}</p>
              )}
            </div>

            {/* Price Breakdown */}
            <div className="space-y-1.5 text-sm border-b border-token pb-4">
              <div className="flex justify-between">
                <span className="text-ink-muted">Service price</span>
                <span className="font-mono-num text-ink">
                  {formatCurrency(selectedService?.price || 0, settings.currencySymbol)}
                </span>
              </div>
              {appliedOffer && appliedOffer.discountAmount > 0 && (
                <div className="flex justify-between text-[var(--status-success)]">
                  <span>Discount ({appliedOffer.code})</span>
                  <span className="font-mono-num">
                    −{formatCurrency(appliedOffer.discountAmount, settings.currencySymbol)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold pt-1.5">
                <span className="text-ink">Total Payable</span>
                <span className="font-mono-num text-accent">
                  {formatCurrency(finalPrice, settings.currencySymbol)}
                </span>
              </div>
            </div>

            {/* Payment Method */}
            <div className="space-y-3">
              <div className="text-xs font-semibold text-ink">Payment Method</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cash')}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-semibold min-h-[44px] transition-colors ${
                    paymentMethod === 'cash'
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-token bg-surface text-ink-muted hover:text-ink'
                  }`}
                >
                  Cash at Salon
                </button>
                <button
                  type="button"
                  disabled={!upiEnabled}
                  onClick={() => setPaymentMethod('upi')}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-semibold min-h-[44px] transition-colors ${
                    !upiEnabled
                      ? 'border-token bg-elevated text-ink-muted opacity-60 cursor-not-allowed'
                      : paymentMethod === 'upi'
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-token bg-surface text-ink-muted hover:text-ink'
                  }`}
                >
                  {upiEnabled ? 'Pay via UPI' : 'UPI Unavailable'}
                </button>
              </div>

              {!upiEnabled && (
                <p className="text-[11px] text-ink-muted flex items-start gap-1.5 leading-snug">
                  <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-ink-muted" />
                  <span>
                    UPI is switched off until {settings.ownerName} enters a UPI ID in Admin settings.
                  </span>
                </p>
              )}

              {upiEnabled && paymentMethod === 'upi' && (
                <div className="rounded-xl bg-elevated border border-token p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-ink inline-flex items-center gap-1.5">
                      <QrCode className="w-4 h-4 text-accent" />
                      <span>Dynamic UPI QR</span>
                    </span>
                    <span className="font-mono-num font-bold text-accent">
                      {formatCurrency(finalPrice, settings.currencySymbol)}
                    </span>
                  </div>

                  {qrDataUrl && (
                    <div className="bg-white rounded-xl p-3 flex flex-col items-center gap-2 border border-token">
                      <img
                        src={qrDataUrl}
                        alt={`UPI QR code for ${settings.brandName}`}
                        className="w-44 h-44 object-contain"
                      />
                      <span className="font-mono-num text-[11px] text-[#181615]">
                        {settings.upiId}
                      </span>
                    </div>
                  )}

                  <div className="flex flex-col gap-2">
                    <a
                      href={upiUri}
                      className="btn-primary w-full py-2.5 text-xs min-h-[42px] inline-flex items-center justify-center gap-2"
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>Pay with UPI app</span>
                      <ExternalLink className="w-3 h-3 opacity-80" />
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyUpi}
                      className="btn-secondary w-full py-2 text-xs min-h-[38px] inline-flex items-center justify-center gap-1.5"
                    >
                      {upiCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{upiCopied ? 'Copied UPI ID' : 'Copy UPI ID'}</span>
                    </button>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <label htmlFor="utr-input" className="block text-xs font-semibold text-ink">
                      UPI UTR / Reference Number *
                    </label>
                    <input
                      id="utr-input"
                      type="text"
                      value={utrNumber}
                      onChange={(e) => setUtrNumber(e.target.value)}
                      placeholder="e.g. 435910294812"
                      className="input-token w-full px-3 py-2 text-xs font-mono-num min-h-[40px]"
                    />
                    <p className="text-[11px] text-ink-muted">
                      Payment stays <strong>Verification pending</strong> until confirmed by {settings.ownerName}.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Customer Callback Mobile */}
            {user && (
              <div className="space-y-1.5">
                <label htmlFor="booking-mobile" className="block text-xs font-semibold text-ink">
                  Your Mobile Number (for salon callback)
                </label>
                <input
                  id="booking-mobile"
                  type="tel"
                  inputMode="numeric"
                  value={customerMobile}
                  onChange={(e) => setCustomerMobile(e.target.value)}
                  placeholder="10-digit mobile e.g. 9822334455"
                  className="input-token w-full px-3 py-2 text-xs font-mono-num min-h-[40px]"
                />
              </div>
            )}

            {/* Optional Note */}
            <div className="space-y-1.5">
              <label htmlFor="booking-notes" className="block text-xs font-semibold text-ink">
                Notes (optional)
              </label>
              <input
                id="booking-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Low fade, sensitive skin"
                className="input-token w-full px-3 py-2 text-xs min-h-[40px]"
              />
            </div>

            {submitError && (
              <div role="alert" className="status-danger rounded-xl px-3.5 py-2.5 text-xs font-medium">
                {submitError}
              </div>
            )}

            <button
              type="button"
              disabled={submitting || (Boolean(user) && selectedStartMin === null)}
              onClick={handleConfirmBooking}
              className="btn-primary w-full py-3 text-sm min-h-[48px]"
            >
              {!user
                ? 'Login to Confirm Booking'
                : submitting
                ? 'Confirming…'
                : selectedStartMin === null
                ? 'Select a Free Slot'
                : `Confirm Booking · ${formatCurrency(finalPrice, settings.currencySymbol)}`}
            </button>

            <p className="text-[11px] text-ink-muted text-center">
              Cancellation or reschedule allowed up to {settings.cancellationNoticeHours} hour
              {settings.cancellationNoticeHours === 1 ? '' : 's'} before appointment.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
};
