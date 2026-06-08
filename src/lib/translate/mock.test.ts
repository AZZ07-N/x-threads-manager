import { describe, expect, it } from "vitest";
import { mockTranslateToArabic } from "./mock";

describe("mockTranslateToArabic", () => {
  it("is deterministic (same input → same output)", () => {
    expect(mockTranslateToArabic(["hello world"])).toEqual(
      mockTranslateToArabic(["hello world"]),
    );
  });

  it("preserves array length", () => {
    expect(mockTranslateToArabic(["a", "b", "c"]).length).toBe(3);
  });

  it("tags every output as placeholder Arabic", () => {
    for (const out of mockTranslateToArabic(["one", "two words here", ""])) {
      expect(out.startsWith("[ترجمة]")).toBe(true);
    }
  });

  it("maps the same word to the same Arabic word", () => {
    const [line] = mockTranslateToArabic(["climate climate"]);
    const parts = line.replace("[ترجمة] ", "").split(" ");
    expect(parts[0]).toBe(parts[1]);
  });
});
