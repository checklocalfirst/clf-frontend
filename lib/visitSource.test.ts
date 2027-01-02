// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ type: undefined as string | undefined }));
vi.mock("./session", () => ({ readSession: () => (session.type ? { accountType: session.type } : null) }));

const LISTING = "/businesses/the-nest";
let visit: typeof import("./visitSource");

beforeEach(async () => {
  vi.resetModules();
  localStorage.clear();
  session.type = undefined;
  visit = await import("./visitSource");
});

const referredBy = (url: string) => vi.spyOn(document, "referrer", "get").mockReturnValue(url);

describe("viewSource", () => {
  it.each([
    ["/", "home"],
    ["/search", "search"],
    ["/categories/food", "category"],
    ["/businesses/elm", "listing"],
    ["/about", "site"],
  ])("from our own %s", (page, source) => {
    visit.rememberPage(page);
    expect(visit.viewSource(LISTING)).toBe(source);
    // The same answer once the listing itself has been remembered.
    visit.rememberPage(LISTING);
    expect(visit.viewSource(LISTING)).toBe(source);
  });

  it.each([
    ["", "direct"],
    ["https://www.google.com/", "web_search"],
    ["https://l.instagram.com/", "social"],
    ["https://t.co/abc", "social"],
    ["https://www.visitrenotahoe.com/shops", "other_site"],
    [`${window.location.origin}/categories/food`, "category"],
  ])("arriving from %s", (url, source) => {
    referredBy(url);
    visit.rememberPage(LISTING);
    expect(visit.viewSource(LISTING)).toBe(source);
  });
});

describe("isShopper", () => {
  it("leaves out owners on their own listing, but not on others", () => {
    visit.rememberOwnListing("the-nest");
    expect(visit.isShopper("the-nest")).toBe(false);
    expect(visit.isShopper("elm")).toBe(true);
  });

  it.each(["admin", "team"])("leaves out a signed-in %s account", (type) => {
    session.type = type;
    expect(visit.isShopper("elm")).toBe(false);
  });
});
