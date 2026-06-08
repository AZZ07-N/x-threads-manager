import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { badRequest, getSessionUserId, notFound, unauthorized } from "@/lib/api";
import { processRuleReplies } from "@/lib/x/auto-dm";

type Ctx = { params: Promise<{ id: string }> };

// POST /api/threads/[id]/auto-dm/run — run the funnel once for this thread now.
export async function POST(_request: NextRequest, ctx: Ctx) {
  const userId = await getSessionUserId();
  if (!userId) return unauthorized();
  const { id } = await ctx.params;

  const thread = await prisma.thread.findFirst({ where: { id, userId } });
  if (!thread) return notFound();
  if (thread.status !== "posted") {
    return badRequest("Auto-DM only runs on posted threads");
  }

  const rule = await prisma.autoDmRule.findUnique({ where: { threadId: id } });
  if (!rule) return badRequest("No auto-DM rule configured for this thread");
  if (!rule.enabled) return badRequest("Auto-DM rule is disabled");

  try {
    await processRuleReplies(rule.id);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return Response.json(
      { error: "Auto-DM run failed", details: message },
      { status: 502 },
    );
  }

  const [gatedCount, linkCount] = await Promise.all([
    prisma.autoDmRecipient.count({
      where: { ruleId: rule.id, gateSentCount: { gt: 0 } },
    }),
    prisma.autoDmRecipient.count({
      where: { ruleId: rule.id, linkSentAt: { not: null } },
    }),
  ]);

  return Response.json({ stats: { gatedCount, linkCount } });
}
