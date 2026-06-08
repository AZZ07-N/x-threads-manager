import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { badRequest, getSessionUserId, notFound, unauthorized } from "@/lib/api";
import { scheduleThreadSchema } from "@/lib/validation";
import { isWithinTweetLimit, TWEET_LIMIT } from "@/lib/tweet-utils";

type Ctx = { params: Promise<{ id: string }> };

// POST /api/threads/[id]/schedule — queue a thread for auto-posting.
// Enforces the per-tweet weighted limit here (drafts are allowed to exceed it).
export async function POST(request: NextRequest, ctx: Ctx) {
  const userId = await getSessionUserId();
  if (!userId) return unauthorized();
  const { id } = await ctx.params;

  const thread = await prisma.thread.findFirst({
    where: { id, userId },
    include: { tweets: true },
  });
  if (!thread) return notFound();

  if (thread.status === "posting" || thread.status === "posted") {
    return badRequest(`Cannot schedule a thread that is already ${thread.status}`);
  }
  if (thread.tweets.length === 0) {
    return badRequest("Cannot schedule an empty thread");
  }

  const overLimit = thread.tweets.filter((t) => !isWithinTweetLimit(t.text));
  if (overLimit.length > 0) {
    return badRequest(
      `${overLimit.length} tweet(s) exceed the ${TWEET_LIMIT}-character limit`,
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = scheduleThreadSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest("Invalid schedule", parsed.error.flatten());
  }

  const updated = await prisma.thread.update({
    where: { id },
    data: {
      status: "scheduled",
      scheduledAt: new Date(parsed.data.scheduledAt),
      errorMessage: null,
    },
  });

  return Response.json({ thread: updated });
}

// DELETE /api/threads/[id]/schedule — unschedule, returning the thread to draft.
export async function DELETE(_request: NextRequest, ctx: Ctx) {
  const userId = await getSessionUserId();
  if (!userId) return unauthorized();
  const { id } = await ctx.params;

  const thread = await prisma.thread.findFirst({ where: { id, userId } });
  if (!thread) return notFound();
  if (thread.status !== "scheduled") {
    return badRequest("Only scheduled threads can be unscheduled");
  }

  const updated = await prisma.thread.update({
    where: { id },
    data: { status: "draft", scheduledAt: null },
  });

  return Response.json({ thread: updated });
}
