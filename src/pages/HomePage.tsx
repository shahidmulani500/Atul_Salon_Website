import React from 'react';
import {ArrowRight, MapPin, MessageCircle, Phone} from 'lucide-react';
import {LookbookArtwork} from '../components/LookbookArtwork';
import {useApp} from '../context/AppContext';
import {
  fmt,
  formatMinutesLabel,
  trAddress,
  trBrand,
  trBreakLabel,
  trCategory,
  trGalleryCaption,
  trGalleryTitle,
  trOfferDesc,
  trOfferTitle,
  trOpenLabel,
  trOwner,
  trServiceDesc,
  trServiceName,
} from '../i18n/translations';
import {
  formatCurrency,
  formatTimeRangeHHMM,
  getLunchBreakInfo,
  isSalonOpenNow,
} from '../lib/time';

export const HomePage: React.FC<{navigate: (to: string) => void}> = ({navigate}) => {
  const {settings, services, offers, holidays, gallery, lang, t} = useApp();

  if (!settings) return null;

  const brand = trBrand(settings.brandName, lang);
  const owner = trOwner(settings.ownerName, lang);
  const address = trAddress(settings.address, lang);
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
                {t.home.kicker}
              </p>
              <h1
                className="font-display font-bold text-ink leading-[1.12] tracking-tight"
                style={{
                  fontSize: 'clamp(2.1rem, 4.4vw, 3.6rem)',
                  textWrap: 'balance',
                }}
              >
                {t.home.heroTitlePrefix}
                <span className="text-accent">{brand}</span>.
              </h1>
              <p className="text-[15px] md:text-base text-ink-muted leading-relaxed max-w-xl">
                {t.home.heroSubtitlePrefix}
                <strong className="text-ink font-semibold">{owner}</strong>
                {t.home.heroSubtitleSuffix}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => navigate('/book')}
                  className="btn-primary inline-flex items-center gap-2 px-5 py-3 text-sm min-h-[46px] whitespace-nowrap"
                >
                  <span>{t.common.bookASlot}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href={`tel:+91${settings.mobile}`}
                  className="btn-secondary inline-flex items-center gap-2 px-4 py-3 text-sm min-h-[46px] font-mono-num whitespace-nowrap"
                >
                  <Phone className="w-4 h-4 text-ink-muted" />
                  <span>{t.common.call} {settings.mobile}</span>
                </a>
                <a
                  href={`https://wa.me/91${settings.mobile}?text=${encodeURIComponent(
                    `Hi ${settings.brandName}, I would like to inquire about an appointment.`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary inline-flex items-center gap-2 px-4 py-3 text-sm min-h-[46px] text-[var(--status-success)] whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{t.common.whatsapp}</span>
                </a>
              </div>
            </div>

            {/* Right Today's Highlights Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-elevated border border-token p-5 md:p-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">
                    {t.home.todaysHighlights}
                  </span>
                  <span
                    className={`text-xs font-semibold px-2.5 py-1 rounded-lg whitespace-nowrap ${
                      openInfo.open ? 'status-success' : 'status-warn'
                    }`}
                  >
                    {openInfo.open ? t.home.openNow : trOpenLabel(formatMinutesLabel(openInfo.label, lang), lang)}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="bg-surface border border-token rounded-xl p-3.5">
                    <div className="text-xs text-ink-muted">{t.footer.monFri}</div>
                    <div className="font-mono-num text-[13px] font-semibold text-ink mt-1">
                      {formatMinutesLabel(
                        formatTimeRangeHHMM(settings.weekdayHours.openTime, settings.weekdayHours.closeTime),
                        lang
                      )}
                    </div>
                  </div>
                  <div className="bg-surface border border-token rounded-xl p-3.5">
                    <div className="text-xs text-ink-muted">{t.footer.satSun}</div>
                    <div className="font-mono-num text-[13px] font-semibold text-ink mt-1">
                      {formatMinutesLabel(
                        formatTimeRangeHHMM(settings.weekendHours.openTime, settings.weekendHours.closeTime),
                        lang
                      )}
                    </div>
                  </div>
                </div>

                {lunchBreak.enabled && (
                  <div className="bg-surface border border-dashed border-token rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-ink-muted">{trBreakLabel(lunchBreak.label, lang)}</span>
                    <span className="font-mono-num font-semibold text-accent whitespace-nowrap">
                      {formatMinutesLabel(
                        formatTimeRangeHHMM(lunchBreak.startTime, lunchBreak.endTime),
                        lang
                      )}
                    </span>
                  </div>
                )}

                <div className="bg-surface border border-token rounded-xl p-3.5 flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                  <p className="text-sm text-ink leading-snug">{address}</p>
                </div>

                <p className="text-xs text-ink-muted">
                  {t.home.browseNote}
                  {openInfo.open && ` · ${trOpenLabel(formatMinutesLabel(openInfo.label, lang), lang)} (${t.common.ist})`}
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
                <span className="font-sans text-ink-muted">{t.home.limitedOffer}</span>
              </div>
              <h2 className="font-sans text-lg font-bold text-ink">{trOfferTitle(featuredOffer.title, lang)}</h2>
              <p className="text-sm text-ink-muted">
                {trOfferDesc(featuredOffer.description, lang)}
                {offerSavings > 0 && offerService
                  ? ` (${formatCurrency(offerService.price - offerSavings, settings.currencySymbol)} ${t.home.afterDiscount})`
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
              {t.home.applyAndBook}
            </button>
          </div>
        </section>
      )}

      {/* Services & Prices */}
      <section id="services" className="max-w-6xl mx-auto px-4 md:px-6 pt-12 md:pt-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
          <div>
            <h2 className="text-3xl md:text-[34px] font-bold text-ink tracking-tight">
              {t.home.servicesHeading}
            </h2>
            <p className="text-sm md:text-[15px] text-ink-muted mt-1">
              {fmt(t.home.servicesSub, {currency: settings.currencySymbol})}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/book')}
            className="text-sm font-semibold text-accent hover:underline inline-flex items-center gap-1 self-start sm:self-auto whitespace-nowrap"
          >
            <span>{t.home.checkLiveBoard}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {services.length === 0 ? (
          <div className="card-surface p-8 text-center">
            <p className="text-sm text-ink-muted">{t.home.noServices}</p>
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
                    <span className="text-xs font-medium text-ink-muted">{trCategory(srv.category, lang)}</span>
                    <span className="font-mono-num text-lg font-bold text-accent">
                      {formatCurrency(srv.price, settings.currencySymbol)}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-sans text-lg font-bold text-ink leading-snug">
                      {trServiceName(srv.name, lang)}
                    </h3>
                    <p className="text-sm text-ink-muted mt-1.5 leading-relaxed">
                      {trServiceDesc(srv.description, lang)}
                    </p>
                  </div>
                </div>

                <div className="pt-4 border-t border-token flex items-center justify-between gap-3">
                  <span className="font-mono-num text-xs text-ink-muted">
                    {srv.durationMinutes} {t.common.min}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate(`/book?service=${encodeURIComponent(srv.id)}`)}
                    className="inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline whitespace-nowrap"
                  >
                    <span>{t.common.bookNow}</span>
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
            <h2 className="text-3xl font-bold text-ink tracking-tight">{t.home.galleryHeading}</h2>
            <p className="text-sm md:text-[15px] text-ink-muted mt-1">
              {fmt(t.home.gallerySub, {brand})}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/gallery')}
            className="text-sm font-semibold text-accent hover:underline inline-flex items-center gap-1 self-start sm:self-auto whitespace-nowrap"
          >
            <span>{t.home.viewFullGallery}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {previewGallery.map((item) => {
            const gTitle = trGalleryTitle(item.title, lang);
            const gCat = trCategory(item.category, lang);
            const gCap = trGalleryCaption(item.caption, lang);
            return (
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
                      alt={gTitle}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                ) : (
                  <LookbookArtwork
                    styleKey={item.lookbookStyle}
                    title={gTitle}
                    category={gCat}
                  />
                )}
                <div className="p-4 space-y-1">
                  <div className="text-xs text-ink-muted">{gCat}</div>
                  <h3 className="font-sans text-base font-bold text-ink">{gTitle}</h3>
                  <p className="text-sm text-ink-muted line-clamp-2">{gCap}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Visit & Hours Strip */}
      <section className="max-w-6xl mx-auto px-4 md:px-6 pt-14 md:pt-16">
        <div className="card-surface p-6 md:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-2">
            <p className="text-xs font-medium text-accent">{fmt(t.home.visitLabel, {brand})}</p>
            <h2 className="text-2xl md:text-3xl font-bold text-ink">{address}</h2>
            <p className="text-sm text-ink-muted">
              {fmt(t.home.managedBy, {owner})}{' '}
              <span className="font-mono-num text-ink">
                {formatMinutesLabel(formatTimeRangeHHMM(settings.weekdayHours.openTime, settings.weekdayHours.closeTime), lang)}
              </span>{' '}
              {t.home.andWeekend}{' '}
              <span className="font-mono-num text-ink">
                {formatMinutesLabel(formatTimeRangeHHMM(settings.weekendHours.openTime, settings.weekendHours.closeTime), lang)}
              </span>
              {lunchBreak.enabled && (
                <>
                  {' '}· {trBreakLabel(lunchBreak.label, lang)}:{' '}
                  <span className="font-mono-num text-ink">
                    {formatMinutesLabel(formatTimeRangeHHMM(lunchBreak.startTime, lunchBreak.endTime), lang)}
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
              {t.home.reserveChair}
            </button>
            <button
              type="button"
              onClick={() => navigate('/contact')}
              className="btn-secondary px-5 py-3 text-sm min-h-[44px]"
            >
              {t.home.contactDirections}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
