import React from 'react';
import type {GalleryItem} from '../types/salon';

/** Bespoke editorial SVG linework cards for the default lookbook gallery */
export const LookbookArtwork: React.FC<{
  styleKey: GalleryItem['lookbookStyle'];
  title: string;
  category: string;
}> = ({styleKey, title, category}) => {
  const renderIcon = () => {
    const common = {
      className: 'w-20 h-20 text-accent opacity-90',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 1.5,
      strokeLinecap: 'round' as const,
      strokeLinejoin: 'round' as const,
    };

    switch (styleKey) {
      case 'shear':
        return (
          <svg viewBox="0 0 80 80" {...common} aria-hidden="true">
            <circle cx="24" cy="56" r="10" />
            <circle cx="56" cy="56" r="10" />
            <path d="M31 49L58 14" />
            <path d="M49 49L22 14" />
            <circle cx="40" cy="37" r="2" fill="currentColor" />
          </svg>
        );
      case 'blade':
        return (
          <svg viewBox="0 0 80 80" {...common} aria-hidden="true">
            <path d="M16 26L58 16L62 28L20 38Z" />
            <path d="M18 37L38 62" />
            <path d="M22 52L58 58" strokeDasharray="3 4" opacity="0.6" />
          </svg>
        );
      case 'comb':
        return (
          <svg viewBox="0 0 80 80" {...common} aria-hidden="true">
            <rect x="14" y="28" width="52" height="24" rx="5" />
            <line x1="22" y1="28" x2="22" y2="42" />
            <line x1="29" y1="28" x2="29" y2="42" />
            <line x1="36" y1="28" x2="36" y2="42" />
            <line x1="43" y1="28" x2="43" y2="42" />
            <line x1="50" y1="28" x2="50" y2="42" />
            <line x1="57" y1="28" x2="57" y2="42" />
          </svg>
        );
      case 'botanical':
        return (
          <svg viewBox="0 0 80 80" {...common} aria-hidden="true">
            <path d="M40 66V26" />
            <path d="M40 44C26 44 20 32 22 20C34 20 40 30 40 44Z" />
            <path d="M40 38C54 38 60 28 58 16C46 16 40 26 40 38Z" />
            <circle cx="40" cy="66" r="2" fill="currentColor" />
          </svg>
        );
      case 'serum':
        return (
          <svg viewBox="0 0 80 80" {...common} aria-hidden="true">
            <path d="M40 16C40 16 22 38 22 50C22 60 30 68 40 68C50 68 58 60 58 50C58 38 40 16 40 16Z" />
            <path d="M32 51C32 56 36 60 41 60" opacity="0.65" />
          </svg>
        );
      case 'mirror':
      default:
        return (
          <svg viewBox="0 0 80 80" {...common} aria-hidden="true">
            <rect x="22" y="14" width="36" height="48" rx="18" />
            <line x1="30" y1="26" x2="46" y2="26" opacity="0.45" />
            <line x1="30" y1="34" x2="38" y2="34" opacity="0.45" />
            <line x1="20" y1="68" x2="60" y2="68" />
          </svg>
        );
    }
  };

  return (
    <div className="relative flex flex-col items-center justify-center w-full aspect-[4/3] bg-elevated overflow-hidden select-none p-6">
      <div
        className="w-full h-full border border-token rounded-xl flex flex-col items-center justify-center gap-3 px-4 text-center"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 35%, var(--accent-soft), transparent 70%)',
        }}
      >
        {renderIcon()}
        <span className="font-mono-num text-[11px] tracking-[0.16em] uppercase text-ink-muted">
          {category}
        </span>
        <span className="sr-only">{title}</span>
      </div>
    </div>
  );
};
