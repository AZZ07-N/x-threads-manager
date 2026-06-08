import { prisma } from "@/lib/db";
import { isMockX, xClientForToken } from "@/lib/x/client";
import { mockFetchMetrics, type MockMetrics } from "@/lib/x/mock";

// How long after posting a thread's metrics keep getting refreshed. Beyond this
// window engagement has effectively settled, so we stop polling x.com for it.
const REFRESH_WINDOW_DAYS = 30;
// Don't refetch a thread more often than this.
const MIN_REFRESH_GAP_MS = 60 * 60_000; // 1 hour

/**
 * Fetch (or fabricate) metrics for one posted thread and upsert them. The root
 * tweet's public metrics represent the thread; impressions are summed across
 * all tweets in the thread when available.
 */
export async function fetchThreadMetrics(threadId: string): Promise<void> {
  const thread = await prisma.thread.findUnique({
    where: { id: threadId },
    include: {
      tweets: { orderBy: { position: "asc" } },
      user: true,
    },
  });
  if (!thread || thread.status !== "posted") return;

  const postedIds = thread.tweets
    .map((t) => t.postedTweetId)
    .filter((id): id is string => Boolean(id));
  if (postedIds.length === 0) return;

  const m = isMockX
    ? await mockFetchMetrics(
        postedIds[0],
        thread.tweets.length,
        thread.postedAt ?? thread.createdAt,
      )
    : await fetchViaApi(thread.user.accessToken, postedIds);

  await prisma.threadMetrics.upsert({
    where: { threadId },
    create: { threadId, ...m, refreshedAt: new Date() },
    update: { ...m, refreshedAt: new Date() },
  });
}

async function fetchViaApi(
  accessToken: string,
  tweetIds: string[],
): Promise<MockMetrics> {
  const client = xClientForToken(accessToken);
  const res = await client.v2.tweets(tweetIds, {
    "tweet.fields": ["public_metrics", "non_public_metrics"],
  });

  const totals = { impressions: 0, likes: 0, replies: 0, reposts: 0, bookmarks: 0 };
  for (const t of res.data ?? []) {
    const pm = t.public_metrics;
    const npm = t.non_public_metrics as { impression_count?: number } | undefined;
    if (pm) {
      totals.likes += pm.like_count ?? 0;
      totals.replies += pm.reply_count ?? 0;
      totals.reposts += pm.retweet_count ?? 0;
      totals.bookmarks += pm.bookmark_count ?? 0;
      totals.impressions += pm.impression_count ?? npm?.impression_count ?? 0;
    }
  }
  return totals;
}

/**
 * Refresh metrics for all posted threads inside the refresh window whose
 * metrics are missing or stale. Returns the number of threads refreshed.
 * Called on the scheduler's metrics tick.
 */
export async function refreshDueMetrics(): Promise<number> {
  const windowStart = new Date(
    Date.now() - REFRESH_WINDOW_DAYS * 24 * 60 * 60_000,
  );
  const staleCutoff = new Date(Date.now() - MIN_REFRESH_GAP_MS);

  const threads = await prisma.thread.findMany({
    where: {
      status: "posted",
      postedAt: { gte: windowStart },
      OR: [
        { metrics: null },
        { metrics: { refreshedAt: { lt: staleCutoff } } },
      ],
    },
    select: { id: true },
  });

  let refreshed = 0;
  for (const { id } of threads) {
    try {
      await fetchThreadMetrics(id);
      refreshed++;
    } catch (err) {
      console.error(`[metrics] failed to refresh thread ${id}:`, err);
    }
  }
  return refreshed;
}
