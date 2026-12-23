import React from 'react';
import {
  Bell,
  CalendarPlus,
  ClipboardList,
  Home,
  LayoutDashboard,
  Moon,
  Sun,
  User,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import type {AppRoute} from '../hooks/useRouter';

interface NavProps {
  route: AppRoute;
  navigate: (to: string) => void;
}

export const AppShell: React.FC<NavProps & {children: React.ReactNode}> = ({
  route,
  navigate,
  children,
}) => {
  const {user, settings, unreadCount, resolvedDark, setTheme} = useApp();
  const isAdmin = user?.role === 'admin';
  const brandName = settings?.brandName || 'Atul Salon';

  const desktopLinks: Array<{label: string; path: AppRoute; match: AppRoute[]}> = [
    {label: 'Home', path: '/', match: ['/']},
    {label: 'Book Slot', path: '/book', match: ['/book']},
    {label: 'Gallery', path: '/gallery', match: ['/gallery']},
    {label: 'Contact', path: '/contact', match: ['/contact']},
    ...(isAdmin
      ? [{label: 'Admin', path: '/admin' as AppRoute, match: ['/admin' as AppRoute]}]
      : user
      ? [{label: 'Bookings', path: '/bookings' as AppRoute, match: ['/bookings' as AppRoute, '/notifications' as AppRoute]}]
      : []),
  ];

  const mobileTabs: Array<{
    label: string;
    path: AppRoute;
    icon: React.FC<{className?: string}>;
    badge?: number;
  }> = [
    {label: 'Home', path: '/', icon: Home},
    {label: 'Book', path: '/book', icon: CalendarPlus},
    {
      label: 'Bookings',
      path: user ? '/bookings' : '/login',
      icon: ClipboardList,
    },
    ...(isAdmin
      ? [{label: 'Admin', path: '/admin' as AppRoute, icon: LayoutDashboard}]
      : []),
    {
      label: 'Profile',
      path: user ? '/profile' : '/login',
      icon: User,
      badge: user ? unreadCount : 0,
    },
  ];

  const toggleThemeQuick = () => {
    setTheme(resolvedDark ? 'light' : 'dark');
  };

  return (
    <div className="min-h-dvh flex flex-col bg-ground text-ink">
      {/* Desktop & Mobile Compact Sticky Header */}
      <header className="sticky top-0 z-30 h-14 md:h-[68px] border-b border-token bg-surface/95 backdrop-blur-md">
        <div className="max-w-6xl mx-auto h-full px-4 md:px-6 flex items-center justify-between gap-4 md:gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 group focus-visible:rounded-lg"
          >
            <span className="w-8 h-8 md:w-9 md:h-9 rounded-lg bg-white border border-token p-0.5 flex items-center justify-center shrink-0 overflow-hidden shadow-xs">
              <img
                src="/assets/aistudio/barber_8d27f3a7.jpeg"
                alt={`${brandName} logo`}
                className="w-full h-full object-contain"
              />
            </span>
            <span className="font-display text-lg md:text-xl font-bold tracking-tight text-ink">
              {brandName}
            </span>
          </button>

          {/* Zone 2: Desktop Single-Line Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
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
                    <span className="absolute left-0 right-0 -bottom-[2px] h-[2px] rounded-full bg-accent" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Primary Action (Login / User) */}
          <div className="flex items-center gap-2 shrink-0">
            {user && (
              <button
                type="button"
                onClick={() => navigate('/notifications')}
                aria-label={`Notifications (${unreadCount} unread)`}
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
            <button
              type="button"
              onClick={toggleThemeQuick}
              aria-label={resolvedDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="md:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-ink-muted hover:text-ink hover:bg-elevated transition-colors"
            >
              {resolvedDark ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
            </button>
            {user ? (
              <button
                type="button"
                onClick={() => navigate(route === '/profile' ? (isAdmin ? '/admin' : '/bookings') : '/profile')}
                className="btn-secondary px-3.5 py-2 text-xs md:text-sm min-h-[38px] whitespace-nowrap shrink-0"
              >
                {user.firstName}
              </button>
            ) : (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => navigate('/signup')}
                  className="hidden sm:inline-flex btn-secondary px-3.5 py-2 text-xs md:text-sm min-h-[38px] whitespace-nowrap shrink-0"
                >
                  Sign Up
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="btn-primary px-4 py-2 text-xs md:text-sm min-h-[38px] whitespace-nowrap shrink-0"
                >
                  Login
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
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-token bg-surface/95 backdrop-blur-md pb-safe"
      >
        <div
          className={`grid items-center h-[60px] ${
            mobileTabs.length === 5 ? 'grid-cols-5' : 'grid-cols-4'
          }`}
        >
          {mobileTabs.map((tab) => {
            const Icon = tab.icon;
            const active =
              route === tab.path ||
              (tab.label === 'Bookings' && route === '/bookings') ||
              (tab.label === 'Profile' && (route === '/profile' || route === '/notifications'));
            return (
              <button
                key={tab.label}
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
                <span className={`text-[11px] leading-tight whitespace-nowrap ${active ? 'font-semibold' : 'font-medium'}`}>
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
