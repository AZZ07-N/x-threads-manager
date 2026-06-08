import { describe, expect, it } from "vitest";
import { selectTopTrends, type TrendResult } from "./rank";

const t = (name: string, tweetVolume: number | null): TrendResult => ({
  name,
  query: name,
  tweetVolume,
});

describe("selectTopTrends", () => {
  it("sorts by volume descending", () => {
    const out = selectTopTrends([t("a", 10), t("b", 50), t("c", 30)]);
    expect(out.map((x) => x.name)).toEqual(["b", "c", "a"]);
  });

  it("treats null volume as 0 (sorts last)", () => {
    const out = selectTopTrends([t("a", null), t("b", 5)]);
    expect(out.map((x) => x.name)).toEqual(["b", "a"]);
  });

  it("respects the limit", () => {
    const out = selectTopTrends([t("a", 3), t("b", 2), t("c", 1)], 2);
    expect(out.map((x) => x.name)).toEqual(["a", "b"]);
  });

  it("returns all when fewer than the limit", () => {
    expect(selectTopTrends([t("a", 1)], 10).length).toBe(1);
  });

  it("keeps original order for equal volumes (stable)", () => {
    const out = selectTopTrends([t("x", 5), t("y", 5), t("z", 5)]);
    expect(out.map((m) => m.name)).toEqual(["x", "y", "z"]);
  });
});
