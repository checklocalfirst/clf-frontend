import { describe, expect, it } from "vitest";
import { CHANGE_ACTIONS } from "./changeLog";
import {
  ACTION_LABELS,
  actionLabel,
  entryTitle,
  fieldLabel,
  formatChangeValue,
  hoursChanges,
  listChanges,
  listedChanges,
} from "./changeLabels";

const names = { categories: new Map([[4, "Bakeries"], [15, "Coffee"]]) };

describe("change log labels", () => {
  it("names every action the API writes, and reads unknown ones as words", () => {
    for (const action of CHANGE_ACTIONS) expect(ACTION_LABELS[action]).toBeTruthy();
    expect(actionLabel("billing_updated")).toBe("Billing updated");
    expect(actionLabel("text_edit_published")).toBe("Wording edit published");
    expect(actionLabel("something_new")).toBe("Something new");
  });

  it("names keywords (the API's services) by their words, not as the business", () => {
    const added = { name: { from: null, to: "decaf" }, category_id: { from: null, to: 15 } };
    expect(entryTitle("service_created", added)).toBe("Keyword added: decaf");
    expect(entryTitle("service_deleted", { name: { from: "decaf", to: null } })).toBe("Keyword removed: decaf");
    expect(entryTitle("service_updated", { name: { from: "coffee", to: "decaf" } })).toBe("Keyword changed: decaf");
    expect(entryTitle("service_updated", { description: { from: null, to: "Half-caf too" } })).toBe("Keyword changed");
    expect(fieldLabel("name", "service_updated")).toBe("Keyword");
    expect(fieldLabel("name", "profile_updated")).toBe("Business name");
    // The heading already says which keyword was added; a rename is still listed.
    expect(listedChanges("service_created", added).map(([field]) => field)).toEqual(["category_id"]);
    expect(listedChanges("service_updated", { name: { from: "coffee", to: "decaf" } }).map(([field]) => field)).toEqual(["name"]);
    expect(entryTitle("profile_updated", { name: { from: "Old", to: "New" } })).toBe("Listing details updated");
  });

  it("names fields as the admin pages do", () => {
    expect(fieldLabel("primary_category_id")).toBe("Main category");
    expect(fieldLabel("show_email")).toBe("Email on listing");
    expect(fieldLabel("about_owner")).toBe("Meet the owner");
    expect(fieldLabel("some_new_field")).toBe("Some new field");
  });
});

describe("formatChangeValue", () => {
  it("shows category names instead of ids", () => {
    expect(formatChangeValue("primary_category_id", 15, names)).toBe("Coffee");
    expect(formatChangeValue("primary_category_id", 4, names)).toBe("Bakeries");
    expect(formatChangeValue("category_id", 99, names)).toBe("Category #99");
  });

  it("words the listing switches and other yes/no values", () => {
    expect(formatChangeValue("show_email", true, names)).toBe("Shown");
    expect(formatChangeValue("show_email", false, names)).toBe("Hidden");
    expect(formatChangeValue("hide_address", true, names)).toBe("Hidden");
    expect(formatChangeValue("is_comped", false, names)).toBe("No");
  });

  it("shows a calendar day (free Premium end) as that day, whatever the time zone", () => {
    const expected = new Date(2027, 2, 14).toLocaleDateString(undefined, { dateStyle: "medium" });
    expect(formatChangeValue("premium_until", "2027-03-14", names)).toBe(expected);
    expect(formatChangeValue("premium_until", null, names)).toBe("");
  });

  it("words statuses, billing and tiers", () => {
    expect(formatChangeValue("billing_status", "awaiting_payment", names)).toBe("Awaiting payment");
    expect(formatChangeValue("billing_status", "active", names)).toBe("Active");
    expect(formatChangeValue("status", "suspended", names)).toBe("Suspended");
    expect(formatChangeValue("business_tier", "premium", names)).toBe("Premium");
  });

  it("leaves empty values to the caller, and shows a slug as the listing's address", () => {
    expect(formatChangeValue("slug", null, names)).toBe("");
    expect(formatChangeValue("slug", "sierra-bakes", names)).toBe("/businesses/sierra-bakes");
    expect(formatChangeValue("location_types", ["storefront", "online"], names)).toBe("Storefront, Online only");
  });
});

describe("hoursChanges and listChanges", () => {
  it("lists only the days that changed, in words", () => {
    const before = { monday: { closed: false, open: "09:00", close: "17:00" }, tuesday: { closed: true } };
    const after = { monday: { closed: true }, tuesday: { closed: true } };
    expect(hoursChanges(before, after)).toEqual(["Monday: 9:00 AM – 5:00 PM → Closed"]);
    expect(hoursChanges(null, after)).toEqual(["Hours added"]);
  });

  it("says what was added and removed", () => {
    expect(listChanges("location_types", ["storefront"], ["storefront", "market"])).toBe("Added Markets & pop-ups");
    expect(listChanges("categories", ["Coffee"], ["Bakeries"])).toBe("Added Bakeries · Removed Coffee");
  });
});
