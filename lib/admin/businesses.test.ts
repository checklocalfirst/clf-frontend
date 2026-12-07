import { describe, expect, it } from "vitest";
import { BUSINESS_STATUSES, statusChangeConfirmation } from "./businesses";

describe("statusChangeConfirmation", () => {
  it("asks before taking an approved listing off the site, and says so", () => {
    const ask = statusChangeConfirmation("Basin Bike Repair", "approved", "suspended");
    expect(ask).toEqual({
      title: "Set Basin Bike Repair to Suspended?",
      body: "This takes the listing off the site. Shoppers won't find Basin Bike Repair until it's approved again.",
      confirmLabel: "Set to Suspended",
    });
    expect(statusChangeConfirmation("X", "approved", "pending")?.body).toContain("takes the listing off the site");
    expect(statusChangeConfirmation("X", "approved", "rejected")).not.toBeNull();
  });

  it("doesn't ask for changes that leave the site as it is", () => {
    for (const from of BUSINESS_STATUSES) {
      if (from === "approved") continue;
      for (const to of BUSINESS_STATUSES) expect(statusChangeConfirmation("X", from, to)).toBeNull();
    }
    expect(statusChangeConfirmation("X", "approved", "approved")).toBeNull();
  });
});
