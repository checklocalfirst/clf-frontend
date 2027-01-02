// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
vi.mock("@/lib/scriptFont", () => ({ satisfy: { className: "script" } }));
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
vi.mock("@/components/admin/look/photos", () => ({ useBusinessPhotos: () => ({ byId: new Map(), bySlug: new Map() }) }));
vi.mock("./ContactHistory", () => ({ default: () => <p>Their history</p> }));
vi.mock("@/components/admin/reviews/ReviewsPage", () => ({ default: () => <p>Approve queue</p> }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  mocks.search = "";
});

describe("ListingsBoardView", () => {
  it("starts with the business from ?open= open, in its own stage", () => {
    Element.prototype.scrollIntoView = vi.fn();
    mocks.accountType = "team";
    mocks.search = "open=9";
    mocks.board = [row("Elm Books And More", {}), row("Sage Soap", { stage: "live" })];
    render(<ListingsBoardView />);
    expect(screen.getByText("Their history")).toBeTruthy();
    expect(screen.queryByText("Elm Books And More")).toBeNull();
    expect(screen.getByRole("button", { name: "Close Sage Soap" })).toBeTruthy();
  });

  it("gives team accounts the board only, without the admin tabs", () => {
    mocks.accountType = "team";
    mocks.search = "tab=approve";
    mocks.board = [row("Elm Books", { submitted: true })];
    render(<ListingsBoardView />);
    expect(screen.queryByRole("tab")).toBeNull();
    expect(screen.queryByText("Approve queue")).toBeNull();
    expect(screen.getByRole("heading", { name: "Elm Books" })).toBeTruthy();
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
    expect(screen.queryByRole("link", { name: "Approve Sage Soap" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Open Sage Soap" }));
    expect(screen.getByRole("link", { name: "Put live in admin" }).getAttribute("href")).toBe("/admin/businesses/9");
  });

  it("opens the tab named in the address", () => {
    mocks.accountType = "admin";
    mocks.search = "tab=approve&type=photos";
    render(<ListingsBoardView />);
    expect(screen.getByText("Approve queue")).toBeTruthy();
  });

  it("shows one stage at a time, with the rest of a business behind Open", () => {
    mocks.accountType = "team";
    mocks.board = [
      row("Elm Books", {}),
      row("Sage Soap", {
        stage: "needs_work",
        we_can_do: [{ label: "About", required: true }, { label: "Keywords", required: false }],
        need_from_owner: [{ label: "Main photo", required: true }],
        contact: { owner_first_name: "Ana", phone: "7755550100", email: null },
      }),
    ];
    render(<ListingsBoardView />);
    // The team starts on what it can work on, not on what waits for Tessa.
    expect(screen.queryByText("Elm Books")).toBeNull();
    expect(screen.getByText(/^About/)).toBeTruthy();
    expect(screen.getByText(/^Main photo/)).toBeTruthy();
    expect(screen.queryByText("Keywords")).toBeNull();
    expect(screen.queryByText("Ana")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Open Sage Soap" }));
    expect(screen.getByText("Keywords")).toBeTruthy();
    expect(screen.getByText("Ana")).toBeTruthy();
    expect(screen.getByText("Their history")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ready for Tessa (1)" }));
    expect(mocks.replace).toHaveBeenCalledWith("/admin/team/listings?stage=ready", { scroll: false });
  });

  it("opens the stage named in the address", () => {
    mocks.accountType = "admin";
    mocks.search = "stage=live";
    mocks.board = [row("Elm Books", {}), row("Sage Soap", { stage: "live" })];
    render(<ListingsBoardView />);
    expect(screen.getByRole("heading", { name: "Sage Soap" })).toBeTruthy();
    expect(screen.queryByText("Elm Books")).toBeNull();
  });
});
