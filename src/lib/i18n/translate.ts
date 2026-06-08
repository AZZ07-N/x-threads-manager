import type { Locale } from "./config";

type Vars = Record<string, string | number>;

function lookup(dict: unknown, key: string): unknown {
  return key.split(".").reduce<unknown>(
    (o, k) =>
      o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined,
    dict,
  );
}

function interpolate(s: string, vars?: Vars): string {
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (_, k) =>
    k in vars ? String(vars[k]) : `{${k}}`,
  );
}

/**
 * Build a translation function bound to a dictionary + locale.
 * - Nested keys are dotted: t("nav.drafts").
 * - `{var}` slots are filled from `vars`.
 * - When a key resolves to an object of plural categories and `vars.n` is a
 *   number, the correct form is chosen via Intl.PluralRules (Arabic has several).
 * - Unknown keys return the key itself (visible but non-crashing).
 */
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
