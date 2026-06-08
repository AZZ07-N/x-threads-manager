"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { doSignOut } from "@/lib/auth-actions";
import { useT } from "@/lib/i18n/context";
import { LanguageToggle } from "@/components/language-toggle";

const nav = [
  { href: "/", key: "dashboard", n: "01" },
  { href: "/drafts", key: "drafts", n: "02" },
  { href: "/scheduled", key: "scheduled", n: "03" },
  { href: "/posted", key: "posted", n: "04" },
  { href: "/analytics", key: "analytics", n: "05" },
  { href: "/discover", key: "discover", n: "06" },
] as const;

export default function Sidebar({ handle }: { handle?: string }) {
  const pathname = usePathname();
  const { t } = useT();
  const initial = (handle?.[0] ?? "·").toUpperCase();

  return (
    <aside className="w-72 shrink-0 border-e border-rule px-8 py-10 flex flex-col bg-paper-fold/30 backdrop-blur-[1px]">
      <Link href="/" className="block mb-10 group">
        <div className="eyebrow mb-2">{t("brand.vol")}</div>
        <h1 className="font-display text-[2.6rem] leading-[0.9] tracking-tight">
          <span className="italic font-light">x</span>
          <span className="text-vermilion">·</span>
          <span className="font-medium">threads</span>
        </h1>
        <div className="mt-2 font-mono text-[10px] tracking-[0.18em] uppercase text-ink-muted">
          {t("brand.sub")}
        </div>
      </Link>

      <Link
        href="/compose"
        className="mb-8 inline-flex items-center justify-center gap-2 bg-ink text-paper px-4 py-3 text-sm font-medium hover:bg-vermilion transition-colors"
      >
        <span className="font-mono text-paper/55 text-[10px]">+</span>
        {t("common.beginThread")}
      </Link>

      <nav className="flex flex-col">
        {nav.map(({ href, key, n }) => {
          const active =
            href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`group relative flex items-baseline gap-4 px-3 py-3 -mx-3 transition-colors ${
                active ? "bg-ink text-paper" : "hover:bg-paper-fold/80"
              }`}
            >
              {active && (
                <span className="absolute start-0 top-0 bottom-0 w-[3px] bg-vermilion" />
              )}
              <span
                className={`numerals text-[10px] tracking-widest ${
                  active ? "text-paper/55" : "text-ink-muted"
                }`}
              >
                {n}
              </span>
              <span className="flex-1 min-w-0">
                <div className="font-display text-[1.3rem] leading-tight">
                  {t(`nav.${key}`)}
                </div>
                <div
                  className={`font-mono text-[9px] tracking-[0.2em] uppercase mt-1 ${
                    active ? "text-paper/45" : "text-ink-muted"
                  }`}
                >
                  {t(`nav.dept.${key}`)}
                </div>
              </span>
              {active && (
                <span className="beacon font-mono text-vermilion text-[10px]">
                  ●
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <Link
        href="/import"
        className="mt-5 inline-flex items-center gap-2 text-ink-muted hover:text-ink transition-colors eyebrow"
      >
        <span className="font-mono text-[11px]">↧</span>{" "}
        {t("common.importMarkdown")}
      </Link>

      <div className="mt-auto pt-10">
        <div className="border-t border-rule pt-5">
          <div className="flex items-center justify-between mb-3">
            <div className="eyebrow">{t("account.subscriber")}</div>
            <LanguageToggle />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-vermilion text-paper grid place-items-center font-display font-medium text-lg shadow-[0_1px_0_rgba(0,0,0,0.2)]">
              {initial}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm text-ink truncate">
                {handle ?? t("account.notSignedIn")}
              </div>
              <form action={doSignOut}>
                <button
                  type="submit"
                  className="text-[11px] font-mono text-ink-muted hover:text-vermilion transition-colors"
                >
                  {t("account.signOut")}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
