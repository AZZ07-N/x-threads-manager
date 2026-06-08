import type { NextRequest } from "next/server";
import { getSessionUserId, unauthorized } from "@/lib/api";
import { runDiscoverPipeline } from "@/lib/discover/pipeline";

// POST /api/discover/scan — scan world trends and return translated draft
// candidates. POST (not GET) because a real-mode scan calls external APIs and
// incurs cost, so it must not be browser-prefetched or cached.
export async function POST(_request: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return unauthorized();

  try {
    const candidates = await runDiscoverPipeline();
    return Response.json({ candidates });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return Response.json(
      { error: "Scan failed", details: message },
      { status: 500 },
    );
  }
}
