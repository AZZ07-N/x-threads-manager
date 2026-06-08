"use client";

import { createContext, useContext, useMemo } from "react";
import { dir as dirMap, type Locale } from "./config";
import { makeT, type TFunc } from "./translate";

type Ctx = { t: TFunc; locale: Locale; dir: "rtl" | "ltr" };

const I18nContext = createContext<Ctx | null>(null);

export function I18nProvider({
  locale,
  dictionary,
  children,
}: {
  locale: Locale;
  dictionary: unknown;
  children: React.ReactNode;
}) {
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
