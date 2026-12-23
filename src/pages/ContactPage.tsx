import React from 'react';
import {Clock, MapPin, MessageCircle, Phone, UserCheck} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {
  formatDateReadable,
  formatTimeRangeHHMM,
  getLunchBreakInfo,
  isSalonOpenNow,
} from '../lib/time';

export const ContactPage: React.FC<{navigate: (to: string) => void}> = ({navigate}) => {
  const {settings, holidays} = useApp();
  if (!settings) return null;

  const openInfo = isSalonOpenNow(settings, holidays);
  const lunchBreak = getLunchBreakInfo(settings);
  const mapsQuery = encodeURIComponent(`${settings.brandName}, ${settings.address}`);

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-6 py-8 md:py-12 space-y-8">
      <div>
        <p className="text-xs font-medium text-accent">Visit & Reach Us</p>
        <h1 className="text-3xl md:text-4xl font-bold text-ink mt-1">Contact {settings.brandName}</h1>
        <p className="text-sm text-ink-muted mt-1.5">
          Call directly, chat on WhatsApp, or visit us at {settings.address}.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 card-surface p-6 md:p-7 space-y-6">
          <div className="flex items-start gap-3.5">
            <UserCheck className="w-5 h-5 text-accent shrink-0 mt-0.5" />
            <div>
              <h2 className="font-sans text-sm font-semibold text-ink-muted">Owner / Master Barber</h2>
              <p className="text-lg font-semibold text-ink mt-0.5">{settings.ownerName}</p>
            </div>
          </div>

          <div className="flex items-start gap-3.5 pt-4 border-t border-token">
            <MapPin className="w-5 h-5 text-accent shrink-0 mt-0.5" />
            <div className="space-y-2">
              <h2 className="font-sans text-sm font-semibold text-ink-muted">Salon Address</h2>
              <p className="text-base text-ink leading-relaxed">{settings.address}</p>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-sm font-semibold text-accent hover:underline"
              >
                Open in Google Maps →
              </a>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-token">
            <a
              href={`tel:+91${settings.mobile}`}
              className="btn-primary flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm min-h-[46px] font-mono-num"
            >
              <Phone className="w-4 h-4" />
              <span>Call {settings.mobile}</span>
            </a>
            <a
              href={`https://wa.me/91${settings.mobile}?text=${encodeURIComponent(
                'Hi Atul Salon, I would like to ask about available slots.'
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm min-h-[46px] text-[var(--status-success)]"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Chat on WhatsApp</span>
            </a>
          </div>
        </div>

        <div className="lg:col-span-5 card-surface p-6 md:p-7 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-accent" />
              <h2 className="font-sans text-lg font-bold text-ink">Opening Hours</h2>
            </div>
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded-lg ${
                openInfo.open ? 'status-success' : 'status-warn'
              }`}
            >
              {openInfo.open ? 'Open Now' : 'Closed'}
            </span>
          </div>

          <div className="divide-y divide-[var(--border)] text-sm">
            <div className="py-3 flex items-center justify-between gap-3">
              <span className="text-ink-muted">Monday – Friday</span>
              <span className="font-mono-num font-semibold text-ink">
                {formatTimeRangeHHMM(settings.weekdayHours.openTime, settings.weekdayHours.closeTime)}
              </span>
            </div>
            <div className="py-3 flex items-center justify-between gap-3">
              <span className="text-ink-muted">Saturday – Sunday</span>
              <span className="font-mono-num font-semibold text-ink">
                {formatTimeRangeHHMM(settings.weekendHours.openTime, settings.weekendHours.closeTime)}
              </span>
            </div>
            {lunchBreak.enabled && (
              <div className="py-3 flex items-center justify-between gap-3">
                <span className="text-ink-muted">{lunchBreak.label}</span>
                <span className="font-mono-num font-semibold text-accent">
                  {formatTimeRangeHHMM(lunchBreak.startTime, lunchBreak.endTime)}
                </span>
              </div>
            )}
            <div className="py-3 flex items-center justify-between gap-3">
              <span className="text-ink-muted">Time Zone</span>
              <span className="font-mono-num text-ink">Asia/Kolkata (IST)</span>
            </div>
            <div className="py-3 flex items-center justify-between gap-3">
              <span className="text-ink-muted">Cancellation Notice</span>
              <span className="font-mono-num text-ink">
                {settings.cancellationNoticeHours} hour{settings.cancellationNoticeHours === 1 ? '' : 's'}
              </span>
            </div>
          </div>

          {holidays.length > 0 && (
            <div className="pt-3 border-t border-token space-y-2">
              <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Upcoming Holidays
              </h3>
              <ul className="space-y-1.5 text-sm">
                {holidays.slice(0, 4).map((h) => (
                  <li key={h.id} className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-ink">{formatDateReadable(h.date)}</span>
                    <span className="text-ink-muted">{h.reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <button
            type="button"
            onClick={() => navigate('/book')}
            className="btn-secondary w-full py-2.5 text-sm min-h-[44px]"
          >
            Check Live Availability
          </button>
        </div>
      </div>
    </div>
  );
};
