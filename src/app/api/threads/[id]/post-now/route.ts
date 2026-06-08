import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { badRequest, getSessionUserId, notFound, unauthorized } from "@/lib/api";
import { isWithinTweetLimit, TWEET_LIMIT } from "@/lib/tweet-utils";
import { postThread } from "@/lib/x/post-thread";

type Ctx = { params: Promise<{ id: string }> };

// POST /api/threads/[id]/post-now — publish a thread immediately (mock or real).
export async function POST(_request: NextRequest, ctx: Ctx) {
  const userId = await getSessionUserId();
  if (!userId) return unauthorized();
  const { id } = await ctx.params;

  const thread = await prisma.thread.findFirst({
    where: { id, userId },
    include: { tweets: true },
  });
  if (!thread) return notFound();

  if (thread.status === "posting" || thread.status === "posted") {
    return badRequest(`Thread is already ${thread.status}`);
  }
  if (thread.tweets.length === 0) {
    return badRequest("Cannot post an empty thread");
  }
  const overLimit = thread.tweets.filter((t) => !isWithinTweetLimit(t.text));
  if (overLimit.length > 0) {
    return badRequest(
      `${overLimit.length} tweet(s) exceed the ${TWEET_LIMIT}-character limit`,
    );
  }

  // Claim the row so a concurrent scheduler tick won't also try to post it.
  const claimed = await prisma.thread.updateMany({
    where: { id, status: { not: "posting" } },
    data: { status: "posting", scheduledAt: null },
  });
  if (claimed.count === 0) {
    return badRequest("Thread is already being posted");
  }

  try {
    await postThread(id);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return Response.json(
      { error: "Posting failed", details: message },
      { status: 502 },
    );
  }

  const updated = await prisma.thread.findUnique({ where: { id } });
  return Response.json({ thread: updated });
}
