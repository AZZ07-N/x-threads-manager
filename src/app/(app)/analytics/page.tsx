import { prisma } from "@/lib/db";
import { requireUserId } from "@/lib/session";
import { Masthead } from "@/components/Masthead";
import { EmptyState } from "@/components/EmptyState";
import { ColophonRow } from "@/components/ColophonRow";
import { AnalyticsTable, type AnalyticsRow } from "@/components/analytics-table";
import { getServerT } from "@/lib/i18n/server";
import { formatNumber } from "@/lib/i18n/format";

const pad = (n: number) => String(n).padStart(2, "0");

export default async function AnalyticsPage() {
  const userId = await requireUserId();
  const { t, locale } = await getServerT();

  const threads = await prisma.thread.findMany({
    where: { userId, status: "posted" },
    orderBy: { postedAt: "desc" },
    include: { tweets: { select: { id: true } }, metrics: true },
  });

  const rows: AnalyticsRow[] = threads.map((thread) => ({
    id: thread.id,
    title: thread.title,
    postedAt: thread.postedAt ? thread.postedAt.toISOString() : null,
    tweetCount: thread.tweets.length,
    impressions: thread.metrics?.impressions ?? 0,
    likes: thread.metrics?.likes ?? 0,
    replies: thread.metrics?.replies ?? 0,
    reposts: thread.metrics?.reposts ?? 0,
    bookmarks: thread.metrics?.bookmarks ?? 0,
    refreshedAt: thread.metrics?.refreshedAt
      ? thread.metrics.refreshedAt.toISOString()
      : null,
  }));

  const totals = rows.reduce(
    (acc, r) => {
      acc.impressions += r.impressions;
      acc.engagements += r.likes + r.replies + r.reposts + r.bookmarks;
      return acc;
    },
    { impressions: 0, engagements: 0 },
  );
  const rate =
    totals.impressions > 0
      ? `${((totals.engagements / totals.impressions) * 100).toFixed(2)}%`
      : "—";

  return (
    <div className="px-12 lg:px-20 py-14 max-w-5xl">
      <Masthead
        section={t("analytics.section")}
        meta={t("analytics.meta")}
        count={pad(rows.length)}
        total={pad(rows.length)}
        status={{
          dot: "rest",
          label: rows.length ? t("analytics.reporting") : t("analytics.noSignal"),
        }}
      />

      {rows.length === 0 ? (
        <EmptyState
          eyebrow={t("analytics.empty.eyebrow")}
          title={t("analytics.empty.title")}
          body={t("analytics.empty.body")}
          primary={{ href: "/compose", label: t("analytics.empty.primary") }}
          ornament="†"
        />
      ) : (
        <section className="py-12 drift" style={{ animationDelay: "120ms" }}>
          <AnalyticsTable rows={rows} />
        </section>
      )}

      <ColophonRow
        items={[
          {
            label: t("analytics.colophon.impressions"),
            value: rows.length ? formatNumber(totals.impressions, locale) : "—",
          },
          {
            label: t("analytics.colophon.engagements"),
            value: rows.length ? formatNumber(totals.engagements, locale) : "—",
          },
          { label: t("analytics.colophon.rate"), value: rate },
        ]}
      />
    </div>
  );
}
