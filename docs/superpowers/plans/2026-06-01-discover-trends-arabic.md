# Discover — World Trends → Arabic Drafts (Design + Plan)

**Date:** 2026-06-01
**Status:** Design complete — awaiting approval to implement
**Feature area:** X Threads Manager — content discovery

## Context

The user wants to ride global momentum: scan what's trending worldwide, take the
top threads, and turn them into Arabic drafts they can edit, schedule, and post.
This adds a content-discovery front end to an app that today only drafts/schedules
threads the user writes themselves.

Like the rest of the app, it is **mock-first** so it runs with no API keys today,
and it reuses the existing draft-creation pipeline so generated content flows
straight into the normal draft → schedule → post lifecycle.

## Locked decisions (from brainstorming)

| Question | Decision |
|---|---|
| What the "10" are | Find a representative **existing** thread per trend and **translate it to Arabic**, landed as **review-first drafts** with **source attribution** ("مترجم عن @handle"). Never auto-posted. |
| Trends source | **Mock now, real X later** — behind the existing `isMockX` gate (real: `client.v1.trendsByPlace(1)` + X search, both paid). |
| Translation engine | **No AI / no new dependency now** — a deterministic **mock `translateToArabic()`** behind a new `USE_MOCK_TRANSLATE` gate; real engine swapped in later. |
| Trigger | **Both** — Milestone 1: on-demand Discover page; Milestone 2: scheduled daily scan. |

## Honest caveats (must stay visible to the user)

1. **Placeholder Arabic until a real engine is wired.** In mock mode the "Arabic"
   is a deterministic, visibly-tagged placeholder (`[ترجمة] …`), not real
   translation. A real engine (DeepL / Google / Azure Translate, or an LLM) must
   be wired into the `realTranslateToArabic` stub before the feature is useful in
   production. The `[ترجمة]` tag + the fact that drafts require manual review
   before posting prevent accidental posting of placeholder text.
2. **Real trends + thread search need the paid X tier** ($100/mo+). The mock makes
   the whole pipeline runnable today; the real branch is unverifiable without keys.
3. **ToS / attribution.** Translating someone else's thread and posting it is
   misattribution unless credited. Every draft carries a trailing attribution
   tweet ("مترجم عن @handle — URL") and is created as a **draft only** — the user
   reviews/edits before any posting. The attribution tweet is editable/removable.
4. **M2 ownership** uses a single configured `DISCOVER_USER_ID` (the app is
   effectively single-tenant today); multi-user opt-in is a later migration.

## Architecture

Mirrors the established pattern: every external call has a mock branch behind a
gate, pure logic is separated from I/O, and drafts are created via the existing
`/api/threads/import` route (no migration, no new write path for M1).

### Module layout

```
src/lib/x/fetch-trends.ts     # fetchTrends(): isMockX ? mock : v1.trendsByPlace(1)
src/lib/x/find-thread.ts      # findTopThread(query, trendName): isMockX ? mock : v2.search
src/lib/translate/index.ts    # translateToArabic() + isMockTranslate gate + real stub (TODO)
src/lib/translate/mock.ts     # deterministic mockTranslateToArabic() (+ mock.test.ts)
src/lib/discover/rank.ts      # selectTopTrends() — PURE (+ rank.test.ts)
src/lib/discover/attribute.ts # buildAttributionLine() — PURE (+ attribute.test.ts)
src/lib/discover/pipeline.ts  # runDiscoverPipeline() — orchestrates I/O; createDiscoverDrafts() for M2
src/app/api/discover/scan/route.ts   # POST /api/discover/scan (auth-guarded)
src/app/(app)/discover/page.tsx      # "use client" page, mirrors import/page.tsx
```

Pure logic (`rank`, `attribute`, `translate/mock`) is unit-tested; the I/O
orchestrator (`pipeline.ts`) and the route are validated via mock e2e — same
testing convention as `auto-dm.ts` / `post-thread.ts`.

### Config / gating

`.env.example` additions (mirrors `USE_MOCK_X` / `X_CLIENT_ID`):
```
TRANSLATE_API_KEY=""        # blank → mock translator
USE_MOCK_TRANSLATE="1"      # force mock placeholder Arabic
DISCOVER_USER_ID=""         # (M2) local user id owning scheduled drafts; blank disables M2 scan
```
```ts
// src/lib/translate/index.ts
export const isMockTranslate =
  process.env.USE_MOCK_TRANSLATE === "1" || !process.env.TRANSLATE_API_KEY;
```
Server-only; never `NEXT_PUBLIC_`. Trends/search reuse the existing `isMockX`
(they're X-backed), so no new flag for them. **Read
`node_modules/next/dist/docs/01-app/02-guides/environment-variables.md` before
adding env vars** (per AGENTS.md).

### Key shapes

```ts
export type TrendResult = { name: string; query: string; tweetVolume: number | null };

export type DiscoverCandidate = {
  trendName: string;
  tweetVolume: number | null;
  source: { handle: string; tweetUrl: string; originalText: string[] };
  translatedTweets: string[];   // same length as originalText
  attributionLine: string;      // "مترجم عن @handle — <url>"
};
```
The scan route returns `{ candidates: DiscoverCandidate[] }`. Each selected
candidate maps to an import payload:
`{ title: trendName, tweets: [...translatedTweets, attributionLine] }`.

### Mock data (deterministic, offline)

- **`fetchTrends` mock**: a fixed list of ~15 world trends with descending
  `tweetVolume` (covers tech/news/sport/culture so ranking is exercised).
- **`findTopThread` mock**: hashes `trendName` (same djb2 hash as `mock.ts`) to
  pick one of ~5 English template threads (3–4 tweets), substituting the trend
  name; returns a deterministic `mockuser_N` handle + `tweetUrl`.
- **`mockTranslateToArabic`**: pure, deterministic. Prefixes each tweet with
  `[ترجمة] ` and maps each English word via a word-hash into a fixed ~50-word
  Arabic vocab pool (same word → same Arabic word). Length-preserving so tweet
  validation is representative. Incoherent on purpose, and unmistakably a
  placeholder.

### Data flow (M1)

```
/discover (idle) → click "Scan trends" → POST /api/discover/scan
  → getSessionUserId() guard
  → runDiscoverPipeline():
      fetchTrends() → selectTopTrends(_, 10) [pure]
      → Promise.all(findTopThread per trend), drop nulls (per-item try/catch, log & continue)
      → translateToArabic(all source texts in one batch), re-partition per candidate
      → buildAttributionLine(handle, url) per candidate [pure]
  → { candidates }
page: preview (all pre-checked) → user (de)selects → "Add N drafts"
  → POST /api/threads/import { threads: selected.map(...) }  [REUSED route]
  → router.push("/drafts")
```

### Route

`POST /api/discover/scan` (POST, not GET — a real-mode scan incurs API cost and
must not be browser-prefetched/cached). Auth-guarded via `getSessionUserId()`;
no body; returns `{ candidates }` 200, or `{ error }` 500 on pipeline failure.
**No new draft-write code** — creation reuses `POST /api/threads/import`.

### UI (mirrors `src/app/(app)/import/page.tsx`)

`"use client"`, `useT()`. States: idle → scanning → results → saving → redirect.
Masthead + "Scan trends" button; two-column results (candidate list w/ checkbox,
trend name, volume, source handle + ↗ link | Arabic preview w/ per-tweet char
count + the attribution tweet); footer stat boxes (trends found / selected /
tweets); "Add N drafts" button (disabled unless selection > 0) → import route →
`/drafts`. A small `mockNote` + `tosNote` line surface the caveats in-app.

### Navigation + i18n

- `src/components/Sidebar.tsx`: append `{ href: "/discover", key: "discover", n: "06" }`.
- `en.ts` + `ar.ts` (lockstep, `Dictionary` type): add `nav.discover`,
  `nav.dept.discover`, and a `discover.*` block (section/meta/scan/scanning/
  preview/source/volume/stat.*/nothing*/mockNote/tosNote/failed/saveFailed, and
  `add: { one, other }` — **`{one, other}` only, matching the existing
  `import.add`**, since `makeT` falls back to `other` for Arabic plural categories).

## Milestone 1 — tasks (TDD where pure)

1. Env + `translate/index.ts` gate + `translate/mock.ts` + **mock.test.ts** (determinism, length, `[ترجمة]` prefix).
2. `discover/rank.ts` `selectTopTrends` + **rank.test.ts** (volume desc, null=0, stable ties, limit, fewer-than-limit).
3. `discover/attribute.ts` `buildAttributionLine` + **attribute.test.ts** (prefix, @handle, URL verbatim).
4. `x/fetch-trends.ts` (mock list + real `v1.trendsByPlace(1)` stub, `isMockX` branch).
5. `x/find-thread.ts` (mock template generator + real `v2.search` stub, `isMockX` branch).
6. `discover/pipeline.ts` `runDiscoverPipeline()` (orchestrate, batch-translate, per-item error isolation).
7. `POST /api/discover/scan` route (auth guard, calls pipeline).
8. i18n keys (en + ar) + Sidebar nav entry.
9. `discover/page.tsx` (scan → preview → select → import → /drafts).
10. Full suite + build + **mock e2e** (below).

## Milestone 2 — scheduled daily scan (built on M1)

- `pipeline.ts` `createDiscoverDrafts()`: reads `DISCOVER_USER_ID` (skip+log if
  unset/invalid), runs `runDiscoverPipeline()`, **dedups by trend title within a
  24h window** (so daily-recurring trends like #Bitcoin don't pile up), caps the
  batch (e.g. 5), creates drafts directly via `prisma.$transaction` (scheduler has
  no session — that's why it bypasses the HTTP route, with explicit user-exists check).
- `scheduler.ts`: add `discoverTimer` + `discoveringTrends` guard + a
  `DISCOVER_TICK_MS = 24h` tick that calls `createDiscoverDrafts()`. **Do NOT run
  on boot** (would create drafts on every restart) and add the hot-reload clear.

## Verification (mock e2e, runs today)

With `USE_MOCK_X=1` + `USE_MOCK_TRANSLATE=1` (defaults when keys absent):
1. `NODE_OPTIONS=--use-system-ca npm run dev` (detached); sign in via mock.
2. Sidebar shows "Discover" (06); `/discover` renders idle.
3. Click "Scan trends" → ~10 pre-checked candidates with mock handles, volumes, links.
4. Preview shows `[ترجمة]`-prefixed Arabic + the `مترجم عن @mockuser_N — …` attribution tweet.
5. Deselect a few → stat updates → "Add N drafts" → redirect to `/drafts` → N new threads (titles = trend names), each opens in the editor with translated tweets + attribution.
6. `npm test` green (new pure-fn tests); `npx tsc --noEmit` clean; `NODE_OPTIONS=--use-system-ca npm run build` compiles; `/api/discover/scan` appears in the route list.
7. (M2) set `DISCOVER_USER_ID`, temporarily shorten the tick, confirm drafts created once + deduped on a second run.

## Out of scope (YAGNI)

- A real translation engine (stub + TODO only).
- Real X trends/search wiring beyond a typed stub (needs paid keys).
- Caching scan results; a dedicated "discovered" drafts view; multi-user M2 ownership.
