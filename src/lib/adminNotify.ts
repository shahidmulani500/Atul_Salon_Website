import {eq, sql} from 'drizzle-orm';
import {db} from '../db/index.ts';
import {adminMobileAlerts, bookings} from '../db/schema.ts';

function alertId(): string {
  return `alrt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function normalizeIndianMobile(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (digits.length === 10) return digits;
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  return digits.slice(-10);
}

export function resolveAdminMobile(settingsMobile?: string): string {
  const dbMobile = settingsMobile ? normalizeIndianMobile(settingsMobile) : '';
  if (/^[6-9]\d{9}$/.test(dbMobile)) return dbMobile;
  const envMobile = process.env['ADMIN_MOBILE'] ? normalizeIndianMobile(process.env['ADMIN_MOBILE']) : '';
  if (/^[6-9]\d{9}$/.test(envMobile)) return envMobile;
  return '';
}

export interface AlertDispatchResult {
  channel: string;
  deliveryStatus: 'sent' | 'queued_no_provider' | 'failed';
  providerMessageId?: string;
  errorDetail?: string;
}

export interface BookingAlertPayload {
  bookingId: string | null;
  bookingReference: string;
  recipientMobile: string;
  messageBody: string;
  smsMessageBody?: string;
  enableSms: boolean;
  enableWhatsapp: boolean;
  bookingMeta?: {
    customerName: string;
    customerPhone: string;
    serviceName: string;
    date: string;
    timeLabel: string;
    adminBookingUrl?: string;
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Retries transient HTTP 5xx / 429 or network errors with short backoff.
 */
async function withRetry<T extends {deliveryStatus: string; transient?: boolean}>(
  fn: () => Promise<T>,
  maxAttempts = 3
): Promise<T> {
  let lastResult: T | null = null;
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fn();
      if (res.deliveryStatus === 'sent' || !res.transient || attempt === maxAttempts) {
        return res;
      }
      lastResult = res;
    } catch (err) {
      lastErr = err;
      if (attempt === maxAttempts) break;
    }
    await sleep(300 * attempt * attempt);
  }
  if (lastResult) return lastResult;
  throw lastErr instanceof Error ? lastErr : new Error('Notification delivery failed after retries');
}

async function sendViaFast2Sms(
  mobile10: string,
  message: string,
  meta?: BookingAlertPayload['bookingMeta']
): Promise<AlertDispatchResult & {transient?: boolean}> {
  const apiKey = process.env['FAST2SMS_API_KEY'];
  if (!apiKey) {
    throw new Error('FAST2SMS_API_KEY not configured');
  }

  const configuredRoute = (process.env['FAST2SMS_ROUTE'] || 'q').trim().toLowerCase();
  const senderId = (process.env['FAST2SMS_SENDER_ID'] || '').trim();
  const templateId = (process.env['FAST2SMS_TEMPLATE_ID'] || '').trim();
  const useDlt = configuredRoute === 'dlt' && Boolean(senderId && templateId && meta);

  const payload = useDlt && meta
    ? {
        route: 'dlt',
        sender_id: senderId,
        message: templateId,
        variables_values: `${meta.customerName}|${meta.date}|${meta.timeLabel}|${meta.adminBookingUrl || ''}`,
        flash: 0,
        numbers: mobile10,
      }
    : {
        route: 'q',
        message,
        language: 'english',
        flash: 0,
        numbers: mobile10,
      };

  const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
    method: 'POST',
    headers: {
      authorization: apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    return?: boolean;
    request_id?: string;
    message?: string | string[];
  };

  if (!res.ok || data.return === false) {
    const errText = Array.isArray(data.message)
      ? data.message.join(', ')
      : data.message || `HTTP ${res.status}`;
    return {
      channel: 'fast2sms',
      deliveryStatus: 'failed',
      errorDetail: errText,
      transient: res.status >= 500 || res.status === 429,
    };
  }
  return {
    channel: 'fast2sms',
    deliveryStatus: 'sent',
    providerMessageId: data.request_id,
  };
}

async function sendViaTwilio(
  mobile10: string,
  message: string,
  mode: 'sms' | 'whatsapp'
): Promise<AlertDispatchResult & {transient?: boolean}> {
  const sid = process.env['TWILIO_ACCOUNT_SID'];
  const token = process.env['TWILIO_AUTH_TOKEN'];
  const fromRaw =
    mode === 'whatsapp'
      ? process.env['TWILIO_WHATSAPP_FROM']
      : process.env['TWILIO_FROM_NUMBER'];
  if (!sid || !token || !fromRaw) {
    throw new Error('Twilio credentials not configured');
  }
  const to = mode === 'whatsapp' ? `whatsapp:+91${mobile10}` : `+91${mobile10}`;
  const from =
    mode === 'whatsapp' && !fromRaw.startsWith('whatsapp:') ? `whatsapp:${fromRaw}` : fromRaw;

  const form = new URLSearchParams({To: to, From: from, Body: message});
  const authHeader = `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`;

  const res = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,
    {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
    }
  );
  const data = (await res.json().catch(() => ({}))) as {sid?: string; message?: string};
  if (!res.ok) {
    return {
      channel: mode === 'whatsapp' ? 'twilio_whatsapp' : 'twilio_sms',
      deliveryStatus: 'failed',
      errorDetail: data.message || `HTTP ${res.status}`,
      transient: res.status >= 500 || res.status === 429,
    };
  }
  return {
    channel: mode === 'whatsapp' ? 'twilio_whatsapp' : 'twilio_sms',
    deliveryStatus: 'sent',
    providerMessageId: data.sid,
  };
}

/**
 * Sends the approved Meta WhatsApp Cloud API Utility template `new_booking_request`
 * with customer name, phone, service, date, time, booking reference, and
 * Quick Reply buttons (Accept = ACCEPT_<bookingId>, Reject = REJECT_<bookingId>).
 */
async function sendViaMetaWhatsapp(
  mobile10: string,
  payload: BookingAlertPayload
): Promise<AlertDispatchResult & {transient?: boolean}> {
  const phoneId = process.env['WHATSAPP_PHONE_NUMBER_ID'];
  const token = process.env['WHATSAPP_ACCESS_TOKEN'];
  if (!phoneId || !token) {
    throw new Error('Meta WhatsApp credentials not configured');
  }

  const templateName = (process.env['WHATSAPP_TEMPLATE_NAME'] || 'new_booking_request').trim();
  const templateLang = (process.env['WHATSAPP_TEMPLATE_LANG'] || 'en').trim();
  const meta = payload.bookingMeta;

  const requestBody =
    payload.bookingId && meta
      ? {
          messaging_product: 'whatsapp',
          to: `91${mobile10}`,
          type: 'template',
          template: {
            name: templateName,
            language: {code: templateLang},
            components: [
              {
                type: 'body',
                parameters: [
                  {type: 'text', text: meta.customerName || 'Guest'},
                  {type: 'text', text: meta.customerPhone || 'Not provided'},
                  {type: 'text', text: meta.serviceName || 'Salon Service'},
                  {type: 'text', text: meta.date},
                  {type: 'text', text: meta.timeLabel},
                  {type: 'text', text: payload.bookingReference},
                ],
              },
              {
                type: 'button',
                sub_type: 'quick_reply',
                index: '0',
                parameters: [{type: 'payload', payload: `ACCEPT_${payload.bookingId}`}],
              },
              {
                type: 'button',
                sub_type: 'quick_reply',
                index: '1',
                parameters: [{type: 'payload', payload: `REJECT_${payload.bookingId}`}],
              },
            ],
          },
        }
      : {
          messaging_product: 'whatsapp',
          to: `91${mobile10}`,
          type: 'text',
          text: {body: payload.messageBody},
        };

  const res = await fetch(
    `https://graph.facebook.com/v20.0/${encodeURIComponent(phoneId)}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    }
  );
  const data = (await res.json().catch(() => ({}))) as {
    messages?: Array<{id: string}>;
    error?: {message?: string; code?: number};
  };
  if (!res.ok) {
    return {
      channel: 'meta_whatsapp',
      deliveryStatus: 'failed',
      errorDetail: data.error?.message || `HTTP ${res.status}`,
      transient: res.status >= 500 || res.status === 429,
    };
  }
  return {
    channel: 'meta_whatsapp',
    deliveryStatus: 'sent',
    providerMessageId: data.messages?.[0]?.id,
  };
}

/**
 * Sends a direct WhatsApp text reply to the Admin number inside the active 24h window
 * (used by webhook after Admin taps Accept or Reject).
 */
export async function sendWhatsAppAdminConfirmation(mobileRaw: string, text: string): Promise<void> {
  const phoneId = process.env['WHATSAPP_PHONE_NUMBER_ID'];
  const token = process.env['WHATSAPP_ACCESS_TOKEN'];
  const mobile10 = normalizeIndianMobile(mobileRaw);
  if (!phoneId || !token || !/^[6-9]\d{9}$/.test(mobile10)) return;

  await fetch(`https://graph.facebook.com/v20.0/${encodeURIComponent(phoneId)}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: `91${mobile10}`,
      type: 'text',
      text: {body: text},
    }),
  }).catch((err) => {
    console.error('WhatsApp confirmation reply failed:', err);
  });
}

/**
 * Reports which mobile alert providers are configured via server-side environment secrets.
 * Never returns secret values.
 */
export function getMobileAlertProviderStatus() {
  return {
    fast2smsConfigured: Boolean(process.env['FAST2SMS_API_KEY']),
    twilioSmsConfigured: Boolean(
      process.env['TWILIO_ACCOUNT_SID'] &&
        process.env['TWILIO_AUTH_TOKEN'] &&
        process.env['TWILIO_FROM_NUMBER']
    ),
    twilioWhatsappConfigured: Boolean(
      process.env['TWILIO_ACCOUNT_SID'] &&
        process.env['TWILIO_AUTH_TOKEN'] &&
        process.env['TWILIO_WHATSAPP_FROM']
    ),
    metaWhatsappConfigured: Boolean(
      process.env['WHATSAPP_PHONE_NUMBER_ID'] && process.env['WHATSAPP_ACCESS_TOKEN']
    ),
    whatsappWebhookReady: Boolean(
      process.env['WHATSAPP_APP_SECRET'] && process.env['WHATSAPP_VERIFY_TOKEN']
    ),
  };
}

/**
 * Sends booking alerts to Admin's mobile via configured WhatsApp (Meta Cloud template
 * with Accept/Reject buttons or Twilio) & SMS (Fast2SMS / Twilio), retries transient
 * failures automatically, logs every attempt in PostgreSQL, and updates booking.alertStatus.
 */
export async function dispatchAdminMobileAlert(
  payload: BookingAlertPayload
): Promise<AlertDispatchResult[]> {
  const mobile10 = resolveAdminMobile(payload.recipientMobile);
  const status = getMobileAlertProviderStatus();
  const results: AlertDispatchResult[] = [];

  if (!/^[6-9]\d{9}$/.test(mobile10)) {
    const res: AlertDispatchResult = {
      channel: 'log',
      deliveryStatus: 'failed',
      errorDetail: 'Admin mobile number is not a valid 10-digit Indian number.',
    };
    await db.insert(adminMobileAlerts).values({
      id: alertId(),
      bookingId: payload.bookingId,
      bookingReference: payload.bookingReference,
      recipientMobile: payload.recipientMobile,
      channel: res.channel,
      deliveryStatus: res.deliveryStatus,
      messageBody: payload.messageBody,
      errorDetail: res.errorDetail,
    });
    if (payload.bookingId) {
      await db
        .update(bookings)
        .set({
          alertStatus: 'failed',
          alertError: res.errorDetail ?? 'Invalid admin mobile',
          alertAttempts: sql`${bookings.alertAttempts} + 1`,
          lastAlertAt: new Date(),
        })
        .where(eq(bookings.id, payload.bookingId));
    }
    return [res];
  }

  // Try configured WhatsApp provider with automatic retries
  if (payload.enableWhatsapp) {
    if (status.metaWhatsappConfigured) {
      try {
        results.push(await withRetry(() => sendViaMetaWhatsapp(mobile10, payload)));
      } catch (err) {
        results.push({
          channel: 'meta_whatsapp',
          deliveryStatus: 'failed',
          errorDetail: err instanceof Error ? err.message : 'Meta WhatsApp error',
        });
      }
    } else if (status.twilioWhatsappConfigured) {
      try {
        results.push(await withRetry(() => sendViaTwilio(mobile10, payload.messageBody, 'whatsapp')));
      } catch (err) {
        results.push({
          channel: 'twilio_whatsapp',
          deliveryStatus: 'failed',
          errorDetail: err instanceof Error ? err.message : 'Twilio WhatsApp error',
        });
      }
    }
  }

  // Try configured SMS provider with automatic retries
  if (payload.enableSms) {
    const smsText = payload.smsMessageBody || payload.messageBody;
    if (status.fast2smsConfigured) {
      try {
        results.push(
          await withRetry(() => sendViaFast2Sms(mobile10, smsText, payload.bookingMeta))
        );
      } catch (err) {
        results.push({
          channel: 'fast2sms',
          deliveryStatus: 'failed',
          errorDetail: err instanceof Error ? err.message : 'Fast2SMS error',
        });
      }
    } else if (status.twilioSmsConfigured) {
      try {
        results.push(await withRetry(() => sendViaTwilio(mobile10, smsText, 'sms')));
      } catch (err) {
        results.push({
          channel: 'twilio_sms',
          deliveryStatus: 'failed',
          errorDetail: err instanceof Error ? err.message : 'Twilio SMS error',
        });
      }
    }
  }

  // If no external provider API keys are configured yet, log safely so Admin sees the alert immediately
  if (results.length === 0) {
    results.push({
      channel: 'log',
      deliveryStatus: 'queued_no_provider',
      errorDetail:
        'Saved alert log. Add WHATSAPP_ACCESS_TOKEN / FAST2SMS_API_KEY in Secrets to send directly to mobile.',
    });
  }

  for (const res of results) {
    await db.insert(adminMobileAlerts).values({
      id: alertId(),
      bookingId: payload.bookingId,
      bookingReference: payload.bookingReference,
      recipientMobile: mobile10,
      channel: res.channel,
      deliveryStatus: res.deliveryStatus,
      providerMessageId: res.providerMessageId ?? null,
      messageBody: payload.messageBody,
      errorDetail: res.errorDetail ?? null,
    });
  }

  if (payload.bookingId) {
    const sentCount = results.filter((r) => r.deliveryStatus === 'sent').length;
    const failed = results.filter((r) => r.deliveryStatus === 'failed');
    const nextAlertStatus: 'pending' | 'sent' | 'partial_failed' | 'failed' =
      failed.length > 0
        ? sentCount > 0
          ? 'partial_failed'
          : 'failed'
        : sentCount > 0
          ? 'sent'
          : 'pending';
    const nextAlertError =
      failed.length > 0
        ? failed.map((f) => `${f.channel}: ${f.errorDetail || 'Failed'}`).join(' | ')
        : null;

    await db
      .update(bookings)
      .set({
        alertStatus: nextAlertStatus,
        alertError: nextAlertError,
        alertAttempts: sql`${bookings.alertAttempts} + 1`,
        lastAlertAt: new Date(),
      })
      .where(eq(bookings.id, payload.bookingId));
  }

  return results;
}
