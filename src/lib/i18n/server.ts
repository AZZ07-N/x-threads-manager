import { cookies } from "next/headers";
import {
  defaultLocale,
  isLocale,
  LOCALE_COOKIE,
  dir,
  type Locale,
} from "./config";
import en from "./dictionaries/en";
import ar from "./dictionaries/ar";
import { makeT } from "./translate";

const dicts = { en, ar };

export function getDictionary(locale: Locale) {
  return dicts[locale];
}

export async function getLocale(): Promise<Locale> {
  const c = await cookies();
  const v = c.get(LOCALE_COOKIE)?.value;
  return isLocale(v) ? v : defaultLocale;
}

/** Translation bundle for server components. */
export async function getServerT() {
  const locale = await getLocale();
  return { t: makeT(dicts[locale], locale), locale, dir: dir[locale] };
}
