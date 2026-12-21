import { describe, expect, it } from "vitest";
import { groupByStage, STAGES, type BoardListing } from "./listingsBoard";

const row = (name: string, stage: BoardListing["stage"]): BoardListing => ({ business_id: name.length, name, slug: name, stage, percent: 50, we_can_do: [], need_from_owner: [] });

describe("groupByStage", () => {
  it("puts each listing under its stage, keeping the API's order", () => {
    const groups = groupByStage([row("Elm", "ready"), row("Basin", "needs_work"), row("Alder", "live"), row("Cedar", "needs_work")]);
    expect(groups.needs_work.map((l) => l.name)).toEqual(["Basin", "Cedar"]);
    expect(groups.ready).toHaveLength(1);
    expect(groups.not_paid).toEqual([]);
  });

  it("has a title for every stage, ready first", () => {
    expect(STAGES.map((s) => s.stage)).toEqual(["ready", "needs_work", "live", "not_paid"]);
  });
});

describe("contact history wording", () => {
  it("names team contacts by how, and website emails by what they were", async () => {
    const { contactTitle } = await import("./listingsBoard");
    expect(contactTitle({ source: "team", channel: "instagram", email_kind: null })).toBe("Instagram DM");
    expect(contactTitle({ source: "website", channel: "email", email_kind: "finish_listing" })).toBe("Website email: Reminder: finish your listing");
    expect(contactTitle({ source: "website", channel: "email", email_kind: "something_new" })).toBe("Website email: something new");
  });

  it("says how long ago, so nobody doubles up", async () => {
    const { daysAgo } = await import("./listingsBoard");
    const now = new Date("2026-12-20T20:00:00Z");
    expect(daysAgo("2026-12-20T09:00:00Z", now)).toBe("today");
    expect(daysAgo("2026-12-19T09:00:00Z", now)).toBe("yesterday");
    expect(daysAgo("2026-12-15T20:00:00Z", now)).toBe("5 days ago");
  });
});
