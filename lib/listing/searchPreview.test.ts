import { describe, expect, it } from "vitest";
import { searchDescription, searchTitle } from "./searchPreview";

describe("searchTitle", () => {
  it("says where the business is", () => {
    expect(searchTitle({ name: "The Nest", city: "Reno", state: "NV" })).toBe("The Nest in Reno, NV");
  });

  it("doesn't repeat a city that's already in the name", () => {
    expect(searchTitle({ name: "Temple Yoga Reno", city: "Reno", state: "NV" })).toBe("Temple Yoga Reno");
  });

  it("is just the name for an online-only business, or one with no city", () => {
    expect(searchTitle({ name: "Little Outlaw", city: "Sparks", state: "NV", location_types: ["online"] })).toBe("Little Outlaw");
    expect(searchTitle({ name: "Blooming Meraki ", city: null, state: null })).toBe("Blooming Meraki");
  });
});

describe("searchDescription", () => {
  it("keeps a short description, on one line", () => {
    expect(searchDescription("Vintage finds.\n\nSince 2009.<br>Come in.")).toBe("Vintage finds. Since 2009. Come in.");
  });

  it("shortens a long one at a word, without leaving punctuation before the ellipsis", () => {
    const short = searchDescription(`${"a".repeat(150)}, ${"b".repeat(50)}`);
    expect(short).toBe(`${"a".repeat(150)}…`);
    expect(searchDescription("word ".repeat(100)).length).toBeLessThanOrEqual(160);
    expect(searchDescription("x".repeat(500))).toHaveLength(160);
  });
});
