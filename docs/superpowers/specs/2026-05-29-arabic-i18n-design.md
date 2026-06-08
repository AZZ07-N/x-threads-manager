# Arabic / Bilingual (i18n) Support — Design

**Date:** 2026-05-29
**Project:** X Threads Manager

## Goal

Make the web app fully usable in **Arabic**, with English kept as a secondary
language behind a toggle. Default language is **Arabic** (RTL). Numbers always
render in **Western digits (123)**, never Arabic-Indic (٠١٢٣).

## Decisions (confirmed with user)

- **Bilingual + toggle**, not Arabic-only. Full i18n with a language switcher.
- **Default locale = Arabic.** First visit is Arabic/RTL; user can switch to English.
- **Western digits everywhere** (counters, dates, char counts, analytics).
- **Adapt typography to Arabic** — swap to quality Arabic typefaces and replace
  Latin-only treatments (italic display, UPPERCASE letter-spaced eyebrows) with
  Arabic-appropriate equivalents.

## Approach

Cookie-based locale (no URL routing, no `proxy.ts` changes — this Next 16 setup
deliberately guards via layout, not proxy). A `locale` cookie holds `ar | en`.
A server helper reads it and sets `<html lang dir>`. A toggle writes the cookie
via a server action and refreshes. Chosen over URL-routed `[lang]` segments
(too much churn for an internal tool) and `next-intl` (dependency risk on
bleeding-edge Next 16, still wants URL routing).

## Components / Structure

### `src/lib/i18n/`
- **`config.ts`** — `locales = ["ar","en"] as const`, `defaultLocale = "ar"`,
  `dir: Record<Locale,"rtl"|"ltr"> = { ar:"rtl", en:"ltr" }`, `Locale` type.
- **`dictionaries/en.ts`** — the canonical nested dictionary; its type is the
  source of truth (`export type Dictionary = typeof en`).
- **`dictionaries/ar.ts`** — `const ar: Dictionary = {...}` so a missing key is a
  **compile error** (guarantees nothing is left untranslated).
- **`server.ts`** — `getLocale()` (reads cookie, falls back to default),
  `getDictionary(locale)`, and `getServerT()` → `{ t, locale, dir }` for **server**
  components.
- **`context.tsx`** — `"use client"` `I18nProvider` (fed `locale` + `dictionary`
  by the root layout) and `useT()` → `{ t, locale, dir }` for **client** components.
- **`t` function** — shared key-lookup with `{var}` interpolation. For count
  strings it selects a plural form via `Intl.PluralRules("ar")` (Arabic has
  zero/one/two/few/many/other); the dictionary stores the needed forms.
- **`format.ts`** — `formatNumber(n, locale)` (always Western digits via
  `Intl.NumberFormat("en")`) and `formatDate(date, fmt, locale)` (date-fns with
  the `ar` locale for month names, forced Western digits).

### `src/app/layout.tsx`
- Load Arabic fonts via `next/font/google`: **Amiri** (editorial Naskh serif →
  display/headings) and **IBM Plex Sans Arabic** (body/UI). Keep **Geist Mono**
  for Western digits, **Geist Sans** + **Fraunces** for English.
- Expose all as CSS variables on `<html>`. Set `lang={locale}` and `dir={dir}`.
- Wrap `children` in `I18nProvider` with the resolved dictionary.
- `generateMetadata` localizes the document title.

### Typography / RTL via scoped CSS (`globals.css`)
Keep components clean by overriding under `[lang="ar"]` instead of per-component
conditionals:
- Swap `--font-display` → Amiri and `--font-sans`/eyebrow font → IBM Plex Sans Arabic.
- `.eyebrow` under `ar`: remove `text-transform: uppercase` and `letter-spacing`
  (both break connected Arabic letters); use weight/size for emphasis instead.
- `.font-display`, `.italic` under `ar`: `font-style: normal` (Arabic has no italics).
- `.numerals` under `ar`: use the Arabic sans so any embedded Arabic (month names)
  renders, while Western digits still display correctly.

### Directional utilities (per-component edits)
Convert physical → logical where direction matters; leave symmetric classes
(`px-`, `py-`, `gap-`) alone:
- `border-r → border-e` (Sidebar), `text-right → text-end`, `text-left → text-start`,
  `ml-[5rem] → ms-[5rem]`, `absolute left-0 → start-0`, `pl-/pr- → ps-/pe-`,
  `-left-14 → -start-14` (EmptyState ornament).
- Flip the few directional glyphs (e.g. `▶` schedule indicator) under RTL.

### Language switcher
Small `العربية / English` toggle in the Sidebar footer (and on `/signin`).
Server action sets the `locale` cookie and refreshes. New component
`src/components/language-toggle.tsx` + action in `src/lib/i18n/actions.ts`.

## Translation surface (all strings → dictionaries)
Sidebar (nav labels + departments, "Begin a thread", "import markdown",
"subscriber", "sign out", "not signed in", brand sub-line), Masthead (issue line
+ each page's section/meta/status), all pages (dashboard, drafts, scheduled,
posted, analytics, import, compose, threads/[id]), components (thread-editor,
tweet-card, thread-list, scheduled-list, analytics-table, schedule-dialog,
EmptyState content passed by pages, ColophonRow labels), signin page, metadata.

Counts ("N tweets", "queued", etc.) use the plural-aware `t`.

## Data flow
1. Request → root layout calls `getLocale()` (cookie) → picks dictionary.
2. `<html lang dir>` set; CSS applies Arabic typography + RTL.
3. Server components use `getServerT()`; client components use `useT()` via the provider.
4. Toggle → server action sets cookie → `router.refresh()` re-renders in the new locale.

## Error handling
- Unknown/missing cookie → `defaultLocale` ("ar").
- `t` with an unknown key → returns the key string (visible, non-crashing) — but
  the typed `ar` dictionary should prevent this at build time.

## Testing
- Unit-test `t` (interpolation + Arabic plural selection) and `formatDate`/
  `formatNumber` (Western digits in both locales) with Vitest.
- Type safety: `ar.ts` typed as `Dictionary` makes untranslated keys fail `tsc`.
- Manual: load app (Arabic/RTL by default), toggle to English (LTR), verify
  headings/eyebrows render correctly in both, numbers stay 123, dates localize.

## Out of scope
- Per-user persisted language preference in the DB (cookie is sufficient).
- Translating user-authored thread content (stays as typed).
- URL-based locale routing / SEO hreflang.
