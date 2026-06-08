import { describe, expect, it } from "vitest";
import { parseNumberedTweets } from "./numbered";

describe("parseNumberedTweets", () => {
  it("splits `1.` / `2.` style numbered lines and strips the marker", () => {
    const input = "1. First tweet\n2. Second tweet\n3. Third";
    expect(parseNumberedTweets(input)).toEqual([
      "First tweet",
      "Second tweet",
      "Third",
    ]);
  });

  it("splits `1/3` style markers", () => {
    const input = "1/3 alpha\n2/3 beta\n3/3 gamma";
    expect(parseNumberedTweets(input)).toEqual(["alpha", "beta", "gamma"]);
  });

  it("handles the `1/n` convention", () => {
    const input = "1/n hook\n2/n point";
    expect(parseNumberedTweets(input)).toEqual(["hook", "point"]);
  });

  it("keeps continuation lines with the tweet that precedes them", () => {
    const input = "1. line one\ncontinued\n2. two";
    expect(parseNumberedTweets(input)).toEqual(["line one\ncontinued", "two"]);
  });

  it("returns an empty array when there are no numbered markers", () => {
    expect(parseNumberedTweets("just some prose\nwith no numbers")).toEqual([]);
  });
});
