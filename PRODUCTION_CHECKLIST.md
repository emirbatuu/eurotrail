# EuroTrail — 3-Minute Production Go-Live Checklist

This checklist flips `EuroTrail` from demo mode to a persistent, hardened production app on Vercel.

## 1. Create a Free PostgreSQL Database (Neon or Supabase)
1. Create a project on [Neon](https://neon.tech) or [Supabase](https://supabase.com) (EU region — e.g. Frankfurt/Stockholm for lowest latency from Latvia).
2. Copy the pooled connection string (`postgresql://...`).
3. Add it in **Vercel → Project Settings → Environment Variables** as `DATABASE_URL` (Production). *(Tables and 14 seed routes are created automatically on first request.)*

## 2. Generate a Strong `SESSION_SECRET`
```bash
openssl rand -hex 32
```
Add the generated 64-character hex string to Vercel as `SESSION_SECRET`.

## 3. Enable Real `.edu` OTP Email Delivery
- **Option A (Free, zero domain purchase):** Enable 2-Step Verification on Gmail → create an App Password → set `SMTP_USER`, `SMTP_PASS`, `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`.
- **Option B (Custom domain):** Set `RESEND_API_KEY` and `RESEND_FROM_EMAIL`.

## 4. Turn On Strict Production Mode
Add `ENFORCE_STRICT_PROD=true` in Vercel Environment Variables and trigger a **Redeploy**.

This immediately:
- Disables the `deliveryMode: "demo"` OTP-in-JSON fallback (returns `503` if email is misconfigured).
- Fails closed on missing or weak (`< 32` chars) `SESSION_SECRET`.
- Activates strict `/api/health` readiness enforcement.

## 5. Verify Live
Open `https://eurotrail-xi.vercel.app/api/health` and confirm:

```json
{
  "status": "ok",
  "prodReady": true,
  "strictProd": true,
  "storage": "postgres",
  "dbConnected": true,
  "emailConfigured": true,
  "sessionSecretConfigured": true,
  "demoOtpDisabled": true
}
```
