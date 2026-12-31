import { expect, it } from "vitest";
import { exampleWords } from "./exampleWords";

it("shows example write-ups only where the owner's own words are short", () => {
  const { about, owner } = exampleWords({ description: "I sell gifts.", about_owner: "A finished story. ".repeat(40) });
  expect(about?.text).toContain("vintage furniture");
  expect(owner).toBeUndefined();
  expect(exampleWords({}).owner?.text).toContain("dresser");
});
