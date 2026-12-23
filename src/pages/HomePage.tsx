import React from 'react';
import {ArrowRight, MapPin, MessageCircle, Phone} from 'lucide-react';
import {LookbookArtwork} from '../components/LookbookArtwork';
import {useApp} from '../context/AppContext';
import {
  formatCurrency,
  formatTimeRangeHHMM,
  getLunchBreakInfo,
  isSalonOpenNow,
} from '../lib/time';

export const HomePage: React.FC<{navigate: (to: string) => void}> = ({navigate}) => {
  const {settings, services, offers, holidays, gallery} = useApp();

  if (!settings) return null;

  const openInfo = isSalonOpenNow(settings, holidays);
  const lunchBreak = getLunchBreakInfo(settings);
  const featuredOffer = offers.find((o) => o.active);
  const offerService = featuredOffer
    ? services.find((s) => s.id === featuredOffer.applicableServiceId)
    : undefined;
  const offerSavings =
    featuredOffer && offerService
      ? Math.round((offerService.price * featuredOffer.discountPercent) / 100)
      : 0;

  const previewGallery = gallery.slice(0, 3);

  return (
    <div className="w-full">
      {/* Hero Section */}
      <section className="border-b border-token bg-ground">
        <div className="max-w-6xl mx-auto px-4 md:px-6 py-10 md:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Left Copy Column */}
            <div className="lg:col-span-7 space-y-5">
              <p className="text-xs font-medium tracking-wide text-accent">
                Walk-ins & Online Slot Booking · Daund
              </p>
              <h1
                className="font-display font-bold text-ink leading-[1.08] tracking-tight"
                style={{
                  fontSize: 'clamp(2.2rem, 4.4vw, 3.65rem)',
                  textWrap: 'balance',
                }}
              >
                Sharp cuts, clean shaves, zero waiting at{' '}
                <span className="text-accent">{settings.brandName}</span>.
              </h1>
              <p className="text-[15px] md:text-base text-ink-muted leading-relaxed max-w-xl">
                Crafted grooming by <strong className="text-ink font-semibold">{settings.ownerName}</strong>.
                Pick your service, check live slot availability, and reserve your chair in seconds.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => navigate('/book')}
                  className="btn-primary inline-flex items-center gap-2 px-5 py-3 text-sm min-h-[46px] whitespace-nowrap"
                >
                  <span>Book a Slot</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href={`tel:+91${settings.mobile}`}
                  className="btn-secondary inline-flex items-center gap-2 px-4 py-3 text-sm min-h-[46px] font-mono-num whitespace-nowrap"
                >
                  <Phone className="w-4 h-4 text-ink-muted" />
                  <span>Call {settings.mobile}</span>
                </a>
                <a
                  href={`https://wa.me/91${settings.mobile}?text=${encodeURIComponent(
                    'Hi Atul Salon, I would like to inquire about an appointment.'
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary inline-flex items-center gap-2 px-4 py-3 text-sm min-h-[46px] text-[var(--status-success)] whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>

            {/* Right Today's Highlights Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-elevated border border-token p-5 md:p-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">
                    Today's Highlights
                  </span>
                  <span
                    className={`text-xs font-semibold px-2.5 py-1 rounded-lg whitespace-nowrap ${
                      openInfo.open ? 'status-success' : 'status-warn'
                    }`}
                  >
                    {openInfo.open ? 'Open Now' : openInfo.label}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="bg-surface border border-token rounded-xl p-3.5">
                    <div className="text-xs text-ink-muted">Mon – Fri</div>
                    <div className="font-mono-num text-[13px] font-semibold text-ink mt-1">
                      {formatTimeRangeHHMM(
                        settings.weekdayHours.openTime,
                        settings.weekdayHours.closeTime
                      )}
                    </div>
                  </div>
                  <div className="bg-surface border border-token rounded-xl p-3.5">
                    <div className="text-xs text-ink-muted">Sat – Sun</div>
                    <div className="font-mono-num text-[13px] font-semibold text-ink mt-1">
                      {formatTimeRangeHHMM(
                        settings.weekendHours.openTime,
                        settings.weekendHours.closeTime
                      )}
                    </div>
                  </div>
                </div>

                {lunchBreak.enabled && (
                  <div className="bg-surface border border-dashed border-token rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-ink-muted">{lunchBreak.label}</span>
                    <span className="font-mono-num font-semibold text-accent whitespace-nowrap">
                      {formatTimeRangeHHMM(lunchBreak.startTime, lunchBreak.endTime)}
                    </span>
                  </div>
                )}

                <div className="bg-surface border border-token rounded-xl p-3.5 flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                  <p className="text-sm text-ink leading-snug">{settings.address}</p>
                </div>

                <p className="text-xs text-ink-muted">
                  Browse freely. Login is only required to confirm a booking.
                  {openInfo.open && ` · ${openInfo.label} (IST)`}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Offer Banner */}
      {featuredOffer && (
        <section className="max-w-6xl mx-auto px-4 md:px-6 pt-8 md:pt-10">
          <div className="rounded-2xl bg-elevated border border-token p-5 md:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-mono-num">
                <span className="font-bold text-accent tracking-wider">{featuredOffer.code}</span>
                <span aria-hidden="true" className="text-ink-muted">·</span>
                <span className="font-sans text-ink-muted">Limited Salon Offer</span>
              </div>
              <h2 className="font-sans text-lg font-bold text-ink">{featuredOffer.title}</h2>
              <p className="text-sm text-ink-muted">
                {featuredOffer.description}
                {offerSavings > 0 && offerService
                  ? ` (${formatCurrency(offerService.price - offerSavings, settings.currencySymbol)} after discount)`
                  : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                navigate(
                  `/book?service=${encodeURIComponent(
                    featuredOffer.applicableServiceId === 'all'
                      ? services[0]?.id || ''
                      : featuredOffer.applicableServiceId
                  )}&code=${encodeURIComponent(featuredOffer.code)}`
                )
              }
              className="btn-secondary px-5 py-2.5 text-sm min-h-[44px] whitespace-nowrap shrink-0 self-start sm:self-center"
            >
              Apply & Book
            </button>
          </div>
        </section>
      )}

      {/* Services & Prices */}
      <section id="services" className="max-w-6xl mx-auto px-4 md:px-6 pt-12 md:pt-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
          <div>
            <h2 className="text-3xl md:text-[34px] font-bold text-ink tracking-tight">
              Services & Prices
            </h2>
            <p className="text-sm md:text-[15px] text-ink-muted mt-1">
              Transparent pricing in {settings.currencySymbol} with dedicated time slots blocking the full service duration.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/book')}
            className="text-sm font-semibold text-accent hover:underline inline-flex items-center gap-1 self-start sm:self-auto whitespace-nowrap"
          >
            <span>Check live slot board</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {services.length === 0 ? (
          <div className="card-surface p-8 text-center">
            <p className="text-sm text-ink-muted">No services are currently published.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {services.map((srv) => (
              <article
                key={srv.id}
                className="card-surface p-5 md:p-6 flex flex-col justify-between gap-5 hover:border-token-strong"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-ink-muted">{srv.category}</span>
                    <span className="font-mono-num text-lg font-bold text-accent">
                      {formatCurrency(srv.price, settings.currencySymbol)}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-sans text-lg font-bold text-ink leading-snug">
                      {srv.name}
                    </h3>
                    <p className="text-sm text-ink-muted mt-1.5 leading-relaxed">
                      {srv.description}
                    </p>
                  </div>
                </div>

                <div className="pt-4 border-t border-token flex items-center justify-between gap-3">
                  <span className="font-mono-num text-xs text-ink-muted">
                    {srv.durationMinutes} min
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate(`/book?service=${encodeURIComponent(srv.id)}`)}
                    className="inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline whitespace-nowrap"
                  >
                    <span>Book Now</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Gallery Lookbook Preview */}
      <section className="max-w-6xl mx-auto px-4 md:px-6 pt-14 md:pt-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
          <div>
            <h2 className="text-3xl font-bold text-ink tracking-tight">Lookbook Gallery</h2>
            <p className="text-sm md:text-[15px] text-ink-muted mt-1">
              Signature cuts, beard work, and studio care at {settings.brandName}.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/gallery')}
            className="text-sm font-semibold text-accent hover:underline inline-flex items-center gap-1 self-start sm:self-auto whitespace-nowrap"
          >
            <span>View full gallery</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {previewGallery.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate('/gallery')}
              className="card-surface overflow-hidden text-left hover:border-token-strong group flex flex-col"
            >
              {item.imageUrl ? (
                <div className="aspect-[4/3] w-full overflow-hidden bg-elevated">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
              ) : (
                <LookbookArtwork
                  styleKey={item.lookbookStyle}
                  title={item.title}
                  category={item.category}
                />
              )}
              <div className="p-4 space-y-1">
                <div className="text-xs text-ink-muted">{item.category}</div>
                <h3 className="font-sans text-base font-bold text-ink">{item.title}</h3>
                <p className="text-sm text-ink-muted line-clamp-2">{item.caption}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Visit & Hours Strip */}
      <section className="max-w-6xl mx-auto px-4 md:px-6 pt-14 md:pt-16">
        <div className="card-surface p-6 md:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-2">
            <p className="text-xs font-medium text-accent">Visit {settings.brandName}</p>
            <h2 className="text-2xl md:text-3xl font-bold text-ink">{settings.address}</h2>
            <p className="text-sm text-ink-muted">
              Managed personally by {settings.ownerName}. Open Mon–Fri{' '}
              <span className="font-mono-num text-ink">
                {formatTimeRangeHHMM(settings.weekdayHours.openTime, settings.weekdayHours.closeTime)}
              </span>{' '}
              and Sat–Sun{' '}
              <span className="font-mono-num text-ink">
                {formatTimeRangeHHMM(settings.weekendHours.openTime, settings.weekendHours.closeTime)}
              </span>
              {lunchBreak.enabled && (
                <>
                  {' '}· {lunchBreak.label}:{' '}
                  <span className="font-mono-num text-ink">
                    {formatTimeRangeHHMM(lunchBreak.startTime, lunchBreak.endTime)}
                  </span>
                </>
              )}
              .
            </p>
          </div>
          <div className="lg:col-span-5 flex flex-wrap lg:justify-end gap-3">
            <button
              type="button"
              onClick={() => navigate('/book')}
              className="btn-primary px-5 py-3 text-sm min-h-[44px]"
            >
              Reserve Your Chair
            </button>
            <button
              type="button"
              onClick={() => navigate('/contact')}
              className="btn-secondary px-5 py-3 text-sm min-h-[44px]"
            >
              Contact & Directions
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
