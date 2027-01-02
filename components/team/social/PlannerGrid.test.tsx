// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ApiError } from "@/lib/api";
import type { SocialPost } from "@/lib/team/socialPlanner";
import PlannerGrid from "./PlannerGrid";

vi.mock("@/lib/scriptFont", () => ({ satisfy: { className: "script" } }));
const mocks = vi.hoisted(() => ({ posts: [] as unknown[], accountType: "team", refetch: vi.fn(), moveOnGrid: vi.fn(), success: vi.fn() }));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: { accountType: mocks.accountType } }), useToken: () => "token" }));
vi.mock("@/lib/useApiResource", () => ({ useApiResource: () => ({ data: mocks.posts, loading: false, error: null, refetch: mocks.refetch }) }));
vi.mock("@/components/dashboard/ToastProvider", () => ({ useToast: () => ({ success: mocks.success }) }));
vi.mock("@/lib/team/socialPlanner", async (original) => ({ ...(await original<object>()), moveOnGrid: mocks.moveOnGrid }));

const post = (id: number, extra: Partial<SocialPost> = {}): SocialPost => ({
  id,
  post_date: "2026-12-29",
  post_time: "09:00",
  kind: "spotlight",
  format: "carousel",
  platforms: ["instagram"],
  title: `Post ${id}`,
  business: null,
  caption: null,
  photos: [],
  media_link: null,
  status: "draft",
  review_note: null,
  posted_url: null,
  grid_order: id,
  instagram_posted_at: null,
  cover_url: null,
  video: null,
  trial_reel: false,
  campaign_id: null,
  evergreen: false,
  auto_post: false,
  publishing: false,
  publish_problem: null,
  publish_note: null,
  facebook_url: null,
  version: 1,
  created_by: null,
  ...extra,
});

const tiles = () => screen.getAllByRole("button", { name: /^Post \d/ }).map((tile) => tile.getAttribute("aria-label"));
const tile = (id: number) => screen.getByRole("button", { name: new RegExp(`^Post ${id},`) });

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-23T18:00:00Z"), toFake: ["Date"] });
  mocks.accountType = "team";
  mocks.moveOnGrid.mockReset().mockResolvedValue(undefined);
  mocks.refetch.mockReset();
  mocks.posts = [
    post(1, { status: "posted", post_date: "2026-12-20" }),
    post(2, { status: "approved", post_date: "2026-12-24", version: 4 }),
    post(3),
    post(4, { post_date: null, post_time: null }),
    post(5, { format: "story" }),
    post(6, { platforms: ["facebook"] }),
  ];
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("PlannerGrid", () => {
  it("shows Instagram's order: ideas, then the newest day first, without stories or Facebook-only posts", () => {
    render(<PlannerGrid month="2026-12" />);
    expect(tiles()).toEqual([
      "Post 4, No day yet, Draft",
      "Post 3, Tue, Dec 29, 9:00 AM, Draft",
      "Post 2, Thu, Dec 24, 9:00 AM, Approved",
      "Post 1, Sun, Dec 20, 9:00 AM, Posted, stays put",
    ]);
  });

  it("trades two pictures' days with two taps, and saves only on request", async () => {
    render(<PlannerGrid month="2026-12" />);
    fireEvent.click(tile(2));
    fireEvent.click(tile(3));
    expect(tiles()[1]).toBe("Post 2, Tue, Dec 29, 9:00 AM, Approved");
    expect(screen.getByText(/Thu, Dec 24, 9:00 AM → Tue, Dec 29, 9:00 AM. Tessa will need to approve it again/)).toBeTruthy();
    expect(mocks.moveOnGrid).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Save new order" }));
    await waitFor(() => expect(mocks.refetch).toHaveBeenCalled());
    expect(mocks.moveOnGrid).toHaveBeenCalledWith("token", [
      { id: 2, version: 4, takes: 3 },
      { id: 3, version: 1, takes: 2 },
    ]);
  });

  it("trades by dragging, and undoes it", () => {
    render(<PlannerGrid month="2026-12" />);
    const dataTransfer = { setData: vi.fn() };
    fireEvent.dragStart(tile(4), { dataTransfer });
    fireEvent.dragOver(tile(2), { dataTransfer });
    fireEvent.drop(tile(2), { dataTransfer });
    expect(tiles()[0]).toBe("Post 2, No day yet, Approved");
    expect(screen.getByText(/Goes back to a draft/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(tiles()[0]).toBe("Post 4, No day yet, Draft");
  });

  it("keeps posted pictures where they are", () => {
    render(<PlannerGrid month="2026-12" />);
    fireEvent.click(tile(3));
    fireEvent.click(tile(1));
    expect(screen.getByText(/This one stays put. It's already up./)).toBeTruthy();
    fireEvent.dragStart(tile(3), { dataTransfer: { setData: vi.fn() } });
    fireEvent.drop(tile(1));
    expect(screen.queryByText("New order, not saved yet")).toBeNull();
  });

  it("keeps the new order on screen when it doesn't save", async () => {
    mocks.moveOnGrid.mockRejectedValue(new ApiError(409, "Someone changed one of these posts."));
    render(<PlannerGrid month="2026-12" />);
    fireEvent.click(tile(2));
    fireEvent.click(tile(3));
    fireEvent.click(screen.getByRole("button", { name: "Save new order" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Someone changed one of these posts.");
    expect(tiles()[1]).toContain("Post 2");
  });
});
