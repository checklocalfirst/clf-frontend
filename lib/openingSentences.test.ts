import { describe, expect, it } from "vitest";
import { openingSentences } from "./openingSentences";

describe("openingSentences", () => {
  it("carries on into the next paragraph", () => {
    expect(openingSentences("A salon.\n\nIt does hair! Lashes too.", 2)).toEqual(["A salon.", "It does hair!"]);
  });
  it("doesn't stop at a short form", () => {
    expect(openingSentences("Founded in 2018, Capone & Co. Scent Company makes candles. Ask Dr. Smith. More.", 2)).toEqual([
      "Founded in 2018, Capone & Co. Scent Company makes candles.",
      "Ask Dr. Smith.",
    ]);
  });
  it("gives what there is", () => {
    expect(openingSentences("Just one", 2)).toEqual(["Just one"]);
    expect(openingSentences("  ", 2)).toEqual([]);
  });
});
