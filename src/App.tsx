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

const AppContent: React.FC = () => {
  const {booting, t} = useApp();
  const {route, search, navigate} = useRouter();
  const nextPath = search.get('next') || undefined;

  if (booting) {
    return (
      <div className="min-h-dvh bg-ground flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-white border border-token p-1 flex items-center justify-center mx-auto shadow-sm overflow-hidden">
            <img
              src="/assets/aistudio/barber_8d27f3a7.jpeg"
              alt="Atul Salon logo"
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
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
