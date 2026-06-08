import { describe, expect, it } from "vitest";
import { buildAttributionLine } from "./attribute";

describe("buildAttributionLine", () => {
  it("uses the Arabic 'translated from' prefix and exact format", () => {
    expect(
      buildAttributionLine("elonmusk", "https://x.com/elonmusk/status/1"),
    ).toBe("مترجم عن @elonmusk — https://x.com/elonmusk/status/1");
  });

  it("adds @ when the handle lacks it", () => {
    expect(buildAttributionLine("nasa", "https://x.com/nasa/status/2")).toContain("@nasa");
  });

  it("does not double the @ when already present", () => {
    const out = buildAttributionLine("@nasa", "https://x.com/nasa/status/2");
    expect(out).toContain("@nasa");
    expect(out).not.toContain("@@");
  });

  it("preserves the URL verbatim", () => {
    const url = "https://x.com/a/status/123?ref=abc";
    expect(buildAttributionLine("a", url)).toContain(url);
  });
});
