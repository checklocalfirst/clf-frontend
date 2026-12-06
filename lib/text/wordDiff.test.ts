import { describe, expect, it } from "vitest";
import { sameWords, tokenize, wordDiff, type DiffPart } from "./wordDiff";

const side = (parts: DiffPart[], keep: DiffPart["type"]) =>
  parts.filter((part) => part.type === "same" || part.type === keep).map((part) => part.text).join("");

describe("wordDiff", () => {
  it("marks a replaced word", () => {
    expect(wordDiff("We sell fresh bread daily.", "We bake fresh bread daily.")).toEqual([
      { type: "same", text: "We " },
      { type: "removed", text: "sell " },
      { type: "added", text: "bake " },
      { type: "same", text: "fresh bread daily." },
    ]);
  });

  it("marks added and removed runs, merging neighbours", () => {
    expect(wordDiff("Open studio on weekends.", "Open studio and classes on weekends and evenings.")).toEqual([
      { type: "same", text: "Open studio " },
      { type: "added", text: "and classes " },
      { type: "same", text: "on weekends " },
      { type: "added", text: "and evenings" },
      { type: "same", text: "." },
    ]);
  });

  it("treats empty text as all added or all removed", () => {
    expect(wordDiff("", "Hello there")).toEqual([{ type: "added", text: "Hello there" }]);
    expect(wordDiff("Hello there", "")).toEqual([{ type: "removed", text: "Hello there" }]);
    expect(wordDiff("", "")).toEqual([]);
  });

  it("ignores changes in spacing between words", () => {
    expect(wordDiff("One  two\nthree", "One two three")).toEqual([{ type: "same", text: "One two three" }]);
    expect(sameWords("One  two\nthree", "One two three")).toBe(true);
    expect(sameWords("One two", "One too")).toBe(false);
  });

  it("gives back each side exactly", () => {
    const before = "  Family run since 1998.\n\nWe fix bikes, sell parts and teach repair classes.";
    const after = "Family owned since 1998.\n\nWe fix and sell bikes, and teach free repair classes every month.";
    const parts = wordDiff(before, after);
    expect(side(parts, "added")).toBe(after);
    expect(side(parts, "removed").replace(/\s+/g, "")).toBe(before.replace(/\s+/g, ""));
  });

  it("keeps a long text with a small change cheap and exact", () => {
    const words = Array.from({ length: 4000 }, (_, i) => `word${i}`);
    const before = words.join(" ");
    const after = [...words.slice(0, 2000), "NEW", ...words.slice(2000)].join(" ");
    const parts = wordDiff(before, after);
    expect(parts.filter((part) => part.type !== "same")).toEqual([{ type: "added", text: "NEW " }]);
  });

  it("falls back to one removal and one addition when the middle is huge", () => {
    const before = Array.from({ length: 3000 }, (_, i) => `a${i}`).join(" ");
    const after = Array.from({ length: 3000 }, (_, i) => `b${i}`).join(" ");
    expect(wordDiff(before, after).map((part) => part.type)).toEqual(["removed", "added"]);
  });
});

describe("tokenize", () => {
  it("keeps the spaces after each word", () => {
    expect(tokenize("  a b\n c")).toEqual(["  ", "a ", "b\n ", "c"]);
  });

  it("splits punctuation off, keeping apostrophes inside words", () => {
    expect(tokenize("Reno's best, since 1998.")).toEqual(["Reno's ", "best", ", ", "since ", "1998", "."]);
  });

  it("separates a punctuation change from the word", () => {
    expect(wordDiff("Fresh bread.", "Fresh bread!")).toEqual([
      { type: "same", text: "Fresh bread" },
      { type: "removed", text: "." },
      { type: "added", text: "!" },
    ]);
  });
});
