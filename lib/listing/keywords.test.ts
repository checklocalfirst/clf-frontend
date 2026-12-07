import { describe, expect, it } from "vitest";
import { sameKeyword, splitKeywords } from "./keywords";

describe("splitKeywords", () => {
  it("splits on commas and line breaks", () => {
    expect(splitKeywords("latte, mocha, decaf")).toEqual(["latte", "mocha", "decaf"]);
    expect(splitKeywords("latte\nmocha\r\ndecaf")).toEqual(["latte", "mocha", "decaf"]);
  });

  it("tidies spaces and drops blanks", () => {
    expect(splitKeywords("  cold   brew ,, ,\n")).toEqual(["cold brew"]);
    expect(splitKeywords(" , ")).toEqual([]);
  });

  it("drops repeats in any case, keeping the first spelling", () => {
    expect(splitKeywords("Latte, latte, LATTE, mocha")).toEqual(["Latte", "mocha"]);
  });

  it("leaves a single keyword alone", () => {
    expect(splitKeywords("pour over")).toEqual(["pour over"]);
  });
});

describe("sameKeyword", () => {
  it("ignores case", () => {
    expect(sameKeyword("Espresso", "espresso")).toBe(true);
    expect(sameKeyword("espresso", "espressos")).toBe(false);
  });
});
