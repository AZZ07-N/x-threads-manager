import { describe, expect, it } from "vitest";
import { TWEET_LIMIT, tweetWeightedLength, isWithinTweetLimit } from "./tweet-utils";

describe("tweetWeightedLength", () => {
  it("counts plain ASCII characters one-to-one", () => {
    expect(tweetWeightedLength("hello")).toBe(5);
  });

  it("counts any URL as 23 characters regardless of its real length", () => {
    const longUrl =
      "https://example.com/very/long/path/that/is/way/more/than/twenty/three/chars";
    expect(tweetWeightedLength(longUrl)).toBe(23);
  });

  it("treats the empty string as length 0", () => {
    expect(tweetWeightedLength("")).toBe(0);
  });
});

describe("isWithinTweetLimit", () => {
  it("accepts a tweet exactly at the 280 weighted-character limit", () => {
    expect(isWithinTweetLimit("a".repeat(TWEET_LIMIT))).toBe(true);
  });

  it("rejects a tweet one character over the limit", () => {
    expect(isWithinTweetLimit("a".repeat(TWEET_LIMIT + 1))).toBe(false);
  });
});
