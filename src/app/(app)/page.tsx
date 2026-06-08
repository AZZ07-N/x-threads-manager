import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { ar as arLocale, enUS } from "date-fns/locale";
import { prisma } from "@/lib/db";
import { requireUserId } from "@/lib/session";
import { Masthead } from "@/components/Masthead";
import { getServerT } from "@/lib/i18n/server";

const pad = (n: number) => String(n).padStart(2, "0");

const sections = [
  { href: "/drafts", key: "drafts", status: "draft" },
  { href: "/scheduled", key: "scheduled", status: "scheduled" },
  { href: "/posted", key: "posted", status: "posted" },
] as const;

export default async function DashboardPage() {
  const userId = await requireUserId();
  const { t, locale } = await getServerT();
  const dfns = locale === "ar" ? arLocale : enUS;

  const grouped = await prisma.thread.groupBy({
    by: ["status"],
    where: { userId },
    _count: { _all: true },
  });
  const counts: Record<string, number> = {};
  for (const g of grouped) counts[g.status] = g._count._all;
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  const recent = await prisma.thread.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    take: 5,
    include: { tweets: { orderBy: { position: "asc" }, take: 1 } },
  });

  return (
    <div className="px-12 lg:px-20 py-14 max-w-5xl">
      <Masthead
        section={t("dashboard.section")}
        meta={t("dashboard.meta")}
        count={pad(total)}
        total={pad(total)}
        status={{ dot: "rest", label: t("dashboard.statusLabel") }}
      />

      <section
        className="py-12 grid sm:grid-cols-3 gap-px bg-rule border border-rule drift"
        style={{ animationDelay: "100ms" }}
      >
        {sections.map((s) => (
          <Link
            key={s.href}
            href={s.href}
            className="bg-paper hover:bg-paper-fold/60 transition-colors p-7 group"
          >
            <div className="numerals text-5xl text-ink group-hover:text-vermilion transition-colors">
              {pad(counts[s.status] ?? 0)}
            </div>
            <div className="font-display text-2xl mt-3">
              {t(`dashboard.${s.key}`)}
            </div>
            <div className="eyebrow mt-1">{t(`dashboard.blurb.${s.status}`)}</div>
          </Link>
        ))}
      </section>

      <section className="drift" style={{ animationDelay: "200ms" }}>
        <div className="eyebrow mb-4">{t("dashboard.recent")}</div>
        {recent.length === 0 ? (
          <p className="text-ink-muted leading-relaxed max-w-md">
            {t("dashboard.emptyPre")}{" "}
            <Link
              href="/compose"
              className="text-ink underline decoration-vermilion underline-offset-4"
            >
              {t("common.beginThread")}
            </Link>{" "}
            {t("dashboard.emptyOr")}{" "}
            <Link
              href="/import"
              className="text-ink underline decoration-vermilion underline-offset-4"
            >
              {t("common.importMarkdown")}
            </Link>
            {t("dashboard.emptyPost")}
          </p>
        ) : (
          <ol className="divide-y divide-rule border-t border-rule">
            {recent.map((thread) => (
              <li key={thread.id}>
                <Link
                  href={`/threads/${thread.id}`}
                  className="flex items-baseline justify-between gap-6 py-4 group"
                >
                  <span className="min-w-0">
                    <span className="font-display text-lg text-ink-soft group-hover:text-vermilion transition-colors">
                      {thread.title ||
                        thread.tweets[0]?.text?.slice(0, 60) ||
                        t("common.untitled")}
                    </span>
                    <span className="eyebrow ms-3">
                      {t(`dashboard.status.${thread.status}`)}
                    </span>
                  </span>
                  <span className="eyebrow shrink-0">
                    {formatDistanceToNow(thread.updatedAt, {
                      addSuffix: true,
                      locale: dfns,
                    })}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
