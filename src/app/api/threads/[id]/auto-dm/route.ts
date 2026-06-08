import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { badRequest, getSessionUserId, notFound, unauthorized } from "@/lib/api";
import { autoDmRuleSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

// GET /api/threads/[id]/auto-dm — return the rule (or null) plus simple stats.
export async function GET(_request: NextRequest, ctx: Ctx) {
  const userId = await getSessionUserId();
  if (!userId) return unauthorized();
  const { id } = await ctx.params;

  const thread = await prisma.thread.findFirst({ where: { id, userId } });
  if (!thread) return notFound();

  const rule = await prisma.autoDmRule.findUnique({
    where: { threadId: id },
    include: { recipients: { orderBy: { updatedAt: "desc" }, take: 10 } },
  });

  let stats = { gatedCount: 0, linkCount: 0 };
  if (rule) {
    const [gatedCount, linkCount] = await Promise.all([
      prisma.autoDmRecipient.count({
        where: { ruleId: rule.id, gateSentCount: { gt: 0 } },
      }),
      prisma.autoDmRecipient.count({
        where: { ruleId: rule.id, linkSentAt: { not: null } },
      }),
    ]);
    stats = { gatedCount, linkCount };
  }

  return Response.json({ rule, stats });
}

// PUT /api/threads/[id]/auto-dm — create or update the rule.
export async function PUT(request: NextRequest, ctx: Ctx) {
  const userId = await getSessionUserId();
  if (!userId) return unauthorized();
  const { id } = await ctx.params;

  const thread = await prisma.thread.findFirst({ where: { id, userId } });
  if (!thread) return notFound();

  const body = await request.json().catch(() => null);
  const parsed = autoDmRuleSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest("Invalid auto-DM rule", parsed.error.flatten());
  }
  const { enabled, keywords, gateMessage, linkMessage } = parsed.data;
  const data = {
    enabled,
    keywords: JSON.stringify(keywords),
    gateMessage,
    linkMessage,
  };

  const rule = await prisma.autoDmRule.upsert({
    where: { threadId: id },
    create: { threadId: id, ...data },
    update: data,
  });

  return Response.json({ rule });
}
