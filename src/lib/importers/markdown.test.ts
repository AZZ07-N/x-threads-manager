import { describe, expect, it } from "vitest";
import { parseMarkdownThreads } from "./markdown";

describe("parseMarkdownThreads", () => {
  it("splits a single untitled thread on `---` separators", () => {
    const input = "first beat\n\n---\n\nsecond beat";
    expect(parseMarkdownThreads(input)).toEqual([
      { title: undefined, tweets: ["first beat", "second beat"] },
    ]);
  });

  it("uses a top-level `#` heading as the thread title, not a tweet", () => {
    const input = "# My Thread\n\nopening\n\n---\n\nclosing";
    expect(parseMarkdownThreads(input)).toEqual([
      { title: "My Thread", tweets: ["opening", "closing"] },
    ]);
  });

  it("starts a new thread at each top-level heading", () => {
    const input = "# One\n\na\n\n---\n\nb\n\n# Two\n\nc";
    expect(parseMarkdownThreads(input)).toEqual([
      { title: "One", tweets: ["a", "b"] },
      { title: "Two", tweets: ["c"] },
    ]);
  });

  it("ignores blank chunks and returns an empty array for empty input", () => {
    expect(parseMarkdownThreads("   \n\n")).toEqual([]);
  });
});
