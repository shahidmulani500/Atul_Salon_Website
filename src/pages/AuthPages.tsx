import React, {useState} from 'react';
import {Lock, ShieldCheck} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {signInWithGoogle} from '../lib/firebase';
import {cloudApi} from '../repositories/cloudApiRepo';

export const AuthPages: React.FC<{
  mode: 'login' | 'signup' | 'forgot';
  navigate: (to: string, opts?: {replace?: boolean}) => void;
  nextPath?: string;
}> = ({mode, navigate, nextPath}) => {
  const {setUserSession, toast, settings} = useApp();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const destinationFor = (role: 'admin' | 'customer') => {
    if (nextPath && nextPath.startsWith('/')) {
      if (nextPath === '/admin' && role !== 'admin') return '/bookings';
      return nextPath;
    }
    return role === 'admin' ? '/admin' : '/book';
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
      const msg =
        err instanceof Error && err.message.includes('popup-closed-by-user')
          ? 'Sign-in popup was closed before completing.'
          : err instanceof Error
          ? err.message
          : 'Unable to sign in with Google.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 md:px-6 py-10 md:py-16">
      <div className="card-surface p-6 md:p-8 space-y-6">
        <div className="space-y-1.5 text-center">
          <div className="w-11 h-11 rounded-xl bg-accent-soft text-accent flex items-center justify-center mx-auto mb-3">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-ink">
            {mode === 'signup'
              ? 'Join Atul Salon'
              : mode === 'forgot'
              ? 'Account Recovery'
              : 'Sign in to Atul Salon'}
          </h1>
          <p className="text-sm text-ink-muted leading-relaxed">
            {mode === 'forgot'
              ? `Password recovery is managed directly through your Google account. Need help? Call ${settings?.ownerName || 'Atul Tathe'} on ${settings?.mobile || '9028502770'}.`
              : 'Sign in securely with Google to book appointments, track confirmations, or manage the salon.'}
          </p>
        </div>

        {error && (
          <div role="alert" className="status-danger rounded-xl px-4 py-3 text-xs font-medium leading-relaxed">
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={submitting}
          onClick={handleGoogleSignIn}
          className="btn-primary w-full py-3.5 px-4 text-sm min-h-[48px] inline-flex items-center justify-center gap-3"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
            />
          </svg>
          <span>{submitting ? 'Signing in…' : 'Continue with Google'}</span>
        </button>

        {/* Slot Board Privacy Notice */}
        <div className="rounded-xl bg-elevated border border-token p-3.5 flex items-start gap-2.5 text-xs text-ink-muted leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-accent shrink-0 mt-0.5" />
          <span>
            <strong className="text-ink">Privacy notice:</strong> Only your{' '}
            <strong className="text-ink">first name</strong> appears on the live slot board beside
            your reserved time. Your mobile number, email, and payment details are never shown to
            other customers.
          </span>
        </div>

        <p className="text-xs text-ink-muted text-center">
          Salon owner account automatically unlocks the <span className="font-mono-num text-ink">/admin</span> portal and mobile booking alerts.
        </p>

        <div className="text-center pt-1">
          <button
            type="button"
            onClick={() => navigate('/book')}
            className="text-xs font-semibold text-accent hover:underline"
          >
            Browse live slot board without signing in →
          </button>
        </div>
      </div>
    </div>
  );
};
