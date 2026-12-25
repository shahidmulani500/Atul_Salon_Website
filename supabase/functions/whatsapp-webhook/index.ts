// Supabase Edge Function: whatsapp-webhook
// Handles Meta WhatsApp Cloud API webhook verification (GET) and quick-reply
// button clicks (POST) with strict HMAC-SHA256 signature verification,
// admin-number enforcement, and atomic pending-only transition.

import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.49.1';

function normalizePhone10(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (digits.length === 10) return digits;
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  return digits.slice(-10);
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

function hexToBytes(hex: string): Uint8Array | null {
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length % 2 !== 0) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function verifyMetaSignature(rawBody: ArrayBuffer, sigHeader: string, appSecret: string): Promise<boolean> {
  if (!sigHeader.startsWith('sha256=')) return false;
  const sigBytes = hexToBytes(sigHeader.slice(7));
  if (!sigBytes) return false;

  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(appSecret),
    {name: 'HMAC', hash: 'SHA-256'},
    false,
    ['sign']
  );
  const digest = new Uint8Array(await crypto.subtle.sign('HMAC', key, rawBody));
  return timingSafeEqualBytes(digest, sigBytes);
}

async function sendAdminWhatsAppReply(adminPhone10: string, text: string): Promise<void> {
  const phoneNumberId = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID') || '';
  const accessToken = Deno.env.get('WHATSAPP_ACCESS_TOKEN') || '';
  if (!phoneNumberId || !accessToken) return;

  await fetch(`https://graph.facebook.com/v20.0/${encodeURIComponent(phoneNumberId)}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: `91${adminPhone10}`,
      type: 'text',
      text: {body: text},
    }),
  }).catch(() => {});
}

Deno.serve(async (req) => {
  const url = new URL(req.url);

  // 1. Meta Webhook Challenge Verification
  if (req.method === 'GET') {
    const verifyToken = Deno.env.get('WHATSAPP_VERIFY_TOKEN') || '';
    const mode = url.searchParams.get('hub.mode') || '';
    const token = url.searchParams.get('hub.verify_token') || '';
    const challenge = url.searchParams.get('hub.challenge') || '';

    if (verifyToken && mode === 'subscribe' && token === verifyToken) {
      return new Response(challenge, {status: 200, headers: {'Content-Type': 'text/plain'}});
    }
    return new Response('Forbidden', {status: 403});
  }

  if (req.method !== 'POST') {
    return new Response('Method not allowed', {status: 405});
  }

  // 2. Verify X-Hub-Signature-256 before trusting payload
  const appSecret = Deno.env.get('WHATSAPP_APP_SECRET') || '';
  if (!appSecret) {
    return new Response(JSON.stringify({error: 'WHATSAPP_APP_SECRET missing'}), {status: 503});
  }

  const rawBuffer = await req.arrayBuffer();
  const sigHeader = req.headers.get('x-hub-signature-256') || '';
  const validSig = await verifyMetaSignature(rawBuffer, sigHeader, appSecret);
  if (!validSig) {
    return new Response(JSON.stringify({error: 'Invalid signature'}), {status: 401});
  }

  const payload = JSON.parse(new TextDecoder().decode(rawBuffer)) as {
    entry?: Array<{
      changes?: Array<{
        value?: {
          messages?: Array<{
            from?: string;
            button?: {payload?: string};
            interactive?: {button_reply?: {id?: string}};
            text?: {body?: string};
          }>;
        };
      }>;
    }>;
  };

  const adminMobile10 = normalizePhone10(Deno.env.get('ADMIN_PHONE') || '');
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );

  for (const entry of payload.entry || []) {
    for (const change of entry.changes || []) {
      for (const msg of change.value?.messages || []) {
        const sender10 = normalizePhone10(msg.from || '');
        if (!adminMobile10 || sender10 !== adminMobile10) {
          continue; // Only accept replies from configured Admin phone
        }

        const rawCmd =
          msg.button?.payload ||
          msg.interactive?.button_reply?.id ||
          msg.text?.body ||
          '';
        const match = String(rawCmd).trim().match(/^(ACCEPT|REJECT)_([0-9a-f-]{8,})$/i);
        if (!match) continue;

        const nextStatus = match[1].toUpperCase() === 'ACCEPT' ? 'accepted' : 'rejected';
        const bookingId = match[2];

        const {data, error} = await supabase.rpc('transition_booking_status', {
          p_booking_id: bookingId,
          p_new_status: nextStatus,
          p_reason: nextStatus === 'rejected' ? 'Declined via WhatsApp' : null,
        });

        if (error || !Array.isArray(data) || data.length === 0) {
          await sendAdminWhatsAppReply(adminMobile10, `Booking ${bookingId} could not be updated.`);
          continue;
        }

        const row = data[0] as {
          updated: boolean;
          reference: string;
          current_status: string;
          customer_name: string;
          service_name: string;
          booking_date: string;
          start_minutes: number;
        };

        if (!row.updated) {
          await sendAdminWhatsAppReply(
            adminMobile10,
            `No change: Booking ${row.reference} (${row.customer_name}) is already ${row.current_status}.`
          );
          continue;
        }

        const h24 = Math.floor(row.start_minutes / 60) % 24;
        const m = row.start_minutes % 60;
        const timeStr = `${h24 % 12 || 12}:${String(m).padStart(2, '0')} ${h24 >= 12 ? 'PM' : 'AM'}`;

        await sendAdminWhatsAppReply(
          adminMobile10,
          nextStatus === 'accepted'
            ? `Accepted: ${row.reference} (${row.customer_name}, ${row.service_name} on ${row.booking_date} at ${timeStr} IST).`
            : `Rejected: ${row.reference} (${row.customer_name}, ${row.booking_date} at ${timeStr} IST). Slot is now open.`
        );
      }
    }
  }

  return new Response(JSON.stringify({received: true}), {
    status: 200,
    headers: {'Content-Type': 'application/json'},
  });
});
