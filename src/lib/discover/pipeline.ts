import { fetchTrends } from "@/lib/x/fetch-trends";
import { findTopThread } from "@/lib/x/find-thread";
import { translateToArabic } from "@/lib/translate";
import { selectTopTrends } from "@/lib/discover/rank";
import { buildAttributionLine } from "@/lib/discover/attribute";
import { prisma } from "@/lib/db";

/** A translated draft candidate surfaced by a Discover scan. */
export type DiscoverCandidate = {
  trendName: string;
  tweetVolume: number | null;
  source: { handle: string; tweetUrl: string; originalText: string[] };
  translatedTweets: string[];
  attributionLine: string;
};

/**
 * Scan trends, pick the top N, find a representative thread per trend, translate
 * each to Arabic, and assemble draft candidates. A single trend whose thread
 * lookup fails is skipped (logged) rather than aborting the whole scan.
 * Translation is batched into one call for efficiency, then re-partitioned.
 */
export async function runDiscoverPipeline(
  limit = 10,
): Promise<DiscoverCandidate[]> {
  const trends = await fetchTrends();
  const top = selectTopTrends(trends, limit);

  // Find a source thread per trend, isolating per-trend failures.
  const found = await Promise.all(
    top.map(async (trend) => {
      try {
        const thread = await findTopThread(trend.query, trend.name);
        return thread ? { trend, thread } : null;
      } catch (err) {
        console.error(`[discover] find-thread failed for "${trend.name}":`, err);
        return null;
      }
    }),
  );
  const pairs = found.filter((p): p is NonNullable<typeof p> => p !== null);
  if (pairs.length === 0) return [];

  // Batch-translate: flatten all source texts into one call, then re-partition.
  const lengths = pairs.map((p) => p.thread.texts.length);
  const flat = pairs.flatMap((p) => p.thread.texts);
  const translatedFlat = await translateToArabic(flat);

  const candidates: DiscoverCandidate[] = [];
  let offset = 0;
  for (let i = 0; i < pairs.length; i++) {
    const { trend, thread } = pairs[i];
    const translatedTweets = translatedFlat.slice(offset, offset + lengths[i]);
    offset += lengths[i];
    candidates.push({
      trendName: trend.name,
      tweetVolume: trend.tweetVolume,
      source: {
        handle: thread.authorHandle,
        tweetUrl: thread.tweetUrl,
        originalText: thread.texts,
      },
      translatedTweets,
      attributionLine: buildAttributionLine(thread.authorHandle, thread.tweetUrl),
    });
  }
  return candidates;
}

// The scheduler has no HTTP session, so a scheduled scan creates drafts for a
// single configured owner. Capped per run to avoid flooding the drafts list.
const SCHEDULED_DRAFT_CAP = 5;

/**
 * Used by the scheduler (no HTTP session): run the discover pipeline and create
 * draft threads owned by the DISCOVER_USER_ID user. Skips trends already drafted
 * for that user within the last 24h — so daily-recurring trends (e.g. #Bitcoin)
 * don't pile up — and caps the batch. Returns the number of drafts created.
 * Does nothing (returns 0) when DISCOVER_USER_ID is unset or invalid.
 */
export async function createDiscoverDrafts(): Promise<number> {
  const userId = process.env.DISCOVER_USER_ID;
  if (!userId) {
    console.log("[discover] DISCOVER_USER_ID not set — scheduled scan skipped");
    return 0;
  }
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    console.error(`[discover] DISCOVER_USER_ID "${userId}" not found — skipped`);
    return 0;
  }

  const candidates = await runDiscoverPipeline();
  if (candidates.length === 0) return 0;

  // Dedup: skip trends already drafted for this user in the last 24h.
  const since = new Date(Date.now() - 24 * 60 * 60_000);
  const recent = await prisma.thread.findMany({
    where: {
      userId,
      status: "draft",
      title: { in: candidates.map((c) => c.trendName) },
      createdAt: { gte: since },
    },
    select: { title: true },
  });
  const seen = new Set(recent.map((t) => t.title));
  const fresh = candidates
    .filter((c) => !seen.has(c.trendName))
    .slice(0, SCHEDULED_DRAFT_CAP);
  if (fresh.length === 0) return 0;

  await prisma.$transaction(
    fresh.map((c) =>
      prisma.thread.create({
        data: {
          userId,
          title: c.trendName,
          status: "draft",
          tweets: {
            create: [
              ...c.translatedTweets.map((text, i) => ({ position: i, text })),
              { position: c.translatedTweets.length, text: c.attributionLine },
            ],
          },
        },
      }),
    ),
  );
  return fresh.length;
}
