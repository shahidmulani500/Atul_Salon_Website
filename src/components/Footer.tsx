import React from 'react';
import {useApp} from '../context/AppContext';
import {formatTimeRangeHHMM} from '../lib/time';
import {PWAInstallButton} from './PWAControls';

export const Footer: React.FC<{navigate: (to: string) => void}> = ({navigate}) => {
  const {settings} = useApp();
  if (!settings) return null;

  return (
    <footer className="border-t border-token bg-surface mt-16">
      <div className="max-w-6xl mx-auto px-4 md:px-6 py-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-2.5">
            <div className="font-display text-xl font-bold text-ink">{settings.brandName}</div>
            <p className="text-sm text-ink-muted leading-relaxed">
              Precision grooming by {settings.ownerName}. Browse freely, check live slots, and reserve your chair online.
            </p>
            <div className="pt-1">
              <PWAInstallButton compact />
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Pages
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <button type="button" onClick={() => navigate('/')} className="text-ink-muted hover:text-accent transition-colors">
                  Home & Services
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/book')} className="text-ink-muted hover:text-accent transition-colors">
                  Book a Slot
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/gallery')} className="text-ink-muted hover:text-accent transition-colors">
                  Lookbook Gallery
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/contact')} className="text-ink-muted hover:text-accent transition-colors">
                  Contact & Hours
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/privacy')} className="text-ink-muted hover:text-accent transition-colors">
                  Privacy Policy
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Opening Hours (IST)
            </h3>
            <div className="space-y-1.5 text-sm">
              <p className="text-ink-muted">
                Mon – Fri:{' '}
                <span className="font-mono-num text-ink">
                  {formatTimeRangeHHMM(settings.weekdayHours.openTime, settings.weekdayHours.closeTime)}
                </span>
              </p>
              <p className="text-ink-muted">
                Sat – Sun:{' '}
                <span className="font-mono-num text-ink">
                  {formatTimeRangeHHMM(settings.weekendHours.openTime, settings.weekendHours.closeTime)}
                </span>
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Visit & Contact
            </h3>
            <p className="text-sm text-ink-muted leading-relaxed">{settings.address}</p>
            <div className="flex flex-wrap gap-3 pt-1 text-sm font-medium">
              <a
                href={`tel:+91${settings.mobile}`}
                className="text-accent hover:underline font-mono-num"
              >
                +91 {settings.mobile}
              </a>
              <span aria-hidden="true" className="text-ink-muted">·</span>
              <a
                href={`https://wa.me/91${settings.mobile}?text=${encodeURIComponent('Hi Atul Salon, I have a question about booking a slot.')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--status-success)] hover:underline"
              >
                WhatsApp
              </a>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-5 border-t border-token flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-ink-muted">
          <span>© {new Date().getFullYear()} {settings.brandName}. Owned by {settings.ownerName}.</span>
          <button
            type="button"
            onClick={() => navigate('/privacy')}
            className="hover:text-ink transition-colors"
          >
            Slot-board Privacy Notice
          </button>
        </div>
      </div>
    </footer>
  );
};
