import { isMockX, xClientForToken } from "@/lib/x/client";
import { mockFetchReplies } from "@/lib/x/mock";
import type { Reply } from "@/lib/auto-dm/funnel";

/**
 * Fetch replies in a thread's conversation that are newer than `sinceReplyId`,
 * oldest-first. Mock mode returns a deterministic pool; real mode searches
 * `conversation_id:<rootTweetId>`.
 */
export async function fetchReplies(
  accessToken: string,
  rootTweetId: string,
  sinceReplyId: string | null,
): Promise<Reply[]> {
  if (isMockX) return mockFetchReplies(rootTweetId, sinceReplyId);
  return fetchViaApi(accessToken, rootTweetId, sinceReplyId);
}

// TODO(real X): unverified without paid API access. Mirrors fetch-metrics.ts.
async function fetchViaApi(
  accessToken: string,
  rootTweetId: string,
  sinceReplyId: string | null,
): Promise<Reply[]> {
  const client = xClientForToken(accessToken);
  const res = await client.v2.search(`conversation_id:${rootTweetId}`, {
    "tweet.fields": ["author_id", "created_at"],
    expansions: ["author_id"],
    "user.fields": ["username"],
    max_results: 50,
    ...(sinceReplyId ? { since_id: sinceReplyId } : {}),
  });

  const raw = res.data as {
    data?: Array<{ id: string; author_id?: string; text: string; created_at?: string }>;
    includes?: { users?: Array<{ id: string; username: string }> };
  };
  const usernames = new Map(
    (raw.includes?.users ?? []).map((u) => [u.id, u.username]),
  );
  const out: Reply[] = (raw.data ?? []).map((t) => ({
    id: t.id,
    authorId: t.author_id ?? "",
    authorUsername: usernames.get(t.author_id ?? "") ?? "",
    text: t.text,
    createdAt: t.created_at ? new Date(t.created_at) : new Date(),
  }));
  // Recent search returns newest-first; process oldest-first for stable cursoring.
  return out.reverse();
}
