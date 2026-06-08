import { prisma } from "@/lib/db";
import { requireUserId } from "@/lib/session";
import { Masthead } from "@/components/Masthead";
import { EmptyState } from "@/components/EmptyState";
import { ColophonRow } from "@/components/ColophonRow";
import { ScheduledList, type ScheduledRow } from "@/components/scheduled-list";
import { getServerT } from "@/lib/i18n/server";
import { formatDate } from "@/lib/i18n/format";
import { parseMedia } from "@/lib/media";

const pad = (n: number) => String(n).padStart(2, "0");

export default async function ScheduledPage() {
  const userId = await requireUserId();
  const { t, locale } = await getServerT();

  const threads = await prisma.thread.findMany({
    where: { userId, status: "scheduled" },
    orderBy: { scheduledAt: "asc" },
    include: { tweets: { orderBy: { position: "asc" } } },
  });

  const rows: ScheduledRow[] = threads.map((thread) => ({
    id: thread.id,
    title: thread.title,
    preview: thread.tweets[0]?.text ?? "",
    tweetCount: thread.tweets.length,
    mediaCount: thread.tweets.reduce(
      (s, tw) => s + parseMedia(tw.mediaPaths).length,
      0,
    ),
    scheduledAt: (thread.scheduledAt ?? new Date()).toISOString(),
  }));

  const next = threads[0]?.scheduledAt;

  return (
    <div className="px-12 lg:px-20 py-14 max-w-5xl">
      <Masthead
        section={t("scheduled.section")}
        meta={t("scheduled.meta")}
        count={pad(rows.length)}
        total={pad(rows.length)}
        status={{
          dot: "rest",
          label: rows.length ? t("scheduled.queued") : t("scheduled.galleyEmpty"),
        }}
      />

      {rows.length === 0 ? (
        <EmptyState
          eyebrow={t("scheduled.empty.eyebrow")}
          title={t("scheduled.empty.title")}
          body={t("scheduled.empty.body")}
          primary={{ href: "/drafts", label: t("scheduled.empty.primary") }}
          ornament="¶"
        />
      ) : (
        <section className="py-12 drift" style={{ animationDelay: "120ms" }}>
          <ScheduledList rows={rows} />
        </section>
      )}

      <ColophonRow
        items={[
          {
            label: t("scheduled.colophon.nextDeparture"),
            value: next ? formatDate(next, "d MMM, HH:mm", locale) : "—",
          },
          { label: t("scheduled.colophon.queued"), value: pad(rows.length) },
          { label: t("common.timezone"), value: t("common.local") },
        ]}
      />
    </div>
  );
}
