import { describe, expect, it } from "vitest";
import type { Business } from "@/lib/directory";
import type { BoardListing } from "@/lib/team/listingsBoard";
import { findResults, insidePages, matchRank, type FindSources } from "./find";
import type { AdminUser } from "./users";

const listing = (business_id: number, name: string, owner = "Ann"): BoardListing => ({
  business_id, name, slug: name, stage: "live", percent: 90, we_can_do: [], need_from_owner: [],
  contact: { owner_first_name: owner, phone: null, email: null },
});
const sources = (extra: Partial<FindSources> = {}): FindSources => ({
  isAdmin: true, pages: [{ label: "People", href: "/admin/users", words: "users accounts" }], listings: [], businesses: [], people: [], ...extra,
});

describe("matchRank", () => {
  it("ignores capitals, accents and apostrophes", () => {
    expect(matchRank("Studio Lié", "studio lie")).toBe(0);
    expect(matchRank("Joe’s Diner", "joes")).toBe(0);
  });
  it("puts the start of a name before the start of a word, then anywhere", () => {
    expect([matchRank("Nest Shop", "nest"), matchRank("The Nest", "nest"), matchRank("Honest Co", "nest"), matchRank("The Nest", "nest co")]).toEqual([0, 1, 2, null]);
  });
});

describe("findResults", () => {
  it("lists businesses best match first, with admin links", () => {
    const listings = [listing(1, "Honest Co"), listing(2, "The Nest"), listing(3, "Nest Shop")];
    const found = findResults("nest", sources({ listings }));
    expect(found.map(({ label }) => label)).toEqual(["Nest Shop", "The Nest", "Honest Co"]);
    expect(found[1]).toMatchObject({ href: "/admin/businesses/2", detail: "Live" });
  });
  it("adds businesses that are off the board, without listing any twice", () => {
    const businesses = [{ id: 2, name: "The Nest", status: "approved" }, { id: 9, name: "Old Nest", status: "suspended" }] as Business[];
    const found = findResults("nest", sources({ listings: [listing(2, "The Nest")], businesses }));
    expect(found.map(({ label, detail }) => [label, detail])).toEqual([["Old Nest", "Suspended"], ["The Nest", "Live"]]);
  });
  it("sends team accounts to the board, where they can see the business", () => {
    const found = findResults("ann", sources({ isAdmin: false, pages: [], listings: [listing(2, "The Nest")] }));
    expect(found[0].href).toBe("/admin/team/listings?open=2");
  });
  it("finds people by name or email, and pages by other names for them", () => {
    const people = [{ user_id: "u", first_name: "Sam", last_name: "Lee", email: "sam@example.com", account_type: "user" }] as AdminUser[];
    expect(findResults("lee sam", sources({ people }))[0].href).toBe("/admin/users/u");
    expect(findResults("accounts", sources())[0].label).toBe("People");
  });
  it("offers team accounts no admin-only page", () => {
    expect(insidePages(false).every(({ href }) => href.startsWith("/admin/team/social"))).toBe(true);
  });
});
