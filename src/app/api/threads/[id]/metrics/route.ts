import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { badRequest, getSessionUserId, notFound, unauthorized } from "@/lib/api";
import { fetchThreadMetrics } from "@/lib/x/fetch-metrics";

type Ctx = { params: Promise<{ id: string }> };

// POST /api/threads/[id]/metrics — refresh metrics for a posted thread now.
export async function POST(_request: NextRequest, ctx: Ctx) {
  const userId = await getSessionUserId();
  if (!userId) return unauthorized();
  const { id } = await ctx.params;

  const thread = await prisma.thread.findFirst({ where: { id, userId } });
  if (!thread) return notFound();
  if (thread.status !== "posted") {
    return badRequest("Only posted threads have metrics");
  }

  try {
    await fetchThreadMetrics(id);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return Response.json(
      { error: "Could not refresh metrics", details: message },
      { status: 502 },
    );
  }

  const metrics = await prisma.threadMetrics.findUnique({ where: { threadId: id } });
  return Response.json({ metrics });
}
