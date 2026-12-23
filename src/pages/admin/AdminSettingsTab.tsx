import React, {useEffect, useState} from 'react';
import {BellRing, MessageSquare, QrCode, Send, Trash2} from 'lucide-react';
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

function alertStatusBadge(status: AdminMobileAlertRecord['deliveryStatus']): {
  label: string;
  className: string;
} {
  switch (status) {
    case 'sent':
      return {label: 'Sent', className: 'status-success'};
    case 'queued_no_provider':
      return {label: 'Logged', className: 'status-warn'};
    case 'failed':
      return {label: 'Failed', className: 'status-danger'};
  }
}

function formatAlertChannel(channel: string): string {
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
      return 'Alert Log';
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
  const [brandName, setBrandName] = useState(settings.brandName);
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
  const [upiId, setUpiId] = useState(settings.upiId);
  const [upiQrPreview, setUpiQrPreview] = useState('');
  const [notifySms, setNotifySms] = useState(settings.notifyAdminSms ?? true);
  const [notifyWhatsapp, setNotifyWhatsapp] = useState(settings.notifyAdminWhatsapp ?? true);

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
    setUpiId(settings.upiId);
    setNotifySms(settings.notifyAdminSms ?? true);
    setNotifyWhatsapp(settings.notifyAdminWhatsapp ?? true);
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
      note: 'Atul Salon Sample Preview',
    });
    generateUpiQrDataUrl(uri)
      .then(setUpiQrPreview)
      .catch(() => setUpiQrPreview(''));
  }, [upiId, settings.brandName]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await cloudApi.admin.updateSettings({
        brandName: brandName.trim() || settings.brandName,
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
        upiId: upiId.trim(),
        notifyAdminSms: notifySms,
        notifyAdminWhatsapp: notifyWhatsapp,
      });
      toast(
        upiId.trim()
          ? 'Settings saved. Dynamic UPI QR and alert preferences updated.'
          : 'Settings saved. UPI payments remain switched off.'
      );
      onRefresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to save settings.', 'error');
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
        toast(`Test alert sent to ${settings.mobile} via ${formatAlertChannel(first.channel)}.`);
      } else if (first?.deliveryStatus === 'queued_no_provider') {
        toast(
          'Test alert logged. Add SMS or WhatsApp provider keys in Secrets to send directly to your phone.',
          'info'
        );
      } else {
        toast(first?.errorDetail || 'Test alert could not be sent.', 'error');
      }
      onRefresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not send test alert.', 'error');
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
      toast('Holiday added.');
      onRefresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not add holiday.', 'error');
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
      toast('Blocked time window added.');
      onRefresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not block time.', 'error');
    }
  };

  const anyLiveProvider =
    alertProviders.fast2smsConfigured ||
    alertProviders.twilioSmsConfigured ||
    alertProviders.twilioWhatsappConfigured ||
    alertProviders.metaWhatsappConfigured;

  const providerList = [
    {label: 'Fast2SMS (SMS)', ready: alertProviders.fast2smsConfigured},
    {label: 'Twilio SMS', ready: alertProviders.twilioSmsConfigured},
    {label: 'Twilio WhatsApp', ready: alertProviders.twilioWhatsappConfigured},
    {label: 'Meta WhatsApp Cloud', ready: alertProviders.metaWhatsappConfigured},
  ];

  return (
    <div className="space-y-6">
      <form onSubmit={handleSaveSettings} className="card-surface p-5 md:p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-sans text-lg font-bold text-ink">Salon Details, Hours & Rules</h2>
            <p className="text-xs text-ink-muted">Changes update the public site and booking board immediately.</p>
          </div>
          <span
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
              isValidUpiId(settings.upiId) ? 'status-success' : 'bg-elevated text-ink-muted'
            }`}
          >
            {isValidUpiId(settings.upiId) ? 'UPI Active' : 'UPI Switched Off'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2 space-y-1.5">
            <label className="text-xs font-semibold text-ink block">Salon Brand Name (white-label)</label>
            <input required value={brandName} onChange={(e) => setBrandName(e.target.value)} className="input-token w-full px-3.5 py-2.5 text-sm min-h-[42px]" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink block">Owner name</label>
            <input required value={ownerName} onChange={(e) => setOwnerName(e.target.value)} className="input-token w-full px-3.5 py-2.5 text-sm min-h-[42px]" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink block">Contact, Alert & WhatsApp mobile</label>
            <input required value={mobile} onChange={(e) => setMobile(e.target.value)} className="input-token w-full px-3.5 py-2.5 text-sm font-mono-num min-h-[42px]" />
          </div>
          <div className="md:col-span-2 space-y-1.5">
            <label className="text-xs font-semibold text-ink block">Editable salon address</label>
            <input required value={address} onChange={(e) => setAddress(e.target.value)} className="input-token w-full px-3.5 py-2.5 text-sm min-h-[42px]" />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink block">Mon – Fri Open / Close (IST)</label>
            <div className="grid grid-cols-2 gap-2">
              <input type="time" value={weekdayOpen} onChange={(e) => setWeekdayOpen(e.target.value)} className="input-token px-3 py-2 text-sm font-mono-num min-h-[42px]" />
              <input type="time" value={weekdayClose} onChange={(e) => setWeekdayClose(e.target.value)} className="input-token px-3 py-2 text-sm font-mono-num min-h-[42px]" />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink block">Sat – Sun Open / Close (IST)</label>
            <div className="grid grid-cols-2 gap-2">
              <input type="time" value={weekendOpen} onChange={(e) => setWeekendOpen(e.target.value)} className="input-token px-3 py-2 text-sm font-mono-num min-h-[42px]" />
              <input type="time" value={weekendClose} onChange={(e) => setWeekendClose(e.target.value)} className="input-token px-3 py-2 text-sm font-mono-num min-h-[42px]" />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink block">Slot interval</label>
            <select value={interval} onChange={(e) => setInterval(e.target.value)} className="input-token w-full px-3 py-2.5 text-sm min-h-[42px]">
              <option value="10">Every 10 minutes</option>
              <option value="15">Every 15 minutes</option>
              <option value="20">Every 20 minutes</option>
              <option value="30">Every 30 minutes</option>
              <option value="45">Every 45 minutes</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink block">Cancellation notice (hours)</label>
            <input type="number" min={0} max={48} value={noticeHours} onChange={(e) => setNoticeHours(e.target.value)} className="input-token w-full px-3 py-2.5 text-sm font-mono-num min-h-[42px]" />
          </div>

          {/* Daily Lunch & Rest Time Window */}
          <div className="md:col-span-2 rounded-xl border border-dashed border-token bg-elevated/50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-ink">Daily Lunch & Rest Break</div>
                <p className="text-[11px] text-ink-muted">
                  Slots inside this window are removed from online booking and walk-ins.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={lunchEnabled}
                  onChange={(e) => setLunchEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[var(--accent)]"
                />
                <span>Enabled</span>
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-ink-muted block">Label</label>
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
                <label className="text-[11px] font-medium text-ink-muted block">Break Start (IST)</label>
                <input
                  type="time"
                  value={lunchStart}
                  onChange={(e) => setLunchStart(e.target.value)}
                  disabled={!lunchEnabled}
                  className="input-token w-full px-3 py-2 text-xs font-mono-num min-h-[40px] disabled:opacity-60"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-ink-muted block">Break End (IST)</label>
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
              <span>Salon UPI ID (Dynamic QR)</span>
            </label>
            <input
              id="upi-id-input"
              type="text"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="Leave blank to keep UPI off (e.g. atultathe@okaxis)"
              className="input-token w-full px-3.5 py-2.5 text-sm font-mono-num min-h-[44px]"
            />
            <p className="text-xs text-ink-muted leading-relaxed">
              UPI stays completely disabled for customers until you save a valid UPI ID here. Once saved,
              checkout dynamically generates a scannable QR code with the exact booking amount and a mobile
              “Pay with UPI app” button.
            </p>
          </div>
          <div className="md:col-span-4 flex justify-center md:justify-end">
            {upiQrPreview ? (
              <div className="bg-white border border-token rounded-xl p-2.5 text-center">
                <img src={upiQrPreview} alt="Dynamic UPI QR Preview" className="w-28 h-28 mx-auto" />
                <span className="block text-[10px] font-mono-num text-[#181615] mt-1">
                  Sample ₹150 QR
                </span>
              </div>
            ) : (
              <div className="w-32 h-32 rounded-xl border border-dashed border-token bg-elevated flex items-center justify-center p-3 text-center text-[11px] text-ink-muted">
                Enter UPI ID to preview live QR
              </div>
            )}
          </div>
        </div>

        {/* Admin Mobile Alert Preferences (saved with Settings) */}
        <div className="pt-4 border-t border-token space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-ink flex items-center gap-1.5">
              <BellRing className="w-4 h-4 text-accent" />
              <span>Instant Booking Alerts to Owner Mobile</span>
            </h3>
            <span
              className={`px-2.5 py-0.5 rounded-lg text-[11px] font-semibold ${
                anyLiveProvider ? 'status-success' : 'status-warn'
              }`}
            >
              {anyLiveProvider ? 'Provider Ready' : 'Log-Only Mode'}
            </span>
          </div>
          <p className="text-xs text-ink-muted leading-relaxed">
            Every new booking request triggers an alert to <span className="font-mono-num font-semibold text-ink">{mobile || settings.mobile}</span>.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-center justify-between gap-3 rounded-xl border border-token bg-elevated/60 px-4 py-3 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-ink">SMS alerts</div>
                <div className="text-[11px] text-ink-muted">Via Fast2SMS or Twilio SMS</div>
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
                <div className="text-xs font-semibold text-ink">WhatsApp alerts</div>
                <div className="text-[11px] text-ink-muted">Via Meta Cloud or Twilio WhatsApp</div>
              </div>
              <input
                type="checkbox"
                checked={notifyWhatsapp}
                onChange={(e) => setNotifyWhatsapp(e.target.checked)}
                className="w-4 h-4 accent-[var(--accent)] shrink-0"
              />
            </label>
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary px-6 py-2.5 text-sm min-h-[44px]">
            {saving ? 'Saving…' : 'Save Salon Settings'}
          </button>
        </div>
      </form>

      {/* Mobile Alert Delivery Status & Log */}
      <section className="card-surface p-5 md:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-sans text-base font-bold text-ink">Mobile Booking Alerts Log</h3>
            <p className="text-xs text-ink-muted mt-0.5">
              Server-side delivery status for alerts sent to owner mobile <span className="font-mono-num">{settings.mobile}</span>.
            </p>
          </div>
          <button
            type="button"
            disabled={testingAlert}
            onClick={handleSendTestAlert}
            className="btn-secondary inline-flex items-center justify-center gap-2 px-4 py-2 text-xs min-h-[40px] whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5 text-accent" />
            <span>{testingAlert ? 'Sending…' : 'Send Test Alert'}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {providerList.map((p) => (
            <div key={p.label} className="rounded-xl border border-token bg-elevated/40 px-3 py-2.5">
              <div className="text-[11px] font-semibold text-ink truncate">{p.label}</div>
              <div className={`text-[11px] font-medium mt-0.5 ${p.ready ? 'text-[var(--status-success)]' : 'text-ink-muted'}`}>
                {p.ready ? 'Configured' : 'Not set'}
              </div>
            </div>
          ))}
        </div>

        {!anyLiveProvider && (
          <p className="text-xs text-ink-muted bg-elevated/60 border border-token rounded-xl px-4 py-3 leading-relaxed">
            No SMS or WhatsApp gateway key is added yet, so every new booking alert is saved below and shown in Admin Notifications. Add{' '}
            <span className="font-mono-num text-ink">FAST2SMS_API_KEY</span>, Twilio, or Meta WhatsApp keys in your app Secrets to enable automatic delivery straight to your phone.
          </p>
        )}

        <div className="border border-token rounded-xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-token bg-elevated text-ink-muted">
              <tr>
                <th className="py-2.5 px-3 font-semibold">Ref</th>
                <th className="py-2.5 px-3 font-semibold">Channel</th>
                <th className="py-2.5 px-3 font-semibold">Status</th>
                <th className="py-2.5 px-3 font-semibold">Message</th>
                <th className="py-2.5 px-3 font-semibold">Sent (IST)</th>
                <th className="py-2.5 px-3 font-semibold text-right">Quick Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {mobileAlerts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-ink-muted">
                    No mobile booking alerts recorded yet. Click “Send Test Alert” or submit a booking to verify.
                  </td>
                </tr>
              ) : (
                mobileAlerts.map((alert) => {
                  const badge = alertStatusBadge(alert.deliveryStatus);
                  const waHref = normalizeWhatsAppHref(alert.recipientMobile, alert.messageBody);
                  return (
                    <tr key={alert.id} className="hover:bg-elevated/40 align-top">
                      <td className="py-2.5 px-3 font-mono-num font-semibold text-ink whitespace-nowrap">
                        {alert.bookingReference}
                      </td>
                      <td className="py-2.5 px-3 text-ink-muted whitespace-nowrap">
                        {formatAlertChannel(alert.channel)}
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
                        {new Date(alert.createdAt).toLocaleString('en-IN', {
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
          <h3 className="font-sans text-base font-bold text-ink">Holidays (Full-Day Closure)</h3>
          <form onSubmit={handleAddHoliday} className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <input required type="date" value={holDate} onChange={(e) => setHolDate(e.target.value)} className="input-token px-3 py-2 text-xs font-mono-num min-h-[40px]" />
              <input required value={holReason} onChange={(e) => setHolReason(e.target.value)} placeholder="Reason (e.g. Diwali)" className="input-token px-3 py-2 text-xs min-h-[40px]" />
            </div>
            <button type="submit" className="btn-secondary w-full py-2 text-xs min-h-[38px]">Add Holiday</button>
          </form>
          {holidays.length === 0 ? (
            <p className="text-xs text-ink-muted">No holidays scheduled.</p>
          ) : (
            <ul className="divide-y divide-[var(--border)] text-xs">
              {holidays.map((h) => (
                <li key={h.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-mono-num font-semibold text-ink">{formatDateReadable(h.date)}</span>
                    <span className="text-ink-muted ml-2">{h.reason}</span>
                  </div>
                  <button
                    type="button"
                    aria-label="Remove holiday"
                    onClick={async () => {
                      try {
                        await cloudApi.admin.removeHoliday(h.id);
                        toast('Holiday removed.');
                        onRefresh();
                      } catch (err) {
                        toast(err instanceof Error ? err.message : 'Could not remove holiday.', 'error');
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
          <h3 className="font-sans text-base font-bold text-ink">Blocked Time Windows</h3>
          <form onSubmit={handleAddBlock} className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <input required type="date" value={blkDate} onChange={(e) => setBlkDate(e.target.value)} className="input-token px-2.5 py-2 text-xs font-mono-num min-h-[40px]" />
              <input required type="time" value={blkStart} onChange={(e) => setBlkStart(e.target.value)} className="input-token px-2.5 py-2 text-xs font-mono-num min-h-[40px]" />
              <input required type="time" value={blkEnd} onChange={(e) => setBlkEnd(e.target.value)} className="input-token px-2.5 py-2 text-xs font-mono-num min-h-[40px]" />
            </div>
            <input required value={blkReason} onChange={(e) => setBlkReason(e.target.value)} placeholder="Reason (e.g. Lunch break, Errand)" className="input-token w-full px-3 py-2 text-xs min-h-[40px]" />
            <button type="submit" className="btn-secondary w-full py-2 text-xs min-h-[38px]">Block Time</button>
          </form>
          {blockedTimes.length === 0 ? (
            <p className="text-xs text-ink-muted">No blocked windows scheduled.</p>
          ) : (
            <ul className="divide-y divide-[var(--border)] text-xs">
              {blockedTimes.map((bl) => (
                <li key={bl.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-mono-num font-semibold text-ink">{formatDateReadable(bl.date)}</span>
                    <span className="font-mono-num text-ink-muted ml-2">
                      {formatMinutesTo12h(bl.startMinutes)}–{formatMinutesTo12h(bl.endMinutes)}
                    </span>
                    <span className="text-ink-muted ml-2">{bl.reason}</span>
                  </div>
                  <button
                    type="button"
                    aria-label="Remove blocked time"
                    onClick={async () => {
                      try {
                        await cloudApi.admin.removeBlockedTime(bl.id);
                        toast('Blocked window removed.');
                        onRefresh();
                      } catch (err) {
                        toast(err instanceof Error ? err.message : 'Could not remove blocked time.', 'error');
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
