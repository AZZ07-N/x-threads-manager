// twitter-text ships only a default export at runtime (its ESM build has no
// named exports), even though @types declares named functions. Import the
// default object and pull parseTweet off it so this works under both Node
// (vitest) and Turbopack's ESM bundling.
import twitterText from "twitter-text";

const { parseTweet } = twitterText;

/** Maximum weighted length of a single tweet on x.com. */
export const TWEET_LIMIT = 25000;

/**
 * Weighted character count matching x.com's own algorithm: URLs count as 23,
 * CJK and most emoji count as 2, plain Latin characters as 1.
 */
export function tweetWeightedLength(text: string): number {
  return parseTweet(text).weightedLength;
}

/**
 * True when the text fits within a single tweet (per x.com's weighting).
 * Compares the weighted length against TWEET_LIMIT directly — parseTweet's
 * own `.valid` flag is hardcoded to 280 and ignores our configured limit.
 */
export function isWithinTweetLimit(text: string): boolean {
  return tweetWeightedLength(text) <= TWEET_LIMIT;
}
