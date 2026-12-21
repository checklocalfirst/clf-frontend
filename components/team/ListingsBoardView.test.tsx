// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { BoardListing } from "@/lib/team/listingsBoard";
import ListingsBoardView from "./ListingsBoardView";

const row = (name: string, extra: Partial<BoardListing>): BoardListing => ({
  business_id: name.length,
  name,
  slug: name,
  stage: "ready",
  percent: 90,
  we_can_do: [],
  need_from_owner: [],
  ...extra,
});

const mocks = vi.hoisted(() => ({
  accountType: "admin" as string,
  search: "",
  replace: vi.fn(),
  board: [] as unknown[],
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(mocks.search),
  usePathname: () => "/admin/team/listings",
  useRouter: () => ({ replace: mocks.replace }),
}));
vi.mock("@/lib/auth", () => ({ useToken: () => "token", useAuth: () => ({ user: { accountType: mocks.accountType } }) }));
vi.mock("@/lib/useApiResource", () => ({ useApiResource: () => ({ data: mocks.board, loading: false, error: null, refetch: vi.fn() }) }));
vi.mock("@/components/admin/NeedsAttentionProvider", () => ({
  useNeedsAttention: () => ({ data: { incomplete: [], never_signed_in: [], ready_for_review: [], photos_pending: 2, text_edits_pending: 0 }, loading: false, error: null, refetch: vi.fn() }),
}));
vi.mock("@/components/admin/reviews/ReviewsPage", () => ({ default: () => <p>Approve queue</p> }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  mocks.search = "";
});

describe("ListingsBoardView", () => {
  it("gives team accounts the board only, without the admin tabs", () => {
    mocks.accountType = "team";
    mocks.search = "tab=approve";
    mocks.board = [row("Elm Books", { submitted: true })];
    render(<ListingsBoardView />);
    expect(screen.queryByRole("tab")).toBeNull();
    expect(screen.queryByText("Approve queue")).toBeNull();
    expect(screen.getByText("Elm Books")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Approve/ })).toBeNull();
  });

  it("gives admins the Board, Approve, Reminders and Signup problems tabs", () => {
    mocks.accountType = "admin";
    mocks.board = [row("Elm Books", { submitted: true }), row("Sage Soap", { submitted: false })];
    render(<ListingsBoardView />);
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      expect.stringContaining("Board"),
      expect.stringContaining("Approve"),
      expect.stringContaining("Reminders"),
      expect.stringContaining("Signup problems"),
    ]);
    expect(screen.getByRole("link", { name: "Approve Elm Books" }).getAttribute("href")).toBe("?tab=approve&type=listings");
    expect(screen.getByRole("link", { name: "Put live in admin" }).getAttribute("href")).toBe("/admin/businesses/9");
  });

  it("opens the tab named in the address", () => {
    mocks.accountType = "admin";
    mocks.search = "tab=approve&type=photos";
    render(<ListingsBoardView />);
    expect(screen.getByText("Approve queue")).toBeTruthy();
  });
});
