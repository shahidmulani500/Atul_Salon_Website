import React, {useEffect, useState} from 'react';
import {BellRing, MessageSquare, QrCode, Send, Trash2} from 'lucide-react';
import {useApp} from '../../context/AppContext';
import type {AppLanguage} from '../../i18n/translations';
import {formatDateReadable, formatMinutesTo12h, parseTimeHHMM} from '../../lib/time';
import {buildUpiPaymentUri, generateUpiQrDataUrl, isValidUpiId} from '../../lib/upi';
import {cloudApi} from '../../repositories/cloudApiRepo';
import type {
  AdminMobileAlertRecord,
  BlockedTimeItem,
  HolidayItem,
  MobileAlertProviderStatus,
  SalonSettings,
} from '../../types/salon';

interface Props {
  settings: SalonSettings;
  holidays: HolidayItem[];
  blockedTimes: BlockedTimeItem[];
  mobileAlerts: AdminMobileAlertRecord[];
  alertProviders: MobileAlertProviderStatus;
  toast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
  onRefresh: () => void;
}

function alertStatusBadge(
  status: AdminMobileAlertRecord['deliveryStatus'],
  lang: AppLanguage
): {
  label: string;
  className: string;
} {
  switch (status) {
    case 'sent':
      return {label: lang === 'mr' ? 'पाठवले' : 'Sent', className: 'status-success'};
    case 'queued_no_provider':
      return {label: lang === 'mr' ? 'नोंदवले' : 'Logged', className: 'status-warn'};
    case 'failed':
      return {label: lang === 'mr' ? 'अयशस्वी' : 'Failed', className: 'status-danger'};
  }
}

function formatAlertChannel(channel: string, lang: AppLanguage): string {
  switch (channel) {
    case 'fast2sms':
      return 'Fast2SMS';
    case 'twilio_sms':
      return 'Twilio SMS';
    case 'twilio_whatsapp':
      return 'Twilio WhatsApp';
    case 'meta_whatsapp':
      return 'WhatsApp Cloud';
    default:
      return lang === 'mr' ? 'अलर्ट नोंद' : 'Alert Log';
  }
}

function normalizeWhatsAppHref(mobile: string, message: string): string | null {
  const digits = (mobile || '').replace(/\D/g, '');
  const phone10 =
    digits.length === 10
      ? digits
      : digits.length === 12 && digits.startsWith('91')
        ? digits.slice(2)
        : digits.slice(-10);
  if (!/^[6-9]\d{9}$/.test(phone10)) return null;
  return `https://wa.me/91${phone10}?text=${encodeURIComponent(message)}`;
}

export const AdminSettingsTab: React.FC<Props> = ({
  settings,
  holidays,
  blockedTimes,
  mobileAlerts,
  alertProviders,
  toast,
  onRefresh,
}) => {
  const {lang, t} = useApp();
  const [brandName, setBrandName] = useState(settings.brandName);
  const [logoUrl, setLogoUrl] = useState(settings.logoUrl || '/assets/aistudio/barber_8d27f3a7.jpeg');
  const [address, setAddress] = useState(settings.address);
  const [ownerName, setOwnerName] = useState(settings.ownerName);
  const [mobile, setMobile] = useState(settings.mobile);
  const [weekdayOpen, setWeekdayOpen] = useState(settings.weekdayHours.openTime);
  const [weekdayClose, setWeekdayClose] = useState(settings.weekdayHours.closeTime);
  const [weekendOpen, setWeekendOpen] = useState(settings.weekendHours.openTime);
  const [weekendClose, setWeekendClose] = useState(settings.weekendHours.closeTime);
  const [lunchEnabled, setLunchEnabled] = useState(settings.lunchBreak?.enabled ?? true);
  const [lunchStart, setLunchStart] = useState(settings.lunchBreak?.startTime || '14:00');
  const [lunchEnd, setLunchEnd] = useState(settings.lunchBreak?.endTime || '17:00');
  const [lunchLabel, setLunchLabel] = useState(settings.lunchBreak?.label || 'Lunch & Rest Time');
  const [interval, setInterval] = useState(String(settings.slotIntervalMinutes));
  const [noticeHours, setNoticeHours] = useState(String(settings.cancellationNoticeHours));
  const [maxAdvanceDays, setMaxAdvanceDays] = useState(String(settings.maxAdvanceDays ?? 30));
  const [upiId, setUpiId] = useState(settings.upiId);
  const [upiQrPreview, setUpiQrPreview] = useState('');
  const [notifySms, setNotifySms] = useState(settings.notifyAdminSms ?? true);
  const [notifyWhatsapp, setNotifyWhatsapp] = useState(settings.notifyAdminWhatsapp ?? true);
  const [autoAccept, setAutoAccept] = useState(settings.autoAcceptBookings ?? false);

  const [holDate, setHolDate] = useState('');
  const [holReason, setHolReason] = useState('');

  const [blkDate, setBlkDate] = useState('');
  const [blkStart, setBlkStart] = useState('13:00');
  const [blkEnd, setBlkEnd] = useState('14:00');
  const [blkReason, setBlkReason] = useState('');

  const [saving, setSaving] = useState(false);
  const [testingAlert, setTestingAlert] = useState(false);

  useEffect(() => {
    setBrandName(settings.brandName);
    setLogoUrl(settings.logoUrl || '/assets/aistudio/barber_8d27f3a7.jpeg');
    setAddress(settings.address);
    setOwnerName(settings.ownerName);
    setMobile(settings.mobile);
    setWeekdayOpen(settings.weekdayHours.openTime);
    setWeekdayClose(settings.weekdayHours.closeTime);
    setWeekendOpen(settings.weekendHours.openTime);
    setWeekendClose(settings.weekendHours.closeTime);
    setLunchEnabled(settings.lunchBreak?.enabled ?? true);
    setLunchStart(settings.lunchBreak?.startTime || '14:00');
    setLunchEnd(settings.lunchBreak?.endTime || '17:00');
    setLunchLabel(settings.lunchBreak?.label || 'Lunch & Rest Time');
    setInterval(String(settings.slotIntervalMinutes));
    setNoticeHours(String(settings.cancellationNoticeHours));
    setMaxAdvanceDays(String(settings.maxAdvanceDays ?? 30));
    setUpiId(settings.upiId);
    setNotifySms(settings.notifyAdminSms ?? true);
    setNotifyWhatsapp(settings.notifyAdminWhatsapp ?? true);
    setAutoAccept(settings.autoAcceptBookings ?? false);
  }, [settings]);

  useEffect(() => {
    if (!isValidUpiId(upiId)) {
      setUpiQrPreview('');
      return;
    }
    const uri = buildUpiPaymentUri({
      upiId,
      payeeName: settings.brandName,
      amount: 150,
      note: `${(brandName || settings.brandName || 'Salon').trim()} Sample Preview`,
    });
    generateUpiQrDataUrl(uri)
      .then(setUpiQrPreview)
      .catch(() => setUpiQrPreview(''));
  }, [upiId, brandName, settings.brandName]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast(lang === 'mr' ? 'कृपया वैध इमेज फाइल निवडा.' : 'Please select a valid image file.', 'error');
      return;
    }
    if (file.size > 350 * 1024) {
      toast(
        lang === 'mr' ? 'लोगो इमेज ३५० KB पेक्षा लहान असावी.' : 'Logo image must be under 350 KB.',
        'error'
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await cloudApi.admin.updateSettings({
        brandName: brandName.trim() || settings.brandName,
        logoUrl: logoUrl.trim() || '/assets/aistudio/barber_8d27f3a7.jpeg',
        address,
        ownerName,
        mobile: mobile.replace(/\D/g, ''),
        weekdayHours: {openTime: weekdayOpen, closeTime: weekdayClose},
        weekendHours: {openTime: weekendOpen, closeTime: weekendClose},
        lunchBreak: {
          enabled: lunchEnabled,
          startTime: lunchStart,
          endTime: lunchEnd,
          label: lunchLabel.trim() || 'Lunch & Rest Time',
        },
        slotIntervalMinutes: Number(interval),
        cancellationNoticeHours: Number(noticeHours),
        maxAdvanceDays: Number(maxAdvanceDays),
        upiId: upiId.trim(),
        notifyAdminSms: notifySms,
        notifyAdminWhatsapp: notifyWhatsapp,
        autoAcceptBookings: autoAccept,
      });
      toast(
        upiId.trim()
          ? lang === 'mr'
            ? 'सेटिंग्ज जतन झाल्या. डायनॅमिक UPI QR आणि अलर्ट प्राधान्ये अद्ययावत केली.'
            : 'Settings saved. Dynamic UPI QR and alert preferences updated.'
          : lang === 'mr'
            ? 'सेटिंग्ज जतन झाल्या. UPI पेमेंट बंद ठेवले आहे.'
            : 'Settings saved. UPI payments remain switched off.'
      );
      onRefresh();
    } catch (err) {
      toast(
        err instanceof Error
          ? err.message
          : lang === 'mr'
            ? 'सेटिंग्ज जतन करता आल्या नाहीत.'
            : 'Unable to save settings.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSendTestAlert = async () => {
    setTestingAlert(true);
    try {
      const data = await cloudApi.admin.sendTestAlert();
      const first = data.results[0];
      if (first?.deliveryStatus === 'sent') {
        toast(
          lang === 'mr'
            ? `${formatAlertChannel(first.channel, lang)} द्वारे +91 ${settings.mobile} वर आणि मोबाईल पॉप-अपवर चाचणी अलर्ट पाठवला.`
            : `Test pop-up triggered and sent to +91 ${settings.mobile} via ${formatAlertChannel(first.channel, lang)}.`
        );
      } else if (first?.deliveryStatus === 'queued_no_provider') {
        toast(
          lang === 'mr'
            ? `चाचणी पॉप-अप सुरू झाला व अलर्ट +91 ${settings.mobile} साठी नोंदवला गेला. थेट SMS/WhatsApp साठी Secrets मध्ये की जोडा.`
            : `Live pop-up triggered and alert logged for +91 ${settings.mobile}. Add SMS or WhatsApp provider keys in Secrets for carrier delivery.`,
          'info'
        );
      } else {
        toast(
          first?.errorDetail ||
            (lang === 'mr' ? 'चाचणी अलर्ट पाठवता आला नाही.' : 'Test alert could not be sent.'),
          'error'
        );
      }
      onRefresh();
    } catch (err) {
      toast(
        err instanceof Error
          ? err.message
          : lang === 'mr'
            ? 'चाचणी अलर्ट पाठवता आला नाही.'
            : 'Could not send test alert.',
        'error'
      );
    } finally {
      setTestingAlert(false);
    }
  };

  const handleAddHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await cloudApi.admin.addHoliday(holDate, holReason);
      setHolDate('');
      setHolReason('');
      toast(lang === 'mr' ? 'सुट्टी जोडली.' : 'Holiday added.');
      onRefresh();
    } catch (err) {
      toast(
        err instanceof Error
          ? err.message
          : lang === 'mr'
            ? 'सुट्टी जोडता आली नाही.'
            : 'Could not add holiday.',
        'error'
      );
    }
  };

  const handleAddBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await cloudApi.admin.addBlockedTime({
        date: blkDate,
        startMinutes: parseTimeHHMM(blkStart),
        endMinutes: parseTimeHHMM(blkEnd),
        reason: blkReason,
      });
      setBlkDate('');
      setBlkReason('');
      toast(lang === 'mr' ? 'बंद वेळ स्लॉट जोडला.' : 'Blocked time window added.');
      onRefresh();
    } catch (err) {
      toast(
        err instanceof Error
          ? err.message
          : lang === 'mr'
            ? 'वेळ बंद करता आली नाही.'
            : 'Could not block time.',
        'error'
      );
    }
  };

  const anyLiveProvider =
    alertProviders.fast2smsConfigured ||
    alertProviders.twilioSmsConfigured ||
    alertProviders.twilioWhatsappConfigured ||
    alertProviders.metaWhatsappConfigured;

  const providerList = [
    {label: 'Fast2SMS (SMS)', ready: alertProviders.fast2smsConfigured},
    {label: 'Meta WhatsApp Cloud', ready: alertProviders.metaWhatsappConfigured},
    {label: 'Meta Webhook (HMAC)', ready: Boolean(alertProviders.whatsappWebhookReady)},
    {label: 'Twilio SMS / WA', ready: alertProviders.twilioSmsConfigured || alertProviders.twilioWhatsappConfigured},
  ];

  return (
    <div className="space-y-6">
      <form onSubmit={handleSaveSettings} className="card-surface p-5 md:p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-sans text-lg font-bold text-ink">
              {lang === 'mr' ? 'सलून तपशील, वेळा आणि नियम' : 'Salon Details, Hours & Rules'}
            </h2>
            <p className="text-xs text-ink-muted">
              {lang === 'mr'
                ? 'बदल तात्काळ सार्वजनिक वेबसाइट आणि बुकिंग बोर्डवर अपडेट होतात.'
                : 'Changes update the public site and booking board immediately.'}
            </p>
          </div>
          <span
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
              isValidUpiId(settings.upiId) ? 'status-success' : 'bg-elevated text-ink-muted'
            }`}
          >
            {isValidUpiId(settings.upiId)
              ? lang === 'mr'
                ? 'UPI सुरू'
                : 'UPI Active'
              : lang === 'mr'
                ? 'UPI बंद'
                : 'UPI Switched Off'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink block">
              {lang === 'mr' ? 'सलून ब्रँड नाव (व्हाईट-लेबल)' : 'Salon Brand Name (white-label)'}
            </label>
            <input
              required
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              className="input-token w-full px-3.5 py-2.5 text-sm min-h-[42px]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink block">
              {lang === 'mr' ? 'सलून लोगो URL किंवा अपलोड' : 'Salon Logo URL or Upload'}
            </label>
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-lg bg-white border border-token p-0.5 shrink-0 overflow-hidden flex items-center justify-center">
                <img
                  src={logoUrl || '/assets/aistudio/barber_8d27f3a7.jpeg'}
                  alt="Salon logo preview"
                  className="w-full h-full object-contain"
                />
              </div>
              <input
                type="text"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder="https://... or /assets/..."
                className="input-token flex-1 px-3 py-2 text-xs min-h-[42px]"
              />
              <label className="btn-secondary px-3 py-2 text-xs min-h-[42px] inline-flex items-center cursor-pointer whitespace-nowrap">
                <span>{lang === 'mr' ? 'अपलोड' : 'Upload'}</span>
                <input type="file" accept="image/*" onChange={handleLogoUpload} className="sr-only" />
              </label>
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink block">
              {lang === 'mr' ? 'मालकाचे नाव' : 'Owner name'}
            </label>
            <input
              required
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              className="input-token w-full px-3.5 py-2.5 text-sm min-h-[42px]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink block">
              {lang === 'mr' ? 'संपर्क, अलर्ट आणि WhatsApp मोबाईल' : 'Contact, Alert & WhatsApp mobile'}
            </label>
            <input
              required
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              className="input-token w-full px-3.5 py-2.5 text-sm font-mono-num min-h-[42px]"
            />
          </div>
          <div className="md:col-span-2 space-y-1.5">
            <label className="text-xs font-semibold text-ink block">
              {lang === 'mr' ? 'सलूनचा पत्ता' : 'Editable salon address'}
            </label>
            <input
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="input-token w-full px-3.5 py-2.5 text-sm min-h-[42px]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink block">
              {lang === 'mr' ? 'सोम – शुक्र सुरू / बंद (IST)' : 'Mon – Fri Open / Close (IST)'}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="time"
                value={weekdayOpen}
                onChange={(e) => setWeekdayOpen(e.target.value)}
                className="input-token px-3 py-2 text-sm font-mono-num min-h-[42px]"
              />
              <input
                type="time"
                value={weekdayClose}
                onChange={(e) => setWeekdayClose(e.target.value)}
                className="input-token px-3 py-2 text-sm font-mono-num min-h-[42px]"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink block">
              {lang === 'mr' ? 'शनि – रवि सुरू / बंद (IST)' : 'Sat – Sun Open / Close (IST)'}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="time"
                value={weekendOpen}
                onChange={(e) => setWeekendOpen(e.target.value)}
                className="input-token px-3 py-2 text-sm font-mono-num min-h-[42px]"
              />
              <input
                type="time"
                value={weekendClose}
                onChange={(e) => setWeekendClose(e.target.value)}
                className="input-token px-3 py-2 text-sm font-mono-num min-h-[42px]"
              />
            </div>
          </div>

          <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink block">
                {lang === 'mr' ? 'स्लॉट अंतराल' : 'Slot interval'}
              </label>
              <select
                value={interval}
                onChange={(e) => setInterval(e.target.value)}
                className="input-token w-full px-3 py-2.5 text-sm min-h-[42px]"
              >
                <option value="10">{lang === 'mr' ? 'दर १० मिनिटांनी' : 'Every 10 minutes'}</option>
                <option value="15">{lang === 'mr' ? 'दर १५ मिनिटांनी' : 'Every 15 minutes'}</option>
                <option value="20">{lang === 'mr' ? 'दर २० मिनिटांनी' : 'Every 20 minutes'}</option>
                <option value="30">{lang === 'mr' ? 'दर ३० मिनिटांनी' : 'Every 30 minutes'}</option>
                <option value="45">{lang === 'mr' ? 'दर ४५ मिनिटांनी' : 'Every 45 minutes'}</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink block">
                {lang === 'mr' ? 'रद्द करण्याची पूर्वसूचना (तास)' : 'Cancellation notice (hours)'}
              </label>
              <input
                type="number"
                min={0}
                max={72}
                value={noticeHours}
                onChange={(e) => setNoticeHours(e.target.value)}
                className="input-token w-full px-3 py-2.5 text-sm font-mono-num min-h-[42px]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink block">
                {lang === 'mr' ? 'अगाऊ बुकिंग मर्यादा (दिवस)' : 'Max advance booking (days)'}
              </label>
              <input
                type="number"
                min={1}
                max={365}
                value={maxAdvanceDays}
                onChange={(e) => setMaxAdvanceDays(e.target.value)}
                className="input-token w-full px-3 py-2.5 text-sm font-mono-num min-h-[42px]"
              />
            </div>
          </div>

          {/* Daily Lunch & Rest Time Window */}
          <div className="md:col-span-2 rounded-xl border border-dashed border-token bg-elevated/50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-ink">
                  {lang === 'mr' ? 'दैनिक जेवण आणि विश्रांतीची वेळ' : 'Daily Lunch & Rest Break'}
                </div>
                <p className="text-[11px] text-ink-muted">
                  {lang === 'mr'
                    ? 'या वेळेतील स्लॉट्स ऑनलाइन बुकिंग आणि वॉक-इनमधून काढून टाकले जातात.'
                    : 'Slots inside this window are removed from online booking and walk-ins.'}
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={lunchEnabled}
                  onChange={(e) => setLunchEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[var(--accent)]"
                />
                <span>{lang === 'mr' ? 'सुरू' : 'Enabled'}</span>
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-ink-muted block">
                  {lang === 'mr' ? 'लेबल' : 'Label'}
                </label>
                <input
                  type="text"
                  value={lunchLabel}
                  onChange={(e) => setLunchLabel(e.target.value)}
                  disabled={!lunchEnabled}
                  placeholder="Lunch & Rest Time"
                  className="input-token w-full px-3 py-2 text-xs min-h-[40px] disabled:opacity-60"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-ink-muted block">
                  {lang === 'mr' ? 'विश्रांती सुरू (IST)' : 'Break Start (IST)'}
                </label>
                <input
                  type="time"
                  value={lunchStart}
                  onChange={(e) => setLunchStart(e.target.value)}
                  disabled={!lunchEnabled}
                  className="input-token w-full px-3 py-2 text-xs font-mono-num min-h-[40px] disabled:opacity-60"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-ink-muted block">
                  {lang === 'mr' ? 'विश्रांती समाप्त (IST)' : 'Break End (IST)'}
                </label>
                <input
                  type="time"
                  value={lunchEnd}
                  onChange={(e) => setLunchEnd(e.target.value)}
                  disabled={!lunchEnabled}
                  className="input-token w-full px-3 py-2 text-xs font-mono-num min-h-[40px] disabled:opacity-60"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Dynamic UPI Setup */}
        <div className="pt-4 border-t border-token grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          <div className="md:col-span-8 space-y-2">
            <label htmlFor="upi-id-input" className="text-sm font-bold text-ink flex items-center gap-1.5">
              <QrCode className="w-4 h-4 text-accent" />
              <span>{lang === 'mr' ? 'सलून UPI ID (डायनॅमिक QR)' : 'Salon UPI ID (Dynamic QR)'}</span>
            </label>
            <input
              id="upi-id-input"
              type="text"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder={
                lang === 'mr'
                  ? 'UPI बंद ठेवण्यासाठी रिकामे सोडा (उदा. salon@okaxis)'
                  : 'Leave blank to keep UPI off (e.g. salon@okaxis)'
              }
              className="input-token w-full px-3.5 py-2.5 text-sm font-mono-num min-h-[44px]"
            />
            <p className="text-xs text-ink-muted leading-relaxed">
              {lang === 'mr'
                ? 'येथे वैध UPI ID जतन करेपर्यंत ग्राहकांसाठी UPI पूर्णपणे बंद राहतो. जतन केल्यानंतर चेकआउटवर अचूक रकमेसह स्कॅनेबल QR कोड आणि मोबाईल पेमेंट बटण आपोआप तयार होते.'
                : 'UPI stays completely disabled for customers until you save a valid UPI ID here. Once saved, checkout dynamically generates a scannable QR code with the exact booking amount and a mobile “Pay with UPI app” button.'}
            </p>
          </div>
          <div className="md:col-span-4 flex justify-center md:justify-end">
            {upiQrPreview ? (
              <div className="bg-white border border-token rounded-xl p-2.5 text-center">
                <img src={upiQrPreview} alt="Dynamic UPI QR Preview" className="w-28 h-28 mx-auto" />
                <span className="block text-[10px] font-mono-num text-[#181615] mt-1">
                  {lang === 'mr' ? 'नमुना ₹१५० QR' : 'Sample ₹150 QR'}
                </span>
              </div>
            ) : (
              <div className="w-32 h-32 rounded-xl border border-dashed border-token bg-elevated flex items-center justify-center p-3 text-center text-[11px] text-ink-muted">
                {lang === 'mr' ? 'थेट QR पाहण्यासाठी UPI ID टाका' : 'Enter UPI ID to preview live QR'}
              </div>
            )}
          </div>
        </div>

        {/* Admin Mobile Alert Preferences (saved with Settings) */}
        <div className="pt-4 border-t border-token space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-ink flex items-center gap-1.5">
              <BellRing className="w-4 h-4 text-accent" />
              <span>{lang === 'mr' ? 'मालकाच्या मोबाईलवर झटपट बुकिंग अलर्ट' : 'Instant Booking Alerts to Owner Mobile'}</span>
            </h3>
            <span
              className={`px-2.5 py-0.5 rounded-lg text-[11px] font-semibold ${
                anyLiveProvider ? 'status-success' : 'status-warn'
              }`}
            >
              {anyLiveProvider
                ? lang === 'mr'
                  ? 'प्रदाता सज्ज'
                  : 'Provider Ready'
                : lang === 'mr'
                  ? 'फक्त नोंद मोड'
                  : 'Log-Only Mode'}
            </span>
          </div>
          <p className="text-xs text-ink-muted leading-relaxed">
            {lang === 'mr' ? (
              <>
                प्रत्येक नवीन बुकिंग विनंतीनंतर <span className="font-mono-num font-semibold text-ink">+91 {mobile || settings.mobile}</span> वर झटपट पॉप-अप संदेश कार्ड (१-टॅप स्वीकारा बटणासह) आणि मोबाईल अलर्ट पाठवला जातो.
              </>
            ) : (
              <>
                Every new booking request pushes a live Pop-Up Message card (with 1-tap Accept) and triggers mobile alerts wired to{' '}
                <span className="font-mono-num font-semibold text-ink">+91 {mobile || settings.mobile}</span>.
              </>
            )}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-center justify-between gap-3 rounded-xl border border-token bg-elevated/60 px-4 py-3 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-ink">
                  {lang === 'mr' ? 'SMS अलर्ट (१-टॅप स्वीकृती लिंकसह)' : 'SMS alerts (with 1-tap quick link)'}
                </div>
                <div className="text-[11px] text-ink-muted">
                  {lang === 'mr' ? 'Fast2SMS किंवा Twilio SMS द्वारे' : 'Via Fast2SMS or Twilio SMS'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={notifySms}
                onChange={(e) => setNotifySms(e.target.checked)}
                className="w-4 h-4 accent-[var(--accent)] shrink-0"
              />
            </label>
            <label className="flex items-center justify-between gap-3 rounded-xl border border-token bg-elevated/60 px-4 py-3 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-ink">
                  {lang === 'mr' ? 'WhatsApp अलर्ट (१-टॅप स्वीकृती लिंकसह)' : 'WhatsApp alerts (with 1-tap quick link)'}
                </div>
                <div className="text-[11px] text-ink-muted">
                  {lang === 'mr' ? 'Meta Cloud किंवा Twilio WhatsApp द्वारे' : 'Via Meta Cloud or Twilio WhatsApp'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={notifyWhatsapp}
                onChange={(e) => setNotifyWhatsapp(e.target.checked)}
                className="w-4 h-4 accent-[var(--accent)] shrink-0"
              />
            </label>
          </div>
          <label className="flex items-center justify-between gap-3 rounded-xl border border-token bg-elevated/60 px-4 py-3 cursor-pointer">
            <div>
              <div className="text-xs font-semibold text-ink">
                {lang === 'mr'
                  ? 'नवीन बुकिंग स्वयं-स्वीकृत करा (Auto-Accept)'
                  : 'Auto-accept new bookings immediately'}
              </div>
              <div className="text-[11px] text-ink-muted">
                {lang === 'mr'
                  ? 'बंद ठेवल्यास प्रत्येक नवीन बुकिंग “Pending” राहते आणि तुम्ही पॉप-अप संदेशातून १-टॅपमध्ये स्वीकारू किंवा नाकारू शकता.'
                  : 'Keep OFF to review requests in the live mobile Pop-Up Message system and accept with one tap.'}
              </div>
            </div>
            <input
              type="checkbox"
              checked={autoAccept}
              onChange={(e) => setAutoAccept(e.target.checked)}
              className="w-4 h-4 accent-[var(--accent)] shrink-0"
            />
          </label>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary px-6 py-2.5 text-sm min-h-[44px]">
            {saving
              ? lang === 'mr'
                ? 'जतन होत आहे…'
                : 'Saving…'
              : lang === 'mr'
                ? 'सलून सेटिंग्ज जतन करा'
                : 'Save Salon Settings'}
          </button>
        </div>
      </form>

      {/* Mobile Alert Delivery Status & Log */}
      <section className="card-surface p-5 md:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-sans text-base font-bold text-ink">
              {lang === 'mr' ? 'मोबाईल बुकिंग अलर्ट लॉग' : 'Mobile Booking Alerts Log'}
            </h3>
            <p className="text-xs text-ink-muted mt-0.5">
              {lang === 'mr' ? (
                <>
                  मालकाच्या <span className="font-mono-num">{settings.mobile}</span> नंबरवर पाठवलेल्या अलर्ट्सची सर्व्हर-साइड स्थिती.
                </>
              ) : (
                <>
                  Server-side delivery status for alerts sent to owner mobile <span className="font-mono-num">{settings.mobile}</span>.
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            disabled={testingAlert}
            onClick={handleSendTestAlert}
            className="btn-secondary inline-flex items-center justify-center gap-2 px-4 py-2 text-xs min-h-[40px] whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5 text-accent" />
            <span>
              {testingAlert
                ? lang === 'mr'
                  ? 'पाठवत आहे…'
                  : 'Sending…'
                : lang === 'mr'
                  ? 'चाचणी पॉप-अप आणि अलर्ट पाठवा'
                  : 'Test Pop-Up & Mobile Alert'}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {providerList.map((p) => (
            <div key={p.label} className="rounded-xl border border-token bg-elevated/40 px-3 py-2.5">
              <div className="text-[11px] font-semibold text-ink truncate">{p.label}</div>
              <div className={`text-[11px] font-medium mt-0.5 ${p.ready ? 'text-[var(--status-success)]' : 'text-ink-muted'}`}>
                {p.ready
                  ? lang === 'mr'
                    ? 'कॉन्फिगर केले'
                    : 'Configured'
                  : lang === 'mr'
                    ? 'सेट नाही'
                    : 'Not set'}
              </div>
            </div>
          ))}
        </div>

        {!anyLiveProvider && (
          <p className="text-xs text-ink-muted bg-elevated/60 border border-token rounded-xl px-4 py-3 leading-relaxed">
            {lang === 'mr' ? (
              <>
                अद्याप कोणतीही SMS किंवा WhatsApp गेटवे की जोडलेली नाही, त्यामुळे प्रत्येक नवीन बुकिंग अलर्ट खाली जतन केला जातो आणि Admin सूचनांमध्ये दिसतो. थेट फोनवर पाठवण्यासाठी Secrets मध्ये{' '}
                <span className="font-mono-num text-ink">FAST2SMS_API_KEY</span>, Twilio किंवा Meta WhatsApp की जोडा.
              </>
            ) : (
              <>
                No SMS or WhatsApp gateway key is added yet, so every new booking alert is saved below and shown in Admin Notifications. Add{' '}
                <span className="font-mono-num text-ink">FAST2SMS_API_KEY</span>, Twilio, or Meta WhatsApp keys in your app Secrets to enable automatic delivery straight to your phone.
              </>
            )}
          </p>
        )}

        <div className="border border-token rounded-xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-token bg-elevated text-ink-muted">
              <tr>
                <th className="py-2.5 px-3 font-semibold">{lang === 'mr' ? 'संदर्भ' : 'Ref'}</th>
                <th className="py-2.5 px-3 font-semibold">{lang === 'mr' ? 'माध्यम' : 'Channel'}</th>
                <th className="py-2.5 px-3 font-semibold">{lang === 'mr' ? 'स्थिती' : 'Status'}</th>
                <th className="py-2.5 px-3 font-semibold">{lang === 'mr' ? 'संदेश' : 'Message'}</th>
                <th className="py-2.5 px-3 font-semibold">{lang === 'mr' ? 'पाठवले (IST)' : 'Sent (IST)'}</th>
                <th className="py-2.5 px-3 font-semibold text-right">{lang === 'mr' ? 'जलद कृती' : 'Quick Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {mobileAlerts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-ink-muted">
                    {lang === 'mr'
                      ? 'अद्याप कोणताही मोबाईल बुकिंग अलर्ट नोंदवलेला नाही. तपासण्यासाठी “चाचणी अलर्ट पाठवा” दाबा किंवा बुकिंग करा.'
                      : 'No mobile booking alerts recorded yet. Click “Send Test Alert” or submit a booking to verify.'}
                  </td>
                </tr>
              ) : (
                mobileAlerts.map((alert) => {
                  const badge = alertStatusBadge(alert.deliveryStatus, lang);
                  const waHref = normalizeWhatsAppHref(alert.recipientMobile, alert.messageBody);
                  return (
                    <tr key={alert.id} className="hover:bg-elevated/40 align-top">
                      <td className="py-2.5 px-3 font-mono-num font-semibold text-ink whitespace-nowrap">
                        {alert.bookingReference}
                      </td>
                      <td className="py-2.5 px-3 text-ink-muted whitespace-nowrap">
                        {formatAlertChannel(alert.channel, lang)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold ${badge.className}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-ink max-w-xs">
                        <div className="line-clamp-2 leading-relaxed">{alert.messageBody}</div>
                        {alert.errorDetail && (
                          <div className="text-[11px] text-ink-muted mt-0.5">{alert.errorDetail}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono-num text-ink-muted whitespace-nowrap">
                        {new Date(alert.createdAt).toLocaleString(lang === 'mr' ? 'mr-IN' : 'en-IN', {
                          timeZone: 'Asia/Kolkata',
                          day: '2-digit',
                          month: 'short',
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        {waHref ? (
                          <a
                            href={waHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-accent hover:underline"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>WhatsApp</span>
                          </a>
                        ) : (
                          <span className="text-ink-muted">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Holidays & Blocked Time */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-surface p-5 md:p-6 space-y-4">
          <h3 className="font-sans text-base font-bold text-ink">
            {lang === 'mr' ? 'सुट्ट्या (पूर्ण दिवस बंद)' : 'Holidays (Full-Day Closure)'}
          </h3>
          <form onSubmit={handleAddHoliday} className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <input
                required
                type="date"
                value={holDate}
                onChange={(e) => setHolDate(e.target.value)}
                className="input-token px-3 py-2 text-xs font-mono-num min-h-[40px]"
              />
              <input
                required
                value={holReason}
                onChange={(e) => setHolReason(e.target.value)}
                placeholder={lang === 'mr' ? 'कारण (उदा. दिवाळी)' : 'Reason (e.g. Diwali)'}
                className="input-token px-3 py-2 text-xs min-h-[40px]"
              />
            </div>
            <button type="submit" className="btn-secondary w-full py-2 text-xs min-h-[38px]">
              {lang === 'mr' ? 'सुट्टी जोडा' : 'Add Holiday'}
            </button>
          </form>
          {holidays.length === 0 ? (
            <p className="text-xs text-ink-muted">
              {lang === 'mr' ? 'कोणतीही सुट्टी नोंदवलेली नाही.' : 'No holidays scheduled.'}
            </p>
          ) : (
            <ul className="divide-y divide-[var(--border)] text-xs">
              {holidays.map((h) => (
                <li key={h.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-mono-num font-semibold text-ink">{formatDateReadable(h.date, lang)}</span>
                    <span className="text-ink-muted ml-2">{h.reason}</span>
                  </div>
                  <button
                    type="button"
                    aria-label={t.common.delete}
                    onClick={async () => {
                      try {
                        await cloudApi.admin.removeHoliday(h.id);
                        toast(lang === 'mr' ? 'सुट्टी काढली.' : 'Holiday removed.');
                        onRefresh();
                      } catch (err) {
                        toast(
                          err instanceof Error
                            ? err.message
                            : lang === 'mr'
                              ? 'सुट्टी काढता आली नाही.'
                              : 'Could not remove holiday.',
                          'error'
                        );
                      }
                    }}
                    className="text-[var(--status-danger)] p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card-surface p-5 md:p-6 space-y-4">
          <h3 className="font-sans text-base font-bold text-ink">
            {lang === 'mr' ? 'बंद केलेल्या वेळा' : 'Blocked Time Windows'}
          </h3>
          <form onSubmit={handleAddBlock} className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <input
                required
                type="date"
                value={blkDate}
                onChange={(e) => setBlkDate(e.target.value)}
                className="input-token px-2.5 py-2 text-xs font-mono-num min-h-[40px]"
              />
              <input
                required
                type="time"
                value={blkStart}
                onChange={(e) => setBlkStart(e.target.value)}
                className="input-token px-2.5 py-2 text-xs font-mono-num min-h-[40px]"
              />
              <input
                required
                type="time"
                value={blkEnd}
                onChange={(e) => setBlkEnd(e.target.value)}
                className="input-token px-2.5 py-2 text-xs font-mono-num min-h-[40px]"
              />
            </div>
            <input
              required
              value={blkReason}
              onChange={(e) => setBlkReason(e.target.value)}
              placeholder={lang === 'mr' ? 'कारण (उदा. वैयक्तिक काम)' : 'Reason (e.g. Lunch break, Errand)'}
              className="input-token w-full px-3 py-2 text-xs min-h-[40px]"
            />
            <button type="submit" className="btn-secondary w-full py-2 text-xs min-h-[38px]">
              {lang === 'mr' ? 'वेळ बंद करा' : 'Block Time'}
            </button>
          </form>
          {blockedTimes.length === 0 ? (
            <p className="text-xs text-ink-muted">
              {lang === 'mr' ? 'कोणतीही बंद वेळ नोंदवलेली नाही.' : 'No blocked windows scheduled.'}
            </p>
          ) : (
            <ul className="divide-y divide-[var(--border)] text-xs">
              {blockedTimes.map((bl) => (
                <li key={bl.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-mono-num font-semibold text-ink">{formatDateReadable(bl.date, lang)}</span>
                    <span className="font-mono-num text-ink-muted ml-2">
                      {formatMinutesTo12h(bl.startMinutes)}–{formatMinutesTo12h(bl.endMinutes)}
                    </span>
                    <span className="text-ink-muted ml-2">{bl.reason}</span>
                  </div>
                  <button
                    type="button"
                    aria-label={t.common.delete}
                    onClick={async () => {
                      try {
                        await cloudApi.admin.removeBlockedTime(bl.id);
                        toast(lang === 'mr' ? 'बंद केलेली वेळ काढली.' : 'Blocked window removed.');
                        onRefresh();
                      } catch (err) {
                        toast(
                          err instanceof Error
                            ? err.message
                            : lang === 'mr'
                              ? 'बंद केलेली वेळ काढता आली नाही.'
                              : 'Could not remove blocked time.',
                          'error'
                        );
                      }
                    }}
                    className="text-[var(--status-danger)] p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
