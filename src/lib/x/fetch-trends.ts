import { TwitterApi } from "twitter-api-v2";
import { isMockX } from "@/lib/x/client";
import type { TrendResult } from "@/lib/discover/rank";

// Deterministic worldwide trends for mock mode — descending by volume so the
// ranking step is meaningfully exercised. Covers tech/news/sport/culture.
const MOCK_TRENDS: TrendResult[] = [
  { name: "#AIAct", query: "%23AIAct", tweetVolume: 95000 },
  { name: "#ClimateAction", query: "%23ClimateAction", tweetVolume: 82000 },
  { name: "GPT-5", query: "GPT-5", tweetVolume: 74000 },
  { name: "#Bitcoin", query: "%23Bitcoin", tweetVolume: 68000 },
  { name: "#WorldCup2026", query: "%23WorldCup2026", tweetVolume: 61000 },
  { name: "NASA", query: "NASA", tweetVolume: 55000 },
  { name: "#OpenSource", query: "%23OpenSource", tweetVolume: 48000 },
  { name: "#StartupLife", query: "%23StartupLife", tweetVolume: 42000 },
  { name: "TypeScript", query: "TypeScript", tweetVolume: 38000 },
  { name: "#HealthTech", query: "%23HealthTech", tweetVolume: 31000 },
  { name: "#Productivity", query: "%23Productivity", tweetVolume: 25000 },
  { name: "Linux", query: "Linux", tweetVolume: 19000 },
  { name: "#BookReview", query: "%23BookReview", tweetVolume: 12000 },
  { name: "#Photography", query: "%23Photography", tweetVolume: 9000 },
  { name: "DevOps", query: "DevOps", tweetVolume: 5000 },
];

/**
 * Fetch current worldwide trends. Mock mode returns a deterministic list; real
 * mode calls the X v1 trends endpoint (worldwide WOEID = 1).
 */
export async function fetchTrends(): Promise<TrendResult[]> {
  if (isMockX) {
    await new Promise((r) => setTimeout(r, 100));
    return MOCK_TRENDS;
  }
  return fetchViaApi();
}

// TODO(real X): unverified without paid API access (Basic tier+). v1 trends use
// an APP-ONLY bearer client (X_BEARER_TOKEN), not the user's OAuth token.
async function fetchViaApi(): Promise<TrendResult[]> {
  const bearer = process.env.X_BEARER_TOKEN;
  if (!bearer) {
    throw new Error("X_BEARER_TOKEN is not configured for trends lookup");
  }
  const client = new TwitterApi(bearer);
  const places = await client.v1.trendsByPlace(1);
  const trends = places[0]?.trends ?? [];
  return trends.map((t) => ({
    name: t.name,
    query: t.query,
    tweetVolume: t.tweet_volume ?? null,
  }));
}
