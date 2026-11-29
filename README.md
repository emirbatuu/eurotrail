# EuroTrail — Field Notes & Student Budget Routes Across Europe

EuroTrail is a full-stack European student budget travel & route-sharing PWA built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, and **Leaflet**. Verified university students share stop-by-stop itineraries with itemized Euro receipts, ISIC/ESNcard discount tips, price check-ins, and overlapping-date travel buddy matching.

## Key Features

- **14 Pre-Seeded European Student Itineraries** across 20+ countries (`€84`–`€386`), covering every budget tier (`Under €100`, `€100–€200`, `€200–€350`, `€350+`).
- **Explore Feed + Interactive Europe Atlas**: Instant filtering by budget tier, country, duration, student card perks (`ISIC`, `ESNcard`, `Youth <26`, `Free Perks`), and keyword — with a **List / Europe Map** switcher and **Side-by-Side Comparison** (up to 3 routes).
- **Interactive Multi-Day Route Builder & Editor**: SSR-safe Leaflet maps, OpenStreetMap Nominatim place search + map click coordinate picker, live Euro total & category breakdown, and 1-click **Fork & Customize**.
- **Receipt Verification & Trip Estimator**: Verified student field check-ins (*"Prices still accurate"*), 1–4 traveler group & spending-style budget simulator, and 1-click Google/Apple Maps directions + printable pocket PDF guide.
- **Verified `.edu` OTP Auth & Travel Buddy Match**: Academic email validation, HMAC-SHA256 signed `httpOnly` sessions, optional Resend email delivery (with local/demo OTP fallback), and overlapping-date student matching.
- **Dynamic `1080×1920` Instagram Story Cards**: Generated on-demand via `next/og` (`ImageResponse`) at `/api/og?id=<routeId>`, embedding each route's cover photo and category cost breakdown.
- **Zero-Config Local + Production Dual-Mode Storage**: Runs locally out of the box with auto-seeding `data/db.json`, and upgrades seamlessly to **PostgreSQL** (`DATABASE_URL`) when deployed on Vercel + Neon/Supabase.

## Run Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). No Docker, external database, or API keys are required for local development.

## Production Environment Variables

See [.env.example](./.env.example):

- `DATABASE_URL` — PostgreSQL connection string (Neon / Supabase / Railway). Tables & seed data are created automatically on first request.
- `SESSION_SECRET` — Random 32+ byte secret for HMAC-signed session cookies (`openssl rand -hex 32`).
- `RESEND_API_KEY` *(optional)* — Enables real `.edu` OTP email delivery via Resend.
- `RESEND_FROM_EMAIL` *(optional)* — Verified sender address (e.g., `EuroTrail <noreply@eurotrail.eu>`).
