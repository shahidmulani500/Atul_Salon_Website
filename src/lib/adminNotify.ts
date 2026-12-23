import {db} from '../db/index.ts';
import {adminMobileAlerts} from '../db/schema.ts';

function alertId(): string {
  return `alrt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function normalizeIndianMobile(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (digits.length === 10) return digits;
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  return digits.slice(-10);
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
  enableSms: boolean;
  enableWhatsapp: boolean;
}

async function sendViaFast2Sms(mobile10: string, message: string): Promise<AlertDispatchResult> {
  const apiKey = process.env['FAST2SMS_API_KEY'];
  if (!apiKey) {
    throw new Error('FAST2SMS_API_KEY not configured');
  }
  const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
    method: 'POST',
    headers: {
      authorization: apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      route: 'q',
      message,
      language: 'english',
      flash: 0,
      numbers: mobile10,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as {request_id?: string; message?: string | string[]};
  if (!res.ok) {
    return {
      channel: 'fast2sms',
      deliveryStatus: 'failed',
      errorDetail: Array.isArray(data.message) ? data.message.join(', ') : data.message || `HTTP ${res.status}`,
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
): Promise<AlertDispatchResult> {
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

  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: authHeader,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: form.toString(),
  });
  const data = (await res.json().catch(() => ({}))) as {sid?: string; message?: string};
  if (!res.ok) {
    return {
      channel: mode === 'whatsapp' ? 'twilio_whatsapp' : 'twilio_sms',
      deliveryStatus: 'failed',
      errorDetail: data.message || `HTTP ${res.status}`,
    };
  }
  return {
    channel: mode === 'whatsapp' ? 'twilio_whatsapp' : 'twilio_sms',
    deliveryStatus: 'sent',
    providerMessageId: data.sid,
  };
}

async function sendViaMetaWhatsapp(mobile10: string, message: string): Promise<AlertDispatchResult> {
  const phoneId = process.env['WHATSAPP_PHONE_NUMBER_ID'];
  const token = process.env['WHATSAPP_ACCESS_TOKEN'];
  if (!phoneId || !token) {
    throw new Error('Meta WhatsApp credentials not configured');
  }

  const res = await fetch(
    `https://graph.facebook.com/v20.0/${encodeURIComponent(phoneId)}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: `91${mobile10}`,
        type: 'text',
        text: {body: message},
      }),
    }
  );
  const data = (await res.json().catch(() => ({}))) as {
    messages?: Array<{id: string}>;
    error?: {message?: string};
  };
  if (!res.ok) {
    return {
      channel: 'meta_whatsapp',
      deliveryStatus: 'failed',
      errorDetail: data.error?.message || `HTTP ${res.status}`,
    };
  }
  return {
    channel: 'meta_whatsapp',
    deliveryStatus: 'sent',
    providerMessageId: data.messages?.[0]?.id,
  };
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
  };
}

/**
 * Sends a booking alert to the Admin's mobile number via the first configured SMS/WhatsApp
 * provider in server secrets, and persists the delivery log in PostgreSQL.
 */
export async function dispatchAdminMobileAlert(
  payload: BookingAlertPayload
): Promise<AlertDispatchResult[]> {
  const mobile10 = normalizeIndianMobile(payload.recipientMobile);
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
    return [res];
  }

  // Try configured WhatsApp provider
  if (payload.enableWhatsapp) {
    if (status.metaWhatsappConfigured) {
      try {
        results.push(await sendViaMetaWhatsapp(mobile10, payload.messageBody));
      } catch (err) {
        results.push({
          channel: 'meta_whatsapp',
          deliveryStatus: 'failed',
          errorDetail: err instanceof Error ? err.message : 'Meta WhatsApp error',
        });
      }
    } else if (status.twilioWhatsappConfigured) {
      try {
        results.push(await sendViaTwilio(mobile10, payload.messageBody, 'whatsapp'));
      } catch (err) {
        results.push({
          channel: 'twilio_whatsapp',
          deliveryStatus: 'failed',
          errorDetail: err instanceof Error ? err.message : 'Twilio WhatsApp error',
        });
      }
    }
  }

  // Try configured SMS provider
  if (payload.enableSms) {
    if (status.fast2smsConfigured) {
      try {
        results.push(await sendViaFast2Sms(mobile10, payload.messageBody));
      } catch (err) {
        results.push({
          channel: 'fast2sms',
          deliveryStatus: 'failed',
          errorDetail: err instanceof Error ? err.message : 'Fast2SMS error',
        });
      }
    } else if (status.twilioSmsConfigured) {
      try {
        results.push(await sendViaTwilio(mobile10, payload.messageBody, 'sms'));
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
        'Saved alert log. Add FAST2SMS_API_KEY, Twilio, or Meta WhatsApp keys in Secrets to auto-deliver to mobile.',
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

  return results;
}
