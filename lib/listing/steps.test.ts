import { describe, expect, it } from "vitest";
import { nextAction, nextUnfinishedStep, stepPosition, wizardLinks } from "./steps";
import { readOwnerListing } from "./types";

const KEYS = { basics: true, category: true, contact: true, location: true, links: false, photos: false, hours: true, owner_story: true };

/** An owner's listing with these checklist items done (required ones as in the API). */
function listing(done: Partial<typeof KEYS> = {}, extra: Record<string, unknown> = {}) {
  const items = Object.entries({ ...KEYS, basics: false, category: false, ...done }).map(([key, isDone]) => ({
    key,
    label: key,
    done: isDone,
    required: ["basics", "category", "contact", "location"].includes(key),
    href: "",
  }));
  return readOwnerListing({
    slug: "nest",
    status: "pending",
    business_tier: "basic",
    billing_status: "awaiting_payment",
    completeness: { percent: 0, ready_to_submit: items.every((i) => i.done || !i.required), items },
    ...extra,
  });
}
const built = { basics: true, category: true };

describe("the short flow", () => {
  it("counts on from signup, leaving 7 for the plan", () => {
    const at = (key: Parameters<typeof stepPosition>[0]) => stepPosition(key, listing())?.index;
    expect([at("links"), at("about"), at("categories"), at("photos"), at("review")]).toEqual([3, 4, 5, 6, 8]);
    expect(stepPosition("hours", listing())).toBeNull();
    expect(stepPosition("about", listing({}, { status: "approved" }))).toBeNull();
  });

  it("asks for the plan after photos, once the listing has what it needs and only if it isn't picked", () => {
    expect(wizardLinks("photos", listing(built)).next).toBe("/signup?type=business");
    expect(wizardLinks("photos", listing()).next).toBe("/dashboard/listing/review");
    expect(wizardLinks("photos", listing(built, { billing_status: "active" })).next).toBe("/dashboard/listing/review");
  });

  it("sends other parts, and edits after submitting, back to the dashboard", () => {
    expect(wizardLinks("hours", listing())).toEqual({ back: null, next: "/dashboard" });
    expect(wizardLinks("about", listing(built, { listing_submitted_at: "2026-12-30T00:00:00Z" })).next).toBe("/dashboard");
  });
});

describe("what's next", () => {
  it("goes one thing at a time: links, about, category, photos", () => {
    expect(nextUnfinishedStep(listing())).toBe("links");
    // Skipped links don't come back once the description is in.
    expect(nextUnfinishedStep(listing({ basics: true }))).toBe("categories");
    expect(nextUnfinishedStep(listing(built))).toBe("photos");
    expect(nextUnfinishedStep(listing({ ...built, photos: true }))).toBe("review");
  });

  it("asks for Meet the owner and the hours too, and holds the plan until they're in", () => {
    expect(nextAction(listing({ ...built, owner_story: false }))?.title).toBe("Add your Meet the owner story");
    expect(nextAction(listing({ ...built, hours: false }))?.title).toBe("Add your hours");
    expect(wizardLinks("photos", listing({ ...built, hours: false })).next).toBe("/dashboard/listing/review");
  });

  it("asks for required parts, then the plan, then submitting, then photos, then nothing", () => {
    const submitted = { billing_status: "active", listing_submitted_at: "2026-12-30T00:00:00Z" };
    expect(nextAction(listing({ basics: true }))?.title).toBe("Pick your category");
    expect(nextAction(listing(built))?.title).toBe("Pick your plan");
    expect(nextAction(listing(built, { billing_status: "active" }))?.title).toBe("Submit your listing");
    expect(nextAction(listing(built, submitted))?.title).toBe("Add your photos");
    expect(nextAction(listing({ ...built, photos: true }, submitted))).toBeNull();
  });
});
