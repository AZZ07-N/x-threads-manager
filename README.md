# X Threads Manager

A local web app for a small team to draft, schedule, analyze, and bulk-import
**x.com** threads. Each teammate signs in with their own X account.

> **Status:** feature-complete MVP (Slices 1–5) plus a **bilingual Arabic/English
> UI** (RTL, Arabic-first) and **per-tweet image/video attachments**. Auth,
> persistence, the composer, drafts, and bulk import work; threads can be
> scheduled and are auto-posted by an in-process background worker; posted
> threads report (currently mock) analytics. Remaining work is wiring real X API
> keys (real posting + media upload).

## Stack

- **Next.js 16** (App Router, Turbopack) + **React 19** + **TypeScript**
- **Prisma 7** + **SQLite** via the `better-sqlite3` driver adapter
- **Auth.js v5** (X OAuth 2.0; falls back to a mock provider with no keys)
- **Zod** validation · **twitter-text** weighted counting · **dnd-kit** reorder
- **Vitest** for unit tests · Tailwind CSS v4 (custom "editorial desk" theme)
- **Bilingual (Arabic default / English)** via a cookie-based locale: typed
  dictionaries in `src/lib/i18n/`, `getServerT()` (server) / `useT()` (client),
  RTL + Arabic typography (Amiri + IBM Plex Sans Arabic) via scoped CSS. Numbers
  always render in Western digits (123). Toggle is in the sidebar.
- **Image/video attachments** per tweet (`src/lib/media.ts`): up to 4 images or
  one video/GIF, uploaded via `/api/uploads` to `public/uploads/` and stored as
  JSON on each tweet (`Tweet.mediaPaths`). Upload to X is mocked until keys exist.

The background poster runs **in-process**: `src/instrumentation.ts` starts
`src/lib/scheduler.ts` via Next's `register()` hook (no custom server needed
under Turbopack). It polls every 30s for due scheduled threads, claims each with
a conditional `UPDATE` (SQLite is single-writer), reply-chains the tweets, and
refreshes posted-thread metrics every 5 minutes. All posting/metrics go through
`src/lib/x/` which is mockable via `USE_MOCK_X`.

## Getting started

This machine needs `NODE_OPTIONS=--use-system-ca` on npm/next commands so the
registry and Google Fonts fetch over the system CA store.

```bash
# 1. Configure environment
cp .env.example .env            # AUTH_SECRET etc. are pre-filled for dev

# 2. Install + create the SQLite database
NODE_OPTIONS=--use-system-ca npm install
NODE_OPTIONS=--use-system-ca npx prisma migrate dev

# 3. Run
NODE_OPTIONS=--use-system-ca npm run dev
```

Open http://localhost:3000. With `USE_MOCK_X=1` (the default), click **Sign in
with X (mock)** to get a local test session — no real X API keys required.

## Mock mode vs. real X

`USE_MOCK_X=1` (or a blank `X_CLIENT_ID`) keeps the app fully usable before you
have X API keys: sign-in uses a local mock user and posting/metrics will be
stubbed. When you obtain keys from developer.x.com (a paid tier is required for
posting), set `X_CLIENT_ID` / `X_CLIENT_SECRET` and `USE_MOCK_X=0`.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server (run detached — a closed stdout pipe crashes it) |
| `npm run build` | Production build |
| `npm test` | Vitest unit tests |
| `npm run prisma:migrate` | Create/apply a migration |
| `npm run db:studio` | Browse the database |

## Security notes

`prisma/dev.db` holds OAuth tokens and is git-ignored — never commit it. For any
shared deployment, use disk encryption. `.env` is git-ignored; only
`.env.example` is committed.
