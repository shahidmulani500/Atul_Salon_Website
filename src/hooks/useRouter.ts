import {useCallback, useEffect, useState} from 'react';

export type AppRoute =
  | '/'
  | '/book'
  | '/gallery'
  | '/contact'
  | '/privacy'
  | '/login'
  | '/signup'
  | '/forgot-password'
  | '/bookings'
  | '/notifications'
  | '/profile'
  | '/admin'
  | '/quick-action';

const VALID_ROUTES: AppRoute[] = [
  '/',
  '/book',
  '/gallery',
  '/contact',
  '/privacy',
  '/login',
  '/signup',
  '/forgot-password',
  '/bookings',
  '/notifications',
  '/profile',
  '/admin',
  '/quick-action',
];

function parseLocation(): {route: AppRoute; search: URLSearchParams} {
  const rawPath = window.location.pathname.replace(/\/+$/, '') || '/';
  const normalized = rawPath === '/admin/login' ? '/admin' : rawPath;
  const route = VALID_ROUTES.includes(normalized as AppRoute) ? (normalized as AppRoute) : '/';
  const search = new URLSearchParams(window.location.search);
  return {route, search};
}

export function useRouter() {
  const [loc, setLoc] = useState(parseLocation);

  useEffect(() => {
    const onPop = () => setLoc(parseLocation());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((to: string, opts?: {replace?: boolean}) => {
    const url = new URL(to, window.location.origin);
    if (opts?.replace) {
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    } else {
      window.history.pushState({}, '', url.pathname + url.search + url.hash);
    }
    setLoc(parseLocation());
    if (url.hash) {
      const targetId = url.hash.slice(1);
      setTimeout(() => {
        document.getElementById(targetId)?.scrollIntoView({behavior: 'smooth', block: 'start'});
      }, 60);
    } else {
      window.scrollTo({top: 0, behavior: 'auto'});
    }
  }, []);

  return {route: loc.route, search: loc.search, navigate};
}
