import React from 'react';
import {
  Bell,
  CalendarPlus,
  ClipboardList,
  Globe,
  Home,
  LayoutDashboard,
  Moon,
  Sun,
  User,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import type {AppRoute} from '../hooks/useRouter';
import {trBrand} from '../i18n/translations';

interface NavProps {
  route: AppRoute;
  navigate: (to: string) => void;
}

export const AppShell: React.FC<NavProps & {children: React.ReactNode}> = ({
  route,
  navigate,
  children,
}) => {
  const {user, settings, unreadCount, resolvedDark, setTheme, lang, setLang, t} = useApp();
  const isAdmin = user?.role === 'admin';
  const brandName = trBrand(settings?.brandName, lang);

  const desktopLinks: Array<{label: string; path: AppRoute; match: AppRoute[]}> = [
    {label: t.nav.home, path: '/', match: ['/']},
    {label: t.nav.bookSlot, path: '/book', match: ['/book']},
    {label: t.nav.gallery, path: '/gallery', match: ['/gallery']},
    {label: t.nav.contact, path: '/contact', match: ['/contact']},
    ...(isAdmin
      ? [{label: t.nav.admin, path: '/admin' as AppRoute, match: ['/admin' as AppRoute]}]
      : user
      ? [{label: t.nav.bookings, path: '/bookings' as AppRoute, match: ['/bookings' as AppRoute, '/notifications' as AppRoute]}]
      : []),
  ];

  const mobileTabs: Array<{
    key: 'home' | 'book' | 'bookings' | 'admin' | 'profile';
    label: string;
    path: AppRoute;
    icon: React.FC<{className?: string}>;
    badge?: number;
  }> = [
    {key: 'home', label: t.nav.home, path: '/', icon: Home},
    {key: 'book', label: t.nav.book, path: '/book', icon: CalendarPlus},
    {
      key: 'bookings',
      label: t.nav.bookings,
      path: user ? '/bookings' : '/login',
      icon: ClipboardList,
    },
    ...(isAdmin
      ? [{key: 'admin' as const, label: t.nav.admin, path: '/admin' as AppRoute, icon: LayoutDashboard}]
      : []),
    {
      key: 'profile',
      label: t.nav.profile,
      path: user ? '/profile' : '/login',
      icon: User,
      badge: user ? unreadCount : 0,
    },
  ];

  const toggleThemeQuick = () => {
    setTheme(resolvedDark ? 'light' : 'dark');
  };

  return (
    <div className="min-h-dvh flex flex-col bg-ground text-ink transition-colors duration-200">
      {/* Desktop & Mobile Compact Sticky Header */}
      <header className="sticky top-0 z-30 h-14 md:h-[68px] border-b border-token bg-surface/95 backdrop-blur-md transition-colors duration-200">
        <div className="max-w-6xl mx-auto h-full px-3 sm:px-4 md:px-6 flex items-center justify-between gap-2 sm:gap-4 md:gap-6">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2 sm:gap-2.5 text-left whitespace-nowrap shrink-0 min-w-0 group focus-visible:rounded-lg"
          >
            <span className="w-8 h-8 md:w-9 md:h-9 rounded-lg bg-white border border-token p-0.5 flex items-center justify-center shrink-0 overflow-hidden shadow-xs transition-transform duration-200 group-hover:scale-105">
              <img
                src={settings?.logoUrl || '/assets/aistudio/barber_8d27f3a7.jpeg'}
                alt={`${brandName} logo`}
                className="w-full h-full object-contain"
              />
            </span>
            <span className="font-display text-base sm:text-lg md:text-xl font-bold tracking-tight text-ink truncate max-w-[96px] sm:max-w-none">
              {brandName}
            </span>
          </button>

          {/* Zone 2: Desktop Single-Line Navigation Links */}
          <nav
            aria-label={t.nav.primaryNav}
            className="hidden md:flex items-center gap-5 lg:gap-7 text-sm font-medium"
          >
            {desktopLinks.map((link) => {
              const active = link.match.includes(route);
              return (
                <button
                  key={link.path}
                  type="button"
                  onClick={() => navigate(link.path)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                    active ? 'text-accent font-semibold' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {link.label}
                  {active && (
                    <span className="absolute left-0 right-0 -bottom-[2px] h-[2px] rounded-full bg-accent transition-all duration-200" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Language Switcher, Theme Toggle & Primary Action */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* English / मराठी Translation Box */}
            <div
              role="group"
              aria-label={t.common.languageLabel}
              className="inline-flex items-center rounded-xl border border-token bg-elevated/70 p-0.5 h-[36px] sm:h-[38px] shrink-0 transition-colors"
            >
              <Globe
                aria-hidden="true"
                className="hidden sm:inline-block w-3.5 h-3.5 text-ink-muted ml-1.5 mr-1 shrink-0"
              />
              <button
                type="button"
                onClick={() => setLang('en')}
                aria-pressed={lang === 'en'}
                className={`px-2 py-1 rounded-[9px] text-[11px] sm:text-xs font-semibold leading-none whitespace-nowrap transition-all duration-200 min-h-[28px] sm:min-h-[30px] ${
                  lang === 'en'
                    ? 'bg-accent shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('mr')}
                aria-pressed={lang === 'mr'}
                className={`px-2 py-1 rounded-[9px] text-[11px] sm:text-xs font-semibold leading-none whitespace-nowrap transition-all duration-200 min-h-[28px] sm:min-h-[30px] ${
                  lang === 'mr'
                    ? 'bg-accent shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                मराठी
              </button>
            </div>

            {user && (
              <button
                type="button"
                onClick={() => navigate('/notifications')}
                aria-label={`${t.nav.notifications} (${unreadCount})`}
                className="hidden md:inline-flex relative min-h-[38px] min-w-[38px] items-center justify-center rounded-xl text-ink-muted hover:text-ink hover:bg-elevated transition-colors"
              >
                <Bell className="w-[18px] h-[18px]" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-accent text-[10px] font-mono-num font-bold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
            )}

            {/* Dark / Light Theme Toggle (All Screen Sizes) */}
            <button
              type="button"
              onClick={toggleThemeQuick}
              aria-label={resolvedDark ? t.common.switchToLight : t.common.switchToDark}
              title={resolvedDark ? t.common.switchToLight : t.common.switchToDark}
              className="min-h-[36px] min-w-[36px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-xl border border-token bg-elevated/70 text-ink hover:border-accent hover:text-accent transition-all duration-200 shrink-0"
            >
              <span key={resolvedDark ? 'sun' : 'moon'} className="animate-theme-icon inline-flex">
                {resolvedDark ? (
                  <Sun className="w-[17px] h-[17px] text-accent" />
                ) : (
                  <Moon className="w-[17px] h-[17px]" />
                )}
              </span>
            </button>

            {user ? (
              <button
                type="button"
                onClick={() => navigate(route === '/profile' ? (isAdmin ? '/admin' : '/bookings') : '/profile')}
                className="btn-secondary px-2.5 sm:px-3.5 py-2 text-xs md:text-sm min-h-[36px] sm:min-h-[38px] whitespace-nowrap shrink-0 max-w-[92px] sm:max-w-none truncate"
              >
                {user.firstName}
              </button>
            ) : (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => navigate('/signup')}
                  className="hidden lg:inline-flex btn-secondary px-3.5 py-2 text-xs md:text-sm min-h-[38px] whitespace-nowrap shrink-0"
                >
                  {t.common.signUp}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="btn-primary px-3 sm:px-4 py-2 text-xs md:text-sm min-h-[36px] sm:min-h-[38px] whitespace-nowrap shrink-0"
                >
                  {t.common.login}
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Viewport */}
      <main className="flex-1 w-full pb-20 md:pb-12">{children}</main>

      {/* Mobile Fixed Bottom Navigation Bar (< 768px) */}
      <nav
        aria-label={t.nav.mobileNav}
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-token bg-surface/95 backdrop-blur-md pb-safe transition-colors duration-200"
      >
        <div
          className={`grid items-center h-[60px] ${
            mobileTabs.length === 5 ? 'grid-cols-5' : 'grid-cols-4'
          }`}
        >
          {mobileTabs.map((tab) => {
            const Icon = tab.icon;
            const active =
              (tab.key === 'home' && route === '/') ||
              (tab.key === 'book' && route === '/book') ||
              (tab.key === 'bookings' && route === '/bookings') ||
              (tab.key === 'admin' && route === '/admin') ||
              (tab.key === 'profile' && (route === '/profile' || route === '/notifications'));
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => navigate(tab.path)}
                className={`relative flex flex-col items-center justify-center min-h-[44px] h-full gap-0.5 transition-colors ${
                  active ? 'text-accent' : 'text-ink-muted hover:text-ink'
                }`}
              >
                <span className="relative">
                  <Icon className="w-5 h-5" />
                  {tab.badge && tab.badge > 0 ? (
                    <span className="absolute -top-1 -right-2 min-w-[14px] h-[14px] px-0.5 rounded-full bg-accent text-[9px] font-mono-num font-bold flex items-center justify-center">
                      {tab.badge > 9 ? '9+' : tab.badge}
                    </span>
                  ) : null}
                </span>
                <span className={`text-[10px] sm:text-[11px] leading-tight whitespace-nowrap ${active ? 'font-semibold' : 'font-medium'}`}>
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
