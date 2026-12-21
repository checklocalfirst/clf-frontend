import { describe, expect, it } from "vitest";
import { groupByStage, STAGES, type BoardListing } from "./listingsBoard";

const row = (name: string, stage: BoardListing["stage"]): BoardListing => ({ business_id: name.length, name, slug: name, stage, percent: 50, waiting_on: [], could_add: [] });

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
