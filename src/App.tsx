import React from 'react';
import {AppShell} from './components/AppShell';
import {Footer} from './components/Footer';
import {OfflineIndicator} from './components/PWAControls';
import {AppProvider, useApp} from './context/AppContext';
import {useRouter} from './hooks/useRouter';
import {AdminPage} from './pages/AdminPage';
import {AuthPages} from './pages/AuthPages';
import {BookPage} from './pages/BookPage';
import {ContactPage} from './pages/ContactPage';
import {GalleryPage} from './pages/GalleryPage';
import {HomePage} from './pages/HomePage';
import {MyBookingsPage} from './pages/MyBookingsPage';
import {NotificationsPage} from './pages/NotificationsPage';
import {PrivacyPage} from './pages/PrivacyPage';
import {ProfileSettingsPage} from './pages/ProfileSettingsPage';
import {QuickActionPage} from './pages/QuickActionPage';

const AppContent: React.FC = () => {
  const {booting, settings, t} = useApp();
  const {route, search, navigate} = useRouter();
  const nextPath = search.get('next') || undefined;

  if (booting) {
    return (
      <div className="min-h-dvh bg-ground flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-white border border-token p-1 flex items-center justify-center mx-auto shadow-sm overflow-hidden">
            <img
              src={settings?.logoUrl || '/assets/aistudio/barber_8d27f3a7.jpeg'}
              alt={settings?.brandName ? `${settings.brandName} logo` : 'Salon logo'}
              className="w-full h-full object-contain"
            />
          </div>
          <p className="text-xs text-ink-muted font-medium">{t.common.loadingSalon}</p>
        </div>
      </div>
    );
  }

  let view: React.ReactNode;
  switch (route) {
    case '/book':
      view = <BookPage search={search} navigate={navigate} />;
      break;
    case '/gallery':
      view = <GalleryPage navigate={navigate} />;
      break;
    case '/contact':
      view = <ContactPage navigate={navigate} />;
      break;
    case '/privacy':
      view = <PrivacyPage navigate={navigate} />;
      break;
    case '/login':
      view = <AuthPages mode="login" navigate={navigate} nextPath={nextPath} />;
      break;
    case '/signup':
      view = <AuthPages mode="signup" navigate={navigate} nextPath={nextPath} />;
      break;
    case '/forgot-password':
      view = <AuthPages mode="forgot" navigate={navigate} nextPath={nextPath} />;
      break;
    case '/bookings':
      view = <MyBookingsPage navigate={navigate} />;
      break;
    case '/notifications':
      view = <NotificationsPage navigate={navigate} />;
      break;
    case '/profile':
      view = <ProfileSettingsPage navigate={navigate} />;
      break;
    case '/admin':
      view = <AdminPage navigate={navigate} />;
      break;
    case '/quick-action':
      view = <QuickActionPage search={search} navigate={navigate} />;
      break;
    case '/':
    default:
      view = <HomePage navigate={navigate} />;
      break;
  }

  return (
    <AppShell route={route} navigate={navigate}>
      <div key={route} className="animate-page-in">
        {view}
      </div>
      <Footer route={route} navigate={navigate} />
      <OfflineIndicator />
    </AppShell>
  );
};

export default function App() {
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = React.useState(false);

  React.useEffect(() => {
    const handleQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    };
  }, []);

  return (
    <>
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <AppProvider>
        <AppContent />
      </AppProvider>
    </>
  );
}
