import { prisma } from "@/lib/db";
import { fetchReplies } from "@/lib/x/fetch-replies";
import { checkFollows } from "@/lib/x/check-follow";
import { sendDm } from "@/lib/x/send-dm";
import { matchesKeywords, decideAction } from "@/lib/auto-dm/funnel";

/**
 * Process new replies for one auto-DM rule. For each new reply that matches a
 * keyword (and is not from the owner, and whose author has not already received
 * the link), check the follow relationship and send the link or the gate
 * message. Advances the rule's reply cursor so nothing is reprocessed. DM send
 * failures are recorded on the recipient and never crash the run.
 */
export async function processRuleReplies(ruleId: string): Promise<void> {
  const rule = await prisma.autoDmRule.findUnique({
    where: { id: ruleId },
    include: {
      thread: {
        include: { tweets: { orderBy: { position: "asc" } }, user: true },
      },
    },
  });
  if (!rule || !rule.enabled) return;

  const thread = rule.thread;
  if (thread.status !== "posted") return;

  const rootTweetId = thread.tweets[0]?.postedTweetId;
  if (!rootTweetId) return;

  const ownerXUserId = thread.user.xUserId;
  const ownerToken = thread.user.accessToken;
  const keywords = JSON.parse(rule.keywords) as string[];

  const replies = await fetchReplies(ownerToken, rootTweetId, rule.sinceReplyId);
  // No new replies: leave the cursor unchanged. since_id is exclusive on X's
  // side, so nothing is skipped — a transient empty result just re-fetches next tick.
  if (replies.length === 0) return;

  let cursor = rule.sinceReplyId;
  for (const reply of replies) {
    // Advance the cursor for every reply seen (matched or not). Compare ids
    // numerically with BigInt: X snowflake ids are numeric strings of varying
    // width, so a lexicographic string compare ("9" > "10") would mis-order them.
    if (!cursor || BigInt(reply.id) > BigInt(cursor)) cursor = reply.id;

    if (reply.authorId === ownerXUserId) continue; // never DM yourself
    if (!matchesKeywords(reply.text, keywords)) continue;

    const recipient = await prisma.autoDmRecipient.upsert({
      where: { ruleId_xUserId: { ruleId: rule.id, xUserId: reply.authorId } },
      create: {
        ruleId: rule.id,
        xUserId: reply.authorId,
        xUsername: reply.authorUsername,
      },
      update: { xUsername: reply.authorUsername },
    });

    // Link-once dedup: if they already got the link, ignore further comments.
    if (recipient.linkSentAt !== null) continue;

    const follows = await checkFollows(ownerToken, reply.authorId, ownerXUserId);
    // linkAlreadySent is always false here — the guard above already skipped
    // recipients who received the link. The gate may repeat per *new* matching
    // reply, but the per-rule cursor guarantees one gate per comment (no per-tick spam).
    const action = decideAction({ matched: true, follows, linkAlreadySent: false });

    if (action === "send-link") {
      // Atomically claim the link send so a concurrent run (manual "run now" +
      // the scheduler tick) can't double-send: only the updateMany that flips
      // linkSentAt from null wins. On send failure we reset it to null so a
      // future comment can retry; on success we just clear any prior error.
      const claim = await prisma.autoDmRecipient.updateMany({
        where: { id: recipient.id, linkSentAt: null },
        data: { linkSentAt: new Date() },
      });
      if (claim.count !== 1) continue; // another run already sent/claimed the link
      const res = await sendDm(ownerToken, reply.authorId, rule.linkMessage);
      await prisma.autoDmRecipient.update({
        where: { id: recipient.id },
        data: res.ok
          ? { lastError: null }
          : { linkSentAt: null, lastError: res.error ?? "DM failed" },
      });
    } else if (action === "send-gate") {
      const res = await sendDm(ownerToken, reply.authorId, rule.gateMessage);
      await prisma.autoDmRecipient.update({
        where: { id: recipient.id },
        data: res.ok
          ? {
              gateSentCount: { increment: 1 },
              lastGateAt: new Date(),
              lastError: null,
            }
          : { lastError: res.error ?? "DM failed" },
      });
    }
  }

  await prisma.autoDmRule.update({
    where: { id: rule.id },
    data: { sinceReplyId: cursor },
  });
}

/**
 * Process every enabled rule whose thread is posted. Returns the number of
 * rules processed. Called from the scheduler's DM tick.
 */
export async function processDueAutoDms(): Promise<number> {
  const rules = await prisma.autoDmRule.findMany({
    where: { enabled: true, thread: { status: "posted" } },
    select: { id: true },
  });

  let processed = 0;
  for (const { id } of rules) {
    try {
      await processRuleReplies(id);
      processed++;
    } catch (err) {
      console.error(`[auto-dm] failed to process rule ${id}:`, err);
    }
  }
  return processed;
}
