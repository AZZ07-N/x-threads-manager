export const locales = ["ar", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "ar";
export const LOCALE_COOKIE = "locale";
export const dir: Record<Locale, "rtl" | "ltr"> = { ar: "rtl", en: "ltr" };
export function isLocale(v: string | undefined): v is Locale {
  return v === "ar" || v === "en";
}
