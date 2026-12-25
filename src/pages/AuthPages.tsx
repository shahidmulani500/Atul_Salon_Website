import React, {useState} from 'react';
import {CheckCircle2, Eye, EyeOff, Lock, Mail, ShieldCheck} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {fmt, trBrand, trOwner} from '../i18n/translations';
import {
  formatFirebaseAuthError,
  resetPasswordWithEmail,
  signInWithGoogle,
} from '../lib/firebase';
import {cloudApi} from '../repositories/cloudApiRepo';

export const AuthPages: React.FC<{
  mode: 'login' | 'signup' | 'forgot';
  navigate: (to: string, opts?: {replace?: boolean}) => void;
  nextPath?: string;
}> = ({mode, navigate, nextPath}) => {
  const {setUserSession, toast, settings, lang, t} = useApp();
  const brandName = trBrand(settings?.brandName, lang);
  const ownerName = trOwner(settings?.ownerName, lang);

  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);

  const resetToken =
    typeof window !== 'undefined' && mode === 'forgot'
      ? new URLSearchParams(window.location.search).get('resetToken') || ''
      : '';

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [resetSent, setResetSent] = useState(false);

  const destinationFor = (role: 'admin' | 'customer') => {
    if (nextPath && nextPath.startsWith('/')) {
      if (nextPath === '/admin' && role !== 'admin') return '/bookings';
      return nextPath;
    }
    return role === 'admin' ? '/admin' : '/book';
  };

  const withNext = (base: string) =>
    nextPath ? `${base}?next=${encodeURIComponent(nextPath)}` : base;

  const switchMode = (target: '/login' | '/signup' | '/forgot-password') => {
    setError('');
    setResetSent(false);
    navigate(withNext(target));
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await cloudApi.auth.login({email: email.trim(), password});
      setUserSession(user);
      toast(`Welcome back, ${user.firstName}!`);
      navigate(destinationFor(user.role), {replace: true});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanName = name.trim();
    const cleanMobile = mobile.replace(/\D/g, '');
    if (cleanName.length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await cloudApi.auth.signup({
        name: cleanName,
        mobile: cleanMobile,
        email: email.trim(),
        password,
      });
      setUserSession(user);
      toast(`Account created! Welcome to ${brandName}, ${user.firstName}.`);
      navigate(destinationFor(user.role), {replace: true});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create your account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await cloudApi.auth.forgotPassword(email.trim());
      // Best-effort Firebase email reset for Google-linked email accounts
      await resetPasswordWithEmail(email.trim()).catch(() => {});
      setResetSent(true);
      toast('Password recovery request received.', 'info');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process reset request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompletePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await cloudApi.auth.resetPassword({token: resetToken, newPassword: password});
      toast(res.message || 'Password updated. Please sign in.');
      setPassword('');
      setConfirmPassword('');
      navigate('/login', {replace: true});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setSubmitting(true);
    try {
      await signInWithGoogle();
      const user = await cloudApi.auth.getSessionUser();
      if (!user) throw new Error('Unable to load your account after sign-in.');
      setUserSession(user);
      toast(`Welcome, ${user.firstName}!`);
      navigate(destinationFor(user.role), {replace: true});
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 md:px-6 py-10 md:py-14">
      <div className="card-surface p-6 md:p-8 space-y-5">
        <div className="space-y-1.5 text-center">
          <div className="w-11 h-11 rounded-xl bg-accent-soft text-accent flex items-center justify-center mx-auto mb-3">
            {mode === 'forgot' ? <Mail className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-ink">
            {mode === 'signup'
              ? t.auth.signUpTitle
              : mode === 'forgot'
                ? t.auth.forgotTitle
                : fmt(t.auth.signInTitle, {brand: brandName})}
          </h1>
          <p className="text-xs md:text-sm text-ink-muted leading-relaxed">
            {mode === 'signup'
              ? t.auth.signUpSub
              : mode === 'forgot'
                ? t.auth.forgotSub
                : t.auth.signInSub}
          </p>
        </div>

        {/* Mode Switcher Tabs for Login / Sign Up */}
        {mode !== 'forgot' && (
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-elevated border border-token">
            <button
              type="button"
              onClick={() => switchMode('/login')}
              className={`py-2 rounded-lg text-xs font-semibold min-h-[38px] transition-colors ${
                mode === 'login' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {t.auth.signInTab}
            </button>
            <button
              type="button"
              onClick={() => switchMode('/signup')}
              className={`py-2 rounded-lg text-xs font-semibold min-h-[38px] transition-colors ${
                mode === 'signup' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {t.auth.signUpTab}
            </button>
          </div>
        )}

        {error && (
          <div role="alert" className="status-danger rounded-xl px-4 py-3 text-xs font-medium leading-relaxed">
            {error}
          </div>
        )}

        {/* LOGIN FORM */}
        {mode === 'login' && (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="block text-xs font-semibold text-ink">
                {t.auth.emailAddress}
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.auth.emailPh}
                className="input-token w-full px-3.5 py-2.5 text-sm min-h-[44px]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="auth-password" className="block text-xs font-semibold text-ink">
                {t.auth.password}
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPwd ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.auth.passwordPh}
                  className="input-token w-full pl-3.5 pr-11 py-2.5 text-sm min-h-[44px]"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label={showPwd ? t.common.hide : t.common.show}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-ink-muted hover:text-ink"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <div className="flex justify-end pt-0.5">
                <button
                  type="button"
                  onClick={() => switchMode('/forgot-password')}
                  className="text-xs font-semibold text-accent hover:underline"
                >
                  {t.auth.forgotPassword}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full py-3 text-sm min-h-[46px]"
            >
              {submitting ? t.auth.signingIn : t.auth.signInTab}
            </button>

            <p className="text-xs text-center text-ink-muted">
              {fmt(t.auth.newTo, {brand: brandName})}{' '}
              <button
                type="button"
                onClick={() => switchMode('/signup')}
                className="font-semibold text-accent hover:underline"
              >
                {t.auth.createAccount}
              </button>
            </p>
          </form>
        )}

        {/* SIGN UP FORM */}
        {mode === 'signup' && (
          <form onSubmit={handleSignupSubmit} className="space-y-3.5">
            <div className="space-y-1">
              <label htmlFor="reg-name" className="block text-xs font-semibold text-ink">
                {t.auth.fullName}
              </label>
              <input
                id="reg-name"
                type="text"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.auth.fullNamePh}
                className="input-token w-full px-3.5 py-2.5 text-sm min-h-[42px]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="reg-mobile" className="block text-xs font-semibold text-ink">
                {t.auth.mobileNumber}
              </label>
              <input
                id="reg-mobile"
                type="tel"
                required
                autoComplete="tel"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder={t.auth.mobilePh}
                className="input-token w-full px-3.5 py-2.5 text-sm font-mono-num min-h-[42px]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="reg-email" className="block text-xs font-semibold text-ink">
                {t.auth.emailAddress}
              </label>
              <input
                id="reg-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.auth.emailPh}
                className="input-token w-full px-3.5 py-2.5 text-sm min-h-[42px]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="reg-password" className="block text-xs font-semibold text-ink">
                {t.auth.password}
              </label>
              <div className="relative">
                <input
                  id="reg-password"
                  type={showPwd ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.auth.newPasswordPh}
                  className="input-token w-full pl-3.5 pr-11 py-2.5 text-sm min-h-[42px]"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label={showPwd ? t.common.hide : t.common.show}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-ink-muted hover:text-ink"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="reg-confirm" className="block text-xs font-semibold text-ink">
                {t.auth.confirmPassword}
              </label>
              <input
                id="reg-confirm"
                type={showPwd ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={t.auth.confirmPasswordPh}
                className="input-token w-full px-3.5 py-2.5 text-sm min-h-[42px]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full py-3 text-sm min-h-[46px] mt-1"
            >
              {submitting ? t.auth.creatingAccount : t.auth.createAccount}
            </button>

            <p className="text-xs text-center text-ink-muted">
              {t.auth.alreadyAccount}{' '}
              <button
                type="button"
                onClick={() => switchMode('/login')}
                className="font-semibold text-accent hover:underline"
              >
                {t.auth.signInLink}
              </button>
            </p>
          </form>
        )}

        {/* FORGOT PASSWORD FORM */}
        {mode === 'forgot' && (
          <div className="space-y-4">
            {resetToken ? (
              <form onSubmit={handleCompletePasswordReset} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="reset-new-pwd" className="block text-xs font-semibold text-ink">
                    {t.auth.password}
                  </label>
                  <div className="relative">
                    <input
                      id="reset-new-pwd"
                      type={showPwd ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t.auth.newPasswordPh}
                      className="input-token w-full pl-3.5 pr-11 py-2.5 text-sm min-h-[44px]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd((v) => !v)}
                      aria-label={showPwd ? t.common.hide : t.common.show}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-ink-muted hover:text-ink"
                    >
                      {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="reset-confirm-pwd" className="block text-xs font-semibold text-ink">
                    {t.auth.confirmPassword}
                  </label>
                  <input
                    id="reset-confirm-pwd"
                    type={showPwd ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={t.auth.confirmPasswordPh}
                    className="input-token w-full px-3.5 py-2.5 text-sm min-h-[44px]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary w-full py-3 text-sm min-h-[46px]"
                >
                  {submitting ? t.auth.submitting : lang === 'mr' ? 'नवीन पासवर्ड जतन करा' : 'Update Password'}
                </button>
              </form>
            ) : resetSent ? (
              <div className="rounded-xl bg-elevated border border-token p-4 space-y-2 text-center">
                <CheckCircle2 className="w-7 h-7 text-[var(--status-success)] mx-auto" />
                <div className="text-sm font-bold text-ink">{t.auth.checkInbox}</div>
                <p className="text-xs text-ink-muted leading-relaxed">
                  {fmt(t.auth.checkInboxBody, {email, owner: ownerName})}
                  {settings?.mobile ? (
                    <a href={`tel:+91${settings.mobile}`} className="font-mono-num text-accent hover:underline">
                      {settings.mobile}
                    </a>
                  ) : null}
                  .
                </p>
              </div>
            ) : (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="forgot-email" className="block text-xs font-semibold text-ink">
                    {t.auth.emailAddress}
                  </label>
                  <input
                    id="forgot-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t.auth.emailPh}
                    className="input-token w-full px-3.5 py-2.5 text-sm min-h-[44px]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary w-full py-3 text-sm min-h-[46px]"
                >
                  {submitting ? t.auth.submitting : t.auth.sendResetLink}
                </button>
              </form>
            )}

            <button
              type="button"
              onClick={() => switchMode('/login')}
              className="btn-secondary w-full py-2.5 text-xs min-h-[42px]"
            >
              {t.auth.backToSignIn}
            </button>
          </div>
        )}

        {/* Divider + Google Sign-In on Login & Signup */}
        {mode !== 'forgot' && (
          <>
            <div className="flex items-center gap-3 text-[11px] font-medium text-ink-muted">
              <span className="flex-1 h-px bg-[var(--border)]" />
              <span>{t.auth.or}</span>
              <span className="flex-1 h-px bg-[var(--border)]" />
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={handleGoogleSignIn}
              className="btn-secondary w-full py-3 px-4 text-sm min-h-[46px] inline-flex items-center justify-center gap-2.5"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>
              <span>{t.auth.continueGoogle}</span>
            </button>
          </>
        )}

        {/* Slot Board Privacy Notice */}
        <div className="rounded-xl bg-elevated border border-token p-3.5 flex items-start gap-2.5 text-xs text-ink-muted leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-accent shrink-0 mt-0.5" />
          <span>{t.auth.privacyNotice}</span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
          <button
            type="button"
            onClick={() => navigate('/book')}
            className="font-semibold text-accent hover:underline"
          >
            {t.auth.browseLiveSlots}
          </button>
          <span className="text-ink-muted">{t.auth.adminToggleHint}</span>
        </div>
      </div>
    </div>
  );
};
