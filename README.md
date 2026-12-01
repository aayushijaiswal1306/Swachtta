# Swachtta — Community Problem Reporting & Resolution System

> **"Report Problems. Unite Communities. Build a Cleaner Tomorrow."**

Swachtta is a full-stack, mobile-first civic cleanliness and infrastructure reporting platform built with **React, TypeScript, Vite, Tailwind CSS, Leaflet, Recharts, Dexie (IndexedDB), PWA, and Supabase**.

---

## Three Distinct Portals

1. **Citizen Portal (`#13845B` Green)** — Public landing page, problem reporting (with GPS/map pin & photo upload), offline drafting with auto-sync, `SW-####` complaint tracking, community priority voting, and Level 2 resolution verification.
2. **Municipal Officer Console (`#3187D5` Blue)** — Data-dense administrative control centre with a dedicated left sidebar, Incoming Complaints review queue, approval/rejection, Field Officer assignment with SLA deadlines, overdue escalation monitor, monthly/area/category analytics, and recurring hotspot detection.
3. **Field Officer App (`#F39C32` Orange)** — Mobile-optimized task-list application showing only complaints assigned to the logged-in Field Officer, with status updates, before/after photo uploads, and resolution submission.

---

## Technology Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form, Zod
- **Maps & Charts:** Leaflet + react-leaflet (OpenStreetMap), Recharts (`ResponsiveContainer`)
- **Offline & PWA:** Dexie.js (IndexedDB), `vite-plugin-pwa` (Workbox service worker)
- **Icons:** `lucide-react`
- **Backend:** Supabase (Auth, PostgreSQL, RLS, Triggers, SQL Views, Storage, Realtime, Edge Functions, `pg_cron`)

---

## Local Setup Instructions

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (optional for Demo Mode)
cp .env.example .env

# 3. Run development server (runs in Demo Mode automatically if Supabase keys are absent)
npm run dev

# 4. Run tests & production build
npm run typecheck
npm test
npm run build
```

### Environment Variables

| Variable | Description | Default |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Your Supabase project URL | — |
| `VITE_SUPABASE_ANON_KEY` | Your Supabase public anon key (never use service-role key here) | — |
| `VITE_DEMO_MODE` | Set `true` to run with local IndexedDB + seed data without Supabase | `true` when credentials absent |

### Demo Accounts (when `VITE_DEMO_MODE=true`)

- **Citizen:** `citizen@swachtta.in` (one-click login on `/login`)
- **Municipal Officer:** `municipal@swachtta.in` (one-click login on `/login`)
- **Field Officer:** `field@swachtta.in` (one-click login on `/login`)

---

## Supabase Setup

All backend SQL and Edge Function files are in the `/supabase` directory:

1. Create a new Supabase project.
2. In **SQL Editor**, run the scripts in order:
   - `supabase/001_schema.sql` — Tables, enums, indexes, and `SW-####` sequence.
   - `supabase/002_triggers_and_functions.sql` — Auto-profile trigger, `SW-####` code generator, notification triggers, and vote-threshold priority escalation.
   - `supabase/003_views.sql` — Area-wise, category-wise, monthly, status tally, and recurring problem SQL views.
   - `supabase/004_rls_and_storage.sql` — Row Level Security policies and `complaint-photos` storage bucket policies.
3. Deploy the Edge Function:
   ```bash
   supabase functions deploy escalate-overdue
   ```
4. Enable `pg_cron` and `pg_net` in Supabase Extensions, then run `supabase/005_cron.sql` (replacing `<PROJECT_REF>` and `<SERVICE_ROLE_KEY>`).
5. Provision Municipal Officer and Field Officer accounts by updating their `role` in `public.profiles` via the Supabase Dashboard (citizens cannot self-assign officer roles).

---

## Vercel Deployment

1. Push this repository to GitHub.
2. Import the repository in [Vercel](https://vercel.com).
3. Framework Preset: **Vite** (`npm run build`, output directory `dist`).
4. Add environment variables in Vercel Project Settings:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_DEMO_MODE` (`false` for production Supabase, or `true` for live demo)
5. `vercel.json` is included for SPA client-side routing rewrites.
