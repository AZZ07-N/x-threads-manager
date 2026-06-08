import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { badRequest, getSessionUserId, notFound, unauthorized } from "@/lib/api";
import { updateThreadSchema } from "@/lib/validation";
import { parseMedia, serializeMedia } from "@/lib/media";
import { deleteMediaFiles, deletePaths } from "@/lib/media-files";

type Ctx = { params: Promise<{ id: string }> };

// GET /api/threads/[id] — fetch one owned thread.
export async function GET(_request: NextRequest, ctx: Ctx) {
  const userId = await getSessionUserId();
  if (!userId) return unauthorized();
  const { id } = await ctx.params;

  const thread = await prisma.thread.findFirst({
    where: { id, userId },
    include: { tweets: { orderBy: { position: "asc" } }, metrics: true },
  });
  if (!thread) return notFound();

  return Response.json({ thread });
}

// PATCH /api/threads/[id] — update title and/or replace tweets (draft editing).
export async function PATCH(request: NextRequest, ctx: Ctx) {
  const userId = await getSessionUserId();
  if (!userId) return unauthorized();
  const { id } = await ctx.params;

  const existing = await prisma.thread.findFirst({ where: { id, userId } });
  if (!existing) return notFound();

  const body = await request.json().catch(() => null);
  const parsed = updateThreadSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest("Invalid thread", parsed.error.flatten());
  }
  const { title, tweets } = parsed.data;

  // Media files no longer referenced after this edit, to delete post-commit.
  let orphanPaths: string[] = [];

  const thread = await prisma.$transaction(async (tx) => {
    if (tweets) {
      const old = await tx.tweet.findMany({
        where: { threadId: id },
        select: { mediaPaths: true },
      });
      const keep = new Set(
        tweets.flatMap((t) => (t.media ?? []).map((m) => m.path)),
      );
      orphanPaths = old
        .flatMap((o) => parseMedia(o.mediaPaths))
        .map((m) => m.path)
        .filter((p) => !keep.has(p));

      // Replace the tweet set wholesale; positions are derived from order.
      await tx.tweet.deleteMany({ where: { threadId: id } });
    }
    return tx.thread.update({
      where: { id },
      data: {
        ...(title !== undefined ? { title: title || null } : {}),
        ...(tweets
          ? {
              tweets: {
                create: tweets.map((t, i) => ({
                  position: i,
                  text: t.text,
                  mediaPaths: serializeMedia(t.media ?? []),
                })),
              },
            }
          : {}),
      },
      include: { tweets: { orderBy: { position: "asc" } } },
    });
  });

  if (orphanPaths.length) await deletePaths(orphanPaths);

  return Response.json({ thread });
}

// DELETE /api/threads/[id] — delete an owned thread (cascades to tweets/metrics).
export async function DELETE(_request: NextRequest, ctx: Ctx) {
  const userId = await getSessionUserId();
  if (!userId) return unauthorized();
  const { id } = await ctx.params;

  const existing = await prisma.thread.findFirst({ where: { id, userId } });
  if (!existing) return notFound();

  const tweets = await prisma.tweet.findMany({
    where: { threadId: id },
    select: { mediaPaths: true },
  });

  await prisma.thread.delete({ where: { id } });
  await deleteMediaFiles(tweets.map((t) => t.mediaPaths));
  return new Response(null, { status: 204 });
}
