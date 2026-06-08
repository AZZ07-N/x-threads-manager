"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n/context";
import { setLocale } from "@/lib/i18n/actions";

/** Switches to the other language; label shows the language you'd switch to. */
export function LanguageToggle() {
  const { locale, t } = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const next = locale === "ar" ? "en" : "ar";
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await setLocale(next);
          router.refresh();
        })
      }
      className="font-mono text-[11px] tracking-wide text-ink-muted hover:text-vermilion transition-colors disabled:opacity-50"
    >
      {t("lang.switchTo")}
    </button>
  );
}
