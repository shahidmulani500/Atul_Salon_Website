import React, {useEffect, useState} from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  MessageSquare,
  Phone,
  Scissors,
  XCircle,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {formatMinutesLabel, trBrand, trServiceName, trStatus} from '../i18n/translations';
import {
  clearAdminSessionToken,
  getAdminSessionToken,
  type AdminIdentity,
} from '../lib/adminAuth';
import {formatCurrency, formatDateReadable, formatMinutesTo12h} from '../lib/time';
import {cloudApi} from '../repositories/cloudApiRepo';
import type {BookingRecord} from '../types/salon';
import {AdminLoginView} from './admin/AdminLoginView';

export const QuickActionPage: React.FC<{
  search: URLSearchParams;
  navigate: (to: string) => void;
}> = ({search, navigate}) => {
  const {settings, lang, t, toast} = useApp();
  const token = (search.get('token') || '').trim();

  const [authChecking, setAuthChecking] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);
  const [envConfigured, setEnvConfigured] = useState(false);
  const [adminIdentity, setAdminIdentity] = useState<AdminIdentity | null>(null);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [booking, setBooking] = useState<BookingRecord | null>(null);
  const [currencySymbol, setCurrencySymbol] = useState(settings?.currencySymbol || '₹');
  const [brandName, setBrandName] = useState(settings?.brandName || 'Salon');
  const [alreadyUsed, setAlreadyUsed] = useState(false);
  const [expired, setExpired] = useState(false);
  const [actionTaken, setActionTaken] = useState<string | null>(null);
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const status = await cloudApi.adminAuth.getStatus();
        if (!active) return;
        setSetupRequired(status.setupRequired);
        setEnvConfigured(status.envConfigured);

        if (getAdminSessionToken()) {
          try {
            const me = await cloudApi.adminAuth.getMe();
            if (active) setAdminIdentity(me);
          } catch {
            clearAdminSessionToken();
            if (active) setAdminIdentity(null);
          }
        } else {
          // Strict Admin login required on quick-action entry
          if (active) setAdminIdentity(null);
        }
      } catch {
        if (active) setAdminIdentity(null);
      } finally {
        if (active) setAuthChecking(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (authChecking || !adminIdentity) return;
    let active = true;
    if (!token) {
      setErrorMsg(
        lang === 'mr' ? 'अवैध मोबाइल क्विक-ॲक्शन लिंक.' : 'Invalid mobile quick-action link.'
      );
      setLoading(false);
      return;
    }
    setLoading(true);
    (async () => {
      try {
        const data = await cloudApi.quickAction.getDetails(token);
        if (!active) return;
        setBooking(data.booking);
        setCurrencySymbol(data.currencySymbol);
        setBrandName(data.brandName);
        setAlreadyUsed(data.alreadyUsed);
        setActionTaken(data.actionTaken);
        setExpired(data.expired);
      } catch (err) {
        if (!active) return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : lang === 'mr'
              ? 'बुकिंग माहिती लोड करता आली नाही.'
              : 'Could not load booking request.'
        );
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [authChecking, adminIdentity, token, lang]);

  const handleRespond = async (action: 'accept' | 'reject') => {
    if (!token) return;
    setSubmitting(true);
    try {
      const res = await cloudApi.quickAction.respond({
        token,
        action,
        rejectionReason: action === 'reject' ? rejectReason.trim() : undefined,
      });
      setBooking(res.booking);
      setAlreadyUsed(true);
      setActionTaken(res.actionTaken);
      setShowRejectBox(false);
      toast(
        action === 'accept'
          ? lang === 'mr'
            ? 'बुकिंग त्वरित स्वीकारले आणि ग्राहकाला कळवले.'
            : 'Booking confirmed and customer notified.'
          : lang === 'mr'
            ? 'बुकिंग विनंती नाकारली.'
            : 'Booking request declined.',
        action === 'accept' ? 'success' : 'info'
      );
    } catch (err) {
      toast(
        err instanceof Error
          ? err.message
          : lang === 'mr'
            ? 'कृती करता आली नाही.'
            : 'Could not complete action.',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const waHref = (() => {
    if (!booking?.customerMobile) return null;
    const digits = booking.customerMobile.replace(/\D/g, '');
    const phone10 = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits.slice(-10);
    if (!/^[6-9]\d{9}$/.test(phone10)) return null;
    const timeText = `${formatMinutesTo12h(booking.startMinutes)} - ${formatMinutesTo12h(booking.endMinutes)}`;
    const msg =
      booking.status === 'Confirmed'
        ? `Namaste ${booking.customerFirstName}! Your ${booking.serviceName} booking (${booking.reference}) at ${brandName} on ${booking.date} (${timeText} IST) is CONFIRMED.`
        : `Namaste ${booking.customerFirstName}, update regarding your ${booking.serviceName} request (${booking.reference}) at ${brandName}.`;
    return `https://wa.me/91${phone10}?text=${encodeURIComponent(msg)}`;
  })();

  if (authChecking) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center text-xs text-ink-muted">
        {t.admin.openingPortal}
      </div>
    );
  }

  if (!adminIdentity) {
    return (
      <AdminLoginView
        brandName={settings?.brandName || brandName}
        setupRequired={setupRequired}
        envConfigured={envConfigured}
        onAuthenticated={(identity) => {
          setSetupRequired(false);
          setAdminIdentity(identity);
        }}
        onNavigateHome={() => navigate('/')}
        toast={toast}
      />
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-10 space-y-5">
      <div className="card-surface p-6 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
              {trBrand(brandName, lang)} · {lang === 'mr' ? 'मोबाईल त्वरित निर्णय' : 'Mobile Quick Action'}
            </p>
            <h1 className="text-xl font-bold text-ink mt-0.5">
              {lang === 'mr' ? 'बुकिंग विनंती तपासा' : 'Review Booking Request'}
            </h1>
          </div>
          {booking && (
            <span className="font-mono-num text-xs font-semibold px-2.5 py-1 rounded-lg bg-elevated text-ink">
              {booking.reference}
            </span>
          )}
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs text-ink-muted">
            {lang === 'mr' ? 'विनंती लोड होत आहे…' : 'Loading booking details…'}
          </div>
        ) : errorMsg || !booking ? (
          <div className="space-y-4">
            <div className="status-danger rounded-xl px-4 py-3 text-xs font-medium">{errorMsg}</div>
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="btn-primary w-full py-2.5 text-sm"
            >
              {lang === 'mr' ? 'ॲडमिन पोर्टल उघडा' : 'Open Admin Portal'}
            </button>
          </div>
        ) : (
          <>
            <div className="rounded-xl border border-token bg-elevated/60 p-4 space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-ink text-base">{booking.customerName}</span>
                <span
                  className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold ${
                    booking.status === 'Confirmed'
                      ? 'status-success'
                      : booking.status === 'Pending'
                        ? 'status-warn'
                        : 'status-danger'
                  }`}
                >
                  {trStatus(booking.status, lang)}
                </span>
              </div>

              <div className="flex items-center gap-2 text-xs text-ink-muted">
                <Scissors className="w-3.5 h-3.5 text-accent shrink-0" />
                <span className="text-ink font-medium">{trServiceName(booking.serviceName, lang)}</span>
                <span className="font-mono-num font-bold text-accent ml-auto">
                  {formatCurrency(booking.finalAmount, currencySymbol)}
                </span>
              </div>

              <div className="flex items-center gap-2 text-xs text-ink-muted">
                <Calendar className="w-3.5 h-3.5 text-accent shrink-0" />
                <span>{formatDateReadable(booking.date, lang)}</span>
              </div>

              <div className="flex items-center gap-2 text-xs text-ink-muted font-mono-num">
                <Clock className="w-3.5 h-3.5 text-accent shrink-0" />
                <span>
                  {formatMinutesLabel(formatMinutesTo12h(booking.startMinutes), lang)} –{' '}
                  {formatMinutesLabel(formatMinutesTo12h(booking.endMinutes), lang)}
                </span>
              </div>

              {booking.customerMobile && (
                <div className="flex items-center gap-2 text-xs text-ink-muted font-mono-num">
                  <Phone className="w-3.5 h-3.5 text-accent shrink-0" />
                  <a href={`tel:+91${booking.customerMobile.slice(-10)}`} className="text-ink hover:underline">
                    +91 {booking.customerMobile.slice(-10)}
                  </a>
                </div>
              )}

              <div className="text-xs text-ink-muted pt-1 border-t border-token">
                {lang === 'mr' ? 'पेमेंट' : 'Payment'}:{' '}
                <span className="font-semibold text-ink uppercase">{booking.paymentMethod}</span>
                {booking.utrNumber ? ` · UTR: ${booking.utrNumber}` : ''}
              </div>
              {booking.notes && (
                <div className="text-xs text-ink-muted">
                  {lang === 'mr' ? 'सूचना' : 'Note'}: {booking.notes}
                </div>
              )}
            </div>

            {alreadyUsed || booking.status !== 'Pending' ? (
              <div className="space-y-3">
                <div className="rounded-xl border border-token bg-elevated px-4 py-3 text-xs text-ink leading-relaxed flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[var(--status-success)] shrink-0" />
                  <span>
                    {lang === 'mr'
                      ? `ही विनंती आधीच प्रक्रिया केली आहे (${trStatus(booking.status, lang)}).`
                      : `This request has been ${actionTaken === 'reject' ? 'declined' : trStatus(booking.status, lang).toLowerCase()}.`}
                  </span>
                </div>
                {waHref && (
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary w-full inline-flex items-center justify-center gap-2 py-2.5 text-xs font-semibold"
                  >
                    <MessageSquare className="w-4 h-4 text-accent" />
                    <span>{lang === 'mr' ? 'ग्राहकाला WhatsApp संदेश पाठवा' : 'Send WhatsApp Confirmation to Customer'}</span>
                  </a>
                )}
              </div>
            ) : expired ? (
              <div className="status-warn rounded-xl px-4 py-3 text-xs">
                {lang === 'mr'
                  ? 'या मोबाइल लिंकची मुदत संपली आहे. कृपया ॲडमिन पोर्टलमधून निर्णय घ्या.'
                  : 'This quick-action link has expired. Open the Admin Portal to respond.'}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleRespond('accept')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F9668] text-white py-3 text-sm font-semibold hover:opacity-90 disabled:opacity-50 min-h-[46px]"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{t.admin.accept}</span>
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setShowRejectBox((v) => !v)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#DC2626] text-white py-3 text-sm font-semibold hover:opacity-90 disabled:opacity-50 min-h-[46px]"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>{t.admin.reject}</span>
                  </button>
                </div>

                {showRejectBox && (
                  <div className="space-y-2.5 rounded-xl border border-token bg-elevated/60 p-3.5">
                    <textarea
                      rows={2}
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder={
                        lang === 'mr'
                          ? 'नाकारण्याचे कारण (ऐच्छिक)...'
                          : 'Reason for declining (optional)...'
                      }
                      className="input-token w-full px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleRespond('reject')}
                      className="w-full py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
                    >
                      {lang === 'mr' ? 'नकार निश्चित करा' : 'Confirm Decline'}
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="pt-2 border-t border-token flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => navigate('/admin')}
                className="font-semibold text-accent hover:underline"
              >
                {lang === 'mr' ? 'पूर्ण ॲडमिन पोर्टल →' : 'Full Admin Portal →'}
              </button>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="inline-flex items-center gap-1 text-ink-muted hover:text-ink"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{t.nav.home}</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
