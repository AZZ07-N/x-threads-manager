import { prisma } from "@/lib/db";
import { isMockX, xClientForToken } from "@/lib/x/client";
import { mockPostThread } from "@/lib/x/mock";
import { parseMedia } from "@/lib/media";

export class ThreadPostError extends Error {}

/**
 * Post a thread to x.com (or the mock), reply-chaining each tweet onto the
 * previous one. Designed to be called from both the scheduler and the
 * "post now" route.
 *
 * Resilience: each tweet's `postedTweetId` is persisted the instant it is
 * created, so a crash or API error partway through leaves the already-posted
 * tweets recorded. A retry then skips tweets that already have an id rather
 * than duplicating them.
 *
 * On full success the thread becomes `posted`; on any error it becomes
 * `failed` with `errorMessage` set, and the error is rethrown so the caller
 * can react.
 */
export async function postThread(threadId: string): Promise<void> {
  const thread = await prisma.thread.findUnique({
    where: { id: threadId },
    include: {
      tweets: { orderBy: { position: "asc" } },
      user: true,
    },
  });

  if (!thread) throw new ThreadPostError(`Thread ${threadId} not found`);
  if (thread.tweets.length === 0) {
    throw new ThreadPostError("Cannot post an empty thread");
  }

  try {
    if (isMockX) {
      await postViaMock(thread);
    } else {
      await postViaApi(thread);
    }

    await prisma.thread.update({
      where: { id: threadId },
      data: {
        status: "posted",
        postedAt: new Date(),
        errorMessage: null,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await prisma.thread.update({
      where: { id: threadId },
      data: { status: "failed", errorMessage: message },
    });
    throw err;
  }
}

type ThreadWithTweets = {
  id: string;
  tweets: {
    id: string;
    position: number;
    text: string;
    mediaPaths: string | null;
    postedTweetId: string | null;
  }[];
  user: { accessToken: string };
};

async function postViaMock(thread: ThreadWithTweets): Promise<void> {
  const pending = thread.tweets.filter((t) => !t.postedTweetId);
  const mediaTotal = pending.reduce(
    (s, t) => s + parseMedia(t.mediaPaths).length,
    0,
  );
  if (mediaTotal > 0) {
    console.log(`[post] (mock) thread ${thread.id} carries ${mediaTotal} media item(s)`);
  }
  const ids = await mockPostThread(
    thread.id,
    pending.map((t) => t.text),
  );
  const now = new Date();
  for (let i = 0; i < pending.length; i++) {
    await prisma.tweet.update({
      where: { id: pending[i].id },
      data: { postedTweetId: ids[i], postedAt: now },
    });
  }
}

async function postViaApi(thread: ThreadWithTweets): Promise<void> {
  const client = xClientForToken(thread.user.accessToken);

  // Resume from the last already-posted tweet so a partial failure is not
  // re-posted. `replyTo` is the id of the immediately preceding tweet.
  let replyTo: string | null = null;
  for (const tweet of thread.tweets) {
    if (tweet.postedTweetId) {
      replyTo = tweet.postedTweetId;
      continue;
    }

    // TODO(real X): when keys exist, upload each item in parseMedia(tweet.mediaPaths)
    // via client.v1.uploadMedia(buffer, { mimeType }) and pass the resulting ids
    // as `media: { media_ids }` below. Untested without paid API access, so the
    // text is posted as-is for now.
    const media = parseMedia(tweet.mediaPaths);
    void media;

    const res = (await client.v2.tweet(
      tweet.text,
      replyTo ? { reply: { in_reply_to_tweet_id: replyTo } } : {},
    )) as { data: { id: string } };
    const postedTweetId: string = res.data.id;

    await prisma.tweet.update({
      where: { id: tweet.id },
      data: { postedTweetId, postedAt: new Date() },
    });
    replyTo = postedTweetId;
  }
}
