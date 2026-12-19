# EuroTrail — Field Notes & Student Budget Routes Across Europe

[![Live Demo](https://img.shields.io/badge/demo-eurotrail--xi.vercel.app-1E3A5F)](https://eurotrail-xi.vercel.app)
[![CI](https://github.com/emirbatuu/eurotrail/actions/workflows/ci.yml/badge.svg)](https://github.com/emirbatuu/eurotrail/actions/workflows/ci.yml)
![Next.js 16](https://img.shields.io/badge/Next.js-16-000000)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-ready-336791)

EuroTrail is a full-stack European student budget travel & route-sharing PWA built with **Next.js (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, and **Leaflet**. Verified university students share stop-by-stop itineraries with itemized Euro receipts, ISIC/ESNcard discount tips, price check-ins, and overlapping-date travel buddy matching.

---

## Architecture

```mermaid
flowchart LR
    USER["Student Browser / PWA"]
    NEXT["Next.js 16 App Router<br/>SSR Pages + API Routes + next/og"]
    MAPS["Leaflet + OpenStreetMap<br/>Nominatim Geocoding"]
    AUTH[".edu OTP Auth<br/>HMAC-SHA256 httpOnly cookie"]
    MAIL["Email Delivery<br/>Gmail SMTP (Nodemailer) / Resend"]
    DB["Dual-Mode Storage<br/>PostgreSQL (DATABASE_URL)<br/>or local data/db.json"]

    USER --> NEXT
    USER --> MAPS
    NEXT --> AUTH --> MAIL
    NEXT --> DB
```

---

## Key Features

- **14 Pre-Seeded European Student Itineraries** across 20+ countries (`€84`–`€386`), covering every budget tier (`Under €100`, `€100–€200`, `€200–€350`, `€350+`).
- **Explore Feed + Interactive Europe Atlas**: Instant filtering by budget tier, country, duration, student card perks (`ISIC`, `ESNcard`, `Youth <26`, `Free Perks`), and keyword — with a **List / Europe Map** switcher and **Side-by-Side Comparison** (up to 3 routes).
- **Interactive Multi-Day Route Builder & Editor**: SSR-safe Leaflet maps, OpenStreetMap Nominatim place search + map click coordinate picker, live Euro total & category breakdown, and 1-click **Fork & Customize**.
- **Receipt Verification & Trip Estimator**: Verified student field check-ins (*"Prices still accurate"*), 1–4 traveler group & spending-style budget simulator, and 1-click Google/Apple Maps directions + printable pocket PDF guide.
- **Verified `.edu` OTP Auth & Travel Buddy Match**: Supports European academic TLDs (`.edu`, `.edu.tr`, `.ac.uk`, `.lv`, `.de`, `.pl`, `.nl`, etc.), HMAC-SHA256 signed `httpOnly` sessions, Nodemailer SMTP or Resend delivery, and overlapping-date student matching.
- **Dynamic `1080×1920` Story Cards**: Generated on-demand via `next/og` (`ImageResponse`) at `/api/og?id=<routeId>`, embedding each route's cover photo and category cost breakdown.
- **Zero-Config Local + Production Dual-Mode Storage**: Runs locally out of the box with auto-seeding `data/db.json`, and switches automatically to **PostgreSQL** (`DATABASE_URL`) when deployed on Vercel + Neon/Supabase.

---

## Run Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). No Docker, external database, or API keys are required for local development.

## Testing & CI

Automated unit tests use Node.js's built-in test runner (`node:test`) with zero extra test-framework dependencies, covering `.edu`/EU academic email validation, OTP lifecycle & lockout, Euro budget tier boundaries, safe summing, and category breakdowns.

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # eslint
npm test            # node --test tests/core.test.ts
npm run build       # next build
```

GitHub Actions (`.github/workflows/ci.yml`) runs all four checks on every push and pull request to `main`.

## Production Environment Variables & Readiness

See [.env.example](./.env.example) and [PRODUCTION_CHECKLIST.md](./PRODUCTION_CHECKLIST.md):

- `DATABASE_URL` — PostgreSQL connection string (Neon / Supabase / Railway). Tables & seed data are created automatically on first request.
- `SESSION_SECRET` — **Required in production:** random 32+ character secret for HMAC-signed session cookies & OTP hashes (`openssl rand -hex 32`).
- `ENFORCE_STRICT_PROD` — Set to `true` after configuring env vars to disable demo OTP responses and fail closed on weak/missing `SESSION_SECRET`.
- `SMTP_USER` / `SMTP_PASS` / `SMTP_HOST` / `SMTP_PORT` / `SMTP_FROM` *(Option A)* — Enables `.edu` OTP delivery via Gmail SMTP (`nodemailer`).
- `RESEND_API_KEY` / `RESEND_FROM_EMAIL` *(Option B)* — Enables `.edu` OTP delivery via Resend with a verified custom domain.

### Health Endpoint & Security Hardening

- `GET /api/health` — Non-secret readiness check reporting `prodReady`, `storage` (`postgres` / `json_local`), `dbConnected`, `emailConfigured`, `sessionSecretConfigured`, and `demoOtpDisabled`.
- `POST /api/auth/send-otp` — Composite per-email (`3 / 10 min`) and per-IP (`10 / 10 min`) rate limiting with `Retry-After` headers.
- `next.config.ts` — Security headers (`HSTS`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`).
