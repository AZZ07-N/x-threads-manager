import { isMockX, xClientForToken } from "@/lib/x/client";
import { mockSendDm } from "@/lib/x/mock";

/**
 * Send a DM to `recipientXUserId`. Returns `{ ok: false, error }` instead of
 * throwing so the caller can record the failure (e.g. X refusing a DM to a
 * non-follower) and continue. Mock mode always succeeds.
 */
export async function sendDm(
  accessToken: string,
  recipientXUserId: string,
  text: string,
): Promise<{ ok: boolean; error?: string }> {
  if (isMockX) return mockSendDm(accessToken, recipientXUserId, text);
  try {
    // TODO(real X): unverified without paid API access. Needs dm.write scope.
    const client = xClientForToken(accessToken);
    await client.v2.sendDmToParticipant(recipientXUserId, { text });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
