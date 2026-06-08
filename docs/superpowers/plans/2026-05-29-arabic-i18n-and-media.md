# Arabic i18n + Media Attachments Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (inline) or superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.
> **No git in this repo** — replace "commit" steps with a checkpoint: run `NODE_OPTIONS=--use-system-ca npx tsc --noEmit` and `NODE_OPTIONS=--use-system-ca npm test` and confirm both pass.

**Goal:** Add bilingual (Arabic default / English) RTL-aware UI, and per-tweet picture/video attachments stored locally with a mocked upload to X.

**Architecture:** Cookie-based locale (no URL routing/proxy). Typed dictionaries; `getServerT()` for server components, `useT()` for client. RTL + Arabic typography handled via scoped CSS overrides plus logical-property utility edits. Media descriptors are JSON stored in the existing `Tweet.mediaPaths` column, uploaded via a dedicated route to `public/uploads`, carried in the tweet payload.

**Tech Stack:** Next 16 (App Router, Turbopack), React 19, Prisma 7 + SQLite, Auth.js v5, Tailwind v4, date-fns, next/font (Amiri, IBM Plex Sans Arabic), Vitest.

**Build order:** Phase A (i18n) first so Phase B (media) UI uses `t` from the start.

---

## Phase A — Arabic / Bilingual i18n

### Task A1: i18n config + dictionaries

**Files:**
- Create: `src/lib/i18n/config.ts`
- Create: `src/lib/i18n/dictionaries/en.ts`
- Create: `src/lib/i18n/dictionaries/ar.ts`

- [ ] **Step 1: config.ts**
```ts
export const locales = ["ar", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "ar";
export const LOCALE_COOKIE = "locale";
export const dir: Record<Locale, "rtl" | "ltr"> = { ar: "rtl", en: "ltr" };
export function isLocale(v: string | undefined): v is Locale {
  return v === "ar" || v === "en";
}
```

- [ ] **Step 2: en.ts (canonical — its type drives ar.ts).** Plural keys are objects
keyed by Intl.PluralRules categories; the rest are strings. `{n}` etc. are interpolation slots.
```ts
export const en = {
  brand: { name: "x·threads", sub: "editorial desk", vol: "Vol. I · MMXXVI" },
  lang: { switchTo: "العربية", current: "English" },
  common: {
    cancel: "Cancel", save: "Save draft", saving: "Saving…", edit: "edit",
    delete: "delete", deleting: "…", beginThread: "Begin a thread",
    importMarkdown: "import markdown", timezone: "timezone", local: "local",
    untitled: "Untitled thread", confirmDelete: "Delete this thread? This cannot be undone.",
    tweets: { one: "{n} tweet", other: "{n} tweets" },
  },
  nav: {
    dashboard: "Dashboard", drafts: "Drafts", scheduled: "Scheduled",
    posted: "Posted", analytics: "Analytics",
    dept: { dashboard: "front page", drafts: "manuscript desk",
            scheduled: "galley", posted: "in print", analytics: "field reports" },
  },
  account: { subscriber: "subscriber", signOut: "sign out", notSignedIn: "not signed in" },
  masthead: { issue: "issue 01 / 2026 · 28 may" },
  dashboard: {
    section: "Front page", meta: "the state of the desk", status: "all quiet",
    drafts: "Drafts", scheduled: "Scheduled", posted: "Posted",
    blurb: { draft: "in revision", scheduled: "queued to publish", posted: "in print" },
    recent: "recent activity",
    emptyPre: "Nothing yet.", emptyOr: "or", emptyPost: ".",
    status: { draft: "draft", scheduled: "scheduled", posting: "posting",
              posted: "posted", failed: "failed" },
  },
  drafts: {
    section: "Drafts", meta: "manuscript desk · revised continuously",
    empty: { eyebrow: "empty desk", title: "The desk is clean.",
      body: "Begin a new thread, or paste a long-form note and let the editor divide it into tweets.",
      primary: "Begin a thread", secondary: "Import from markdown" },
    edited: "edited",
    colophon: { inHand: "drafts in hand", lastEdit: "last edit", charLimit: "character limit" },
  },
  scheduled: {
    section: "Scheduled", meta: "galley · awaiting publication",
    queued: "queued", galleyEmpty: "galley empty",
    empty: { eyebrow: "nothing queued", title: "No threads in the galley.",
      body: "Drafts you queue for publication appear here in chronological order, with the next departure at the top. Open a draft and hit Schedule to queue it.",
      primary: "Go to drafts" },
    colophon: { nextDeparture: "next departure", queued: "queued" },
    postNow: "post now", reschedule: "reschedule", unschedule: "unschedule",
    confirmPostNow: "Post this thread now?",
    countdown: { dueNow: "due now", inPrefix: "in {body}", overdue: "posting · overdue {body}" },
    postFailed: "Could not post the thread.",
  },
  posted: {
    section: "Posted", meta: "in print · published threads",
    inPrint: "in print", nothingInPrint: "nothing in print", published: "published",
    empty: { eyebrow: "nothing published", title: "No threads in print yet.",
      body: "Threads that publish to x.com appear here, most recent first, ready to drill into for analytics.",
      primary: "Begin a thread" },
    colophon: { inPrint: "in print", thisMonth: "this month" },
  },
  analytics: {
    section: "Analytics", meta: "field reports · post-publication",
    reporting: "reporting", noSignal: "no signal",
    empty: { eyebrow: "awaiting data", title: "No threads to measure yet.",
      body: "Once a thread is published, impressions, replies, and likes are reported here in plain numbers — no vanity dashboards.",
      primary: "Begin a thread" },
    col: { thread: "thread", impressions: "impr.", likes: "likes", replies: "replies",
           reposts: "reposts", bookmarks: "saves", engagement: "eng. rate" },
    refresh: "↻ refresh metrics", refreshing: "refreshing…",
    tw: "tw",
    colophon: { impressions: "impressions", engagements: "engagements", rate: "rate" },
  },
  import: {
    section: "Import", meta: "paste markdown · # heading = thread, --- = tweet",
    waiting: "waiting", ready: "ready", overLimit: "{n} over limit",
    source: "source",
    hintPre: "A line of only", hintMid: "breaks between tweets. A top-level",
    hintPost: "starts a new thread and becomes its title.",
    preview: "preview", thread: "thread", threads: "threads",
    nothingTitle: "Nothing to split yet.", nothingBody: "Paste markdown on the left.",
    untitledN: "Untitled thread {n}",
    stat: { threads: "threads", tweets: "tweets", overLimit: "over limit" },
    cancel: "cancel", importing: "Importing…",
    add: { one: "Add {n} draft", other: "Add {n} drafts" },
    failed: "Import failed. Please try again.",
    placeholder: `# A short essay in tweets

The opening hook goes here — strong, declarative, no hedging.

---

A second beat: the why or the contrast. Keep it tight.

---

The close: a question, a turn, a call.

# A second thread

Use another top-level "# heading" to start a separate thread.`,
  },
  editor: {
    compose: "Compose", revise: "Revise",
    metaCreate: "manuscript desk · new thread", metaEdit: "manuscript desk · editing draft",
    drafting: "drafting", overLimitStatus: "{n} over limit",
    titlePlaceholder: "Untitled thread",
    openingPlaceholder: "Write the opening tweet…", continuePlaceholder: "Continue the thread…",
    addTweet: "add tweet", remove: "remove", exceeds: "exceeds",
    stat: { tweets: "tweets", characters: "characters", overLimit: "over limit" },
    cancel: "cancel", schedule: "Schedule",
    couldNotSave: "Could not save the thread. Please try again.",
    scheduleHint: "Schedule this thread to auto-post",
    fixFirst: "Fix tweets over the limit first",
  },
  schedule: {
    eyebrow: "galley · schedule", title: "Set a departure.",
    body: "The thread auto-posts at this time. Times are in your local zone and stored as UTC.",
    dateTime: "date & time", confirm: "Schedule thread", scheduling: "Scheduling…",
    cancel: "cancel", invalid: "Pick a valid date and time.",
    future: "Choose a time in the future.", failed: "Could not schedule the thread.",
  },
  signin: {
    intro: "A workshop for drafting, scheduling, and measuring threads on x.com. Sign in with the X account you publish from.",
    signIn: "Sign in with X", signInMock: "Sign in with X (mock)",
    mockNote: "Mock mode is active — no real X API keys configured. A local test account will be used.",
  },
  media: {
    addPhotos: "add photo/video", remove: "remove", alt: "alt text",
    altPlaceholder: "Describe this media (alt text)",
    limitImages: "Up to 4 images per tweet.",
    videoOrImages: "A tweet can have images or one video — not both.",
    tooLarge: "File is too large.", badType: "Unsupported file type.",
    uploadFailed: "Upload failed. Try again.", uploading: "Uploading…",
  },
} as const;
export type Dictionary = typeof en;
export default en;
```

- [ ] **Step 3: ar.ts (typed to Dictionary — missing keys fail tsc).** Same shape, Arabic
values, Western digits preserved in interpolations.
```ts
import type { Dictionary } from "./en";
const ar: Dictionary = {
  brand: { name: "إكس·ثريدز", sub: "مكتب التحرير", vol: "المجلد الأول · ٢٠٢٦" },
  lang: { switchTo: "English", current: "العربية" },
  common: {
    cancel: "إلغاء", save: "حفظ المسودة", saving: "جارٍ الحفظ…", edit: "تحرير",
    delete: "حذف", deleting: "…", beginThread: "ابدأ سلسلة",
    importMarkdown: "استيراد ماركداون", timezone: "المنطقة الزمنية", local: "محلي",
    untitled: "سلسلة بلا عنوان", confirmDelete: "حذف هذه السلسلة؟ لا يمكن التراجع.",
    tweets: { one: "تغريدة {n}", other: "{n} تغريدات" },
  },
  nav: {
    dashboard: "لوحة التحكم", drafts: "المسودات", scheduled: "المجدولة",
    posted: "المنشورة", analytics: "التحليلات",
    dept: { dashboard: "الصفحة الأولى", drafts: "مكتب المخطوطات",
            scheduled: "قيد الإعداد", posted: "في المطبعة", analytics: "تقارير ميدانية" },
  },
  account: { subscriber: "المشترك", signOut: "تسجيل الخروج", notSignedIn: "غير مسجّل" },
  masthead: { issue: "العدد ٠١ / ٢٠٢٦ · ٢٨ مايو" },
  dashboard: {
    section: "الصفحة الأولى", meta: "حالة المكتب", status: "كل شيء هادئ",
    drafts: "المسودات", scheduled: "المجدولة", posted: "المنشورة",
    blurb: { draft: "قيد المراجعة", scheduled: "بانتظار النشر", posted: "في المطبعة" },
    recent: "النشاط الأخير",
    emptyPre: "لا شيء بعد.", emptyOr: "أو", emptyPost: ".",
    status: { draft: "مسودة", scheduled: "مجدولة", posting: "جارٍ النشر",
              posted: "منشورة", failed: "فشلت" },
  },
  drafts: {
    section: "المسودات", meta: "مكتب المخطوطات · مراجعة مستمرة",
    empty: { eyebrow: "مكتب فارغ", title: "المكتب نظيف.",
      body: "ابدأ سلسلة جديدة، أو الصق نصًا طويلًا ودع المحرر يقسّمه إلى تغريدات.",
      primary: "ابدأ سلسلة", secondary: "استيراد من ماركداون" },
    edited: "حُرّرت",
    colophon: { inHand: "مسودات قيد العمل", lastEdit: "آخر تحرير", charLimit: "حد الأحرف" },
  },
  scheduled: {
    section: "المجدولة", meta: "قيد الإعداد · بانتظار النشر",
    queued: "في الطابور", galleyEmpty: "لا شيء مجدول",
    empty: { eyebrow: "لا شيء في الطابور", title: "لا سلاسل قيد الإعداد.",
      body: "تظهر هنا المسودات التي تجدولها للنشر بترتيب زمني، مع الأقرب موعدًا في الأعلى. افتح مسودة واضغط جدولة.",
      primary: "إلى المسودات" },
    colophon: { nextDeparture: "الموعد القادم", queued: "في الطابور" },
    postNow: "انشر الآن", reschedule: "إعادة جدولة", unschedule: "إلغاء الجدولة",
    confirmPostNow: "نشر هذه السلسلة الآن؟",
    countdown: { dueNow: "حان الموعد", inPrefix: "بعد {body}", overdue: "جارٍ النشر · متأخر {body}" },
    postFailed: "تعذّر نشر السلسلة.",
  },
  posted: {
    section: "المنشورة", meta: "في المطبعة · سلاسل منشورة",
    inPrint: "في المطبعة", nothingInPrint: "لا شيء في المطبعة", published: "نُشرت",
    empty: { eyebrow: "لا شيء منشور", title: "لا سلاسل في المطبعة بعد.",
      body: "تظهر هنا السلاسل التي تُنشر على إكس، الأحدث أولًا، جاهزة للتحليل.",
      primary: "ابدأ سلسلة" },
    colophon: { inPrint: "في المطبعة", thisMonth: "هذا الشهر" },
  },
  analytics: {
    section: "التحليلات", meta: "تقارير ميدانية · بعد النشر",
    reporting: "قيد التقرير", noSignal: "لا إشارة",
    empty: { eyebrow: "بانتظار البيانات", title: "لا سلاسل لقياسها بعد.",
      body: "بمجرد نشر سلسلة، تُعرض هنا مرات الظهور والردود والإعجابات بأرقام واضحة — دون لوحات مظهرية.",
      primary: "ابدأ سلسلة" },
    col: { thread: "السلسلة", impressions: "ظهور", likes: "إعجابات", replies: "ردود",
           reposts: "إعادات", bookmarks: "حفظ", engagement: "معدل التفاعل" },
    refresh: "↻ تحديث المقاييس", refreshing: "جارٍ التحديث…",
    tw: "تغ",
    colophon: { impressions: "مرات الظهور", engagements: "التفاعلات", rate: "المعدل" },
  },
  import: {
    section: "استيراد", meta: "الصق ماركداون · # عنوان = سلسلة، --- = تغريدة",
    waiting: "بالانتظار", ready: "جاهز", overLimit: "{n} تتجاوز الحد",
    source: "المصدر",
    hintPre: "سطر يحتوي فقط على", hintMid: "يفصل بين التغريدات. وعنوان من المستوى الأعلى",
    hintPost: "يبدأ سلسلة جديدة ويصبح عنوانها.",
    preview: "معاينة", thread: "سلسلة", threads: "سلاسل",
    nothingTitle: "لا شيء لتقسيمه بعد.", nothingBody: "الصق ماركداون على اليمين.",
    untitledN: "سلسلة بلا عنوان {n}",
    stat: { threads: "سلاسل", tweets: "تغريدات", overLimit: "تتجاوز الحد" },
    cancel: "إلغاء", importing: "جارٍ الاستيراد…",
    add: { one: "أضف مسودة {n}", other: "أضف {n} مسودات" },
    failed: "فشل الاستيراد. حاول مجددًا.",
    placeholder: `# مقالة قصيرة في تغريدات

الافتتاحية الجاذبة هنا — قوية ومباشرة دون تردد.

---

فكرة ثانية: السبب أو المقارنة. اجعلها موجزة.

---

الخاتمة: سؤال، أو تحوّل، أو دعوة.

# سلسلة ثانية

استخدم عنوانًا آخر من المستوى الأعلى "# عنوان" لبدء سلسلة منفصلة.`,
  },
  editor: {
    compose: "تأليف", revise: "تنقيح",
    metaCreate: "مكتب المخطوطات · سلسلة جديدة", metaEdit: "مكتب المخطوطات · تحرير مسودة",
    drafting: "قيد الكتابة", overLimitStatus: "{n} تتجاوز الحد",
    titlePlaceholder: "سلسلة بلا عنوان",
    openingPlaceholder: "اكتب التغريدة الافتتاحية…", continuePlaceholder: "تابع السلسلة…",
    addTweet: "أضف تغريدة", remove: "إزالة", exceeds: "تتجاوز",
    stat: { tweets: "تغريدات", characters: "أحرف", overLimit: "تتجاوز الحد" },
    cancel: "إلغاء", schedule: "جدولة",
    couldNotSave: "تعذّر حفظ السلسلة. حاول مجددًا.",
    scheduleHint: "جدولة هذه السلسلة للنشر التلقائي",
    fixFirst: "صحّح التغريدات المتجاوزة للحد أولًا",
  },
  schedule: {
    eyebrow: "قيد الإعداد · جدولة", title: "حدّد موعد النشر.",
    body: "تُنشر السلسلة تلقائيًا في هذا الوقت. الأوقات بمنطقتك المحلية وتُخزَّن بتوقيت UTC.",
    dateTime: "التاريخ والوقت", confirm: "جدولة السلسلة", scheduling: "جارٍ الجدولة…",
    cancel: "إلغاء", invalid: "اختر تاريخًا ووقتًا صحيحين.",
    future: "اختر وقتًا في المستقبل.", failed: "تعذّرت جدولة السلسلة.",
  },
  signin: {
    intro: "ورشة لصياغة وجدولة وقياس السلاسل على إكس. سجّل الدخول بحساب إكس الذي تنشر منه.",
    signIn: "تسجيل الدخول عبر إكس", signInMock: "تسجيل الدخول عبر إكس (تجريبي)",
    mockNote: "الوضع التجريبي مُفعّل — لا مفاتيح API حقيقية. سيُستخدم حساب اختبار محلي.",
  },
  media: {
    addPhotos: "أضف صورة/فيديو", remove: "إزالة", alt: "نص بديل",
    altPlaceholder: "صف هذه الوسائط (نص بديل)",
    limitImages: "حتى ٤ صور لكل تغريدة.",
    videoOrImages: "يمكن أن تحوي التغريدة صورًا أو فيديو واحدًا — لا كليهما.",
    tooLarge: "الملف كبير جدًا.", badType: "نوع ملف غير مدعوم.",
    uploadFailed: "فشل الرفع. حاول مجددًا.", uploading: "جارٍ الرفع…",
  },
};
export default ar;
```

- [ ] **Step 4: Checkpoint** — `npx tsc --noEmit`. Expected: PASS (ar satisfies Dictionary).

---

### Task A2: format helpers (Western digits always) + tests

**Files:**
- Create: `src/lib/i18n/format.ts`
- Test: `src/lib/i18n/format.test.ts`

- [ ] **Step 1: failing test**
```ts
import { describe, it, expect } from "vitest";
import { formatNumber, formatDate } from "./format";

describe("i18n format", () => {
  it("uses Western digits in both locales", () => {
    expect(formatNumber(1234, "ar")).toBe("1,234");
    expect(formatNumber(1234, "en")).toBe("1,234");
  });
  it("formats dates with Western digits and localized month", () => {
    const d = new Date("2026-05-28T10:00:00Z");
    expect(formatDate(d, "d MMM yyyy", "en")).toMatch(/28/);
    const ar = formatDate(d, "d MMM yyyy", "ar");
    expect(ar).toMatch(/28/);          // Western digit retained
    expect(ar).not.toMatch(/[٠-٩]/);   // no Arabic-Indic digits
  });
});
```
- [ ] **Step 2: run** `npm test -- format` → FAIL (module missing).
- [ ] **Step 3: implement**
```ts
import { format } from "date-fns";
import { ar as arLocale, enUS } from "date-fns/locale";
import type { Locale } from "./config";

const dfns = { ar: arLocale, en: enUS };
const nf = new Intl.NumberFormat("en-US");

export function formatNumber(n: number, _locale: Locale): string {
  return nf.format(n);
}

// date-fns ar locale localizes month names; force Western digits afterward.
const arabicIndic = /[٠-٩]/g;
const map: Record<string, string> = { "٠":"0","١":"1","٢":"2","٣":"3","٤":"4","٥":"5","٦":"6","٧":"7","٨":"8","٩":"9" };
export function formatDate(date: Date, fmt: string, locale: Locale): string {
  const s = format(date, fmt, { locale: dfns[locale] });
  return s.replace(arabicIndic, (d) => map[d]);
}
```
- [ ] **Step 4: run** `npm test -- format` → PASS.
- [ ] **Step 5: checkpoint** tsc.

---

### Task A3: translation function `t` + plurals + tests

**Files:**
- Create: `src/lib/i18n/translate.ts`
- Test: `src/lib/i18n/translate.test.ts`

- [ ] **Step 1: failing test**
```ts
import { describe, it, expect } from "vitest";
import { makeT } from "./translate";
import en from "./dictionaries/en";
import ar from "./dictionaries/ar";

describe("makeT", () => {
  it("looks up nested keys", () => {
    expect(makeT(en, "en")("nav.drafts")).toBe("Drafts");
  });
  it("interpolates vars", () => {
    expect(makeT(en, "en")("import.overLimit", { n: 3 })).toBe("3 over limit");
  });
  it("selects plural form by count (en)", () => {
    const t = makeT(en, "en");
    expect(t("common.tweets", { n: 1 })).toBe("1 tweet");
    expect(t("common.tweets", { n: 5 })).toBe("5 tweets");
  });
  it("selects plural form by count (ar)", () => {
    const t = makeT(ar, "ar");
    expect(t("common.tweets", { n: 1 })).toContain("تغريدة");
    expect(t("common.tweets", { n: 3 })).toContain("تغريدات");
  });
  it("returns the key when missing", () => {
    expect(makeT(en, "en")("does.not.exist")).toBe("does.not.exist");
  });
});
```
- [ ] **Step 2: run** → FAIL.
- [ ] **Step 3: implement** — when the resolved value is an object with plural-category keys and `n` is provided, pick via `Intl.PluralRules`.
```ts
import type { Locale } from "./config";

type Vars = Record<string, string | number>;

function lookup(dict: unknown, key: string): unknown {
  return key.split(".").reduce<unknown>(
    (o, k) => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined),
    dict,
  );
}

function interpolate(s: string, vars?: Vars): string {
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
}

export function makeT(dict: unknown, locale: Locale) {
  const pr = new Intl.PluralRules(locale);
  return function t(key: string, vars?: Vars): string {
    let val = lookup(dict, key);
    if (val && typeof val === "object" && vars && typeof vars.n === "number") {
      const forms = val as Record<string, string>;
      const cat = pr.select(vars.n);
      val = forms[cat] ?? forms.other ?? Object.values(forms)[0];
    }
    if (typeof val !== "string") return key;
    return interpolate(val, vars);
  };
}
export type TFunc = ReturnType<typeof makeT>;
```
- [ ] **Step 4: run** → PASS. **Step 5:** checkpoint tsc.

---

### Task A4: server helpers + client provider

**Files:**
- Create: `src/lib/i18n/server.ts`
- Create: `src/lib/i18n/context.tsx`

- [ ] **Step 1: server.ts**
```ts
import { cookies } from "next/headers";
import { defaultLocale, isLocale, LOCALE_COOKIE, dir, type Locale } from "./config";
import en from "./dictionaries/en";
import ar from "./dictionaries/ar";
import { makeT } from "./translate";

const dicts = { en, ar };
export function getDictionary(locale: Locale) { return dicts[locale]; }

export async function getLocale(): Promise<Locale> {
  const c = await cookies();
  const v = c.get(LOCALE_COOKIE)?.value;
  return isLocale(v) ? v : defaultLocale;
}

export async function getServerT() {
  const locale = await getLocale();
  return { t: makeT(dicts[locale], locale), locale, dir: dir[locale] };
}
```
- [ ] **Step 2: context.tsx**
```tsx
"use client";
import { createContext, useContext, useMemo } from "react";
import { dir as dirMap, type Locale } from "./config";
import { makeT, type TFunc } from "./translate";

type Ctx = { t: TFunc; locale: Locale; dir: "rtl" | "ltr" };
const I18nContext = createContext<Ctx | null>(null);

export function I18nProvider({
  locale, dictionary, children,
}: { locale: Locale; dictionary: unknown; children: React.ReactNode }) {
  const value = useMemo<Ctx>(
    () => ({ t: makeT(dictionary, locale), locale, dir: dirMap[locale] }),
    [dictionary, locale],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useT(): Ctx {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useT must be used within I18nProvider");
  return ctx;
}
```
- [ ] **Step 3:** checkpoint tsc.

---

### Task A5: locale cookie action + LanguageToggle

**Files:**
- Create: `src/lib/i18n/actions.ts`
- Create: `src/components/language-toggle.tsx`

- [ ] **Step 1: actions.ts**
```ts
"use server";
import { cookies } from "next/headers";
import { isLocale, LOCALE_COOKIE } from "./config";

export async function setLocale(locale: string) {
  if (!isLocale(locale)) return;
  const c = await cookies();
  c.set(LOCALE_COOKIE, locale, { path: "/", maxAge: 60 * 60 * 24 * 365 });
}
```
- [ ] **Step 2: language-toggle.tsx** — shows the *other* language; clicking switches.
```tsx
"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n/context";
import { setLocale } from "@/lib/i18n/actions";

export function LanguageToggle() {
  const { locale, t } = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const next = locale === "ar" ? "en" : "ar";
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(async () => { await setLocale(next); router.refresh(); })}
      className="font-mono text-[11px] tracking-wide text-ink-muted hover:text-vermilion transition-colors disabled:opacity-50"
    >
      {t("lang.switchTo")}
    </button>
  );
}
```
- [ ] **Step 3:** checkpoint tsc.

---

### Task A6: root layout — Arabic fonts, lang/dir, provider, metadata

**Files:** Modify `src/app/layout.tsx`

- [ ] **Step 1:** add Arabic fonts and wire locale. Replace file contents:
```tsx
import type { Metadata } from "next";
import { Geist, Geist_Mono, Fraunces, Amiri, IBM_Plex_Sans_Arabic } from "next/font/google";
import "./globals.css";
import { getLocale, getDictionary } from "@/lib/i18n/server";
import { dir as dirMap } from "@/lib/i18n/config";
import { I18nProvider } from "@/lib/i18n/context";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], style: ["normal", "italic"] });
const amiri = Amiri({ variable: "--font-amiri", subsets: ["arabic"], weight: ["400", "700"] });
const plexAr = IBM_Plex_Sans_Arabic({ variable: "--font-plex-ar", subsets: ["arabic"], weight: ["300","400","500","600","700"] });

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const d = getDictionary(locale);
  return { title: `${d.brand.name} · ${d.brand.sub}`, description: d.signin.intro };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale();
  const dictionary = getDictionary(locale);
  return (
    <html
      lang={locale}
      dir={dirMap[locale]}
      className={`${geistSans.variable} ${geistMono.variable} ${fraunces.variable} ${amiri.variable} ${plexAr.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-paper text-ink">
        <div className="grain" aria-hidden />
        <I18nProvider locale={locale} dictionary={dictionary}>{children}</I18nProvider>
      </body>
    </html>
  );
}
```
- [ ] **Step 2: checkpoint** — `NODE_OPTIONS=--use-system-ca npx tsc --noEmit` (font fetch needs system CA). Expected PASS.

---

### Task A7: RTL + Arabic typography CSS

**Files:** Modify `src/app/globals.css`

- [ ] **Step 1:** add to `@theme inline` the Arabic font vars, then append override block at end of file:
```css
/* append after existing @theme/.eyebrow rules */
:root { --font-arabic-display: var(--font-amiri); --font-arabic-sans: var(--font-plex-ar); }

[lang="ar"] body { font-family: var(--font-arabic-sans); }
[lang="ar"] .font-display { font-family: var(--font-arabic-display); }
/* Arabic has no italics and no cased letters */
[lang="ar"] .italic { font-style: normal; }
[lang="ar"] .font-display { font-style: normal; }
/* Eyebrows: drop uppercase + tracking that break Arabic shaping */
[lang="ar"] .eyebrow {
  font-family: var(--font-arabic-sans);
  text-transform: none;
  letter-spacing: 0;
  font-size: 12px;
}
/* Numerals: render any embedded Arabic (e.g. month names) cleanly; digits stay Latin */
[lang="ar"] .numerals { font-family: var(--font-arabic-sans); }
/* Inline uppercase/tracking utilities used ad hoc */
[lang="ar"] .uppercase { text-transform: none; }
[lang="ar"] [class*="tracking-"] { letter-spacing: 0; }
```
- [ ] **Step 2: checkpoint** — start dev server (detached), load `/signin`, confirm Arabic renders with Amiri headline, no italics, eyebrow not uppercased. (Visual check.)

---

### Task A8: translate Sidebar + add toggle + logical RTL classes

**Files:** Modify `src/components/Sidebar.tsx`

- [ ] **Step 1:** Make `nav` use keys instead of literals, call `useT()`, swap directional classes, add `<LanguageToggle/>` in the footer.
  - Add imports: `import { useT } from "@/lib/i18n/context";` and `import { LanguageToggle } from "@/components/language-toggle";`
  - Replace nav data with key refs:
    ```ts
    const nav = [
      { href: "/", key: "dashboard", n: "01" },
      { href: "/drafts", key: "drafts", n: "02" },
      { href: "/scheduled", key: "scheduled", n: "03" },
      { href: "/posted", key: "posted", n: "04" },
      { href: "/analytics", key: "analytics", n: "05" },
    ] as const;
    ```
  - In the component: `const { t } = useT();`
  - Brand: `t("brand.vol")`, headline keep glyph `x·threads` but render via `t("brand.name")` split is fine to hardcode the glyph; sub = `t("brand.sub")`.
  - "Begin a thread" → `t("common.beginThread")`.
  - Nav label → `t(\`nav.${key}\`)`, department → `t(\`nav.dept.${key}\`)`.
  - "import markdown" → `t("common.importMarkdown")`; "subscriber" → `t("account.subscriber")`; "sign out" → `t("account.signOut")`; "not signed in" → `t("account.notSignedIn")`.
  - **Logical RTL:** `border-r` → `border-e`; the active bar `absolute left-0` → `absolute start-0`.
  - Add before the closing of the subscriber block:
    ```tsx
    <div className="mt-4"><LanguageToggle /></div>
    ```
- [ ] **Step 2: checkpoint** tsc; visual check sidebar in both locales.

---

### Task A9: Masthead — translate issue line, accept translated props

**Files:** Modify `src/components/Masthead.tsx`

- [ ] **Step 1:** Masthead is a server-usable component but takes props; it renders the hardcoded `issue 01 / 2026 · 28 may`. Make it a client component using `useT()` for that one line, OR accept an `issue` prop. Simplest: make it use `useT`.
  - Add `"use client";` at top and `import { useT } from "@/lib/i18n/context";`
  - In component: `const { t } = useT();` and replace the eyebrow text with `{t("masthead.issue")}`.
  - `text-right` → `text-end`.
  - `section`, `meta`, `status.label` are already passed in — callers will pass translated strings (Tasks A11/A12).
- [ ] **Step 2:** checkpoint tsc.

---

### Task A10: ColophonRow + EmptyState directional fixes

**Files:** Modify `src/components/ColophonRow.tsx`, `src/components/EmptyState.tsx`

- [ ] **Step 1: ColophonRow** — labels/values already passed in (callers translate). Fix divider: `absolute -left-4` → `absolute -start-4`.
- [ ] **Step 2: EmptyState** — content passed in (callers translate). Fix ornament position `-left-14` → `-start-14`. Keep glyph ornaments.
- [ ] **Step 3:** checkpoint tsc.

---

### Task A11: translate server pages

**Files:** Modify `src/app/(app)/page.tsx`, `drafts/page.tsx`, `scheduled/page.tsx`, `posted/page.tsx`, `analytics/page.tsx`, `src/app/signin/page.tsx`

For each: add `const { t, locale } = await getServerT();` (import from `@/lib/i18n/server`), replace literal strings with `t(...)` per the dictionary keys, and replace `date-fns` `format`/`formatDistanceToNow` calls with the locale.

- [ ] **Dashboard** (`(app)/page.tsx`):
  - `sections` use keys: drafts/scheduled/posted → `t("dashboard.drafts"|...)`, blurb → `t("dashboard.blurb.draft"|...)`.
  - Masthead: `section={t("dashboard.section")}` `meta={t("dashboard.meta")}` `status={{dot:"rest",label:t("dashboard.status")}}`.
  - "recent activity" → `t("dashboard.recent")`. Empty line → `t("dashboard.emptyPre")` + links `t("common.beginThread")` / `t("common.importMarkdown")` joined with `t("dashboard.emptyOr")` and `t("dashboard.emptyPost")`.
  - Status chip `{t.status}` → `t(\`dashboard.status.${t_.status}\`)` (rename loop var to avoid clash with `t`).
  - `formatDistanceToNow(t.updatedAt, { addSuffix: true, locale: locale==="ar"?arLocale:enUS })` — import `{ ar as arLocale, enUS } from "date-fns/locale"`.
  - `ml-3` on status eyebrow → `ms-3`.
- [ ] **Drafts:** Masthead section/meta via `t("drafts.section"|"drafts.meta")`. EmptyState props via `t("drafts.empty.*")` and `primary={{href:"/compose",label:t("drafts.empty.primary")}}`, `secondary={{href:"/import",label:t("drafts.empty.secondary")}}`. Row `metaLabel`→`t("drafts.edited")`, `metaValue` via `formatDistanceToNow(..., {locale})`. Colophon labels via `t("drafts.colophon.*")`; charLimit value stays `"280"`.
- [ ] **Scheduled:** Masthead section/meta `t("scheduled.section"|"scheduled.meta")`; status label `rows.length ? t("scheduled.queued") : t("scheduled.galleyEmpty")`. EmptyState via `t("scheduled.empty.*")`. Colophon `t("scheduled.colophon.*")`, timezone label `t("common.timezone")` value `t("common.local")`. Pass `locale` down to `ScheduledList` for date formatting and pass translated action labels (Task A12).
- [ ] **Posted:** section/meta `t("posted.*")`; status `rows.length ? t("posted.inPrint") : t("posted.nothingInPrint")`. EmptyState `t("posted.empty.*")`. Row `metaLabel` `t("posted.published")`, value `formatDate(t.postedAt, "d MMM yyyy", locale)`. Colophon `t("posted.colophon.*")`, timezone via common.
- [ ] **Analytics:** section/meta `t("analytics.*")`; status `rows.length? t("analytics.reporting"): t("analytics.noSignal")`. EmptyState `t("analytics.empty.*")`. Pass `locale` + column labels + refresh labels + `tw` label to `AnalyticsTable` (Task A12). Colophon `t("analytics.colophon.*")`, values via `formatNumber(totals.*, locale)`.
- [ ] **Signin** (`src/app/signin/page.tsx`): add `const { t } = await getServerT();`. vol → `t("brand.vol")`, sub → `t("brand.sub")`, intro → `t("signin.intro")`, button → `useMockX ? t("signin.signInMock") : t("signin.signIn")`, mock note → `t("signin.mockNote")`. (Page is async server component already.)
- [ ] **Checkpoint:** tsc + build.

---

### Task A12: translate client components

**Files:** Modify `src/components/thread-editor.tsx`, `tweet-card.tsx`, `thread-list.tsx`, `scheduled-list.tsx`, `analytics-table.tsx`, `schedule-dialog.tsx`

Each gets `const { t } = useT();` (import `useT` from `@/lib/i18n/context`). Replace literals:

- [ ] **thread-editor:** Masthead section `mode==="create"?t("editor.compose"):t("editor.revise")`, meta create/edit, status `stats.over>0?{dot:"pending",label:t("editor.overLimitStatus",{n:stats.over})}:{dot:"rest",label:t("editor.drafting")}`. title placeholder `t("editor.titlePlaceholder")`. add-tweet `t("editor.addTweet")` (and `ml-[5rem]`→`ms-[5rem]`). stats labels `t("editor.stat.*")`. error `t("editor.couldNotSave")`. cancel `t("common.cancel")`. save button `saving?t("common.saving"):t("common.save")`. schedule button `saving?t("common.saving"):t("editor.schedule")`, title attr `canSave?t("editor.scheduleHint"):t("editor.fixFirst")`. (Pass `t` to TweetCard placeholders or let TweetCard use its own `useT`.)
- [ ] **tweet-card:** `useT()`. placeholders `index===0?t("editor.openingPlaceholder"):t("editor.continuePlaceholder")`. `exceeds`→`t("editor.exceeds")`, `remove`→`t("editor.remove")`. (`uppercase tracking` handled by CSS.)
- [ ] **thread-list:** confirm text `t("common.confirmDelete")`; `edit`→`t("common.edit")`; delete `busy?t("common.deleting"):t("common.delete")`. The row `metaLabel`/`metaValue` arrive already translated from pages. Tweet count text: change ThreadRow rendering — pages currently pass `tweetCount`; render `t("common.tweets",{n:row.tweetCount})` instead of the inline `tweet/tweets` ternary. (Keep `metaLabel` generic.)
- [ ] **scheduled-list:** `useT()`, accept new prop `locale`. countdown helper: replace literal `"due now"`, `"in …"`, `"posting · overdue …"` with `t("scheduled.countdown.dueNow")`, `t("scheduled.countdown.inPrefix",{body})`, `t("scheduled.countdown.overdue",{body})`. tweet count → `t("common.tweets",{n})`. buttons → `t("scheduled.postNow"|"reschedule"|"unschedule")`, busy `t("common.deleting")`. confirm → `t("scheduled.confirmPostNow")`. post fail alert → `body?.error ?? t("scheduled.postFailed")`.
- [ ] **analytics-table:** accept props `labels` (column labels), `refreshLabel`, `refreshingLabel`, `twLabel`, `locale` from the page (server passes translated strings) OR use `useT()` directly (simpler — it's a client component). Use `useT()`: COLUMNS labels from `t("analytics.col.*")`, refresh `t("analytics.refresh")`/`t("analytics.refreshing")`, `tw`→`t("analytics.tw")`, numbers via `formatNumber(x, locale)`, dates via `formatDate(...)`.
- [ ] **schedule-dialog:** `useT()`. eyebrow/title/body/dateTime via `t("schedule.*")`, buttons `t("schedule.cancel"|"confirm"|"scheduling")`, errors `t("schedule.invalid"|"future")`, server error fallback `t("schedule.failed")`.
- [ ] **import page:** `useT()`. All literals → `t("import.*")`, placeholder → `t("import.placeholder")`, plural add button → `t("import.add",{n:stats.threadCount})`, preview count `t("import.preview")` + `t("import.thread"|"import.threads")`, stat labels, cancel, error. `mr-2` on error is symmetric-ish; change to `me-2`. `ml-2` on "exceeds" → `me-2`.
- [ ] **Checkpoint:** tsc + build + `npm test`.

---

### Task A13: i18n manual verification

- [ ] Start dev server detached (`NODE_OPTIONS=--use-system-ca npm run dev`, backgrounded).
- [ ] Load app: default is Arabic, `<html dir="rtl">`, sidebar on the right, headings in Amiri, eyebrows not uppercased, numbers as 123.
- [ ] Click language toggle → switches to English LTR; toggle back persists via cookie on reload.
- [ ] Spot-check each page + the composer + schedule dialog in both locales. No raw keys visible (e.g. `nav.drafts`).

---

## Phase B — Media Attachments

### Task B1: media lib + tests

**Files:**
- Create: `src/lib/media.ts`
- Test: `src/lib/media.test.ts`

- [ ] **Step 1: failing test**
```ts
import { describe, it, expect } from "vitest";
import { mediaTypeForMime, canAdd, parseMedia, serializeMedia, MAX_IMAGES, type MediaItem } from "./media";

const img = (id: string): MediaItem => ({ id, path: `/uploads/${id}.jpg`, type: "image", mime: "image/jpeg", name: "a.jpg", size: 10, altText: "" });
const vid: MediaItem = { id: "v", path: "/uploads/v.mp4", type: "video", mime: "video/mp4", name: "v.mp4", size: 99, altText: "" };

describe("media", () => {
  it("maps mime to type", () => {
    expect(mediaTypeForMime("image/png")).toBe("image");
    expect(mediaTypeForMime("image/gif")).toBe("gif");
    expect(mediaTypeForMime("video/mp4")).toBe("video");
    expect(mediaTypeForMime("text/plain")).toBeNull();
  });
  it("allows up to 4 images then blocks", () => {
    const four = [img("1"), img("2"), img("3"), img("4")];
    expect(canAdd([img("1")], "image")).toBe(true);
    expect(canAdd(four, "image")).toBe(false);
    expect(four.length).toBe(MAX_IMAGES);
  });
  it("blocks mixing video with images and vice versa", () => {
    expect(canAdd([img("1")], "video")).toBe(false);
    expect(canAdd([vid], "image")).toBe(false);
    expect(canAdd([vid], "video")).toBe(false);
  });
  it("round-trips json and tolerates garbage", () => {
    const items = [img("1")];
    expect(parseMedia(serializeMedia(items))).toEqual(items);
    expect(parseMedia(null)).toEqual([]);
    expect(parseMedia("not json")).toEqual([]);
  });
});
```
- [ ] **Step 2: run** → FAIL. **Step 3: implement**
```ts
export type MediaType = "image" | "video" | "gif";
export type MediaItem = {
  id: string; path: string; type: MediaType; mime: string;
  name: string; size: number; altText: string;
};

export const MAX_IMAGES = 4;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;

export const MIME_EXT: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif",
  "video/mp4": "mp4", "video/quicktime": "mov",
};
export const ACCEPT = Object.keys(MIME_EXT).join(",");

export function mediaTypeForMime(mime: string): MediaType | null {
  if (mime === "image/gif") return "gif";
  if (mime.startsWith("image/") && mime in MIME_EXT) return "image";
  if (mime.startsWith("video/") && mime in MIME_EXT) return "video";
  return null;
}

export function maxBytesFor(type: MediaType): number {
  return type === "image" ? MAX_IMAGE_BYTES : MAX_VIDEO_BYTES;
}

// x.com rule: up to 4 images, OR exactly one video/gif, never mixed.
export function canAdd(existing: MediaItem[], adding: MediaType): boolean {
  if (existing.some((m) => m.type === "video" || m.type === "gif")) return false;
  if (adding === "video" || adding === "gif") return existing.length === 0;
  return existing.filter((m) => m.type === "image").length < MAX_IMAGES;
}

export function serializeMedia(items: MediaItem[]): string | null {
  return items.length ? JSON.stringify(items) : null;
}

export function parseMedia(json: string | null | undefined): MediaItem[] {
  if (!json) return [];
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? (v as MediaItem[]) : [];
  } catch { return []; }
}
```
- [ ] **Step 4: run** → PASS. **Step 5:** checkpoint tsc.

---

### Task B2: extend validation + tests

**Files:** Modify `src/lib/validation.ts`; Test add to `src/lib/validation.test.ts`

- [ ] **Step 1: failing test** (append)
```ts
import { tweetInputSchema } from "./validation";
it("accepts a tweet with media", () => {
  const r = tweetInputSchema.safeParse({ text: "hi", media: [
    { id:"1", path:"/uploads/1.jpg", type:"image", mime:"image/jpeg", name:"a.jpg", size:10, altText:"" }]});
  expect(r.success).toBe(true);
});
it("rejects bad media type", () => {
  const r = tweetInputSchema.safeParse({ text: "hi", media: [{ id:"1", path:"x", type:"audio", mime:"x", name:"x", size:1, altText:"" }]});
  expect(r.success).toBe(false);
});
```
- [ ] **Step 2:** add a `mediaItemSchema` and attach to `tweetInputSchema`:
```ts
const mediaItemSchema = z.object({
  id: z.string(), path: z.string(), type: z.enum(["image","video","gif"]),
  mime: z.string(), name: z.string(), size: z.number(), altText: z.string().default(""),
});
export const tweetInputSchema = z.object({
  text: z.string().trim().min(1, "Tweet cannot be empty"),
  media: z.array(mediaItemSchema).max(4).optional(),
});
```
- [ ] **Step 3: run** `npm test -- validation` → PASS. **Step 4:** checkpoint tsc.

---

### Task B3: upload route

**Files:** Create `src/app/api/uploads/route.ts`

- [ ] **Step 1:** implement (auth-gated, writes to `public/uploads`):
```ts
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { NextRequest } from "next/server";
import { badRequest, getSessionUserId, unauthorized } from "@/lib/api";
import { mediaTypeForMime, maxBytesFor, MIME_EXT, type MediaItem } from "@/lib/media";

export async function POST(request: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return unauthorized();

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return badRequest("No file");

  const type = mediaTypeForMime(file.type);
  if (!type) return badRequest("Unsupported file type");
  if (file.size > maxBytesFor(type)) return badRequest("File is too large");

  const id = randomUUID();
  const ext = MIME_EXT[file.type];
  const dir = path.join(process.cwd(), "public", "uploads");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, `${id}.${ext}`), Buffer.from(await file.arrayBuffer()));

  const item: MediaItem = {
    id, path: `/uploads/${id}.${ext}`, type, mime: file.type,
    name: file.name, size: file.size, altText: "",
  };
  return Response.json({ media: item }, { status: 201 });
}
```
- [ ] **Step 2:** add `/uploads/` to `.gitignore`. **Step 3:** checkpoint tsc + build.

---

### Task B4: persist media in thread routes + cleanup

**Files:** Modify `src/app/api/threads/route.ts`, `src/app/api/threads/[id]/route.ts`

- [ ] **Step 1:** create helper `src/lib/media-files.ts` for disk cleanup:
```ts
import { unlink } from "node:fs/promises";
import path from "node:path";
import { parseMedia } from "@/lib/media";

export async function deleteMediaFiles(mediaJsons: (string | null)[]) {
  const paths = mediaJsons.flatMap((j) => parseMedia(j).map((m) => m.path));
  await Promise.all(paths.map((p) =>
    unlink(path.join(process.cwd(), "public", p)).catch(() => {})));
}
```
- [ ] **Step 2:** POST `/api/threads` — when creating tweets, store media:
  `create: tweets.map((t,i)=>({ position:i, text:t.text, mediaPaths: serializeMedia(t.media ?? []) }))`
  (import `serializeMedia`).
- [ ] **Step 3:** PATCH `/api/threads/[id]` — before `deleteMany`, read existing tweets' `mediaPaths`; after building the new set, delete files present in old but absent in new. Then recreate tweets with `mediaPaths: serializeMedia(t.media ?? [])`. Implementation:
```ts
// inside the transaction, before deleteMany:
const old = await tx.tweet.findMany({ where: { threadId: id }, select: { mediaPaths: true } });
// ...after computing `tweets` (new):
const newPaths = new Set(tweets.flatMap((t)=> (t.media ?? []).map((m)=>m.path)));
const orphans = old.map(o=>o.mediaPaths).filter(Boolean)
  .flatMap(j=>parseMedia(j)).filter(m=>!newPaths.has(m.path)).map(m=>m.path);
// delete orphan files after the tx commits (collect and call deleteMediaFiles)
```
  (Carry `orphans` out of the transaction and call `deleteMediaFiles(orphans.map(p=>JSON.stringify([{path:p}])))` — or simpler, give `deleteMediaFiles` a `deletePaths(string[])` sibling. Add:)
```ts
export async function deletePaths(paths: string[]) {
  await Promise.all(paths.map((p)=> unlink(path.join(process.cwd(),"public",p)).catch(()=>{})));
}
```
- [ ] **Step 4:** DELETE `/api/threads/[id]` — before `prisma.thread.delete`, read tweets' mediaPaths and `await deleteMediaFiles(...)`.
- [ ] **Step 5:** checkpoint tsc + build.

---

### Task B5: TweetCard media UI

**Files:** Modify `src/components/tweet-card.tsx`

- [ ] **Step 1:** extend props: `media: MediaItem[]`, `onMediaChange: (m: MediaItem[]) => void`. Add a hidden file input + thumbnails + alt inputs + remove. Use `useT()` for labels and `canAdd`/`ACCEPT` from `@/lib/media`. On file pick: for each file, `canAdd(current, mediaTypeForMime(file.type))` then POST to `/api/uploads` (multipart), append returned descriptor; show `media.uploading`/error states. Render `<img>` for image/gif, `<video controls>` for video. Each item has an alt-text `<input>` updating `altText`.
  - Key code:
    ```tsx
    const { t } = useT();
    const fileRef = useRef<HTMLInputElement>(null);
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState<string | null>(null);
    async function onPick(files: FileList | null) {
      if (!files) return; setErr(null); setBusy(true);
      let next = [...media];
      for (const file of Array.from(files)) {
        const ty = mediaTypeForMime(file.type);
        if (!ty) { setErr(t("media.badType")); continue; }
        if (!canAdd(next, ty)) { setErr(ty==="image"?t("media.limitImages"):t("media.videoOrImages")); continue; }
        if (file.size > maxBytesFor(ty)) { setErr(t("media.tooLarge")); continue; }
        const fd = new FormData(); fd.append("file", file);
        const res = await fetch("/api/uploads", { method:"POST", body: fd });
        if (!res.ok) { setErr(t("media.uploadFailed")); continue; }
        const { media: item } = await res.json(); next = [...next, item];
      }
      setBusy(false); onMediaChange(next);
      if (fileRef.current) fileRef.current.value = "";
    }
    ```
  - Add an "add photo/video" button (under the textarea controls) that triggers `fileRef.current?.click()`, disabled while `busy`.
- [ ] **Step 2:** checkpoint tsc.

---

### Task B6: thread-editor media state + payload

**Files:** Modify `src/components/thread-editor.tsx`

- [ ] **Step 1:** extend `Item` to `{ key: string; text: string; media: MediaItem[] }`. `makeItem(text, media=[])`. Initialize from a new optional prop `initialMedia?: MediaItem[][]` (parallel to `initialTweets`). Update `update`/`add`/`remove` to preserve media. Add `setMedia(key, media)` passed to TweetCard. In `persist()`, payload tweets include `media: i.media`. Pass `media`/`onMediaChange` to `<TweetCard>`.
- [ ] **Step 2:** Modify `src/app/(app)/threads/[id]/page.tsx` to pass `initialMedia={thread.tweets.map(t=>parseMedia(t.mediaPaths))}` (import `parseMedia`).
- [ ] **Step 3:** checkpoint tsc + build.

---

### Task B7: media badge in lists

**Files:** Modify `src/components/thread-list.tsx` and the pages that build `ThreadRow`

- [ ] **Step 1:** add optional `mediaCount?: number` to `ThreadRow`; if `>0`, render a small `📎 {n}` chip near the tweet count.
- [ ] **Step 2:** in drafts/posted pages, compute `mediaCount: t.tweets.reduce((s,tw)=>s+parseMedia(tw.mediaPaths).length,0)` (these pages already `include` tweets). Scheduled page builds `ScheduledRow` — add the same optional field + chip in `scheduled-list.tsx`.
- [ ] **Step 3:** checkpoint tsc + build.

---

### Task B8: posting with media (mock now, real stubbed)

**Files:** Modify `src/lib/x/mock.ts`, `src/lib/x/post-thread.ts`

- [ ] **Step 1:** `mockPostThread` signature unchanged; add a `console.log` of media counts per tweet for visibility (read from caller). Simpler: in `post-thread.ts` `postViaMock`, log `parseMedia(tweet.mediaPaths).length`.
- [ ] **Step 2:** in `postViaApi` (real path, untested without keys) add a clearly-marked block: for each tweet, if it has media, `// TODO(real X): upload via client.v1.uploadMedia and pass media:{media_ids}`. Load `parseMedia(tweet.mediaPaths)`; keep current text-posting working. Do NOT call real upload (no keys). Add `mediaPaths` to the `select`/type used by post-thread (extend `ThreadWithTweets` tweets to include `mediaPaths: string | null`).
- [ ] **Step 3:** checkpoint tsc.

---

### Task B9: media manual verification

- [ ] Dev server detached. Compose a thread; attach 1–4 images → 5th is blocked with `media.limitImages`. Remove one, add a video → images blocked (`media.videoOrImages`). Add alt text. Save draft.
- [ ] Reopen the draft → media + alt text persist (thumbnails render). Remove a media item, save → file deleted from `public/uploads`.
- [ ] Delete the thread → its files removed from disk.
- [ ] `post-now` (mock) → succeeds; dev log shows media count. Media badge shows in drafts/posted lists.
- [ ] Confirm all media UI strings appear translated in both locales.

---

## Final verification (both phases)

- [ ] `NODE_OPTIONS=--use-system-ca npx tsc --noEmit` → clean.
- [ ] `NODE_OPTIONS=--use-system-ca npm test` → all pass (existing 20 + new format/translate/media/validation tests).
- [ ] `NODE_OPTIONS=--use-system-ca npm run build` → success.
- [ ] Manual smoke per A13 + B9.
- [ ] Update `README.md` (note bilingual Arabic/RTL UI + media attachments) and memory.
```
```

## Self-review notes
- Spec coverage: i18n (config/dicts/format/t/server/context/actions/toggle/layout/css/sweep/verify) and media (lib/validation/upload/persist+cleanup/UI/editor/badge/post/verify) each map to tasks above.
- No placeholders: all core modules have full code; sweep tasks give exact key mappings.
- Type consistency: `MediaItem`, `canAdd`, `parseMedia`, `serializeMedia`, `makeT`/`TFunc`, `getServerT`, `useT` names are consistent across tasks.
