// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { SocialPost } from "@/lib/team/socialPlanner";
import PlannerCalendar from "./PlannerCalendar";

const mocks = vi.hoisted(() => ({ posts: [] as unknown[] }));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: { accountType: "team" } }) }));
vi.mock("@/lib/useApiResource", () => ({ useApiResource: () => ({ data: mocks.posts, loading: false, error: null, refetch: vi.fn() }) }));

const post = (extra: Partial<SocialPost>): SocialPost => ({
  id: 1,
  post_date: "2026-12-22",
  post_time: "09:00",
  kind: "spotlight",
  format: "carousel",
  platforms: ["instagram"],
  title: "Post",
  business: { id: 1, name: "Elm Books", live: true },
  caption: null,
  photos: [],
  media_link: null,
  status: "approved",
  review_note: null,
  posted_url: null,
  grid_order: 1,
  version: 1,
  created_by: null,
  ...extra,
});

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-23T18:00:00Z"), toFake: ["Date"] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("PlannerCalendar", () => {
  it("counts the week's features, flags a post nobody marked posted, and lists what waits on Tessa and ideas", () => {
    mocks.posts = [
      post({}),
      post({ id: 2, title: "Bikes welcome", status: "ready", post_date: "2026-12-29", business: { id: 2, name: "Basin Bikes", live: true } }),
      post({ id: 3, title: "Someday reel", status: "draft", post_date: null, post_time: null, business: null }),
    ];
    render(<PlannerCalendar month="2026-12" businesses={[]} businessesError={null} />);
    expect(screen.getAllByText("1 of 2 businesses featured")).toHaveLength(2);
    expect(screen.getByText("Not marked posted")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Bikes welcome" }).getAttribute("href")).toBe("/admin/team/social?post=2&month=2026-12");
    expect(screen.getByRole("link", { name: "Someday reel" })).toBeTruthy();
  });

  it("opens a suggested slot with its day, time and type filled in", () => {
    mocks.posts = [];
    render(<PlannerCalendar month="2026-12" businesses={[]} businessesError={null} />);
    expect(screen.getByRole("link", { name: "Plan this: Business feature, Tuesday, December 29 at 9:00 AM" }).getAttribute("href")).toBe(
      "/admin/team/social?new=2026-12-29&kind=spotlight&format=carousel&time=09:00&month=2026-12"
    );
    expect(screen.queryByRole("link", { name: /December 22/ })).toBeNull();
  });
});
