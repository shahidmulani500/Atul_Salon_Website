import React from 'react';
import {Lock} from 'lucide-react';
import {useApp} from '../context/AppContext';
import type {AppRoute} from '../hooks/useRouter';
import {
  fmt,
  formatMinutesLabel,
  trAddress,
  trBrand,
  trBreakLabel,
  trOwner,
} from '../i18n/translations';
import {formatTimeRangeHHMM, getLunchBreakInfo} from '../lib/time';
import {PWAInstallButton} from './PWAControls';

export const Footer: React.FC<{route?: AppRoute; navigate: (to: string) => void}> = ({
  route,
  navigate,
}) => {
  const {settings, lang, t} = useApp();
  if (!settings) return null;
  const inAdmin = route === '/admin';
  const lunchBreak = getLunchBreakInfo(settings);
  const brand = trBrand(settings.brandName, lang);
  const owner = trOwner(settings.ownerName, lang);
  const address = trAddress(settings.address, lang);

  return (
    <footer className="border-t border-token bg-surface mt-16 transition-colors duration-200">
      <div className="max-w-6xl mx-auto px-4 md:px-6 py-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-lg bg-white border border-token p-0.5 flex items-center justify-center shrink-0 overflow-hidden">
                <img
                  src={settings.logoUrl || '/assets/aistudio/barber_8d27f3a7.jpeg'}
                  alt={`${brand} logo`}
                  className="w-full h-full object-contain"
                />
              </span>
              <div className="font-display text-xl font-bold text-ink">{brand}</div>
            </div>
            <p className="text-sm text-ink-muted leading-relaxed">
              {fmt(t.footer.tagline, {owner})}
            </p>
            <div className="pt-1">
              <PWAInstallButton compact />
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-ink-muted">
              {t.footer.pages}
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <button type="button" onClick={() => navigate('/')} className="text-ink-muted hover:text-accent transition-colors">
                  {t.footer.homeServices}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/book')} className="text-ink-muted hover:text-accent transition-colors">
                  {t.footer.bookASlot}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/gallery')} className="text-ink-muted hover:text-accent transition-colors">
                  {t.footer.lookbookGallery}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/contact')} className="text-ink-muted hover:text-accent transition-colors">
                  {t.footer.contactHours}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/privacy')} className="text-ink-muted hover:text-accent transition-colors">
                  {t.footer.privacyPolicy}
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-ink-muted">
              {t.footer.openingHours}
            </h3>
            <div className="space-y-1.5 text-sm">
              <p className="text-ink-muted">
                {t.footer.monFri}:{' '}
                <span className="font-mono-num text-ink">
                  {formatMinutesLabel(formatTimeRangeHHMM(settings.weekdayHours.openTime, settings.weekdayHours.closeTime), lang)}
                </span>
              </p>
              <p className="text-ink-muted">
                {t.footer.satSun}:{' '}
                <span className="font-mono-num text-ink">
                  {formatMinutesLabel(formatTimeRangeHHMM(settings.weekendHours.openTime, settings.weekendHours.closeTime), lang)}
                </span>
              </p>
              {lunchBreak.enabled && (
                <p className="text-ink-muted">
                  {trBreakLabel(lunchBreak.label, lang)}:{' '}
                  <span className="font-mono-num text-accent font-medium">
                    {formatMinutesLabel(formatTimeRangeHHMM(lunchBreak.startTime, lunchBreak.endTime), lang)}
                  </span>
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-ink-muted">
              {t.footer.visitContact}
            </h3>
            <p className="text-sm text-ink-muted leading-relaxed">{address}</p>
            <div className="flex flex-wrap gap-3 pt-1 text-sm font-medium">
              <a
                href={`tel:+91${settings.mobile}`}
                className="text-accent hover:underline font-mono-num"
              >
                +91 {settings.mobile}
              </a>
              <span aria-hidden="true" className="text-ink-muted">·</span>
              <a
                href={`https://wa.me/91${settings.mobile}?text=${encodeURIComponent(`Hi ${settings.brandName}, I have a question about booking a slot.`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--status-success)] hover:underline"
              >
                {t.common.whatsapp}
              </a>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-5 border-t border-token flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-ink-muted">
          <span>© {new Date().getFullYear()} {brand}. {fmt(t.footer.rights, {owner})}</span>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => navigate('/privacy')}
              className="hover:text-ink transition-colors"
            >
              {t.footer.slotPrivacyNotice}
            </button>
            <button
              type="button"
              role="switch"
              aria-checked={inAdmin}
              onClick={() => navigate(inAdmin ? '/' : '/admin')}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                inAdmin
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-token bg-elevated/60 text-ink hover:border-accent'
              }`}
            >
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>{t.footer.adminPortal}</span>
              <span
                aria-hidden="true"
                className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                  inAdmin ? 'bg-accent' : 'bg-[var(--border)]'
                }`}
              >
                <span
                  className={`inline-block h-3 w-3 rounded-full bg-white shadow-xs transition-transform ${
                    inAdmin ? 'translate-x-3.5' : 'translate-x-0.5'
                  }`}
                />
              </span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
