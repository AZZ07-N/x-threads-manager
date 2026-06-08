// Mock implementations of the X (Twitter) API, used when USE_MOCK_X=1 or no
// X_CLIENT_ID is configured. They let the whole post/metrics flow be exercised
// — including the scheduler — before real API keys exist. No network calls.

/** A deterministic-ish fake tweet id derived from thread/position + clock. */
function mockTweetId(threadId: string, position: number): string {
  // Numeric-string shape mirrors real snowflake ids closely enough for the UI.
  const seed = `${threadId}:${position}:${Date.now()}`;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return `17${String(hash).padStart(16, "0")}`;
}

/**
 * Pretend to post a thread: returns one fake tweet id per input text, in order.
 * A small async delay imitates network latency so the "posting" state is
 * observable in dev.
 */
export async function mockPostThread(
  threadId: string,
  texts: string[],
): Promise<string[]> {
  await new Promise((r) => setTimeout(r, 150));
  return texts.map((_, i) => mockTweetId(threadId, i));
}

export type MockMetrics = {
  impressions: number;
  likes: number;
  replies: number;
  reposts: number;
  bookmarks: number;
};

/**
 * Fabricate plausible, stable-ish metrics for a posted thread. Numbers grow
 * with the number of tweets and drift on each refresh so the analytics page
 * shows movement over time. Deterministic per (tweet id, day) so repeated
 * refreshes in the same window don't jump around wildly.
 */
export async function mockFetchMetrics(
  rootTweetId: string,
  tweetCount: number,
  postedAt: Date,
): Promise<MockMetrics> {
  await new Promise((r) => setTimeout(r, 100));

  // Hours since posting drives a saturating growth curve.
  const hours = Math.max(
    0.1,
    (Date.now() - postedAt.getTime()) / (1000 * 60 * 60),
  );
  const reach = Math.log10(1 + hours) + 0.5;

  let seed = 0;
  for (let i = 0; i < rootTweetId.length; i++) {
    seed = (seed * 31 + rootTweetId.charCodeAt(i)) >>> 0;
  }
  const jitter = (n: number) => 0.75 + ((seed >> n) & 0xff) / 0xff / 2;

  const impressions = Math.round(420 * tweetCount * reach * jitter(0));
  const likes = Math.round(impressions * 0.03 * jitter(2));
  const reposts = Math.round(likes * 0.18 * jitter(4));
  const replies = Math.round(likes * 0.12 * jitter(6));
  const bookmarks = Math.round(likes * 0.22 * jitter(8));

  return { impressions, likes, reposts, replies, bookmarks };
}

/** A reply as produced by the mock, matching the Reply shape used downstream. */
export type MockReply = {
  id: string;
  authorId: string;
  authorUsername: string;
  text: string;
  createdAt: Date;
};

// A fixed pool that exercises every funnel branch:
//  - author 2001 (odd id -> non-follower) comments "thanks" twice  -> gate repeats
//  - author 2003 (odd -> non-follower) comments "thanks"           -> gate once
//  - author 2004 (even -> follower) comments "thanks"              -> link sent
//  - author 2002 (even -> follower) comments without a keyword     -> skipped
//  - author 2005 (odd) comments without a keyword                  -> skipped
const MOCK_REPLY_POOL: Array<{ author: string; text: string }> = [
  { author: "2001", text: "thanks! 🙏" },
  { author: "2002", text: "great thread, no ask here" },
  { author: "2003", text: "Thanks for sharing this" },
  { author: "2004", text: "thanks again, super helpful" },
  { author: "2001", text: "thanks once more!" },
  { author: "2005", text: "love it" },
];

/**
 * Pretend to fetch replies to a thread. Returns a deterministic pool with
 * ascending, equal-length numeric-string ids so a `sinceReplyId` cursor works
 * across runs (lexicographic compare == numeric compare for equal widths).
 */
export async function mockFetchReplies(
  _rootTweetId: string,
  sinceReplyId: string | null,
): Promise<MockReply[]> {
  await new Promise((r) => setTimeout(r, 80));
  const base = 9_000_000_000_000_000; // 16-digit base keeps all ids equal width
  const all: MockReply[] = MOCK_REPLY_POOL.map((r, i) => ({
    id: String(base + i + 1),
    authorId: r.author,
    authorUsername: `user_${r.author}`,
    text: r.text,
    createdAt: new Date(),
  }));
  if (!sinceReplyId) return all;
  return all.filter((r) => r.id > sinceReplyId);
}

/**
 * Pretend to check whether `commenterXUserId` follows the owner. Deterministic:
 * even-numbered author ids "follow", odd ones do not. Assumes numeric-string
 * ids (non-numeric ids parse to 0, i.e. "follows").
 */
export async function mockCheckFollows(
  commenterXUserId: string,
  _ownerXUserId: string,
): Promise<boolean> {
  await new Promise((r) => setTimeout(r, 40));
  const n = Number(commenterXUserId.replace(/\D/g, "")) || 0;
  return n % 2 === 0;
}

/** Pretend to send a DM. Always succeeds in mock mode. */
export async function mockSendDm(
  _accessToken: string,
  _recipientXUserId: string,
  _text: string,
): Promise<{ ok: boolean; error?: string }> {
  await new Promise((r) => setTimeout(r, 60));
  return { ok: true };
}
