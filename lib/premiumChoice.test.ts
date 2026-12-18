import { describe, expect, it } from "vitest";
import { formatDay, readChoiceFragment } from "./premiumChoice";

describe("readChoiceFragment", () => {
  it("reads the token and the preselected choice", () => {
    expect(readChoiceFragment("#t=7.2027-03-14.abc&c=basic")).toEqual({ token: "7.2027-03-14.abc", choice: "basic" });
  });

  it("ignores an unknown choice and a missing token", () => {
    expect(readChoiceFragment("#c=gold")).toEqual({ token: null, choice: null });
    expect(readChoiceFragment("")).toEqual({ token: null, choice: null });
  });
});

describe("formatDay", () => {
  it("shows the calendar day as written", () => {
    expect(formatDay("2027-03-14")).toBe("March 14, 2027");
  });
});
