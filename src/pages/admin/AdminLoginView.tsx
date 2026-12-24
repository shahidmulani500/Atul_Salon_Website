import React, {useState} from 'react';
import {ArrowLeft, Eye, EyeOff, KeyRound, Lock, ShieldCheck} from 'lucide-react';
import {useApp} from '../../context/AppContext';
import {fmt, trBrand} from '../../i18n/translations';
import type {AdminIdentity} from '../../lib/adminAuth';
import {signInWithGoogle} from '../../lib/firebase';
import {cloudApi} from '../../repositories/cloudApiRepo';

interface Props {
  brandName: string;
  setupRequired: boolean;
  envConfigured: boolean;
  onAuthenticated: (identity: AdminIdentity) => void;
  onNavigateHome: () => void;
  toast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export const AdminLoginView: React.FC<Props> = ({
  brandName,
  setupRequired,
  envConfigured,
  onAuthenticated,
  onNavigateHome,
  toast,
}) => {
  const {lang, t} = useApp();
  const displayBrand = trBrand(brandName, lang);
  const [username, setUsername] = useState(setupRequired ? 'admin' : '');
  const [displayName, setDisplayName] = useState('Salon Owner');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [showForgot, setShowForgot] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (password !== confirmPassword) {
      setErrorMsg(lang === 'mr' ? 'पासवर्ड जुळत नाहीत.' : 'Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const data = await cloudApi.adminAuth.setup({username, displayName, password});
      toast(
        lang === 'mr'
          ? 'ॲडमिन खाते सुरक्षितपणे तयार झाले. ॲडमिन पोर्टलमध्ये स्वागत आहे.'
          : 'Admin account created securely. Welcome to the Admin Portal.'
      );
      onAuthenticated(data.admin);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : lang === 'mr' ? 'सेटअप अयशस्वी.' : 'Setup failed.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const data = await cloudApi.adminAuth.login({username, password});
      toast(lang === 'mr' ? 'ॲडमिन पोर्टलमध्ये लॉगिन झाले.' : 'Signed in to Admin Portal.');
      onAuthenticated(data.admin);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : lang === 'mr' ? 'साइन-इन अयशस्वी.' : 'Sign-in failed.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleOwnerRecovery = async () => {
    setErrorMsg('');
    setSubmitting(true);
    try {
      await signInWithGoogle();
      const me = await cloudApi.adminAuth.getMe();
      toast(
        lang === 'mr'
          ? 'मालक Google रिकव्हरीद्वारे साइन इन झाले.'
          : 'Signed in via Owner Google recovery.'
      );
      onAuthenticated(me);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : lang === 'mr'
            ? 'या Google खात्याला ॲडमिन प्रवेश नाही.'
            : 'This Google account does not have Admin access.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 md:px-6 py-10 md:py-14 space-y-5">
      <div className="card-surface p-6 md:p-8 space-y-5">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-white border border-token p-1 flex items-center justify-center mx-auto overflow-hidden shadow-xs">
            <img
              src="/assets/aistudio/barber_8d27f3a7.jpeg"
              alt={`${brandName} logo`}
              className="w-full h-full object-contain"
            />
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-ink">
            {setupRequired ? t.admin.setupTitle : t.admin.loginTitle}
          </h1>
          <p className="text-xs md:text-sm text-ink-muted leading-relaxed">
            {setupRequired
              ? t.admin.setupSub
              : fmt(t.admin.loginSub, {brand: displayBrand})}
          </p>
        </div>

        {errorMsg && (
          <div role="alert" className="status-danger rounded-xl px-4 py-3 text-xs font-medium leading-relaxed">
            {errorMsg}
          </div>
        )}

        {setupRequired ? (
          <form onSubmit={handleSetup} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="adm-setup-name" className="block text-xs font-semibold text-ink">
                {lang === 'mr' ? 'मालकाचे नाव' : 'Owner Display Name'}
              </label>
              <input
                id="adm-setup-name"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={lang === 'mr' ? 'उदा. अतुल ताठे' : 'e.g. Atul Tathe'}
                className="input-token w-full px-3.5 py-2.5 text-sm min-h-[44px]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="adm-setup-user" className="block text-xs font-semibold text-ink">
                {t.admin.username}
              </label>
              <input
                id="adm-setup-user"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={lang === 'mr' ? 'उदा. Atul2026' : 'e.g. Atul2026'}
                className="input-token w-full px-3.5 py-2.5 text-sm font-mono-num min-h-[44px]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="adm-setup-pwd" className="block text-xs font-semibold text-ink">
                {lang === 'mr' ? 'पासवर्ड निवडा' : 'Choose Password'}
              </label>
              <div className="relative">
                <input
                  id="adm-setup-pwd"
                  type={showPwd ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={lang === 'mr' ? 'किमान ८ अक्षरे व अंक' : 'Min 8 characters, letters & numbers'}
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
              <label htmlFor="adm-setup-confirm" className="block text-xs font-semibold text-ink">
                {lang === 'mr' ? 'पासवर्डची पुष्टी करा' : 'Confirm Password'}
              </label>
              <input
                id="adm-setup-confirm"
                type={showPwd ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={lang === 'mr' ? 'पासवर्ड पुन्हा टाका' : 'Re-enter password'}
                className="input-token w-full px-3.5 py-2.5 text-sm min-h-[44px]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full inline-flex items-center justify-center gap-2 py-3 text-sm min-h-[46px]"
            >
              <KeyRound className="w-4 h-4" />
              <span>
                {submitting
                  ? lang === 'mr'
                    ? 'जतन होत आहे…'
                    : 'Saving…'
                  : lang === 'mr'
                    ? 'ॲडमिन खाते तयार करा'
                    : 'Create Admin Account'}
              </span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="adm-login-user" className="block text-xs font-semibold text-ink">
                {t.admin.username}
              </label>
              <input
                id="adm-login-user"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={lang === 'mr' ? 'ॲडमिन युजरनेम टाका' : 'Enter Admin username'}
                className="input-token w-full px-3.5 py-2.5 text-sm font-mono-num min-h-[44px]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="adm-login-pwd" className="block text-xs font-semibold text-ink">
                {t.admin.password}
              </label>
              <div className="relative">
                <input
                  id="adm-login-pwd"
                  type={showPwd ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={lang === 'mr' ? 'ॲडमिन पासवर्ड टाका' : 'Enter Admin password'}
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
                  onClick={() => setShowForgot((v) => !v)}
                  className="text-xs font-semibold text-accent hover:underline"
                >
                  {t.admin.forgotPassword}
                </button>
              </div>
            </div>

            {showForgot && (
              <div className="rounded-xl bg-elevated border border-token px-3.5 py-3 text-[11px] text-ink-muted leading-relaxed space-y-2">
                <div className="font-semibold text-ink">{t.admin.recoveryTitle}</div>
                <p>{t.admin.recoveryBody}</p>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleGoogleOwnerRecovery}
                  className="btn-secondary w-full py-2 text-xs min-h-[38px]"
                >
                  {t.admin.recoverGoogle}
                </button>
              </div>
            )}

            {envConfigured && (
              <p className="text-[11px] text-ink-muted">{t.admin.envProtected}</p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full inline-flex items-center justify-center gap-2 py-3 text-sm min-h-[46px]"
            >
              <Lock className="w-4 h-4" />
              <span>{submitting ? t.admin.verifying : t.admin.unlockPortal}</span>
            </button>
          </form>
        )}

        <div className="rounded-xl bg-elevated/60 border border-token px-3.5 py-3 flex items-start gap-2.5 text-[11px] text-ink-muted leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-accent shrink-0 mt-0.5" />
          <span>{t.admin.securityFooter}</span>
        </div>

        <div className="text-center pt-1">
          <button
            type="button"
            onClick={onNavigateHome}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{fmt(t.admin.backToHome, {brand: displayBrand})}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
