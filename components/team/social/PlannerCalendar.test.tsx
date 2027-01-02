// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { SocialBusiness, SocialPost } from "@/lib/team/socialPlanner";
import PlannerCalendar from "./PlannerCalendar";

vi.mock("@/lib/scriptFont", () => ({ satisfy: { className: "script" } }));
const mocks = vi.hoisted(() => ({ posts: [] as unknown[] }));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: { accountType: "team" } }), useToken: () => "token" }));
vi.mock("@/components/dashboard/ToastProvider", () => ({ useToast: () => ({ success: vi.fn() }) }));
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
    render(<PlannerCalendar month="2026-12" businesses={[]} businessesError={null} reloadBusinesses={vi.fn()} />);
    expect(screen.getAllByText("1 of 2 businesses featured")).toHaveLength(2);
    // Once in the month and once in the phone's list.
    expect(screen.getAllByText("Not marked posted")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Bikes welcome" }).getAttribute("href")).toBe("/admin/team/social?post=2&view=calendar&month=2026-12");
    expect(screen.getByRole("link", { name: "Someday reel" })).toBeTruthy();
  });

  it("opens a suggested slot with its day, time and type filled in", () => {
    mocks.posts = [];
    render(<PlannerCalendar month="2026-12" businesses={[]} businessesError={null} reloadBusinesses={vi.fn()} />);
    expect(screen.getAllByRole("link", { name: "Plan this: Business feature, Tuesday, December 29 at 9:00 AM" })[0].getAttribute("href")).toBe(
      "/admin/team/social?new=2026-12-29&kind=spotlight&format=undecided&time=09:00&view=calendar&month=2026-12"
    );
    expect(screen.queryByRole("link", { name: /December 22/ })).toBeNull();
  });

  it("lines up Premium members on the open feature days, ready to plan", () => {
    mocks.posts = [];
    const shop = (id: number, name: string, extra: Partial<SocialBusiness> = {}): SocialBusiness => ({
      id, name, slug: name, city: null, neighborhood: null, address_label: null, description: null, about_owner: null, instagram_url: null, premium: true, last_featured: null, features: 0, photos: [], ...extra,
    });
    const list = [shop(1, "Elm Books"), shop(2, "Basin Bikes", { features: 2, last_featured: "2026-11-03" }), shop(3, "Alder Cafe", { features: 1, last_featured: "2027-01-05" }), shop(4, "Quiet Desk", { premium: false })];
    render(<PlannerCalendar month="2026-12" businesses={list} businessesError={null} reloadBusinesses={vi.fn()} />);
    expect(screen.getByText("The 3 Premium members have had between 0 and 2 each in the past year.")).toBeTruthy();
    expect(screen.getByText("2 features in the past year. Last one Tue, Nov 3.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Plan a feature for Elm Books on Thursday, December 24" }).getAttribute("href")).toBe(
      "/admin/team/social?new=2026-12-24&kind=spotlight&format=reel&time=09:00&business=1&view=calendar&month=2026-12"
    );
    expect(screen.getAllByRole("link", { name: "Plan this: Meet the owner: Basin Bikes, Saturday, December 26 at 10:00 AM" })).toHaveLength(2);
    expect(screen.queryByRole("link", { name: /Plan a feature for Alder Cafe/ })).toBeNull();
    expect(screen.getByText("Already planned (1)")).toBeTruthy();
    expect(screen.queryByText("Quiet Desk")).toBeNull();
  });

  it("puts posts that didn't go up first, and says when it's practice", () => {
    mocks.posts = [post({ id: 4, title: "Stuck post", status: "scheduled", auto_post: true, publish_problem: "Meta said: no" })];
    render(<PlannerCalendar posting="practice" month="2026-12" businesses={[]} businessesError={null} reloadBusinesses={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "Didn't Go Up (1)" })).toBeTruthy();
    expect(screen.getByText(/This is practice mode/)).toBeTruthy();
  });
});
