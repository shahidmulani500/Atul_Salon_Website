import React, {useState} from 'react';
import {CheckCircle2, Copy, KeyRound, ShieldCheck, Store} from 'lucide-react';
import {useApp} from '../../context/AppContext';
import {trBrand} from '../../i18n/translations';
import type {AdminIdentity} from '../../lib/adminAuth';
import {cloudApi} from '../../repositories/cloudApiRepo';

interface Props {
  brandName: string;
  adminIdentity: AdminIdentity;
  onIdentityUpdated: (next: AdminIdentity) => void;
  toast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export const AdminSecurityTab: React.FC<Props> = ({
  brandName,
  adminIdentity,
  onIdentityUpdated,
  toast,
}) => {
  const {lang} = useApp();
  const displayBrand = trBrand(brandName, lang);
  const [newUsername, setNewUsername] = useState(
    adminIdentity.source === 'firebase' ? '' : adminIdentity.username
  );
  const [displayName, setDisplayName] = useState(adminIdentity.displayName);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const directAdminUrl = `${window.location.origin}/admin`;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(directAdminUrl);
      toast(lang === 'mr' ? 'थेट ॲडमिन पॅनेल लिंक कॉपी केली.' : 'Direct Admin Panel link copied.');
    } catch {
      toast(
        lang === 'mr' ? 'कॉपी अयशस्वी — लिंक स्वतः निवडा.' : 'Copy failed — select the link manually.',
        'error'
      );
    }
  };

  const handleUpdateCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword && newPassword !== confirmPassword) {
      toast(lang === 'mr' ? 'नवीन पासवर्ड जुळत नाहीत.' : 'New passwords do not match.', 'error');
      return;
    }
    setSaving(true);
    try {
      const updated = await cloudApi.adminAuth.updateCredentials({
        currentPassword,
        newUsername: newUsername.trim() || undefined,
        displayName: displayName.trim() || undefined,
        newPassword: newPassword || undefined,
      });
      onIdentityUpdated(updated);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast(
        lang === 'mr'
          ? 'ॲडमिन लॉगिन माहिती अद्ययावत झाली. इतर सक्रिय सेशन्स साइन आउट झाले आहेत.'
          : 'Admin login credentials updated. Other active sessions were signed out.'
      );
    } catch (err) {
      toast(
        err instanceof Error
          ? err.message
          : lang === 'mr'
            ? 'माहिती अद्ययावत करता आली नाही.'
            : 'Unable to update credentials.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const checklist =
    lang === 'mr'
      ? [
          '‘वेळा, UPI व अलर्ट’ टॅबमध्ये सलून ब्रँड नाव, मालकाचे नाव, मोबाईल, पत्ता, वेळा आणि UPI ID बदला.',
          'खरेदीदाराच्या सलूनप्रमाणे सेवा, दर, कॉम्बो, ऑफर्स आणि गॅलरी फोटो सानुकूलित करा.',
          'सर्व्हर Secrets मध्ये ADMIN_USERNAME आणि ADMIN_PASSWORD सेट करा (किंवा पहिल्या भेटीत खरेदीदाराला स्वतःचा खाजगी पासवर्ड सेट करू द्या).',
          'खरेदीदाराच्या फोनवर थेट बुकिंग अलर्ट येण्यासाठी Secrets मध्ये SMS किंवा WhatsApp की (FAST2SMS_API_KEY, Twilio, किंवा Meta WhatsApp) जोडा.',
        ]
      : [
          'Update Salon Brand Name, Owner Name, Mobile, Address, Hours, and UPI ID inside Hours, UPI & Alerts.',
          'Customize services, prices, combos, offers, and gallery photos to match the buyer’s salon.',
          'Set ADMIN_USERNAME and ADMIN_PASSWORD in server Secrets (or let the buyer claim their private password on first visit to /admin).',
          'Add SMS or WhatsApp provider keys (FAST2SMS_API_KEY, Twilio, or Meta WhatsApp) in Secrets to deliver booking alerts directly to the buyer’s phone.',
        ];

  return (
    <div className="space-y-6">
      {/* Direct URL Card */}
      <section className="card-surface p-5 md:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-sans text-lg font-bold text-ink">
              {lang === 'mr' ? 'थेट ॲडमिन पॅनेल URL' : 'Direct Admin Panel URL'}
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              {lang === 'mr'
                ? 'सार्वजनिक साइट न उघडता थेट बुकिंग व्यवस्थापित करण्यासाठी ही लिंक बुकमार्क करा.'
                : 'Bookmark this separate link to manage bookings directly without browsing the public site.'}
            </p>
          </div>
          <span className="status-success px-2.5 py-1 rounded-lg text-[11px] font-semibold">
            {adminIdentity.source === 'env'
              ? lang === 'mr'
                ? 'सर्व्हर सीक्रेट लॉक'
                : 'Env Secret Lock'
              : adminIdentity.source === 'firebase'
                ? lang === 'mr'
                  ? 'Google मालक लॉगिन'
                  : 'Google Owner Auth'
                : lang === 'mr'
                  ? 'पासवर्ड संरक्षित'
                  : 'Password Protected'}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            readOnly
            value={directAdminUrl}
            className="input-token flex-1 px-3.5 py-2.5 text-xs md:text-sm font-mono-num min-h-[42px]"
          />
          <button
            type="button"
            onClick={handleCopyUrl}
            className="btn-secondary inline-flex items-center justify-center gap-2 px-4 py-2 text-xs min-h-[42px] whitespace-nowrap"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>{lang === 'mr' ? 'लिंक कॉपी करा' : 'Copy Link'}</span>
          </button>
        </div>
      </section>

      {/* Credentials Rotation */}
      <section className="card-surface p-5 md:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-accent" />
          <h2 className="font-sans text-lg font-bold text-ink">
            {lang === 'mr' ? 'ॲडमिन युजरनेम आणि पासवर्ड' : 'Admin Username & Password'}
          </h2>
        </div>

        {adminIdentity.source === 'env' ? (
          <div className="rounded-xl bg-elevated/70 border border-token px-4 py-3 text-xs text-ink-muted leading-relaxed">
            {lang === 'mr' ? (
              <>
                तुमचा ॲडमिन लॉगिन सध्या सर्व्हर एन्व्हायर्नमेंट सीक्रेट्स (<span className="font-mono-num text-ink">ADMIN_USERNAME</span> आणि{' '}
                <span className="font-mono-num text-ink">ADMIN_PASSWORD</span>) ने लॉक केलेला आहे. ते बदलण्यासाठी तुमच्या डिप्लॉयमेंट Secrets पॅनेलमध्ये ही दोन्ही मूल्ये अपडेट करून रीस्टार्ट करा.
              </>
            ) : (
              <>
                Your Admin login is currently locked via server environment secrets (
                <span className="font-mono-num text-ink">ADMIN_USERNAME</span> and{' '}
                <span className="font-mono-num text-ink">ADMIN_PASSWORD</span>). To change it, update those two values in your deployment Secrets panel and restart.
              </>
            )}
          </div>
        ) : adminIdentity.source === 'firebase' ? (
          <div className="rounded-xl bg-elevated/70 border border-token px-4 py-3 text-xs text-ink-muted leading-relaxed">
            {lang === 'mr'
              ? `तुम्ही तुमच्या लिंक केलेल्या मालक Google खात्याने (${adminIdentity.username}) साइन इन आहात. स्वतंत्र युजरनेम आणि पासवर्ड बदलण्यासाठी साइन आउट करून ॲडमिन युजरनेम व पासवर्ड फॉर्मने पुन्हा साइन इन करा.`
              : `You are signed in via your linked Owner Google account (${adminIdentity.username}). To rotate the standalone username and password, sign out and sign back in using the Admin username and password form.`}
          </div>
        ) : (
          <form onSubmit={handleUpdateCredentials} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-ink">
                  {lang === 'mr' ? 'दिसणारे नाव' : 'Display Name'}
                </label>
                <input
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="input-token w-full px-3.5 py-2.5 text-sm min-h-[42px]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-ink">
                  {lang === 'mr' ? 'ॲडमिन युजरनेम' : 'Admin Username'}
                </label>
                <input
                  required
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  className="input-token w-full px-3.5 py-2.5 text-sm font-mono-num min-h-[42px]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-ink">
                  {lang === 'mr' ? 'सध्याचा पासवर्ड *' : 'Current Password *'}
                </label>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="input-token w-full px-3.5 py-2.5 text-sm min-h-[42px]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-ink">
                  {lang === 'mr' ? 'नवीन पासवर्ड (ऐच्छिक)' : 'New Password (optional)'}
                </label>
                <input
                  type="password"
                  minLength={10}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={lang === 'mr' ? 'किमान १० अक्षरे' : 'Min 10 chars'}
                  className="input-token w-full px-3.5 py-2.5 text-sm min-h-[42px]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-ink">
                  {lang === 'mr' ? 'नवीन पासवर्डची पुष्टी करा' : 'Confirm New Password'}
                </label>
                <input
                  type="password"
                  minLength={10}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={lang === 'mr' ? 'नवीन पासवर्ड पुन्हा टाका' : 'Repeat new password'}
                  className="input-token w-full px-3.5 py-2.5 text-sm min-h-[42px]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-[11px] text-ink-muted flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-accent shrink-0" />
                <span>
                  {lang === 'mr'
                    ? 'माहिती अद्ययावत केल्यावर इतर सर्व सक्रिय ॲडमिन डिव्हाइसेस तात्काळ साइन आउट होतात.'
                    : 'Updating credentials immediately signs out all other active Admin devices.'}
                </span>
              </p>
              <button type="submit" disabled={saving} className="btn-primary px-5 py-2.5 text-xs min-h-[40px]">
                {saving
                  ? lang === 'mr'
                    ? 'अद्ययावत होत आहे…'
                    : 'Updating…'
                  : lang === 'mr'
                    ? 'लॉगिन माहिती अद्ययावत करा'
                    : 'Update Credentials'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* White-Label Client Handoff Guide */}
      <section className="card-surface p-5 md:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Store className="w-4 h-4 text-accent" />
          <h2 className="font-sans text-lg font-bold text-ink">
            {lang === 'mr'
              ? 'ग्राहक हँडऑफ चेकलिस्ट (वेबसाइट विक्रीसाठी)'
              : 'Client Handoff Checklist (Selling This Website)'}
          </h2>
        </div>
        <p className="text-xs text-ink-muted leading-relaxed">
          {lang === 'mr'
            ? `हे पोर्टल कोणत्याही कोड बदलाशिवाय ${displayBrand} किंवा इतर नवीन सलून ग्राहकाला स्वच्छपणे हस्तांतरित करण्यासाठी बनवले आहे:`
            : `This portal is built to be handed over cleanly to ${displayBrand} or any new salon client without editing code:`}
        </p>
        <ul className="space-y-2.5 text-xs text-ink">
          {checklist.map((line) => (
            <li key={line} className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[var(--status-success)] shrink-0 mt-0.5" />
              <span className="leading-relaxed text-ink-muted">{line}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};
