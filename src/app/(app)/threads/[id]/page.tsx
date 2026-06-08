import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUserId } from "@/lib/session";
import { ThreadEditor } from "@/components/thread-editor";
import { AutoDmPanel } from "@/components/auto-dm-panel";
import { parseMedia } from "@/lib/media";

export default async function EditThreadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const userId = await requireUserId();
  const { id } = await params;

  const thread = await prisma.thread.findFirst({
    where: { id, userId },
    include: { tweets: { orderBy: { position: "asc" } } },
  });
  if (!thread) notFound();

  let autoDm: React.ReactNode = null;
  if (thread.status === "posted") {
    const rule = await prisma.autoDmRule.findUnique({
      where: { threadId: id },
      include: { recipients: { orderBy: { updatedAt: "desc" }, take: 10 } },
    });
    const stats = rule
      ? {
          gatedCount: await prisma.autoDmRecipient.count({
            where: { ruleId: rule.id, gateSentCount: { gt: 0 } },
          }),
          linkCount: await prisma.autoDmRecipient.count({
            where: { ruleId: rule.id, linkSentAt: { not: null } },
          }),
        }
      : { gatedCount: 0, linkCount: 0 };

    autoDm = (
      <div className="px-12 lg:px-20 pb-14">
        <AutoDmPanel
          threadId={thread.id}
          initial={
            rule
              ? {
                  enabled: rule.enabled,
                  keywords: JSON.parse(rule.keywords) as string[],
                  gateMessage: rule.gateMessage,
                  linkMessage: rule.linkMessage,
                }
              : null
          }
          stats={stats}
          recipients={(rule?.recipients ?? []).map((r) => ({
            id: r.id,
            xUsername: r.xUsername,
            gateSentCount: r.gateSentCount,
            linkSentAt: r.linkSentAt ? r.linkSentAt.toISOString() : null,
            lastError: r.lastError,
          }))}
        />
      </div>
    );
  }

  return (
    <>
      <ThreadEditor
        mode="edit"
        threadId={thread.id}
        initialTitle={thread.title ?? ""}
        initialTweets={thread.tweets.map((t) => t.text)}
        initialMedia={thread.tweets.map((t) => parseMedia(t.mediaPaths))}
      />
      {autoDm}
    </>
  );
}
