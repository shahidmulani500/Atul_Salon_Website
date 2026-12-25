// Supabase Edge Function: notify-admin
// Triggered by Supabase Database Webhook on INSERT into `public.bookings`
// (and callable directly by Admin UI for manual retry).
// Sends:
//   1. Meta WhatsApp Cloud API Utility template `new_booking_request` w/ Accept & Reject buttons
//   2. Fast2SMS alert with customer name, date, time & Admin Panel booking link

import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.49.1';

interface BookingRow {
  id: string;
  reference: string;
  customer_name: string;
  customer_phone: string;
  service_name: string;
  booking_date: string;
  start_minutes: number;
  end_minutes: number;
  status: string;
}

function format12h(min: number): string {
  const h24 = Math.floor(min / 60) % 24;
  const m = min % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 || 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

function normalizePhone10(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (digits.length === 10) return digits;
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  return digits.slice(-10);
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function withRetry<T extends {ok: boolean; transient?: boolean}>(
  fn: (attempt: number) => Promise<T>,
  maxAttempts = 3
): Promise<{res: T; attempt: number}> {
  let last: T | null = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const out = await fn(attempt);
      if (out.ok || !out.transient || attempt === maxAttempts) {
        return {res: out, attempt};
      }
      last = out;
    } catch (err) {
      if (attempt === maxAttempts) {
        return {
          res: {ok: false, error: err instanceof Error ? err.message : 'Network error'} as unknown as T,
          attempt,
        };
      }
    }
    await sleep(400 * attempt * attempt);
  }
  return {res: last!, attempt: maxAttempts};
}

async function sendMetaWhatsAppTemplate(
  booking: BookingRow,
  adminMobile10: string
): Promise<{ok: boolean; messageId?: string; error?: string; transient?: boolean}> {
  const phoneNumberId = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID') || '';
  const accessToken = Deno.env.get('WHATSAPP_ACCESS_TOKEN') || '';
  const templateName = Deno.env.get('WHATSAPP_TEMPLATE_NAME') || 'new_booking_request';
  const templateLang = Deno.env.get('WHATSAPP_TEMPLATE_LANG') || 'en';

  if (!phoneNumberId || !accessToken) {
    return {ok: false, error: 'Missing WHATSAPP_PHONE_NUMBER_ID or WHATSAPP_ACCESS_TOKEN'};
  }

  const timeLabel = `${format12h(booking.start_minutes)} IST`;
  const resp = await fetch(`https://graph.facebook.com/v20.0/${encodeURIComponent(phoneNumberId)}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: `91${adminMobile10}`,
      type: 'template',
      template: {
        name: templateName,
        language: {code: templateLang},
        components: [
          {
            type: 'body',
            parameters: [
              {type: 'text', text: booking.customer_name},
              {type: 'text', text: booking.customer_phone},
              {type: 'text', text: booking.service_name},
              {type: 'text', text: booking.booking_date},
              {type: 'text', text: timeLabel},
              {type: 'text', text: booking.reference},
            ],
          },
          {
            type: 'button',
            sub_type: 'quick_reply',
            index: '0',
            parameters: [{type: 'payload', payload: `ACCEPT_${booking.id}`}],
          },
          {
            type: 'button',
            sub_type: 'quick_reply',
            index: '1',
            parameters: [{type: 'payload', payload: `REJECT_${booking.id}`}],
          },
        ],
      },
    }),
  });

  const data = (await resp.json().catch(() => ({}))) as {
    messages?: Array<{id: string}>;
    error?: {message?: string};
  };
  if (!resp.ok) {
    return {
      ok: false,
      error: data.error?.message || `Meta HTTP ${resp.status}`,
      transient: resp.status >= 500 || resp.status === 429,
    };
  }
  return {ok: true, messageId: data.messages?.[0]?.id};
}

async function sendFast2SmsAlert(
  booking: BookingRow,
  adminMobile10: string
): Promise<{ok: boolean; messageId?: string; error?: string; transient?: boolean}> {
  const apiKey = Deno.env.get('FAST2SMS_API_KEY') || '';
  const appUrl = (Deno.env.get('APP_URL') || '').replace(/\/+$/, '');
  if (!apiKey) {
    return {ok: false, error: 'Missing FAST2SMS_API_KEY'};
  }

  const timeLabel = `${format12h(booking.start_minutes)} IST`;
  const bookingUrl = `${appUrl}/admin?booking=${encodeURIComponent(booking.id)}`;
  const route = (Deno.env.get('FAST2SMS_ROUTE') || 'q').toLowerCase();
  const senderId = Deno.env.get('FAST2SMS_SENDER_ID') || '';
  const templateId = Deno.env.get('FAST2SMS_TEMPLATE_ID') || '';

  const payload =
    route === 'dlt' && senderId && templateId
      ? {
          route: 'dlt',
          sender_id: senderId,
          message: templateId,
          variables_values: `${booking.customer_name}|${booking.booking_date}|${timeLabel}|${bookingUrl}`,
          flash: 0,
          numbers: adminMobile10,
        }
      : {
          route: 'q',
          message: `Atul Salon (${booking.reference}): ${booking.customer_name} booked ${booking.booking_date} at ${timeLabel}. Review (Admin Login): ${bookingUrl}`,
          language: 'english',
          flash: 0,
          numbers: adminMobile10,
        };

  const resp = await fetch('https://www.fast2sms.com/dev/bulkV2', {
    method: 'POST',
    headers: {
      authorization: apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    return?: boolean;
    request_id?: string;
    message?: string | string[];
  };
  if (!resp.ok || data.return === false) {
    const errText = Array.isArray(data.message) ? data.message.join(', ') : data.message || `Fast2SMS HTTP ${resp.status}`;
    return {
      ok: false,
      error: errText,
      transient: resp.status >= 500 || resp.status === 429,
    };
  }
  return {ok: true, messageId: data.request_id};
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', {status: 405});
  }

  // Verify shared Database Webhook secret or Admin Supabase JWT
  const expectedSecret = Deno.env.get('WEBHOOK_SHARED_SECRET') || '';
  const providedSecret = req.headers.get('x-webhook-secret') || '';
  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, serviceRoleKey);

  let authorized = expectedSecret.length > 0 && timingSafeEqual(providedSecret, expectedSecret);
  if (!authorized) {
    const authHeader = req.headers.get('Authorization') || '';
    const jwt = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
    if (jwt) {
      const {data: userData} = await supabase.auth.getUser(jwt);
      if (userData?.user) {
        const {data: profile} = await supabase
          .from('profiles')
          .select('role')
          .eq('id', userData.user.id)
          .single();
        if (profile?.role === 'admin') authorized = true;
      }
    }
  }
  if (!authorized) {
    return new Response(JSON.stringify({error: 'Unauthorized'}), {status: 401});
  }

  const body = (await req.json().catch(() => ({}))) as {
    record?: BookingRow;
    bookingId?: string;
  };

  let booking = body.record || null;
  if (!booking && body.bookingId) {
    const {data} = await supabase.from('bookings').select('*').eq('id', body.bookingId).single();
    booking = data as BookingRow | null;
  }
  if (!booking) {
    return new Response(JSON.stringify({error: 'Booking not found'}), {status: 404});
  }

  const adminMobile10 = normalizePhone10(Deno.env.get('ADMIN_PHONE') || '');
  if (!/^[6-9]\d{9}$/.test(adminMobile10)) {
    return new Response(JSON.stringify({error: 'ADMIN_PHONE secret not configured'}), {status: 500});
  }

  const [waRun, smsRun] = await Promise.all([
    withRetry(() => sendMetaWhatsAppTemplate(booking!, adminMobile10)),
    withRetry(() => sendFast2SmsAlert(booking!, adminMobile10)),
  ]);

  await supabase.from('alert_logs').insert([
    {
      booking_id: booking.id,
      channel: 'whatsapp',
      recipient: `91${adminMobile10}`,
      status: waRun.res.ok ? 'sent' : 'failed',
      provider_message_id: waRun.res.messageId ?? null,
      attempt: waRun.attempt,
      error_detail: waRun.res.error ?? null,
    },
    {
      booking_id: booking.id,
      channel: 'fast2sms',
      recipient: adminMobile10,
      status: smsRun.res.ok ? 'sent' : 'failed',
      provider_message_id: smsRun.res.messageId ?? null,
      attempt: smsRun.attempt,
      error_detail: smsRun.res.error ?? null,
    },
  ]);

  const errors: string[] = [];
  if (!waRun.res.ok) errors.push(`WhatsApp: ${waRun.res.error}`);
  if (!smsRun.res.ok) errors.push(`SMS: ${smsRun.res.error}`);

  const alertStatus =
    errors.length === 0 ? 'sent' : waRun.res.ok || smsRun.res.ok ? 'partial_failed' : 'failed';

  await supabase
    .from('bookings')
    .update({
      alert_status: alertStatus,
      alert_error: errors.length ? errors.join(' | ') : null,
      alert_attempts: (booking as unknown as {alert_attempts?: number}).alert_attempts
        ? Number((booking as unknown as {alert_attempts?: number}).alert_attempts) + 1
        : 1,
      last_alert_at: new Date().toISOString(),
    })
    .eq('id', booking.id);

  return new Response(
    JSON.stringify({ok: errors.length === 0, alertStatus, errors}),
    {headers: {'Content-Type': 'application/json'}}
  );
});
