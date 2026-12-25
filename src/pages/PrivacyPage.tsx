import React from 'react';
import {ShieldCheck} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {fmt, trAddress, trBrand, trOwner} from '../i18n/translations';

export const PrivacyPage: React.FC<{navigate: (to: string) => void}> = ({navigate}) => {
  const {settings, lang, t} = useApp();
  const brand = trBrand(settings?.brandName, lang);
  const owner = trOwner(settings?.ownerName, lang);
  const mobile = settings?.mobile || '';
  const address = trAddress(settings?.address, lang);

  return (
    <div className="max-w-3xl mx-auto px-4 md:px-6 py-8 md:py-12 space-y-8">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 text-xs font-medium text-accent">
          <ShieldCheck className="w-4 h-4" />
          <span>{t.privacy.kicker}</span>
        </div>
        <h1 className="text-3xl md:text-4xl font-bold text-ink">
          {t.privacy.titlePrefix}{brand}
        </h1>
        <p className="text-sm text-ink-muted">
          {fmt(t.privacy.effective, {brand})}
        </p>
      </div>

      <div className="card-surface p-6 md:p-8 space-y-6 text-sm md:text-[15px] leading-relaxed text-ink-muted">
        <section className="space-y-2">
          <h2 className="font-sans text-base font-bold text-ink">{t.privacy.s1Title}</h2>
          <p>{t.privacy.s1Body}</p>
        </section>

        <section className="space-y-2 pt-4 border-t border-token">
          <h2 className="font-sans text-base font-bold text-ink">{t.privacy.s2Title}</h2>
          <p>{fmt(t.privacy.s2Body, {owner})}</p>
        </section>

        <section className="space-y-2 pt-4 border-t border-token">
          <h2 className="font-sans text-base font-bold text-ink">{t.privacy.s3Title}</h2>
          <p>{fmt(t.privacy.s3Body, {brand})}</p>
        </section>

        <section className="space-y-2 pt-4 border-t border-token">
          <h2 className="font-sans text-base font-bold text-ink">{t.privacy.s4Title}</h2>
          <p>{t.privacy.s4Body}</p>
        </section>

        <section className="space-y-2 pt-4 border-t border-token">
          <h2 className="font-sans text-base font-bold text-ink">{t.privacy.s5Title}</h2>
          <p>
            {fmt(t.privacy.s5Body, {owner})}
            {mobile ? (
              <>
                <a href={`tel:+91${mobile}`} className="font-mono-num text-accent hover:underline">
                  +91 {mobile}
                </a>{' '}
              </>
            ) : null}
            {t.privacy.orVisit} {address}.
          </p>
        </section>
      </div>

      <div>
        <button
          type="button"
          onClick={() => navigate('/book')}
          className="btn-primary px-5 py-2.5 text-sm"
        >
          {t.privacy.backToBooking}
        </button>
      </div>
    </div>
  );
};
