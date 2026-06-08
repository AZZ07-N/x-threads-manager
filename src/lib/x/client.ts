import { TwitterApi } from "twitter-api-v2";
import { useMockX } from "@/lib/auth";

/** True when posting/metrics should be short-circuited with the mock client. */
export const isMockX = useMockX;

/**
 * Build a user-scoped twitter-api-v2 client from a stored OAuth 2.0 access
 * token. Returns null in mock mode (callers must branch on isMockX first).
 *
 * Token refresh is out of scope for the MVP: if a token has expired the call
 * will fail and the thread is marked `failed` for the user to retry. Refresh
 * lands when real keys are wired up.
 */
export function xClientForToken(accessToken: string): TwitterApi {
  return new TwitterApi(accessToken);
}
