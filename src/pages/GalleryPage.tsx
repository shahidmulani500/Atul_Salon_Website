import React, {useMemo, useState} from 'react';
import {LookbookArtwork} from '../components/LookbookArtwork';
import {Modal} from '../components/Modal';
import {useApp} from '../context/AppContext';
import {
  fmt,
  trBrand,
  trCategory,
  trGalleryCaption,
  trGalleryTitle,
} from '../i18n/translations';
import type {GalleryItem} from '../types/salon';

const CATEGORIES = ['All', 'Haircuts', 'Beard', 'Facials', 'Hair Spa', 'Studio'] as const;

export const GalleryPage: React.FC<{navigate: (to: string) => void}> = ({navigate}) => {
  const {gallery, settings, lang, t} = useApp();
  const [filter, setFilter] = useState<(typeof CATEGORIES)[number]>('All');
  const [selected, setSelected] = useState<GalleryItem | null>(null);
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});

  const items = useMemo(() => {
    if (filter === 'All') return gallery;
    return gallery.filter((g) => g.category === filter);
  }, [gallery, filter]);

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-6 py-8 md:py-12 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-accent">{t.gallery.kicker}</p>
          <h1 className="text-3xl md:text-4xl font-bold text-ink mt-1">
            {trBrand(settings?.brandName, lang)} {t.gallery.titleSuffix}
          </h1>
          <p className="text-sm text-ink-muted mt-1.5 max-w-xl">
            {t.gallery.subtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/book')}
          className="btn-primary px-5 py-2.5 text-sm min-h-[42px] self-start md:self-auto"
        >
          {t.common.bookASlot}
        </button>
      </div>

      {/* Category Filter Buttons */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label={t.gallery.titleSuffix}>
        {CATEGORIES.map((cat) => {
          const active = filter === cat;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(cat)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors min-h-[38px] whitespace-nowrap ${
                active
                  ? 'bg-accent'
                  : 'bg-surface border border-token text-ink-muted hover:text-ink hover:bg-elevated'
              }`}
            >
              {trCategory(cat, lang)}
            </button>
          );
        })}
      </div>

      {items.length === 0 ? (
        <div className="card-surface p-10 text-center space-y-3">
          <p className="text-sm text-ink-muted">
            {fmt(t.gallery.noEntries, {category: trCategory(filter, lang)})}
          </p>
          <button
            type="button"
            onClick={() => setFilter('All')}
            className="btn-secondary px-4 py-2 text-xs"
          >
            {t.gallery.showAll}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((item) => {
            const gTitle = trGalleryTitle(item.title, lang);
            const gCat = trCategory(item.category, lang);
            const gCap = trGalleryCaption(item.caption, lang);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelected(item)}
                className="card-surface overflow-hidden text-left hover:border-token-strong group flex flex-col"
              >
                {item.imageUrl && !failedIds[item.id] ? (
                  <div className="aspect-[4/3] w-full overflow-hidden bg-elevated">
                    <img
                      src={item.imageUrl}
                      alt={gTitle}
                      referrerPolicy="no-referrer"
                      onError={() => setFailedIds((prev) => ({...prev, [item.id]: true}))}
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
                <div className="p-4 space-y-1 flex-1">
                  <div className="text-xs text-ink-muted">{gCat}</div>
                  <h2 className="font-sans text-base font-bold text-ink">{gTitle}</h2>
                  <p className="text-sm text-ink-muted leading-relaxed">{gCap}</p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? trGalleryTitle(selected.title, lang) : ''}
        subtitle={selected ? trCategory(selected.category, lang) : undefined}
        maxWidthClass="max-w-xl"
      >
        {selected && (
          <div className="space-y-4">
            <div className="rounded-xl overflow-hidden border border-token">
              {selected.imageUrl && !failedIds[selected.id] ? (
                <img
                  src={selected.imageUrl}
                  alt={trGalleryTitle(selected.title, lang)}
                  referrerPolicy="no-referrer"
                  onError={() => setFailedIds((prev) => ({...prev, [selected.id]: true}))}
                  className="w-full max-h-[60vh] object-cover"
                />
              ) : (
                <LookbookArtwork
                  styleKey={selected.lookbookStyle}
                  title={trGalleryTitle(selected.title, lang)}
                  category={trCategory(selected.category, lang)}
                />
              )}
            </div>
            <p className="text-sm text-ink-muted leading-relaxed">
              {trGalleryCaption(selected.caption, lang)}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="btn-secondary px-4 py-2 text-sm"
              >
                {t.common.close}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelected(null);
                  navigate('/book');
                }}
                className="btn-primary px-4 py-2 text-sm"
              >
                {t.gallery.bookSimilar}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
