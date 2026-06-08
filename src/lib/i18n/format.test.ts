import { describe, it, expect } from "vitest";
import { formatNumber, formatDate } from "./format";

describe("i18n format", () => {
  it("uses Western digits in both locales", () => {
    expect(formatNumber(1234, "ar")).toBe("1,234");
    expect(formatNumber(1234, "en")).toBe("1,234");
  });
  it("formats dates with Western digits and localized month", () => {
    const d = new Date("2026-05-28T10:00:00Z");
    expect(formatDate(d, "d MMM yyyy", "en")).toMatch(/28/);
    const ar = formatDate(d, "d MMM yyyy", "ar");
    expect(ar).toMatch(/28/); // Western digit retained
    expect(ar).not.toMatch(/[٠-٩]/); // no Arabic-Indic digits
  });
});
