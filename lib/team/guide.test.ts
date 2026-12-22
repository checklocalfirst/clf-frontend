import { describe, expect, it } from "vitest";
import { inlineParts, parseGuide } from "./guide";

describe("parseGuide", () => {
  it("reads every kind of block the guide uses", () => {
    const guide = [
      "# Left out",
      "## Photo shoots: before & after",
      "Plan ahead.",
      "",
      "### Before you go",
      "- [ ] Charge your phone",
      "- [ ] Clean the lens",
      "",
      "- Turn off flash",
      "",
      "1. Say hello",
      "2. Shoot outside",
      "",
      "| Day | Time |",
      "| --- | --- |",
      "| Monday | 6 PM |",
      "",
      "```",
      "Hook line",
      "",
      "- not a list",
      "```",
      "After.",
      "## Last",
    ].join("\n");

    expect(parseGuide(guide)).toEqual([
      {
        id: "photo-shoots-before-after",
        title: "Photo shoots: before & after",
        blocks: [
          { type: "text", text: "Plan ahead." },
          { type: "heading", text: "Before you go" },
          { type: "list", kind: "checks", items: ["Charge your phone", "Clean the lens"] },
          { type: "list", kind: "bullets", items: ["Turn off flash"] },
          { type: "list", kind: "steps", items: ["Say hello", "Shoot outside"] },
          { type: "table", head: ["Day", "Time"], rows: [["Monday", "6 PM"]] },
          { type: "example", text: "Hook line\n\n- not a list" },
          { type: "text", text: "After." },
        ],
      },
      { id: "last", title: "Last", blocks: [] },
    ]);
  });
});

describe("inlineParts", () => {
  it("finds bold words and web links, and leaves the rest alone", () => {
    expect(inlineParts("**Warm**, see [our site](https://www.checklocalfirst.com).")).toEqual([
      { text: "Warm", bold: true },
      { text: ", see " },
      { text: "our site", href: "https://www.checklocalfirst.com" },
      { text: "." },
    ]);
    expect(inlineParts("[Business] and [bad](javascript:x)")).toEqual([{ text: "[Business] and [bad](javascript:x)" }]);
  });
});
