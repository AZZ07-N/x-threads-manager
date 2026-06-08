import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { badRequest, getSessionUserId, unauthorized } from "@/lib/api";
import { importSchema } from "@/lib/validation";

// POST /api/threads/import — create N draft threads from parsed import payload.
export async function POST(request: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return unauthorized();

  const body = await request.json().catch(() => null);
  const parsed = importSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest("Invalid import payload", parsed.error.flatten());
  }

  const { threads } = parsed.data;

  const created = await prisma.$transaction(
    threads.map((t) =>
      prisma.thread.create({
        data: {
          userId,
          title: t.title || null,
          status: "draft",
          tweets: {
            create: t.tweets.map((text, i) => ({ position: i, text })),
          },
        },
        include: { tweets: { orderBy: { position: "asc" } } },
      }),
    ),
  );

  return Response.json({ created: created.length, threads: created }, { status: 201 });
}
