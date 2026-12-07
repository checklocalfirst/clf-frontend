import { describe, expect, it } from "vitest";
import { formatDate } from "./dates";

describe("formatDate", () => {
  it("writes the day as the site does, on Reno's calendar", () => {
    expect(formatDate("2026-12-07T18:00:00Z")).toBe("Dec 7, 2026");
    // 03:00 UTC on Dec 8 is still Dec 7 in Reno.
    expect(formatDate("2026-12-08T03:00:00Z")).toBe("Dec 7, 2026");
  });

  it("is empty for a missing or unreadable date", () => {
    expect(formatDate(null)).toBe("");
    expect(formatDate("not a date")).toBe("");
  });
});
