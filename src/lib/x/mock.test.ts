import { describe, expect, it } from "vitest";
import { mockFetchReplies, mockCheckFollows, mockSendDm } from "./mock";

describe("mockFetchReplies", () => {
  it("returns the full pool when there is no cursor", async () => {
    const replies = await mockFetchReplies("root1", null);
    expect(replies.length).toBeGreaterThan(0);
    expect(replies[0]).toHaveProperty("authorId");
    expect(replies[0]).toHaveProperty("text");
  });

  it("returns only replies newer than the cursor", async () => {
    const all = await mockFetchReplies("root1", null);
    const lastId = all[all.length - 1].id;
    const afterLast = await mockFetchReplies("root1", lastId);
    expect(afterLast).toEqual([]);
    const afterFirst = await mockFetchReplies("root1", all[0].id);
    expect(afterFirst.length).toBe(all.length - 1);
  });

  it("produces ascending, equal-length ids (safe for string compare)", async () => {
    const all = await mockFetchReplies("root1", null);
    const ids = all.map((r) => r.id);
    const widths = new Set(ids.map((i) => i.length));
    expect(widths.size).toBe(1);
    expect([...ids]).toEqual([...ids].sort());
  });
});

describe("mockCheckFollows", () => {
  it("is deterministic for a given user id", async () => {
    const a = await mockCheckFollows("2002", "owner");
    const b = await mockCheckFollows("2002", "owner");
    expect(a).toBe(b);
  });

  it("returns false for odd-numbered ids and true for even", async () => {
    expect(await mockCheckFollows("2001", "owner")).toBe(false);
    expect(await mockCheckFollows("2004", "owner")).toBe(true);
  });
});

describe("mockSendDm", () => {
  it("succeeds in mock mode", async () => {
    const res = await mockSendDm("tok", "2001", "hello");
    expect(res.ok).toBe(true);
  });
});
