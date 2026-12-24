import React, {useState} from 'react';
import {Bell, LogOut, Monitor, Moon, Palette, ShieldCheck, Sun} from 'lucide-react';
import {PWAInstallButton} from '../components/PWAControls';
import {ACCENT_OPTIONS, useApp} from '../context/AppContext';
import {fmt, trAccent} from '../i18n/translations';
import {formatFirebaseAuthError, resetPasswordWithEmail} from '../lib/firebase';
import {cloudApi} from '../repositories/cloudApiRepo';
import type {ThemeMode} from '../types/salon';

export const ProfileSettingsPage: React.FC<{navigate: (to: string) => void}> = ({navigate}) => {
  const {user, theme, setTheme, accent, setAccent, setUserSession, logout, toast, unreadCount, lang, t} = useApp();

  const [name, setName] = useState(user?.name || '');
  const [mobile, setMobile] = useState(user?.mobile || '');
  const [email, setEmail] = useState(user?.email || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [bookingUpdates, setBookingUpdates] = useState(user?.notificationPrefs.bookingUpdates ?? true);
  const [offersPref, setOffersPref] = useState(user?.notificationPrefs.offers ?? true);
  const [reminders, setReminders] = useState(user?.notificationPrefs.reminders ?? true);

  if (!user) {
    navigate('/login?next=/profile');
    return null;
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const updated = await cloudApi.auth.updateProfile({name, mobile, email});
      setUserSession(updated);
      toast('Profile updated.');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to save profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePrefToggle = async (
    key: 'bookingUpdates' | 'offers' | 'reminders',
    value: boolean
  ) => {
    const next = {
      bookingUpdates: key === 'bookingUpdates' ? value : bookingUpdates,
      offers: key === 'offers' ? value : offersPref,
      reminders: key === 'reminders' ? value : reminders,
    };
    setBookingUpdates(next.bookingUpdates);
    setOffersPref(next.offers);
    setReminders(next.reminders);
    try {
      const updated = await cloudApi.auth.updatePreferences({notificationPrefs: next});
      setUserSession(updated);
      toast('Notification preferences saved.');
    } catch {
      toast('Could not save preferences.', 'error');
    }
  };

  const themeChoices: Array<{key: ThemeMode; label: string; icon: React.FC<{className?: string}>}> = [
    {key: 'light', label: t.profile.light, icon: Sun},
    {key: 'dark', label: t.profile.dark, icon: Moon},
    {key: 'system', label: t.profile.system, icon: Monitor},
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 md:px-6 py-8 md:py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-accent capitalize">
            {user.role === 'admin' ? t.profile.ownerAccount : t.profile.customerAccount}
          </p>
          <h1 className="text-3xl font-bold text-ink mt-1">{user.name}</h1>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => navigate('/notifications')}
            className="btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs min-h-[40px]"
          >
            <Bell className="w-4 h-4 text-accent" />
            <span>{t.nav.notifications}{unreadCount > 0 ? ` (${unreadCount})` : ''}</span>
          </button>
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={async () => {
              await logout();
              navigate('/');
            }}
            className="btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs min-h-[40px] text-[var(--status-danger)]"
          >
            <LogOut className="w-4 h-4" />
            <span>{t.common.signOut}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Profile Details */}
        <form onSubmit={handleSaveProfile} className="card-surface p-5 md:p-6 space-y-4">
          <h2 className="font-sans text-base font-bold text-ink">{t.profile.profileDetails}</h2>
          <div className="space-y-1.5">
            <label htmlFor="prof-name" className="block text-xs font-semibold text-ink">
              {t.profile.fullName}
            </label>
            <input
              id="prof-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-token w-full px-3.5 py-2.5 text-sm min-h-[42px]"
              required
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="prof-mobile" className="block text-xs font-semibold text-ink">
              {t.profile.mobileNumber}
            </label>
            <input
              id="prof-mobile"
              type="tel"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              className="input-token w-full px-3.5 py-2.5 text-sm font-mono-num min-h-[42px]"
              required
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="prof-email" className="block text-xs font-semibold text-ink">
              {t.profile.emailAddress}
            </label>
            <input
              id="prof-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-token w-full px-3.5 py-2.5 text-sm min-h-[42px]"
              required
            />
          </div>
          <p className="text-[11px] text-ink-muted flex items-start gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" />
            <span>{fmt(t.profile.privacyLine, {name: user.firstName})}</span>
          </p>
          <button type="submit" disabled={savingProfile} className="btn-primary w-full py-2.5 text-sm min-h-[42px]">
            {savingProfile ? t.profile.saving : t.profile.saveProfile}
          </button>
        </form>

        {/* Appearance: Theme & Accent */}
        <div className="card-surface p-5 md:p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-accent" />
            <h2 className="font-sans text-base font-bold text-ink">{t.profile.appearance}</h2>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-ink-muted">{t.profile.themeMode}</div>
            <div className="grid grid-cols-3 gap-2">
              {themeChoices.map((c) => {
                const Icon = c.icon;
                const active = theme === c.key;
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => setTheme(c.key)}
                    className={`rounded-xl border py-2.5 px-3 flex flex-col items-center gap-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-accent bg-accent-soft text-accent'
                        : 'border-token bg-surface text-ink-muted hover:text-ink'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{c.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-ink-muted">{t.profile.accentColour}</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {ACCENT_OPTIONS.map((opt) => {
                const active = accent === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setAccent(opt.key)}
                    className={`rounded-xl border px-3 py-2.5 flex items-center gap-2 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-accent bg-accent-soft text-ink'
                        : 'border-token bg-surface text-ink-muted hover:text-ink'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full shrink-0 border border-black/10"
                      style={{backgroundColor: opt.lightHex}}
                    />
                    <span className="truncate">{trAccent(opt.key, opt.label, lang)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Notifications Preferences */}
        <div className="card-surface p-5 md:p-6 space-y-4">
          <h2 className="font-sans text-base font-bold text-ink">{t.profile.notifPrefs}</h2>
          <div className="divide-y divide-[var(--border)]">
            {[
              {
                key: 'bookingUpdates' as const,
                title: t.profile.bookingUpdates,
                desc: t.profile.bookingUpdatesDesc,
                checked: bookingUpdates,
              },
              {
                key: 'reminders' as const,
                title: t.profile.reminders,
                desc: t.profile.remindersDesc,
                checked: reminders,
              },
              {
                key: 'offers' as const,
                title: t.profile.offersPref,
                desc: t.profile.offersPrefDesc,
                checked: offersPref,
              },
            ].map((row) => (
              <label key={row.key} className="flex items-center justify-between gap-4 py-3 cursor-pointer">
                <div>
                  <div className="text-sm font-semibold text-ink">{row.title}</div>
                  <div className="text-xs text-ink-muted">{row.desc}</div>
                </div>
                <input
                  type="checkbox"
                  checked={row.checked}
                  onChange={(e) => handlePrefToggle(row.key, e.target.checked)}
                  className="w-5 h-5 accent-[var(--accent)] shrink-0"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Sign-in Security */}
        <div className="card-surface p-5 md:p-6 space-y-4">
          <h2 className="font-sans text-base font-bold text-ink">{t.profile.signInSecurity}</h2>
          <p className="text-xs text-ink-muted leading-relaxed">{t.profile.securityDesc}</p>
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={async () => {
                if (!user.email) {
                  toast('Add an email address to your profile first.', 'error');
                  return;
                }
                try {
                  await resetPasswordWithEmail(user.email);
                  toast(`Password reset link sent to ${user.email}.`);
                } catch (err) {
                  toast(formatFirebaseAuthError(err), 'error');
                }
              }}
              className="btn-primary w-full py-2.5 text-sm min-h-[42px]"
            >
              {t.profile.sendResetEmail}
            </button>
            <a
              href="https://myaccount.google.com/security"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary inline-flex items-center justify-center w-full py-2.5 text-sm min-h-[42px]"
            >
              {t.profile.openGoogleSecurity}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
