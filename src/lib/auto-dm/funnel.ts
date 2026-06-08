// Pure funnel logic for the auto-DM feature. No I/O — fully unit-testable.

/** A reply fetched from x.com (or the mock), normalized for the funnel. */
export type Reply = {
  id: string;
  authorId: string;
  authorUsername: string;
  text: string;
  createdAt: Date;
};

export type FunnelAction = "send-link" | "send-gate" | "skip";

/**
 * True when `text` contains any of `keywords` as a case-insensitive substring.
 * Blank keywords are ignored. An empty list never matches.
 */
export function matchesKeywords(text: string, keywords: string[]): boolean {
  const haystack = text.toLowerCase();
  return keywords.some((k) => {
    const needle = k.trim().toLowerCase();
    return needle.length > 0 && haystack.includes(needle);
  });
}

/**
 * Decide what to do for one matched-or-unmatched reply, given the recipient's
 * state. Followers get the link; non-followers get the gate; anyone who already
 * received the link (or whose reply did not match) is skipped.
 */
export function decideAction(input: {
  matched: boolean;
  follows: boolean;
  linkAlreadySent: boolean;
}): FunnelAction {
  if (!input.matched) return "skip";
  if (input.linkAlreadySent) return "skip";
  return input.follows ? "send-link" : "send-gate";
}
