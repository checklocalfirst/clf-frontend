import { describe, expect, it, vi } from "vitest";
import { BUSINESS_STATUSES, listAdminBusinesses, statusChangeConfirmation } from "./businesses";

const apiFetch = vi.hoisted(() => vi.fn());
vi.mock("../api", () => ({ apiFetch }));

describe("listAdminBusinesses", () => {
  it("asks the API for one status, so the pages and totals match the filter", async () => {
    apiFetch.mockResolvedValue({ data: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } });
    await listAdminBusinesses("t", { page: 2, limit: 20, status: "suspended" });
    expect(apiFetch).toHaveBeenLastCalledWith("/admin/businesses?page=2&limit=20&status=suspended", { token: "t" });
    await listAdminBusinesses("t", { page: 1, limit: 20 });
    expect(apiFetch).toHaveBeenLastCalledWith("/admin/businesses?page=1&limit=20", { token: "t" });
  });

  it("sends a trimmed name search and the A to Z order, and leaves out the defaults", async () => {
    apiFetch.mockResolvedValue({ data: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } });
    await listAdminBusinesses("t", { page: 1, limit: 20, q: "  black hole ", sort: "name" });
    expect(apiFetch).toHaveBeenLastCalledWith("/admin/businesses?page=1&limit=20&q=black+hole&sort=name", { token: "t" });
    await listAdminBusinesses("t", { page: 1, q: "   ", sort: "newest" });
    expect(apiFetch).toHaveBeenLastCalledWith("/admin/businesses?page=1", { token: "t" });
  });
});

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
