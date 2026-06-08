import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { badRequest, getSessionUserId, unauthorized } from "@/lib/api";
import { createThreadSchema } from "@/lib/validation";
import { serializeMedia } from "@/lib/media";

// GET /api/threads?status=draft — list the current user's threads.
export async function GET(request: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return unauthorized();

  const status = request.nextUrl.searchParams.get("status") ?? undefined;

  const threads = await prisma.thread.findMany({
    where: { userId, ...(status ? { status } : {}) },
    orderBy: { updatedAt: "desc" },
    include: {
      tweets: { orderBy: { position: "asc" } },
      metrics: true,
    },
  });

  return Response.json({ threads });
}

// POST /api/threads — create a draft thread.
export async function POST(request: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return unauthorized();

  const body = await request.json().catch(() => null);
  const parsed = createThreadSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest("Invalid thread", parsed.error.flatten());
  }

  const { title, tweets } = parsed.data;

  const thread = await prisma.thread.create({
    data: {
      userId,
      title: title || null,
      status: "draft",
      tweets: {
        create: tweets.map((t, i) => ({
          position: i,
          text: t.text,
          mediaPaths: serializeMedia(t.media ?? []),
        })),
      },
    },
    include: { tweets: { orderBy: { position: "asc" } } },
  });

  return Response.json({ thread }, { status: 201 });
}
