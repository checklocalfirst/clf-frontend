// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Campaign } from "@/lib/team/campaigns";
import type { SocialBusiness, SocialPost } from "@/lib/team/socialPlanner";
import CampaignPage from "./CampaignPage";
import CampaignsHome from "./CampaignsHome";

const mocks = vi.hoisted(() => ({ type: "admin", api: vi.fn(), push: vi.fn(), replace: vi.fn() }));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: { user_id: "me", access_token: "t", accountType: mocks.type } }), useToken: () => "t" }));
vi.mock("@/components/dashboard/ToastProvider", () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));
vi.mock("@/lib/scriptFont", () => ({ satisfy: { className: "" } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push, replace: mocks.replace }) }));
vi.mock("@/lib/api", async (original) => ({ ...(await original<object>()), apiFetch: mocks.api }));

const post = (extra: Partial<SocialPost>) =>
  ({ id: 1, kind: "other", format: "carousel", platforms: ["instagram"], title: "Post", business: null, campaign_id: null, evergreen: false, post_date: null, post_time: null, photos: [], cover_url: null, status: "draft", publish_problem: null, version: 1, ...extra }) as SocialPost;
const JANUARY: Campaign = {
  id: 3, name: "One resolution", tagline: null, starts_on: "2027-01-03", ends_on: "2027-01-16", week_themes: ["New year"], version: 2,
  goals: [{ kind: "accounts", label: "new local accounts", target: 50, count: 7 }, { kind: "other", label: "pieces of feedback", target: 30, count: 4 }],
  ideas: [{ id: 8, idea: "Film Warren", created_by: "Bella" }],
};
const POSTS = [post({ id: 1, title: "My resolution", campaign_id: 3, post_date: "2027-01-03" }), post({ id: 2, title: "How to search", evergreen: true })];
const JOBS = {
  locked: false,
  people: [
    { user_id: "me", name: "Tessa", todos: [] },
    { user_id: "b", name: "Bella", todos: [{ id: 5, title: "Take pictures", due_date: null, done_at: null, from: "Tessa", can_remove: false, campaign_id: 3, posts: [{ id: 1, title: "My resolution" }] }] },
  ],
};
let campaigns: Campaign[];
let jobs: object;

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2027-01-02T20:00:00Z"), toFake: ["Date"] });
  mocks.type = "admin";
  campaigns = [JANUARY];
  jobs = JOBS;
  mocks.api.mockReset().mockImplementation(async (path: string, options: { method?: string }) => {
    if (options.method) return { id: 9 };
    if (path.endsWith("/jobs")) return jobs;
    if (path.endsWith("/campaigns")) return campaigns;
    return POSTS;
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
const sent = (method: string) => mocks.api.mock.calls.filter(([, options]) => options.method === method).map(([path, options]) => [path, options.body && JSON.parse(options.body)]);

describe("CampaignsHome", () => {
  const home = () => render(<CampaignsHome month="2027-01" businesses={[{ id: 1, name: "Elm Books", premium: true, last_featured: null } as SocialBusiness]} />);

  it("opens on the campaign's first week the week before, with who has a job for each post", async () => {
    home();
    expect(await screen.findByRole("heading", { name: "The First Week" })).toBeTruthy();
    expect(screen.getByText("7 so far")).toBeTruthy();
    const card = await screen.findByRole("link", { name: /My resolution[^]*Bella/ });
    expect(card.getAttribute("href")).toBe("/admin/team/social?post=1&month=2027-01");
  });

  it("drops a shelf post into an open day, from the day and from the shelf", async () => {
    home();
    const week = (await screen.findByRole("heading", { name: "The First Week" })).closest("section")!;
    fireEvent.click(within(week).getByRole("button", { name: "Fill Monday, January 4" }));
    const panel = screen.getByRole("region", { name: "Fill Monday, January 4" });
    expect(within(panel).getByRole("link", { name: /Spotlight Elm Books/ }).getAttribute("href")).toContain("new=2027-01-04&kind=spotlight&business=1");
    fireEvent.click(within(panel).getByRole("button", { name: "How to search" }));
    await waitFor(() => expect(sent("PUT")[0]).toEqual(["/team/social/posts/2/day", { post_date: "2027-01-04", post_time: "09:00", version: 1 }]));

    fireEvent.click(screen.getByRole("button", { name: "Use it: How to search" }));
    const days = screen.getByRole("group", { name: "Choose an open day" });
    expect(within(days).getAllByRole("button").map((button) => button.textContent)).not.toContain("Sun, Jan 3");
  });

  it("adds one to a goal we count ourselves", async () => {
    home();
    fireEvent.click(await screen.findByRole("button", { name: "Add one: pieces of feedback" }));
    await waitFor(() => expect(sent("PUT")[0][1].goals.map(({ count }: { count: number }) => count)).toEqual([7, 5]));
  });

  it("invites a campaign when there's none", async () => {
    campaigns = [];
    home();
    expect(await screen.findByRole("heading", { name: "What's our next campaign?" })).toBeTruthy();
  });
});

describe("CampaignPage", () => {
  const page = (id: number | null = 3) => render(<CampaignPage id={id} editing={false} month="2027-01" />);

  it("turns an idea into a post and opens it", async () => {
    page();
    fireEvent.click(await screen.findByRole("button", { name: "Make it a post: Film Warren" }));
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/admin/team/social?post=9&view=campaign&campaign=3&month=2027-01"));
  });

  it("gives someone a job for some posts", async () => {
    page();
    fireEvent.click(await screen.findByRole("button", { name: "+ Give someone a job" }));
    fireEvent.change(screen.getByLabelText("Who"), { target: { value: "b" } });
    fireEvent.change(screen.getByLabelText("What needs doing"), { target: { value: "Film it" } });
    fireEvent.click(screen.getByRole("checkbox", { name: /My resolution/ }));
    fireEvent.click(screen.getByRole("button", { name: "Add the Job" }));
    await waitFor(() => expect(sent("POST")).toEqual([["/team/todos", { title: "Film it", assigned_to: "b", campaign_id: 3, post_ids: [1] }]]));
  });

  it("lets a team account tick only its own jobs, and sends it to its messages while they're unread", async () => {
    mocks.type = "team";
    page();
    expect((await screen.findByRole("checkbox", { name: /Take pictures/ })).hasAttribute("disabled")).toBe(true);
    cleanup();
    jobs = { locked: true, people: [] };
    page();
    expect(await screen.findByRole("link", { name: "Read and tick your messages on Home" })).toBeTruthy();
  });

  it("starts a campaign from just a name, and asks about each week once it has days", async () => {
    page(null);
    fireEvent.change(screen.getByLabelText("What's the big idea?"), { target: { value: "February" } });
    fireEvent.click(screen.getByRole("button", { name: "Start the Campaign" }));
    await waitFor(() => expect(sent("POST")[0]).toEqual(["/team/social/campaigns", { name: "February", tagline: null, starts_on: null, ends_on: null, week_themes: [], goals: [] }]));
    fireEvent.change(screen.getByLabelText("First day"), { target: { value: "2027-02-01" } });
    fireEvent.change(screen.getByLabelText("Last day"), { target: { value: "2027-02-08" } });
    expect(screen.getAllByLabelText(/^Week \d/)).toHaveLength(2);
  });
});
