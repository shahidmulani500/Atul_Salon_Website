import React, {createContext, useCallback, useContext, useEffect, useState} from 'react';
import {onAuthStateChanged} from 'firebase/auth';
import {
  getTranslations,
  LANG_STORAGE_KEY,
  trBrand,
  type AppLanguage,
  type TranslationDict,
} from '../i18n/translations';
import {auth, hasCustomerOrFirebaseAuth} from '../lib/firebase';
import {cloudApi} from '../repositories/cloudApiRepo';
import type {
  AccentKey,
  GalleryItem,
  HolidayItem,
  NotificationItem,
  OfferItem,
  PublicUserSummary,
  SalonSettings,
  ServiceItem,
  ThemeMode,
} from '../types/salon';

export const ACCENT_OPTIONS: Array<{
  key: AccentKey;
  label: string;
  lightHex: string;
  darkHex: string;
}> = [
  {key: 'gold', label: 'Warm Gold', lightHex: '#B87D24', darkHex: '#D49A3A'},
  {key: 'copper', label: 'Copper', lightHex: '#B05232', darkHex: '#DE7A58'},
  {key: 'emerald', label: 'Emerald', lightHex: '#246B4D', darkHex: '#4BB386'},
  {key: 'slate', label: 'Royal Slate', lightHex: '#345482', darkHex: '#6D94CC'},
  {key: 'rose', label: 'Velvet Rose', lightHex: '#9E3F58', darkHex: '#D97590'},
];

interface ToastEntry {
  id: string;
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface AppContextValue {
  booting: boolean;
  loadError: string;
  settings: SalonSettings | null;
  services: ServiceItem[];
  offers: OfferItem[];
  holidays: HolidayItem[];
  gallery: GalleryItem[];
  user: PublicUserSummary | null;
  notifications: NotificationItem[];
  unreadCount: number;
  theme: ThemeMode;
  resolvedDark: boolean;
  accent: AccentKey;
  lang: AppLanguage;
  t: TranslationDict;
  setTheme: (mode: ThemeMode) => void;
  setAccent: (accent: AccentKey) => void;
  setLang: (lang: AppLanguage) => void;
  refreshAll: () => Promise<void>;
  setUserSession: (user: PublicUserSummary | null) => void;
  logout: () => Promise<void>;
  toast: (message: string, tone?: ToastEntry['tone']) => void;
  dbTick: number;
}

const AppContext = createContext<AppContextValue | null>(null);

function applyThemeToDOM(mode: ThemeMode, accent: AccentKey): boolean {
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = mode === 'dark' || (mode === 'system' && prefersDark);
  const root = document.documentElement;
  if (isDark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  root.setAttribute('data-accent', accent);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    const opt = ACCENT_OPTIONS.find((a) => a.key === accent) || ACCENT_OPTIONS[0];
    metaTheme.setAttribute('content', isDark ? '#11100F' : opt.lightHex);
  }
  return isDark;
}

export const AppProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [booting, setBooting] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [settings, setSettings] = useState<SalonSettings | null>(null);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [offers, setOffers] = useState<OfferItem[]>([]);
  const [holidays, setHolidays] = useState<HolidayItem[]>([]);
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [user, setUser] = useState<PublicUserSummary | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [dbTick, setDbTick] = useState(0);

  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('atul_salon_theme');
    return saved === 'dark' || saved === 'light' || saved === 'system' ? saved : 'light';
  });
  const [accent, setAccentState] = useState<AccentKey>(() => {
    const saved = localStorage.getItem('atul_salon_accent');
    return ACCENT_OPTIONS.some((a) => a.key === saved) ? (saved as AccentKey) : 'gold';
  });
  const [lang, setLangState] = useState<AppLanguage>(() => {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    return saved === 'mr' ? 'mr' : 'en';
  });
  const [resolvedDark, setResolvedDark] = useState(false);
  const [toasts, setToasts] = useState<ToastEntry[]>([]);

  const t = getTranslations(lang);

  const toast = useCallback((message: string, tone: ToastEntry['tone'] = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), {id, message, tone}]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      setLoadError('');
      const pub = await cloudApi.getPublicBootstrap();
      setSettings(pub.settings);
      setServices(pub.services);
      setOffers(pub.offers);
      setHolidays(pub.holidays);
      setGallery(pub.gallery);

      if (hasCustomerOrFirebaseAuth()) {
        const u = await cloudApi.auth.getSessionUser();
        setUser(u);
        if (u) {
          const ntfs = await cloudApi.notifications.list().catch(() => []);
          setNotifications(ntfs);
        } else {
          setNotifications([]);
        }
      } else {
        setUser(null);
        setNotifications([]);
      }
      setDbTick((n) => n + 1);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach salon server.';
      setLoadError(msg);
      toast(msg, 'error');
    } finally {
      setBooting(false);
    }
  }, [toast]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, () => {
      refreshAll();
    });
    const onChange = () => {
      refreshAll();
    };
    window.addEventListener('atul-salon-db-changed', onChange);

    let es: EventSource | null = null;
    if (typeof window !== 'undefined' && 'EventSource' in window) {
      es = new EventSource('/api/realtime/slots');
      es.addEventListener('slot:changed', () => {
        refreshAll();
      });
    }

    return () => {
      unsubscribe();
      window.removeEventListener('atul-salon-db-changed', onChange);
      es?.close();
    };
  }, [refreshAll]);

  useEffect(() => {
    const isDark = applyThemeToDOM(theme, accent);
    setResolvedDark(isDark);
    if (theme === 'system' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const handler = () => setResolvedDark(applyThemeToDOM('system', accent));
      mq.addEventListener('change', handler);
      return () => mq.removeEventListener('change', handler);
    }
  }, [theme, accent]);

  useEffect(() => {
    document.documentElement.lang = lang;
    const displayBrand = trBrand(settings?.brandName || 'Salon', lang);
    const title =
      lang === 'mr'
        ? `${displayBrand} — अचूक ग्रूमिंग आणि बुकिंग`
        : `${displayBrand} — Precision Grooming & Booking`;
    document.title = title;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute(
        'content',
        lang === 'mr'
          ? `${displayBrand} — थेट स्लॉट उपलब्धता, रास्त दर आणि तत्काळ अपॉइंटमेंट बुकिंग.`
          : `${displayBrand} — live chair availability, transparent pricing, and instant appointment booking.`
      );
    }
  }, [lang, settings?.brandName]);

  const setLang = useCallback((next: AppLanguage) => {
    setLangState(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {}
  }, []);

  const setTheme = useCallback(
    (mode: ThemeMode) => {
      setThemeState(mode);
      localStorage.setItem('atul_salon_theme', mode);
      if (hasCustomerOrFirebaseAuth()) {
        cloudApi.auth.updatePreferences({themePreference: mode}).catch(() => {});
      }
    },
    []
  );

  const setAccent = useCallback(
    (next: AccentKey) => {
      setAccentState(next);
      localStorage.setItem('atul_salon_accent', next);
      if (hasCustomerOrFirebaseAuth()) {
        cloudApi.auth.updatePreferences({accentPreference: next}).catch(() => {});
      }
    },
    []
  );

  const setUserSession = useCallback(
    (nextUser: PublicUserSummary | null) => {
      setUser(nextUser);
      if (nextUser) {
        setThemeState(nextUser.themePreference || theme);
        localStorage.setItem('atul_salon_theme', nextUser.themePreference || theme);
        setAccentState(nextUser.accentPreference || accent);
        localStorage.setItem('atul_salon_accent', nextUser.accentPreference || accent);
      }
      refreshAll();
    },
    [refreshAll, theme, accent]
  );

  const logout = useCallback(async () => {
    await cloudApi.auth.logout();
    setUser(null);
    setNotifications([]);
    toast('Signed out successfully.', 'info');
  }, [toast]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <AppContext.Provider
      value={{
        booting,
        loadError,
        settings,
        services,
        offers,
        holidays,
        gallery,
        user,
        notifications,
        unreadCount,
        theme,
        resolvedDark,
        accent,
        lang,
        t,
        setTheme,
        setAccent,
        setLang,
        refreshAll,
        setUserSession,
        logout,
        toast,
        dbTick,
      }}
    >
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-20 md:bottom-6 right-4 left-4 md:left-auto z-50 flex flex-col gap-2 pointer-events-none max-w-sm md:w-full ml-auto"
      >
        {toasts.map((entry) => (
          <div
            key={entry.id}
            role="status"
            className="animate-toast-in pointer-events-auto rounded-xl border border-token bg-surface text-ink px-4 py-3 text-sm font-medium shadow-sm flex items-center justify-between gap-3"
          >
            <span
              className={`shrink-0 text-xs font-mono-num uppercase tracking-wider font-semibold ${
                entry.tone === 'error'
                  ? 'text-[var(--status-danger)]'
                  : entry.tone === 'info'
                  ? 'text-[var(--status-info)]'
                  : 'text-[var(--status-success)]'
              }`}
            >
              {entry.tone === 'error'
                ? t.common.error
                : entry.tone === 'info'
                  ? t.common.note
                  : t.common.done}
            </span>
            <span className="flex-1 text-left leading-snug">{entry.message}</span>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
