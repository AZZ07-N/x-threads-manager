import { formatDistanceToNow } from "date-fns";
import { ar as arLocale, enUS } from "date-fns/locale";
import { prisma } from "@/lib/db";
import { requireUserId } from "@/lib/session";
import { Masthead } from "@/components/Masthead";
import { EmptyState } from "@/components/EmptyState";
import { ColophonRow } from "@/components/ColophonRow";
import { ThreadList, type ThreadRow } from "@/components/thread-list";
import { getServerT } from "@/lib/i18n/server";
import { parseMedia } from "@/lib/media";
import { TWEET_LIMIT } from "@/lib/tweet-utils";

const pad = (n: number) => String(n).padStart(2, "0");

export default async function DraftsPage() {
  const userId = await requireUserId();
  const { t, locale } = await getServerT();
  const dfns = locale === "ar" ? arLocale : enUS;

  const threads = await prisma.thread.findMany({
    where: { userId, status: "draft" },
    orderBy: { updatedAt: "desc" },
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
    metaLabel: t("drafts.edited"),
    metaValue: formatDistanceToNow(thread.updatedAt, {
      addSuffix: true,
      locale: dfns,
    }),
  }));

  return (
    <div className="px-12 lg:px-20 py-14 max-w-5xl">
      <Masthead
        section={t("drafts.section")}
        meta={t("drafts.meta")}
        count={pad(rows.length)}
        total={pad(rows.length)}
      />

      {rows.length === 0 ? (
        <EmptyState
          eyebrow={t("drafts.empty.eyebrow")}
          title={t("drafts.empty.title")}
          body={t("drafts.empty.body")}
          primary={{ href: "/compose", label: t("drafts.empty.primary") }}
          secondary={{ href: "/import", label: t("drafts.empty.secondary") }}
          ornament="§"
        />
      ) : (
        <section className="py-12 drift" style={{ animationDelay: "120ms" }}>
          <ThreadList rows={rows} />
        </section>
      )}

      <ColophonRow
        items={[
          { label: t("drafts.colophon.inHand"), value: pad(rows.length) },
          {
            label: t("drafts.colophon.lastEdit"),
            value:
              threads.length > 0
                ? formatDistanceToNow(threads[0].updatedAt, {
                    addSuffix: true,
                    locale: dfns,
                  })
                : "—",
          },
          { label: t("drafts.colophon.charLimit"), value: String(TWEET_LIMIT) },
        ]}
      />
    </div>
  );
}
