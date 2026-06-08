import { describe, expect, it } from "vitest";
import { matchesKeywords, decideAction } from "./funnel";

describe("matchesKeywords", () => {
  it("matches a keyword as a case-insensitive substring", () => {
    expect(matchesKeywords("Thanks for this!", ["thanks"])).toBe(true);
    expect(matchesKeywords("THANKSGIVING", ["thanks"])).toBe(true); // substring by design
  });

  it("matches any keyword in the list", () => {
    expect(matchesKeywords("great link please", ["thanks", "link"])).toBe(true);
  });

  it("matches Arabic keywords", () => {
    expect(matchesKeywords("شكرا جزيلا", ["شكرا"])).toBe(true);
  });

  it("returns false when no keyword is present", () => {
    expect(matchesKeywords("nice thread", ["thanks", "link"])).toBe(false);
  });

  it("returns false for an empty keyword list", () => {
    expect(matchesKeywords("thanks", [])).toBe(false);
  });

  it("ignores blank/whitespace keywords", () => {
    expect(matchesKeywords("hello world", ["  "])).toBe(false);
  });
});

describe("decideAction", () => {
  it("skips when the reply did not match", () => {
    expect(decideAction({ matched: false, follows: true, linkAlreadySent: false })).toBe("skip");
  });

  it("skips when the link was already sent (dedup)", () => {
    expect(decideAction({ matched: true, follows: true, linkAlreadySent: true })).toBe("skip");
  });

  it("sends the link to a follower", () => {
    expect(decideAction({ matched: true, follows: true, linkAlreadySent: false })).toBe("send-link");
  });

  it("sends the gate to a non-follower", () => {
    expect(decideAction({ matched: true, follows: false, linkAlreadySent: false })).toBe("send-gate");
  });
});
