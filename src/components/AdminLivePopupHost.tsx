import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  BellRing,
  CheckCircle2,
  Clock,
  MessageSquare,
  Phone,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {formatMinutesLabel, trServiceName, trStatus} from '../i18n/translations';
import {getAdminSessionToken} from '../lib/adminAuth';
import {formatCurrency, formatDateReadable, formatMinutesTo12h} from '../lib/time';
import {cloudApi} from '../repositories/cloudApiRepo';
import type {BookingRecord} from '../types/salon';

const SOUND_PREF_KEY = 'atul_salon_admin_popup_sound';

interface PopupAlertEntry {
  booking: BookingRecord;
  isTest: boolean;
  autoAccepted: boolean;
  receivedAt: string;
}

function playNotificationChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [880, 1174.66]; // Crisp pleasant A5 -> D6 chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.13;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.26);
    });
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 800);
  } catch {
    // Ignore autoplay restriction errors before user gesture
  }
}

async function triggerMobileOsNotification(
  booking: BookingRecord,
  isTest: boolean,
  lang: 'en' | 'mr',
  currencySymbol: string,
  brandName: string
) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const title = isTest
    ? lang === 'mr'
      ? `${brandName} · चाचणी पॉप-अप संदेश`
      : `${brandName} · Test Pop-Up Alert`
    : lang === 'mr'
      ? `नवीन बुकिंग विनंती · ${booking.customerName}`
      : `New Booking Request · ${booking.customerName}`;
  const timeText = `${formatMinutesTo12h(booking.startMinutes)}`;
  const body = `${trServiceName(booking.serviceName, lang)} (${currencySymbol}${booking.finalAmount}) · ${formatDateReadable(booking.date, lang)} ${timeText}`;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: `atul-bkg-${booking.id}`,
          requireInteraction: !isTest,
          data: {bookingId: booking.id, url: '/admin'},
          actions: isTest
            ? [{action: 'open', title: lang === 'mr' ? 'पोर्टल उघडा' : 'Open Portal'}]
            : [
                {action: 'accept', title: lang === 'mr' ? '✓ स्वीकारा' : '✓ Accept'},
                {action: 'open', title: lang === 'mr' ? 'पहा' : 'View'},
              ],
        } as NotificationOptions);
        return;
      }
    }
    const n = new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      tag: `atul-bkg-${booking.id}`,
    });
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch {
    // Notification blocked or unsupported in embedded frame
  }
}

export const AdminLivePopupHost: React.FC<{navigate: (to: string) => void}> = ({navigate}) => {
  const {settings, lang, t, toast} = useApp();
  const [adminTokenPresent, setAdminTokenPresent] = useState(() => Boolean(getAdminSessionToken()));
  const [queue, setQueue] = useState<PopupAlertEntry[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectModeId, setRejectModeId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [acceptedPreview, setAcceptedPreview] = useState<BookingRecord | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SOUND_PREF_KEY) !== 'off';
    } catch {
      return true;
    }
  });

  const soundRef = useRef(soundEnabled);
  const langRef = useRef(lang);
  const currencyRef = useRef(settings?.currencySymbol || '₹');
  const brandRef = useRef(settings?.brandName || 'Salon');
  useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);
  useEffect(() => {
    langRef.current = lang;
  }, [lang]);
  useEffect(() => {
    currencyRef.current = settings?.currencySymbol || '₹';
  }, [settings?.currencySymbol]);
  useEffect(() => {
    brandRef.current = settings?.brandName || 'Salon';
  }, [settings?.brandName]);

  useEffect(() => {
    const syncToken = () => {
      const hasTok = Boolean(getAdminSessionToken());
      setAdminTokenPresent(hasTok);
      if (!hasTok) {
        setQueue([]);
        setAcceptedPreview(null);
      }
    };
    window.addEventListener('atul-salon-admin-session-changed', syncToken);
    return () => window.removeEventListener('atul-salon-admin-session-changed', syncToken);
  }, []);

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    try {
      localStorage.setItem(SOUND_PREF_KEY, next ? 'on' : 'off');
    } catch {}
  };

  const enqueuePopup = useCallback((entry: PopupAlertEntry) => {
    setQueue((prev) => {
      if (prev.some((p) => p.booking.id === entry.booking.id)) {
        return prev;
      }
      return [...prev, entry];
    });
    if (soundRef.current) {
      playNotificationChime();
    }
    try {
      if ('vibrate' in navigator) {
        navigator.vibrate([160, 70, 160]);
      }
    } catch {}
    triggerMobileOsNotification(
      entry.booking,
      entry.isTest,
      langRef.current,
      currencyRef.current,
      brandRef.current
    );
  }, []);

  // Listen for Service Worker notification action clicks ("✓ Accept") — strictly requires Admin token
  useEffect(() => {
    if (!('serviceWorker' in navigator) || !adminTokenPresent) return;
    const onMessage = async (event: MessageEvent) => {
      const data = event.data as {type?: string; action?: string; bookingId?: string} | undefined;
      if (!data || data.type !== 'ATUL_SALON_NOTIFICATION_ACTION') return;
      if (!getAdminSessionToken()) {
        navigate('/admin');
        return;
      }
      if (data.action === 'accept' && data.bookingId && !data.bookingId.startsWith('test-popup-')) {
        try {
          await cloudApi.admin.updateBookingStatus(data.bookingId, 'Confirmed');
          setQueue((prev) => prev.filter((item) => item.booking.id !== data.bookingId));
          toast(
            langRef.current === 'mr'
              ? 'सूचनेवरून बुकिंग थेट स्वीकारले!'
              : 'Booking accepted directly from mobile notification!'
          );
        } catch {
          navigate('/admin');
        }
      } else {
        navigate('/admin');
      }
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, [adminTokenPresent, navigate, toast]);

  // Authenticated SSE real-time stream (strictly requires standalone Admin session token)
  useEffect(() => {
    if (!adminTokenPresent) return;

    let cancelled = false;
    let controller: AbortController | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = async () => {
      if (cancelled) return;
      controller = new AbortController();
      try {
        const token = getAdminSessionToken();
        if (!token || cancelled) return;

        const res = await fetch('/api/admin/events', {
          headers: {Authorization: `Bearer ${token}`},
          signal: controller.signal,
        });
        if (!res.ok || !res.body) {
          throw new Error(`Stream HTTP ${res.status}`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (!cancelled) {
          const {value, done} = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, {stream: true});

          let boundary = buffer.indexOf('\n\n');
          while (boundary !== -1) {
            const rawFrame = buffer.slice(0, boundary);
            buffer = buffer.slice(boundary + 2);
            boundary = buffer.indexOf('\n\n');

            if (!rawFrame.trim() || rawFrame.startsWith(':')) continue;
            let eventName = 'message';
            const dataLines: string[] = [];
            for (const line of rawFrame.split('\n')) {
              if (line.startsWith('event:')) {
                eventName = line.slice('event:'.length).trim();
              } else if (line.startsWith('data:')) {
                dataLines.push(line.slice('data:'.length).trim());
              }
            }
            if (!dataLines.length) continue;
            try {
              const payload = JSON.parse(dataLines.join('\n')) as {
                booking?: BookingRecord;
                autoAccepted?: boolean;
              };
              if (eventName === 'booking:created' && payload.booking) {
                enqueuePopup({
                  booking: payload.booking,
                  isTest: false,
                  autoAccepted: Boolean(payload.autoAccepted),
                  receivedAt: new Date().toISOString(),
                });
                window.dispatchEvent(new CustomEvent('atul-salon-db-changed'));
              } else if (eventName === 'test:alert' && payload.booking) {
                enqueuePopup({
                  booking: payload.booking,
                  isTest: true,
                  autoAccepted: false,
                  receivedAt: new Date().toISOString(),
                });
              } else if (eventName === 'booking:updated' && payload.booking) {
                const updated = payload.booking;
                if (updated.status !== 'Pending') {
                  setQueue((prev) => prev.filter((item) => item.booking.id !== updated.id));
                }
                window.dispatchEvent(new CustomEvent('atul-salon-db-changed'));
              }
            } catch {
              // Ignore malformed JSON frames
            }
          }
        }
      } catch {
        // Reconnect cleanly after brief backoff
      } finally {
        if (!cancelled) {
          retryTimer = setTimeout(connect, 4500);
        }
      }
    };

    connect();
    return () => {
      cancelled = true;
      controller?.abort();
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [adminTokenPresent, enqueuePopup]);

  if (!adminTokenPresent) return null;
  const current = queue[0] || null;
  if (!current && !acceptedPreview) return null;

  const currency = settings?.currencySymbol || '₹';
  const adminMobileDisplay = settings?.mobile ? `+91 ${settings.mobile}` : '';

  const dismissCurrent = () => {
    if (acceptedPreview) {
      setAcceptedPreview(null);
      return;
    }
    if (!current) return;
    setRejectModeId(null);
    setRejectReason('');
    setQueue((prev) => prev.slice(1));
  };

  const handleAccept = async (entry: PopupAlertEntry) => {
    setBusyId(entry.booking.id);
    try {
      let updatedBooking = entry.booking;
      if (!entry.isTest) {
        updatedBooking = await cloudApi.admin.updateBookingStatus(entry.booking.id, 'Confirmed');
      } else {
        updatedBooking = {...entry.booking, status: 'Confirmed'};
      }
      setQueue((prev) => prev.filter((p) => p.booking.id !== entry.booking.id));
      setAcceptedPreview(updatedBooking);
      toast(
        entry.isTest
          ? lang === 'mr'
            ? 'चाचणी पॉप-अप स्वीकारली (डेमो).'
            : 'Test mobile popup accepted.'
          : lang === 'mr'
            ? `${updatedBooking.customerFirstName} चे बुकिंग स्वीकारले!`
            : `Accepted ${updatedBooking.customerFirstName}'s booking!`
      );
      setTimeout(() => {
        setAcceptedPreview((prev) => (prev?.id === updatedBooking.id ? null : prev));
      }, 6500);
    } catch (err) {
      toast(
        err instanceof Error
          ? err.message
          : lang === 'mr'
            ? 'बुकिंग स्वीकारता आले नाही.'
            : 'Could not accept booking.',
        'error'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (entry: PopupAlertEntry) => {
    const reason = rejectReason.trim() || (lang === 'mr' ? 'स्लॉट उपलब्ध नाही.' : 'Slot unavailable.');
    setBusyId(entry.booking.id);
    try {
      if (!entry.isTest) {
        await cloudApi.admin.updateBookingStatus(entry.booking.id, 'Rejected', reason);
      }
      setQueue((prev) => prev.filter((p) => p.booking.id !== entry.booking.id));
      setRejectModeId(null);
      setRejectReason('');
      toast(
        lang === 'mr' ? 'विनंती नाकारली.' : 'Booking request declined.',
        'info'
      );
    } catch (err) {
      toast(
        err instanceof Error
          ? err.message
          : lang === 'mr'
            ? 'विनंती नाकारता आली नाही.'
            : 'Could not decline booking.',
        'error'
      );
    } finally {
      setBusyId(null);
    }
  };

  const buildCustomerWaHref = (b: BookingRecord): string | null => {
    const digits = (b.customerMobile || '').replace(/\D/g, '');
    const phone10 = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits.slice(-10);
    if (!/^[6-9]\d{9}$/.test(phone10)) return null;
    const msg = `Namaste ${b.customerFirstName}! Your ${b.serviceName} booking (${b.reference}) at ${settings?.brandName || 'Salon'} on ${b.date} at ${formatMinutesTo12h(b.startMinutes)} IST is CONFIRMED.`;
    return `https://wa.me/91${phone10}?text=${encodeURIComponent(msg)}`;
  };

  if (acceptedPreview && !current) {
    const waHref = buildCustomerWaHref(acceptedPreview);
    return (
      <div
        role="dialog"
        aria-label="Booking accepted"
        className="animate-toast-in fixed bottom-20 md:bottom-6 right-4 left-4 md:left-auto md:w-[400px] z-[60] rounded-2xl border-2 border-[#0F9668] bg-surface p-4 shadow-xl space-y-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 text-[#0F9668] font-bold text-sm">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              {lang === 'mr'
                ? `पुष्टी झाली · ${acceptedPreview.reference}`
                : `Confirmed · ${acceptedPreview.reference}`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setAcceptedPreview(null)}
            aria-label={t.common.close}
            className="p-1 text-ink-muted hover:text-ink"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs text-ink-muted">
          {acceptedPreview.customerName} · {trServiceName(acceptedPreview.serviceName, lang)} ·{' '}
          {formatMinutesLabel(formatMinutesTo12h(acceptedPreview.startMinutes), lang)}
        </p>
        <div className="flex gap-2">
          {waHref && (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold"
            >
              <MessageSquare className="w-3.5 h-3.5 text-accent" />
              <span>{lang === 'mr' ? 'WhatsApp पाठवा' : 'Send WhatsApp'}</span>
            </a>
          )}
          <button
            type="button"
            onClick={() => setAcceptedPreview(null)}
            className="btn-primary px-4 py-2 text-xs"
          >
            {t.common.done}
          </button>
        </div>
      </div>
    );
  }

  if (!current) return null;
  const b = current.booking;
  const isRejecting = rejectModeId === b.id;
  const isBusy = busyId === b.id;
  const custPhone10 = (b.customerMobile || '').replace(/\D/g, '').slice(-10);

  return (
    <div
      role="alertdialog"
      aria-live="assertive"
      aria-label={lang === 'mr' ? 'नवीन बुकिंग पॉप-अप संदेश' : 'Live Booking Pop-Up Message'}
      className="animate-toast-in fixed bottom-20 md:bottom-6 right-4 left-4 md:left-auto md:w-[420px] z-[60] rounded-2xl border-2 border-[var(--accent)] bg-surface p-4 md:p-5 shadow-2xl space-y-3.5"
    >
      {/* Top Bar */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-accent-soft text-accent flex items-center justify-center shrink-0">
            <BellRing className="w-4 h-4 animate-pulse" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-bold text-accent uppercase tracking-wide truncate">
              {current.isTest
                ? lang === 'mr'
                  ? `चाचणी पॉप-अप${adminMobileDisplay ? ` (${adminMobileDisplay})` : ''}`
                  : `Test Pop-Up${adminMobileDisplay ? ` (${adminMobileDisplay})` : ''}`
                : current.autoAccepted
                  ? lang === 'mr'
                    ? 'स्वयं-स्वीकृत बुकिंग'
                    : 'Auto-Confirmed Booking'
                  : lang === 'mr'
                    ? `नवीन बुकिंग विनंती${adminMobileDisplay ? ` · ${adminMobileDisplay}` : ''}`
                    : `New Request${adminMobileDisplay ? ` · ${adminMobileDisplay}` : ''}`}
            </div>
            <div className="text-[11px] font-mono-num text-ink-muted">
              {b.reference}
              {queue.length > 1
                ? lang === 'mr'
                  ? ` · रांगेत +${queue.length - 1}`
                  : ` · +${queue.length - 1} more`
                : ''}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={toggleSound}
            aria-label={soundEnabled ? 'Mute alert sound' : 'Enable alert sound'}
            title={soundEnabled ? 'Sound ON' : 'Sound OFF'}
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-elevated"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={dismissCurrent}
            aria-label={t.common.close}
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-elevated"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Booking Summary */}
      <div className="rounded-xl border border-token bg-elevated/70 p-3.5 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="font-bold text-ink text-sm md:text-base truncate">{b.customerName}</div>
          <span className="font-mono-num font-bold text-sm text-accent shrink-0">
            {formatCurrency(b.finalAmount, currency)}
          </span>
        </div>
        <div className="text-xs font-medium text-ink">
          {trServiceName(b.serviceName, lang)} ·{' '}
          <span className="text-ink-muted uppercase">{b.paymentMethod}</span>
          {b.utrNumber ? <span className="font-mono-num text-ink-muted"> · UTR {b.utrNumber}</span> : null}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono-num text-ink-muted pt-0.5">
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-accent" />
            {formatDateReadable(b.date, lang)} · {formatMinutesLabel(formatMinutesTo12h(b.startMinutes), lang)}
          </span>
          {custPhone10.length === 10 && (
            <a
              href={`tel:+91${custPhone10}`}
              className="inline-flex items-center gap-1 text-accent hover:underline"
            >
              <Phone className="w-3 h-3" />
              <span>{custPhone10}</span>
            </a>
          )}
        </div>
        {b.notes && (
          <p className="text-[11px] text-ink-muted pt-1 border-t border-token/60">
            {lang === 'mr' ? 'सूचना' : 'Note'}: {b.notes}
          </p>
        )}
        {(b.alertStatus === 'failed' || b.alertStatus === 'partial_failed') && (
          <p className="text-[11px] text-[var(--status-danger)] pt-1 border-t border-token/60">
            {lang === 'mr' ? 'फोन अलर्ट अयशस्वी' : 'Alert Failed'}: {b.alertError || 'WhatsApp/SMS delivery failed'}
          </p>
        )}
      </div>

      {/* Inline Quick Actions */}
      {b.status === 'Pending' ? (
        isRejecting ? (
          <div className="space-y-2">
            <input
              type="text"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder={
                lang === 'mr' ? 'नाकारण्याचे कारण (ऐच्छिक)...' : 'Decline reason (optional)...'
              }
              className="input-token w-full px-3 py-2 text-xs min-h-[38px]"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setRejectModeId(null)}
                className="btn-secondary flex-1 py-2 text-xs min-h-[38px]"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleReject(current)}
                className="flex-1 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold min-h-[38px] disabled:opacity-50"
              >
                {lang === 'mr' ? 'नकार निश्चित करा' : 'Confirm Decline'}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => handleAccept(current)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F9668] text-white py-2.5 text-xs md:text-sm font-semibold hover:opacity-90 disabled:opacity-50 min-h-[42px]"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{lang === 'mr' ? 'थेट स्वीकारा' : 'Accept Request'}</span>
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                setRejectModeId(b.id);
                setRejectReason('');
              }}
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#DC2626] text-white px-4 py-2.5 text-xs font-semibold hover:opacity-90 disabled:opacity-50 min-h-[42px]"
            >
              <XCircle className="w-4 h-4" />
              <span>{t.admin.reject}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                dismissCurrent();
                navigate('/admin');
              }}
              className="btn-secondary px-3 py-2 text-xs min-h-[42px]"
            >
              {lang === 'mr' ? 'पहा' : 'View'}
            </button>
          </div>
        )
      ) : (
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[var(--status-success)]">
            {trStatus(b.status, lang)}
          </span>
          <button
            type="button"
            onClick={() => {
              dismissCurrent();
              navigate('/admin');
            }}
            className="btn-primary px-4 py-2 text-xs min-h-[38px]"
          >
            {lang === 'mr' ? 'ॲडमिन पोर्टल उघडा' : 'Open Admin Portal'}
          </button>
        </div>
      )}
    </div>
  );
};
