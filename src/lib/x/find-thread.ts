import { isMockX } from "@/lib/x/client";

/** A representative source thread for a trend. */
export type FoundThread = {
  authorHandle: string;
  tweetUrl: string;
  texts: string[]; // the tweet chain, ordered
};

// A few English template threads. The trend name is substituted into each.
// Mock mode picks one deterministically by hashing the trend name.
const MOCK_THREAD_TEMPLATES: string[][] = [
  [
    "Thread on {trend} — everything you need to know in 4 tweets.",
    "1/ The core idea: {trend} is reshaping how we think about the space.",
    "2/ The data is clear: adoption has grown 3x in the last 12 months.",
    "3/ TL;DR: {trend} is not hype — it's becoming infrastructure.",
  ],
  [
    "Why {trend} matters right now.",
    "1/ Context: most people are still underestimating {trend}.",
    "2/ Here's what changed this week and why it's a turning point.",
    "3/ What to watch next: regulation, tooling, and adoption curves.",
  ],
  [
    "A quick {trend} explainer for busy people.",
    "1/ The problem {trend} solves is bigger than it looks.",
    "2/ Three concrete examples you can try today.",
    "3/ Bookmark this — it'll age well.",
  ],
  [
    "{trend}: hype vs reality. Let's break it down.",
    "1/ The promise everyone is talking about.",
    "2/ The hard parts nobody mentions.",
    "3/ My honest take after digging in.",
  ],
  [
    "I spent a week studying {trend}. Notes below.",
    "1/ First, the fundamentals — kept simple.",
    "2/ Then the surprising part that changed my mind.",
    "3/ Finally, where I think this goes next.",
  ],
];

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

/**
 * Find a representative thread for a trend. Mock mode deterministically picks
 * one of a few English template threads (keyed on the trend name) and fills the
 * trend in; real mode searches X for a popular thread on the query.
 */
export async function findTopThread(
  query: string,
  trendName: string,
): Promise<FoundThread | null> {
  if (isMockX) {
    await new Promise((r) => setTimeout(r, 60));
    return mockFindThread(trendName);
  }
  return findViaApi(query, trendName);
}

function mockFindThread(trendName: string): FoundThread {
  const h = hash(trendName);
  const idx = h % MOCK_THREAD_TEMPLATES.length;
  const texts = MOCK_THREAD_TEMPLATES[idx].map((t) =>
    t.replace(/\{trend\}/g, trendName),
  );
  const handle = `mockuser_${idx}`;
  const tweetUrl = `https://x.com/${handle}/status/17${String(h).padStart(16, "0")}`;
  return { authorHandle: handle, tweetUrl, texts };
}

// TODO(real X): unverified without paid API access (Basic tier+). Search the
// query for a popular thread, then fetch its reply chain via conversation_id.
async function findViaApi(
  query: string,
  _trendName: string,
): Promise<FoundThread | null> {
  void query;
  throw new Error(
    "Real thread search is not configured (needs paid X API access).",
  );
}
