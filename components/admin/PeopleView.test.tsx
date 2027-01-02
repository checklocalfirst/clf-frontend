// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { businessStage } from "@/lib/admin/users";
import PeopleView from "./PeopleView";

const mocks = vi.hoisted(() => ({ search: "", replace: vi.fn(), list: vi.fn(), counts: vi.fn() }));
vi.mock("@/lib/scriptFont", () => ({ satisfy: { className: "script" } }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(mocks.search),
  usePathname: () => "/admin/users",
  useRouter: () => ({ replace: mocks.replace }),
}));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: { user_id: "me", access_token: "t" } }) }));
vi.mock("@/lib/admin/users", async (real) => ({ ...(await real<object>()), listAdminUsers: mocks.list, getPeopleCounts: mocks.counts }));

const person = (extra: object) => ({ user_id: "u", first_name: "Sam", last_name: "Lee", email: "sam@example.com", account_type: "business", created_at: "2026-12-01T20:00:00Z", ...extra });
function setup(search: string, people: object[]) {
  mocks.search = search;
  mocks.counts.mockResolvedValue({ owners: 53, members: 4, free: 26, team: 4 });
  mocks.list.mockResolvedValue({ data: people, pagination: { page: 1, limit: 20, total: people.length, totalPages: 1 } });
  render(<PeopleView />);
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("PeopleView", () => {
  it("opens on business owners, with their business and where it is", async () => {
    setup("", [person({ businesses: [{ id: 4, name: "Elm Books", slug: "elm", status: "approved", billing_status: "active" }] }), person({ user_id: "v", businesses: [] })]);
    expect((await screen.findByRole("link", { name: "Elm Books" })).getAttribute("href")).toBe("/admin/businesses/4");
    expect(screen.getByText("Live")).toBeTruthy();
    expect(screen.getByText("No business yet")).toBeTruthy();
    expect(mocks.list).toHaveBeenCalledWith("t", { page: 1, limit: 20, group: "owners" });
    fireEvent.click(await screen.findByRole("button", { name: "Free accounts (26)" }));
    expect(mocks.replace).toHaveBeenCalledWith("/admin/users?group=free", { scroll: false });
  });

  it("shows a member's start date, or when they joined if it isn't known", async () => {
    setup("group=members", [person({ premium_since: "2026-12-15T20:00:00Z" }), person({ user_id: "v", premium_since: null })]);
    expect(await screen.findByText("Dec 15, 2026")).toBeTruthy();
    expect(screen.getByText("Joined Dec 1, 2026")).toBeTruthy();
  });

  it("names where a business is", () => {
    expect([["approved", "active"], ["pending", "active"], ["pending", "awaiting_payment"], ["suspended", "active"]].map(([status, billing_status]) => businessStage({ status, billing_status } as never))).toEqual([
      "Live", "Not live yet", "Not paid yet", "Suspended",
    ]);
  });
});
