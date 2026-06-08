import { describe, expect, it } from "vitest";
import { autoDmRuleSchema, createThreadSchema, importSchema, tweetInputSchema } from "./validation";

describe("createThreadSchema", () => {
  it("rejects a thread with no tweets", () => {
    const result = createThreadSchema.safeParse({ tweets: [] });
    expect(result.success).toBe(false);
  });

  it("rejects a tweet that is only whitespace", () => {
    const result = createThreadSchema.safeParse({ tweets: [{ text: "   " }] });
    expect(result.success).toBe(false);
  });

  it("trims tweet text and the optional title", () => {
    const result = createThreadSchema.safeParse({
      title: "  Launch  ",
      tweets: [{ text: "  hello  " }],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.title).toBe("Launch");
      expect(result.data.tweets[0].text).toBe("hello");
    }
  });

  it("tolerates an over-limit tweet (drafts can exceed 280 and be fixed later)", () => {
    const result = createThreadSchema.safeParse({
      tweets: [{ text: "a".repeat(400) }],
    });
    expect(result.success).toBe(true);
  });
});

describe("tweetInputSchema media", () => {
  it("accepts a tweet with media", () => {
    const r = tweetInputSchema.safeParse({
      text: "hi",
      media: [
        { id: "1", path: "/uploads/1.jpg", type: "image", mime: "image/jpeg", name: "a.jpg", size: 10, altText: "" },
      ],
    });
    expect(r.success).toBe(true);
  });
  it("rejects a bad media type", () => {
    const r = tweetInputSchema.safeParse({
      text: "hi",
      media: [{ id: "1", path: "x", type: "audio", mime: "x", name: "x", size: 1, altText: "" }],
    });
    expect(r.success).toBe(false);
  });
});

describe("importSchema", () => {
  it("requires at least one thread with at least one tweet", () => {
    expect(importSchema.safeParse({ threads: [] }).success).toBe(false);
    expect(
      importSchema.safeParse({ threads: [{ tweets: [] }] }).success,
    ).toBe(false);
  });

  it("accepts parsed threads of raw tweet strings", () => {
    const result = importSchema.safeParse({
      threads: [{ title: "T", tweets: ["one", "two"] }],
    });
    expect(result.success).toBe(true);
  });
});

describe("autoDmRuleSchema", () => {
  const valid = {
    enabled: true,
    keywords: ["thanks", "link"],
    gateMessage: "Follow me first, then comment again.",
    linkMessage: "Here is your link: https://example.com",
  };

  it("accepts a valid rule", () => {
    expect(autoDmRuleSchema.safeParse(valid).success).toBe(true);
  });

  it("requires at least one keyword", () => {
    expect(autoDmRuleSchema.safeParse({ ...valid, keywords: [] }).success).toBe(false);
  });

  it("rejects an empty gate message", () => {
    expect(autoDmRuleSchema.safeParse({ ...valid, gateMessage: "  " }).success).toBe(false);
  });

  it("rejects an empty link message", () => {
    expect(autoDmRuleSchema.safeParse({ ...valid, linkMessage: "" }).success).toBe(false);
  });

  it("trims keywords and drops blanks", () => {
    const r = autoDmRuleSchema.safeParse({ ...valid, keywords: ["  thanks  ", "   "] });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.keywords).toEqual(["thanks"]);
  });
});
