import { format } from "date-fns";
import { ar as arLocale, enUS } from "date-fns/locale";
import type { Locale } from "./config";

const dfns = { ar: arLocale, en: enUS };
const nf = new Intl.NumberFormat("en-US");

/** Always Western digits (123), in both locales — per product decision. */
export function formatNumber(n: number, _locale: Locale): string {
  return nf.format(n);
}

// date-fns' ar locale localizes month names but may emit Arabic-Indic digits;
// force them back to Western so numbers stay 123.
const arabicIndic = /[٠-٩]/g;
const digitMap: Record<string, string> = {
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
  "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
};
export function formatDate(date: Date, fmt: string, locale: Locale): string {
  const s = format(date, fmt, { locale: dfns[locale] });
  return s.replace(arabicIndic, (d) => digitMap[d]);
}
