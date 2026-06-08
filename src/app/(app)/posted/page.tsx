import { prisma } from "@/lib/db";
import { requireUserId } from "@/lib/session";
import { Masthead } from "@/components/Masthead";
import { EmptyState } from "@/components/EmptyState";
import { ColophonRow } from "@/components/ColophonRow";
import { ThreadList, type ThreadRow } from "@/components/thread-list";
import { getServerT } from "@/lib/i18n/server";
import { formatDate } from "@/lib/i18n/format";
import { parseMedia } from "@/lib/media";

const pad = (n: number) => String(n).padStart(2, "0");

export default async function PostedPage() {
  const userId = await requireUserId();
  const { t, locale } = await getServerT();

  const threads = await prisma.thread.findMany({
    where: { userId, status: "posted" },
    orderBy: { postedAt: "desc" },
    include: { tweets: { orderBy: { position: "asc" } } },
  });

  const rows: ThreadRow[] = threads.map((thread) => ({
    id: thread.id,
    title: thread.title,
    preview: thread.tweets[0]?.text ?? "",
    tweetCount: thread.tweets.length,
    mediaCount: thread.tweets.reduce(
      (s, tw) => s + parseMedia(tw.mediaPaths).length,
      0,
    ),
    metaLabel: t("posted.published"),
    metaValue: thread.postedAt
      ? formatDate(thread.postedAt, "d MMM yyyy", locale)
      : "—",
  }));

  return (
    <div className="px-12 lg:px-20 py-14 max-w-5xl">
      <Masthead
        section={t("posted.section")}
        meta={t("posted.meta")}
        count={pad(rows.length)}
        total={pad(rows.length)}
        status={{
          dot: "rest",
          label: rows.length ? t("posted.inPrint") : t("posted.nothingInPrint"),
        }}
      />

      {rows.length === 0 ? (
        <EmptyState
          eyebrow={t("posted.empty.eyebrow")}
          title={t("posted.empty.title")}
          body={t("posted.empty.body")}
          primary={{ href: "/compose", label: t("posted.empty.primary") }}
          ornament="¶"
        />
      ) : (
        <section className="py-12 drift" style={{ animationDelay: "120ms" }}>
          <ThreadList rows={rows} />
        </section>
      )}

      <ColophonRow
        items={[
          { label: t("posted.colophon.inPrint"), value: pad(rows.length) },
          { label: t("posted.colophon.thisMonth"), value: pad(rows.length) },
          { label: t("common.timezone"), value: t("common.local") },
        ]}
      />
    </div>
  );
}
