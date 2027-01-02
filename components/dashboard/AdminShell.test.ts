import { describe, expect, it, vi } from "vitest";
import { currentLink } from "./AdminShell";

vi.mock("@/lib/scriptFont", () => ({ satisfy: { className: "script" } }));
vi.mock("@/components/Header", () => ({ default: () => null }));

describe("currentLink", () => {
  it("marks the page's own link", () => {
    expect(currentLink("/admin")).toBe("/admin");
    expect(currentLink("/admin/team/social")).toBe("/admin/team/social");
  });

  it("marks the link a page is part of", () => {
    expect(currentLink("/admin/businesses/7/photos")).toBe("/admin/businesses");
    expect(currentLink("/admin/services")).toBe("/admin/businesses");
    expect(currentLink("/admin/activity")).toBe("/admin/businesses");
    expect(currentLink("/admin/discounts/3/redemptions")).toBe("/admin/businesses");
    expect(currentLink("/admin/search-synonyms")).toBe("/admin/search-misses");
    expect(currentLink("/admin/search-results")).toBe("/admin/search-misses");
  });
});
