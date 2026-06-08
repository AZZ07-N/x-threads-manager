import { isMockX, xClientForToken } from "@/lib/x/client";
import { mockCheckFollows } from "@/lib/x/mock";

/**
 * Whether `commenterXUserId` follows the owner (`ownerXUserId`). Mock mode is
 * deterministic; real mode uses the v1.1 friendship lookup.
 */
export async function checkFollows(
  accessToken: string,
  commenterXUserId: string,
  ownerXUserId: string,
): Promise<boolean> {
  if (isMockX) return mockCheckFollows(commenterXUserId, ownerXUserId);
  return checkViaApi(accessToken, commenterXUserId, ownerXUserId);
}

// TODO(real X): unverified without paid API access.
async function checkViaApi(
  accessToken: string,
  commenterXUserId: string,
  ownerXUserId: string,
): Promise<boolean> {
  const client = xClientForToken(accessToken);
  const rel = (await client.v1.friendship({
    source_id: commenterXUserId,
    target_id: ownerXUserId,
  })) as { relationship: { source: { following: boolean } } };
  // "source follows target" == commenter follows owner.
  return rel.relationship.source.following === true;
}
