import { describe, it, expect } from "vitest";
import { makeT } from "./translate";
import en from "./dictionaries/en";
import ar from "./dictionaries/ar";

describe("makeT", () => {
  it("looks up nested keys", () => {
    expect(makeT(en, "en")("nav.drafts")).toBe("Drafts");
  });
  it("interpolates vars", () => {
    expect(makeT(en, "en")("import.overLimit", { n: 3 })).toBe("3 over limit");
  });
  it("selects plural form by count (en)", () => {
    const t = makeT(en, "en");
    expect(t("common.tweets", { n: 1 })).toBe("1 tweet");
    expect(t("common.tweets", { n: 5 })).toBe("5 tweets");
  });
  it("selects plural form by count (ar)", () => {
    const t = makeT(ar, "ar");
    expect(t("common.tweets", { n: 1 })).toContain("تغريدة");
    expect(t("common.tweets", { n: 3 })).toContain("تغريدات");
  });
  it("returns the key when missing", () => {
    expect(makeT(en, "en")("does.not.exist")).toBe("does.not.exist");
  });
});
