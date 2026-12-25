# Atul Salon — Complete WhatsApp Cloud API, Fast2SMS & Supabase Setup Guide

Your running Atul Salon web app is upgraded and live right now with:
- **Database-level double-booking block** (`btree_gist` exclusion constraint blocking overlapping active slots even on simultaneous taps; rejecting immediately frees the slot).
- **Real-time instant updates** across customer screens, public slot view, and the Admin Panel without page refresh.
- **Meta WhatsApp Cloud API Utility Template (`new_booking_request`)** with `Accept` & `Reject` quick-reply buttons + HMAC-SHA256 signed webhook.
- **Fast2SMS mobile alerts** with customer name, date, time, and direct login-protected Admin booking link (`/admin?booking=<id>`).
- **Failure logging, automatic retries & `"Alert Failed"` badge + manual Retry button** in the Admin Panel.

---

## 1. Exact Meta WhatsApp Template Text (`new_booking_request`)

Create this **Utility** template inside **Meta WhatsApp Manager → Message Templates**:

- **Template Name**: `new_booking_request`
- **Category**: `Utility`
- **Language**: `English (en)`
- **Body Text**:
  ```text
  New booking request at Atul Salon!
  Customer: {{1}}
  Mobile: {{2}}
  Service: {{3}}
  Date: {{4}}
  Time: {{5}}
  Booking ID: {{6}}
  Tap Accept or Reject below.
  ```
- **Sample Values** (when submitting to Meta for approval):
  - `{{1}}`: `Rohan Kulkarni`
  - `{{2}}`: `9876543210`
  - `{{3}}`: `Signature Haircut`
  - `{{4}}`: `2026-12-25`
  - `{{5}}`: `11:00 AM IST`
  - `{{6}}`: `AS-104`
- **Buttons (2 Quick Reply buttons)**:
  1. Quick Reply Button 1 text: `Accept`
  2. Quick Reply Button 2 text: `Reject`

---

## 2. Secrets Checklist

Add these in **AI Studio Secrets** (for this live app) **AND/OR** in **Supabase Dashboard → Edge Functions → Secrets** if deploying standalone Supabase functions:

| Secret Name | Where to get it | Purpose |
|---|---|---|
| `ADMIN_MOBILE` / `ADMIN_PHONE` | `9890717399` | Owner mobile (`+91 9890717399`) authorized for alerts & WhatsApp button replies |
| `WHATSAPP_PHONE_NUMBER_ID` | Meta Developers → WhatsApp → API Setup | Sender Phone Number ID |
| `WHATSAPP_ACCESS_TOKEN` | Meta Business Settings → System User Token (Permanent) | Sends `new_booking_request` + confirmation replies |
| `WHATSAPP_APP_SECRET` | Meta App Settings → Basic → App Secret | Verifies `X-Hub-Signature-256` on webhook POST |
| `WHATSAPP_VERIFY_TOKEN` | Any random secret string you invent | Matches Meta Webhook "Verify Token" on GET |
| `WHATSAPP_TEMPLATE_NAME` | `new_booking_request` | Approved Meta Utility template name |
| `WHATSAPP_TEMPLATE_LANG` | `en` | Meta template language code |
| `FAST2SMS_API_KEY` | Fast2SMS Dashboard → Dev API | Sends booking SMS with `/admin?booking=<id>` link |
| `FAST2SMS_ROUTE` | `q` (Quick SMS) or `dlt` (DLT approved) | Default `q` |
| `APP_URL` | Your live HTTPS app URL | Builds the `/admin?booking=<id>` link inside SMS |
| `WEBHOOK_SHARED_SECRET` | Random secret string (Supabase only) | Protects `notify-admin` DB Webhook caller |

---

## 3. Beginner-Friendly Setup Steps

### A. Connect Fast2SMS (5 minutes)
1. Sign up at [fast2sms.com](https://www.fast2sms.com/) and complete OTP/KYC.
2. Open **Dev API** in the left menu and copy your **API Authorization Key**.
3. Paste it into your Secrets as `FAST2SMS_API_KEY`.
   *(Quick SMS route `q` works immediately for testing; for Indian production DLT compliance, set `FAST2SMS_ROUTE=dlt`, `FAST2SMS_SENDER_ID`, and `FAST2SMS_TEMPLATE_ID` after DLT approval.)*

### B. Connect Meta WhatsApp Cloud API (10 minutes)
1. Go to [developers.facebook.com](https://developers.facebook.com/) → **Create App** → **Business** → add **WhatsApp**.
2. In **WhatsApp → API Setup**, copy your **Phone Number ID** (`WHATSAPP_PHONE_NUMBER_ID`) and create a permanent System User **Access Token** (`WHATSAPP_ACCESS_TOKEN`).
3. In **WhatsApp Manager → Message Templates**, create and submit `new_booking_request` using the exact text above.
4. In **WhatsApp → Configuration → Webhook**:
   - **Callback URL**: `https://<YOUR-APP-DOMAIN>/api/webhooks/whatsapp` (or `https://<PROJECT-REF>.supabase.co/functions/v1/whatsapp-webhook` if deploying on Supabase)
   - **Verify Token**: Your `WHATSAPP_VERIFY_TOKEN` secret
   - Subscribe to webhook field: **`messages`**

### C. Optional: Deploy Included Supabase Migration & Edge Functions
If hosting database/functions inside your own Supabase project:
```bash
supabase login
supabase link --project-ref <YOUR_PROJECT_REF>
supabase db push
supabase secrets set \
  ADMIN_PHONE=919890717399 \
  WHATSAPP_PHONE_NUMBER_ID=... \
  WHATSAPP_ACCESS_TOKEN=... \
  WHATSAPP_APP_SECRET=... \
  WHATSAPP_VERIFY_TOKEN=... \
  WHATSAPP_TEMPLATE_NAME=new_booking_request \
  WHATSAPP_TEMPLATE_LANG=en \
  FAST2SMS_API_KEY=... \
  APP_URL=https://your-domain.com \
  WEBHOOK_SHARED_SECRET=<random-32-char-secret>
supabase functions deploy notify-admin --no-verify-jwt
supabase functions deploy whatsapp-webhook --no-verify-jwt
```
Then in **Supabase Dashboard → Database → Webhooks → Create new hook**:
- Table: `public.bookings`, Event: `INSERT`
- Type: **Supabase Edge Function** → `notify-admin`
- HTTP Header: `x-webhook-secret: <your WEBHOOK_SHARED_SECRET>`
